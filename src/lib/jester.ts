import type { GMGameState } from "./gmGameState";
import { PHONE_MODE } from "./phoneActionModes";
import { powerRoles } from "./powerUsage";
import { replayAttacks } from "./attackResolution";
import { resolveVigilanteTarget } from "./vigilante";
import type { StatusEffect } from "./effects";

/** One execution, rather than a charge or a permanent list of enemies. */
export type JesterExecution = {
  deathId: string;
  playerId: string;
  night: number;
  cancelled: boolean;
  resolution: { selectedId: string; actualId: string | null; sessionId: string; markedPlayerIds: string[] } | null;
};

export function isJesterExecutions(value: unknown): value is JesterExecution[] {
  const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 200;
  const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  return Array.isArray(value) && value.length <= 1000 && value.every(v => record(v) && id(v.deathId) && id(v.playerId)
    && Number.isSafeInteger(v.night) && Number(v.night) > 0 && typeof v.cancelled === "boolean"
    && (v.resolution === null || record(v.resolution) && id(v.resolution.selectedId)
      && (v.resolution.actualId === null || id(v.resolution.actualId)) && id(v.resolution.sessionId)
      && Array.isArray(v.resolution.markedPlayerIds) && v.resolution.markedPlayerIds.every(id)
      && new Set(v.resolution.markedPlayerIds).size === v.resolution.markedPlayerIds.length))
    && new Set(value.map(v => v.deathId)).size === value.length;
}

/** Called in death finalization/correction commands, while execution provenance exists. */
export function reconcileJesterExecutions(state: GMGameState): GMGameState {
  const outcomes = replayAttacks(state.gameplay.attacks).outcomes;
  let executions = state.jesterExecutions.map(execution => {
    const death = state.gameplay.deaths.records.find(d => d.id === execution.deathId);
    const executionStillValid = death && !death.revoked && !death.returned && state.permanentlyDead.has(execution.playerId)
      && powerRoles(state)[execution.playerId] === "m09"
      && (death.cycleId !== state.gameplay.cycle.id || state.gameplay.attacks.events.some(a => a.kind === "attack"
        && a.attackKind === "execution" && death.attackIds.includes(a.id) && outcomes[a.id] === "successful"));
    const expired = execution.night < state.nightNumber || execution.night === state.nightNumber && state.gameCyclePhase !== "night";
    return !execution.resolution && (!executionStillValid || expired) ? { ...execution, cancelled: true } : execution;
  });
  for (const death of state.gameplay.deaths.records) {
    if (death.ability !== "m09" || !death.finalized || death.revoked || death.returned
      || executions.some(e => e.deathId === death.id)) continue;
    if (!state.gameplay.attacks.events.some(a => a.kind === "attack" && a.attackKind === "execution"
      && death.attackIds.includes(a.id) && outcomes[a.id] === "successful")) continue;
    executions = [...executions, { deathId: death.id, playerId: death.playerId, night: death.nightNumber + 1,
      cancelled: false, resolution: null }];
  }
  const phoneSessions = Object.fromEntries(Object.entries(state.phoneSessions).filter(([, session]) =>
    session.mode !== PHONE_MODE.JESTER_ASSASSINATION || session.completed || executions.some(e =>
      e.playerId === session.sourcePlayerId && e.deathId === session.jesterExecutionId && !e.cancelled && !e.resolution && e.night === state.nightNumber)));
  return { ...state, jesterExecutions: executions, phoneSessions };
}

/** Commit with dawn: daytime tracking belongs to the coming night. */
export function clearJesterVotes(state: GMGameState): GMGameState {
  return { ...state, playerEffects: Object.fromEntries(Object.entries(state.playerEffects).map(([id, effects]) => {
    if (!effects.has("vote_jester")) return [id, effects];
    const next = new Set(effects); next.delete("vote_jester"); return [id, next];
  })) };
}

export function canMarkJesterVotes(state: GMGameState): boolean {
  if (state.gameCyclePhase !== "night") return Object.values(powerRoles(state)).includes("m09");
  return state.jesterExecutions.some(e => !e.cancelled && !e.resolution && e.night >= state.nightNumber
    && (e.night > state.nightNumber || state.gameCyclePhase === "night") && state.permanentlyDead.has(e.playerId)
    && powerRoles(state)[e.playerId] === "m09");
}

/** The same GM status marks voters and the physical Accuser, including a non-voter. */
export function setJesterVote(state: GMGameState, playerId: string, marked: boolean): GMGameState {
  if (!state.roleAssignments[playerId] || !canMarkJesterVotes(state)
    || state.jesterExecutions.some(e => e.playerId === playerId && !e.cancelled && !e.resolution)) throw new Error("The Jester mark is unavailable.");
  const effects = new Set(state.playerEffects[playerId]);
  if (marked) effects.add("vote_jester"); else effects.delete("vote_jester");
  return { ...state, playerEffects: { ...state.playerEffects, [playerId]: effects } };
}

export function pendingJesterExecution(state: GMGameState, sourceId: string): JesterExecution | undefined {
  return state.jesterExecutions.find(e => e.playerId === sourceId && !e.cancelled && !e.resolution
    && e.night === state.nightNumber && state.gameCyclePhase === "night" && state.permanentlyDead.has(sourceId)
    && powerRoles(state)[sourceId] === "m09"
    && !["coal", "burned", "cursed", "host"].some(effect => state.playerEffects[sourceId]?.has(effect as StatusEffect))
    && state.gameplay.deaths.records.some(d => d.id === e.deathId && !d.revoked && !d.returned && d.finalized));
}

export function jesterTargets(state: GMGameState, execution: JesterExecution): string[] {
  if (execution.cancelled || execution.resolution || execution.night < state.nightNumber
    || execution.night === state.nightNumber && state.gameCyclePhase !== "night"
    || !state.permanentlyDead.has(execution.playerId)
    || powerRoles(state)[execution.playerId] !== "m09"
    || !state.gameplay.deaths.records.some(d => d.id === execution.deathId && !d.revoked && !d.returned && d.finalized)) return [];
  return Object.keys(state.roleAssignments).filter(id => id !== execution.playerId && state.playerEffects[id]?.has("vote_jester")
    && !state.permanentlyDead.has(id) && state.playerStatuses[id] !== "dead");
}

export function jesterTargetPools(state: GMGameState, players: readonly { id: string; seat_position: number | null }[]): Record<string, string[]> {
  return Object.fromEntries(Object.keys(state.roleAssignments).flatMap(id => {
    const execution = pendingJesterExecution(state, id);
    const targets = execution ? jesterTargets(state, execution).filter(id => players.some(p => p.id === id && p.seat_position !== null)) : [];
    return targets.length ? [[id, targets]] : [];
  }));
}

/** Stage the random choice in the same authoritative command as its one attack. */
export function planJesterAssassination(state: GMGameState, sourceId: string, selectedId: string, sessionId: string,
  players: readonly { id: string; seat_position: number | null }[], random = Math.random) {
  const execution = pendingJesterExecution(state, sourceId);
  if (!execution || !jesterTargets(state, execution).includes(selectedId)
    || ["coal", "burned", "cursed", "host"].some(e => state.playerEffects[sourceId]?.has(e as StatusEffect))) return null;
  const roster = players.map(p => ({ ...p, dead: state.permanentlyDead.has(p.id) || state.playerStatuses[p.id] === "dead" }));
  if (!roster.some(p => p.id === selectedId && p.seat_position !== null && !p.dead)) return null;
  const targetId = resolveVigilanteTarget(roster, sourceId, selectedId, Object.values(state.poisonTargetsBySource).includes(sourceId), random);
  return { state: { ...state, jesterExecutions: state.jesterExecutions.map(e => e.deathId === execution.deathId
    ? { ...e, resolution: { selectedId, actualId: targetId, sessionId,
      markedPlayerIds: Object.keys(state.playerEffects).filter(id => state.playerEffects[id]?.has("vote_jester")) } } : e) }, targetId, deathId: execution.deathId };
}
