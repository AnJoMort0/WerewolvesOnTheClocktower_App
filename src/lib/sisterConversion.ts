import type { GMGameState } from "./gmGameState";
import { changeCharacter, powerRoles } from "./powerUsage";
import { resolveObjectives, type ObjectiveRosterPlayer } from "./objectives";
import { activeEffectTarget, currentApplications, isSupportedEffect } from "./sourceEffects";
import { captureGameplayMutations, powerDeathSupport, undoGameplayMutation } from "./deathLifecycle";
import { isDeathMutation, type DeathMutation } from "./deathLedger";
import { createRandomId } from "./randomId";
import { hasEvilObjective } from "./gameRules";

export type SisterConversion = { id: string; cycleId: string; playerId: string; poisonIds: string[];
  requiredDeathIds: string[]; mutations: DeathMutation[]; reverted: boolean };

export function poisonedSisterIds(state: GMGameState, roster: readonly ObjectiveRosterPlayer[] = []): string[] {
  const abilities = powerRoles(state), objectives = resolveObjectives(state, roster);
  const evil = (id: string) => {
    const effects = state.playerEffects[id] ?? new Set();
    return !effects.has("villager_aligned") && (hasEvilObjective(state.roleAssignments[id], effects)
      || state.alignmentOverrides[id] === "e02" || objectives[id]?.ref.kind === "werewolves"
      || !state.alignmentOverrides[id] && roster.some(p => p.id === id && p.traveller_alignment === "evil"));
  };
  return Object.entries(abilities).filter(([id, role]) => role === "l03" && !state.permanentlyDead.has(id)
    && evil(id) && currentApplications(state).some(a => a.effect === "poison" && activeEffectTarget(state, a) === id)).map(([id]) => id);
}

/** Sister poison replaces the character; it is not a temporary wolf copy. */
export function convertPoisonedSisters(state: GMGameState, roster: readonly ObjectiveRosterPlayer[] = []): GMGameState {
  let next = state;
  for (const id of poisonedSisterIds(state, roster)) {
    const poisonIds = currentApplications(state).filter(a => a.effect === "poison" && activeEffectTarget(state, a) === id).map(a => a.id);
    if (!poisonIds.length) continue;
    const before = next;
    next = changeCharacter(next, id, "e01");
    const effects = new Set(next.playerEffects[id]); effects.delete("evil_being");
    next = { ...next, playerEffects: { ...next.playerEffects, [id]: effects } };
    const conversion: SisterConversion = { id: createRandomId(), cycleId: state.gameplay.cycle.id, playerId: id,
      poisonIds, requiredDeathIds: powerDeathSupport(before, id), mutations: captureGameplayMutations(before, next), reverted: false };
    next = { ...next, sourceEffects: { ...next.sourceEffects, conversions: [...(next.sourceEffects.conversions ?? []), conversion] } };
  }
  return next;
}

/** Legitimate expiry/return retains conversion; correcting its last cause withdraws it. */
export function reconcileSisterConversions(state: GMGameState): GMGameState {
  let next = state;
  const conversions = [...(state.sourceEffects.conversions ?? [])];
  for (let i = conversions.length - 1; i >= 0; i--) {
    const conversion = conversions[i];
    if (conversion.reverted || conversion.cycleId !== state.gameplay.cycle.id) continue;
    const supportedPoison = conversion.poisonIds.some(id => next.sourceEffects.applications.some(a => a.id === id && isSupportedEffect(next, a)));
    const supportedCopy = conversion.requiredDeathIds.every(id => next.gameplay.deaths.records.some(d => d.id === id && !d.revoked));
    if (supportedPoison && supportedCopy) continue;
    let candidate = next, conflict = false;
    for (const mutation of [...conversion.mutations].reverse()) {
      const result = undoGameplayMutation(candidate, mutation, { ...conversion, deathIds: [], kind: "inheritance", logIds: [] });
      candidate = result.state; conflict ||= result.conflict;
    }
    if (conflict) {
      next = { ...next, gameplay: { ...next.gameplay, deaths: { ...next.gameplay.deaths,
        corrections: [...new Set([...next.gameplay.deaths.corrections, conversion.id])] } } };
      continue;
    }
    next = { ...candidate, gameLogEvents: candidate.gameLogEvents.filter(e => e.actionId !== conversion.id) };
    conversions[i] = { ...conversion, reverted: true };
  }
  return { ...next, sourceEffects: { ...next.sourceEffects, conversions } };
}

export function isSisterConversions(value: unknown): value is SisterConversion[] {
  if (!Array.isArray(value)) return false;
  const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 200;
  const ids = (v: unknown): v is string[] => Array.isArray(v) && v.every(id) && new Set(v).size === v.length;
  const seen = new Set<string>();
  return value.every((v: unknown) => {
    if (!v || typeof v !== "object" || !("id" in v) || !id(v.id) || seen.has(v.id)
      || !("cycleId" in v) || !id(v.cycleId) || !("playerId" in v) || !id(v.playerId)
      || !("poisonIds" in v) || !ids(v.poisonIds) || !v.poisonIds.length
      || !("requiredDeathIds" in v) || !ids(v.requiredDeathIds)
      || !("mutations" in v) || !Array.isArray(v.mutations) || !v.mutations.every(isDeathMutation)
      || !("reverted" in v) || typeof v.reverted !== "boolean") return false;
    seen.add(v.id); return true;
  });
}
