import type { GMGameState } from "./gmGameState";
import { hasPhoneInformation, type PhoneSession } from "./phoneActions";
import { revertAttackEvent } from "./attackState";
import { revertSourceEffect, effectSource } from "./sourceEffects";
import { revertRelationship } from "./relationships";
import { revertReturnAction } from "./returnActions";
import { revertObjectiveAction } from "./objectiveActions";
import { revertSelection } from "./selectionActions";
import { reconcileDeaths } from "./deathLifecycle";
import { readPowerState, writePowerState, powerRoles } from "./powerUsage";
import { clearScriptActors } from "./scriptActionTracking";
import { revertClothesCleaning } from "./observations";
import { CHARGE_POWERS } from "./powerState";

function actions(state: GMGameState) {
  return [...state.gameplay.attacks.events.filter(a => a.kind !== "protection"), ...state.sourceEffects.applications,
    ...state.sourceEffects.transfers, ...state.relationships.actions, ...state.returnActions, ...state.objectiveActions, ...state.selectionActions];
}

/** Link the existing operations to their phone receipt after command sealing. */
export function sealPhoneActions(before: GMGameState, after: GMGameState): GMGameState {
  const prior = new Set(actions(before).map(a => a.id));
  const actionIds = actions(after).filter(a => !prior.has(a.id)).map(a => a.id);
  const logIds = after.gameLogEvents.filter(l => !before.gameLogEvents.some(old => old.id === l.id)).map(l => l.id);
  return { ...after, phoneSessions: Object.fromEntries(Object.entries(after.phoneSessions).map(([key, s]) => {
    const old = Object.values(before.phoneSessions).find(previous => previous.id === s.id);
    const resolvedNow = !old || !old.completed && s.completed
      || !hasPhoneInformation(old) && hasPhoneInformation(s) || !old.approvalResult && s.approvalResult;
    const lineKeys = Object.entries(after.completedScriptLineActors).filter(([line, ids]) => s.participantIds.some(id => ids.includes(id)
      && !before.completedScriptLineActors[line]?.includes(id))).map(([line]) => line);
    return [key, resolvedNow ? { ...s, lineKeys, actingRole: s.actingRole ?? (s.sourcePlayerId ? before.roleAssignments[s.sourcePlayerId] ?? after.roleAssignments[s.sourcePlayerId] : undefined), cycleId: after.gameplay.cycle.id, actionIds, logIds,
      ...(s.sourcePlayerId && powerRoles(before)[s.sourcePlayerId] ? { powerId: effectSource(before, s.sourcePlayerId, powerRoles(before)[s.sourcePlayerId]).powerId } : {}),
      allocationId: s.sourcePlayerId ? after.powerAllocationIds[s.sourcePlayerId] ?? null : null } : s];
  })) };
}

/** A source correction also withdraws its completed result and script eligibility. */
export function reconcileActionSessions(state: GMGameState): GMGameState {
  let next = state;
  const hunts = state.gameplay.attacks.events.filter(a => a.kind === "attack" && a.attackKind === "group-hunt");
  if (hunts.length) next = { ...next, packHuntTargets: [...new Set(hunts.flatMap(a => a.kind === "attack" && !a.reverted ? [a.selectedTargetId] : []))] };
  const reverted = new Set(actions(state).filter(a => a.reverted).map(a => a.id));
  for (const s of Object.values(state.phoneSessions)) {
    if (s.cycleId === state.gameplay.cycle.id && (s.actionIds?.some(id => reverted.has(id))
      || s.requiredDeathIds?.some(id => state.gameplay.deaths.records.some(d => d.id === id && d.revoked)))) next = withdrawPhoneSession(next, s);
  }
  return next;
}

function withdrawPhoneSession(state: GMGameState, session: PhoneSession): GMGameState {
  const corrected = revertClothesCleaning(state, session.id);
  const execution = corrected.jesterExecutions.find(e => e.resolution?.sessionId === session.id);
  const marks = execution && execution.night === corrected.nightNumber && corrected.permanentlyDead.has(execution.playerId)
    && corrected.gameplay.deaths.records.some(d => d.id === execution.deathId && !d.revoked && !d.returned)
    ? execution.resolution?.markedPlayerIds ?? [] : [];
  return { ...clearScriptActors(corrected, [session.lineKey, ...session.lineKeys ?? []], session.participantIds), phoneSessions: Object.fromEntries(Object.entries(state.phoneSessions).filter(([, s]) => s.id !== session.id)),
    playerEffects: { ...corrected.playerEffects, ...Object.fromEntries(marks.map(id => [id, new Set([...(corrected.playerEffects[id] ?? []), "vote_jester" as const])])) },
    jesterExecutions: corrected.jesterExecutions.map(e => e.resolution?.sessionId === session.id ? { ...e, resolution: null } : e),
    gameLogEvents: state.gameLogEvents.filter(l => !session.logIds?.includes(l.id)),
    // Keep command deduplication tombstones: a new attempt needs a new session ID.
  };
}

export function revertPhoneAction(state: GMGameState, id: string): GMGameState {
  const session = Object.values(state.phoneSessions).find(s => s.id === id && s.cycleId === state.gameplay.cycle.id);
  if (!session) return state;
  let next = state;
  for (const actionId of session.actionIds ?? []) {
    next = revertAttackEvent(next, actionId);
    next = revertSourceEffect(next, actionId);
    next = revertRelationship(next, actionId);
    next = revertReturnAction(next, actionId);
    next = revertObjectiveAction(next, actionId);
    next = revertSelection(next, actionId);
  }
  if (session.sourcePlayerId && (session.allocationId ?? null) === (state.powerAllocationIds[session.sourcePlayerId] ?? null)) {
    const role = powerRoles(state)[session.sourcePlayerId];
    if (session.shepherdReveal && role === "v30" && state.roleAssignments[session.sourcePlayerId] !== "a03") next = writePowerState(next, session.sourcePlayerId, { shepherdCharges: Math.max(0, readPowerState(next, session.sourcePlayerId).shepherdCharges - 1) });
    if (session.monkeyReveal && role === "v26") next = writePowerState(next, session.sourcePlayerId, { monkeyDisabled: false });
    if (session.foxReveal && role === "v04") next = writePowerState(next, session.sourcePlayerId, { foxDisabled: false });
  }
  return reconcileDeaths(withdrawPhoneSession(next, session));
}

/** Use trackers correct the owning receipt, never a second copy of its counter. */
export function setLimitedInformationUses(state: GMGameState, sourceId: string, role: "x01" | "v30", desired: number): GMGameState {
  const { field, max } = CHARGE_POWERS[role];
  if (!Number.isInteger(desired) || desired < 0 || desired > max) return state;
  const current = readPowerState(state, sourceId)[field];
  if (current === desired) return state;
  if (desired < current) {
    const source = effectSource(state, sourceId, role), allocation = state.powerAllocationIds[sourceId] ?? null;
    const app = [...state.sourceEffects.applications].reverse().find(a => a.cycleId === state.gameplay.cycle.id
      && !a.reverted && a.effect === "coal" && a.source.playerId === sourceId && a.source.mechanicalRole === role
      && a.source.powerId === source.powerId && a.allocationId === allocation);
    const session = Object.values(state.phoneSessions).find(s => s.sourcePlayerId === sourceId
      && s.cycleId === state.gameplay.cycle.id && s.powerId === source.powerId && (s.allocationId ?? null) === allocation
      && (role === "v30" ? !!s.shepherdReveal : s.santaReveal?.effect === "coal" && app && s.actionIds?.includes(app.id)));
    if (session) return revertPhoneAction(state, session.id);
    if (app) return revertSourceEffect(state, app.id);
  }
  // Earlier-cycle uses remain manual tracking corrections; their effects/history stay intact.
  return writePowerState(state, sourceId, { [field]: desired });
}
