import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { createPlayerActionRequestId } from "@/lib/playerActions";
import { createRandomId } from "@/lib/randomId";
import {
  applyPhoneCommand, isRevealedAlly, getHuntConsensus, getPriestConsensus, getPhoneMinimumTargetCount, getPhoneParticipants, getPhoneTargetCount, getPhoneView, isPhoneTarget, isWhiteWolfSolo, reconcilePhoneSession,
  type PhoneAction, type PhoneCommand, type PhoneSession, type PhoneView, type PhoneWorld,
} from "@/lib/phoneActions";
import { PHONE_MODE, type PhoneMode } from "@/lib/phoneActionModes";
import { broadcastOnSubscription, canBroadcast } from "@/lib/realtimeBroadcast";
import { isInformationViews, type InformationResult, type InformationView } from "@/lib/information";

type Channel = ReturnType<typeof supabase.channel>;
const topic = (roomId: string, playerId: string) => `phone-${roomId}-${playerId}`;
const REVEAL_CACHE_FIELDS = [
  [PHONE_MODE.SANTA_DELIVER, "santaSessions"],
  [PHONE_MODE.SHEPHERD_COMPARE, "shepherdSessions"],
  [PHONE_MODE.MONKEY_TAMER_REVEAL, "monkeySessions"],
  [PHONE_MODE.FOX_TAMER_CHECK, "foxSessions"],
  [PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK, "investigatorSessions"],
  [PHONE_MODE.WASHERWOMAN_CHECK, "washerwomanSessions"],
  [PHONE_MODE.GYPSY_POISON_CHECK, "gypsySessions"],
  [PHONE_MODE.GAMBLER_GUESS, "gamblerSessions"],
  [PHONE_MODE.PRIEST_CONFESSION, "priestSessions"],
] as const;
type CachedMode = typeof REVEAL_CACHE_FIELDS[number][0];
type RevealCache = Map<CachedMode, Record<string, PhoneSession>>;
const EMPTY_SAVED_SESSIONS: Record<string, PhoneSession> = {};

function isCachedMode(mode: PhoneMode): mode is CachedMode {
  return REVEAL_CACHE_FIELDS.some(([candidate]) => candidate === mode);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function restorePhoneSession(value: unknown, world: PhoneWorld) {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.lineKey !== "string"
    || !Object.values(PHONE_MODE).some((mode) => mode === value.mode)
    || !Array.isArray(value.participantIds) || !value.participantIds.every((id) => typeof id === "string")
    || !isRecord(value.votes) || !isRecord(value.sequences)) return null;
  return reconcilePhoneSession(value as PhoneSession, world);
}

export type PhoneSessionRequest = { mode: PhoneMode; lineKey: string; sourcePlayerId: string | null; progressOrder?: number | null };

export function useGMPhoneActions({ roomId, contextKey, enabled, canAcceptCommand, checkpointRevision, authorityRevision, world, onAction, onComplete, commitAction, commitSession, commitSessions, savedSessions = EMPTY_SAVED_SESSIONS, informationResults = [] }: {
  roomId?: string;
  contextKey: string;
  enabled: boolean;
  canAcceptCommand?: () => boolean;
  checkpointRevision?: () => number;
  authorityRevision?: number;
  world: PhoneWorld;
  onAction: (action: PhoneAction) => void;
  onComplete?: (session: PhoneSession) => void;
  /** Complete/acknowledge only after the resolved gameplay command is durable. */
  commitAction?: (action: PhoneAction | undefined, session: PhoneSession) => Promise<boolean | PhoneSession>;
  /** GM authorization/closure uses the same checkpoint boundary as completion. */
  commitSession?: (session: PhoneSession | null, intent?: "progress") => Promise<boolean>;
  /** Authorize related independent actions in one checkpoint command. */
  commitSessions?: (sessions: PhoneSession[]) => Promise<boolean>;
  savedSessions?: Record<string, PhoneSession>;
  informationResults?: InformationResult[];
}) {
  const [session, setSession] = useState<PhoneSession | null>(null);
  const [sessions, setSessions] = useState<PhoneSession[]>([]);
  const current = useRef({ session, sessions, world, onAction, onComplete, commitAction, commitSession, commitSessions, enabled, canAcceptCommand, checkpointRevision, contextKey, savedSessions, informationResults });
  current.current = { ...current.current, world, onAction, onComplete, commitAction, commitSession, commitSessions, enabled, canAcceptCommand, checkpointRevision, contextKey, savedSessions, informationResults };
  const actionInFlight = useRef(false);
  const pendingAuthorization = useRef<{ session: PhoneSession | null } | null>(null);
  const savedSessionsKey = JSON.stringify(savedSessions);
  const playerIdsKey = world.players.map((p) => p.id).sort().join(",");
  const channels = useRef(new Map<string, Channel>());
  const acknowledgments = useRef(new Map<string, string>());
  const publishedViews = useRef(new Map<string, string>());
  const revision = useRef(Date.now());
  const revealCache = useRef<RevealCache>(new Map());
  const storageKey = roomId ? `wotct_phone_${roomId}` : null;

  const publish = useCallback((playerId?: string, force = false) => {
    const state = current.current;
    if (state.canAcceptCommand?.() === false) return;
    for (const [id, channel] of channels.current) {
      if (playerId && id !== playerId) continue;
      if (!canBroadcast(channel)) continue;
      const view = {
        session: state.enabled ? getPhoneView(state.sessions.find(s => s.visible !== false && s.participantIds.includes(id)) ?? null, id, state.world) : null,
        acknowledged: acknowledgments.current.get(id),
        information: state.enabled ? state.informationResults.filter(r => r.receiverId === id).map(({ id: resultId, role, revision: resultRevision, visible, cards }) => ({ id: resultId, role, revision: resultRevision, visible, cards })) : [],
      };
      const signature = JSON.stringify(view);
      if (!force && publishedViews.current.get(id) === signature) continue;
      publishedViews.current.set(id, signature);
      revision.current = Math.max(Date.now(), revision.current + 1);
      void broadcastOnSubscription(channel, "state", {
        revision: revision.current,
        ...(state.checkpointRevision && { checkpointRevision: state.checkpointRevision() }),
        ...view,
      });
    }
  }, []);

  // Commit before executing an action, so retried phone messages cannot execute it twice.
  const commit = useCallback((next: PhoneSession | null, replacement?: PhoneSession[]) => {
    const active = replacement ?? (next ? (current.current.sessions.some(s => s.id === next.id)
      ? current.current.sessions.map(s => s.id === next.id ? next : s) : [...current.current.sessions, next]).filter(s => s.visible !== false) : []);
    current.current.sessions = active;
    current.current.session = next?.visible !== false && next ? next : active[0] ?? null;
    if (next && isCachedMode(next.mode)) {
      const sessions = revealCache.current.get(next.mode) ?? {};
      // Script controls reuse this source's result.
      for (const [key, entry] of Object.entries(sessions)) {
        if (entry.sourcePlayerId === next.sourcePlayerId) delete sessions[key];
      }
      sessions[next.lineKey] = next;
      revealCache.current.set(next.mode, sessions);
    }
    setSession(current.current.session);
    setSessions(active);
    if (storageKey) {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify({
          contextKey: current.current.contextKey,
          session: next,
          sessions: active,
          ...Object.fromEntries(REVEAL_CACHE_FIELDS.map(([mode, key]) => [key, revealCache.current.get(mode) ?? {}])),
        }));
      } catch { /* Gameplay still works when browser storage is unavailable. */ }
    }
    publish();
  }, [publish, storageKey]);

  const saveProgress = useCallback(async (next: PhoneSession | null) => {
    if (actionInFlight.current || current.current.canAcceptCommand?.() === false) return false;
    if (JSON.stringify(next) === JSON.stringify(current.current.sessions.find(s => s.id === next?.id) ?? null)) return true;
    if (!current.current.commitSession) { commit(next); return true; }
    actionInFlight.current = true;
    try {
      const saved = await current.current.commitSession(next, "progress");
      if (saved) commit(next);
      return saved;
    } catch { return false; }
    finally { actionInFlight.current = false; }
  }, [commit]);

  const authorize = useCallback((next: PhoneSession | null): boolean | Promise<boolean> => {
    if (actionInFlight.current || current.current.canAcceptCommand?.() === false) return false;
    if (pendingAuthorization.current && pendingAuthorization.current.session?.id !== next?.id) return false;
    if (!current.current.commitSession) { commit(next, next ? [next] : []); return true; }
    pendingAuthorization.current ??= { session: next };
    next = pendingAuthorization.current.session;
    actionInFlight.current = true;
    return current.current.commitSession(next).then(saved => {
      if (saved) { pendingAuthorization.current = null; commit(next, next ? [next] : []); }
      return saved;
    }).catch(() => false).finally(() => { actionInFlight.current = false; });
  }, [commit]);

  useEffect(() => { if (authorityRevision !== undefined) pendingAuthorization.current = null; }, [authorityRevision]);

  useEffect(() => {
    // A checkpoint can arrive before the roster on refresh. Do not replace a
    // recoverable authorization with an empty local snapshot while it loads.
    if (enabled && current.current.world.players.length === 0) return;
    let restored: PhoneSession[] = [];
    let hasLocalSnapshot = false;
    revealCache.current.clear();
    if (storageKey && enabled && !current.current.commitSession) {
      try {
        const stored: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
        if (isRecord(stored) && stored.contextKey === contextKey) {
          hasLocalSnapshot = true;
          for (const [mode, key] of REVEAL_CACHE_FIELDS) {
            const sessions = stored[key];
            if (!isRecord(sessions)) continue;
            const valid = Object.entries(sessions).flatMap(([lineKey, value]) => {
              const entry = restorePhoneSession(value, current.current.world);
              return entry?.mode === mode ? [[lineKey, entry] as const] : [];
            });
            revealCache.current.set(mode, Object.fromEntries(valid));
          }
          restored = Array.isArray(stored.sessions) ? stored.sessions.flatMap(value => {
            const entry = restorePhoneSession(value, current.current.world);
            return entry && (!entry.cycleId || Object.values(current.current.savedSessions).some(s => s.id === entry.id)) ? [entry] : [];
          }) : [];
          for (const [mode, entries] of revealCache.current) revealCache.current.set(mode, Object.fromEntries(Object.entries(entries)
            .filter(([, s]) => !s.cycleId || Object.values(current.current.savedSessions).some(saved => saved.id === s.id))));
        }
      } catch { /* Ignore obsolete or invalid local snapshots. */ }
    }
    if (enabled) {
      for (const entry of Object.values(current.current.savedSessions)) {
        if (isCachedMode(entry.mode)) {
          const sessions = revealCache.current.get(entry.mode) ?? {};
          const local = sessions[entry.lineKey];
          sessions[entry.lineKey] = { ...entry, ...(local?.id === entry.id ? { visible: local.visible } : {}) };
          revealCache.current.set(entry.mode, sessions);
        }
        const local = restored.find(s => s.id === entry.id);
        restored = restored.filter(s => s.id !== entry.id);
        if (entry.visible === true || local && entry.visible !== false) {
          const authorized = reconcilePhoneSession(entry, current.current.world);
          if (authorized && (!hasLocalSnapshot || local)) restored.push(authorized);
        }
      }
    }
    // Wait for the GM snapshot to load before touching a recoverable phone session.
    restored.sort((a, b) => (a.groupOrder ?? 0) - (b.groupOrder ?? 0));
    if (enabled) commit(restored[0] ?? null, restored);
    else {
      current.current.session = null;
      current.current.sessions = [];
      setSession(null);
      setSessions([]);
      publish();
    }
  }, [commit, contextKey, enabled, publish, storageKey, savedSessionsKey, playerIdsKey]);

  useEffect(() => {
    if (!enabled) return;
    const active = current.current.sessions;
    const next = active.flatMap(s => { const valid = reconcilePhoneSession(s, world); return valid ? [valid] : []; });
    if (next.length !== active.length || next.some((s, i) => s !== active[i])) commit(next[0] ?? null, next);
    else publish();
  }, [commit, enabled, publish, world, informationResults]);
  useEffect(() => { publish(); }, [authorityRevision, publish]);

  useEffect(() => {
    if (!roomId) return;
    const ids = playerIdsKey ? playerIdsKey.split(",") : [];
    for (const playerId of ids) {
      const channel = supabase.channel(topic(roomId, playerId));
      channels.current.set(playerId, channel);
      channel.on("broadcast", { event: "request" }, ({ payload }) => {
        if (payload?.type === "sync") { publish(playerId, true); return; }
        // The phone retries its pending command. Leave it unacknowledged while the GM has a write in flight.
        if (actionInFlight.current || !current.current.enabled || current.current.canAcceptCommand?.() === false || !payload || typeof payload.id !== "string") return;
        const retry = acknowledgments.current.get(playerId) === payload.id;
        const requested = current.current.sessions.find(s => s.id === payload.sessionId && s.visible !== false);
        if (!requested) { acknowledgments.current.set(playerId, payload.id); publish(playerId, true); return; }
        const result = applyPhoneCommand(requested, playerId, payload as PhoneCommand, current.current.world);
        const acknowledge = () => { acknowledgments.current.set(playerId, payload.id); };
        if (!result.session) { acknowledge(); commit(null, current.current.sessions.filter(s => s.id !== requested.id)); return; }
        if ((result.action || result.completedSession) && result.session && current.current.commitAction) {
          actionInFlight.current = true;
          void current.current.commitAction(result.action, result.completedSession ?? result.session).then(saved => {
            if (!saved) return;
            acknowledge(); commit(typeof saved === "object" ? saved : result.session);
          }).catch(() => undefined).finally(() => { actionInFlight.current = false; });
        } else if (current.current.commitSession) {
          void saveProgress(result.session).then(saved => { if (saved) { acknowledge(); publish(playerId, true); } });
        } else {
          acknowledge(); commit(result.session);
          if (result.action) current.current.onAction(result.action);
          if (result.completedSession) current.current.onComplete?.(result.completedSession);
        }
        // A retried command must receive its acknowledgment even when its view
        // has not changed (the previous response may have been lost).
        if (retry) publish(playerId, true);
      }).subscribe((status) => { if (status === "SUBSCRIBED") publish(playerId, true); });
    }
    const activeChannels = channels.current;
    const activePublishedViews = publishedViews.current;
    return () => {
      for (const channel of activeChannels.values()) void supabase.removeChannel(channel);
      activeChannels.clear();
      activePublishedViews.clear();
    };
  }, [commit, playerIdsKey, publish, roomId, saveProgress]);

  const prepareSession = useCallback(({ mode, lineKey, sourcePlayerId, progressOrder = null }: PhoneSessionRequest): PhoneSession | null => {
    if (mode === PHONE_MODE.SECRET_LOVER_CHECK && !getPhoneParticipants(mode, sourcePlayerId, current.current.world).length) return null;
    if (isCachedMode(mode)) {
      const sessions = revealCache.current.get(mode) ?? {};
      const saved = sessions[lineKey] ?? Object.values(sessions).find((entry) => entry.sourcePlayerId === sourcePlayerId);
      const cached = reconcilePhoneSession(saved ?? null, current.current.world);
      if (cached) return { ...cached, lineKey, progressOrder, visible: true };
    } else {
      const saved = Object.values(current.current.savedSessions).find(entry => entry.mode === mode
        && entry.lineKey === lineKey && entry.sourcePlayerId === sourcePlayerId);
      const cached = reconcilePhoneSession(saved ?? null, current.current.world);
      if (cached) return { ...cached, visible: true };
    }
    const participantIds = getPhoneParticipants(mode, sourcePlayerId, current.current.world);
    if (participantIds.length === 0) return null;
    return {
      id: createRandomId(), lineKey, mode, sourcePlayerId, progressOrder, participantIds, visible: true,
      ...(mode === PHONE_MODE.WEREWOLF_HUNT && lineKey.endsWith(":cubSecondHunt") ? { excludedHuntTargets: current.current.world.packHuntTargets } : {}),
      ...(mode === PHONE_MODE.WEREWOLF_ALLIES ? { allyPlayerIds: current.current.world.players.filter(isRevealedAlly).map(p => p.id) } : {}),
      votes: {}, sequences: {}, minTargetCount: getPhoneMinimumTargetCount(mode),
      targetCount: getPhoneTargetCount(mode, sourcePlayerId, current.current.world),
      ...(mode === PHONE_MODE.JESTER_ASSASSINATION ? {
        jesterExecutionId: current.current.world.jesterExecutionIdsBySource?.[sourcePlayerId ?? ""],
        eligibleTargetPlayerIds: current.current.world.jesterTargetsBySource?.[sourcePlayerId ?? ""] ?? [],
      } : {}),
      ...(mode === PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION ? { whiteWolfSolo: isWhiteWolfSolo(sourcePlayerId, current.current.world) } : {}),
    };
  }, []);

  const toggle = useCallback((mode: PhoneMode, lineKey: string, sourcePlayerId: string | null, progressOrder: number | null = null) => {
    if (!current.current.enabled) return false;
    if (pendingAuthorization.current) {
      const pending = pendingAuthorization.current.session;
      if (pending?.mode !== mode || pending.sourcePlayerId !== sourcePlayerId || pending.lineKey !== lineKey) return false;
      return authorize(pending);
    }
    if (current.current.sessions.some(s => s.lineKey === lineKey && s.visible !== false)) {
      const closed = authorize(null);
      return typeof closed === "boolean" ? false : closed.then(() => false);
    }
    const next = prepareSession({ mode, lineKey, sourcePlayerId, progressOrder });
    if (!next) return false;
    const opened = authorize(next);
    if (mode === PHONE_MODE.WEREWOLF_ALLIES && !current.current.commitSession) {
      if (typeof opened === "boolean") { if (opened) current.current.onComplete?.(next); }
      else void opened.then(saved => { if (saved) current.current.onComplete?.(next); });
    }
    return opened;
  }, [authorize, prepareSession]);

  const pendingGroup = useRef<{ key: string; sessions: PhoneSession[] } | null>(null);
  useEffect(() => { if (authorityRevision !== undefined) pendingGroup.current = null; }, [authorityRevision]);
  const toggleGroup = useCallback(async (requests: PhoneSessionRequest[]) => {
    if (!current.current.enabled || actionInFlight.current || current.current.canAcceptCommand?.() === false) return false;
    const key = JSON.stringify(requests);
    if (pendingGroup.current && pendingGroup.current.key !== key) return false;
    const prepared = pendingGroup.current?.sessions ?? requests.flatMap(request => {
      const next = prepareSession(request); return next ? [next] : [];
    });
    if (!prepared.length) return false;
    const closing = prepared.every(s => current.current.sessions.some(active => active.id === s.id));
    const groupId = prepared[0].groupId ?? createRandomId();
    const next = pendingGroup.current?.sessions ?? prepared.map((s, groupOrder) => ({ ...s, groupId, groupOrder, visible: !closing }));
    if (!current.current.commitSessions && current.current.commitSession) return false;
    pendingGroup.current ??= { key, sessions: next };
    actionInFlight.current = true;
    try {
      const saved = await (current.current.commitSessions?.(next) ?? true);
      if (saved) { pendingGroup.current = null; const visible = next.filter(s => s.visible !== false); commit(visible[0] ?? null, visible); }
      return saved && !closing;
    } catch { return false; }
    finally { actionInFlight.current = false; }
  }, [commit, prepareSession]);

  const resolveHunt = useCallback((sessionId: string, targetPlayerId: string, accepted: boolean) => {
    const latest = reconcilePhoneSession(current.current.sessions.find(s => s.id === sessionId) ?? null, current.current.world);
    if (actionInFlight.current) return;
    if (!latest || latest.completed || latest.id !== sessionId || getHuntConsensus(latest) !== targetPlayerId) { commit(latest); return; }
    if (!accepted) { void saveProgress({ ...latest, votes: {} }); return; }
    const completed = { ...latest, pendingTargetPlayerId: targetPlayerId, completed: true };
    const action: PhoneAction = { action: "kill", targetPlayerId, sourcePlayerId: latest.sourcePlayerId };
    if (current.current.commitAction) {
      actionInFlight.current = true;
      void current.current.commitAction(action, completed).then(saved => { if (saved) commit(typeof saved === "object" ? saved : completed); })
        .catch(() => undefined).finally(() => { actionInFlight.current = false; });
    } else {
      current.current.onAction(action); commit(completed); current.current.onComplete?.(completed);
    }
  }, [commit, saveProgress]);

  const active = enabled ? reconcilePhoneSession(session, world) : null;
  const sendGM = useCallback((type: PhoneCommand["type"], targetPlayerId?: string, targetPlayerIds?: string[], targetRoleId?: PhoneCommand["targetRoleId"], sessionId?: string) => {
    const latest = reconcilePhoneSession(sessionId ? current.current.sessions.find(s => s.id === sessionId) ?? null : current.current.session, current.current.world);
    if (actionInFlight.current || !current.current.enabled || !latest) return;
    if (latest.mode === PHONE_MODE.WEREWOLF_HUNT && type === "confirm") {
      const target = current.current.world.players.find((p) => p.id === targetPlayerId && isPhoneTarget(latest, p));
      if (!target || latest.completed) return;
      const completed = { ...latest, pendingTargetPlayerId: target.id, completed: true };
      const action: PhoneAction = { action: "kill", targetPlayerId: target.id, sourcePlayerId: latest.sourcePlayerId };
      if (current.current.commitAction) {
        actionInFlight.current = true;
        void current.current.commitAction(action, completed).then(saved => { if (saved) commit(typeof saved === "object" ? saved : completed); })
          .catch(() => undefined).finally(() => { actionInFlight.current = false; });
      } else {
        current.current.onAction(action); commit(completed); current.current.onComplete?.(completed);
      }
      return;
    }
    const source = latest.sourcePlayerId ?? latest.participantIds[0];
    if (!source) return;
    const result = applyPhoneCommand(latest, source, {
      id: createPlayerActionRequestId("gm", targetPlayerId ?? type), sessionId: latest.id,
      sequence: Math.max(Date.now(), (latest.sequences[source] ?? 0) + 1), type, targetPlayerId, targetPlayerIds, targetRoleId,
    }, current.current.world);
    // A GM selection is authoritative but is not a command from the phone.
    // Preserve its sequence for subsequent phone submissions.
    if (result.session) result.session = { ...result.session, sequences: latest.sequences };
    if ((result.action || result.completedSession) && result.session && current.current.commitAction) {
      actionInFlight.current = true;
      void current.current.commitAction(result.action, result.completedSession ?? result.session).then(saved => { if (saved) commit(typeof saved === "object" ? saved : result.session); })
        .catch(() => undefined).finally(() => { actionInFlight.current = false; });
    } else if (current.current.commitSession) {
      void saveProgress(result.session);
    } else {
      commit(result.session);
      if (result.action) current.current.onAction(result.action);
      if (result.completedSession) current.current.onComplete?.(result.completedSession);
    }
  }, [commit, saveProgress]);
  /** A GM drop already supplies its target: resolve it in one durable command. */
  const pendingTarget = useRef<{ key: string; action?: PhoneAction; session: PhoneSession } | null>(null);
  useEffect(() => { if (authorityRevision !== undefined) pendingTarget.current = null; }, [authorityRevision]);
  const confirmTarget = useCallback(async (request: PhoneSessionRequest, targetPlayerId: string) => {
    if (!current.current.enabled || actionInFlight.current || current.current.canAcceptCommand?.() === false) return false;
    const key = JSON.stringify({ request, targetPlayerId });
    if (pendingTarget.current && pendingTarget.current.key !== key) return false;
    if (!pendingTarget.current) {
      const next = prepareSession(request), source = next?.sourcePlayerId ?? next?.participantIds[0];
      if (!next || !source) return false;
      const result = applyPhoneCommand(next, source, { id: createPlayerActionRequestId("gm", targetPlayerId), sessionId: next.id,
        sequence: Math.max(Date.now(), (next.sequences[source] ?? 0) + 1), type: "confirm", targetPlayerId, targetPlayerIds: [targetPlayerId] }, current.current.world);
      if (!result.session || !result.action && !result.completedSession) return false;
      pendingTarget.current = { key, action: result.action, session: { ...(result.completedSession ?? result.session), sequences: next.sequences } };
    }
    const { action, session: completed } = pendingTarget.current;
    actionInFlight.current = true;
    try {
      const saved = current.current.commitAction ? await current.current.commitAction(action, completed) : true;
      if (!saved) return false;
      pendingTarget.current = null;
      if (!current.current.commitAction) { if (action) current.current.onAction(action); current.current.onComplete?.(completed); }
      const resolved = typeof saved === "object" ? saved : completed;
      commit(resolved, [resolved]); return true;
    } catch { return false; }
    finally { actionInFlight.current = false; }
  }, [commit, prepareSession]);
  const resolveColossus = useCallback((sessionId: string, targetPlayerId: string, accepted: boolean) => {
    if (actionInFlight.current) return;
    const latest = reconcilePhoneSession(current.current.sessions.find(s => s.id === sessionId) ?? null, current.current.world);
    if (!latest || latest.completed || latest.mode !== PHONE_MODE.COLOSSUS_RETALIATION || latest.id !== sessionId || latest.pendingTargetPlayerId !== targetPlayerId) { commit(latest); return; }
    if (!accepted) { void saveProgress({ ...latest, pendingTargetPlayerId: undefined }); return; }
    const completed = { ...latest, completed: true };
    const action: PhoneAction = { action: PHONE_MODE.COLOSSUS_RETALIATION, targetPlayerId, sourcePlayerId: latest.sourcePlayerId };
    if (current.current.commitAction) {
      actionInFlight.current = true;
      void current.current.commitAction(action, completed).then(saved => { if (saved) commit(typeof saved === "object" ? saved : completed); })
        .catch(() => undefined).finally(() => { actionInFlight.current = false; });
    } else {
      current.current.onAction(action); commit(completed); current.current.onComplete?.(completed);
    }
  }, [commit, saveProgress]);
  const resolvePriest = useCallback((sessionId: string, targetPlayerId: string, accepted: boolean) => {
    const latest = reconcilePhoneSession(current.current.sessions.find(s => s.id === sessionId) ?? null, current.current.world);
    const consensus = getPriestConsensus(latest);
    if (!latest || latest.mode !== PHONE_MODE.PRIEST_CONFESSION || latest.id !== sessionId
      || (latest.pendingTargetPlayerId !== targetPlayerId && consensus !== targetPlayerId)) {
      commit(latest);
      return;
    }
    if (!accepted) {
      void saveProgress({ ...latest, pendingTargetPlayerId: undefined, votes: {} });
      return;
    }
    const target = current.current.world.players.find((player) => player.id === targetPlayerId);
    const roleId = target?.illusion ? "m11" : target?.disguisedRole ?? target?.displayRole ?? target?.abilityRole;
    if (!roleId) {
      void saveProgress({ ...latest, pendingTargetPlayerId: undefined, votes: {} });
      return;
    }
    const revealed = { ...latest, pendingTargetPlayerId: undefined, votes: {}, priestReveal: { targetPlayerId, roleId } };
    const action: PhoneAction = { action: PHONE_MODE.PRIEST_CONFESSION, targetPlayerId, sourcePlayerId: latest.sourcePlayerId };
    if (current.current.commitAction) {
      if (actionInFlight.current) return;
      actionInFlight.current = true;
      void current.current.commitAction(action, revealed).then(saved => { if (saved) commit(typeof saved === "object" ? saved : revealed); })
        .catch(() => undefined).finally(() => { actionInFlight.current = false; });
    } else {
      current.current.onAction(action); current.current.onComplete?.(revealed); commit(revealed);
    }
  }, [commit, saveProgress]);
  const close = useCallback(() => { void authorize(null); }, [authorize]);
  const closeSession = useCallback((sessionId: string) => {
    const latest = current.current.sessions.find(s => s.id === sessionId);
    if (latest) void saveProgress({ ...latest, visible: false });
  }, [saveProgress]);
  const reset = useCallback(() => {
    revealCache.current.clear();
    commit(null);
  }, [commit]);
  const monkeySourceIds = Object.values(revealCache.current.get(PHONE_MODE.MONKEY_TAMER_REVEAL) ?? {})
    .flatMap((entry) => entry.monkeyReveal && entry.sourcePlayerId ? [entry.sourcePlayerId] : []);
  return { session: active, sessions: enabled ? sessions.filter(s => s.visible !== false) : [], toggle, toggleGroup, close, closeSession, reset, confirmTarget, sendGM, resolveColossus, resolvePriest, monkeySourceIds, consensus: getHuntConsensus(active), resolveHunt };
}

export function usePlayerPhoneActions(roomId?: string, playerId?: string) {
  const [session, setSession] = useState<PhoneView | null>(null);
  const [information, setInformation] = useState<InformationView[]>([]);
  const [pending, setPending] = useState(false);
  const [connected, setConnected] = useState(false);
  const channelRef = useRef<Channel | null>(null);
  const pendingCommand = useRef<PhoneCommand | null>(null);
  const sequence = useRef(0);
  const lastRevision = useRef(0);
  const lastCheckpointRevision = useRef(-1);
  const lastResponse = useRef(0);
  const activeSession = useRef<PhoneView | null>(null);
  const nextSyncAt = useRef(0);
  const requestSync = useRef<() => void>(() => undefined);

  useEffect(() => {
    setSession(null);
    setInformation([]);
    setPending(false);
    pendingCommand.current = null;
    lastRevision.current = 0;
    lastCheckpointRevision.current = -1;
    lastResponse.current = 0;
    activeSession.current = null;
    nextSyncAt.current = 0;
    setConnected(false);
    if (!roomId || !playerId) return;
    const channel = supabase.channel(topic(roomId, playerId));
    channelRef.current = channel;
    // Stagger background recovery checks across phones. Pushes still open and
    // update actions immediately; open actions and pending commands recover quickly.
    const stagger = Array.from(playerId).reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0, 0) % 2500;
    const sync = (force = false) => {
      if (!navigator.onLine || document.visibilityState === "hidden") return;
      const now = Date.now();
      if (!force && now < nextSyncAt.current) return;
      if (now - lastResponse.current > (activeSession.current ? 8000 : 70000)) setConnected(false);
      void broadcastOnSubscription(channel, "request", pendingCommand.current ?? { type: "sync" });
      nextSyncAt.current = now + (pendingCommand.current || activeSession.current ? 2500 : 30000 + stagger);
    };
    // An explicit disclosure must first reconcile closures/corrections missed while hidden.
    requestSync.current = () => { setConnected(false); sync(true); };
    channel.on("broadcast", { event: "state" }, ({ payload }) => {
      if (typeof payload?.revision !== "number") return;
      if (typeof payload.checkpointRevision === "number" && Number.isSafeInteger(payload.checkpointRevision) && payload.checkpointRevision >= 0) {
        if (payload.checkpointRevision < lastCheckpointRevision.current) return;
        lastCheckpointRevision.current = payload.checkpointRevision;
      } else if (lastCheckpointRevision.current >= 0 || payload.revision <= lastRevision.current) return;
      lastRevision.current = payload.revision;
      lastResponse.current = Date.now();
      setConnected(true);
      setSession(payload.session ?? null);
      setInformation(isInformationViews(payload.information) ? payload.information : []);
      activeSession.current = payload.session ?? null;
      if (!payload.session || pendingCommand.current?.sessionId !== payload.session.id
        || payload.acknowledged === pendingCommand.current?.id) {
        pendingCommand.current = null;
        setPending(false);
      }
      nextSyncAt.current = Date.now() + (pendingCommand.current || activeSession.current ? 2500 : 30000 + stagger);
    }).subscribe((status) => {
      if (status !== "SUBSCRIBED") setConnected(false);
      if (status === "SUBSCRIBED") sync(true);
    });
    const interval = window.setInterval(() => sync(), 2500);
    const recover = () => sync(true);
    const reconnect = () => { setConnected(false); recover(); };
    const disconnected = () => setConnected(false);
    window.addEventListener("focus", recover);
    window.addEventListener("online", reconnect);
    window.addEventListener("offline", disconnected);
    document.addEventListener("visibilitychange", recover);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", recover);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("offline", disconnected);
      document.removeEventListener("visibilitychange", recover);
      void supabase.removeChannel(channel);
      channelRef.current = null;
      requestSync.current = () => undefined;
    };
  }, [roomId, playerId]);

  const send = useCallback((type: PhoneCommand["type"], targetPlayerId?: string, targetPlayerIds?: string[], targetRoleId?: PhoneCommand["targetRoleId"]) => {
    if (!session || !channelRef.current) return;
    sequence.current = Math.max(Date.now(), sequence.current + 1);
    const command: PhoneCommand = { id: createPlayerActionRequestId(playerId ?? "phone", targetPlayerId ?? targetRoleId ?? type), sessionId: session.id, sequence: sequence.current, type, targetPlayerId, targetPlayerIds, targetRoleId };
    pendingCommand.current = command;
    setPending(true);
    nextSyncAt.current = Date.now() + 2500;
    void broadcastOnSubscription(channelRef.current, "request", command);
  }, [playerId, session]);

  const refresh = useCallback(() => requestSync.current(), []);
  return { session, information, pending, connected, send, refresh };
}
