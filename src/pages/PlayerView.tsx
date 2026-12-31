import { PlayerPhoneAction } from "@/components/game/PlayerPhoneAction";
import { isPendingNightAction } from "@/lib/playerDisclosure";
import { VillageChronicle } from "@/components/game/VillageChronicle";
import { isChronicle, type Notice } from "@/lib/chronicle";
import { isRoomClosed, successorRoom } from "@/lib/roomClosure";
import { ClosedRoom } from "@/components/game/ClosedRoom";
import { personalConclusion, type Conclusion } from "@/lib/conclusion";
import { VillageClock } from "@/components/game/VillageClock";
import { ellipseSeatAngles, seatAngle } from "@/lib/circleLayout";
import { presentInformationCard } from "@/lib/informationPresentation";
import { GameModal } from "@/components/game/GameModal";
import { RoleCardPicker } from "@/components/game/RoleCardPicker";
import { ROLE_DISPLAY_ORDER } from "@/lib/rolePresentation";
import { isSoloObjective } from "@/lib/alignment";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { Clock, Crosshair, Eye, EyeOff, X, Moon, Sun, Scale, BookOpen, RotateCcw, ScrollText, Waypoints, Bone } from "lucide-react";
import { HoldToRevealButton } from "@/components/game/HoldToRevealButton";
import { PhaseAtmosphere } from "@/components/game/PhaseAtmosphere";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ALL_ROLE_IDS, BEGINNER_ROLE_SET, EVIL_ROLES, isEightToElevenPlayerCount, isRoleId, ROLES, TRAVELLER_ROLES, WEREWOLF_ROLES, type RoleId } from "@/lib/roles";
import { RevealModal } from "@/components/game/RevealModal";
import { GameOverModal } from "@/components/game/GameOverModal";
import { GameLogModal } from "@/components/game/GameLogModal";
import { RulebookModal } from "@/components/game/RulebookModal";
import { SkinPackSelectButton } from "@/components/game/SkinPackSelector";
import { LanguageContext, format, getRoleLabel, getTranslation, isLanguage, t, type Language } from "@/lib/i18n";
import villagerIcon from "@/assets/display/icons/villager.webp";
import ghostImg from "@/assets/display/icons/ghost.webp";
import loverIcon from "@/assets/display/icons/lover.webp";
import evilBeingIcon from "@/assets/display/icons/evil_being.webp";
import werewolfIcon from "@/assets/display/icons/werewolf.webp";
import soloIcon from "@/assets/display/icons/solo.webp";
import { clearPlayerSession, getPlayerSession, savePlayerSession, touchPlayerSession } from "@/lib/playerSession";
import { unlockTimerAlarm } from "@/lib/timerAlarm";
import { formatTimerCountdown, parseTimerState, type TimerState } from "@/lib/timerState";
import { useProjectedRoomTimer } from "@/hooks/useProjectedRoomTimer";
import { parsePlayerCharacter, shouldShowActorBadge } from "@/lib/actor";
import { parsePlayerCharacterMetadata } from "@/lib/playerCharacter";
import { createPlayerActionRequest, normalizePlayerActionState, upsertPowerUses, type PlayerActionKind, type PlayerActionState } from "@/lib/playerActions";
import { submitRoomPlayerAction } from "@/lib/playerActionClient";
import { resolveRoleImage } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import { usePlayerPhoneActions } from "@/hooks/usePhoneActions";
import { ActionSelectionPrompt } from "@/components/game/ActionSelectionPrompt";
import { TravellerAlignmentModal } from "@/components/game/TravellerAlignmentModal";
import { usePlayerActionMirror } from "@/hooks/usePlayerActionMirrors";
import { normalizeGameLogSnapshot, type GameLogSnapshot } from "@/lib/gameLog";
import { isProphecyRetentionActive } from "@/lib/prophecy";
import { isAbilityGhost, type TravellerAlignment, type TravellerState } from "@/lib/travellers";

type RoomPlayer = {
  id: string;
  name: string;
  seat_position: number | null;
  is_alive: boolean;
  is_traveller: boolean;
  traveller_state: TravellerState | null;
  traveller_role: string | null;
};

const isGhostTarget = (p: RoomPlayer) => isAbilityGhost(!p.is_alive, p.traveller_state);

type CurrentPlayer = {
  name: string;
  character: string | null;
  is_alive: boolean;
  seat_position: number | null;
  room_id?: string;
  is_traveller: boolean;
  traveller_state: TravellerState | null;
  traveller_role: string | null;
  traveller_alignment: TravellerAlignment | null;
};

const FAKE_PLAYER_ACTION_PENDING_MS = 10000;
type RoomPhaseInfo = { phase: "night" | "day" | "tribunal"; number: number; beginnerMode?: boolean };

function parseRoomPhase(value: unknown): RoomPhaseInfo | null {
  if (!value || typeof value !== "object") return null;
  const phase = value as Partial<RoomPhaseInfo>;
  if ((phase.phase !== "night" && phase.phase !== "day" && phase.phase !== "tribunal")
    || !Number.isSafeInteger(phase.number) || (phase.number ?? 0) < 1) return null;
  return { phase: phase.phase, number: phase.number!, beginnerMode: !!phase.beginnerMode };
}

function phaseOrder(phase: RoomPhaseInfo): number {
  return phase.number * 3 + (phase.phase === "night" ? 0 : phase.phase === "day" ? 1 : 2);
}
type PlayerDeviceActionMode = "v10" | "v18" | "v23";

function PlayerView() {
  const { playerId } = useParams<{ playerId: string }>();
  const [roomKey, moveToRoom] = useState("");
  return <PlayerSessionView key={playerId + ":" + roomKey} playerId={playerId} moveToRoom={moveToRoom} />;
}

function PlayerSessionView({ playerId, moveToRoom }: { playerId?: string; moveToRoom: (id: string) => void }) {
  const navigate = useNavigate();
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const [player, setPlayer] = useState<CurrentPlayer | null>(null);
  const [closed, setClosed] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const retryLoad = useRef<() => void>(() => undefined);
  const phone = usePlayerPhoneActions(player?.room_id, playerId);
  const [chronicle, setChronicle] = useState<Notice[]>([]);
  const refreshChronicle = useRef<(() => void) | null>(null);
  const [roomStatus, setRoomStatus] = useState<string>("lobby");
  const [hidden, setHidden] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try { return window.localStorage.getItem(`wotct_hidden_${playerId}`) === "1"; } catch { return false; }
  });
  const [roomPlayers, setRoomPlayers] = useState<RoomPlayer[]>([]);
  const [characterKey, setCharacterKey] = useState(0);
  const [dismissedInformation, setDismissedInformation] = useState<string | null>(null);
  const privateSession = !hidden && phone.connected ? phone.session : null;
  const activeInformation = phone.connected ? phone.information.find(r => r.visible && `${r.id}:${r.revision}` !== dismissedInformation) : undefined;
  const [dismissedNightAction, setDismissedNightAction] = useState<string | null>(null);
  const [phaseInfo, setPhaseInfo] = useState<RoomPhaseInfo | null>(null);
  const phaseInfoRef = useRef<RoomPhaseInfo | null>(null);
  const [timerState, setTimerState] = useState<TimerState | null>(null);
  const timerRevisionRef = useRef(-1);
  const [playerActionState, setPlayerActionState] = useState<PlayerActionState>(() => normalizePlayerActionState(null));
  const [assassinationMode, setAssassinationMode] = useState(false);
  const [assassinationTargetId, setAssassinationTargetId] = useState<string | null>(null);
  const [assassinationSubmitting, setAssassinationSubmitting] = useState(false);
  const [resurrectionMode, setResurrectionMode] = useState(false);
  const [resurrectionTargetId, setResurrectionTargetId] = useState<string | null>(null);
  const [resurrectionSubmitting, setResurrectionSubmitting] = useState(false);
  const [webMode, setWebMode] = useState(false);
  const getMirroredRequestId = usePlayerActionMirror(player?.room_id, playerId,
    roomStatus === "playing" ? assassinationMode ? player?.character?.startsWith("t11") ? "t11-assassinate" : "v10-assassinate" : resurrectionMode ? player?.character?.startsWith("t09") ? "t09-resurrect" : "v18-resurrect" : webMode ? "v23-web" : null : null,
    () => { setAssassinationMode(false); setResurrectionMode(false); setWebMode(false); });
  const [webTargetId, setWebTargetId] = useState<string | null>(null);
  const [webSubmitting, setWebSubmitting] = useState(false);
  const [fakePlayerActionKind, setFakePlayerActionKind] = useState<PlayerActionKind | null>(null);
  const [assassinationMessage, setAssassinationMessage] = useState<string | null>(null);
  const [language, setLanguage] = useState<Language>("pt");
  const [gameOver, setGameOver] = useState<Conclusion | null>(null);
  const projectedTimer = useProjectedRoomTimer(timerState,
    roomStatus === "playing" && !gameOver ? phaseInfo : null, true);
  const [gameOverDismissed, setGameOverDismissed] = useState(false);
  const [gameLogOpen, setGameLogOpen] = useState(false);
  const [gameLogSnapshot, setGameLogSnapshot] = useState<GameLogSnapshot | null>(null);
  const [rulebookOpen, setRulebookOpen] = useState(false);
  const [rulebookRoleId, setRulebookRoleId] = useState<RoleId | null>(null);
  useEffect(() => {
    if (privateSession?.id) setRulebookOpen(false);
  }, [privateSession?.id]);
  const gameOverEventRef = useRef<string | null>(null);
  const resolvedPlayerActionRequestIdsRef = useRef<Set<string>>(new Set());
  const fakePlayerActionPendingTimeoutRef = useRef<number | null>(null);

  const clearFakePlayerActionPendingTimer = useCallback(() => {
    if (fakePlayerActionPendingTimeoutRef.current === null) return;
    window.clearTimeout(fakePlayerActionPendingTimeoutRef.current);
    fakePlayerActionPendingTimeoutRef.current = null;
  }, []);

  const clearFakePlayerActionPending = useCallback(() => {
    clearFakePlayerActionPendingTimer();
    setFakePlayerActionKind(null);
  }, [clearFakePlayerActionPendingTimer]);

  const showFakePlayerActionPending = useCallback((kind: PlayerActionKind) => {
    clearFakePlayerActionPendingTimer();
    setFakePlayerActionKind(kind);
    fakePlayerActionPendingTimeoutRef.current = window.setTimeout(() => {
      fakePlayerActionPendingTimeoutRef.current = null;
      setFakePlayerActionKind(null);
      setAssassinationMessage(null);
    }, FAKE_PLAYER_ACTION_PENDING_MS);
  }, [clearFakePlayerActionPendingTimer]);

  useEffect(() => clearFakePlayerActionPendingTimer, [clearFakePlayerActionPendingTimer]);

  const applyRoomPlayerActionState = useCallback((value: unknown) => {
    const normalized = normalizePlayerActionState(value);
    setPlayerActionState((previous) => {
      if (value && (normalized.revision ?? 0) < (previous.revision ?? 0)) return previous;
      return {
        ...normalized,
        requests: normalized.requests.filter((request) => !resolvedPlayerActionRequestIdsRef.current.has(request.id)),
      };
    });
  }, []);

  const applyGameOver = useCallback((value: unknown) => {
    if (!playerId) return;
    const successor = successorRoom(value);
    if (successor) { moveToRoom(successor); return; }
    if (isRoomClosed(value)) { setClosed(true); clearPlayerSession(); return; }
    const decoded = personalConclusion(value, playerId);
    if (!decoded && value !== null) return;
    // A conclusion is terminal for this room. Late pre-conclusion events must
    // not restore gameplay; Reset mounts a new room session instead.
    if (!decoded && gameOverEventRef.current !== null) return;
    const result = decoded?.result ?? null;
    const key = result ? JSON.stringify(result) : null;
    if (key === gameOverEventRef.current) return;
    gameOverEventRef.current = key;
    setGameOver(result);
    setGameLogSnapshot(normalizeGameLogSnapshot(decoded?.gameLog));
    setGameOverDismissed(false);
    if (!result) setGameLogOpen(false);
  }, [playerId, moveToRoom]);

  useEffect(() => {
    const unlock = () => {
      unlockTimerAlarm();
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("keydown", unlock, true);
    };
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("keydown", unlock, true);
    return () => {
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("keydown", unlock, true);
    };
  }, []);

  const applyPhaseAndTimer = useCallback((phase: unknown, timer: unknown, authoritativeRead = false) => {
    const nextPhase = parseRoomPhase(phase);
    if (!nextPhase) {
      phaseInfoRef.current = null;
      setPhaseInfo(null);
      setTimerState(null);
      return;
    }
    const previous = phaseInfoRef.current;
    const newerPhase = !previous || phaseOrder(nextPhase) > phaseOrder(previous);
    if (previous && phaseOrder(nextPhase) < phaseOrder(previous)) return;
    const parsed = parseTimerState(timer);
    const newerTimer = !!parsed && parsed.revision > timerRevisionRef.current;
    if (newerPhase || newerTimer || (authoritativeRead && (!parsed || parsed.revision >= timerRevisionRef.current))) {
      phaseInfoRef.current = nextPhase;
      setPhaseInfo(nextPhase);
    }
    if (newerTimer) {
      timerRevisionRef.current = parsed.revision;
      setTimerState(parsed.phase === nextPhase.phase && parsed.phaseNumber === nextPhase.number ? parsed : null);
    } else if (newerPhase || !parsed) {
      setTimerState(null);
    }
  }, []);

  useEffect(() => {
    if (!playerId || !player?.room_id) return;

    const markSeen = () => {
      touchPlayerSession(playerId);
      supabase
        .from("players")
        .update({ is_ready: true, last_seen_at: new Date().toISOString() })
        .eq("id", playerId);
    };

    markSeen();
    const interval = window.setInterval(markSeen, 20000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") markSeen();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [playerId, player?.room_id]);

  useEffect(() => {
    if (!playerId || !player?.room_id) return;
    const roomId = player.room_id;

    const refreshPlayerState = async () => {
      const { data, error } = await supabase
        .from("players")
        .select("name, character, is_alive, seat_position, room_id, is_traveller, traveller_state, traveller_role, traveller_alignment")
        .eq("id", playerId)
        .maybeSingle();

      if (!active || error) return;
      if (data && data.room_id !== roomId) { moveToRoom(data.room_id); return; }
      if (!data) {
        setRemoved(true);
        return;
      }

      setPlayer((prev) => {
        if (prev?.character !== data.character) setCharacterKey((k) => k + 1);
        return data as CurrentPlayer;
      });

      const { data: allPlayers } = await supabase
        .from("players")
        .select("id, name, seat_position, is_alive, is_traveller, traveller_state, traveller_role")
        .eq("room_id", roomId)
        .order("created_at");
      if (allPlayers) setRoomPlayers(allPlayers as RoomPlayer[]);
    };

    let active = true;
    let revision = -1;
    const recoverChronicle = async () => {
      const { data } = await supabase.from("gm_checkpoints").select("revision,chronicle:checkpoint->state->chronicle")
        .eq("room_id", roomId).maybeSingle();
      if (active && data && data.revision > revision && isChronicle(data.chronicle)) {
        revision = data.revision;
        setChronicle(data.chronicle);
      }
    };
    refreshChronicle.current = recoverChronicle;
    const wake = () => { if (!document.hidden) void recoverChronicle(); };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    const syncChannel = supabase
      .channel(`player-sync-${roomId}`)
      .on("broadcast", { event: "sync" }, () => {
        // Every device refreshes the room circle; the resurrected player's own
        // row is refreshed in the same query so stale dead markers cannot linger.
        refreshPlayerState();
      })
      .on("broadcast", { event: "chronicle" }, recoverChronicle)
      .subscribe(status => { if (status === "SUBSCRIBED") void recoverChronicle(); });

    return () => {
      active = false;
      refreshChronicle.current = null;
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      supabase.removeChannel(syncChannel);
    };
  }, [playerId, player?.room_id, moveToRoom]);

  useEffect(() => {
    if (hidden && roomStatus === "playing") refreshChronicle.current?.();
  }, [hidden, roomStatus, phaseInfo?.phase, phaseInfo?.number]);

  useEffect(() => {
    if (!playerId) return;

    let cancelled = false;
    let refreshing = false;
    const fetchPlayer = async () => {
      if (cancelled || refreshing) return;
      if (!navigator.onLine) {
        setLoadFailed(true);
        return;
      }
      refreshing = true;
      try {
        const { data, error } = await supabase
          .from("players")
          .select("name, character, is_alive, seat_position, room_id, is_traveller, traveller_state, traveller_role, traveller_alignment")
          .eq("id", playerId)
          .maybeSingle();

        if (cancelled) return;
        if (error) {
          setLoadFailed(true);
          return;
        }
        if (!data) {
          setRemoved(true);
          return;
        }
        if (player?.room_id && data.room_id !== player.room_id) { moveToRoom(data.room_id); return; }
        setLoadFailed(false);
        setPlayer((previous) => {
          if (previous && previous.character !== data.character) setCharacterKey((key) => key + 1);
          return data as CurrentPlayer;
        });

        const { data: roomData } = await supabase
          .from("rooms")
          .select("code, status, language, player_action_state, phase_state, timer_state, game_over_state")
          .eq("id", data.room_id)
          .single();
        if (cancelled) return;
        if (roomData) {
          const session = getPlayerSession();
          if (session?.playerId === playerId && session.roomId !== data.room_id && roomData.code) {
            try { savePlayerSession({ ...session, roomId: data.room_id, roomCode: roomData.code, touchedAt: Date.now() }); }
            catch { /* A disabled storage area must not interrupt the active connection. */ }
          }
          setRoomStatus(roomData.status);
          const lang = (roomData as { language?: string }).language;
          if (isLanguage(lang)) setLanguage(lang);
          const durable = roomData as unknown as {
            phase_state?: { phase: "night" | "day" | "tribunal"; number: number; beginnerMode?: boolean } | null;
            timer_state?: TimerState | null;
            game_over_state?: unknown;
            player_action_state?: PlayerActionState | null;
          };
          applyRoomPlayerActionState(durable.player_action_state);
          if (roomData.status === "lobby") {
            timerRevisionRef.current = -1;
            phaseInfoRef.current = null;
            setPhaseInfo(null);
            setTimerState(null);
          } else applyPhaseAndTimer(durable.phase_state, durable.timer_state, true);
          applyGameOver(durable.game_over_state);
        }

        const { data: allPlayers } = await supabase
          .from("players")
          .select("id, name, seat_position, is_alive, is_traveller, traveller_state, traveller_role")
          .eq("room_id", data.room_id)
          .order("created_at");
        if (!cancelled && allPlayers) setRoomPlayers(allPlayers as RoomPlayer[]);
      } catch {
        if (!cancelled) setLoadFailed(true);
      } finally {
        refreshing = false;
      }
    };
    const recover = () => {
      if (document.visibilityState !== "hidden") void fetchPlayer();
    };
    retryLoad.current = recover;
    window.addEventListener("focus", recover);
    window.addEventListener("online", recover);
    document.addEventListener("visibilitychange", recover);
    const cleanupRecovery = () => {
      cancelled = true;
      window.removeEventListener("focus", recover);
      window.removeEventListener("online", recover);
      document.removeEventListener("visibilitychange", recover);
    };
    void fetchPlayer();

    const playerChannel = supabase
      .channel(`player-${playerId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "players", filter: `id=eq.${playerId}` },
        (payload) => {
          if (cancelled) return;
          if (player?.room_id && payload.new.room_id && payload.new.room_id !== player.room_id) {
            void fetchPlayer();
            return;
          }
          setPlayer((prev) => {
            if (!prev) return prev;
            const charChanged = prev.character !== payload.new.character;
            if (charChanged) setCharacterKey((k) => k + 1);
            return {
              ...prev,
              character: payload.new.character,
              is_alive: payload.new.is_alive,
              seat_position: payload.new.seat_position,
              is_traveller: payload.new.is_traveller,
              traveller_state: payload.new.traveller_state,
              traveller_role: payload.new.traveller_role,
              traveller_alignment: payload.new.traveller_alignment,
            };
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "players", filter: `id=eq.${playerId}` },
        (payload) => {
          if (payload.old.id !== playerId) return;
          setRemoved(true);
          clearPlayerSession();
        }
      )
      .subscribe((status) => { if (status === "SUBSCRIBED") recover(); });

    const storedPlayer = getPlayerSession();
    const roomId = player?.room_id ?? (storedPlayer && storedPlayer.playerId === playerId ? storedPlayer.roomId : null);
    let roomChannel: ReturnType<typeof supabase.channel> | null = null;
    let playersChannel: ReturnType<typeof supabase.channel> | null = null;

    if (roomId) {
      roomChannel = supabase
        .channel(`room-${roomId}-status`)
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${roomId}` },
          (payload) => {
            setRoomStatus(payload.new.status);
            if ("player_action_state" in payload.new) {
              applyRoomPlayerActionState(payload.new.player_action_state);
            }
            if (payload.new.status === "lobby") {
              timerRevisionRef.current = -1;
              phaseInfoRef.current = null;
              setPhaseInfo(null);
              setTimerState(null);
            } else applyPhaseAndTimer(payload.new.phase_state, payload.new.timer_state);
            applyGameOver(payload.new.game_over_state);
          }
        )
        .subscribe();

      playersChannel = supabase
        .channel(`room-${roomId}-all-players`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "players", filter: `room_id=eq.${roomId}` },
          async () => {
            const { data } = await supabase
              .from("players")
              .select("id, name, seat_position, is_alive, is_traveller, traveller_state, traveller_role")
              .eq("room_id", roomId)
              .order("created_at");
            if (data) setRoomPlayers(data as RoomPlayer[]);
          }
        )
        .subscribe();

      const gameOverCh = supabase.channel(`game-over-${roomId}`)
        .on("broadcast", { event: "game-over" }, (payload) => {
          applyGameOver(payload.payload);
        }).subscribe();

      const playerActionCh = supabase.channel(`player-actions-${roomId}`)
        .on("broadcast", { event: "player-action-resolved" }, (payload) => {
          const resolution = payload.payload as {
            requestId?: string;
            kind?: string;
            actorPlayerId?: string;
            role?: RoleId;
            uses?: number;
            revision?: number;
          };
          if (resolution.actorPlayerId !== playerId) return;
          if (typeof resolution.requestId === "string") {
            resolvedPlayerActionRequestIdsRef.current.add(resolution.requestId);
          }
          setPlayerActionState((current) => {
            if (resolution.revision !== undefined && resolution.revision < (current.revision ?? 0)) return current;
            let next: PlayerActionState = {
              ...current,
              ...(resolution.revision === undefined ? {} : { revision: resolution.revision }),
              requests: current.requests.filter((request) => (
                request.id !== resolution.requestId
                && !(request.kind === resolution.kind && request.actorPlayerId === playerId)
              )),
            };
            if (resolution.role && typeof resolution.uses === "number") {
              next = upsertPowerUses(next, resolution.role, {
                ...(next.powerUses[resolution.role] ?? {}),
                [playerId]: resolution.uses,
              });
            }
            return next;
          });
          setAssassinationMode(false);
          setAssassinationTargetId(null);
          setResurrectionMode(false);
          setResurrectionTargetId(null);
          setWebMode(false);
          setWebTargetId(null);
          setAssassinationMessage(null);
          clearFakePlayerActionPending();
        }).subscribe();

      return () => {
        cleanupRecovery();
        supabase.removeChannel(playerChannel);
        if (roomChannel) supabase.removeChannel(roomChannel);
        if (playersChannel) supabase.removeChannel(playersChannel);
        supabase.removeChannel(gameOverCh);
        supabase.removeChannel(playerActionCh);
      };
    }

    return () => {
      cleanupRecovery();
      supabase.removeChannel(playerChannel);
      if (roomChannel) supabase.removeChannel(roomChannel);
      if (playersChannel) supabase.removeChannel(playersChannel);
    };
  }, [applyGameOver, applyPhaseAndTimer, applyRoomPlayerActionState, clearFakePlayerActionPending, language, playerId, player?.room_id, moveToRoom]);

  // Persist hidden state across reloads
  useEffect(() => {
    if (!playerId) return;
    try { window.localStorage.setItem(`wotct_hidden_${playerId}`, hidden ? "1" : "0"); } catch { /* ignore */ }
  }, [hidden, playerId]);



  const assignedTravellerRole = player?.is_traveller && isRoleId(player.traveller_role) ? player.traveller_role : null;
  const parsedCharacter = parsePlayerCharacter(player?.character, assignedTravellerRole);
  const characterMetadata = parsePlayerCharacterMetadata(player?.character);
  const isDogActorCopying = !!characterMetadata.dogActorCopiedRole;
  const isMimeCopying = !!characterMetadata.mimeCopiedRole;
  const isBoneCollectorCopying = !!characterMetadata.boneCollectorCopiedRole;
  const displayRole = characterMetadata.boneCollectorCopiedRole ?? characterMetadata.mimeCopiedRole ?? characterMetadata.dogActorCopiedRole ?? parsedCharacter.displayRole;
  const copiedActionRole = characterMetadata.powersDisabled ? null : characterMetadata.dogActorCopiedRole
    ?? (
      parsedCharacter.baseRole === "a02"
      || parsedCharacter.actorCopiedRole === "a02"
      || characterMetadata.mimeCopiedRole === "a02"
      || characterMetadata.boneCollectorCopiedRole === "a02"
        ? characterMetadata.ownerRole
        : null
    )
    ?? characterMetadata.boneCollectorCopiedRole
    ?? characterMetadata.mimeCopiedRole
    ?? parsedCharacter.displayRole;
  const roleDef = displayRole ? ROLES[displayRole] ?? null : null;
  const isActorCopying = shouldShowActorBadge(player?.character);
  const ownerRoleId = characterMetadata.ownerRole;
  const objectiveRoleId = characterMetadata.objectiveRole ?? ((isMimeCopying || isBoneCollectorCopying) ? null : ownerRoleId);
  const canUseFlexibleSkin = !!displayRole && (parsedCharacter.baseRole === displayRole || isMimeCopying || isBoneCollectorCopying);
  const displayedRoleImage = displayRole
    ? resolveRoleImage(displayRole, {
      skinPackId, seasonalEnabled, flexibleEnabled,
      flexible: canUseFlexibleSkin
        ? {
          objectiveRoleId: characterMetadata.objectiveRole ?? characterMetadata.ownerRole,
          effects: characterMetadata.objectiveEffects,
          nightNumber: phaseInfo?.number ?? 1,
        }
        : undefined,
    }).src
    : null;
  const getSkinImage = (roleId: RoleId) => resolveRoleImage(roleId, { skinPackId, seasonalEnabled, flexibleEnabled }).src;
  const objectiveIndicators = (() => {
    const indicators: Array<{ id: string; image: string; label: string }> = [];
    const objective = characterMetadata.effectiveObjective;
    if (objective) {
      const kind = objective.ref.kind;
      if (kind === "neutral") return [];
      const labelKey = kind === "whiteWolf" ? (objective.supporter ? "objectiveSupportWhiteWolf" : "objectiveWhiteWolf")
        : kind === "secretLover" ? (objective.supporter ? "objectiveSupportSecretLover" : "objectiveSecretLover")
        : kind === "lovers" ? "objectiveLovers" : kind === "werewolves" ? "objectiveWerewolf" : "objectiveVillage";
      const source = characterMetadata.objectiveSourceName;
      return [{ id: "effective-objective", image: kind === "village" ? villagerIcon : kind === "werewolves" ? werewolfIcon : soloIcon,
        label: `${t(labelKey, language)}${objective.supporter && source ? ` \u00b7 ${source}` : ""}` }];
    }

    for (const effect of characterMetadata.objectiveEffects) {
      if (effect === "villager_aligned") {
        indicators.push({ id: effect, image: villagerIcon, label: t("objectiveVillage", language) });
      } else if (effect === "lover") {
        indicators.push({ id: effect, image: loverIcon, label: t("objectiveLovers", language) });
      } else if (effect === "evil_being" && !characterMetadata.objectiveEffects.includes("villager_aligned")) {
        indicators.push({ id: effect, image: evilBeingIcon, label: t("objectiveEvilBeing", language) });
      } else if (effect === "werewolf_turned" && !characterMetadata.objectiveEffects.includes("villager_aligned")) {
        indicators.push({ id: effect, image: werewolfIcon, label: t("objectiveWerewolf", language) });
      }
    }
    if ((isMimeCopying || isBoneCollectorCopying) && indicators.length === 0 && !isSoloObjective(objectiveRoleId)) {
      indicators.push({ id: "copier-villager", image: villagerIcon, label: t("objectiveVillage", language) });
    }
    if (objectiveRoleId && indicators.length === 0) {
      const ownerRole = objectiveRoleId;
      if (ownerRole === "s01") {
        indicators.push({ id: "owner", image: soloIcon, label: t("objectiveLovers", language) });
      } else if (ownerRole === "s02") {
        indicators.push({ id: "owner", image: soloIcon, label: t("objectiveWhiteWolf", language) });
      } else if (ownerRole === "as01b") {
        indicators.push({ id: "owner", image: soloIcon, label: t("objectiveSecretLover", language) });
      } else if (WEREWOLF_ROLES.includes(ownerRole)) {
        indicators.push({ id: "owner", image: werewolfIcon, label: t("objectiveWerewolf", language) });
      } else if (EVIL_ROLES.includes(ownerRole)) {
        indicators.push({ id: "owner", image: evilBeingIcon, label: t("objectiveEvilBeing", language) });
      } else {
        indicators.push({ id: "owner", image: villagerIcon, label: t("objectiveVillage", language) });
      }
    }
    return indicators;
  })();

  const isBoneCollector = parsedCharacter.baseRole === "t05";
  const playerIsDead = !!player && !player.is_alive;
  const hasRetainedProphecyPower = playerIsDead && isProphecyRetentionActive(
    characterMetadata.prophecyRetainedUntilNight,
    phaseInfo,
  );
  const currentRoomId = player?.room_id ?? null;
  const isDoomsayerPower = copiedActionRole === "t11";
  const isParanoidPower = copiedActionRole === "v10" || isDoomsayerPower;
  const isArchangelPower = copiedActionRole === "t09";
  const isAngelPower = copiedActionRole === "v18" || isArchangelPower;
  const isSpiderPower = copiedActionRole === "v23";
  const v10HasUnlimitedUses = parsedCharacter.baseRole === "a03" && copiedActionRole === "v10";
  const v18HasUnlimitedUses = parsedCharacter.baseRole === "a03" && copiedActionRole === "v18";
  const v23HasUnlimitedUses = parsedCharacter.baseRole === "a03" && copiedActionRole === "v23";
  const hasPendingAction = useCallback((kind: PlayerActionKind) => !!playerId && playerActionState.requests.some((request) => (
    request.kind === kind && request.actorPlayerId === playerId
  )), [playerActionState.requests, playerId]);
  const pendingV10Request = hasPendingAction(isDoomsayerPower ? "t11-assassinate" : "v10-assassinate");
  const pendingV18Request = hasPendingAction(isArchangelPower ? "t09-resurrect" : "v18-resurrect");
  const pendingV23Request = hasPendingAction("v23-web");
  const pendingT05Request = hasPendingAction("t05-copy");
  const hasActualPendingPlayerAction = pendingV10Request || pendingV18Request || pendingV23Request || pendingT05Request;
  const visiblePendingV10Request = pendingV10Request || fakePlayerActionKind === (isDoomsayerPower ? "t11-assassinate" : "v10-assassinate");
  const visiblePendingV18Request = pendingV18Request || fakePlayerActionKind === "v18-resurrect";
  const visiblePendingV23Request = pendingV23Request || fakePlayerActionKind === "v23-web";
  const v10Uses = playerId ? playerActionState.powerUses[isDoomsayerPower ? "t11" : "v10"]?.[playerId] ?? 0 : 0;
  const v18Uses = playerId ? playerActionState.powerUses[isArchangelPower ? "t09" : "v18"]?.[playerId] ?? 0 : 0;
  const v23Uses = playerId ? playerActionState.powerUses.v23?.[playerId] ?? 0 : 0;
  const canStartAssassination = isParanoidPower
    && roomStatus === "playing"
    && (!playerIsDead || hasRetainedProphecyPower)
    && !visiblePendingV10Request;
  const canStartResurrection = isAngelPower
    && roomStatus === "playing"
    && (!playerIsDead || hasRetainedProphecyPower)
    && !visiblePendingV18Request
    && (isArchangelPower || roomPlayers.some(isGhostTarget));
  const canStartWebChange = isSpiderPower
    && roomStatus === "playing"
    && (!playerIsDead || hasRetainedProphecyPower)
    && !visiblePendingV23Request;
  const canCopyLastDeadPlayer = isBoneCollector
    && !isBoneCollectorCopying
    && roomStatus === "playing"
    && phaseInfo?.phase === "day"
    && !playerIsDead
    && !pendingT05Request
    && roomPlayers.some(isGhostTarget);

  useEffect(() => {
    if (!isParanoidPower) {
      setAssassinationMode(false);
      setAssassinationTargetId(null);
    }
    if (!isAngelPower) {
      setResurrectionMode(false);
      setResurrectionTargetId(null);
    }
    if (!isSpiderPower) {
      setWebMode(false);
      setWebTargetId(null);
    }
    if (!isParanoidPower && !isAngelPower && !isSpiderPower) clearFakePlayerActionPending();
  }, [clearFakePlayerActionPending, isAngelPower, isParanoidPower, isSpiderPower]);

  const previousPendingPlayerActionRef = useRef(hasActualPendingPlayerAction);
  useEffect(() => {
    if (previousPendingPlayerActionRef.current && !hasActualPendingPlayerAction) {
      setAssassinationMode(false);
      setAssassinationTargetId(null);
      setResurrectionMode(false);
      setResurrectionTargetId(null);
      setWebMode(false);
      setWebTargetId(null);
      setAssassinationMessage(null);
    }
    previousPendingPlayerActionRef.current = hasActualPendingPlayerAction;
  }, [hasActualPendingPlayerAction]);

  useEffect(() => {
    if (!hasActualPendingPlayerAction || !currentRoomId) return;
    let cancelled = false;

    const refreshPlayerActionState = async () => {
      const { data, error } = await supabase
        .from("rooms")
        .select("player_action_state")
        .eq("id", currentRoomId)
        .single();
      if (cancelled || error || !data) return;
      applyRoomPlayerActionState((data as { player_action_state?: PlayerActionState | null } | null)?.player_action_state);
    };

    refreshPlayerActionState();
    const interval = window.setInterval(refreshPlayerActionState, 1500);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [applyRoomPlayerActionState, currentRoomId, hasActualPendingPlayerAction]);

  const sendPlayerActionRequest = useCallback(async ({
    kind,
    role,
    targetPlayerId,
    maxUses,
    currentUses,
    hasUnlimitedUses,
    closeMode,
  }: {
    kind: PlayerActionKind;
    role: RoleId;
    targetPlayerId: string | null;
    maxUses: number;
    currentUses: number;
    hasUnlimitedUses: boolean;
    closeMode: () => void;
  }) => {
    if (!playerId || !currentRoomId || !targetPlayerId) return;
    const mirroredRequestId = getMirroredRequestId(kind);
    setAssassinationMessage(null);

    const { data, error } = await supabase
      .from("rooms")
      .select("player_action_state")
      .eq("id", currentRoomId)
      .single();

    if (error) {
      setAssassinationMessage(t("assassinationRequestError", language));
      return;
    }

    const latestState = normalizePlayerActionState(
      (data as { player_action_state?: PlayerActionState | null } | null)?.player_action_state,
    );
    const hasPending = latestState.requests.some((request) => (
      request.kind === kind && request.actorPlayerId === playerId
    ));
    if (hasPending) {
      applyRoomPlayerActionState(latestState);
      closeMode();
      setAssassinationMessage(null);
      return;
    }

    const latestUses = latestState.powerUses[role]?.[playerId] ?? currentUses;
    if (!hasUnlimitedUses && latestUses >= maxUses) {
      applyRoomPlayerActionState(latestState);
      closeMode();
      showFakePlayerActionPending(kind);
      return;
    }

    const request = createPlayerActionRequest(kind, playerId, targetPlayerId);
    const result = await submitRoomPlayerAction(currentRoomId, mirroredRequestId ? { ...request, id: mirroredRequestId } : request);
    if (!result) {
      setAssassinationMessage(t("assassinationRequestError", language));
      return;
    }

    applyRoomPlayerActionState(result.state);
    closeMode();
    setAssassinationMessage(null);
  }, [applyRoomPlayerActionState, currentRoomId, getMirroredRequestId, language, playerId, showFakePlayerActionPending]);

  const sendAssassinationRequest = useCallback(async () => {
    if (!isParanoidPower || !playerId || !isDoomsayerPower && (!assassinationTargetId || assassinationTargetId === playerId)) return;
    setAssassinationSubmitting(true);
    try {
      await sendPlayerActionRequest({
        kind: isDoomsayerPower ? "t11-assassinate" : "v10-assassinate",
        role: isDoomsayerPower ? "t11" : "v10",
        targetPlayerId: isDoomsayerPower ? playerId : assassinationTargetId!,
        maxUses: 2,
        currentUses: v10Uses,
        hasUnlimitedUses: v10HasUnlimitedUses,
        closeMode: () => {
          setAssassinationMode(false);
          setAssassinationTargetId(null);
        },
      });
    } finally {
      setAssassinationSubmitting(false);
    }
  }, [assassinationTargetId, isDoomsayerPower, isParanoidPower, playerId, sendPlayerActionRequest, v10HasUnlimitedUses, v10Uses]);

  const sendResurrectionRequest = useCallback(async () => {
    if (!resurrectionTargetId || !isAngelPower) return;
    if (!isArchangelPower && !roomPlayers.some(p => p.id === resurrectionTargetId && isGhostTarget(p))) return;
    setResurrectionSubmitting(true);
    try {
      await sendPlayerActionRequest({
        kind: isArchangelPower ? "t09-resurrect" : "v18-resurrect",
        role: isArchangelPower ? "t09" : "v18",
        targetPlayerId: resurrectionTargetId,
        maxUses: 2,
        currentUses: v18Uses,
        hasUnlimitedUses: v18HasUnlimitedUses,
        closeMode: () => {
          setResurrectionMode(false);
          setResurrectionTargetId(null);
        },
      });
    } finally {
      setResurrectionSubmitting(false);
    }
  }, [roomPlayers, isArchangelPower, isAngelPower, resurrectionTargetId, sendPlayerActionRequest, v18HasUnlimitedUses, v18Uses]);

  const sendWebRequest = useCallback(async () => {
    if (!webTargetId || !isSpiderPower) return;
    setWebSubmitting(true);
    try {
      await sendPlayerActionRequest({
        kind: "v23-web",
        role: "v23",
        targetPlayerId: webTargetId,
        maxUses: 1,
        currentUses: v23Uses,
        hasUnlimitedUses: v23HasUnlimitedUses,
        closeMode: () => {
          setWebMode(false);
          setWebTargetId(null);
        },
      });
    } finally {
      setWebSubmitting(false);
    }
  }, [isSpiderPower, sendPlayerActionRequest, v23HasUnlimitedUses, v23Uses, webTargetId]);

  const sendBoneCollectorRequest = useCallback(async () => {
    if (!isBoneCollector || !playerId) return;
    await sendPlayerActionRequest({
      kind: "t05-copy",
      role: "t05",
      targetPlayerId: playerId,
      maxUses: 1,
      currentUses: 0,
      hasUnlimitedUses: true,
      closeMode: () => undefined,
    });
  }, [isBoneCollector, playerId, sendPlayerActionRequest]);

  const archangelRoles = useMemo(() => {
    const ordered = [
      ...ROLE_DISPLAY_ORDER,
      ...ALL_ROLE_IDS.filter((id) => !ROLE_DISPLAY_ORDER.includes(id)),
    ];
    return ordered.filter((id) => (
      !TRAVELLER_ROLES.includes(id)
      && (!phaseInfo?.beginnerMode || BEGINNER_ROLE_SET.has(id))
      && (characterMetadata.advancedEnabled || ROLES[id].category !== "a")
    ));
  }, [phaseInfo?.beginnerMode, characterMetadata.advancedEnabled]);

  if (closed) return <ClosedRoom language={language} />;

  if (removed) {
    return (
      <LanguageContext.Provider value={language}>
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="text-center space-y-4 max-w-sm">
          <X className="h-16 w-16 text-destructive mx-auto" />
          <h1 className="font-display text-2xl font-bold text-gradient-blood">{t("sessionEnded", language)}</h1>
          <p className="text-muted-foreground font-body">
            {t("sessionEndedDesc", language)}
          </p>
          <Button onClick={() => navigate("/")} variant="secondary" className="font-display">
            {t("backHome", language)}
          </Button>
        </div>
      </div>
      </LanguageContext.Provider>
    );
  }

  if (!player) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
        <p className="text-muted-foreground font-display" role="status">
          {t(loadFailed ? "roomLoadError" : "loading", language)}
        </p>
        {loadFailed && <Button variant="secondary" onClick={() => retryLoad.current()}>{t("retry", language)}</Button>}
      </div>
    );
  }

  const travellerCopy = getTranslation(language).ui.travellers;
  if (player.is_traveller && player.traveller_state === "denied") {
    return (
      <LanguageContext.Provider value={language}>
        <div className="flex min-h-screen items-center justify-center p-4">
          <div className="max-w-sm space-y-4 text-center">
            <X className="mx-auto h-14 w-14 text-muted-foreground" />
            <h1 className="font-display text-2xl text-gold">{travellerCopy.joinTitle}</h1>
            <p className="text-muted-foreground">{travellerCopy.requestDenied}</p>
            <Button onClick={() => { clearPlayerSession(); navigate("/"); }} variant="secondary">{t("backHome", language)}</Button>
          </div>
        </div>
      </LanguageContext.Provider>
    );
  }

  const isDead = playerIsDead;
  const seatedPlayers = roomPlayers.filter((p) => p.seat_position !== null).sort((a, b) => (a.seat_position ?? 0) - (b.seat_position ?? 0));
  const totalSlots = Math.max(roomStatus === "lobby" ? roomPlayers.length : seatedPlayers.length, ...seatedPlayers.map(p => p.seat_position! + 1), 1);
  const publicCircleRadiusY = Math.max(94, Math.round(totalSlots * (totalSlots <= 10 ? 52 : 64) / 4));
  const publicCircleHeight = publicCircleRadiusY * 2 + 54;
  const publicSeatAngle = ellipseSeatAngles(totalSlots, 108, publicCircleRadiusY);
  const actionMode: PlayerDeviceActionMode | null = assassinationMode ? "v10" : resurrectionMode ? "v18" : webMode ? "v23" : null;
  const archangelModalOpen = !hidden && isArchangelPower && actionMode === "v18";
  const actionPlayers = seatedPlayers.length > 0 ? seatedPlayers : roomPlayers;
  const actionTotalSlots = actionPlayers.length || 1;
  const actionIcon = actionMode === "v18" ? RotateCcw : actionMode === "v23" ? Waypoints : Crosshair;
  const ActionIcon = actionIcon;
  const actionTitle = actionMode === "v18"
    ? t("resurrectionMode", language)
    : actionMode === "v23"
    ? t("webMode", language)
    : t("assassinationMode", language);
  const actionTargetId = actionMode === "v18"
    ? resurrectionTargetId
    : actionMode === "v23"
    ? webTargetId
    : assassinationTargetId;
  const actionSubmitting = actionMode === "v18"
    ? resurrectionSubmitting
    : actionMode === "v23"
    ? webSubmitting
    : assassinationSubmitting;
  const actionAccentClass = actionMode === "v18"
    ? "text-emerald-300"
    : actionMode === "v23"
    ? "text-cyan-300"
    : "text-destructive";
  const actionBorderClass = actionMode === "v18"
    ? "border-emerald-400/60 bg-emerald-500/10"
    : actionMode === "v23"
    ? "border-cyan-400/60 bg-cyan-500/10"
    : "border-destructive/60 bg-destructive/10";
  const actionCenterClass = actionMode === "v18"
    ? "border-emerald-400/40 bg-emerald-500/10"
    : actionMode === "v23"
    ? "border-cyan-400/40 bg-cyan-500/10"
    : "border-destructive/40 bg-destructive/10";
  const actionSelectedClass = actionMode === "v18"
    ? "border-emerald-400 bg-emerald-500/30 shadow-[0_0_18px_rgba(52,211,153,0.45)]"
    : actionMode === "v23"
    ? "border-cyan-400 bg-cyan-500/30 shadow-[0_0_18px_rgba(34,211,238,0.45)]"
    : "border-destructive bg-destructive/30 shadow-[0_0_18px_hsl(var(--destructive)/0.45)]";
  const setActionTargetId = (targetPlayerId: string) => {
    if (actionMode === "v18") setResurrectionTargetId(targetPlayerId);
    else if (actionMode === "v23") setWebTargetId(targetPlayerId);
    else setAssassinationTargetId(targetPlayerId);
  };
  const closeActionMode = () => {
    if (actionMode === "v18") {
      setResurrectionMode(false);
      setResurrectionTargetId(null);
    } else if (actionMode === "v23") {
      setWebMode(false);
      setWebTargetId(null);
    } else {
      setAssassinationMode(false);
      setAssassinationTargetId(null);
    }
  };
  const confirmActionMode = () => {
    if (actionMode === "v18") void sendResurrectionRequest();
    else if (actionMode === "v23") void sendWebRequest();
    else void sendAssassinationRequest();
  };
  const isActionTargetSelectable = (targetPlayer: RoomPlayer) => {
    const targetIsDead = !targetPlayer.is_alive;
    if (actionMode === "v18") return isGhostTarget(targetPlayer);
    if (actionMode === "v23") return !targetIsDead;
    return targetPlayer.id !== playerId && !targetIsDead;
  };
  const openRulebook = (roleId: RoleId | null = null) => {
    setRulebookRoleId(roleId);
    setRulebookOpen(true);
  };
  const hiddenNightAction = hidden && !gameOver && phone.connected && roomStatus === "playing" && phaseInfo?.phase === "night"
    && isPendingNightAction(phone.session) && phone.session.id !== dismissedNightAction ? phone.session : null;
  const hidePrivateInterface = () => {
    setDismissedNightAction(phone.session?.id ?? null);
    setRulebookOpen(false);
    setGameLogOpen(false);
    setHidden(true);
  };
  const acknowledgeTravellerAlignment = async () => {
    if (!playerId) return;
    setPlayer((current) => current ? { ...current, traveller_state: "ready" } : current);
    await supabase.from("players").update({ traveller_state: "ready" }).eq("id", playerId);
  };
  const travellerRoleId = player.traveller_role && ROLES[player.traveller_role as RoleId]
    ? player.traveller_role as RoleId
    : null;

  return (
    <LanguageContext.Provider value={language}>
    <PhaseAtmosphere phase={roomStatus === "playing" ? phaseInfo?.phase : null}
      entries={chronicle} cycle={phaseInfo?.number}
      emphasis={hidden ? "public" : "character"}
      className={`flex min-h-screen items-center justify-center p-4 ${hidden ? "phase-atmosphere--phone" : ""}`}>
      {!hidden && player.is_traveller && player.traveller_state === "revealing" && travellerRoleId && player.traveller_alignment && (
        <TravellerAlignmentModal
          open
          language={language}
          alignment={player.traveller_alignment}
          roleId={travellerRoleId}
          players={roomPlayers.filter((roomPlayer) => roomPlayer.seat_position !== null).map((roomPlayer) => ({
            id: roomPlayer.id,
            name: roomPlayer.name,
            isAlive: roomPlayer.is_alive,
            isWerewolf: characterMetadata.knownWerewolfPlayerIds.includes(roomPlayer.id),
          }))}
          onAcknowledge={() => void acknowledgeTravellerAlignment()}
        />
      )}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm text-center space-y-6"
      >
        <div className="space-y-2">
          <div className="flex h-9 items-center justify-end gap-1">
            {!hidden && gameOver && gameLogSnapshot && (
              <button
                type="button"
                onClick={() => setGameLogOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                title={getTranslation(language).ui.gameLog.title}
                aria-label={getTranslation(language).ui.gameLog.title}
              >
                <ScrollText className="h-4 w-4" />
              </button>
            )}
            <SkinPackSelectButton
              language={language}
              className="h-9 w-10 border-transparent bg-transparent shadow-none text-muted-foreground hover:bg-secondary hover:text-foreground"
            />
            <button
              type="button"
              onClick={() => openRulebook()}
              className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              title={t("rulebook", language)}
              aria-label={t("rulebook", language)}
            >
              <BookOpen className="h-4 w-4" />
            </button>
          </div>
          <h1 className="font-display text-3xl font-bold [overflow-wrap:anywhere]">
            {player.name}
          </h1>
          <p className="text-muted-foreground text-xs font-body">
            {t("appTitle", language)}
          </p>
        </div>

        {!player.character ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-4 py-8"
          >
            <Clock className="mx-auto h-10 w-10 text-muted-foreground animate-pulse" />
            <p className="text-muted-foreground text-lg">
              {player.is_traveller
                ? travellerCopy.requestPending
                : roomStatus === "lobby"
                ? t("waitingGame", language)
                : t("gmAssigning", language)}
            </p>
          </motion.div>
        ) : (
          <div className="space-y-4">
            {phaseInfo && (
              <div className="phase-indicator border rounded-lg p-4 text-center flex flex-col items-center gap-2">
                {phaseInfo.phase === "night" ? (
                  <Moon className="h-6 w-6 phase-accent" />
                ) : phaseInfo.phase === "day" ? (
                  <Sun className="h-6 w-6 phase-accent" />
                ) : (
                  <Scale className="h-6 w-6 phase-accent" />
                )}
                <p className="font-display text-2xl tracking-widest">
                  {phaseInfo.phase === "night"
                    ? `${t("night", language)} ${phaseInfo.number}`
                    : phaseInfo.phase === "day"
                    ? `${t("day", language)} ${phaseInfo.number}`
                    : `${t("tribunal", language)} ${phaseInfo.number}`}
                </p>
                {phaseInfo.phase === "night" && (
                  <p className="text-xs text-muted-foreground italic">{t("nightFalls", language)}</p>
                )}
                {projectedTimer && (hidden ? <VillageClock timer={projectedTimer} /> : (
                  <>
                    <div className={`font-display text-4xl tracking-wider mt-1 ${projectedTimer.timeLeft <= 30 ? "text-destructive animate-pulse" : "text-foreground"}`}>
                      {formatTimerCountdown(projectedTimer.timeLeft)}
                    </div>
                    {projectedTimer.timerDone && (
                      <p className="font-display text-yellow-400 text-xs">
                        {phaseInfo.phase === "day" ? t("dayTimerEnded", language) : t("tribunalTimerEnded", language)}
                      </p>
                    )}
                  </>
                ))}
              </div>
            )}
            {/* Remount on privacy changes so private exit animations cannot linger. */}
            <AnimatePresence key={hidden ? "public" : "private"} mode="wait">
              {hidden ? (
                <motion.div
                  key="circle-view"
                  initial={{ opacity: 0, rotateY: -90 }}
                  animate={{ opacity: 1, rotateY: 0 }}
                  exit={{ opacity: 0, rotateY: 90 }}
                  transition={{ duration: 0.5 }}
                  className="space-y-4"
                >
                  <div data-hidden-player-circle className="relative mx-auto max-w-full" style={{ width: 280, height: publicCircleHeight }}>
                    <div className="absolute inset-0 flex items-center justify-center">
                      {isDead ? (
                        <img src={ghostImg} alt="" className="w-16 h-16 opacity-30" />
                      ) : (
                        <div className="w-10 h-10 rounded-full border border-border/30" />
                      )}
                    </div>
                    {seatedPlayers.map((p) => {
                      const angle = publicSeatAngle(p.seat_position!);
                      const cx = 50 + (108 / 280 * 100) * Math.cos(angle);
                      const cy = publicCircleRadiusY * Math.sin(angle) + publicCircleHeight / 2;
                      const isMe = p.id === playerId;
                      const pDead = !p.is_alive;
                      const publicTravellerRole = p.is_traveller && p.traveller_role && ROLES[p.traveller_role as RoleId]
                        ? p.traveller_role as RoleId
                        : null;
                      return (
                        <div
                          key={p.id}
                          data-public-player={p.id}
                          data-seat-position={p.seat_position}
                          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                          style={{ left: `${cx}%`, top: cy }}
                        >
                          <button
                            type="button"
                            onClick={publicTravellerRole ? () => openRulebook(publicTravellerRole) : undefined}
                            disabled={!publicTravellerRole}
                            aria-label={publicTravellerRole ? getRoleLabel(publicTravellerRole, language) : undefined}
                            className={`relative w-9 h-9 overflow-hidden rounded-full border-2 flex items-center justify-center ${isMe ? "border-primary bg-primary/20" : "border-border/50 bg-card"} ${pDead ? "opacity-40 grayscale" : ""} ${publicTravellerRole ? "cursor-pointer" : "cursor-default"}`}
                          >
                            {publicTravellerRole ? (
                              <img
                                src={resolveRoleImage(publicTravellerRole, { skinPackId, seasonalEnabled, flexibleEnabled }).src}
                                alt={getRoleLabel(publicTravellerRole, language)}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="font-display text-xs font-bold">
                                {p.name.charAt(0).toUpperCase()}
                              </span>
                            )}
                            {pDead && (
                              <X className="absolute w-6 h-6 text-muted-foreground" strokeWidth={3} />
                            )}
                          </button>
                          <span className={`text-[10px] font-body truncate max-w-[60px] mt-0.5 ${pDead ? "text-muted-foreground/50" : ""}`}>
                            {p.name}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <HoldToRevealButton label={t("holdToShowRole", language)} onReveal={() => { phone.refresh(); setHidden(false); }} />
                  {roomStatus === "playing" && phaseInfo && <VillageChronicle entries={chronicle} cycle={phaseInfo.number} language={language} />}
                </motion.div>
              ) : privateSession && roomStatus === "playing" && playerId ? (
                <PlayerPhoneAction key={privateSession.id} session={privateSession} playerId={playerId}
                  language={language} pending={phone.pending} connected={phone.connected} onSend={phone.send}
                  onRoleClick={openRulebook} />
              ) : actionMode && !archangelModalOpen ? (
                <motion.div
                  key={`${actionMode}-mode`}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.25 }}
                  className={`space-y-4 rounded-lg border bg-card p-4 shadow-md paper-texture ${actionBorderClass}`}
                >
                  <div className="space-y-1">
                    <ActionIcon className={`mx-auto h-8 w-8 ${actionAccentClass}`} />
                    <h2 className={`font-display text-2xl font-bold ${actionAccentClass}`}>
                      {actionTitle}
                    </h2>
                  </div>
                  {isDoomsayerPower && actionMode === "v10" ? <p>{t("doomsayerConfirm", language)}</p> : <>
                  <ActionSelectionPrompt instruction={getTranslation(language).ui.phoneActions.chooseOnePlayer}
                    selection={actionPlayers.find((candidate) => candidate.id === actionTargetId)?.name}
                    selectionLabel={getTranslation(language).ui.phoneActions.selectedTarget}
                    emptyLabel={getTranslation(language).ui.phoneActions.noTargetSelected} />
                  <div className="relative mx-auto" style={{ width: 280, height: 280 }}>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className={`h-12 w-12 rounded-full border ${actionCenterClass}`} />
                    </div>
                    {actionPlayers.map((p, i) => {
                      const angle = seatAngle(i, actionTotalSlots);
                      const r = 120;
                      const cx = r * Math.cos(angle) + 140;
                      const cy = r * Math.sin(angle) + 140;
                      const isMe = p.id === playerId;
                      const pDead = !p.is_alive;
                      const selectable = isActionTargetSelectable(p);
                      const selected = actionTargetId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          aria-label={p.name}
                          disabled={!selectable}
                          onClick={() => setActionTargetId(p.id)}
                          data-selection-state={selected ? "selected" : selectable ? "selectable" : "unavailable"}
                          className="player-selection-target absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-transform enabled:hover:scale-105"
                          style={{ left: cx, top: cy }}
                        >
                          <span className={`relative flex h-10 w-10 items-center justify-center rounded-full border-2 ${selected ? actionSelectedClass : isMe ? "border-primary bg-primary/20" : "border-border/50 bg-card"} ${!selectable ? "grayscale" : ""}`}>
                            <span className="font-display text-xs font-bold">
                              {p.name.charAt(0).toUpperCase()}
                            </span>
                            {pDead && (
                              <X className="absolute h-6 w-6 text-muted-foreground" strokeWidth={3} />
                            )}
                          </span>
                          <span className={`mt-0.5 max-w-[64px] truncate text-[10px] font-body ${selected ? actionAccentClass : "text-foreground"}`}>
                            {p.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  </>}
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={closeActionMode}
                      className="font-display"
                    >
                      {getTranslation(language).ui.actions.exit}
                    </Button>
                    <Button
                      type="button"
                      variant={actionMode === "v10" ? "destructive" : "default"}
                      disabled={(!isDoomsayerPower && !actionTargetId) || actionSubmitting}
                      onClick={confirmActionMode}
                      className="font-display"
                    >
                      <ActionIcon className="mr-2 h-4 w-4" />
                      {getTranslation(language).ui.actions.confirm}
                    </Button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={`role-${characterKey}`}
                  initial={{ opacity: 0, scale: 0.8, rotateY: 90 }}
                  animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                  exit={{ opacity: 0, scale: 0.8, rotateY: -90 }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className="space-y-4"
                >
                  <div data-character-card className={`space-y-4 rounded-lg border border-border bg-card p-6 shadow-md paper-texture ${isDead ? "grayscale opacity-60" : ""}`}>
                    {roleDef && displayRole ? (
                      <button
                        type="button"
                        onClick={() => openRulebook(displayRole)}
                        className="relative mx-auto block h-48 w-48 overflow-hidden rounded-lg border-2 border-primary/40 shadow-md"
                      >
                        <img
                          src={displayedRoleImage ?? roleDef.image}
                          alt={getRoleLabel(displayRole, language)}
                          className={`w-full h-full object-cover ${isDead ? "grayscale" : ""}`}
                        />
                        {isActorCopying && !isDogActorCopying && (
                          <img
                            src={getSkinImage("a04")}
                            alt={getRoleLabel("a04", language)}
                            title={getRoleLabel("a04", language)}
                            onClick={(event) => {
                              event.stopPropagation();
                              openRulebook("a04");
                            }}
                            className="absolute bottom-2 right-2 h-14 w-14 cursor-pointer rounded-md border-2 border-primary object-cover shadow-lg"
                          />
                        )}
                        {isMimeCopying && (
                          <img
                            src={getSkinImage("a03")}
                            alt={getRoleLabel("a03", language)}
                            title={getRoleLabel("a03", language)}
                            onClick={(event) => {
                              event.stopPropagation();
                              openRulebook("a03");
                            }}
                            className="absolute bottom-2 right-2 h-14 w-14 cursor-pointer rounded-md border-2 border-cyan-300 object-cover shadow-lg"
                          />
                        )}
                        {isBoneCollectorCopying && (
                          <img
                            src={getSkinImage("t05")}
                            alt={getRoleLabel("t05", language)}
                            title={getRoleLabel("t05", language)}
                            onClick={(event) => {
                              event.stopPropagation();
                              openRulebook("t05");
                            }}
                            className="absolute bottom-2 right-2 h-14 w-14 cursor-pointer rounded-md border-2 border-amber-300 object-cover shadow-lg"
                          />
                        )}
                        {ownerRoleId && !isDogActorCopying && (
                          <img
                            src={getSkinImage(ownerRoleId)}
                            alt={getRoleLabel(ownerRoleId, language)}
                            title={getRoleLabel(ownerRoleId, language)}
                            onClick={(event) => {
                              event.stopPropagation();
                              openRulebook(ownerRoleId);
                            }}
                            className="absolute bottom-2 left-2 h-14 w-14 rounded-md border-2 border-amber-400 object-cover shadow-lg"
                          />
                        )}
                        {isDogActorCopying && (
                          <div className="absolute bottom-2 left-2 h-14 w-14">
                            <img
                              src={getSkinImage("a02")}
                              alt={getRoleLabel("a02", language)}
                              onClick={(event) => {
                                event.stopPropagation();
                                openRulebook("a02");
                              }}
                              className="block h-full w-full cursor-pointer rounded-md border-2 border-amber-400 object-cover shadow-lg"
                              title={getRoleLabel("a02", language)}
                            />
                            <img
                              src={getSkinImage("a04")}
                              alt={getRoleLabel("a04", language)}
                              onClick={(event) => {
                                event.stopPropagation();
                                openRulebook("a04");
                              }}
                              className="absolute -bottom-1 -right-1 h-7 w-7 cursor-pointer rounded border-2 border-primary object-cover shadow"
                              title={getRoleLabel("a04", language)}
                            />
                          </div>
                        )}
                        {isDead && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <X className="w-24 h-24 text-muted-foreground" strokeWidth={2} />
                          </div>
                        )}
                      </button>
                    ) : null}
                    <p className="text-muted-foreground text-sm font-display tracking-widest uppercase">
                      {t("yourRole", language)}
                    </p>
                    <h2 className="font-display text-3xl font-bold text-gradient-blood">
                      {displayRole ? getRoleLabel(displayRole, language) : t("gmAssigning", language)}
                    </h2>
                    {characterMetadata.cupidCoupleNames?.length === 2 && (
                      <p className="text-sm" data-cupid-couple>
                        {t("objectiveLovers", language)}: {characterMetadata.cupidCoupleNames.join(" · ")}
                      </p>
                    )}
                    {objectiveIndicators.length > 0 && (
                      <div className="flex justify-center gap-2">
                        {objectiveIndicators.map((indicator) => (
                          <Popover key={indicator.id}>
                            <PopoverTrigger asChild>
                              <button
                                type="button"
                                className="h-10 w-10 rounded-md border border-border/60 bg-background/60 p-1 shadow"
                                aria-label={format(t("currentObjective", language), { objective: indicator.label })}
                              >
                                <img src={indicator.image} alt="" className="h-full w-full rounded-sm object-cover" />
                              </button>
                            </PopoverTrigger>
                            <PopoverContent className="w-64 text-sm" side="top">
                              {format(t("currentObjective", language), { objective: indicator.label })}
                            </PopoverContent>
                          </Popover>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {player.is_traveller ? travellerCopy.publicRole : t("keepSecret", language)}
                  </p>
                  {player.is_traveller && player.traveller_state === "ready" && player.seat_position == null && (
                    <p className="rounded border border-gold/40 bg-gold/10 p-2 text-xs text-gold">{travellerCopy.waitingPlacement}</p>
                  )}
                  {isParanoidPower && (
                    <div className="space-y-2">
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={!canStartAssassination}
                        onClick={() => {
                          setAssassinationMode(true);
                          setAssassinationTargetId(null);
                          setAssassinationMessage(null);
                        }}
                        className="w-full font-display tracking-wider"
                      >
                        <Crosshair className="mr-2 h-4 w-4" />
                        {t("assassinate", language)}
                      </Button>
                      {visiblePendingV10Request && (
                        <p className="text-xs text-yellow-400">
                          {t("assassinationRequestPending", language)}
                        </p>
                      )}
                    </div>
                  )}
                  {isAngelPower && (
                    <div className="space-y-2">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={!canStartResurrection}
                        onClick={() => {
                          setResurrectionMode(true);
                          setResurrectionTargetId(null);
                          setAssassinationMessage(null);
                        }}
                        className="w-full border-emerald-400/50 bg-emerald-500/10 font-display tracking-wider text-emerald-100 hover:bg-emerald-500/20"
                      >
                        <RotateCcw className="mr-2 h-4 w-4" />
                        {t("resurrectPlayer", language)}
                      </Button>
                      {visiblePendingV18Request && (
                        <p className="text-xs text-yellow-400">
                          {t("assassinationRequestPending", language)}
                        </p>
                      )}
                    </div>
                  )}
                  {isSpiderPower && (
                    <div className="space-y-2">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={!canStartWebChange}
                        onClick={() => {
                          setWebMode(true);
                          setWebTargetId(null);
                          setAssassinationMessage(null);
                        }}
                        className="w-full border-cyan-400/50 bg-cyan-500/10 font-display tracking-wider text-cyan-100 hover:bg-cyan-500/20"
                      >
                        <Eye className="mr-2 h-4 w-4" />
                        {t("changeWeb", language)}
                      </Button>
                      {visiblePendingV23Request && (
                        <p className="text-xs text-yellow-400">
                          {t("assassinationRequestPending", language)}
                        </p>
                      )}
                    </div>
                  )}
                  {isBoneCollector && !isBoneCollectorCopying && (
                    <div className="space-y-2">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={!canCopyLastDeadPlayer}
                        onClick={() => void sendBoneCollectorRequest()}
                        className="w-full border-amber-400/50 bg-amber-500/10 font-display tracking-wider text-amber-100 hover:bg-amber-500/20"
                      >
                        <Bone className="mr-2 h-4 w-4" />
                        {t("copyLastDeadPlayer", language)}
                      </Button>
                      {pendingT05Request && (
                        <p className="text-xs text-yellow-400">{t("assassinationRequestPending", language)}</p>
                      )}
                    </div>
                  )}
                  {assassinationMessage && (
                    <p className="text-xs text-muted-foreground">
                      {assassinationMessage}
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {!hidden && (
              <Button type="button" variant="secondary"
                onPointerDown={hidePrivateInterface}
                // Ignore the trailing pointer click of the hold that just revealed this button.
                onClick={event => { if (event.detail === 0) hidePrivateInterface(); }}
                className="w-full font-display tracking-wider">
                <EyeOff aria-hidden="true" className="h-4 w-4 mr-2" />
                {t("hideRole", language)}
              </Button>
            )}
          </div>
        )}
      </motion.div>

      {archangelModalOpen && (
        <GameModal
          open
          wide
          onClose={closeActionMode}
          title={actionTitle}
          closeLabel={getTranslation(language).ui.actions.close}
          footer={
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" onClick={closeActionMode} disabled={actionSubmitting}>
                {getTranslation(language).ui.actions.exit}
              </Button>
              <Button type="button" disabled={!resurrectionTargetId || actionSubmitting} onClick={confirmActionMode}>
                <RotateCcw className="mr-2 h-4 w-4" />
                {getTranslation(language).ui.actions.confirm}
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <ActionSelectionPrompt
              instruction={getTranslation(language).ui.phoneActions.chooseCharacter}
              selection={resurrectionTargetId ? getRoleLabel(resurrectionTargetId as RoleId, language) : null}
              selectionLabel={getTranslation(language).ui.phoneActions.selectedTarget}
              emptyLabel={getTranslation(language).ui.phoneActions.noCharacterSelected}
            />
            <RoleCardPicker
              roles={archangelRoles}
              selectedRoleId={resurrectionTargetId as RoleId | null}
              onSelect={(roleId) => setResurrectionTargetId(roleId)}
              language={language}
              disabled={actionSubmitting}
              accent="emerald"
              gridTestId="archangel-role-grid"
              sectionIdPrefix="archangel"
            />
          </div>
        </GameModal>
      )}

      {hiddenNightAction && playerId && <PlayerPhoneAction key={hiddenNightAction.id} session={hiddenNightAction} playerId={playerId}
        language={language} pending={phone.pending} connected={phone.connected} onSend={phone.send}
        onRoleClick={openRulebook} onClose={() => setDismissedNightAction(hiddenNightAction.id)} />}

      {!hidden && <RevealModal language={language} open={!!activeInformation}
        onClose={() => activeInformation && setDismissedInformation(`${activeInformation.id}:${activeInformation.revision}`)}
        title={activeInformation ? getRoleLabel(activeInformation.role, language) : ""}
        cards={activeInformation?.cards.map(card => presentInformationCard(card, language)) ?? []}
        dismissible={activeInformation?.role === "a03"} onRoleClick={(roleId) => openRulebook(roleId)} />}

      <RulebookModal
        open={rulebookOpen}
        onOpenChange={setRulebookOpen}
        language={language}
        roleId={rulebookRoleId}
        beginnerMode={phaseInfo?.beginnerMode ?? false}
        eightToElevenMode={isEightToElevenPlayerCount(roomPlayers.filter((p) => !p.is_traveller).length)}
      />
      {!hidden && <GameOverModal
        result={gameOverDismissed ? null : gameOver}
        onDismiss={() => setGameOverDismissed(true)}
      />}
      {!hidden && gameLogSnapshot && (
        <GameLogModal
          open={gameLogOpen}
          onOpenChange={setGameLogOpen}
          language={language}
          events={gameLogSnapshot.events}
          runtimeMs={gameLogSnapshot.runtimeMs}
          players={gameLogSnapshot.players}
          roleAssignments={gameLogSnapshot.roleAssignments}
          playerStatuses={gameLogSnapshot.playerStatuses}
          permanentlyDead={new Set(gameLogSnapshot.permanentlyDead)}
          playerEffects={Object.fromEntries(
            Object.entries(gameLogSnapshot.playerEffects).map(([id, effects]) => [id, new Set(effects)]),
          )}
          poisonedPlayerId={gameLogSnapshot.poisonedPlayerId}
          poisonedPlayerIds={new Set(gameLogSnapshot.poisonedPlayerIds)}
          illusionPlayerId={gameLogSnapshot.illusionPlayerId}
          illusionPlayerIds={new Set(gameLogSnapshot.illusionPlayerIds)}
        />
      )}
    </PhaseAtmosphere>
    </LanguageContext.Provider>
  );
};

export default PlayerView;
