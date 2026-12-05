import { isCopyableRole, isRoleId, type RoleId } from "@/lib/roles";
import type { GMGameState } from "./gmGameState";

/** Original and acquired Drunkard mechanics share the same poison inversion. */
export function drunkardMechanicPlayers(state: Pick<GMGameState, "roleAssignments" | "actorCopiedRole" | "mimeCopiedRole" | "mimeMechanicalRole" | "dogWolfStates">): Set<string> {
  const isDrunkard = (id: string) => state.roleAssignments[id] === "a01" || state.roleAssignments[id] === "a04" && state.actorCopiedRole === "a01";
  return new Set(Object.keys(state.roleAssignments).filter(id => isDrunkard(id)
    || state.roleAssignments[id] === "a03" && state.mimeCopiedRole === "a01" && !!state.mimeMechanicalRole
    || state.dogWolfStates[id]?.actorCopiedRole === "a01"
    || !!state.dogWolfStates[id]?.ownerPlayerId && isDrunkard(state.dogWolfStates[id].ownerPlayerId!)));
}

const DRUNKARD_CHARACTER_PREFIX = "a01:";

// String IDs are intentional: future roles can be listed before their RoleId is implemented.
const DRUNKARD_REPLACEMENT_CANDIDATE_IDS: readonly string[] = [
  "e04",
  "v02",
  "v03",
  "v04",
  "v05",
  "v26",
  "v23",
];

export function getDrunkardReplacementCandidates(excludedRoles: Iterable<RoleId> = []): RoleId[] {
  const excluded = new Set(excludedRoles);
  const implemented = DRUNKARD_REPLACEMENT_CANDIDATE_IDS.filter(isRoleId);
  const notAlreadyInGame = implemented.filter((id) => !excluded.has(id));
  return notAlreadyInGame.length > 0 ? notAlreadyInGame : implemented;
}

export function pickDrunkardReplacement(
  excludedRoles: Iterable<RoleId> = [],
  random: () => number = Math.random,
): RoleId | null {
  const candidates = getDrunkardReplacementCandidates(excludedRoles);
  if (candidates.length === 0) return null;
  return candidates[Math.floor(random() * candidates.length)];
}

/** Once dealt, a hidden identity is stable even if another player acquires it. */
export function keepDrunkardReplacement(role: RoleId | null, excludedRoles: Iterable<RoleId>, playing: boolean): boolean {
  return role !== null && (playing || getDrunkardReplacementCandidates(excludedRoles).includes(role));
}

export function encodeDrunkardCharacter(replacementRole: RoleId): string {
  return `${DRUNKARD_CHARACTER_PREFIX}${replacementRole}`;
}

export function decodeDrunkardCharacter(character: string | null | undefined): RoleId | null {
  if (!character?.startsWith(DRUNKARD_CHARACTER_PREFIX)) return null;
  const replacementRole = character.slice(DRUNKARD_CHARACTER_PREFIX.length);
  return replacementRole !== "a01" && isRoleId(replacementRole) ? replacementRole : null;
}

export function applyDrunkardReplacement(
  assignments: Record<string, RoleId>,
  replacementRole: RoleId | null,
): Record<string, RoleId> {
  if (!isCopyableRole(replacementRole)) return assignments;
  const drunkardId = Object.entries(assignments).find(([, role]) => role === "a01")?.[0];
  return drunkardId ? { ...assignments, [drunkardId]: replacementRole } : assignments;
}

export function isDrunkardActingPoisoned(
  playerId: string | null | undefined,
  drunkardPlayerIds: string | Iterable<string> | null | undefined,
  poisonedPlayerIds: string | Iterable<string> | null | undefined,
): boolean {
  if (!playerId) return false;
  const usesDrunkardMechanics = typeof drunkardPlayerIds === "string"
    ? playerId === drunkardPlayerIds
    : !!drunkardPlayerIds && new Set(drunkardPlayerIds).has(playerId);
  const isPoisoned = typeof poisonedPlayerIds === "string"
    ? playerId === poisonedPlayerIds
    : !!poisonedPlayerIds && new Set(poisonedPlayerIds).has(playerId);
  return usesDrunkardMechanics ? !isPoisoned : isPoisoned;
}
