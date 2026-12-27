import type { RoleId } from "./roles";

/** Owner-maintained individual eligibility, independent of room-wide Beginner Mode. */
export const BEGINNER_PLAYER_ROLES: readonly RoleId[] = [
  "e01", "e02", "e03", "e04",
  "f01", "f02",
  "l01", "l02", "l03", "l04", "l05", "l06",
  "m01", "m02", "m04", "m05", "m06", "m08",
  "s02",
  "v01", "v02", "v03", "v05", "v07", "v08", "v08b", "v10", "v11", "v13", "v14",
  "v17", "v18", "v19", "v20", "v21", "v22", "v23", "v24", "v26", "v27", "v28", "v29", "v30",
  "t11", "t01", "t03", "t04", "t06", "t07", "t08", "t09",
];

export function beginnerEligible(role: RoleId) {
  return BEGINNER_PLAYER_ROLES.includes(role);
}

/** Input order is randomized by the generator. Reserve eligible cards first,
 * preserving duplicates and the relative order of the remaining cards. */
export function matchBeginnerSeats(playerIds: readonly string[], beginners: ReadonlySet<string>, roles: readonly RoleId[]): Record<string, RoleId> | null {
  const required = playerIds.filter(id => beginners.has(id)).length;
  const reserved: RoleId[] = [];
  const remaining: RoleId[] = [];
  for (const role of roles) {
    if (reserved.length < required && beginnerEligible(role)) reserved.push(role);
    else remaining.push(role);
  }
  if (reserved.length < required || roles.length !== playerIds.length) return null;
  let marked = 0, other = 0;
  return Object.fromEntries(playerIds.map(id => [id, beginners.has(id) ? reserved[marked++] : remaining[other++]]));
}
