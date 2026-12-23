import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useRoomDisplayLifecycle } from "./useRoomDisplayLifecycle";
import { coerceLanguage } from "@/lib/i18n";
import { isChronicle } from "@/lib/chronicle";
import { conclusion } from "@/lib/conclusion";
import { isRoleId, type RoleId } from "@/lib/roles";
import { normalizeGameLogSnapshot } from "@/lib/gameLog";
import { parseTimerState } from "@/lib/timerState";
import { DISPLAY_LOG_COLUMNS, ROOM_DISPLAY_SNAPSHOT_VERSION, type RoomDisplaySnapshot } from "@/lib/roomDisplay";

/** The public view never needs a player session or a private GM checkpoint. */
export function usePublicRoomDisplay(roomId: string, logOpen = false) {
  const lifecycle = useRoomDisplayLifecycle(roomId);
  const retry = lifecycle.retry;
  const room = lifecycle.room;
  const [snapshot, setSnapshot] = useState<RoomDisplaySnapshot | null>(null);
  const [connection, setConnection] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const rosterCache = useRef<Array<Record<string, unknown>>>([]);
  useEffect(() => {
    const refresh = () => setAttempt(value => value + 1);
    const rosterChanged = (payload: { eventType: string; new: Record<string, unknown> }) => {
      const previous = rosterCache.current.find(player => player.id === payload.new.id);
      // Heartbeats, readiness and private character writes do not change this view.
      if (payload.eventType === "UPDATE" && previous
        && Object.keys(previous).every(key => previous[key] === payload.new[key])) return;
      refresh();
    };
    const wake = () => { if (document.visibilityState !== "hidden") refresh(); };
    const channel = supabase.channel(`display-roster-${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "players", filter: `room_id=eq.${roomId}` }, rosterChanged)
      .subscribe(status => { if (status === "SUBSCRIBED") refresh(); });
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
      void supabase.removeChannel(channel);
    };
  }, [roomId]);
  useEffect(() => {
    if (!room || lifecycle.status !== "ready") return;
    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    const recover = async () => {
      if (!active) return;
      try {
          const [roster, checkpoint] = await Promise.all([
            supabase.from("players").select("id,name,seat_position,is_alive,is_traveller,traveller_state,traveller_role")
              .eq("room_id", roomId).order("created_at"),
            supabase.from("gm_checkpoints").select("revision,chronicle:checkpoint->state->chronicle,displayRoles:checkpoint->state->displayRoles" + (logOpen ? "," + DISPLAY_LOG_COLUMNS : ""))
              .eq("room_id", roomId).maybeSingle(),
          ]);
          if (!active) return;
          const raw: unknown = checkpoint.data;
          const projection = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : null;
          const revision = typeof projection?.revision === "number" ? projection.revision : 0;
          if (roster.error || checkpoint.error || !roster.data
            || projection && !isChronicle(projection.chronicle)) throw new Error("Display unavailable");
          // A newer signal will replace this effect. Never attach a partial older
          // checkpoint to a newer room phase or conclusion.
          if (revision !== room.checkpoint_revision) throw new Error("Display recovering");
          rosterCache.current = roster.data;
          const phase = room.phase_state;
          const current = phase && typeof phase === "object" && !Array.isArray(phase) ? phase : null;
          const result = room.game_over_state && typeof room.game_over_state === "object" && !Array.isArray(room.game_over_state)
            ? conclusion(room.game_over_state.kind, room.game_over_state.tieWinnerGroups) : null;
          const revealing = room.status === "finished" && !!result && projection?.displayRoles != null;
          const players = roster.data.filter(p => !p.is_traveller || (p.traveller_state === "placed" || revealing && p.traveller_state === "exiled")).map(p => ({
            id: p.id, name: p.name, seat_position: p.seat_position, character: null,
            is_alive: p.is_alive, is_traveller: p.is_traveller,
            traveller_role: p.traveller_state === "placed" && isRoleId(p.traveller_role) ? p.traveller_role : null,
          }));
          if (revealing) {
            players.sort((a, b) => (a.seat_position ?? Infinity) - (b.seat_position ?? Infinity));
            players.forEach((player, index) => { player.seat_position = index; });
          }
          const revealed = projection?.displayRoles;
          const publicRoleAssignments = Object.fromEntries(room.status === "finished" && result && revealed && typeof revealed === "object" && !Array.isArray(revealed)
            ? Object.entries(revealed).filter((entry): entry is [string, RoleId] => isRoleId(entry[1])) : []);
          const values = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? Object.values(value) : [];
          const sharedLog = logOpen && projection ? normalizeGameLogSnapshot({
            events: projection.events, players: roster.data.map(p => ({ ...p, character: null })),
            roleAssignments: projection.roles, playerStatuses: projection.statuses,
            permanentlyDead: projection.dead, playerEffects: projection.effects,
            poisonedPlayerIds: values(projection.poison), poisonedPlayerId: null,
            illusionPlayerIds: values(projection.illusion), illusionPlayerId: null,
          }) : null;
          const finalLog = room.status === "finished" && result
            ? normalizeGameLogSnapshot(room.game_over_state && typeof room.game_over_state === "object"
              && !Array.isArray(room.game_over_state) ? room.game_over_state.gameLog : null) : null;
          const next: RoomDisplaySnapshot = { version: ROOM_DISPLAY_SNAPSHOT_VERSION, updatedAt: Date.now(), checkpointRevision: revision, roomId, roomCode: room.code,
            language: coerceLanguage(room.language), status: room.status, players,
            phase: current?.phase === "day" || current?.phase === "tribunal" ? current.phase : "night",
            phaseNumber: typeof current?.number === "number" ? current.number : 1,
            beginnerMode: current?.beginnerMode === true,
            timerState: parseTimerState(room.timer_state), permanentlyDead: players.filter(p => !p.is_alive).map(p => p.id),
            chronicle: isChronicle(projection?.chronicle) ? projection.chronicle : [],
            liveLog: finalLog ?? sharedLog, publicRoleAssignments,
            gameOver: room.status === "finished" && result ? { id: roomId + ":conclusion", ...result } : null,
          };
          // Private revisions must not replace equal public content or animation.
          setSnapshot(previous => {
            if (!previous) return next;
            const content = (value: RoomDisplaySnapshot) => JSON.stringify({ ...value, updatedAt: 0, checkpointRevision: 0 });
            return content(previous) === content(next) ? previous : next;
          });
          failures = 0;
          setConnection(false);
      } catch {
        if (active) {
          if (++failures >= 3) {
            setConnection(true);
            // Recover a missed room revision signal as well as its projection.
            retry();
          }
          retryTimer = setTimeout(() => { void recover(); }, Math.min(1000 * failures, 10000));
        }
      }
    };
    void recover(); // A background-opened projector must also load immediately.
    return () => { active = false; clearTimeout(retryTimer); };
  }, [room, roomId, lifecycle.status, attempt, logOpen, retry]);
  const currentSnapshot = snapshot?.roomId === roomId ? snapshot : null;
  return { ...lifecycle, snapshot: currentSnapshot, status: lifecycle.status === "ready" && connection ? "connection" as const : lifecycle.status };
}
