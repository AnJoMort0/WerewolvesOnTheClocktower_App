import type { RoleId } from "@/lib/roles";

/** Ordinary consumable counters. Ownership and effects stay in their mechanic modules. */
export const CHARGE_POWERS = {
  x01: { field: "santaCoalCharges", max: 2 },
  v30: { field: "shepherdCharges", max: 3 },
  e03: { field: "shamanCharges", max: 2 },
  v10: { field: "paranoidCharges", max: 2 },
  v18: { field: "angelCharges", max: 2 },
  m01: { field: "bigBadWolfCharges", max: 2 },
  s01: { field: "cupidCharges", max: 2 },
  v13: { field: "judgeCharges", max: 2 },
  v14: { field: "accuserCharges", max: 2 },
} as const satisfies Partial<Record<RoleId, { field: string; max: number }>>;

const FLAG_POWERS = {
  v04: "foxDisabled", v26: "monkeyDisabled", m02: "werewolfSeerUsed",
  m03: "vampireWolfUsed", v23: "spiderDayChangeUsed", m07: "motherCurseChangeUsed",
} as const satisfies Partial<Record<RoleId, string>>;

type ChargePower = typeof CHARGE_POWERS[keyof typeof CHARGE_POWERS];
export type ChargeField = ChargePower["field"];
type FlagField = typeof FLAG_POWERS[keyof typeof FLAG_POWERS];
export type PowerUseField = ChargeField | FlagField;

/** Shared shape; originals and each acquired power retain independent instances. */
export type PowerState = Record<ChargeField, number> & Record<FlagField, boolean> & {
  saviourLastTarget: string | null;
  villageElderLastTarget: string | null;
};

export const CHARGE_CAPACITIES = Object.fromEntries(Object.values(CHARGE_POWERS).map(({ field, max }) => [field, max])) as Record<ChargeField, number>;
export const POWER_FLAG_FIELDS = Object.values(FLAG_POWERS);
export const POWER_USE_FIELDS = [...Object.keys(CHARGE_CAPACITIES) as ChargeField[], ...POWER_FLAG_FIELDS];

export const EMPTY_POWER_STATE: PowerState = {
  ...Object.fromEntries(Object.keys(CHARGE_CAPACITIES).map(field => [field, 0])) as Record<ChargeField, number>,
  ...Object.fromEntries(POWER_FLAG_FIELDS.map(field => [field, false])) as Record<FlagField, boolean>,
  saviourLastTarget: null,
  villageElderLastTarget: null,
};

export function getChargePower(role: RoleId): ChargePower | undefined {
  return (CHARGE_POWERS as Partial<Record<RoleId, ChargePower>>)[role];
}

export function powerUseFields(role: RoleId): readonly PowerUseField[] {
  const charge = getChargePower(role);
  const flag = (FLAG_POWERS as Partial<Record<RoleId, FlagField>>)[role];
  return charge ? [charge.field] : flag ? [flag] : [];
}

export function isPowerState<T>(value: T): value is T & PowerState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const state = value as Record<string, unknown>;
  return Object.entries(CHARGE_CAPACITIES).every(([field, max]) => {
    const entry = state[field];
    return typeof entry === "number" && Number.isSafeInteger(entry) && entry >= 0 && entry <= max;
  }) && POWER_FLAG_FIELDS.every(field => typeof state[field] === "boolean")
    && [state.saviourLastTarget, state.villageElderLastTarget].every(entry => entry === null || typeof entry === "string");
}
