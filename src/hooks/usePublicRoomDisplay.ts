import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useRoomDisplayLifecycle } from "./useRoomDisplayLifecycle";
import { coerceLanguage } from "@/lib/i18n";
import { isChronicle } from "@/lib/chronicle";
import { conclusion } from "@/lib/conclusion";
import { isRoleId, type RoleId } from "@/lib/roles";
import { parseTimerState } from "@/lib/timerState";
import { ROOM_DISPLAY_SNAPSHOT_VERSION, type RoomDisplaySnapshot } from "@/lib/roomDisplay";

/** The public view never needs a player session or a private GM checkpoint. */
export function usePublicRoomDisplay(roomId: string) {
  const lifecycle = useRoomDisplayLifecycle(roomId);
  const room = lifecycle.room;
  const [snapshot, setSnapshot] = useState<RoomDisplaySnapshot | null>(null);
  const [connection, setConnection] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const refresh = () => setAttempt(value => value + 1);
    const channel = supabase.channel(`display-roster-${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "players", filter: `room_id=eq.${roomId}` }, refresh)
      .subscribe(status => { if (status === "SUBSCRIBED") refresh(); });
    return () => { void supabase.removeChannel(channel); };
  }, [roomId]);
  useEffect(() => {
    if (!room || lifecycle.status !== "ready") return;
    let active = true;
    const recover = async () => {
      if (!active) return;
      try {
          const [roster, checkpoint] = await Promise.all([
            supabase.from("players").select("id,name,seat_position,is_alive,is_traveller,traveller_state,traveller_role")
              .eq("room_id", roomId).order("created_at"),
            supabase.from("gm_checkpoints").select("revision,chronicle:checkpoint->state->chronicle,displayRoles:checkpoint->state->displayRoles")
              .eq("room_id", roomId).maybeSingle(),
          ]);
          if (!active) return;
          if (roster.error || checkpoint.error || !roster.data
            || checkpoint.data && !isChronicle(checkpoint.data.chronicle)) throw new Error("Display unavailable");
          // A newer signal will replace this effect. Never attach a partial older
          // checkpoint to a newer room phase or conclusion.
          if ((checkpoint.data?.revision ?? 0) !== room.checkpoint_revision) throw new Error("Display recovering");
          const phase = room.phase_state;
          const current = phase && typeof phase === "object" && !Array.isArray(phase) ? phase : null;
          const result = room.game_over_state && typeof room.game_over_state === "object" && !Array.isArray(room.game_over_state)
            ? conclusion(room.game_over_state.kind, room.game_over_state.tieWinnerGroups) : null;
          const players = roster.data.filter(p => !p.is_traveller || p.traveller_state === "placed").map(p => ({
            id: p.id, name: p.name, seat_position: p.seat_position, character: null,
            is_alive: p.is_alive, is_traveller: p.is_traveller,
            traveller_role: p.traveller_state === "placed" && isRoleId(p.traveller_role) ? p.traveller_role : null,
          }));
          const revealed = checkpoint.data?.displayRoles;
          const publicRoleAssignments = Object.fromEntries(room.status === "finished" && result && revealed && typeof revealed === "object" && !Array.isArray(revealed)
            ? Object.entries(revealed).filter((entry): entry is [string, RoleId] => isRoleId(entry[1])) : []);
          setSnapshot({ version: ROOM_DISPLAY_SNAPSHOT_VERSION, updatedAt: Date.now(), checkpointRevision: checkpoint.data?.revision ?? 0, roomId, roomCode: room.code,
            language: coerceLanguage(room.language), status: room.status, players,
            phase: current?.phase === "day" || current?.phase === "tribunal" ? current.phase : "night",
            phaseNumber: typeof current?.number === "number" ? current.number : 1,
            beginnerMode: current?.beginnerMode === true,
            timerState: parseTimerState(room.timer_state), permanentlyDead: players.filter(p => !p.is_alive).map(p => p.id),
            chronicle: isChronicle(checkpoint.data?.chronicle) ? checkpoint.data.chronicle : [], liveLog: null, publicRoleAssignments,
            gameOver: room.status === "finished" && result ? { id: roomId + ":conclusion", ...result } : null,
          });
          setConnection(false);
      } catch { if (active) setConnection(true); }
    };
    void recover(); // A background-opened projector must also load immediately.
    return () => { active = false; };
  }, [room, roomId, lifecycle.status, attempt]);
  const currentSnapshot = room && snapshot?.checkpointRevision === room.checkpoint_revision && snapshot.status === room.status ? snapshot : null;
  return { ...lifecycle, snapshot: currentSnapshot, status: lifecycle.status === "ready" && connection ? "connection" as const : lifecycle.status };
}
