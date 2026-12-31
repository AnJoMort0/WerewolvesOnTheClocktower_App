import { clearDisguiseForRoleChange } from "@/lib/disguiser";
import { reconcileSourceEffects, removeSourceEffect, currentApplications, isSupportedEffect, projectSourceEffects } from "@/lib/sourceEffects";
import { resetPowerUses, powerRoles, changeCharacter } from "@/lib/powerUsage";
import { reconcileJesterExecutions } from "./jester";
import { getScriptOrderIndex } from "@/lib/nightScript";
import { reconcileSisterConversions } from "./sisterConversion";
import type { GMGameState } from "@/lib/gmGameState";
import type { Json } from "@/integrations/supabase/types";
import { isCopyableRole, isRoleId, type RoleId } from "@/lib/roles";
import type { StatusEffect } from "@/lib/effects";
import { createRandomId } from "@/lib/randomId";
import { replayAttacks, type AttackSource } from "@/lib/attackResolution";
import { applyAttack, projectAttackState, revertAttackEvent, restoreDependentAttack } from "@/lib/attackState";
import { DEATH_FIELDS, type DeathConsequence, type DeathField, type DeathMutation } from "@/lib/deathLedger";
import { MAX_GAME_LOG_EVENTS, type GameLogEvent, type GameLogPlayerSnapshot } from "@/lib/gameLog";
import { EMPTY_POWER_STATE } from "@/lib/powerState";
import { advanceDogWolfStateForNight, createInheritedDogWolfState } from "@/lib/dogWolf";
import { reconcileOriginalPowerInstances } from "@/lib/gameplayActions";

export const currentDeath = (state: GMGameState, playerId: string) => [...state.gameplay.deaths.records].reverse()
  .find(d => d.playerId === playerId && !d.revoked && !d.returned);

/** A copied Brother joins the same family, including its family-wide poison gate. */
export function brotherRescueTargets(state: GMGameState, poisoned: (id: string) => boolean, abilities = powerRoles(state)): string[] {
  const family = Object.entries(abilities).filter(([, role]) => role === "l04").map(([id]) => id);
  const survivors = family.filter(id => !state.permanentlyDead.has(id) && state.playerStatuses[id] !== "dead-this-night");
  return survivors.length >= 2 && !family.some(id => poisoned(id) || state.playerEffects[id]?.has("coal"))
    ? family.filter(id => !state.permanentlyDead.has(id) && state.playerStatuses[id] === "dead-this-night") : [];
}

export function powerDeathSupport(state: GMGameState, playerId: string): string[] {
  return [...new Set(state.gameplay.deaths.consequences.filter(c => !c.reverted && (c.kind === "inheritance" || c.kind === "grave-exchange") && c.mutations.some(m =>
    ((m.field === "roleAssignments" || m.field === "dogWolfStates") && m.key === playerId)
    || (m.field === "actorCopiedRole" && state.roleAssignments[playerId] === "a04")
    || (m.field === "collectorCopies" && m.key === playerId)))
    .flatMap(c => c.deathIds))];
}

export function inheritActorAfterDeath(state: GMGameState, actorId: string, idolId: string, effectiveRoles: Record<string, RoleId>): GMGameState {
  const death = currentDeath(state, idolId), copiedRole = state.roleAssignments[idolId];
  if (!death?.finalized || !state.permanentlyDead.has(idolId) || state.permanentlyDead.has(actorId)
    || state.playerEffects[actorId]?.has("coal") || state.actorCopiedRole || !isCopyableRole(copiedRole) || !isCopyableRole(effectiveRoles[idolId]) || copiedRole === "a04") return state;
  let dogWolfStates = state.dogWolfStates;
  if (copiedRole === "a02") {
    const inherited = createInheritedDogWolfState(dogWolfStates[idolId]);
    const owner = inherited.ownerPlayerId;
    if (owner === actorId) inherited.actorModeActive = true;
    if (owner && effectiveRoles[owner] === "l02") inherited.adoptiveDadPlayerId = Object.entries(state.playerEffects)
      .find(([, effects]) => effects.has("adoptive_dad"))?.[0] ?? null;
    dogWolfStates = { ...dogWolfStates, [actorId]: inherited };
  }
  let playerEffects = state.playerEffects;
  if (copiedRole === "as01b" && state.playerEffects[idolId]?.has("lover")) {
    const idolEffects = new Set(state.playerEffects[idolId]); idolEffects.delete("lover");
    const actorEffects = new Set(state.playerEffects[actorId]); actorEffects.add("lover");
    playerEffects = { ...playerEffects, [idolId]: idolEffects, [actorId]: actorEffects };
  }
  return linkDeathConsequence(state, { ...state, playerEffects, dogWolfStates, actorCopiedRole: copiedRole,
    powerAllocationIds: { ...state.powerAllocationIds, [actorId]: createRandomId() },
    actorCopyNoticeNight: state.gameCyclePhase === "night" ? state.nightNumber : state.nightNumber + 1, actorPowerState: { ...EMPTY_POWER_STATE } }, [death.id], "inheritance");
}

export function collectDeadPower(state: GMGameState, collectorId: string, targetId: string, role: RoleId): GMGameState {
  const death = currentDeath(state, targetId);
  if (!death?.finalized || !state.permanentlyDead.has(targetId) || collectorId === targetId || !isCopyableRole(role)
    || !isCopyableRole(state.roleAssignments[targetId])
    || state.collectorCopies[collectorId] || state.usedTravellerPowerIds.has(collectorId)) return state;
  const dogWolfStates = role === "a02" ? { ...state.dogWolfStates,
    [collectorId]: createInheritedDogWolfState(state.dogWolfStates[targetId]) } : state.dogWolfStates;
  return linkDeathConsequence(state, { ...state, dogWolfStates, collectorCopies: { ...state.collectorCopies,
    [collectorId]: { id: createRandomId(), role, playerId: targetId, expiresAfterNight: state.nightNumber + 1, powerState: { ...EMPTY_POWER_STATE } } },
    usedTravellerPowerIds: new Set(state.usedTravellerPowerIds).add(collectorId) }, [death.id], "inheritance");
}

/** Preserve the Dog's established exchange; a Traveller is acquired as an actual role. */
export function exchangeDogGraveRoles(state: GMGameState, dogId: string, targetId: string): GMGameState {
  const role = state.roleAssignments[targetId];
  if (!role || !state.dogWolfStates[dogId] || !currentDeath(state, targetId)?.finalized) return state;
  const actorDog = state.roleAssignments[dogId] === "a04" && state.actorCopiedRole === "a02";
  const keepsActorCard = actorDog && isCopyableRole(role);
  const dogWolfStates = { ...state.dogWolfStates, [targetId]: createInheritedDogWolfState() };
  delete dogWolfStates[dogId];
  const collectorCopies = { ...state.collectorCopies }; delete collectorCopies[dogId]; delete collectorCopies[targetId];
  const next = { ...state, dogWolfStates, collectorCopies,
    roleAssignments: { ...state.roleAssignments, [targetId]: "a02" as RoleId, ...(!keepsActorCard ? { [dogId]: role } : {}) },
    ...(actorDog ? { actorCopiedRole: keepsActorCard ? role : null, actorCopyNoticeNight: null } : {}) };
  return resetPowerUses(next, dogId, role);
}

/** Resolve saved selections once, in script order, against each preceding exchange. */
export function settleGraveExchanges(state: GMGameState, newlyDead: readonly string[], sourceOrder: readonly string[] = [],
  poisoned: (id: string) => boolean = id => Object.values(state.poisonTargetsBySource).includes(id), retainedSelections: readonly string[] = []): GMGameState {
  const abilities = powerRoles(state);
  const selections = currentApplications(state).filter(a => ["dug_up", "dug_up_dog", "dug_up_mime"].includes(a.effect)
    && a.source.playerId && (retainedSelections.includes(a.id) || abilities[a.source.playerId] === "a05"
    && !poisoned(a.source.playerId)) && newlyDead.includes(a.targetId));
  const order = (id: string) => {
    const explicit = sourceOrder.indexOf(id);
    return explicit >= 0 ? explicit : sourceOrder.length + getScriptOrderIndex(state.roleAssignments[id] === "a03" ? "a03" : "a05");
  };
  selections.sort((a, b) => order(a.source.playerId!) - order(b.source.playerId!));
  let next = state;
  for (const selection of selections) {
    const actorId = selection.source.playerId!, targetId = selection.targetId;
    const death = currentDeath(next, targetId), targetRole = next.roleAssignments[targetId], actorRole = next.roleAssignments[actorId];
    if (!death?.finalized || actorId === targetId || !targetRole || !actorRole) continue;
    const before = next;
    const hadDisguiser = actorRole === "m10" || targetRole === "m10" || abilities[actorId] === "m10";
    const transferSecretLover = targetRole === "as01b" && !!next.playerEffects[targetId]?.has("lover");
    if (next.dogWolfStates[actorId]) next = exchangeDogGraveRoles(next, actorId, targetId);
    else {
      next = changeCharacter(next, actorId, targetRole);
      next = changeCharacter(next, targetId, actorRole);
    }
    if (hadDisguiser) next = clearDisguiseForRoleChange(next);
    if (transferSecretLover) {
      const targetEffects = new Set(next.playerEffects[targetId]); targetEffects.delete("lover");
      const actorEffects = new Set(next.playerEffects[actorId]); actorEffects.add("lover");
      next = { ...next, playerEffects: { ...next.playerEffects, [targetId]: targetEffects, [actorId]: actorEffects } };
    }
    next = removeSourceEffect(next, targetId, selection.effect);
    // The receipt remains for clothes/history; consumed selections cannot resolve twice.
    next = { ...next, sourceEffects: { ...next.sourceEffects, applications: next.sourceEffects.applications.map(a => a.id === selection.id ? { ...a, ended: true } : a) } };
    next = linkDeathConsequence(before, next, [death.id], "grave-exchange");
    next = { ...next, gameplay: { ...next.gameplay, deaths: { ...next.gameplay.deaths,
      consequences: next.gameplay.deaths.consequences.map(c => !before.gameplay.deaths.consequences.some(old => old.id === c.id) ? { ...c, effectId: selection.id } : c) } } };
  }
  return next;
}

/** Correct one selection, then replay only its victim's ordered exchange chain. */
export function reconcileGraveExchanges(state: GMGameState): GMGameState {
  const exchanges = state.gameplay.deaths.consequences.filter(c => !c.reverted && c.kind === "grave-exchange" && c.effectId);
  const invalid = exchanges.filter(c => !state.sourceEffects.applications.some(a => a.id === c.effectId && isSupportedEffect(state, a)));
  if (!invalid.length) return state;
  const deathIds = new Set(invalid.flatMap(c => c.deathIds));
  const chain = exchanges.filter(c => c.deathIds.some(id => deathIds.has(id)));
  let next = state, conflict = false;
  for (const consequence of [...chain].reverse()) {
    for (const mutation of [...consequence.mutations].reverse()) {
      const result = undoGameplayMutation(next, mutation, consequence); next = result.state; conflict ||= result.conflict;
    }
  }
  if (conflict) return { ...state, gameplay: { ...state.gameplay, deaths: { ...state.gameplay.deaths,
    corrections: [...new Set([...state.gameplay.deaths.corrections, ...invalid.map(c => c.id)])] } } };
  const effectIds = chain.flatMap(c => c.effectId ? [c.effectId] : []), consequenceIds = new Set(chain.map(c => c.id));
  next = { ...next, gameLogEvents: next.gameLogEvents.filter(e => !e.actionId || !consequenceIds.has(e.actionId)),
    sourceEffects: { ...next.sourceEffects, applications: next.sourceEffects.applications.map(a => effectIds.includes(a.id) ? { ...a, ended: false } : a) },
    gameplay: { ...next.gameplay, deaths: { ...next.gameplay.deaths,
      consequences: next.gameplay.deaths.consequences.map(c => consequenceIds.has(c.id) ? { ...c, reverted: true } : c) } } };
  const sources = effectIds.flatMap(id => { const source = next.sourceEffects.applications.find(a => a.id === id)?.source.playerId; return source ? [source] : []; });
  const targets = next.gameplay.deaths.records.filter(d => deathIds.has(d.id) && !d.revoked).map(d => d.playerId);
  return settleGraveExchanges(next, targets, sources, undefined, effectIds);
}

/** Reuse a pending life-ending instance while independent causes accumulate. */
export function identifyDeaths(state: GMGameState, abilities: Record<string, RoleId> = state.roleAssignments,
  poisoned: (id: string) => boolean = id => Object.values(state.poisonTargetsBySource).includes(id)): GMGameState {
  const result = replayAttacks(state.gameplay.attacks);
  const records = state.gameplay.deaths.records.map(d => ({ ...d, attackIds: [...d.attackIds] }));
  for (const a of result.successful) {
    if (state.permanentlyDead.has(a.targetId)) continue;
    let death = [...records].reverse().find(d => d.playerId === a.targetId && !d.returned && (!d.revoked || d.attackIds.includes(a.id)
      || d.cycleId === state.gameplay.cycle.id && d.attackIds.some(id => state.gameplay.attacks.events.some(e => e.id === id && (!e.reverted || e.kind === "attack" && e.unsupported)))));
    if (!death) {
      death = { id: createRandomId(), playerId: a.targetId, cycleId: state.gameplay.cycle.id, nightNumber: state.nightNumber,
        phase: state.gameCyclePhase === "day" ? state.dayPhase : state.gameCyclePhase,
        attackIds: [], role: state.roleAssignments[a.targetId] ?? "unknown", ability: abilities[a.targetId] ?? "unknown",
        effects: [...new Set([...(state.playerEffects[a.targetId] ?? []), ...(poisoned(a.targetId) ? ["poisoned"] : [])])], finalized: false, returned: false, revoked: false, exile: false,
        knightResolved: false, loverResolved: false };
      records.push(death);
    }
    if (!death.attackIds.includes(a.id)) death.attackIds.push(a.id);
    death.revoked = false;
  }
  return { ...state, gameplay: { ...state.gameplay, deaths: { ...state.gameplay.deaths, records } } };
}

/** Both phase boundaries and direct Perma-Kill use precisely this operation. */
export function finalizeDeaths(state: GMGameState, playerIds: string[], abilities?: Record<string, RoleId>): GMGameState {
  let next = identifyDeaths(state, abilities);
  const successful = replayAttacks(next.gameplay.attacks).outcomes;
  const records = next.gameplay.deaths.records.map(d => !d.revoked && !d.returned && !d.finalized && playerIds.includes(d.playerId)
    && d.attackIds.some(id => successful[id] === "successful") ? { ...d, finalized: true } : d);
  const finalized = records.filter(d => d.finalized && !d.revoked && !d.returned);
  const permanentlyDead = new Set(next.permanentlyDead), playerStatuses = { ...next.playerStatuses };
  for (const d of finalized) { permanentlyDead.add(d.playerId); playerStatuses[d.playerId] = "dead"; }
  const finalizedIds = [...new Set([...next.gameplay.attacks.finalizedIds,
    ...finalized.filter(d => d.cycleId === next.gameplay.cycle.id).flatMap(d => d.attackIds)])];
  next = { ...next, permanentlyDead, playerStatuses, gameplay: { ...next.gameplay,
    attacks: { ...next.gameplay.attacks, finalizedIds }, deaths: { ...next.gameplay.deaths, records } } };
  const actorId = Object.keys(next.roleAssignments).find(id => next.roleAssignments[id] === "a04");
  const idolId = Object.keys(next.playerEffects).find(id => next.playerEffects[id]?.has("idol"));
  if (actorId && idolId) next = inheritActorAfterDeath(next, actorId, idolId, powerRoles(next));
  for (const [id, dog] of Object.entries(next.dogWolfStates)) {
    if (next.playerEffects[id]?.has("coal") || next.permanentlyDead.has(id) || !dog.actorModeActive || dog.independentRole || !dog.actorIdolPlayerId
      || !currentDeath(next, dog.actorIdolPlayerId)?.finalized) continue;
    const advanced = advanceDogWolfStateForNight(dog, next.roleAssignments, next.permanentlyDead, next.drunkardReplacementRole);
    if (advanced !== dog) next = linkDeathConsequence(next, { ...next, dogWolfStates: { ...next.dogWolfStates, [id]: advanced },
      powerAllocationIds: { ...next.powerAllocationIds, [id]: createRandomId() } },
      [currentDeath(next, dog.actorIdolPlayerId)!.id], "inheritance");
  }
  return reconcileJesterExecutions(projectSourceEffects(next));
}

/** Exile is an administrative departure, never a Knight/Hunter death trigger. */
export function exilePlayer(state: GMGameState, playerId: string): GMGameState {
  return { ...state, permanentlyDead: new Set(state.permanentlyDead).add(playerId),
    playerStatuses: { ...state.playerStatuses, [playerId]: "dead" } };
}

/** A legitimate return retires this life; its triggers/consequences stay legitimate. */
export function returnFromDeath(state: GMGameState, playerId: string): GMGameState {
  if (!state.permanentlyDead.has(playerId)) return state;
  const permanentlyDead = new Set(state.permanentlyDead); permanentlyDead.delete(playerId);
  const killSources = { ...state.killSources }, killSourcePlayerIds = { ...state.killSourcePlayerIds }, werewolfDeathFlags = { ...state.werewolfDeathFlags };
  delete killSources[playerId]; delete killSourcePlayerIds[playerId]; delete werewolfDeathFlags[playerId];
  const idolReturned = !!state.playerEffects[playerId]?.has("idol");
  const returnedCollectors = new Set(Object.entries(state.collectorCopies).filter(([, c]) => c.playerId === playerId).map(([id]) => id));
  const dogWolfStates = Object.fromEntries(Object.entries(state.dogWolfStates).flatMap(([id, dog]) => {
    if (returnedCollectors.has(id)) return [];
    return [[id, dog.actorIdolPlayerId === playerId && dog.independentRole ? { ...dog, actorCopiedRole: null,
      independentRole: null, objectiveRoleOverride: null, powerState: { ...EMPTY_POWER_STATE } } : dog]];
  }));
  let next: GMGameState = { ...state, permanentlyDead, killSources, killSourcePlayerIds, werewolfDeathFlags, dogWolfStates,
    ...(idolReturned ? { actorCopiedRole: null, actorCopyNoticeNight: null, actorPowerState: { ...EMPTY_POWER_STATE } } : {}),
    collectorCopies: Object.fromEntries(Object.entries(state.collectorCopies).filter(([id]) => !returnedCollectors.has(id))),
    playerStatuses: { ...state.playerStatuses, [playerId]: "alive" },
    gameplay: { ...state.gameplay, deaths: { ...state.gameplay.deaths,
      records: state.gameplay.deaths.records.map(d => d.playerId === playerId && !d.revoked ? { ...d, returned: true }
        : state.playerEffects[playerId]?.has("lover") && state.playerEffects[d.playerId]?.has("lover") && !d.revoked ? { ...d, loverResolved: true } : d) } } };
  next = resetPowerUses(removeSourceEffect(next, playerId, "burned"), playerId);
  const flags = new Set(next.playerEffects[playerId]); flags.delete("burned");
  next = { ...next, playerEffects: { ...next.playerEffects, [playerId]: flags } };
  return reconcileJesterExecutions({ ...next, gameplay: reconcileOriginalPowerInstances(state, next) });
}

const json = (value: unknown): Json => JSON.parse(JSON.stringify(value ?? null, (_key, v: unknown) => v instanceof Set ? [...v] : v)) as Json;
const equal = (a: unknown, b: unknown) => JSON.stringify(json(a)) === JSON.stringify(json(b));
const keyed = (field: DeathField) => ["roleAssignments", "collectorCopies", "dogWolfStates", "prophecyDeadAtNight", "playerEffects", "powerAllocationIds", "travellerUses"].includes(field);

/** Journal only mutations made by a specific death-dependent operation. */
export function linkDeathConsequence(before: GMGameState, after: GMGameState, deathIds: string[], kind: DeathConsequence["kind"]): GMGameState {
  if (!deathIds.length) return after;
  const mutations = captureGameplayMutations(before, after);
  const logIds = after.gameLogEvents.filter(e => !before.gameLogEvents.some(old => old.id === e.id)).map(e => e.id);
  if (!mutations.length && !logIds.length) return after;
  const consequence: DeathConsequence = { id: createRandomId(), kind, deathIds, mutations, logIds, reverted: false };
  return { ...after, gameplay: { ...after.gameplay, deaths: { ...after.gameplay.deaths,
    consequences: [...after.gameplay.deaths.consequences, consequence] } } };
}

/** Selective deltas shared by death consequences and explicit selection corrections. */
export function captureGameplayMutations(before: GMGameState, after: GMGameState): DeathMutation[] {
  const mutations: DeathMutation[] = [];
  for (const field of DEATH_FIELDS) {
    if (field === "usedTravellerPowerIds" || field === "colossusUsedPlayerIds") {
      for (const key of new Set([...before[field], ...after[field]])) if (before[field].has(key) !== after[field].has(key)) {
        mutations.push({ field, key, before: before[field].has(key), after: after[field].has(key) });
      }
    } else if (keyed(field)) {
      const old = json(before[field]), next = json(after[field]);
      if (old && next && typeof old === "object" && typeof next === "object" && !Array.isArray(old) && !Array.isArray(next)) {
        for (const key of new Set([...Object.keys(old), ...Object.keys(next)])) if (!equal(old[key], next[key])) {
          const absent = field === "playerEffects" ? [] : null;
          if (field === "playerEffects" && equal(old[key] ?? [], next[key] ?? [])) continue;
          mutations.push({ field, key, before: old[key] ?? absent, after: next[key] ?? absent });
        }
      }
    } else if (!equal(before[field], after[field])) mutations.push({ field, key: null, before: json(before[field]), after: json(after[field]) });
  }
  return mutations;
}

export function undoGameplayMutation(state: GMGameState, m: DeathMutation, consequence: DeathConsequence): { state: GMGameState; conflict: boolean } {
  const { field, key } = m;
  if ((field === "usedTravellerPowerIds" || field === "colossusUsedPlayerIds") && key) {
    const uses = new Set(state[field]); if (m.before) uses.add(key); else uses.delete(key);
    return { state: { ...state, [field]: uses }, conflict: false };
  }
  if (field === "playerEffects" && key && Array.isArray(m.before) && Array.isArray(m.after)) {
    // Invert this operation's membership deltas, retaining unrelated later flags.
    const effects = new Set(state.playerEffects[key]);
    for (const effect of m.after) if (typeof effect === "string" && !m.before.includes(effect)) effects.delete(effect as StatusEffect);
    for (const effect of m.before) if (typeof effect === "string" && !m.after.includes(effect)) {
      if (state.gameCyclePhase !== "night" && ["dug_up", "dug_up_dog", "dug_up_mime"].includes(effect)) continue;
      effects.add(effect as StatusEffect);
    }
    return { state: { ...state, playerEffects: { ...state.playerEffects, [key]: effects } }, conflict: false };
  }
  const root = json(state[field]);
  const current = key && root && typeof root === "object" && !Array.isArray(root) ? root[key] ?? null : root;
  // An acquired copy's use counter changing does not make the acquisition valid.
  const allocation = field === "actorPowerState";
  const collectorAcquisition = field === "collectorCopies" && current !== null && m.after !== null && typeof current === "object" && typeof m.after === "object" && !Array.isArray(current) && !Array.isArray(m.after) && current.id === m.after.id;
  if (allocation) {
    const roleField = "actorCopiedRole";
    const acquisition = consequence.mutations.find(change => change.field === roleField);
    if (acquisition && !equal(state[roleField], acquisition.after)) return { state, conflict: !equal(state[roleField], acquisition.before) };
  }
  const dogAcquisition = field === "dogWolfStates" && current !== null && m.after !== null && typeof current === "object" && typeof m.after === "object"
    && !Array.isArray(current) && !Array.isArray(m.after) && equal({ ...current, powerState: null }, { ...m.after, powerState: null });
  if (!allocation && !collectorAcquisition && !dogAcquisition && !equal(current, m.after) && !equal(current, m.before)) return { state, conflict: true };
  let value: Json = m.before;
  if (key && root && typeof root === "object" && !Array.isArray(root)) {
    value = { ...root }; if (m.before === null) delete value[key]; else value[key] = m.before;
  }
  // Values are captured from these exact typed fields, validated at the boundary.
  return { state: { ...state, [field]: value } as GMGameState, conflict: false };
}

/** Remove unsupported consequences to a fixed point; never reroll choices. */
export function reconcileDeaths(state: GMGameState): GMGameState {
  let next = state;
  for (let pass = 0; pass <= state.gameplay.attacks.events.length + state.gameplay.deaths.records.length; pass++) {
    const result = replayAttacks(next.gameplay.attacks);
    const records = next.gameplay.deaths.records.map(d => d.cycleId === next.gameplay.cycle.id && !d.exile
      ? { ...d, revoked: !d.attackIds.some(id => result.outcomes[id] === "successful") } : d);
    const revocationsChanged = records.some((d, i) => d.revoked !== next.gameplay.deaths.records[i].revoked);
    const unsupported = new Set(records.filter(d => d.revoked).map(d => d.id));
    const permanentlyDead = new Set(next.permanentlyDead), playerStatuses = { ...next.playerStatuses };
    for (const d of records) if (d.revoked && !records.some(other => other.playerId === d.playerId && other.finalized && !other.revoked && !other.returned)) {
      permanentlyDead.delete(d.playerId); if (playerStatuses[d.playerId] === "dead") playerStatuses[d.playerId] = "alive";
    }
    for (const d of records) if (d.finalized && !d.revoked && !d.returned) {
      permanentlyDead.add(d.playerId); playerStatuses[d.playerId] = "dead";
    }
    next = { ...next, permanentlyDead, playerStatuses, gameplay: { ...next.gameplay, deaths: { ...next.gameplay.deaths, records } } };
    let changed = false;
    for (const attack of next.gameplay.attacks.events) {
      if (attack.kind !== "attack" || attack.reverted && !attack.unsupported) continue;
      const invalidDeath = !!attack.deathIds?.length && !attack.deathIds.some(id => !unsupported.has(id));
      const invalidCopy = attack.requiredDeathIds?.some(id => unsupported.has(id));
      const invalidRelationship = attack.relationshipActionIds?.some(id => next.relationships.corrections.includes(id) || next.relationships.actions.some(a => a.id === id && a.reverted));
      const invalidAttack = !!attack.dependencyIds?.length && !attack.dependencyIds.some(id => result.outcomes[id] === "successful");
      if (!invalidDeath && !invalidCopy && !invalidAttack && !invalidRelationship) {
        if (attack.unsupported) { next = restoreDependentAttack(next, attack.id); changed = true; }
        continue;
      }
      if (!attack.reverted) { next = revertAttackEvent(next, attack.id, true); changed = true; }
    }
    next = reconcileSisterConversions(next);
    const consequences = [...next.gameplay.deaths.consequences];
    const corrections = new Set(next.gameplay.deaths.corrections);
    for (let i = consequences.length - 1; i >= 0; i--) {
      const c = consequences[i];
      if (c.reverted && c.kind === "knight-trigger" && c.deathIds.some(id => !unsupported.has(id))) {
        for (const m of c.mutations) next = undoGameplayMutation(next, { ...m, before: m.after, after: m.before }, c).state;
        consequences[i] = { ...c, reverted: false }; changed = true; continue;
      }
      if (c.reverted || c.deathIds.some(id => !unsupported.has(id))) continue;
      for (const m of [...c.mutations].reverse()) {
        const undone = undoGameplayMutation(next, m, c); next = undone.state;
        if (undone.conflict) corrections.add(c.id);
      }
      next = { ...next, gameLogEvents: next.gameLogEvents.filter(e => !c.logIds.includes(e.id) && e.actionId !== c.id) };
      consequences[i] = { ...c, reverted: true }; changed = true;
    }
    const tetanus = next.gameplay.deaths.tetanus;
    for (const t of next.gameplay.deaths.tetanus) if (unsupported.has(t.deathId) && t.attackId) {
      next = revertAttackEvent(next, t.attackId, true);
    }
    const validDeaths = records.filter(d => d.finalized && !d.revoked);
    next = { ...next, gameLogEvents: next.gameLogEvents.filter(e => !records.some(d => d.revoked && e.actionId === `return:${d.id}`)),
      lastNightDeadPlayerIds: next.lastNightDeadPlayerIds.filter(id => validDeaths.some(d => d.playerId === id)),
      cubSecondHunt: next.cubSecondHunt && validDeaths.some(d => next.lastNightDeadPlayerIds.includes(d.playerId) && d.ability === "m08"),
      astronomerBlocksWerewolvesTonight: next.astronomerBlocksWerewolvesTonight && validDeaths.some(d => next.lastNightDeadPlayerIds.includes(d.playerId) && d.ability === "l05" && !d.effects.includes("poisoned")),
      gameplay: { ...next.gameplay, deaths: { ...next.gameplay.deaths, tetanus, consequences, corrections: [...corrections] } } };
    next = projectAttackState(next);
    if (!changed && !revocationsChanged) break;
  }
  return reconcileJesterExecutions(projectTetanus(reconcileSourceEffects(next)));
}

/** Derived compatibility flags, never an independently writable Tetanus store. */
function projectTetanus(state: GMGameState): GMGameState {
  const playerEffects = { ...state.playerEffects }, tetanusSourcePlayerIds: Record<string, string> = {};
  const active = state.gameplay.deaths.tetanus.filter(t => t.attackId === null && state.gameplay.deaths.records.some(d => d.id === t.deathId && !d.revoked));
  for (const id of new Set([...Object.keys(playerEffects), ...active.map(t => t.targetId)])) {
    const effects = new Set(playerEffects[id]);
    if (active.some(t => t.targetId === id)) effects.add("tetanus"); else effects.delete("tetanus");
    playerEffects[id] = effects;
  }
  for (const t of active) if (t.source.playerId) tetanusSourcePlayerIds[t.targetId] = t.source.playerId;
  return { ...state, playerEffects, tetanusSourcePlayerIds, rustedKnightLinkedDeath: active[active.length - 1]?.targetId ?? null };
}

export type DeathPlayer = { id: string; seat: number | null; werewolf: boolean; poisoned: boolean };
export function resolveKnightTriggers(state: GMGameState, players: DeathPlayer[], source: (id: string) => AttackSource, random = Math.random, clothes = false): GMGameState {
  const tetanus = [...state.gameplay.deaths.tetanus];
  const resolved = new Set<string>();
  const seated = players.filter(p => p.seat !== null).sort((a, b) => a.seat! - b.seat!);
  for (const d of state.gameplay.deaths.records) {
    if (d.revoked || d.returned || d.exile || d.knightResolved || d.ability !== "v07" || d.effects.includes("coal")) continue;
    resolved.add(d.id);
    const knight = players.find(p => p.id === d.playerId);
    const eligible = (p: DeathPlayer) => p.id !== d.playerId && !state.permanentlyDead.has(p.id) && state.playerStatuses[p.id] !== "dead-this-night";
    let target: DeathPlayer | undefined;
    if (knight?.poisoned) {
      const candidates = seated.filter(eligible);
      target = candidates[Math.floor(random() * candidates.length)];
    } else {
      const index = seated.findIndex(p => p.id === d.playerId);
      if (index >= 0) for (let distance = 1; distance < seated.length && !target; distance++) {
        target = [1, -1].map(dir => seated[(index + dir * distance + seated.length) % seated.length]).find(p => eligible(p) && p.werewolf);
      }
    }
    if (target) tetanus.push({ id: createRandomId(), deathId: d.id, targetId: target.id, source: source(d.playerId), attackId: null,
      dueNightNumber: state.nightNumber + (state.gameCyclePhase === "day" && state.dayPhase === "tribunal" ? 1 : 0) });
  }
  let next = projectTetanus({ ...state, gameplay: { ...state.gameplay, deaths: { ...state.gameplay.deaths, tetanus,
    records: state.gameplay.deaths.records.map(d => resolved.has(d.id) ? { ...d, knightResolved: true } : d) } } });
  for (const trigger of tetanus.filter(t => !state.gameplay.deaths.tetanus.some(old => old.id === t.id))) {
    const before = { ...next, playerEffects: { ...next.playerEffects, [trigger.targetId]: new Set(state.playerEffects[trigger.targetId]) } };
    if (clothes) {
      const effects = new Set(next.playerEffects[trigger.targetId]); effects.add("clothes_damaged"); effects.add("clothes_stained");
      next = { ...next, playerEffects: { ...next.playerEffects, [trigger.targetId]: effects } };
    }
    const prior = next.gameplay.deaths.consequences.find(c => c.kind === "knight-trigger" && c.mutations.some(m => m.field === "playerEffects" && m.key === trigger.targetId));
    if (prior) next = { ...next, gameplay: { ...next.gameplay, deaths: { ...next.gameplay.deaths,
      consequences: next.gameplay.deaths.consequences.map(c => c.id === prior.id ? { ...c, deathIds: [...new Set([...c.deathIds, trigger.deathId])] } : c) } } };
    else next = linkDeathConsequence(before, next, [trigger.deathId], "knight-trigger");
  }
  return next;
}

export function resolveTetanus(state: GMGameState): GMGameState {
  let next = state;
  const tetanus = state.gameplay.deaths.tetanus.map(t => {
    if (t.attackId || t.dueNightNumber > state.nightNumber || state.permanentlyDead.has(t.targetId)
      || !state.gameplay.deaths.records.some(d => d.id === t.deathId && d.finalized && !d.revoked)) return t;
    const result = applyAttack(next, { attackKind: "tetanus", source: t.source, targetId: t.targetId, selectedTargetId: t.targetId,
      blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [], deathIds: [t.deathId] });
    next = result.state; return { ...t, attackId: result.attack.id };
  });
  return projectTetanus({ ...next, gameplay: { ...next.gameplay, deaths: { ...next.gameplay.deaths, tetanus } } });
}

export function reconcileLovers(state: GMGameState): GMGameState {
  let next = state;
  const lovers = Object.entries(state.playerEffects).filter(([, effects]) => effects.has("lover")).map(([id]) => id);
  for (const id of lovers) {
    if (next.permanentlyDead.has(id) || next.playerStatuses[id] === "dead-this-night") continue;
    const roots = next.gameplay.deaths.records.filter(d => lovers.includes(d.playerId) && d.playerId !== id && !d.revoked && !d.returned && !d.loverResolved
      && d.attackIds.some(a => next.gameplay.attacks.events.some(e => e.id === a && e.kind === "attack" && e.source.label !== "s01-suicide")
        ));
    for (const root of roots) {
      const powerId = `lover:${root.id}`;
      if (next.gameplay.attacks.events.some(e => e.kind === "attack" && e.source.powerId === powerId && e.targetId === id)) continue;
      next = applyAttack(next, { attackKind: "suicide", source: { kind: "manual", playerId: null, powerId, mechanicalRole: "s01", label: "s01-suicide" },
        targetId: id, selectedTargetId: id, blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [], deathIds: [root.id],
        relationshipActionIds: next.relationships.actions.filter(a => !a.reverted && a.added.some(member => lovers.includes(member))).map(a => a.id) }).state;
      next = { ...next, gameplay: { ...next.gameplay, deaths: { ...next.gameplay.deaths,
        records: next.gameplay.deaths.records.map(d => d.id === root.id ? { ...d, loverResolved: true } : d) } } };
    }
  }
  return next;
}

/** Dependency logs commit with their operation; later render diffs are suppressed. */
export function sealDeathCommand(before: GMGameState, state: GMGameState, snapshot: (id: string) => GameLogPlayerSnapshot | null,
  roleLabel: (id: string) => string = id => id): GMGameState {
  const logs: GameLogEvent[] = [];
  const event = (actionId: string, targetId: string, action: GameLogEvent["action"], detail?: string, effect?: StatusEffect): GameLogEvent => ({
    id: createRandomId(), actionId, createdAt: Date.now(), action, target: snapshot(targetId), detail, effect,
    phase: state.gameCyclePhase === "day" ? state.dayPhase : state.gameCyclePhase, phaseNumber: state.nightNumber,
  });
  const copyEvent = (actionId: string, owner: string, fromRole: RoleId, role: RoleId) => {
    const actor = snapshot(owner);
    return { ...event(actionId, owner, "role_change", `${roleLabel(fromRole)} -> ${roleLabel(role)}`), actorRole: fromRole,
      actor, target: actor ? { ...actor, role } : null };
  };
  const consequences = state.gameplay.deaths.consequences.map(c => {
    if (c.reverted || before.gameplay.deaths.consequences.some(old => old.id === c.id && !old.reverted)) return c;
    const deadIds = state.gameplay.deaths.records.filter(d => c.deathIds.includes(d.id)).map(d => d.playerId);
    const exchangeActorId = c.kind === "grave-exchange" ? c.mutations.find(m => m.key && !deadIds.includes(m.key)
      && (m.field === "roleAssignments" || m.field === "dogWolfStates"))?.key
      ?? (c.mutations.some(m => m.field === "actorCopiedRole") ? Object.entries(state.roleAssignments).find(([, role]) => role === "a04")?.[0] : null) : null;
    for (const m of c.mutations) {
      if (m.field === "roleAssignments" && m.key && typeof m.before === "string" && typeof m.after === "string") {
        logs.push({ ...event(c.id, m.key, "role_change", `${roleLabel(m.before)} -> ${roleLabel(m.after)}`),
          actor: exchangeActorId ? snapshot(exchangeActorId) : null,
          actorRole: exchangeActorId ? before.roleAssignments[exchangeActorId] : undefined });
      } else if (m.field === "playerEffects" && m.key && Array.isArray(m.before) && Array.isArray(m.after)) {
        for (const effect of m.after) if (typeof effect === "string" && !m.before.includes(effect)) logs.push(event(c.id, m.key, "effect_add", undefined, effect as StatusEffect));
      } else if (m.field === "actorCopiedRole" || m.field === "collectorCopies") {
        const owner = m.field === "collectorCopies" ? m.key : Object.entries(state.roleAssignments).find(([, role]) => role === "a04")?.[0];
        const role = m.field === "collectorCopies" && m.after && typeof m.after === "object" && !Array.isArray(m.after) ? m.after.role : m.after;
        if (owner && isRoleId(role)) logs.push(copyEvent(c.id, owner, m.field === "actorCopiedRole" ? "a04" : "t05", role));
      } else if (m.field === "dogWolfStates" && m.key && c.kind === "inheritance") {
        const dog = state.dogWolfStates[m.key], old = before.dogWolfStates[m.key];
        if (dog?.actorCopiedRole && dog.actorCopiedRole !== old?.actorCopiedRole) logs.push(copyEvent(c.id, m.key, "a02", dog.actorCopiedRole));
      }
    }
    return { ...c, logIds: [...c.logIds, ...logs.filter(log => log.actionId === c.id).map(log => log.id)] };
  });
  for (const d of state.gameplay.deaths.records) {
    if (d.revoked || !d.returned || before.gameplay.deaths.records.some(old => old.id === d.id && old.returned)) continue;
    logs.push(event(`return:${d.id}`, d.playerId, "resurrect"));
  }
  for (const conversion of state.sourceEffects.conversions ?? []) {
    if (conversion.reverted || before.sourceEffects.conversions?.some(c => c.id === conversion.id)) continue;
    const fromRole = before.roleAssignments[conversion.playerId];
    if (fromRole) logs.push(copyEvent(conversion.id, conversion.playerId, fromRole, "e01"));
  }
  // Night start closes the old correction window before this command is sealed.
  // Its newly acquired Actor power still needs a durable, single log row.
  if (state.gameplay.cycle.id !== before.gameplay.cycle.id && state.actorCopiedRole && state.actorCopiedRole !== before.actorCopiedRole) {
    const actor = Object.entries(state.roleAssignments).find(([, role]) => role === "a04")?.[0];
    const idol = Object.entries(state.playerEffects).find(([, effects]) => effects.has("idol"))?.[0];
    const death = idol ? currentDeath(state, idol) : null;
    if (actor && death) logs.push(copyEvent(death.id, actor, "a04", state.actorCopiedRole));
  }
  if (state.gameplay.cycle.id !== before.gameplay.cycle.id) for (const [id, dog] of Object.entries(state.dogWolfStates)) {
    if (!dog.independentRole || before.dogWolfStates[id]?.independentRole === dog.independentRole) continue;
    const cause = dog.actorCopiedRole ? dog.actorIdolPlayerId : dog.adoptiveDadPlayerId;
    const death = cause ? currentDeath(state, cause) : null;
    if (death) logs.push(copyEvent(death.id, id, "a02", dog.independentRole));
  }
  return { ...state, gameLogEvents: [...state.gameLogEvents, ...logs].slice(-MAX_GAME_LOG_EVENTS),
    gameplay: { ...state.gameplay, deaths: { ...state.gameplay.deaths, consequences } } };
}
