import { isChristmasSeason } from "@/lib/seasonalCalendar";
import a01Img from "@/assets/display/roles/a01.webp";
import a02Img from "@/assets/display/roles/a02.webp";
import a03Img from "@/assets/display/roles/a03.webp";
import a04Img from "@/assets/display/roles/a04.webp";
import a05Img from "@/assets/display/roles/a05.webp";
import a06Img from "@/assets/display/roles/a06.webp";
import a07Img from "@/assets/display/roles/a07.webp";
import as01bImg from "@/assets/display/roles/as01b.webp";
import e01Img from "@/assets/display/roles/e01.webp";
import e02Img from "@/assets/display/roles/e02.webp";
import e03Img from "@/assets/display/roles/e03.webp";
import e04Img from "@/assets/display/roles/e04.webp";
import f01Img from "@/assets/display/roles/f01.webp";
import f02Img from "@/assets/display/roles/f02.webp";
import l01Img from "@/assets/display/roles/l01.webp";
import l02Img from "@/assets/display/roles/l02.webp";
import l03Img from "@/assets/display/roles/l03.webp";
import l04Img from "@/assets/display/roles/l04.webp";
import l05Img from "@/assets/display/roles/l05.webp";
import l06Img from "@/assets/display/roles/l06.webp";
import m01Img from "@/assets/display/roles/m01.webp";
import m02Img from "@/assets/display/roles/m02.webp";
import m03Img from "@/assets/display/roles/m03.webp";
import m04Img from "@/assets/display/roles/m04.webp";
import m05Img from "@/assets/display/roles/m05.webp";
import m06Img from "@/assets/display/roles/m06.webp";
import m07Img from "@/assets/display/roles/m07.webp";
import m09Img from "@/assets/display/roles/m09.webp";
import m10Img from "@/assets/display/roles/m10.webp";
import m08Img from "@/assets/display/roles/m08.webp";
import s01Img from "@/assets/display/roles/s01.webp";
import s02Img from "@/assets/display/roles/s02.webp";
import t01Img from "@/assets/display/roles/t01.webp";
import t02Img from "@/assets/display/roles/t02.webp";
import t03Img from "@/assets/display/roles/t03.webp";
import t04Img from "@/assets/display/roles/t04.webp";
import t05Img from "@/assets/display/roles/t05.webp";
import t06Img from "@/assets/display/roles/t06.webp";
import t07Img from "@/assets/display/roles/t07.webp";
import t08Img from "@/assets/display/roles/t08.webp";
import t09Img from "@/assets/display/roles/t09.webp";
import t11Img from "@/assets/display/roles/t11.webp";
import t10Img from "@/assets/display/roles/t10.webp";
import v01Img from "@/assets/display/roles/v01.webp";
import v02Img from "@/assets/display/roles/v02.webp";
import v03Img from "@/assets/display/roles/v03.webp";
import v04Img from "@/assets/display/roles/v04.webp";
import v05Img from "@/assets/display/roles/v05.webp";
import v06Img from "@/assets/display/roles/v06.webp";
import v07Img from "@/assets/display/roles/v07.webp";
import v08Img from "@/assets/display/roles/v08.webp";
import v08bImg from "@/assets/display/roles/v08b.webp";
import v09Img from "@/assets/display/roles/v09.webp";
import v10Img from "@/assets/display/roles/v10.webp";
import v11Img from "@/assets/display/roles/v11.webp";
import v12Img from "@/assets/display/roles/v12.webp";
import v13Img from "@/assets/display/roles/v13.webp";
import v14Img from "@/assets/display/roles/v14.webp";
import v15Img from "@/assets/display/roles/v15.webp";
import v16Img from "@/assets/display/roles/v16.webp";
import v17Img from "@/assets/display/roles/v17.webp";
import v18Img from "@/assets/display/roles/v18.webp";
import v19Img from "@/assets/display/roles/v19.webp";
import v20Img from "@/assets/display/roles/v20.webp";
import v21Img from "@/assets/display/roles/v21.webp";
import v22Img from "@/assets/display/roles/v22.webp";
import v23Img from "@/assets/display/roles/v23.webp";
import v24Img from "@/assets/display/roles/v24.webp";
import v25Img from "@/assets/display/roles/v25.webp";
import v26Img from "@/assets/display/roles/v26.webp";
import v27Img from "@/assets/display/roles/v27.webp";
import v28Img from "@/assets/display/roles/v28.webp";
import v29Img from "@/assets/display/roles/v29.webp";
import v30Img from "@/assets/display/roles/v30.webp";
import v31Img from "@/assets/display/roles/v31.webp";
import v32Img from "@/assets/display/roles/v32.webp";
import v33Img from "@/assets/display/roles/v33.webp";
import x01Img from "@/assets/display/roles/x01.webp";

export type RoleCategory = "e" | "v" | "m" | "s" | "f" | "a" | "l" | "t" | "x";

type RoleDefinition = {
  image: string;
  requires?: string;
  groupSize?: number;
} & ({ category: "x"; seasonal: "christmas"; alignment: "villager" | "evil" | "solo" | "neutral" }
  | { category: Exclude<RoleCategory, "x">; seasonal?: never; alignment?: never });

const ROLE_DEFINITIONS = {
  a01: { image: a01Img, category: "a" },
  a02: { image: a02Img, category: "a" },
  a03: { image: a03Img, category: "a" },
  a04: { image: a04Img, category: "a" },
  a05: { image: a05Img, category: "a" },
  a06: { image: a06Img, category: "a" },
  a07: { image: a07Img, category: "a" },
  as01b: { image: as01bImg, category: "a", requires: "s01" },
  e01: { image: e01Img, category: "e" },
  e02: { image: e02Img, category: "e" },
  e03: { image: e03Img, category: "e" },
  e04: { image: e04Img, category: "e" },
  f01: { image: f01Img, category: "f" },
  f02: { image: f02Img, category: "f" },
  l01: { image: l01Img, category: "l" },
  l02: { image: l02Img, category: "l" },
  l03: { image: l03Img, category: "l", groupSize: 2 },
  l04: { image: l04Img, category: "l", groupSize: 3 },
  l05: { image: l05Img, category: "l" },
  l06: { image: l06Img, category: "l" },
  m01: { image: m01Img, category: "m" },
  m02: { image: m02Img, category: "m" },
  m03: { image: m03Img, category: "m" },
  m04: { image: m04Img, category: "m" },
  m05: { image: m05Img, category: "m" },
  m06: { image: m06Img, category: "m" },
  m07: { image: m07Img, category: "m" },
  m08: { image: m08Img, category: "m" },
  m09: { image: m09Img, category: "m" },
  m10: { image: m10Img, category: "m" },
  s01: { image: s01Img, category: "s" },
  s02: { image: s02Img, category: "s" },
  t01: { image: t01Img, category: "t" },
  t02: { image: t02Img, category: "t" },
  t03: { image: t03Img, category: "t" },
  t04: { image: t04Img, category: "t" },
  t05: { image: t05Img, category: "t" },
  t06: { image: t06Img, category: "t" },
  t07: { image: t07Img, category: "t" },
  t08: { image: t08Img, category: "t" },
  t09: { image: t09Img, category: "t" },
  t10: { image: t10Img, category: "t" },
  t11: { image: t11Img, category: "t" },
  v01: { image: v01Img, category: "v" },
  v02: { image: v02Img, category: "v" },
  v03: { image: v03Img, category: "v" },
  v04: { image: v04Img, category: "v" },
  v05: { image: v05Img, category: "v" },
  v06: { image: v06Img, category: "v" },
  v07: { image: v07Img, category: "v" },
  v08: { image: v08Img, category: "v" },
  v08b: { image: v08bImg, category: "v", requires: "v08" },
  v09: { image: v09Img, category: "v" },
  v10: { image: v10Img, category: "v" },
  v11: { image: v11Img, category: "v" },
  v12: { image: v12Img, category: "v" },
  v13: { image: v13Img, category: "v" },
  v14: { image: v14Img, category: "v" },
  v15: { image: v15Img, category: "v" },
  v16: { image: v16Img, category: "v" },
  v17: { image: v17Img, category: "v" },
  v18: { image: v18Img, category: "v" },
  v19: { image: v19Img, category: "v" },
  v20: { image: v20Img, category: "v" },
  v21: { image: v21Img, category: "v" },
  v22: { image: v22Img, category: "v" },
  v23: { image: v23Img, category: "v" },
  v24: { image: v24Img, category: "v" },
  v25: { image: v25Img, category: "v" },
  v26: { image: v26Img, category: "v" },
  v27: { image: v27Img, category: "v" },
  v28: { image: v28Img, category: "v" },
  v29: { image: v29Img, category: "v" },
  v30: { image: v30Img, category: "v" },
  v31: { image: v31Img, category: "v" },
  v32: { image: v32Img, category: "v" },
  v33: { image: v33Img, category: "v" },
  x01: { image: x01Img, category: "x", seasonal: "christmas", alignment: "villager" },
} as const satisfies Record<string, RoleDefinition>;

/** Playable role IDs are derived from the registry so a new role is declared only once. */
export type RoleId = keyof typeof ROLE_DEFINITIONS;

type RoleDef = Omit<RoleDefinition, "requires"> & { requires?: RoleId };
type RolesWith<Property extends keyof RoleDefinition> = {
  [Id in RoleId]: Property extends keyof typeof ROLE_DEFINITIONS[Id] ? Id : never;
}[RoleId];

export type LinkedRoleId = RolesWith<"requires">;
export type FamilyRoleId = RolesWith<"groupSize">;

export const ROLES: Record<RoleId, RoleDef> = ROLE_DEFINITIONS;

export const ALL_ROLE_IDS: RoleId[] = Object.keys(ROLES) as RoleId[];

/** Spy requires at least one identity outside the current roster, dead or alive. */
export function hasSpyInformationPool(roles: readonly RoleId[]): boolean {
  const present = new Set(roles);
  return !present.has("f02") || ALL_ROLE_IDS.some(role => !present.has(role));
}

const ROLE_IDS = new Set<string>(ALL_ROLE_IDS);

export function isRoleId(value: unknown): value is RoleId {
  return typeof value === "string" && ROLE_IDS.has(value);
}

export const TRAVELLER_ROLES = ALL_ROLE_IDS.filter((id) => ROLES[id].category === "t").sort();
export const LINKED_ROLES = ALL_ROLE_IDS.filter((id): id is LinkedRoleId => "requires" in ROLE_DEFINITIONS[id]);
export const FAMILY_ROLES = ALL_ROLE_IDS.filter((id): id is FamilyRoleId => "groupSize" in ROLE_DEFINITIONS[id]);

export function getRoleMaximumCount(id: RoleId): number {
  return ROLES[id].groupSize ?? (id === "e01" || id === "l01" || ROLES[id].category === "t" ? Infinity : 1);
}

/* ============================================================================
 * ROLE LISTS & CATALOGUES — single place to add, remove, or edit role lists.
 *
 * Related non-list definitions live in:
 * - src/lib/rolePresentation.ts -> ROLE_DISPLAY_ORDER, printed teams/groups
 * - src/lib/powerState.ts       -> CHARGE_POWERS, FLAG_POWERS (charge counts)
 * ============================================================================ */

// ----------------------------------------------------------------------------
// 1. Game Modes & Player Eligibility
// ----------------------------------------------------------------------------

/** Room-wide Beginner Mode pool (separate from individual BEGINNER_PLAYER_ROLES).
 *  May contain roles with complexity > 4 (e.g. s01 Cupid, v04 Fox Tamer) and t11. */
export const BEGINNER_ROLE_SET: ReadonlySet<RoleId> = new Set([
  "e01", "e02", "e03", "e04",
  "f01", "f02",
  "l01", "l02", "l03", "l04", "l05", "l06",
  "m01", "m04", "m06",
  "s01", "s02",
  "t01", "t07", "t11",
  "v01", "v02", "v03", "v04", "v06", "v07", "v08", "v10", "v11", "v13", "v14", "v17", "v18", "v27",
]);

/** Individual Beginner Player eligibility (all Published roles with complexity <= 4
 *  plus staged t11/t06). Applied per marked player in ANY game mode. */
export const BEGINNER_PLAYER_ROLES: readonly RoleId[] = [
  "e01", "e02", "e03", "e04",
  "f01", "f02",
  "l01", "l02", "l03", "l04", "l05", "l06",
  "m01", "m02", "m04", "m05", "m06", "m08", "m09",
  "s02",
  "v01", "v02", "v03", "v05", "v06", "v07", "v08", "v08b", "v10", "v11", "v13", "v14",
  "v17", "v18", "v19", "v20", "v21", "v22", "v23", "v24", "v26", "v27", "v28", "v29", "v30", "v32",
  "t11", "t01", "t03", "t04", "t06", "t07", "t08", "t09", "t10",
  "x01",
];

/** Automatic 8–11 player pool. Excludes all Evil Allies except e02 Evil Witch,
 *  excludes f01/f02/a02/l02 and unique Werewolves; keeps a04/a05 mutually exclusive. */
export const EIGHT_TO_ELEVEN_ROLE_SET: ReadonlySet<RoleId> = new Set([
  "e01", "e02", "e03", "e04",
  "v02", "v03", "v04", "v05", "v08", "v11", "v13", "v14", "v19", "v22", "v24", "v26", "v27", "v28", "v29",
  "l01", "l03", "l04", "l05", "l06",
  "a03", "a04", "a05", "a07",
  "t01", "t02", "t05", "t07", "t09",
]);

// ----------------------------------------------------------------------------
// 2. Factions, Pack & Team Balance
// ----------------------------------------------------------------------------

/** All characters treated as Evil by alignment/information rules. */
export const EVIL_ROLES: RoleId[] = [
  "m09", "a06", "e01", "e02", "m01", "m02", "m03", "m04", "m05", "m07", "m08", "m10", "s02",
];

/** All characters that wake with the Werewolf pack (includes hidden m06 and Solo s02). */
export const WEREWOLF_ROLES: RoleId[] = ["e01", "m01", "m02", "m03", "m06", "m07", "m08", "m10", "s02"];

/** Werewolves that appear innocent to Werewolf-detection powers (e.g. Boy v22). */
const HIDDEN_WEREWOLF_ROLES: RoleId[] = ["m06"];

/** Evil Werewolves (WEREWOLF_ROLES excluding Solo White Werewolf s02). */
export const EVIL_WEREWOLF_ROLES: readonly RoleId[] = WEREWOLF_ROLES.filter((role) => role !== "s02");

/** Non-werewolf Evil Allies counted in the setup balance cap (excludes e02 Evil Witch). */
export const EVIL_ALLY_ROLES: readonly RoleId[] = ["m04", "m05", "m09", "a06"];

/** Flexible / shifting-team characters counted alongside EVIL_ALLY_ROLES in setup balance. */
export const RANDOM_FLEXIBLE_ROLES: readonly RoleId[] = ["a02", "a04", "a05", "f01", "f02", "l02", "l03"];

// ----------------------------------------------------------------------------
// 3. Random Assignment Pools & Prerequisites
// ----------------------------------------------------------------------------

/** Core roles always included in every generated game. */
export const ESSENTIAL_ROLES: readonly RoleId[] = ["e02", "e03", "e04"];

/** Unique Evil Werewolves eligible for the pack from 12+ players (excludes e01 and s02). */
const EVIL_SPECIAL_WEREWOLVES: RoleId[] = ["m01", "m02", "m03", "m06", "m07", "m08", "m10"];

/** Unique Villager roles drawn in the main random pool (excludes e03/e04 essentials). */
const VILLAGER_UNIQUE: RoleId[] = [
  "v01", "v02", "v03", "v04", "v05", "v06", "v07", "v08", "v08b", "v09", "v10", "v11", "v12", "v13",
  "v14", "v15", "v16", "v17", "v18", "v19", "v20", "v21", "v22", "v23", "v24", "v25", "v26", "v27",
  "v28", "v29", "v30", "v31", "v32", "v33",
];

/** Advanced roles added to the random pool only when Advanced mode is enabled. */
const ADVANCED_ROLES: RoleId[] = ["a01", "a02", "a03", "a04", "a05", "a06", "a07", "as01b"];

/** Non-Villager, non-Advanced, non-Werewolf unique roles in the main random pool. */
const OTHER_UNIQUE: RoleId[] = ["m09", "f01", "f02", "m04", "m05", "s01", "s02"];

/** Single-seat Lame roles kept in the fallback pool unless requested or needed for balance. */
const LAME_SINGLES: RoleId[] = ["l02", "l05", "l06"];

/** Forced information characters: at least one is included in every random setup
 *  (keys_info_chart.xlsx -> Information Powers -> Assignment). */
export const INFO_ROLES: RoleId[] = ["v02", "v03", "v04", "v06", "v23", "v25", "v26", "v28", "v30", "v31"];

/** Alternate death sources checked for Little Girl (v01) setup (requires 3+;
 *  keys_info_chart.xlsx -> Causes of Death). */
export const EXTRA_DEATH_ROLES: RoleId[] = ["l06", "s02", "v07", "v08", "v09", "v10", "v15", "v27", "v32"];

/** Roles checked for Lamplighter (v21) setup (requires 3+ in game at start). */
export const LAMPLIGHTER_ASSIGNMENT_ROLES: RoleId[] = [
  "m01", "m07", "s01", "v10", "v13", "v14", "v18", "v30",
];

/** Roles with no unconditional recurring night line; Spy (f02) requires 2+ in game. */
export const NO_UNCONDITIONAL_SCRIPT_ROLES: RoleId[] = [
  "m09", "v32", "t11",
  "a01", "a02", "a05", "e03",
  "l01", "l02", "l03", "l04", "l05", "l06",
  "m04", "m05", "s01",
  "v01", "v07", "v08", "v08b", "v10", "v12", "v13", "v14", "v15", "v18", "v19", "v20", "v23", "v27", "v31", "v33",
];

// ----------------------------------------------------------------------------
// 4. Power & Copy Interactions
// ----------------------------------------------------------------------------

/** Roles the Drunkard (a01) may secretly replace (prefers absent roles).
 *  String IDs allow listing future roles before they are added to ROLE_DEFINITIONS. */
export const DRUNKARD_REPLACEMENT_CANDIDATE_IDS: readonly string[] = [
  "e04", "v02", "v03", "v04", "v16", "v20", "v23", "v26",
];

/** Roles the Mime (a03) may copy (keys_info_chart.xlsx -> Copy Powers -> Mime).
 *  Mime also requires 5+ distinct cards from this list at random setup. */
export const MIME_COPY_ROLES: RoleId[] = [
  "a01", "a02", "a04", "a05", "a06", "a07",
  "e01", "e02", "e03", "e04",
  "f01", "l06", "m01", "m02",
  "v01", "v02", "v03", "v04", "v05", "v08", "v09", "v10", "v11", "v12", "v15", "v17", "v18", "v19",
  "v20", "v21", "v24", "v26", "v27", "v28", "v29", "v30", "v32",
  "x01",
];

/** Limited-use cards that can be revealed to the Lamplighter (v21). Explicitly excludes t01 Lawyer. */
export const LAMPLIGHTER_VISIBLE_ROLES: RoleId[] = [
  "a04", "e03", "m01", "m03", "m07", "s01", "t03", "t05", "t08", "t09", "t10",
  "v04", "v10", "v13", "v14", "v18", "v23", "v26", "v30", "x01",
];

/** Alias kept for existing Lamplighter reveal callers. */
export const LIMITED_USE_ROLES: RoleId[] = [...LAMPLIGHTER_VISIBLE_ROLES];

/** Roles that point/target at night and can be perceived by Spider Tamer (v23)
 *  (keys_info_chart.xlsx -> Information Powers -> Roles that point). */
export const SPIDER_PERCEIVABLE_ROLES: ReadonlySet<RoleId> = new Set([
  "a01", "a02", "a03", "a04", "a05", "a06", "a07", "as01b",
  "e01", "e02", "e03", "e04",
  "f01",
  "l02", "l06",
  "m05", "m07", "m09",
  "s01", "s02",
  "t02", "t04", "t08",
  "v04", "v08", "v09", "v11", "v12", "v15", "v16", "v17", "v19", "v24", "v25", "v26", "v27", "v29", "v32",
  "x01",
]);

/** Roles immune to being caught by Spider Tamer webs (existing fallback list prior to Phase B). */
export const WEB_IMMUNE_ROLES: RoleId[] = ["v10", "v18", "v22"];

/* ============================================================================
 * HELPERS & RANDOM ASSIGNMENT ENGINE
 * ============================================================================ */

const isBeginnerPlayerRole = (role: RoleId): boolean => BEGINNER_PLAYER_ROLES.includes(role);

export function isEightToElevenPlayerCount(playerCount: number): boolean {
  return playerCount >= 8 && playerCount < 12;
}

/** Evil Witch (e02) is excluded from the random assignment Evil Being count. */
export function isRandomEvilRole(role: RoleId): boolean {
  if (role === "e02") return false;
  return ROLES[role].alignment === "evil" || ROLES[role].category === "m" || role === "e01" || role === "a06";
}

export function isRandomAllyOrFlexible(role: RoleId): boolean {
  return EVIL_ALLY_ROLES.includes(role) || RANDOM_FLEXIBLE_ROLES.includes(role);
}

/** Count distinct Ally/Flexible entries so the Sisters pair (l03) counts as one character. */
export function countRandomAlliesAndFlexibles(roles: readonly RoleId[]): number {
  return new Set(roles.filter(isRandomAllyOrFlexible)).size;
}

export function getMaxAlliesAndFlexibles(werewolfCount: number, playerCount: number): number {
  if (playerCount < 12) return 0;
  return Math.max(1, Math.floor(werewolfCount / 3));
}

export function countRandomPackMembers(roles: readonly RoleId[]): {
  evilWolves: number;
  hasWhiteWolf: boolean;
  hasPuppeteer: boolean;
  totalPack: number;
} {
  const evilWolves = roles.filter((role) => EVIL_WEREWOLF_ROLES.includes(role)).length;
  const hasWhiteWolf = roles.includes("s02");
  const hasPuppeteer = roles.includes("v06");
  return {
    evilWolves,
    hasWhiteWolf,
    hasPuppeteer,
    totalPack: evilWolves + Number(hasWhiteWolf) + Number(hasPuppeteer),
  };
}

export function isWithinRandomTeamLimit(roles: readonly RoleId[], playerCount: number, plusOne?: boolean): boolean {
  if (playerCount < 12) {
    if (roles.some((role) => ROLES[role].category !== "t" && !EIGHT_TO_ELEVEN_ROLE_SET.has(role))) return false;
    if (roles.includes("a04") && roles.includes("a05")) return false;
    return true;
  }
  const base = Math.floor(playerCount / 4);
  const { evilWolves, hasWhiteWolf, hasPuppeteer, totalPack } = countRandomPackMembers(roles);
  if (evilWolves > base && (hasWhiteWolf || hasPuppeteer)) return false;
  if (totalPack > base + 1) return false;
  if (plusOne === false && (hasPuppeteer || evilWolves > base)) return false;
  const capWolves = plusOne === true ? base + 1 : Math.max(base, Math.min(base + 1, totalPack));
  return countRandomAlliesAndFlexibles(roles) <= getMaxAlliesAndFlexibles(capWolves, playerCount);
}

const DETECTABLE_WEREWOLF_ROLES: RoleId[] = WEREWOLF_ROLES.filter(
  (roleId) => !HIDDEN_WEREWOLF_ROLES.includes(roleId),
);

export function isWerewolfRole(roleId: RoleId): boolean {
  return WEREWOLF_ROLES.includes(roleId);
}

export function isDetectableWerewolfRole(roleId: RoleId): boolean {
  return DETECTABLE_WEREWOLF_ROLES.includes(roleId);
}

/** Copy eligibility is about the acquired role, not the copier's category. */
export function isCopyableRole(role: unknown): role is RoleId {
  return isRoleId(role) && ROLES[role].category !== "t";
}

export type RandomAssignmentOptions = {
  plusOne?: boolean;
  maxAlliesFlex?: number;
};

/** Eligibility depends on the lot already selected, so dependent roles are
 * reconsidered after each draw rather than silently skipped forever. */
export function canRandomlyAssignRole(
  id: RoleId,
  roles: readonly RoleId[],
  playerCount: number,
  options: RandomAssignmentOptions = {},
): boolean {
  const projected = [...roles, ...Array.from({ length: ROLES[id].groupSize ?? 1 }, () => id)];
  if (!hasSpyInformationPool(projected) || !isWithinRandomTeamLimit(projected, playerCount, options.plusOne)) return false;
  const prerequisite = ROLES[id].requires;
  // Linked cards must have their parent: Red Hood/Hunter and Secret Lover/Cupid.
  if (prerequisite && !roles.includes(prerequisite)) return false;
  if (playerCount < 12) {
    if (!EIGHT_TO_ELEVEN_ROLE_SET.has(id)) return false;
    // Under 12 players, Actor and Grave Robber are mutually exclusive.
    if ((id === "a04" && roles.includes("a05")) || (id === "a05" && roles.includes("a04"))) return false;
  } else if (options.maxAlliesFlex !== undefined && isRandomAllyOrFlexible(id) && countRandomAlliesAndFlexibles(projected) > options.maxAlliesFlex) {
    return false;
  }
  // Little Girl needs three distinct extra characters that can explain a death.
  if (id === "v01") return roles.filter((role) => EXTRA_DEATH_ROLES.includes(role)).length >= 3;
  // Puppeteer only enters +1 werewolf games from twelve players onward.
  if (id === "v06") return playerCount >= 12 && options.plusOne !== false;
  // Lamplighter needs at least three characters from its start-of-game assignment list.
  if (id === "v21") return roles.filter((role) => LAMPLIGHTER_ASSIGNMENT_ROLES.includes(role)).length >= 3;
  // Mime needs at least five distinct cards from its copy list.
  if (id === "a03") return new Set(roles.filter((role) => MIME_COPY_ROLES.includes(role))).size >= 5;
  // White Wolf can appear from twelve players onward.
  if (id === "s02") return playerCount >= 12;
  // Spy needs at least two characters whose recurring script does not expose them.
  if (id === "f02") return roles.filter((role) => NO_UNCONDITIONAL_SCRIPT_ROLES.includes(role)).length >= 2;
  // Retain a separate INFO character regardless of the Drunkard's replacement.
  // The replacement pool is unchanged and need not itself be an INFO role.
  if (id === "a01") return roles.some((role) => INFO_ROLES.includes(role));
  return true;
}

export function getExpectedWerewolfCount(playerCount: number): number {
  // Base pack: 1 werewolf per 4 players; under 12 players, always exactly 2 wolves.
  // From 12+ players, random drafts may roll a 50/50% +1 pack member (including s02/v06).
  if (playerCount < 12) return 2;
  return Math.floor(playerCount / 4);
}

function getWerewolfRoles(
  playerCount: number,
  seasonal: ReadonlySet<RoleId>,
  eligibleEvilSpecials: RoleId[],
  plusOne: boolean,
  plusOneSlots: readonly RoleId[],
  unrestricted: number,
): RoleId[] {
  const base = getExpectedWerewolfCount(playerCount);
  if (playerCount < 12) {
    return Array.from({ length: base }, () => "e01" as RoleId);
  }

  const targetCount = base + (plusOne ? 1 : 0);
  const candidates = plusOne ? [...eligibleEvilSpecials, ...plusOneSlots] : eligibleEvilSpecials;
  // Keep at least one ordinary wolf; special wolves are unique and eligible only.
  const normalCount = Math.max(1, targetCount - candidates.length);
  const specialCount = targetCount - normalCount;
  const specialRoles: RoleId[] = [];
  for (const id of weightedShuffle(candidates, (role) => seasonal.has(role) ? 1.25 : 1)) {
    if (specialRoles.length === specialCount) break;
    if (!isBeginnerPlayerRole(id)) {
      if (unrestricted <= 0) continue;
      unrestricted--;
    }
    specialRoles.push(id);
  }
  const normalRoles = Array.from({ length: targetCount - specialRoles.length }, () => "e01" as RoleId);
  return [...specialRoles, ...normalRoles];
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function weightedShuffle<T>(items: T[], weight: (item: T) => number): T[] {
  // Exponential draws implement weighted sampling without replacement. Positive
  // weights increase odds without reserving a slot or guaranteeing inclusion.
  return items.map((item) => ({ item, priority: -Math.log(1 - Math.random()) / weight(item) }))
    .sort((a, b) => a.priority - b.priority).map(({ item }) => item);
}

/** Build only the part of a deal needed for explicit choices. A state represents
 * equivalent remaining seats, prerequisites and balance, not a random retry. */
function preferredDraft(
  count: number,
  marked: number,
  pool: RoleId[],
  wolves: RoleId[],
  requested: Set<RoleId>,
  plusOne: boolean,
  maxAlliesFlex: number,
): RoleId[] {
  const base = getExpectedWerewolfCount(count);
  const slots = plusOne ? base + 1 : base;
  const options: RandomAssignmentOptions = { plusOne, maxAlliesFlex };
  const essentials = [...ESSENTIAL_ROLES];
  const parents = new Set(pool.flatMap((id) => ROLES[id].requires ?? []));
  // Count-dependent roles must follow their possible supports. Spy comes last
  // because both Drunkard and Little Girl can qualify it.
  const late: RoleId[] = ["a01", "v01", "v21", "a03", "f02"];
  const priority = (id: RoleId) => late.includes(id) ? 5 + late.indexOf(id)
    : parents.has(id) ? 0 : ROLES[id].requires ? 2 : requested.has(id) ? 1 : 3;
  const candidates = shuffle(pool).filter((id) => requested.has(id)
    || pool.some((child) => requested.has(child) && ROLES[child].requires === id)
    || INFO_ROLES.includes(id)
    || requested.has("v01") && EXTRA_DEATH_ROLES.includes(id)
    || requested.has("v21") && LAMPLIGHTER_ASSIGNMENT_ROLES.includes(id)
    || requested.has("a03") && MIME_COPY_ROLES.includes(id)
    || requested.has("f02") && NO_UNCONDITIONAL_SCRIPT_ROLES.includes(id))
    .sort((a, b) => priority(a) - priority(b));
  const remaining = candidates.map((_, i) => candidates.slice(i).filter((id) => requested.has(id)).length);
  const seen = new Map<string, number>();
  let best: RoleId[] = [], bestScore = -1;
  const visit = (roles: RoleId[], i: number, score: number, free: number) => {
    const space = count - roles.length;
    if (score + Math.min(space, remaining[i] ?? 0) <= bestScore) return;
    const info = roles.some((id) => INFO_ROLES.includes(id));
    if (info && score > bestScore) { best = roles; bestScore = score; }
    if (!space || i === candidates.length) return;
    const support = (list: readonly RoleId[], limit: number) => Math.min(limit, roles.filter((id) => list.includes(id)).length);
    const mimeSupport = requested.has("a03") ? Math.min(5, new Set(roles.filter((id) => MIME_COPY_ROLES.includes(id))).size) : 0;
    const key = [i, space, marked ? free : 0, info,
      count >= 12 ? countRandomAlliesAndFlexibles(roles) : 0,
      roles.includes("s02"), roles.includes("v06"),
      roles.includes("a04"), roles.includes("a05"),
      ...[...parents].map((id) => roles.includes(id)),
      requested.has("v01") && support(EXTRA_DEATH_ROLES, 3),
      requested.has("v21") && support(LAMPLIGHTER_ASSIGNMENT_ROLES, 3),
      mimeSupport,
      requested.has("f02") && support(NO_UNCONDITIONAL_SCRIPT_ROLES, 2)].join(",");
    if ((seen.get(key) ?? -1) >= score) return;
    seen.set(key, score);
    const id = candidates[i], size = ROLES[id].groupSize ?? 1;
    const nextFree = free - (isBeginnerPlayerRole(id) ? 0 : size);
    const wanted = requested.has(id);
    if (!wanted) visit(roles, i + 1, score, free);
    if (!roles.includes(id) && space >= size && nextFree >= 0 && canRandomlyAssignRole(id, roles, count, options)) {
      visit([...roles, ...Array<RoleId>(size).fill(id)], i + 1, score + Number(wanted), nextFree);
    }
    if (wanted) visit(roles, i + 1, score, free);
  };
  // A different special wolf may supply a prerequisite or free a team slot.
  const packs: RoleId[][] = [[]];
  for (const wolf of shuffle(wolves)) {
    for (const pack of [...packs]) if (pack.length < slots - 1) packs.push([...pack, wolf]);
  }
  const score = (pack: RoleId[]) => pack.filter((id) => requested.has(id)).length;
  packs.sort((a, b) => score(b) - score(a) || b.length - a.length);
  for (const pack of packs) {
    if (score(pack) + (remaining[0] ?? 0) <= bestScore) break;
    const roles = [...essentials, ...pack, ...Array<RoleId>(slots - pack.length).fill("e01")];
    const free = count - marked - roles.filter((id) => !isBeginnerPlayerRole(id)).length;
    if (free >= 0 && isWithinRandomTeamLimit(roles, count, plusOne)) visit(roles, 0, score(pack), free);
  }
  return best;
}

export function assignRoles(playerCount: number, advancedEnabled: boolean = false, preferredRoleIds: readonly RoleId[] = [], beginnerMode = false, date: Date = new Date(), seasonal: readonly RoleId[] = []): RoleId[] {
  return generateRoster(playerCount, advancedEnabled, preferredRoleIds, beginnerMode, date, 0, seasonal)!;
}

export function generateRoster(playerCount: number, advancedEnabled: boolean, preferredRoleIds: readonly RoleId[], beginnerMode: boolean, date: Date, marked: number, seasonal: readonly RoleId[] = []): RoleId[] | null {
  if (!Number.isInteger(playerCount) || playerCount < 8) throw new RangeError("Random assignment requires at least 8 players.");
  if (!Number.isInteger(marked) || marked < 0 || marked > playerCount) return null;
  const seasonalRoles = new Set(seasonal);
  const seasonEligible = (id: RoleId) => !ROLES[id].seasonal || isChristmasSeason(date);
  const seasonalWeight = (id: RoleId) => ROLES[id].seasonal ? 3 : 1;
  const modeAllowed = (id: RoleId) => (!beginnerMode || BEGINNER_ROLE_SET.has(id))
    && (playerCount >= 12 || EIGHT_TO_ELEVEN_ROLE_SET.has(id));
  const smallGame = playerCount < 12;
  const baseWolves = getExpectedWerewolfCount(playerCount);
  const eligibleEvilSpecials = smallGame ? [] : EVIL_SPECIAL_WEREWOLVES.filter(modeAllowed);
  const canUsePuppeteer = !smallGame && modeAllowed("v06");
  const canUseWhiteWolf = !smallGame && modeAllowed("s02");
  const plusOne = smallGame ? false
    : (canUsePuppeteer && preferredRoleIds.includes("v06")) ? true
    : Math.random() < 0.5;
  const packTarget = baseWolves + (plusOne ? 1 : 0);
  const maxAlliesFlex = getMaxAlliesAndFlexibles(packTarget, playerCount);
  const minAlliesFlex = smallGame ? 0 : 1;
  const basePool: RoleId[] = [
    ...ALL_ROLE_IDS.filter((id) => ROLES[id].category === "x" && seasonEligible(id)),
    ...VILLAGER_UNIQUE,
    ...OTHER_UNIQUE,
    ...(advancedEnabled ? ADVANCED_ROLES : []),
  ].filter((id) => modeAllowed(id) && id !== "v06" && !(plusOne && id === "s02"));
  const fallbackPool: RoleId[] = ([...LAME_SINGLES, "l03", "l04"] as RoleId[]).filter(modeAllowed);
  const plusOneSlots: RoleId[] = plusOne
    ? [...(canUseWhiteWolf ? ["s02" as RoleId] : []), ...(canUsePuppeteer ? ["v06" as RoleId] : [])]
    : [];
  const packSpecials = smallGame ? [] : [...eligibleEvilSpecials, ...plusOneSlots];
  const requested = new Set(preferredRoleIds.filter((id) => basePool.includes(id) || packSpecials.includes(id) || fallbackPool.includes(id) || id === "l01"));
  const optional = [...basePool, ...fallbackPool.filter((id) => requested.has(id))];
  if (requested.has("l01")) optional.push("l01");
  const roles = requested.size
    ? preferredDraft(playerCount, marked, optional, packSpecials, requested, plusOne, maxAlliesFlex)
    : [...ESSENTIAL_ROLES];
  if (!roles.length) return null;

  // Count every copy in a family. Never spend a marked seat on an ineligible card.
  const freeSeats = () => playerCount - marked - roles.filter((role) => !isBeginnerPlayerRole(role)).length;
  const fits = (id: RoleId) => !marked || isBeginnerPlayerRole(id) || freeSeats() >= (ROLES[id].groupSize ?? 1);
  if (!requested.size) roles.push(...getWerewolfRoles(playerCount, seasonalRoles, eligibleEvilSpecials, plusOne, plusOneSlots, freeSeats()));
  if (marked && freeSeats() < 0) return null;

  const assigned = new Set<RoleId>(roles);

  // Target Allies + Flexibles count within [1, floor(packCount / 3)] at 12+ players.
  const currentPack = countRandomPackMembers(roles).totalPack;
  const effectiveMaxAlliesFlex = smallGame ? 0 : getMaxAlliesAndFlexibles(Math.max(baseWolves, currentPack), playerCount);
  const currentAlliesFlex = countRandomAlliesAndFlexibles(roles);
  const targetAlliesFlex = smallGame ? 0
    : Math.max(currentAlliesFlex, minAlliesFlex + Math.floor(Math.random() * Math.max(1, effectiveMaxAlliesFlex - minAlliesFlex + 1)));
  const options: RandomAssignmentOptions = smallGame ? { plusOne } : { plusOne, maxAlliesFlex: targetAlliesFlex };

  // Balance: ensure at least one INFO character is in the pool.
  const infoWeight = (id: RoleId) => seasonalWeight(id)
    * (seasonalRoles.has(id) ? 1.25 : 1)
    * (smallGame && id === "v02" ? 2.5 : 1);
  if (roles.length < playerCount && !roles.some((id) => INFO_ROLES.includes(id))) {
    const shuffledInfo = weightedShuffle(INFO_ROLES.filter((id) => fits(id)
      && (advancedEnabled || !ADVANCED_ROLES.includes(id))
      && modeAllowed(id) && seasonEligible(id)
      && (id !== "v06" || plusOne)
      && canRandomlyAssignRole(id, roles, playerCount, options)), infoWeight);
    if (marked && !shuffledInfo.some((id) => !assigned.has(id))) return null;
    for (const id of shuffledInfo) {
      if (!assigned.has(id)) {
        roles.push(id);
        assigned.add(id);
        break;
      }
    }
  }

  // Mix villagers, flexible/solo/evil support, and enabled advanced characters
  // in one draw. Unrequested Lame Characters are fallback options.
  const weight = (id: RoleId) => {
    const prerequisite = ROLES[id].requires;
    return seasonalWeight(id) * (ADVANCED_ROLES.includes(id) ? 2 : 1)
      * (seasonalRoles.has(id) ? 1.25 : 1)
      * (smallGame && id === "v02" ? 2.5 : 1)
      * (prerequisite && assigned.has(prerequisite) ? 1.15 : 1);
  };
  const eligibleFrom = (candidates: RoleId[]) => candidates.filter((id) => fits(id) && !assigned.has(id)
    && roles.length + (ROLES[id].groupSize ?? 1) <= playerCount
    && canRandomlyAssignRole(id, roles, playerCount, options));

  // Ensure the rolled Allies + Flexibles count (min 1 at 12+) is met from non-Lame
  // candidates first, only falling back to Lame flexibles if none remain.
  if (!smallGame) {
    const nonLameAlliesFlex = basePool.filter(isRandomAllyOrFlexible);
    const lameFlexibles = fallbackPool.filter(isRandomAllyOrFlexible);
    while (roles.length < playerCount && countRandomAlliesAndFlexibles(roles) < targetAlliesFlex) {
      const mainAllies = eligibleFrom(nonLameAlliesFlex);
      const allyOptions = mainAllies.length > 0 ? mainAllies : eligibleFrom(lameFlexibles);
      if (allyOptions.length === 0) break;
      const id = weightedShuffle(allyOptions, weight)[0];
      roles.push(...Array.from({ length: ROLES[id].groupSize ?? 1 }, () => id));
      assigned.add(id);
    }
  }

  while (roles.length < playerCount) {
    const mainOptions = eligibleFrom(basePool);
    const eligible = mainOptions.length > 0 ? mainOptions : eligibleFrom(fallbackPool);
    if (eligible.length === 0) {
      // Repeat Ordinary Townsfolk only after every eligible unique option is used.
      if (!fits("l01")) return null;
      roles.push("l01");
      continue;
    }
    const id = weightedShuffle(eligible, weight)[0];
    // Families occupy exactly two/three seats; never generate a partial family.
    roles.push(...Array.from({ length: ROLES[id].groupSize ?? 1 }, () => id));
    assigned.add(id);
    // Recheck the main pool after every filler too: it may unlock a dependent role.
  }

  return shuffle(roles);
}
