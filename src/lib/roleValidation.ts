import {
  ESSENTIAL_ROLES,
  FAMILY_ROLES,
  LINKED_ROLES,
  ROLES,
  getExpectedWerewolfCount,
  getRoleMaximumCount,
  isWerewolfRole,
  hasSpyInformationPool,
  type FamilyRoleId,
  type LinkedRoleId,
  type RoleId,
} from "@/lib/roles";
import {
  format,
  getRoleLabel,
  getValidation,
  type Language,
} from "@/lib/i18n";

const PREREQUISITE_WARNINGS = {
  v08b: "littleRedNeedsHunter",
  as01b: "secretLoverNeedsCupid",
} as const satisfies Record<LinkedRoleId, Parameters<typeof getValidation>[0]>;

const FAMILY_WARNINGS = {
  l03: "sistersCount",
  l04: "brothersCount",
} as const satisfies Record<FamilyRoleId, Parameters<typeof getValidation>[0]>;

function countRoles(roleIds: readonly RoleId[]): Map<RoleId, number> {
  const counts = new Map<RoleId, number>();
  for (const roleId of roleIds) counts.set(roleId, (counts.get(roleId) ?? 0) + 1);
  return counts;
}

export function getRoleSeatConflict(roleIds: readonly RoleId[]) {
  const selected = new Set(roleIds);
  const groups: RoleId[][] = [
    ...LINKED_ROLES.flatMap(role => {
      const prerequisite = ROLES[role].requires;
      return selected.has(role) && prerequisite ? [[role, prerequisite]] : [];
    }),
    ...FAMILY_ROLES.filter(role => selected.has(role)).map(role => Array.from({ length: getRoleMaximumCount(role) }, () => role)),
  ];
  const required = ESSENTIAL_ROLES.length + groups.reduce((total, group) => total + group.length, 0);
  const shortfall = required + getExpectedWerewolfCount(roleIds.length) - roleIds.length;
  if (shortfall <= 0) return null;
  let seats = roleIds.length + shortfall;
  while (seats < required + getExpectedWerewolfCount(seats)) seats += 1;
  return { shortfall, seats, groups };
}

export function getDuplicateUniqueRoles(roleIds: readonly RoleId[]): Set<RoleId> {
  return new Set([...countRoles(roleIds)]
    .filter(([roleId, count]) => count > getRoleMaximumCount(roleId))
    .map(([roleId]) => roleId));
}

export function validateRoleSelection(roleIds: readonly RoleId[], language: Language): string[] {
  const warnings: string[] = [];
  const counts = countRoles(roleIds);

  if (!hasSpyInformationPool(roleIds)) warnings.push(getValidation("spyNeedsAbsentRole", language));

  for (const essential of ESSENTIAL_ROLES) {
    if (!counts.has(essential)) {
      warnings.push(format(getValidation("essentialMissing", language), { label: getRoleLabel(essential, language) }));
    }
  }

  const expectedWerewolves = getExpectedWerewolfCount(roleIds.length);
  const werewolfCount = roleIds.filter(isWerewolfRole).length;
  if (werewolfCount < expectedWerewolves) {
    warnings.push(format(getValidation("fewWerewolves", language), { n: werewolfCount, expected: expectedWerewolves }));
  }

  for (const [roleId, count] of counts) {
    if (getRoleMaximumCount(roleId) === 1 && count > 1) {
      warnings.push(format(getValidation("duplicateRole", language), { label: getRoleLabel(roleId, language), n: count }));
    }
  }

  for (const roleId of LINKED_ROLES) {
    const prerequisite = ROLES[roleId].requires;
    if (prerequisite && counts.has(roleId) && !counts.has(prerequisite)) {
      warnings.push(getValidation(PREREQUISITE_WARNINGS[roleId], language));
    }
  }

  for (const roleId of FAMILY_ROLES) {
    const count = counts.get(roleId);
    if (count !== undefined && count !== getRoleMaximumCount(roleId)) {
      warnings.push(format(getValidation(FAMILY_WARNINGS[roleId], language), { n: count }));
    }
  }

  return warnings;
}

function findReplacementIndex(roleIds: readonly RoleId[], replacementRole: RoleId): number {
  const counts = countRoles(roleIds);
  const canSpareWolf = roleIds.filter(isWerewolfRole).length > getExpectedWerewolfCount(roleIds.length);
  const selectedPrerequisites = new Set(roleIds.map((roleId) => ROLES[roleId].requires));
  const canReplace = (roleId: RoleId) => {
    const { requires, groupSize } = ROLES[roleId];
    const count = counts.get(roleId) ?? 0;
    if (roleId === replacementRole || (isWerewolfRole(roleId) && !canSpareWolf)) return false;
    if (groupSize !== undefined) return count > groupSize;
    return count > 1 || !(requires || selectedPrerequisites.has(roleId) || ESSENTIAL_ROLES.includes(roleId));
  };
  // Excess copies have already become filler. Prefer filler to optional
  // cards, then consider any remaining excess werewolf.
  const priorities = [
    (roleId: RoleId) => roleId === "l01",
    (roleId: RoleId) => !isWerewolfRole(roleId) && ROLES[roleId].groupSize === undefined,
    () => true,
  ];
  for (const matchesPriority of priorities) {
    const index = roleIds.findIndex((roleId) => canReplace(roleId) && matchesPriority(roleId));
    if (index >= 0) return index;
  }
  return -1;
}

function replaceRole(roleIds: RoleId[], roleId: RoleId): boolean {
  const index = findReplacementIndex(roleIds, roleId);
  if (index < 0) return false;
  roleIds[index] = roleId;
  return true;
}

function removeExcessCopies(roleIds: readonly RoleId[]): RoleId[] {
  const kept = new Map<RoleId, number>();
  let wolfCount = roleIds.filter(isWerewolfRole).length;
  const minimumWolves = getExpectedWerewolfCount(roleIds.length);
  return roleIds.map((roleId) => {
    const count = (kept.get(roleId) ?? 0) + 1;
    if (count <= getRoleMaximumCount(roleId)) {
      kept.set(roleId, count);
      return roleId;
    }
    if (isWerewolfRole(roleId)) {
      if (wolfCount <= minimumWolves) return "e01";
      wolfCount -= 1;
    }
    return "l01";
  });
}

export function autoFixRoleSelection(roleIds: readonly RoleId[]): RoleId[] {
  if (getRoleSeatConflict(roleIds)) return [...roleIds];
  let next = removeExcessCopies(roleIds);
  for (const roleId of ESSENTIAL_ROLES) {
    if (!next.includes(roleId)) replaceRole(next, roleId);
  }

  const expectedWerewolves = getExpectedWerewolfCount(next.length);
  while (next.filter(isWerewolfRole).length < expectedWerewolves) {
    if (!replaceRole(next, "e01")) break;
  }

  for (const roleId of LINKED_ROLES) {
    const prerequisite = ROLES[roleId].requires;
    if (prerequisite && next.includes(roleId) && !next.includes(prerequisite)) replaceRole(next, prerequisite);
  }

  for (const roleId of FAMILY_ROLES) {
    const count = next.filter((id) => id === roleId).length;
    const size = getRoleMaximumCount(roleId);
    if (count === 0 || count === size) continue;
    const family = [...next];
    let placed = count;
    for (; placed < size; placed += 1) {
      if (!replaceRole(family, roleId)) break;
    }
    // Keep the existing selection if there is no room to complete this family.
    if (placed === size) next = family;
  }
  if (!hasSpyInformationPool(next)) next[next.indexOf("f02")] = "l01";
  return next;
}
