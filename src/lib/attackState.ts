import { resolvedObservationContributions } from "./observations";
import { projectSourceEffects } from "@/lib/sourceEffects";
import type { GMGameState } from "@/lib/gmGameState";
import { createRandomId } from "@/lib/randomId";
import { MAX_GAME_LOG_EVENTS, type GameLogEvent, type GameLogPlayerSnapshot } from "@/lib/gameLog";
import { recordProtectionChanges, replayAttacks, type Attack, type AttackCost, type AttackObservation,
  type AttackSave, type AttackSource } from "@/lib/attackResolution";
import { isRoleId } from "@/lib/roles";

export function syncAttackProtection(state: GMGameState): GMGameState {
  const attacks = recordProtectionChanges(state.gameplay.attacks, state.playerEffects);
  return projectAttackState({ ...state, gameplay: { ...state.gameplay, attacks } });
}

export function projectAttackState(state: GMGameState): GMGameState {
  const ledger = state.gameplay.attacks;
  const result = replayAttacks(ledger);
  const playerStatuses = { ...state.playerStatuses }, killSources = { ...state.killSources };
  const killSourcePlayerIds = { ...state.killSourcePlayerIds }, werewolfDeathFlags = { ...state.werewolfDeathFlags };
  const playerEffects = { ...state.playerEffects };
  const ids = new Set(ledger.events.filter(e => e.kind !== "protection").map(e => e.targetId));
  for (const id of ids) {
    if (state.permanentlyDead.has(id)) continue;
    const contributors = result.successful.filter(a => a.targetId === id);
    playerStatuses[id] = contributors.length ? "dead-this-night" : "alive";
    const last = contributors[contributors.length - 1];
    if (last) {
      killSources[id] = last.source.label;
      werewolfDeathFlags[id] = contributors.some(a => a.attackKind === "group-hunt");
      if (last.source.playerId) killSourcePlayerIds[id] = last.source.playerId;
      else delete killSourcePlayerIds[id];
    } else {
      delete killSources[id]; delete killSourcePlayerIds[id]; delete werewolfDeathFlags[id];
    }
  }
  for (const [id, shields] of Object.entries(result.shields)) {
    playerEffects[id] = new Set(playerEffects[id]);
    if (shields.has("immunity_onetime")) playerEffects[id].add("immunity_onetime");
    else playerEffects[id].delete("immunity_onetime");
  }
  const supported = resolvedObservationContributions(state).map(c => c.observation);
  const nightTargetedPlayerIds = new Set(state.nightTargetedPlayerIds);
  for (const observation of [...ledger.observationBaseline, ...ledger.events.flatMap(e => e.kind !== "protection" ? e.observations ?? [] : [])]) {
    if (state.permanentlyDead.has(observation.playerId)) continue;
    const present = supported.some(o => o.playerId === observation.playerId && o.effect === observation.effect);
    if (observation.effect === "targeted") {
      if (present) nightTargetedPlayerIds.add(observation.playerId);
      else nightTargetedPlayerIds.delete(observation.playerId);
    } else {
      const effects = new Set(playerEffects[observation.playerId]);
      if (present) effects.add(observation.effect); else effects.delete(observation.effect);
      playerEffects[observation.playerId] = effects;
    }
  }
  // A save is not resurrection. A subsequent attack may mark the same player again.
  const dayKilledPlayerIds = [...new Set(state.dayKilledPlayerIds)].filter(id => playerStatuses[id] !== "alive");
  const gameLogEvents = state.gameLogEvents.flatMap(event => {
    const attack = ledger.events.find(e => e.id === event.actionId);
    if (!attack) return [event];
    if (attack.reverted) return [];
    if (attack.kind === "attack" && attack.dependencyIds?.length
      && !attack.dependencyIds.some(id => result.outcomes[id] === "successful")) return [];
    if (attack.kind !== "attack" || !attack.logIds.includes(event.id)) return [event];
    if (event.action !== "kill" && event.action !== "execute" && event.action !== "role_action") return [event];
    const outcome = result.outcomes[attack.id];
    if (outcome === "reverted") return [];
    return [{ ...event, attackOutcome: outcome, action: attack.attackKind === "execution" ? "execute" as const : "kill" as const }];
  });
  return { ...state, playerStatuses, playerEffects, killSources, killSourcePlayerIds, werewolfDeathFlags,
    nightTargetedPlayerIds, dayKilledPlayerIds, gameLogEvents };
}

export function applyAttack(state: GMGameState, input: Omit<Attack, "id" | "kind" | "reverted" | "costs" | "logIds"> & { id?: string }): { state: GMGameState; attack: Attack } {
  let next = syncAttackProtection(state);
  const attack: Attack = { ...input, id: input.id ?? createRandomId(), kind: "attack", reverted: false, costs: [], logIds: [] };
  if (next.gameplay.attacks.events.some(e => e.id === attack.id)) return { state, attack };
  const baseline = [...next.gameplay.attacks.observationBaseline];
  const contributions = resolvedObservationContributions(next);
  for (const o of attack.observations) {
    const alreadyTracked = contributions.some(c => c.observation.playerId === o.playerId && c.observation.effect === o.effect);
    const alreadyPresent = o.effect === "targeted" ? state.nightTargetedPlayerIds.has(o.playerId) : state.playerEffects[o.playerId]?.has(o.effect);
    if (!alreadyTracked && alreadyPresent) baseline.push(o);
  }
  next = { ...next, gameplay: { ...next.gameplay, attacks: { ...next.gameplay.attacks, events: [...next.gameplay.attacks.events, attack], observationBaseline: baseline } } };
  return { state: projectAttackState(next), attack };
}

/** Tribunal names follow supported outcomes, including independent copied attacks. */
export function paranoidVictimIds(state: GMGameState): string[] {
  const outcomes = replayAttacks(state.gameplay.attacks).outcomes;
  return [...new Set(state.gameplay.attacks.events
    .filter((a): a is Attack => a.kind === "attack" && outcomes[a.id] === "successful" && ["v10", "t11"].includes(a.source.mechanicalRole) && state.playerStatuses[a.targetId] !== "alive")
    .map(a => a.targetId))];
}

/** Protection and saves change the outcome, never the pack's choice. */
export function seerTargets(state: GMGameState): Set<string> {
  return new Set(state.gameplay.attacks.events.flatMap(event =>
    event.kind === "attack" && event.attackKind === "group-hunt" && !event.blocked && !event.reverted
      && !state.permanentlyDead.has(event.targetId) ? [event.targetId] : []));
}

export function saveAttacks(state: GMGameState, targetId: string, source: AttackSource, groupOnly = false, clothes = false): GMGameState {
  const attackIds = replayAttacks(state.gameplay.attacks).successful
    .filter(a => a.targetId === targetId && a.attackKind !== "tetanus" && (!groupOnly || a.attackKind === "group-hunt")).map(a => a.id);
  if (!attackIds.length) return state;
  const observations: AttackObservation[] = [
    ...(clothes && (source.mechanicalRole === "e03" || source.mechanicalRole === "m03") && source.playerId
      ? [{ playerId: source.playerId, effect: "clothes_bloodied" as const }, { playerId: targetId, effect: "clothes_bloodied" as const }] : []),
    ...(state.gameCyclePhase === "night" && source.playerId ? [{ playerId: source.playerId, effect: "acted_tonight" as const }] : []),
  ];
  const save: AttackSave = { id: createRandomId(), kind: "save", source, targetId, attackIds, reverted: false, costs: [], logIds: [], observations };
  return projectAttackState({ ...state, gameplay: { ...state.gameplay, attacks: {
    ...state.gameplay.attacks, events: [...state.gameplay.attacks.events, save],
  } } });
}

function resources(state: GMGameState): Array<{ path: string[]; value: number | boolean }> {
  const values: Array<{ path: string[]; value: number | boolean }> = [
    { path: ["paranoidCharges"], value: state.paranoidCharges }, { path: ["shamanCharges"], value: state.shamanCharges },
  ];
  for (const [key, store] of Object.entries({ actorPowerState: state.actorPowerState, mimePowerState: state.mimePowerState,
    drunkardPowerState: state.drunkardPowerState })) {
    for (const field of ["paranoidCharges", "shamanCharges"] as const) values.push({ path: [key, field], value: store[field] });
  }
  for (const [id, copy] of Object.entries(state.collectorCopies)) {
    for (const field of ["paranoidCharges", "shamanCharges"] as const) values.push({ path: ["collectorCopies", id, "powerState", field], value: copy.powerState[field] });
  }
  for (const [id, dog] of Object.entries(state.dogWolfStates)) {
    for (const field of ["paranoidCharges", "shamanCharges"] as const) values.push({ path: ["dogWolfStates", id, "powerState", field], value: dog.powerState[field] });
  }
  for (const id of new Set([...Object.keys(state.roleAssignments), ...state.colossusUsedPlayerIds, ...state.usedTravellerPowerIds])) {
    values.push({ path: ["travellerUses", id], value: state.travellerUses[id] ?? 0 });
    values.push({ path: ["colossusUsedPlayerIds", id], value: state.colossusUsedPlayerIds.has(id) });
    values.push({ path: ["usedTravellerPowerIds", id], value: state.usedTravellerPowerIds.has(id) });
  }
  return values;
}

/** Link costs and logs to the command's attack/save, while all mutations are staged. */
export function sealAttackCommand(before: GMGameState, state: GMGameState,
  snapshot: (id: string) => GameLogPlayerSnapshot | null = () => null): GMGameState {
  if (before.gameplay.cycle.id !== state.gameplay.cycle.id) return syncAttackProtection(state);
  const added = state.gameplay.attacks.events.filter((e): e is Attack | AttackSave => e.kind !== "protection"
    && (!before.gameplay.attacks.events.some(old => old.id === e.id)
      || (e.kind === "attack" && !e.reverted && before.gameplay.attacks.events.some(old => old.kind === "attack" && old.id === e.id && old.unsupported))));
  if (!added.length) return syncAttackProtection(state);
  const previousResources = resources(before), currentResources = resources(state);
  const costs: AttackCost[] = currentResources.flatMap(r => {
    const prior = previousResources.find(p => p.path.join("/") === r.path.join("/"));
    const spent = prior && (typeof prior.value === "number" && typeof r.value === "number"
      ? r.value > prior.value : prior.value === false && r.value === true);
    return prior && spent ? [{ path: r.path, before: prior.value, after: r.value }] : [];
  });
  const linked: GameLogEvent[] = [];
  const events = state.gameplay.attacks.events.map(event => {
    const index = added.findIndex(e => e.id === event.id);
    if (index < 0 || event.kind === "protection") return event;
    const existing = state.gameLogEvents.filter(log => log.actionId === event.id);
    if (!existing.length) linked.push({ id: createRandomId(), actionId: event.id, createdAt: Date.now(),
      phase: state.gameCyclePhase === "day" ? state.dayPhase : state.gameCyclePhase, phaseNumber: state.nightNumber,
      action: event.kind === "save" ? "resurrect" : "kill", source: event.source.label,
      actorRole: isRoleId(event.source.label) ? event.source.label : null,
      actor: event.source.playerId ? snapshot(event.source.playerId) : null, target: snapshot(event.targetId) });
    const assignedCosts = costs.filter(cost => {
      const field = cost.path[cost.path.length - 1];
      const candidates = added.filter(e => field === "shamanCharges" ? e.kind === "save" : field === "paranoidCharges"
        ? e.kind === "attack" && e.source.mechanicalRole === "v10" : cost.path.includes(e.source.playerId ?? ""));
      return (candidates[candidates.length - 1] ?? added[added.length - 1]).id === event.id;
    });
    const companions = added.filter(e => e.id !== event.id && e.source.playerId === event.source.playerId
      && (e.source.mechanicalRole === "l06" && event.source.mechanicalRole === "l06"
        || e.source.mechanicalRole === "t11" && event.source.mechanicalRole === "t11"));
    return { ...event, ...(companions.length ? { companionIds: companions.map(e => e.id) } : {}), costs: assignedCosts.map(cost => ({ ...cost, allocationId: event.source.playerId ? state.powerAllocationIds[event.source.playerId] ?? null : null })),
      logIds: [...existing, ...linked.filter(log => log.actionId === event.id)].map(log => log.id) };
  });
  // Explicit ancillary logs emitted by this same action are corrected with it.
  const unlinked = state.gameLogEvents.filter(log => !log.actionId && !before.gameLogEvents.some(old => old.id === log.id));
  const ownerId = added[added.length - 1].id;
  const gameLogEvents = [...state.gameLogEvents.map(log => unlinked.includes(log) ? { ...log, actionId: ownerId } : log), ...linked].slice(-MAX_GAME_LOG_EVENTS);
  return syncAttackProtection({ ...state, gameplay: { ...state.gameplay, attacks: { ...state.gameplay.attacks, events } }, gameLogEvents });
}

/** Caller reconciles finalized death dependencies in the same checkpoint command. */
export function revertAttackEvent(state: GMGameState, eventId: string, unsupported = false): GMGameState {
  const ids = new Set([eventId]);
  for (const id of ids) for (const companion of state.gameplay.attacks.events.find(e => e.id === id)?.companionIds ?? []) ids.add(companion);
  let next = state;
  for (const id of ids) next = revertOneAttackEvent(next, id, unsupported);
  return next;
}

function revertOneAttackEvent(state: GMGameState, eventId: string, unsupported: boolean): GMGameState {
  const event = state.gameplay.attacks.events.find(e => e.id === eventId);
  if (!event || event.kind === "protection" || event.reverted) return state;
  const next = adjustAttackCosts(state, event, -1);
  const attacks = { ...next.gameplay.attacks, events: next.gameplay.attacks.events.map(e => e.id === eventId ? { ...e, reverted: true, ...(e.kind === "attack" ? { unsupported } : {}) } : e) };
  // Remove only this command's rows; legitimate saves and independent attacks remain.
  return projectSourceEffects(projectAttackState({ ...next, sourceEffects: { ...next.sourceEffects, applications: next.sourceEffects.applications.map(a => a.actionId === eventId ? { ...a, reverted: true } : a) }, gameplay: { ...next.gameplay, attacks },
    gameLogEvents: next.gameLogEvents.filter(log => log.actionId !== eventId && !event.logIds.includes(log.id)) }));
}

export function restoreDependentAttack(state: GMGameState, eventId: string): GMGameState {
  const event = state.gameplay.attacks.events.find(e => e.id === eventId);
  if (!event || event.kind !== "attack" || !event.unsupported) return state;
  const next = adjustAttackCosts(state, event, 1);
  return projectAttackState({ ...next, gameplay: { ...next.gameplay, attacks: { ...next.gameplay.attacks,
    events: next.gameplay.attacks.events.map(e => e.id === eventId ? { ...e, reverted: false, unsupported: false } : e) } } });
}

function adjustAttackCosts(state: GMGameState, event: Attack | AttackSave, direction: -1 | 1): GMGameState {
  let next = state;
  for (const cost of event.costs) {
    // Losing a copy does not refund its spent use into a different acquired power.
    const [store] = cost.path;
    const sourceOwner = event.source.playerId;
    if (sourceOwner && cost.allocationId !== undefined && cost.allocationId !== (state.powerAllocationIds[sourceOwner] ?? null)) continue;
    const role = event.source.mechanicalRole;
    if ((store === "paranoidCharges" && sourceOwner && state.roleAssignments[sourceOwner] !== "v10")
      || (store === "shamanCharges" && sourceOwner && state.roleAssignments[sourceOwner] !== "e03")
      || (store === "actorPowerState" && state.actorCopiedRole !== role)
      || (store === "mimePowerState" && state.mimeMechanicalRole !== role)
      || (store === "collectorCopies" && state.collectorCopies[cost.path[1]]?.role !== role)
      || (store === "drunkardPowerState" && state.drunkardReplacementRole !== role)) continue;
    const current = resources(next).find(r => r.path.join("/") === cost.path.join("/"));
    if (!current || typeof current.value !== typeof cost.after) continue;
    const value = typeof current.value === "number" && typeof cost.before === "number" && typeof cost.after === "number"
      ? Math.max(0, current.value + direction * (cost.after - cost.before)) : direction === 1 ? cost.after : cost.before;
    const [key, owner, power, field] = cost.path;
    if (key === "paranoidCharges" || key === "shamanCharges") next = { ...next, [key]: value };
    else if (key === "travellerUses" && typeof value === "number") next = { ...next, travellerUses: { ...next.travellerUses, [owner]: value } };
    else if (key === "colossusUsedPlayerIds" || key === "usedTravellerPowerIds") {
      const uses = new Set(next[key]);
      if (value) uses.add(owner); else uses.delete(owner);
      next = { ...next, [key]: uses };
    } else if (key === "dogWolfStates" && power === "powerState" && next.dogWolfStates[owner]) {
      const dog = next.dogWolfStates[owner];
      next = { ...next, dogWolfStates: { ...next.dogWolfStates, [owner]: { ...dog, powerState: { ...dog.powerState, [field]: value } } } };
    } else if (key === "collectorCopies" && next.collectorCopies[owner]) {
      const copy = next.collectorCopies[owner];
      next = { ...next, collectorCopies: { ...next.collectorCopies, [owner]: { ...copy, powerState: { ...copy.powerState, [field]: value } } } };
    } else if (key === "actorPowerState" || key === "mimePowerState" || key === "drunkardPowerState") {
      next = { ...next, [key]: { ...next[key], [owner]: value } };
    }
  }
  return next;
}

export function makeAttackObservations(targetId: string, source: AttackSource, kind: Attack["attackKind"],
  supporterIds: string[] = [], actorIds: string[] = source.playerId ? [source.playerId] : [], poisonedHunt = false): AttackObservation[] {
  if (kind === "suicide" || kind === "execution" || kind === "permanent" || kind === "tetanus") return [];
  const observations: AttackObservation[] = kind === "group-hunt" ? [{ playerId: targetId, effect: "targeted" }, { playerId: targetId, effect: "alert" }] : [];
  observations.push(...actorIds.map(playerId => ({ playerId, effect: "acted_tonight" as const })));
  // Retain facts even before a Washerwoman is acquired. Only the GM projection gates visibility.
  if (kind === "group-hunt" && poisonedHunt) {
    for (const playerId of actorIds) observations.push({ playerId, effect: supporterIds.includes(playerId) ? "clothes_bloodied" : "clothes_damaged" });
    return observations;
  }
  if (kind === "group-hunt") for (const playerId of actorIds) observations.push({ playerId, effect: "clothes_bloodied" }, { playerId, effect: "clothes_damaged" });
  if (kind === "fire" && source.playerId) observations.push({ playerId: source.playerId, effect: "clothes_charred" });
  observations.push({ playerId: targetId, effect: "clothes_damaged" });
  observations.push({ playerId: targetId, effect: "clothes_bloodied", requiresSuccess: true });
  if (source.playerId && kind !== "group-hunt") observations.push({ playerId: source.playerId, effect: "clothes_bloodied" });
  for (const playerId of supporterIds) observations.push({ playerId, effect: "clothes_bloodied" });
  return observations;
}

