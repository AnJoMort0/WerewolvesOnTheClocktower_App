import { CHARGE_POWERS } from "@/lib/powerState";
import type { GMGameState } from "@/lib/gmGameState";
import type { AttackSource } from "@/lib/attackResolution";
import { replayAttacks } from "@/lib/attackResolution";
import { currentDeath, returnFromDeath, reconcileDeaths, powerDeathSupport } from "@/lib/deathLifecycle";
import { saveAttacks, revertAttackEvent } from "@/lib/attackState";
import { applySourceEffect, effectSource, revertSourceEffect } from "@/lib/sourceEffects";
import { readPowerState, writePowerState, resetPowerUses, powerRoles, spentPowerUses, restoreSpentPowerUses } from "@/lib/powerUsage";
import { EMPTY_POWER_STATE, type PowerState } from "@/lib/powerState";
import { createRandomId } from "@/lib/randomId";
import { MAX_GAME_LOG_EVENTS, type GameLogPlayerSnapshot } from "@/lib/gameLog";
import { isRoleId, type RoleId } from "@/lib/roles";

type Base = { id: string; cycleId: string; source: AttackSource; requestId: string | null; selectedTargetId: string;
  targetId: string; allocationId: string | null; reverted: boolean; effectIds: string[]; requiredDeathIds: string[] };
export type ReturnAction = Base & ({ kind: "angel"; deathId: string; dueNight: number; completed: boolean; spendsUse: boolean }
  | { kind: "conversion"; targetPowerId: string; keepsPower: boolean; saveIds: string[]; spendsUse: boolean;
      targetAllocationId: string; previousAllocationId: string | null; previousUses: Partial<PowerState>; previousTravellerUses: number; previousBureaucratUses: number;
      previousTravellerUsed: boolean; previousColossusUsed: boolean });

const alreadyRequested = (state: GMGameState, requestId?: string) => !!requestId && state.returnActions.some(a => a.requestId === requestId);
const base = (state: GMGameState, source: AttackSource, targetId: string, selectedTargetId: string, requestId?: string): Base => ({
  id: createRandomId(), cycleId: state.gameplay.cycle.id, source, requestId: requestId ?? null, selectedTargetId, targetId,
  allocationId: source.playerId ? state.powerAllocationIds[source.playerId] ?? null : null, reverted: false, effectIds: [],
  requiredDeathIds: source.playerId ? powerDeathSupport(state, source.playerId) : [],
});

export function queueAngelReturn(state: GMGameState, input: { actorId: string; targetId: string; selectedTargetId: string; requestId?: string; stained?: boolean }): GMGameState {
  const { actorId, targetId, selectedTargetId, requestId } = input;
  const death = currentDeath(state, targetId), power = readPowerState(state, actorId);
  const spendsUse = state.roleAssignments[actorId] !== "a03";
  if (alreadyRequested(state, requestId) || !state.permanentlyDead.has(targetId) || !death?.finalized
    || powerRoles(state)[actorId] !== "v18" || spendsUse && power.angelCharges >= CHARGE_POWERS.v18.max
    || state.returnActions.some(a => a.kind === "angel" && !a.reverted && !a.completed && a.deathId === death.id)) return state;
  const action: ReturnAction = { ...base(state, effectSource(state, actorId, "v18"), targetId, selectedTargetId, requestId),
    kind: "angel", deathId: death.id, dueNight: state.nightNumber + 1, completed: false, spendsUse };
  let next = spendsUse ? writePowerState(state, actorId, { angelCharges: power.angelCharges + 1 }) : state;
  if (input.stained) {
    next = applySourceEffect(next, { source: action.source, targetId: actorId, effect: "clothes_stained",
      expires: { boundary: "dawn", night: state.gameCyclePhase === "night" ? state.nightNumber : state.nightNumber + 1, role: "v18" },
      observations: [{ playerId: actorId, effect: "clothes_stained" }] });
    action.effectIds = next.sourceEffects.applications.filter(a => !state.sourceEffects.applications.some(old => old.id === a.id)).map(a => a.id);
  }
  return { ...next, returnActions: [...next.returnActions, action] };
}

/** Same phase command as next-night settlement; a repeated boundary is harmless. */
export function pendingAngelTargetIds(state: GMGameState): string[] {
  return [...new Set(state.returnActions.filter(a => a.kind === "angel" && !a.reverted && !a.completed
    && state.permanentlyDead.has(a.targetId) && currentDeath(state, a.targetId)?.id === a.deathId
    && !a.requiredDeathIds.some(id => state.gameplay.deaths.records.some(d => d.id === id && d.revoked)))
    .map(a => a.targetId))];
}

export function resolveAngelReturns(state: GMGameState, night: number): GMGameState {
  let next = state;
  for (const action of state.returnActions) {
    if (action.kind !== "angel" || action.reverted || action.completed || action.dueNight > night) continue;
    const death = currentDeath(next, action.targetId);
    if (death?.id === action.deathId && next.permanentlyDead.has(action.targetId)) next = returnFromDeath(next, action.targetId);
    next = { ...next, returnActions: next.returnActions.map(a => a.id === action.id && a.kind === "angel" ? { ...a, completed: true } : a) };
  }
  return next;
}

export function convertVampireTarget(state: GMGameState, actorId: string, targetId: string, requestId?: string): GMGameState {
  const power = readPowerState(state, actorId);
  const spendsUse = state.roleAssignments[actorId] !== "a03";
  if (alreadyRequested(state, requestId) || powerRoles(state)[actorId] !== "m03" || spendsUse && power.vampireWolfUsed
    || state.permanentlyDead.has(targetId) || state.playerEffects[targetId]?.has("werewolf_turned")) return state;
  const source = effectSource(state, actorId, "m03"), targetRole = powerRoles(state)[targetId];
  if (!targetRole) return state;
  let next = saveAttacks(state, targetId, source, true);
  // Conversion is supported by an actual successful pack attack, never by a flag.
  const saveIds = next.gameplay.attacks.events.filter(e => e.kind === "save" && !state.gameplay.attacks.events.some(old => old.id === e.id)).map(e => e.id);
  if (!saveIds.length) return state;
  next = resetPowerUses(next, targetId, targetRole);
  if (spendsUse) next = writePowerState(next, actorId, { vampireWolfUsed: true });
  next = applySourceEffect(next, { source, targetId, effect: "werewolf_turned" });
  const action: ReturnAction = { ...base(state, source, targetId, targetId, requestId), kind: "conversion",
    targetPowerId: effectSource(next, targetId, targetRole).powerId, keepsPower: true, saveIds, spendsUse,
    targetAllocationId: next.powerAllocationIds[targetId], previousAllocationId: state.powerAllocationIds[targetId] ?? null,
    previousUses: spentPowerUses(state, targetId, targetRole),
    previousTravellerUses: state.travellerUses[targetId] ?? 0, previousBureaucratUses: state.bureaucratUsesByPlayer[targetId] ?? 0,
    previousTravellerUsed: state.usedTravellerPowerIds.has(targetId), previousColossusUsed: state.colossusUsedPlayerIds.has(targetId),
    effectIds: next.sourceEffects.applications.filter(a => !state.sourceEffects.applications.some(old => old.id === a.id)).map(a => a.id) };
  return { ...next, returnActions: [...next.returnActions, action] };
}

export function conversionFor(state: GMGameState, targetId: string) {
  return [...state.returnActions].reverse().find((a): a is ReturnAction & { kind: "conversion" } => a.kind === "conversion" && !a.reverted && a.targetId === targetId);
}
export function setConversionRetention(state: GMGameState, targetId: string, keepsPower: boolean): GMGameState {
  const action = conversionFor(state, targetId);
  return action ? { ...state, returnActions: state.returnActions.map(a => a.id === action.id ? { ...a, keepsPower } : a) } : state;
}
export function conversionDisablesPower(state: GMGameState, targetId: string, role: RoleId | undefined = powerRoles(state)[targetId]): boolean {
  const action = conversionFor(state, targetId);
  return !!action && !action.keepsPower && !!role && action.targetPowerId === effectSource(state, targetId, role).powerId;
}

export function revertReturnAction(state: GMGameState, id: string): GMGameState {
  const action = state.returnActions.find(a => a.id === id);
  if (!action || action.reverted || action.cycleId !== state.gameplay.cycle.id) return state;
  let next = state;
  for (const effectId of action.effectIds) next = revertSourceEffect(next, effectId);
  if (action.kind === "conversion") {
    for (const saveId of action.saveIds) next = revertAttackEvent(next, saveId);
    if (next.powerAllocationIds[action.targetId] === action.targetAllocationId) {
      next = restoreSpentPowerUses(next, action.targetId, action.previousUses);
      const usedTravellerPowerIds = new Set(next.usedTravellerPowerIds), colossusUsedPlayerIds = new Set(next.colossusUsedPlayerIds);
      const powerAllocationIds = { ...next.powerAllocationIds };
      if (action.previousAllocationId) powerAllocationIds[action.targetId] = action.previousAllocationId;
      else delete powerAllocationIds[action.targetId];
      if (action.previousTravellerUsed) usedTravellerPowerIds.add(action.targetId);
      if (action.previousColossusUsed) colossusUsedPlayerIds.add(action.targetId);
      next = { ...next, usedTravellerPowerIds, colossusUsedPlayerIds, powerAllocationIds,
        travellerUses: { ...next.travellerUses, [action.targetId]: (next.travellerUses[action.targetId] ?? 0) + action.previousTravellerUses },
        bureaucratUsesByPlayer: { ...next.bureaucratUsesByPlayer, [action.targetId]: (next.bureaucratUsesByPlayer[action.targetId] ?? 0) + action.previousBureaucratUses } };
    }
  }
  const actor = action.source.playerId;
  if (actor && (next.powerAllocationIds[actor] ?? null) === action.allocationId
    && effectSource(next, actor, action.kind === "angel" ? "v18" : "m03").powerId === action.source.powerId) {
    const power = readPowerState(next, actor);
    next = writePowerState(next, actor, action.kind === "conversion" ? action.spendsUse ? { vampireWolfUsed: false } : {}
      : action.spendsUse ? { angelCharges: Math.max(0, power.angelCharges - 1) } : {});
  }
  next = { ...next, returnActions: next.returnActions.map(a => a.id === id ? { ...a, reverted: true } : a),
    gameLogEvents: next.gameLogEvents.filter(e => e.actionId !== id) };
  return reconcileDeaths(next);
}

export function reconcileReturnActions(state: GMGameState): GMGameState {
  let next = state;
  for (const a of state.returnActions) {
    if (a.reverted || a.cycleId !== state.gameplay.cycle.id) continue;
    const unsupported = a.kind === "angel" ? next.gameplay.deaths.records.some(d => d.id === a.deathId && d.revoked)
      : !next.gameplay.attacks.events.some(e => e.kind === "save" && a.saveIds.includes(e.id) && !e.reverted
        && e.attackIds.some(id => replayAttacks(next.gameplay.attacks).outcomes[id] === "saved"));
    if (unsupported || a.requiredDeathIds.some(id => next.gameplay.deaths.records.some(d => d.id === id && d.revoked))) next = revertReturnAction(next, a.id);
  }
  return next;
}

export function sealReturnActions(before: GMGameState, state: GMGameState, snapshot: (id: string) => GameLogPlayerSnapshot | null): GMGameState {
  const logs = state.returnActions.filter(a => !before.returnActions.some(old => old.id === a.id)).map(a => ({
    id: createRandomId(), actionId: a.id, createdAt: Date.now(), phase: state.gameCyclePhase === "day" ? state.dayPhase : state.gameCyclePhase,
    phaseNumber: state.nightNumber, action: "role_action" as const, actor: a.source.playerId ? snapshot(a.source.playerId) : null,
    target: snapshot(a.targetId), actorRole: a.kind === "angel" ? "v18" as const : "m03" as const, source: a.source.label,
  }));
  return { ...state, gameLogEvents: [...state.gameLogEvents, ...logs].slice(-MAX_GAME_LOG_EVENTS) };
}

export function isReturnActions(value: unknown): value is ReturnAction[] {
  const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 200;
  const ids = (v: unknown): v is string[] => Array.isArray(v) && v.every(id) && new Set(v).size === v.length;
  if (!Array.isArray(value)) return false;
  const seen = new Set<string>(), requests = new Set<string>();
  return value.every(a => {
    if (!obj(a) || !id(a.id) || seen.has(a.id) || !id(a.cycleId) || !id(a.targetId) || !id(a.selectedTargetId)
      || (a.requestId !== null && (!id(a.requestId) || requests.has(a.requestId)))
      || (a.allocationId !== null && !id(a.allocationId)) || typeof a.reverted !== "boolean" || !ids(a.effectIds) || !ids(a.requiredDeathIds)
      || !obj(a.source) || a.source.kind !== "player" || !id(a.source.playerId) || !id(a.source.powerId)
      || a.source.label !== a.source.mechanicalRole || a.source.actingRole !== undefined && !isRoleId(a.source.actingRole)) return false;
    seen.add(a.id); if (typeof a.requestId === "string") requests.add(a.requestId);
    if (a.kind === "angel") return a.source.mechanicalRole === "v18" && id(a.deathId)
      && typeof a.dueNight === "number" && Number.isSafeInteger(a.dueNight) && a.dueNight > 0
      && typeof a.completed === "boolean" && typeof a.spendsUse === "boolean";
    return a.kind === "conversion" && a.source.mechanicalRole === "m03" && id(a.targetPowerId)
      && typeof a.keepsPower === "boolean" && typeof a.spendsUse === "boolean" && ids(a.saveIds) && a.saveIds.length > 0 && id(a.targetAllocationId)
      && (a.previousAllocationId === null || id(a.previousAllocationId))
      && typeof a.previousTravellerUsed === "boolean" && typeof a.previousColossusUsed === "boolean"
      && [a.previousTravellerUses, a.previousBureaucratUses].every(n => typeof n === "number" && Number.isSafeInteger(n) && n >= 0)
      && obj(a.previousUses) && Object.entries(a.previousUses).every(([key, v]) => key in EMPTY_POWER_STATE
        && (typeof EMPTY_POWER_STATE[key as keyof PowerState] === "number" ? typeof v === "number" && Number.isSafeInteger(v) && v >= 0 : typeof v === "boolean"));
  });
}
