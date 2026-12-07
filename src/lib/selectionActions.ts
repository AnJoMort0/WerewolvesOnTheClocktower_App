import { isRoleId } from "./roles";
import type { GMGameState } from "./gmGameState";
import { captureGameplayMutations, undoGameplayMutation, reconcileDeaths } from "./deathLifecycle";
import { isDeathMutation, type DeathMutation } from "./deathLedger";
import { effectSource, revertSourceEffect } from "./sourceEffects";
import { revertAttackEvent } from "./attackState";
import { revertReturnAction } from "./returnActions";
import { revertObjectiveAction } from "./objectiveActions";
import { revertRelationship } from "./relationships";
import { powerRoles } from "./powerUsage";
import { createRandomId } from "./randomId";
import { MAX_GAME_LOG_EVENTS, type GameLogPlayerSnapshot } from "./gameLog";
import type { AttackSource } from "./attackResolution";
import { clearScriptActors } from "./scriptActionTracking";

export type SelectionAction = { id: string; cycleId: string; source: AttackSource; targetId: string | null;
  mutations: DeathMutation[]; acquiredPowerId: string | null; reverted: boolean;
  revivedDeathIds: string[]; endedEffectIds: string[]; consequenceIds: string[]; allocationId: string | null };

/** These choices live in dedicated Actor/Dog/Collector stores, not effect flags. */
export function sealSelection(before: GMGameState, after: GMGameState, action: string, sourceId: string | null | undefined,
  targetId: string, snapshot: (id: string) => GameLogPlayerSnapshot | null): GMGameState {
  if (after.selectionActions.length !== before.selectionActions.length) return after;
  if (!sourceId || !["role-a02", "role-a04", "role-t05", "role-t09", "role-m05", "role-l02"].includes(action)) return after;
  const dog = !!after.dogWolfStates[sourceId];
  if ((action === "role-m05" || action === "role-l02") && !dog) return after;
  const mutations = captureGameplayMutations(before, after);
  if (!mutations.length) return after;
  const role = powerRoles(before)[sourceId];
  if (!role) return after;
  const acquiredRole = powerRoles(after)[sourceId];
  const revivedDeaths = after.gameplay.deaths.records.filter(d => d.returned && before.gameplay.deaths.records.some(old => old.id === d.id && !old.returned));
  const record: SelectionAction = { id: createRandomId(), cycleId: before.gameplay.cycle.id,
    source: effectSource(before, sourceId, role), targetId: revivedDeaths[0]?.playerId ?? (after.roleAssignments[targetId] ? targetId : null), mutations, reverted: false,
    allocationId: before.powerAllocationIds[sourceId] ?? null,
    acquiredPowerId: acquiredRole && ["role-a02", "role-t05"].includes(action) ? effectSource(after, sourceId, acquiredRole).powerId : null,
    revivedDeathIds: revivedDeaths.map(d => d.id),
    consequenceIds: after.gameplay.deaths.consequences.filter(c => !before.gameplay.deaths.consequences.some(old => old.id === c.id)).map(c => c.id),
    endedEffectIds: after.sourceEffects.applications.filter(a => a.ended && before.sourceEffects.applications.some(old => old.id === a.id && !old.ended)).map(a => a.id),
  };
  const event = { id: createRandomId(), actionId: record.id, createdAt: Date.now(),
    phase: after.gameCyclePhase === "day" ? after.dayPhase : "night" as const, phaseNumber: after.nightNumber,
    action: action === "role-t09" || action === "role-t05" ? "role_action" as const : "effect_add" as const,
    actor: snapshot(sourceId), actorRole: role, target: record.targetId ? snapshot(record.targetId) : null,
    effect: action === "role-a02" ? "owner" as const : action === "role-a04" ? dog ? "idol_dog" as const : "idol" as const
      : action === "role-l02" ? "adoptive_dad_dog" as const : action === "role-m05" ? "enemy_dog" as const : undefined,
  };
  return { ...after, selectionActions: [...after.selectionActions, record], gameLogEvents: [...after.gameLogEvents, event].slice(-MAX_GAME_LOG_EVENTS) };
}

export function revertSelection(game: GMGameState, id: string): GMGameState {
  const action = game.selectionActions.find(a => a.id === id && a.cycleId === game.gameplay.cycle.id && !a.reverted);
  if (!action) return game;
  const changedReturnAllocation = action.revivedDeathIds.length > 0 && action.mutations.some(m => m.field === "powerAllocationIds" && m.key
    && m.key !== action.source.playerId && (game.powerAllocationIds[m.key] ?? null) !== m.after);
  if (changedReturnAllocation) return { ...game, gameplay: { ...game.gameplay, deaths: { ...game.gameplay.deaths,
    corrections: [...new Set([...game.gameplay.deaths.corrections, id])] } } };
  let next = game;
  const acquiredPowerIds = new Set(action.acquiredPowerId ? [action.acquiredPowerId] : []);
  const idolConsequences = action.source.mechanicalRole === "a04" ? next.gameplay.deaths.consequences.filter(c => !c.reverted
    && c.kind === "inheritance" && c.deathIds.some(deathId => next.gameplay.deaths.records.some(d => d.id === deathId && d.playerId === action.targetId))
    && c.mutations.some(m => m.field === "actorCopiedRole" && next.roleAssignments[action.source.playerId ?? ""] === "a04"
      || m.field === "dogWolfStates" && m.key === action.source.playerId)) : [];
  if (idolConsequences.length && action.source.playerId) {
    const role = powerRoles(next)[action.source.playerId];
    if (role) acquiredPowerIds.add(effectSource(next, action.source.playerId, role).powerId);
  }
  if (acquiredPowerIds.size) {
    next = revertAcquiredPowerActions(next, action.source.playerId, acquiredPowerIds);
  }
  let conflict = false;
  for (const consequence of idolConsequences) for (const mutation of [...consequence.mutations].reverse()) {
    const result = undoGameplayMutation(next, mutation, consequence); next = result.state; conflict ||= result.conflict;
  }
  for (const mutation of [...action.mutations].reverse()) {
    const sourceUse = mutation.field === "actorIdolUses" || (mutation.field === "usedTravellerPowerIds" || mutation.field === "travellerUses") && mutation.key === action.source.playerId;
    if (sourceUse && (action.allocationId !== (next.powerAllocationIds[action.source.playerId ?? ""] ?? null)
      || mutation.field === "actorIdolUses" && next.roleAssignments[action.source.playerId ?? ""] !== "a04")) continue;
    const result = undoGameplayMutation(next, mutation, { ...action, deathIds: [], kind: "inheritance", logIds: [] });
    next = result.state; conflict ||= result.conflict;
  }
  // Never erase an unrelated later choice to force an earlier selection back into place.
  if (conflict) return { ...game, gameplay: { ...game.gameplay, deaths: { ...game.gameplay.deaths,
    corrections: [...new Set([...game.gameplay.deaths.corrections, id])] } } };
  return reconcileDeaths({ ...next, selectionActions: next.selectionActions.map(a => a.id === id ? { ...a, reverted: true } : a),
    sourceEffects: { ...next.sourceEffects, applications: next.sourceEffects.applications.map(a => action.endedEffectIds.includes(a.id) ? { ...a, ended: false } : a) },
    gameplay: { ...next.gameplay, deaths: { ...next.gameplay.deaths,
      consequences: next.gameplay.deaths.consequences.map(c => action.consequenceIds.includes(c.id) || idolConsequences.some(i => i.id === c.id) ? { ...c, reverted: true } : c),
      records: next.gameplay.deaths.records.map(d => action.revivedDeathIds.includes(d.id) ? { ...d, returned: false } : d) } },
    gameLogEvents: next.gameLogEvents.filter(l => !action.consequenceIds.includes(l.actionId ?? "") && !idolConsequences.some(c => c.id === l.actionId || c.logIds.includes(l.id))
      && l.actionId !== id && !action.revivedDeathIds.some(death => l.actionId === `return:${death}`)) });
}

export function isSelectionActions(value: unknown): value is SelectionAction[] {
  if (!Array.isArray(value)) return false;
  const seen = new Set<string>();
  const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 200;
  return value.every((a: unknown) => {
    if (!a || typeof a !== "object") return false;
    const r = a as Record<string, unknown>, s = r.source as Record<string, unknown> | undefined;
    if (!id(r.id) || seen.has(r.id) || !id(r.cycleId) || r.targetId !== null && !id(r.targetId) || typeof r.reverted !== "boolean"
      || r.allocationId !== null && !id(r.allocationId)
      || r.acquiredPowerId !== null && !id(r.acquiredPowerId) || !s || s.kind !== "player" || !id(s.playerId)
      || !id(s.powerId) || !["a02", "a04", "t05", "t09", "m05", "l02"].includes(String(s.mechanicalRole)) || !id(s.label)
      || s.actingRole !== undefined && !isRoleId(s.actingRole)
      || !Array.isArray(r.consequenceIds) || !r.consequenceIds.every(id)
      || !Array.isArray(r.revivedDeathIds) || !r.revivedDeathIds.every(id) || !Array.isArray(r.endedEffectIds) || !r.endedEffectIds.every(id)
      || !Array.isArray(r.mutations) || !r.mutations.length || !r.mutations.every(isDeathMutation)) return false;
    seen.add(r.id); return true;
  });
}

/** Shared withdrawal for an erroneous acquisition; legitimate copy expiry keeps effects. */
export function revertAcquiredPowerActions(state: GMGameState, sourceId: string | null, acquiredPowerIds: ReadonlySet<string>): GMGameState {
  let next = state;
  const dependent = (source: AttackSource | null) => !!source && acquiredPowerIds.has(source.powerId) && source.playerId === sourceId;
  for (const a of next.gameplay.attacks.events) if (a.kind !== "protection" && dependent(a.source)) next = revertAttackEvent(next, a.id);
  for (const a of next.sourceEffects.applications) if (dependent(a.source)) next = revertSourceEffect(next, a.id);
  for (const a of next.returnActions) if (dependent(a.source)) next = revertReturnAction(next, a.id);
  for (const a of next.objectiveActions) if (dependent(a.source)) next = revertObjectiveAction(next, a.id);
  for (const a of next.relationships.actions) if (dependent(a.source)) next = revertRelationship(next, a.id);
  const invalidInformation = next.informationResults.filter(r => r.receiverId === sourceId && [...acquiredPowerIds].some(power => r.powerId.startsWith(`${power}:`)));
  const invalidSessions = Object.values(next.phoneSessions).filter(s => s.sourcePlayerId === sourceId && s.powerId && acquiredPowerIds.has(s.powerId));
  for (const session of invalidSessions) next = clearScriptActors(next, [session.lineKey], session.participantIds);
  next = { ...next, informationResults: next.informationResults.filter(r => !invalidInformation.includes(r)),
    phoneSessions: Object.fromEntries(Object.entries(next.phoneSessions).filter(([, s]) => !invalidSessions.includes(s))),
    gameLogEvents: next.gameLogEvents.filter(l => !invalidInformation.some(r => r.id === l.actionId) && !invalidSessions.some(s => s.logIds?.includes(l.id))) };
  return next;
}
