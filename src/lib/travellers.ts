import { beginnerEligible } from "./beginnerPlayers";
import { TRAVELLER_ROLES, type RoleId } from "@/lib/roles";

export type TravellerAlignment = "villager" | "evil";
export type TravellerState = "requested" | "assigning" | "revealing" | "ready" | "placed" | "denied" | "exiled";

/** Exile retains its Tribunal rules but is never a Ghost for character powers. */
export function isAbilityGhost(dead: boolean, travellerState?: TravellerState | null): boolean {
  return dead && travellerState !== "exiled";
}

export function pickTravellerRole(usedRoles: Iterable<RoleId>, random = Math.random): RoleId {
  return drawTraveller(TRAVELLER_ROLES, usedRoles, random);
}

export function beginnerTraveller(current: RoleId, usedRoles: Iterable<RoleId>, random = Math.random): RoleId | null {
  const eligible = TRAVELLER_ROLES.filter(beginnerEligible);
  if (eligible.includes(current)) return current;
  return eligible.length ? drawTraveller(eligible, usedRoles, random) : null;
}

function drawTraveller(available: readonly RoleId[], usedRoles: Iterable<RoleId>, random: () => number): RoleId {
  const used = new Set(usedRoles);
  const unused = available.filter((roleId) => !used.has(roleId));
  const pool = unused.length > 0 ? unused : available;
  return pool[Math.floor(random() * pool.length)] ?? available[0];
}

export function pickTravellerAlignment(random = Math.random): TravellerAlignment {
  return random() < 0.5 ? "villager" : "evil";
}
