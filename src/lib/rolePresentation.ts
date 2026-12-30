import { ROLES, type RoleCategory, type RoleId } from "@/lib/roles";

// Game role pickers and the rulebook share this display order.
export const ROLE_DISPLAY_ORDER: readonly RoleId[] = [
  "e01", "e02", "e03", "e04",
  "v01", "v02", "v03", "v28", "v30", "v04", "v05", "v26", "v23", "v06", "v31", "v33", "v20", "v21", "v29", "v25", "v16", "v07", "v08", "v08b", "v09", "v27", "v32", "v10", "v11", "v12", "v13", "v14", "v15", "v22", "v17", "v18", "v19", "v24",
  "m01", "m02", "m03", "m06", "m07", "m08", "m10", "m04", "m05", "m09",
  "s01", "s02",
  "f01", "f02",
  "a01", "a07", "a03", "a04", "a05", "a06", "as01b", "a02",
  "l01", "l05", "l06", "l02", "l03", "l04",
  "t02", "t03", "t07", "t11", "t04", "t09", "t05", "t08", "t01", "t06", "t10",
  "x01",
];

const ROLE_GROUPS = {
  e: "essential",
  v: "villager",
  m: "evil",
  s: "solo",
  f: "flexible",
  a: "complex",
  l: "lame",
  t: "traveller",
  x: "seasonal",
} as const satisfies Record<RoleCategory, string>;

export type RoleGroup = typeof ROLE_GROUPS[RoleCategory];

export function getRoleGroup(roleId: RoleId): RoleGroup {
  return ROLE_GROUPS[ROLES[roleId].category];
}

export const ROLE_TEAM_LABELS = {
  villagers: { pt: `Aldeões`, fr: `Villageois`, en: `Villagers` },
  evilBeing: { pt: `Criaturas Malvadas`, fr: `Créatures Maléfiques`, en: `Evil Beings` },
  solo: { pt: `Solo`, fr: `Solo`, en: `Solo` },
  flexible: { pt: `Flexível`, fr: `Flexible`, en: `Flexible` },
  villagersFlex: { pt: `Aldeões / Flexível`, fr: `Villageois / Flexible`, en: `Villagers / Flexible` },
  traveller: { pt: `Viajante`, fr: `Voyageur`, en: `Traveller` },
} as const;

export type RoleTeam = keyof typeof ROLE_TEAM_LABELS;

// Printed teams describe the role card. Current player affiliation can change during play.
const CATEGORY_TEAMS: Record<RoleCategory, RoleTeam> = {
  e: "villagers",
  v: "villagers",
  m: "evilBeing",
  s: "solo",
  f: "flexible",
  a: "villagers",
  l: "villagers",
  t: "traveller",
  x: "flexible",
};

const TEAM_OVERRIDES: Partial<Record<RoleId, RoleTeam>> = {
  e01: "evilBeing",
  e02: "evilBeing",
  a02: "flexible",
  a04: "villagersFlex",
  a05: "villagersFlex",
  a06: "evilBeing",
  as01b: "solo",
  l02: "villagersFlex",
  l03: "villagersFlex",
};

export function getRoleTeam(roleId: RoleId): RoleTeam {
  const alignment = ROLES[roleId].alignment;
  if (alignment) return ({ villager: "villagers", evil: "evilBeing", solo: "solo", neutral: "flexible" } as const)[alignment];
  return TEAM_OVERRIDES[roleId] ?? CATEGORY_TEAMS[ROLES[roleId].category];
}
