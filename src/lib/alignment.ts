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
export function applyPlayerAlignment(game: GMGameState, playerId: string, objective: AlignmentObjective | null, supportedPlayerId?: string): GMGameState {
  if (!game.roleAssignments[playerId]) return game;
  const alignmentOverrides = { ...game.alignmentOverrides };
  const objectiveSupportTargets = { ...game.objectiveSupportTargets };
  delete objectiveSupportTargets[playerId];
  if (objective === "s02" || objective === "as01b") {
    const sources = Object.entries(game.roleAssignments).filter(([, role]) => role === objective).map(([id]) => id);
    const sourceId = supportedPlayerId ?? (sources.length === 1 ? sources[0] : undefined);
    if (!sourceId || !game.roleAssignments[sourceId]) return game;
    objectiveSupportTargets[playerId] = sourceId;
  }
  if (objective) alignmentOverrides[playerId] = objective;
  else delete alignmentOverrides[playerId];
  const effects = new Set(game.playerEffects[playerId]);
  effects.delete("evil_being");
  effects.delete("villager_aligned");
  if (objective === "e02") effects.add("evil_being");
  if (objective === "v01") effects.add("villager_aligned");
  return { ...game, alignmentOverrides, objectiveSupportTargets, playerEffects: { ...game.playerEffects, [playerId]: effects } };
}
