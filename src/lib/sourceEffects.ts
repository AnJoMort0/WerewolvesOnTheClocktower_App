import { observationSurvivesCleaning, resolvedObservationContributions, supplementaryObservations, transferObservations } from "./observations";
import type { GMGameState } from "@/lib/gmGameState";
import type { AttackObservation, AttackSource } from "@/lib/attackResolution";
import { normalizeStatusEffect, type StatusEffect } from "@/lib/effects";
import { createRandomId } from "@/lib/randomId";
import { isRoleId, type RoleId } from "@/lib/roles";
import { ATTACK_SHIELDS, type AttackShield, type ProtectionChange } from "@/lib/attackResolution";
import { projectAttackState } from "@/lib/attackState";
import { MAX_GAME_LOG_EVENTS, type GameLogPlayerSnapshot } from "@/lib/gameLog";
import type { PowerState } from "@/lib/powerState";
import { readPowerState, writePowerState } from "@/lib/powerUsage";
import { isSisterConversions, reconcileSisterConversions, type SisterConversion } from "./sisterConversion";
import { reconcileGraveExchanges } from "./deathLifecycle";

type EffectCostField = "spiderDayChangeUsed" | "motherCurseChangeUsed" | "bigBadWolfCharges" | "cupidCharges" | "santaCoalCharges";
type EffectCost = { field: EffectCostField; before: number | boolean; after: number | boolean };

export type EffectKind = StatusEffect | "poison" | "illusion";
export type EffectExpiry = { boundary: "dawn" | "night" | "turn"; night: number; role: RoleId } | null;
export type EffectApplication = {
  id: string; actionId: string; cycleId: string; source: AttackSource; targetId: string;
  selectedTargetId: string; effect: EffectKind; expires: EffectExpiry; ended: boolean; reverted: boolean;
  observations: AttackObservation[];
  requiredDeathIds: string[];
  relationshipActionIds?: string[];
  costs: EffectCost[];
  allocationId: string | null;
  endedByDeathId?: string;
  activatesAtDawn?: number | null;
};
export type PoisonTransfer = { id: string; cycleId: string; source: AttackSource; from: string; to: string; applicationIds: string[]; reverted: boolean };
export type SourceEffects = { applications: EffectApplication[]; transfers: PoisonTransfer[]; hostBloodiedPlayerIds: string[]; conversions?: SisterConversion[] };
export const createSourceEffects = (): SourceEffects => ({ applications: [], transfers: [], hostBloodiedPlayerIds: [] });

function effectExpiry(role: RoleId, effect: EffectKind, night: number, mime = false): EffectExpiry {
  if (effect === "burned" || ["adoptive_dad", "adoptive_dad_dog", "prophecy", "soldier", "webbed", "webbed_dog", "cursed", "spied_on", "accused", "accused_dog", "devil_advocate_used", "devil_advocate_used_dog"].includes(effect)) return null;
  if (role === "v24" || role === "m01" || role === "v11" || role === "f01" || role === "t04") return { boundary: "night", night: night + 1, role };
  if (effect === "poison" || effect === "illusion") return { boundary: "turn", night: night + 1, role: mime && role === "e02" ? "a03" : role };
  if (["host", "acquitted", "immunity_full", "immunity_cupid", "dug_up", "dug_up_dog", "dug_up_mime", "caught", "caught_dog"].includes(effect)) return { boundary: "dawn", night, role };
  // Boy's selection survives the intervening night until its answer at dawn.
  if (effect === "accused_next" || effect === "accused_next_dog") return { boundary: "dawn", night: night + 1, role };
  return null;
}

export function activeEffectTarget(state: GMGameState, application: EffectApplication): string {
  let target = application.targetId;
  for (const transfer of state.sourceEffects.transfers) if (!transfer.reverted && transfer.applicationIds.includes(application.id) && target === transfer.from) target = transfer.to;
  return target;
}

const effectSlot = (effect: EffectKind) => effect === "vote_against" || effect === "vote_double" ? "elder-vote"
  : effect === "immunity_execution" || effect === "devil_advocate_execution" ? "advocate-protection" : effect;

export const isSupportedEffect = (state: GMGameState, a: EffectApplication) => !a.reverted && a.requiredDeathIds.every(id => state.gameplay.deaths.records.some(d => d.id === id && !d.revoked))
  && !a.relationshipActionIds?.some(id => state.relationships.actions.some(r => r.id === id && r.reverted));

export function currentApplications(state: GMGameState): EffectApplication[] {
  const active = state.sourceEffects.applications.filter(a => !a.ended && !a.activatesAtDawn && isSupportedEffect(state, a));
  return active.filter((a, index) => ["enemy", "caught", "caught_dog", "burned", "accused_next", "accused_next_dog", "accused", "accused_dog", "spied_on", "devil_advocate_used", "devil_advocate_used_dog"].includes(a.effect)
    || !active.slice(index + 1).some(later => later.source.powerId === a.source.powerId && effectSlot(later.effect) === effectSlot(a.effect)
      && (a.effect !== "immunity_cupid" || later.targetId === a.targetId)));
}

export function reconcileSourceEffects(state: GMGameState): GMGameState {
  state = reconcileSisterConversions(state);
  state = reconcileGraveExchanges(state);
  const valid = (a: EffectApplication) => isSupportedEffect(state, a);
  const events = state.gameplay.attacks.events.map(e => e.kind !== "protection" || !e.effectApplications ? e : {
    ...e, shields: state.sourceEffects.applications.filter(a => valid(a) && e.effectApplications?.includes(a.id)).map(a => a.effect as AttackShield),
  });
  const invalidActions = new Set(state.sourceEffects.applications.filter(a => !valid(a)).map(a => a.actionId));
  return recordSourceProtection(projectSourceEffects({ ...state, gameLogEvents: state.gameLogEvents.filter(l => !l.actionId || !invalidActions.has(l.actionId)), gameplay: { ...state.gameplay, attacks: { ...state.gameplay.attacks, events } } }));
}

/** Closed-cycle receipts are discarded; active effects and per-instance history survive. */
export function compactSourceEffects(state: GMGameState): SourceEffects {
  const history = ["spied_on", "accused_next", "accused_next_dog", "accused", "accused_dog", "devil_advocate_used", "devil_advocate_used_dog"];
  const retained = new Set(state.returnActions.flatMap(a => a.effectIds));
  const applications = state.sourceEffects.applications.filter(a => retained.has(a.id) || a.cycleId === state.gameplay.cycle.id || !a.reverted && (!a.ended || history.includes(a.effect)));
  const ids = new Set(applications.map(a => a.id));
  const transfers = state.sourceEffects.transfers.flatMap(t => {
    const applicationIds = t.applicationIds.filter(id => ids.has(id));
    return applicationIds.length ? [{ ...t, applicationIds }] : [];
  });
  return { applications, transfers, hostBloodiedPlayerIds: state.sourceEffects.hostBloodiedPlayerIds,
    conversions: state.sourceEffects.conversions?.filter(c => c.cycleId === state.gameplay.cycle.id) ?? [] };
}

export function effectSource(state: GMGameState, playerId: string, role: RoleId): AttackSource {
  const dog = state.dogWolfStates[playerId];
  const acquisition = dog ? `${dog.ownerPlayerId}:${dog.ownerSelectedNight}:${dog.independentRole}:${dog.actorCopiedRole}`
    : state.roleAssignments[playerId] === "a03" ? String(state.nightNumber)
    : state.roleAssignments[playerId] === "a04" ? `${state.actorCopiedRole}:${state.actorCopyNoticeNight}`
    : state.collectorCopies[playerId] ? state.collectorCopies[playerId].id : state.roleAssignments[playerId];
  return { kind: "player", playerId, mechanicalRole: role, actingRole: state.roleAssignments[playerId], label: role, powerId: `${playerId}:${role}:${acquisition}` };
}

/** Compatibility maps and status icons are views, never a second effect authority. */
export function projectSourceEffects(state: GMGameState): GMGameState {
  const applications = state.sourceEffects.applications.map(a => {
    const sourceCurse = a.effect === "cursed" && a.source.mechanicalRole === "m07";
    if (a.effect !== "enemy" && !sourceCurse || a.reverted) return a;
    if (a.endedByDeathId && state.gameplay.deaths.records.some(d => d.id === a.endedByDeathId && d.revoked)) {
      const { endedByDeathId: _cause, ...rest } = a;
      return { ...rest, ended: false };
    }
    const endedPlayerId = sourceCurse ? a.source.playerId : a.targetId;
    if (!a.ended && endedPlayerId && state.permanentlyDead.has(endedPlayerId)) {
      const death = [...state.gameplay.deaths.records].reverse().find(d => d.playerId === endedPlayerId && d.finalized && !d.returned && !d.revoked);
      if (death) return { ...a, ended: true, endedByDeathId: death.id };
    }
    return a;
  });
  state = { ...state, sourceEffects: { ...state.sourceEffects, applications } };
  const playerEffects = { ...state.playerEffects };
  const clear = (id: string, effect: StatusEffect) => { const flags = new Set(playerEffects[id]); flags.delete(effect); playerEffects[id] = flags; };
  for (const app of state.sourceEffects.applications) {
    if (app.effect !== "poison" && app.effect !== "illusion") clear(app.targetId, app.effect);
    if (app.effect === "accused_next" || app.effect === "accused_next_dog") clear(app.targetId, app.effect === "accused_next" ? "accused" : "accused_dog");
  }
  const poisonTargetsBySource: Record<string, string> = {}, illusionTargetsBySource: Record<string, string> = {};
  const sourcedEffectTargets: GMGameState["sourcedEffectTargets"] = {};
  for (const app of currentApplications(state)) {
    const target = activeEffectTarget(state, app), source = app.source.playerId ?? app.source.powerId;
    if (app.effect === "poison") poisonTargetsBySource[app.id] = target;
    else if (app.effect === "illusion") illusionTargetsBySource[app.id] = target;
    else {
      playerEffects[target] = new Set([...(playerEffects[target] ?? []), app.effect]);
      sourcedEffectTargets[source] = { ...sourcedEffectTargets[source], [app.effect]: target };
    }
  }
  for (const a of state.sourceEffects.applications) if (a.ended && isSupportedEffect(state, a) && (a.effect === "accused_next" || a.effect === "accused_next_dog")) {
    playerEffects[a.targetId] = new Set([...(playerEffects[a.targetId] ?? []), a.effect === "accused_next" ? "accused" : "accused_dog"]);
  }
  // These observations are contributions of attempts, including expired powers.
  // Correction removes only the corrected action's contribution.
  const allObservations = [...state.gameplay.attacks.observationBaseline, ...state.sourceEffects.applications.flatMap(a => a.observations), ...supplementaryObservations(state, false).map(c => c.observation)];
  const contributions = resolvedObservationContributions(state);
  const observations = contributions.map(c => c.observation);
  const nightTargetedPlayerIds = new Set(state.nightTargetedPlayerIds);
  for (const observation of allObservations) {
    const present = observations.some(o => o.playerId === observation.playerId && o.effect === observation.effect);
    if (observation.effect === "targeted") {
      if (present) nightTargetedPlayerIds.add(observation.playerId); else nightTargetedPlayerIds.delete(observation.playerId);
    } else {
      const flags = new Set(playerEffects[observation.playerId]);
      if (present) flags.add(observation.effect); else flags.delete(observation.effect);
      playerEffects[observation.playerId] = flags;
    }
  }
  const hostBloodiedPlayerIds = new Set<string>();
  for (const id of state.sourceEffects.hostBloodiedPlayerIds) if (!observations.some(o => o.playerId === id && o.effect === "clothes_bloodied")) clear(id, "clothes_bloodied");
  if (state.gameCyclePhase === "night") for (const a of currentApplications(state)) {
    if (a.effect !== "host" || !a.source.playerId) continue;
    const ids = [a.targetId, a.source.playerId];
    if (observations.some(o => o.effect === "clothes_bloodied" && ids.includes(o.playerId))) {
      for (const id of ids) {
        if (!contributions.some(c => c.observation.effect === "clothes_bloodied" && ids.includes(c.observation.playerId)
          && observationSurvivesCleaning(state, c.id, { playerId: id, effect: "clothes_bloodied" }))) continue;
        playerEffects[id] = new Set([...(playerEffects[id] ?? []), "clothes_bloodied"]); hostBloodiedPlayerIds.add(id);
      }
    }
  }
  const spiderCaughtBySource: Record<string, string[]> = {};
  for (const a of currentApplications(state)) if ((a.effect === "caught" || a.effect === "caught_dog") && a.source.playerId) {
    spiderCaughtBySource[a.source.playerId] = [...new Set([...(spiderCaughtBySource[a.source.playerId] ?? []), a.targetId])];
  }
  const clothesPersistentCharredPlayerIds = new Set(state.clothesPersistentCharredPlayerIds);
  for (const app of state.sourceEffects.applications) if (app.effect === "burned") {
    if (state.sourceEffects.applications.some(a => a.targetId === app.targetId && a.effect === "burned" && isSupportedEffect(state, a) && observationSurvivesCleaning(state, a.id, { playerId: a.targetId, effect: "clothes_charred" }))) clothesPersistentCharredPlayerIds.add(app.targetId);
    else clothesPersistentCharredPlayerIds.delete(app.targetId);
  }
  return { ...state, sourceEffects: { ...state.sourceEffects, hostBloodiedPlayerIds: [...hostBloodiedPlayerIds] }, playerEffects, clothesPersistentCharredPlayerIds, spiderCaughtBySource, nightTargetedPlayerIds, poisonTargetsBySource, illusionTargetsBySource, sourcedEffectTargets };
}

/** Record source membership even when overlapping protection keeps the flag true. */
function recordSourceProtection(state: GMGameState): GMGameState {
  const managed = state.sourceEffects.applications.filter(a => ATTACK_SHIELDS.some(s => s === a.effect));
  const targets = new Set(managed.map(a => a.targetId));
  const additions: ProtectionChange[] = [...targets].map((targetId): ProtectionChange => {
    const applications = currentApplications(state).filter(a => a.targetId === targetId && ATTACK_SHIELDS.some(s => s === a.effect));
    const changed = [...new Set(managed.filter(a => a.targetId === targetId).map(a => a.effect as AttackShield))];
    return { id: createRandomId(), kind: "protection", targetId, changed,
      shields: applications.map(a => a.effect as AttackShield), reverted: false,
      effectApplications: applications.map(a => a.id) };
  }).filter(change => {
    const prior = [...state.gameplay.attacks.events].reverse().find((e): e is ProtectionChange => e.kind === "protection" && e.targetId === change.targetId && !!e.effectApplications);
    return !prior || JSON.stringify(prior.effectApplications) !== JSON.stringify(change.effectApplications);
  });
  return projectAttackState({ ...state, gameplay: { ...state.gameplay, attacks: { ...state.gameplay.attacks,
    events: [...state.gameplay.attacks.events, ...additions] } } });
}

/** A new use replaces this instance's previous selection; repeating A renews A. */
export function applySourceEffect(state: GMGameState, input: {
  source: AttackSource; targetId: string; selectedTargetId?: string; effect: EffectKind;
  expires?: EffectExpiry; mime?: boolean; observations?: AttackObservation[]; id?: string; actionId?: string;
  relationshipActionIds?: string[];
  activatesAtDawn?: number | null;
}): GMGameState {
  const id = input.id ?? createRandomId();
  if (state.sourceEffects.applications.some(a => a.id === id)) return state;
  const role = input.source.mechanicalRole;
  if (!isRoleId(role)) throw new Error("Unavailable effect power.");
  const app: EffectApplication = { id, actionId: input.actionId ?? id, cycleId: state.gameplay.cycle.id,
    source: input.source, targetId: input.targetId, selectedTargetId: input.selectedTargetId ?? input.targetId,
    effect: input.effect, expires: input.expires === undefined ? effectExpiry(role, input.effect, state.nightNumber, input.mime) : input.expires,
    ...(input.relationshipActionIds ? { relationshipActionIds: input.relationshipActionIds } : {}),
    ...(input.activatesAtDawn ? { activatesAtDawn: input.activatesAtDawn } : {}),
    ended: false, reverted: false, costs: [], allocationId: input.source.playerId ? state.powerAllocationIds[input.source.playerId] ?? null : null, observations: [...(input.observations ?? []),
      ...(state.gameCyclePhase === "night" && input.source.playerId && !["caught", "caught_dog", "spied_on"].includes(input.effect) ? [{ playerId: input.source.playerId, effect: "acted_tonight" as const }] : []),
      ...(input.effect === "burned" ? [{ playerId: input.targetId, effect: "clothes_charred" as const }] : [])],
    requiredDeathIds: state.gameplay.deaths.consequences.filter(c => !c.reverted && c.kind === "inheritance" && c.mutations.some(m => (m.field === "collectorCopies" || m.field === "dogWolfStates") && m.key === input.source.playerId || m.field === "actorCopiedRole" && state.roleAssignments[input.source.playerId ?? ""] === "a04")).flatMap(c => c.deathIds) };
  if (input.effect === "burned" && input.source.playerId) app.observations.push({ playerId: input.source.playerId, effect: "clothes_charred" });
  if (["enemy", "enemy_dog", "immunity_cupid"].includes(input.effect)) app.observations.push({ playerId: input.targetId, effect: "clothes_damaged" });
  if (["dug_up", "dug_up_dog", "dug_up_mime"].includes(input.effect)) {
    app.observations.push({ playerId: input.targetId, effect: "clothes_stained" });
    if (input.source.playerId) app.observations.push({ playerId: input.source.playerId, effect: "clothes_stained" });
  }
  const applications = state.sourceEffects.applications;
  const observationBaseline = [...state.gameplay.attacks.observationBaseline];
  const contributions = resolvedObservationContributions(state);
  for (const observation of app.observations) {
    const tracked = contributions.some(c => c.observation.playerId === observation.playerId && c.observation.effect === observation.effect);
    const present = observation.effect === "targeted" ? state.nightTargetedPlayerIds.has(observation.playerId) : state.playerEffects[observation.playerId]?.has(observation.effect);
    if (!tracked && present && !observationBaseline.some(o => o.playerId === observation.playerId && o.effect === observation.effect)) observationBaseline.push(observation);
  }
  return recordSourceProtection(projectSourceEffects({ ...state, gameplay: { ...state.gameplay, attacks: { ...state.gameplay.attacks, observationBaseline } },
    sourceEffects: { ...state.sourceEffects, applications: [...applications, app] } }));
}

export function transferPoison(state: GMGameState, source: AttackSource, from: string, to: string): GMGameState {
  const applicationIds = currentApplications(state).filter(a => a.effect === "poison" && activeEffectTarget(state, a) === from).map(a => a.id);
  if (!applicationIds.length) return state;
  const transfer: PoisonTransfer = { id: createRandomId(), cycleId: state.gameplay.cycle.id, source, from, to, applicationIds, reverted: false };
  const observationBaseline = [...state.gameplay.attacks.observationBaseline];
  const contributions = resolvedObservationContributions(state);
  for (const observation of transferObservations(transfer)) if (observation.effect !== "targeted" && state.playerEffects[observation.playerId]?.has(observation.effect)
    && !contributions.some(c => c.observation.playerId === observation.playerId && c.observation.effect === observation.effect)) observationBaseline.push(observation);
  return recordSourceProtection(projectSourceEffects({ ...state, gameplay: { ...state.gameplay, attacks: { ...state.gameplay.attacks, observationBaseline } }, sourceEffects: { ...state.sourceEffects, transfers: [...state.sourceEffects.transfers, transfer] } }));
}

export function removeSourceEffect(state: GMGameState, target: string, effect: EffectKind): GMGameState {
  return recordSourceProtection(projectSourceEffects({ ...state, sourceEffects: { ...state.sourceEffects, applications: state.sourceEffects.applications.map(a =>
    !a.ended && !a.reverted && a.effect === effect && activeEffectTarget(state, a) === target ? { ...a, ended: true } : a) } }));
}

/** Ordinary source-specific correction of an older effect, without rewriting history or refunding uses. */
export function endSourceEffect(state: GMGameState, id: string): GMGameState {
  return recordSourceProtection(projectSourceEffects({ ...state, sourceEffects: { ...state.sourceEffects,
    applications: state.sourceEffects.applications.map(a => a.id === id && !a.reverted ? { ...a, ended: true } : a) } }));
}

export function expireSourceEffects(state: GMGameState, boundary: "dawn" | "night" | "turn", night: number, passedRoles: readonly RoleId[] = []): GMGameState {
  return recordSourceProtection(projectSourceEffects({ ...state, sourceEffects: { ...state.sourceEffects, applications: state.sourceEffects.applications.map(a => {
    const inactive = a.source.playerId && (state.permanentlyDead.has(a.source.playerId) || effectSource(state, a.source.playerId, a.source.mechanicalRole as RoleId).powerId !== a.source.powerId);
    const sourceEnded = boundary === "turn" && inactive && passedRoles.includes(a.source.mechanicalRole as RoleId) && ["soldier", "webbed", "webbed_dog", "cursed"].includes(a.effect);
    const due = sourceEnded || a.expires && a.expires.night <= night && (a.expires.boundary === boundary && (boundary !== "turn" || passedRoles.includes(a.expires.role))
      || boundary === "dawn" && a.expires.boundary === "turn");
    const activated = boundary === "dawn" && a.activatesAtDawn && a.activatesAtDawn <= night ? { ...a, activatesAtDawn: null } : a;
    return due && !a.ended ? { ...activated, ended: true } : activated;
  }) } }));
}

export function sourceHasHistory(state: GMGameState, playerId: string, targetId: string, effects: readonly EffectKind[]): boolean {
  return state.sourceEffects.applications.some(a => !a.reverted && a.source.playerId === playerId && a.source.powerId === effectSource(state, playerId, a.source.mechanicalRole as RoleId).powerId && a.targetId === targetId && effects.includes(a.effect));
}

export function revertSourceEffect(state: GMGameState, id: string): GMGameState {
  const app = state.sourceEffects.applications.find(a => a.id === id);
  const transfer = state.sourceEffects.transfers.find(t => t.id === id);
  if ((!app && !transfer) || (app ?? transfer)?.cycleId !== state.gameplay.cycle.id) return state;
  if (app?.reverted || transfer?.reverted) return state;
  for (const a of state.sourceEffects.applications.filter(a => a.actionId === app?.actionId)) {
    if (!a.source.playerId || effectSource(state, a.source.playerId, a.source.mechanicalRole as RoleId).powerId !== a.source.powerId) continue;
    if (a.allocationId !== (state.powerAllocationIds[a.source.playerId] ?? null)) continue;
    for (const cost of a.costs) {
      const power = powerState(state, a.source.playerId);
      const current = power[cost.field];
      const value = typeof current === "number" && typeof cost.after === "number" && typeof cost.before === "number" ? Math.max(0, current - cost.after + cost.before) : current === cost.after ? cost.before : current;
      state = writePowerCost(state, a.source.playerId, cost.field, value);
    }
  }
  const applications = state.sourceEffects.applications.map(a => a.actionId === app?.actionId ? { ...a, reverted: true } : a);
  const events = state.gameplay.attacks.events.map(e => {
    if (e.kind !== "protection" || !e.effectApplications) return e;
    const valid = applications.filter(a => !a.reverted && e.effectApplications?.includes(a.id));
    return { ...e, shields: valid.map(a => a.effect as AttackShield) };
  });
  return recordSourceProtection(projectSourceEffects({ ...state, gameplay: { ...state.gameplay, attacks: { ...state.gameplay.attacks, events } },
    gameLogEvents: state.gameLogEvents.filter(l => l.actionId !== (app?.actionId ?? id)),
    sourceEffects: { ...state.sourceEffects, applications,
      transfers: state.sourceEffects.transfers.map(t => t.id === id ? { ...t, reverted: true } : t) } }));
}

function powerState(state: GMGameState, id: string): Pick<PowerState, EffectCostField> {
  return readPowerState(state, id);
}
function writePowerCost(state: GMGameState, id: string, field: EffectCostField, value: number | boolean): GMGameState {
  return writePowerState(state, id, { [field]: value });
}

/** Link effects and explicit logs before the existing atomic checkpoint commit. */
export function sealSourceEffects(before: GMGameState, state: GMGameState, snapshot: (id: string) => GameLogPlayerSnapshot | null): GMGameState {
  const added = state.sourceEffects.applications.filter(a => !before.sourceEffects.applications.some(old => old.id === a.id));
  const transfers = state.sourceEffects.transfers.filter(t => !before.sourceEffects.transfers.some(old => old.id === t.id));
  if (!added.length && !transfers.length) return state;
  const newAttack = state.gameplay.attacks.events.find(e => e.kind !== "protection" && !before.gameplay.attacks.events.some(old => old.id === e.id));
  const actionId = newAttack?.id ?? added[0]?.actionId ?? transfers[0].id;
  const supportingDeaths = [...new Set(added.filter(a => a.effect !== "caught" && a.effect !== "caught_dog").flatMap(a => a.requiredDeathIds))];
  const applications = state.sourceEffects.applications.map(a => {
    if (!added.includes(a)) return a;
    const id = a.source.playerId;
    const costs: EffectCost[] = a.effect === "spied_on" || !id || added.find(p => p.source.playerId === id) !== a ? [] : (["spiderDayChangeUsed", "motherCurseChangeUsed", "bigBadWolfCharges", "cupidCharges", "santaCoalCharges"] as const).flatMap(field => {
      const prior = powerState(before, id)[field], next = powerState(state, id)[field];
      return prior !== next ? [{ field, before: prior, after: next }] : [];
    });
    return { ...a, actionId: a.effect === "spied_on" ? a.actionId : actionId, costs, requiredDeathIds: a.effect === "spied_on" ? a.requiredDeathIds : supportingDeaths };
  });
  const logs = state.gameLogEvents.map(l => !l.actionId && !before.gameLogEvents.some(old => old.id === l.id) ? { ...l, actionId } : l);
  for (const a of added) {
    // Script visibility records Spy history passively. Only a fresh private power
    // result represents a use; restoration/reconciliation must not add log rows.
    if (a.effect === "spied_on" && !state.informationResults.some(r => r.role === "f02" && r.receiverId === a.source.playerId
      && r.actionIds?.includes(a.id) && !before.informationResults.some(old => old.id === r.id))) continue;
    logs.push({ id: createRandomId(), actionId: a.effect === "spied_on" ? a.actionId : actionId, createdAt: Date.now(), phase: state.gameCyclePhase === "day" ? state.dayPhase : "night",
    phaseNumber: state.nightNumber, action: a.effect === "poison" ? "poison" : a.effect === "illusion" ? "illusion" : "effect_add",
    ...(a.effect !== "poison" && a.effect !== "illusion" ? { effect: a.effect } : {}), actorRole: isRoleId(a.source.mechanicalRole) ? a.source.mechanicalRole : null,
    source: a.source.label, actor: a.source.playerId ? snapshot(a.source.playerId) : null, target: snapshot(a.targetId) });
  }
  return { ...state, sourceEffects: { ...state.sourceEffects, applications }, gameLogEvents: logs.slice(-MAX_GAME_LOG_EVENTS) };
}

export function enemyDiedSinceLastNight(state: GMGameState): boolean {
  return state.nightNumber > 1 && state.gameplay.deaths.records.some(d => d.finalized && !d.revoked && d.nightNumber >= state.nightNumber - 1
    && (d.effects.includes("enemy") || d.effects.includes("enemy_dog")));
}

const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 200;
export function isSourceEffects(v: unknown): v is SourceEffects {
  if (v && typeof v === "object" && "conversions" in v && !isSisterConversions(v.conversions)) return false;
  if (!object(v) || !Array.isArray(v.hostBloodiedPlayerIds) || !v.hostBloodiedPlayerIds.every(id) || !Array.isArray(v.applications) || !Array.isArray(v.transfers)) return false;
  const seen = new Set<string>();
  const identity = (x: unknown) => { if (!id(x) || seen.has(x)) return false; seen.add(x); return true; };
  const source = (s: unknown) => object(s) && ["player", "manual", "pack"].includes(String(s.kind)) && (s.playerId === null || id(s.playerId)) && id(s.powerId) && isRoleId(s.mechanicalRole) && id(s.label)
    && (s.actingRole === undefined || isRoleId(s.actingRole));
  for (const a of v.applications) {
    if (!object(a) || !identity(a.id) || !id(a.actionId) || !id(a.cycleId) || !source(a.source) || !id(a.targetId) || !id(a.selectedTargetId)
      || a.allocationId !== null && !id(a.allocationId)
      || a.activatesAtDawn !== undefined && a.activatesAtDawn !== null && (!Number.isSafeInteger(a.activatesAtDawn) || Number(a.activatesAtDawn) < 1)
      || a.endedByDeathId !== undefined && !id(a.endedByDeathId)
      || a.relationshipActionIds !== undefined && (!Array.isArray(a.relationshipActionIds) || !a.relationshipActionIds.every(id))
      || typeof a.effect !== "string" || !["poison", "illusion"].includes(a.effect) && normalizeStatusEffect(a.effect) !== a.effect
      || !Array.isArray(a.requiredDeathIds) || !a.requiredDeathIds.every(id) || typeof a.ended !== "boolean" || typeof a.reverted !== "boolean" || !Array.isArray(a.observations)
      || !Array.isArray(a.costs) || !a.costs.every(c => object(c) && ["spiderDayChangeUsed", "motherCurseChangeUsed", "bigBadWolfCharges", "cupidCharges", "santaCoalCharges"].includes(String(c.field)) && (["bigBadWolfCharges", "cupidCharges", "santaCoalCharges"].includes(String(c.field)) ? [c.before, c.after].every(n => typeof n === "number" && Number.isSafeInteger(n) && n >= 0) : [c.before, c.after].every(n => typeof n === "boolean")))
      || !a.observations.every(o => object(o) && id(o.playerId) && (o.effect === "targeted" || ["clothes_damaged", "clothes_bloodied", "clothes_stained", "clothes_charred", "alert", "acted_tonight"].includes(String(o.effect))))
      || a.expires !== null && (!object(a.expires) || !["dawn", "night", "turn"].includes(String(a.expires.boundary)) || !Number.isSafeInteger(a.expires.night) || Number(a.expires.night) < 1 || !isRoleId(a.expires.role))) return false;
  }
  const apps = new Set(seen);
  return v.transfers.every(t => object(t) && identity(t.id) && id(t.cycleId) && source(t.source) && id(t.from) && id(t.to) && typeof t.reverted === "boolean"
    && Array.isArray(t.applicationIds) && t.applicationIds.length > 0 && new Set(t.applicationIds).size === t.applicationIds.length && t.applicationIds.every(a => id(a) && apps.has(a)));
}
