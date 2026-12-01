import type { StatusEffect } from "./effects";
import type { GMGameState } from "./gmGameState";
import type { RoleId } from "./roles";

export const SOLO_OBJECTIVES = ["s01", "s02", "as01b"] as const;
export type AlignmentObjective = "v01" | "e02" | typeof SOLO_OBJECTIVES[number];

export function isSoloObjective(role: RoleId | null | undefined): role is typeof SOLO_OBJECTIVES[number] {
  return SOLO_OBJECTIVES.some(objective => objective === role);
}

export function getAlignmentOptions(rolesInPlay: Iterable<RoleId>): AlignmentObjective[] {
  const roles = new Set(rolesInPlay);
  return roles.has("t08") ? ["e02", "v01", ...SOLO_OBJECTIVES.filter(role => roles.has(role))] : [];
}

/** Keep alignment changes in the existing checkpoint fields, independently of powers. */
export function applyPlayerAlignment(game: GMGameState, playerId: string, objective: AlignmentObjective | null): GMGameState {
  const alignmentOverrides = { ...game.alignmentOverrides };
  if (objective) alignmentOverrides[playerId] = objective;
  else delete alignmentOverrides[playerId];
  const effects = new Set(game.playerEffects[playerId]);
  effects.delete("evil_being");
  effects.delete("villager_aligned");
  if (objective === "e02") effects.add("evil_being");
  if (objective === "v01") effects.add("villager_aligned");
  return { ...game, alignmentOverrides, playerEffects: { ...game.playerEffects, [playerId]: effects } };
}

/** A retained Werewolf power is not a faction objective after an explicit Solo change. */
export function projectAlignmentEffects(effects: Iterable<StatusEffect>, override: RoleId | undefined): Set<StatusEffect> {
  const projected = new Set(effects);
  if (isSoloObjective(override)) {
    projected.delete("evil_being");
    projected.delete("villager_aligned");
    projected.delete("werewolf_turned");
  } else if (override === "v01") {
    projected.delete("evil_being");
    projected.add("villager_aligned");
  } else if (override === "e02") {
    projected.delete("villager_aligned");
    projected.add("evil_being");
  }
  return projected;
}
