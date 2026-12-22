import type { GMGameState } from "./gmGameState";
import { replayAttacks, type AttackObservation } from "./attackResolution";
import { WASHERWOMAN_CLOTHES, type ClothingEffect } from "./washerwoman";
import { getNightActors } from "./scriptActionTracking";
import { currentApplications, isSupportedEffect } from "./sourceEffects";
import type { PoisonTransfer } from "./sourceEffects";

/** Script narration remains a valid action; migrated operations use their receipts. */
export function observedActors(state: GMGameState): Set<string> {
  if (state.gameCyclePhase !== "night") return new Set();
  const actors = getNightActors(state.completedScriptLineActors, state.scriptActionLineKeys, state.usedNightPowerKeys, state.nightNumber);
  for (const id of Object.keys(state.roleAssignments)) {
    const apps = state.sourceEffects.applications.filter(a => a.cycleId === state.gameplay.cycle.id && a.source.playerId === id && a.observations.some(o => o.effect === "acted_tonight"));
    const attacks = state.gameplay.attacks.events.filter(a => a.kind !== "protection" && a.observations?.some(o => o.playerId === id && o.effect === "acted_tonight"));
    const information = state.informationResults.filter(r => r.cycleId === state.gameplay.cycle.id && r.receiverId === id);
    const transfers = state.sourceEffects.transfers.filter(t => t.cycleId === state.gameplay.cycle.id && t.source.playerId === id);
    const validInformation = information.some(r => r.requiredDeathIds.every(death => state.gameplay.deaths.records.some(d => d.id === death && !d.revoked)));
    const valid = apps.some(a => isSupportedEffect(state, a)) || attacks.some(a => !a.reverted) || transfers.some(t => !t.reverted) || validInformation;
    if (valid) actors.add(id);
    else if (apps.length || attacks.length || information.length || transfers.length) actors.delete(id);
  }
  return actors;
}

/** Observation markers are projections of actions, never separate log events. */
export const isObservationEffect = (effect: string): boolean => effect === "acted_tonight" || effect === "alert" || effect.startsWith("clothes_");

export type ClothingCleaning = { playerId: string; contributionIds: string[]; effects?: ClothingEffect[]; actionId?: string; cycleId?: string; restoresPersistentCharred?: boolean };
export function transferObservations(transfer: PoisonTransfer): AttackObservation[] {
  return [{ playerId: transfer.to, effect: "clothes_stained" }, ...(transfer.source.playerId ? [{ playerId: transfer.source.playerId, effect: "acted_tonight" as const }] : [])];
}

export function supplementaryObservations(state: GMGameState, supportedOnly: boolean): { id: string; observation: AttackObservation }[] {
  const supported = (ids: readonly string[]) => ids.every(id => state.gameplay.deaths.records.some(d => d.id === id && !d.revoked));
  return [
    ...state.sourceEffects.transfers.filter(t => t.cycleId === state.gameplay.cycle.id && (!supportedOnly || !t.reverted)).flatMap(t => transferObservations(t).map(observation => ({ id: t.id, observation }))),
    ...state.relationships.actions.filter(a => a.cycleId === state.gameplay.cycle.id && (!supportedOnly || !a.reverted && supported(a.requiredDeathIds)))
      .flatMap(a => a.added.map(playerId => ({ id: a.id, observation: { playerId, effect: "clothes_damaged" as const } }))),
    ...state.informationResults.filter(r => r.cycleId === state.gameplay.cycle.id && (!supportedOnly || supported(r.requiredDeathIds))).flatMap(r => (r.observations ?? []).map(observation => ({ id: r.id, observation }))),
    ...Object.values(state.phoneSessions).filter(s => s.monkeyReveal?.evil && state.nightNumber > 1 && s.sourcePlayerId && (!supportedOnly || supported(s.requiredDeathIds ?? [])))
      .map(s => ({ id: s.id, observation: { playerId: s.sourcePlayerId!, effect: "clothes_bloodied" as const } })),
  ];
}
export function resolvedObservationContributions(state: GMGameState): { id: string; observation: AttackObservation }[] {
  const outcomes = replayAttacks(state.gameplay.attacks).outcomes;
  const contributions = [
    ...state.gameplay.attacks.observationBaseline.map(observation => ({ id: "baseline", observation })),
    ...state.gameplay.attacks.events.flatMap(e => e.kind === "attack" && !e.reverted
      ? e.observations.filter(o => !o.requiresSuccess || outcomes[e.id] === "successful" || outcomes[e.id] === "saved").map(observation => ({ id: e.id, observation })) : []),
    ...state.gameplay.attacks.events.flatMap(e => e.kind === "save" && !e.reverted ? (e.observations ?? []).map(observation => ({ id: e.id, observation })) : []),
    ...state.sourceEffects.applications.filter(a => isSupportedEffect(state, a) && (a.cycleId === state.gameplay.cycle.id && state.gameCyclePhase === "night"
      || ["clothes_stained", "dug_up", "dug_up_dog", "dug_up_mime"].includes(a.effect) && !a.ended)).flatMap(a => a.observations.map(observation => ({ id: a.id, observation }))),
    ...supplementaryObservations(state, true),
  ];
  const visits = currentApplications(state).filter(a => a.effect === "host" && a.source.playerId);
  for (const cause of contributions.filter(c => c.observation.effect === "clothes_bloodied")) {
    const reached = new Set([cause.observation.playerId]), queue = [cause.observation.playerId];
    for (let index = 0; index < queue.length; index++) for (const visit of visits) {
      const other = visit.source.playerId === queue[index] ? visit.targetId : visit.targetId === queue[index] ? visit.source.playerId : null;
      if (!other || reached.has(other)) continue;
      reached.add(other); queue.push(other);
      contributions.push({ id: cause.id, observation: { playerId: other, effect: "clothes_bloodied" } });
    }
  }
  return contributions.filter(c => observationSurvivesCleaning(state, c.id, c.observation));
}
export function observationSurvivesCleaning(state: Pick<GMGameState, "clothingCleanings">, contributionId: string, observation: AttackObservation): boolean {
  return !WASHERWOMAN_CLOTHES.some(e => e === observation.effect)
    || !state.clothingCleanings.some(c => c.playerId === observation.playerId && c.contributionIds.includes(contributionId)
      && (!c.effects || c.effects.some(effect => effect === observation.effect)));
}

/** Manual corrections use the same observation baseline and cleaning receipts as powers. */
export function toggleClothing(state: GMGameState, playerId: string, effect: ClothingEffect): GMGameState {
  if (state.playerEffects[playerId]?.has(effect)) {
    const cleaned = cleanClothes(state, playerId);
    const cleaning = cleaned.clothingCleanings[cleaned.clothingCleanings.length - 1];
    const effects = new Set(state.playerEffects[playerId]); effects.delete(effect);
    return { ...cleaned, playerEffects: { ...state.playerEffects, [playerId]: effects },
      clothesPersistentCharredPlayerIds: effect === "clothes_charred" ? cleaned.clothesPersistentCharredPlayerIds : state.clothesPersistentCharredPlayerIds,
      clothingCleanings: [...state.clothingCleanings, { ...cleaning, effects: [effect] }] };
  }
  const clothingCleanings = state.clothingCleanings.flatMap(cleaning => {
    if (cleaning.playerId !== playerId || !cleaning.contributionIds.includes("baseline")) return [cleaning];
    const effects = (cleaning.effects ?? [...WASHERWOMAN_CLOTHES]).filter(e => e !== effect);
    return [{ ...cleaning, contributionIds: cleaning.contributionIds.filter(id => id !== "baseline") },
      ...(effects.length ? [{ ...cleaning, contributionIds: ["baseline"], effects }] : [])];
  });
  const baseline = state.gameplay.attacks.observationBaseline;
  return { ...state, clothingCleanings, playerEffects: { ...state.playerEffects, [playerId]: new Set([...state.playerEffects[playerId] ?? [], effect]) },
    gameplay: { ...state.gameplay, attacks: { ...state.gameplay.attacks, observationBaseline:
      baseline.some(o => o.playerId === playerId && o.effect === effect) ? baseline : [...baseline, { playerId, effect }] } } };
}

/** Confession cleans existing clothes; later independent actions can stain again. */
export function cleanClothes(state: GMGameState, playerId: string, actionId?: string): GMGameState {
  const contributionIds = [...new Set(["baseline", ...state.sourceEffects.applications.map(a => a.id), ...state.gameplay.attacks.events.map(a => a.id), ...supplementaryObservations(state, false).map(c => c.id)])];
  const persistent = new Set(state.clothesPersistentCharredPlayerIds); persistent.delete(playerId);
  const playerEffects = { ...state.playerEffects, [playerId]: new Set([...state.playerEffects[playerId] ?? []].filter(e => !WASHERWOMAN_CLOTHES.some(c => c === e))) };
  return { ...state, playerEffects, clothesPersistentCharredPlayerIds: persistent,
    clothingCleanings: [...state.clothingCleanings, { playerId, contributionIds,
      ...(actionId ? { actionId, cycleId: state.gameplay.cycle.id, restoresPersistentCharred: state.clothesPersistentCharredPlayerIds.has(playerId) } : {}) }] };
}

/** An erroneous confession restores only its own cleaning; later confession stays. */
export function revertClothesCleaning(state: GMGameState, actionId: string): GMGameState {
  const index = state.clothingCleanings.findIndex(c => c.actionId === actionId && c.cycleId === state.gameplay.cycle.id);
  if (index < 0) return state;
  const cleaning = state.clothingCleanings[index], persistent = new Set(state.clothesPersistentCharredPlayerIds);
  if (cleaning.restoresPersistentCharred && !state.clothingCleanings.slice(index + 1).some(c => c.playerId === cleaning.playerId)) persistent.add(cleaning.playerId);
  return { ...state, clothesPersistentCharredPlayerIds: persistent, clothingCleanings: state.clothingCleanings.filter((_, i) => i !== index) };
}

export function isClothingCleanings(value: unknown): value is ClothingCleaning[] {
  return Array.isArray(value) && value.length <= 200 && value.every(c => c && typeof c === "object"
    && typeof c.playerId === "string" && c.playerId.length > 0 && c.playerId.length <= 200
    && (c.actionId === undefined || typeof c.actionId === "string" && c.actionId.length > 0 && c.actionId.length <= 300)
    && (c.cycleId === undefined || typeof c.cycleId === "string" && c.cycleId.length > 0 && c.cycleId.length <= 200)
    && (c.restoresPersistentCharred === undefined || typeof c.restoresPersistentCharred === "boolean")
    && (c.effects === undefined || Array.isArray(c.effects) && c.effects.every((effect: unknown) => WASHERWOMAN_CLOTHES.some(e => e === effect)))
    && Array.isArray(c.contributionIds) && c.contributionIds.length <= 10000
    && c.contributionIds.every((id: unknown) => typeof id === "string" && id.length > 0 && id.length <= 200));
}
