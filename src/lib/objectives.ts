import type { GMGameState } from "./gmGameState";
import { getEffectiveRoleAssignments } from "./actor";
import { hasEvilObjective } from "./gameRules";
import { isSoloObjective, type AlignmentObjective } from "./alignment";
import type { RoleId } from "./roles";

export type ObjectiveRef = { kind: "neutral" | "village" | "werewolves" | "lovers" }
  | { kind: "whiteWolf" | "secretLover"; playerId: string };
export type EffectiveObjective = { ref: ObjectiveRef; supporter: boolean };
export type ObjectiveRosterPlayer = { id: string; traveller_alignment?: "evil" | "villager" | null };
export const objectiveKey = (ref: ObjectiveRef): string => "playerId" in ref ? `${ref.kind}:${ref.playerId}` : ref.kind;
export const objectiveRole = (objective: EffectiveObjective): AlignmentObjective | null => ({ neutral: null, village: "v01", werewolves: "e02", lovers: "s01", whiteWolf: "s02", secretLover: "as01b" } as const)[objective.ref.kind];

/** Powers, apparent identity and detectable Evil remain separate projections. */
export function resolveObjectives(game: Pick<GMGameState, "roleAssignments" | "actorCopiedRole" | "drunkardReplacementRole" | "playerEffects" | "alignmentOverrides" | "objectiveSupportTargets" | "dogWolfStates"> & Partial<Pick<GMGameState, "relationships">>, roster: readonly ObjectiveRosterPlayer[] = []): Record<string, EffectiveObjective> {
  const roles = getEffectiveRoleAssignments(game.roleAssignments, game.actorCopiedRole, game.drunkardReplacementRole);
  for (const [id, role] of Object.entries(game.roleAssignments)) {
    if (role === "a01" || role === "a03" || role === "a05" || role === "a04" && game.actorCopiedRole === "a01") roles[id] = role;
  }
  const result: Record<string, EffectiveObjective> = {};
  const replacedSecret = Object.keys(roles).find(id => roles[id] === "as01b" && game.playerEffects[id]?.has("lover"));
  const visiting = new Set<string>();
  const resolve = (id: string): EffectiveObjective => {
    if (result[id]) return result[id];
    const role = roles[id], effects = game.playerEffects[id] ?? new Set();
    const override = game.alignmentOverrides[id];
    const dog = game.dogWolfStates[id];
    const solo = (roleId: RoleId, sourceId: string, supporter = false): EffectiveObjective => ({
      ref: roleId === "s01" ? replacedSecret ? { kind: "secretLover", playerId: replacedSecret } : { kind: "lovers" }
        : { kind: roleId === "s02" ? "whiteWolf" : "secretLover", playerId: sourceId }, supporter,
    });
    visiting.add(id);
    let objective: EffectiveObjective;
    // The sole couple outranks every single-survivor and faction objective.
    if (effects.has("lover")) objective = { ref: replacedSecret ? { kind: "secretLover", playerId: replacedSecret } : { kind: "lovers" }, supporter: false };
    else if (isSoloObjective(override)) {
      const sourceId = game.objectiveSupportTargets[id] ?? id;
      objective = solo(override, sourceId, override === "s01" || sourceId !== id || role !== override);
    }
    else if (!override && game.relationships?.cupidSupport.some(s => s.source.playerId === id)) objective = solo("s01", id, true);
    else if (dog && !dog.objectiveRoleOverride && !override && !effects.has("werewolf_turned") && dog.ownerPlayerId && roles[dog.ownerPlayerId] && !visiting.has(dog.ownerPlayerId)) {
      objective = { ref: resolve(dog.ownerPlayerId).ref, supporter: true };
    } else if (isSoloObjective(dog?.objectiveRoleOverride)) objective = solo(dog.objectiveRoleOverride, id);
    else if (isSoloObjective(role)) objective = solo(role, id, role === "s01");
    else {
      const evil = override === "e02" || override !== "v01" && (hasEvilObjective(dog?.objectiveRoleOverride ?? role, effects)
        || !override && roster.some(p => p.id === id && p.traveller_alignment === "evil"));
      const unselected = !override && !evil && !effects.has("villager_aligned")
        && (role === "f01" || role === "f02" || role === "a02" && !dog?.objectiveRoleOverride);
      objective = { ref: { kind: unselected ? "neutral" : evil ? "werewolves" : "village" }, supporter: false };
    }
    visiting.delete(id);
    result[id] = objective;
    return objective;
  };
  Object.keys(roles).forEach(resolve);
  return result;
}

export function isObjectiveRef(value: unknown): value is ObjectiveRef {
  if (!value || typeof value !== "object" || !("kind" in value)) return false;
  return ["neutral", "village", "werewolves", "lovers"].includes(String(value.kind))
    || ["whiteWolf", "secretLover"].includes(String(value.kind)) && "playerId" in value
      && typeof value.playerId === "string" && value.playerId.length > 0 && value.playerId.length <= 200;
}
