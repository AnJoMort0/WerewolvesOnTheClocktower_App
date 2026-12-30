import { BEGINNER_PLAYER_ROLES, type RoleId } from "./roles";

export { BEGINNER_PLAYER_ROLES };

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
