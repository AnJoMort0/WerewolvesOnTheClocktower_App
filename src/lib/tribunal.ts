import type { GMGameState } from "./gmGameState";
import { powerRoles } from "./powerUsage";
import { retainedPowerPlayers } from "./gmPlayerActionSync";
import { conversionDisablesPower } from "./returnActions";
import { isDrunkardActingPoisoned, drunkardMechanicPlayers } from "./drunkard";
import { RULEBOOK_TRIBUNAL_ANNOUNCEMENTS } from "./i18n/rulebookContent";
import type { Language } from "./i18n";
import type { StatusEffect } from "./effects";
import type { RoleId } from "./roles";

export type TribunalPlayer = { id: string; seat_position: number | null; traveller_state?: string | null };
const POWER_BLOCKERS: readonly StatusEffect[] = ["coal", "burned", "cursed", "host"];

/** Intrinsic Ghost votes are a power projection, independent of assigned vote effects. */
export function hasGhostDoubleVote(state: Pick<GMGameState, "permanentlyDead" | "killSources" | "playerEffects">, id: string, role: RoleId): boolean {
  return state.permanentlyDead.has(id) && !state.playerEffects[id]?.has("coal")
    && (role === "v13" && state.killSources[id] !== "executado" || role === "m04" && state.killSources[id] === "executado");
}

/** Ordinary participation only. Traveller exile keeps its independent electorate. */
export function tribunalEligibility(state: GMGameState, roster: readonly TribunalPlayer[]) {
  const abilities = powerRoles(state, retainedPowerPlayers(state));
  const present = roster.filter(p => p.seat_position !== null || p.traveller_state === "exiled");
  const living = (id: string) => !state.permanentlyDead.has(id) && state.playerStatuses[id] !== "dead";
  const mediums = present.filter(p => abilities[p.id] === "t10" && living(p.id) && p.traveller_state !== "exiled");
  const poison = new Set(Object.values(state.poisonTargetsBySource)), drunkards = drunkardMechanicPlayers(state);
  const blocked = (id: string) => POWER_BLOCKERS.some(effect => state.playerEffects[id]?.has(effect));
  const active = mediums.some(p => !isDrunkardActingPoisoned(p.id, drunkards, poison)
    && !conversionDisablesPower(state, p.id, "t10")
    && !blocked(p.id));
  const participants = new Set(present.filter(p => active ? !living(p.id) || abilities[p.id] === "t10" : living(p.id)).map(p => p.id));
  const accused = new Set(present.filter(p => living(p.id) && p.traveller_state !== "exiled").map(p => p.id));
  return { active, mediumPresent: mediums.length > 0, participants, accused,
    voterCount: participants.size, votesNeeded: Math.ceil(participants.size / 2),
    canDefend: (id: string) => accused.has(id),
    canUseParticipationPower: (id: string) => participants.has(id) && living(id) && !blocked(id),
  };
}

export function mediumTribunalInstruction(state: GMGameState, roster: readonly TribunalPlayer[], language: Language): string | null {
  const eligibility = tribunalEligibility(state, roster);
  return eligibility.mediumPresent ? RULEBOOK_TRIBUNAL_ANNOUNCEMENTS[eligibility.active ? "mediumActive" : "mediumInactive"][language] : null;
}
