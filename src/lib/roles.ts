import { beginnerEligible } from "./beginnerPlayers";
import { CHARGE_POWERS } from "@/lib/powerState";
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

/** The owner's Beginner Mode selection; the rulebook keeps its own display order. */
export const BEGINNER_ROLE_SET: ReadonlySet<RoleId> = new Set(["m09", "t11",
  "e01", "e02", "e03", "e04",
  "f01", "f02", "l01", "l02", "l04", "l05", "l06", "m01", "m02", "m04", "s01", "s02",
  "v01", "v02", "v03", "v06", "v07", "v08", "v10",
  "v11", "v13", "v14", "v17", "v18",
]);

export const EVIL_ROLES: RoleId[] = ["m09", "a06", "e01", "e02", "m01", "m02", "m03", "m04", "m05", "m07", "m08", "m10", "s02"];

/** Setup balance is separate from detectable Evil and from acquired objectives. */
export const RANDOM_FLEXIBLE_ROLES: readonly RoleId[] = ["a02", "a04", "a05", "f01", "f02", "l02", "l03"];
export function isRandomEvilRole(role: RoleId): boolean {
  return ROLES[role].alignment === "evil" || ROLES[role].category === "m" || role === "e01" || role === "e02" || role === "a06";
}
export function isWithinRandomTeamLimit(roles: readonly RoleId[], playerCount: number): boolean {
  const evil = roles.filter(isRandomEvilRole).length;
  const flexible = roles.filter(role => RANDOM_FLEXIBLE_ROLES.includes(role)).length;
  const limit = Math.ceil(playerCount / 3);
  return evil <= limit && evil + flexible <= limit + (flexible ? 1 : 0);
}

export const WEREWOLF_ROLES: RoleId[] = ["e01", "m01", "m02", "m03", "m06", "m07", "m08", "m10", "s02"];

const HIDDEN_WEREWOLF_ROLES: RoleId[] = ["m06"];

const DETECTABLE_WEREWOLF_ROLES: RoleId[] = WEREWOLF_ROLES.filter(
  (roleId) => !HIDDEN_WEREWOLF_ROLES.includes(roleId),
);

export function isWerewolfRole(roleId: RoleId): boolean {
  return WEREWOLF_ROLES.includes(roleId);
}

export function isDetectableWerewolfRole(roleId: RoleId): boolean {
  return DETECTABLE_WEREWOLF_ROLES.includes(roleId);
}

export const WEB_IMMUNE_ROLES: RoleId[] = ["v10", "v18", "v22"];

export const MIME_COPY_ROLES: RoleId[] = ["v32", "a01", "a02",
  "a05",  "a06",  "a07",  "e01",  "e02",  "e03",  "e04", "f01", "f02",  "l06",  "m01", "m02",  "m07",  "s01", "v01",  "v02",  "v03",  "v04",  "v05",  "v08",  "v09",  "v10",  "v11",  "v12",  "v15",  "v17", "v18",  "v20",  "v21",  "v24",  "v26",  "v27",  "v28",  "v29", "v30", "x01"
];

/** Information characters — randomizer tries to include at least one of these. */
export const INFO_ROLES: RoleId[] = ["v02", "v03", "v04", "v05", "v06", "v22", "v23", "v25", "v26", "v28", "v30", "x01"];

export const ESSENTIAL_ROLES: readonly RoleId[] = ["e02", "e03", "e04"];
const SPECIAL_WEREWOLVES: RoleId[] = ["m01", "m02", "m03", "m06", "m07", "m08", "m10", "s02"];
const VILLAGER_UNIQUE: RoleId[] = [
  "v01", "v02", "v03", "v04", "v05", "v06", "v07", "v08", "v08b", "v09", "v10", "v11", "v12", "v13", "v14", "v15", "v16", "v17", "v18", "v19", "v20", "v21", "v22", "v23", "v24", "v25", "v26", "v27", "v28", "v29", "v30", "v31", "v32", "v33"
];
const ADVANCED_ROLES: RoleId[] = ["a01", "a02", "a03", "a04", "a05", "a06", "a07", "as01b"];
const OTHER_UNIQUE: RoleId[] = ["m09", "f01", "f02", "m04", "m05", "s01"];
const LAME_SINGLES: RoleId[] = ["l02", "l05", "l06"];

/** Alternate deaths: tetanus, Hunter/Soldier/Colossus revenge, Paranoid assassination,
 * Lovers' suicide, White Wolf's solo kill, the Servant's sacrifice, and the
 * Pyromaniac's fire when it hits a Werewolf. */
export const EXTRA_DEATH_ROLES: RoleId[] = ["m09", "v32", "t11", "l06", "s01", "s02", "v07", "v08", "v09", "v10", "v15", "v27"];

/** Keep this shared with the Lamplighter reveal: these powers have finite uses. */
export const LIMITED_USE_ROLES: RoleId[] = ["t11", ...Object.keys(CHARGE_POWERS) as RoleId[], "a04", "m03", "m07", "v23"];

/** Copy eligibility is about the acquired role, not the copier's category. */
export function isCopyableRole(role: unknown): role is RoleId {
  return isRoleId(role) && ROLES[role].category !== "t";
}

/** Roles with no unconditional recurring night line. First-night introductions
 * do not expose them throughout the game; conditional wakeups remain hidden. */
export const NO_UNCONDITIONAL_SCRIPT_ROLES: RoleId[] = ["m09", "v32", "t11", "a01",
  "a02", "a05", "e03", "l01", "l02", "l03", "l04", "l05", "l06", "m04", "m05", "s01", "v01", "v07", "v08",
  "v08b", "v10", "v12", "v13", "v14", "v15", "v18", "v19", "v20", "v23", "v27", "v31", "v33",
];

/** Eligibility depends on the lot already selected, so dependent roles are
 * reconsidered after each draw rather than silently skipped forever. */
export function canRandomlyAssignRole(id: RoleId, roles: readonly RoleId[], playerCount: number): boolean {
  const projected = [...roles, ...Array.from({ length: ROLES[id].groupSize ?? 1 }, () => id)];
  if (!hasSpyInformationPool(projected) || !isWithinRandomTeamLimit(projected, playerCount)) return false;
  const prerequisite = ROLES[id].requires;
  // Linked cards must have their parent: Red Hood/Hunter and Secret Lover/Cupid.
  if (prerequisite && !roles.includes(prerequisite)) return false;
  // Small games keep only the core Werewolves and Evil Witch. Additional Evil
  // Beings enter the automatic draft from twelve players onward.
  if (playerCount < 12 && EVIL_ROLES.includes(id) && id !== "e01" && id !== "e02") return false;
  // Little Girl needs two distinct extra characters that can explain a death.
  if (id === "v01") return roles.filter((role) => EXTRA_DEATH_ROLES.includes(role)).length >= 2;
  // Puppeteer's false pack identity needs a village of at least twelve.
  if (id === "v06") return playerCount >= 12;
  // Lamplighter needs at least three finite-use powers to inspect.
  if (id === "v21") return roles.filter((role) => LIMITED_USE_ROLES.includes(role)).length >= 3;
  // White Wolf needs at least four wolves, including himself (16+ players).
  if (id === "s02") return getExpectedWerewolfCount(playerCount) >= 4;
  // Spy needs at least two characters whose recurring script does not expose them.
  if (id === "f02") return roles.filter((role) => NO_UNCONDITIONAL_SCRIPT_ROLES.includes(role)).length >= 2;
  // Retain a separate INFO character regardless of the Drunkard's replacement.
  // The replacement pool is unchanged and need not itself be an INFO role.
  if (id === "a01") return roles.some((role) => INFO_ROLES.includes(role));
  return true;
}

export function getExpectedWerewolfCount(playerCount: number): number {
  // 1 werewolf per 4 players; under 12 players, always exactly 2 wolves.
  if (playerCount < 12) return 2;
  return Math.floor(playerCount / 4);
}

function getWerewolfRoles(playerCount: number, seasonal: ReadonlySet<RoleId>, eligibleSpecials: RoleId[], unrestricted: number): RoleId[] {
  const wwCount = getExpectedWerewolfCount(playerCount);
  if (playerCount < 12) {
    return Array.from({ length: wwCount }, () => "e01" as RoleId);
  }

  // Keep at least one ordinary wolf; special wolves are unique and eligible only.
  const normalCount = Math.max(1, wwCount - eligibleSpecials.length);
  const specialCount = wwCount - normalCount;
  const specialRoles: RoleId[] = [];
  for (const id of weightedShuffle(eligibleSpecials, role => seasonal.has(role) ? 1.25 : 1)) {
    if (specialRoles.length === specialCount) break;
    if (!beginnerEligible(id)) {
      if (unrestricted <= 0) continue;
      unrestricted--;
    }
    specialRoles.push(id);
  }
  const normalRoles = Array.from({ length: wwCount - specialRoles.length }, () => "e01" as RoleId);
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
function preferredDraft(count: number, marked: number, pool: RoleId[], wolves: RoleId[], requested: Set<RoleId>): RoleId[] {
  const slots = getExpectedWerewolfCount(count);
  const essentials = [...ESSENTIAL_ROLES];
  const parents = new Set(pool.flatMap(id => ROLES[id].requires ?? []));
  // The three count-dependent roles must follow their possible supports. Spy
  // comes last because both Drunkard and Little Girl can qualify it.
  const late: RoleId[] = ["a01", "v01", "v21", "f02"];
  const priority = (id: RoleId) => late.includes(id) ? 5 + late.indexOf(id)
    : parents.has(id) ? 0 : ROLES[id].requires ? 2 : requested.has(id) ? 1 : 3;
  const candidates = shuffle(pool).filter(id => requested.has(id)
    || pool.some(child => requested.has(child) && ROLES[child].requires === id)
    || INFO_ROLES.includes(id)
    || requested.has("v01") && EXTRA_DEATH_ROLES.includes(id)
    || requested.has("v21") && LIMITED_USE_ROLES.includes(id)
    || requested.has("f02") && NO_UNCONDITIONAL_SCRIPT_ROLES.includes(id))
    .sort((a, b) => priority(a) - priority(b));
  const remaining = candidates.map((_, i) => candidates.slice(i).filter(id => requested.has(id)).length);
  const seen = new Map<string, number>();
  let best: RoleId[] = [], bestScore = -1;
  const visit = (roles: RoleId[], i: number, score: number, free: number) => {
    const space = count - roles.length;
    if (score + Math.min(space, remaining[i] ?? 0) <= bestScore) return;
    const info = roles.some(id => INFO_ROLES.includes(id));
    if (info && score > bestScore) { best = roles; bestScore = score; }
    if (!space || i === candidates.length) return;
    const support = (list: readonly RoleId[], limit: number) => Math.min(limit, roles.filter(id => list.includes(id)).length);
    const key = [i, space, marked ? free : 0, info, roles.filter(isRandomEvilRole).length,
      support(RANDOM_FLEXIBLE_ROLES, count), ...[...parents].map(id => roles.includes(id)),
      requested.has("v01") && support(EXTRA_DEATH_ROLES, 2),
      requested.has("v21") && support(LIMITED_USE_ROLES, 3),
      requested.has("f02") && support(NO_UNCONDITIONAL_SCRIPT_ROLES, 2)].join(",");
    if ((seen.get(key) ?? -1) >= score) return;
    seen.set(key, score);
    const id = candidates[i], size = ROLES[id].groupSize ?? 1;
    const nextFree = free - (beginnerEligible(id) ? 0 : size);
    const wanted = requested.has(id);
    if (!wanted) visit(roles, i + 1, score, free);
    if (space >= size && nextFree >= 0 && canRandomlyAssignRole(id, roles, count)) {
      visit([...roles, ...Array<RoleId>(size).fill(id)], i + 1, score + Number(wanted), nextFree);
    }
    if (wanted) visit(roles, i + 1, score, free);
  };
  // A different special wolf may supply a prerequisite or free a team slot.
  const packs: RoleId[][] = [[]];
  for (const wolf of shuffle(wolves)) {
    for (const pack of [...packs]) if (pack.length < slots - 1) packs.push([...pack, wolf]);
  }
  const score = (pack: RoleId[]) => pack.filter(id => requested.has(id)).length;
  packs.sort((a, b) => score(b) - score(a) || b.length - a.length);
  for (const pack of packs) {
    if (score(pack) + (remaining[0] ?? 0) <= bestScore) break;
    const roles = [...essentials, ...pack, ...Array<RoleId>(slots - pack.length).fill("e01")];
    const free = count - marked - roles.filter(id => !beginnerEligible(id)).length;
    if (free >= 0 && isWithinRandomTeamLimit(roles, count)) visit(roles, 0, score(pack), free);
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
  const allowedRoles = beginnerMode ? BEGINNER_ROLE_SET : null;
  const pool: RoleId[] = [...ALL_ROLE_IDS.filter(id => ROLES[id].category === "x" && seasonEligible(id)), ...VILLAGER_UNIQUE, ...OTHER_UNIQUE, ...(advancedEnabled ? ADVANCED_ROLES : [])].filter((id) => !allowedRoles || allowedRoles.has(id));
  const fallbackPool: RoleId[] = ([...LAME_SINGLES, "l03", "l04"] as RoleId[]).filter((id) => !allowedRoles || allowedRoles.has(id));
  const specials = playerCount < 12 ? [] : SPECIAL_WEREWOLVES.filter(id => (!allowedRoles || allowedRoles.has(id)) && canRandomlyAssignRole(id, [], playerCount));
  const requested = new Set(preferredRoleIds.filter(id => pool.includes(id) || specials.includes(id) || fallbackPool.includes(id) || id === "l01"));
  const optional = [...pool, ...fallbackPool.filter(id => requested.has(id))];
  if (requested.has("l01")) optional.push("l01");
  const roles = requested.size ? preferredDraft(playerCount, marked, optional, specials, requested) : [...ESSENTIAL_ROLES];
  if (!roles.length) return null;

  // Count every copy in a family. Never spend a marked seat on an ineligible card.
  const freeSeats = () => playerCount - marked - roles.filter(role => !beginnerEligible(role)).length;
  const fits = (id: RoleId) => !marked || beginnerEligible(id) || freeSeats() >= (ROLES[id].groupSize ?? 1);
  if (!requested.size) roles.push(...getWerewolfRoles(playerCount, seasonalRoles, specials, freeSeats()));
  if (marked && freeSeats() < 0) return null;

  const assigned = new Set<RoleId>(roles);

  // Balance: ensure at least one INFO character is in the villager pool.
  // Force-include one random INFO role first (if there's room).
  if (roles.length < playerCount && !roles.some(id => INFO_ROLES.includes(id))) {
    const shuffledInfo = weightedShuffle(INFO_ROLES.filter((id) => fits(id) && (advancedEnabled || !ADVANCED_ROLES.includes(id))
      && (!allowedRoles || allowedRoles.has(id)) && seasonEligible(id) && canRandomlyAssignRole(id, roles, playerCount)), (id) => seasonalWeight(id) * (seasonalRoles.has(id) ? 1.25 : 1));
    if (marked && !shuffledInfo.some(id => !assigned.has(id))) return null;
    for (const id of shuffledInfo) {
      if (!assigned.has(id)) {
        roles.push(id);
        assigned.add(id);
        break;
      }
    }
  }

  // Mix villagers, flexible/solo/evil support, and enabled advanced characters
  // in one draw. Previously villagers consumed every slot before advanced mode.
  // Unrequested Lame Characters are fallback options. Seasonal preference changes
  // odds within an eligible pool; it never moves a filler into the main draw.
  const weight = (id: RoleId) => {
    const prerequisite = ROLES[id].requires;
    // Once a parent is present, give its optional linked card a small nudge.
    // Eligibility still controls when it can enter the pool; no slot is reserved.
    return seasonalWeight(id) * (ADVANCED_ROLES.includes(id) ? 2 : 1)
      * (seasonalRoles.has(id) ? 1.25 : 1)
      * (prerequisite && assigned.has(prerequisite) ? 1.15 : 1);
  };
  const eligibleFrom = (candidates: RoleId[]) => candidates.filter((id) => fits(id) && !assigned.has(id)
    && roles.length + (ROLES[id].groupSize ?? 1) <= playerCount
    && canRandomlyAssignRole(id, roles, playerCount));
  while (roles.length < playerCount) {
    const mainOptions = eligibleFrom(pool);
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
