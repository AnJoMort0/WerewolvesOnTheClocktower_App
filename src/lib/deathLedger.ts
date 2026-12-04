import { isCollectorCopies } from "@/lib/collector";
import type { AttackLedger, AttackSource } from "@/lib/attackResolution";
import type { Json } from "@/integrations/supabase/types";
import { isRoleId } from "@/lib/roles";
import { normalizeStatusEffect } from "@/lib/effects";
import { EMPTY_ACTOR_POWER_STATE } from "@/lib/actor";

/** One life ending, supported by any of its independent successful attacks. */
export type DeathInstance = {
  id: string; playerId: string; cycleId: string; nightNumber: number;
  attackIds: string[]; role: string; ability: string; effects: string[];
  finalized: boolean; returned: boolean; revoked: boolean; exile: boolean;
  knightResolved: boolean; loverResolved: boolean;
};
export type TetanusTrigger = {
  id: string; deathId: string; targetId: string; source: AttackSource; attackId: string | null; dueNightNumber: number;
};
// Only the death-dependent state below is journalled. This is not a room rollback.
export const DEATH_FIELDS = ["roleAssignments", "actorCopiedRole", "actorCopyNoticeNight", "actorPowerState",
  "collectorCopies",
  "dogWolfStates", "usedTravellerPowerIds", "colossusUsedPlayerIds", "prophecyDeadAtNight", "playerEffects",
  "judgeCharges", "accuserCharges", "actorIdolUses", "powerAllocationIds", "travellerUses", "bureaucratUsesByPlayer",
  "mimeCopiedRole", "mimeMechanicalRole", "mimeCornerRole", "mimePowerState",
  "shamanCharges", "paranoidCharges", "angelCharges", "bigBadWolfCharges", "cupidCharges", "werewolfSeerUsed",
  "vampireWolfUsed", "foxDisabled", "monkeyDisabled", "spiderDayChangeUsed", "motherCurseChangeUsed"] as const;
export type DeathField = typeof DEATH_FIELDS[number];
export type DeathMutation = { field: DeathField; key: string | null; before: Json; after: Json };
export type DeathConsequence = {
  id: string; deathIds: string[]; kind: "inheritance" | "grave-exchange" | "death-effect" | "knight-trigger";
  effectId?: string;
  mutations: DeathMutation[]; logIds: string[]; reverted: boolean;
};
export type DeathLedger = { records: DeathInstance[]; tetanus: TetanusTrigger[]; consequences: DeathConsequence[]; corrections: string[] };
export const createDeathLedger = (): DeathLedger => ({ records: [], tetanus: [], consequences: [], corrections: [] });

const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 200;
const ids = (v: unknown): v is string[] => Array.isArray(v) && v.every(id) && new Set(v).size === v.length;
const json = (v: unknown): boolean => v === null || typeof v === "string" || typeof v === "boolean"
  || typeof v === "number" && Number.isFinite(v) || Array.isArray(v) && v.every(json)
  || object(v) && Object.entries(v).every(([k, x]) => !["__proto__", "constructor", "prototype"].includes(k) && json(x));

const count = (v: unknown) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const optionalId = (v: unknown) => v === null || id(v);
const optionalRole = (v: unknown) => v === null || isRoleId(v);
const powerState = (v: unknown): boolean => object(v) && Object.entries(EMPTY_ACTOR_POWER_STATE).every(([key, sample]) =>
  typeof sample === "number" ? count(v[key]) : typeof sample === "boolean" ? typeof v[key] === "boolean" : optionalId(v[key]));
const dogState = (v: unknown): boolean => v === null || object(v) && optionalId(v.ownerPlayerId) && (v.ownerSelectedNight === null || count(v.ownerSelectedNight))
  && powerState(v.powerState) && [v.independentRole, v.objectiveRoleOverride, v.actorCopiedRole].every(optionalRole)
  && optionalId(v.actorIdolPlayerId) && count(v.actorIdolUses) && typeof v.actorModeActive === "boolean"
  && optionalId(v.adoptiveDadPlayerId) && ids(v.enemyPlayerIds);

export function isDeathMutation(m: unknown): m is DeathMutation {
  if (!object(m) || !DEATH_FIELDS.some(f => f === m.field) || !json(m.before) || !json(m.after)) return false;
  const keyed = ["roleAssignments", "collectorCopies", "dogWolfStates", "prophecyDeadAtNight", "playerEffects", "usedTravellerPowerIds", "colossusUsedPlayerIds", "powerAllocationIds", "travellerUses", "bureaucratUsesByPlayer"].includes(String(m.field));
  if (keyed ? !id(m.key) || ["__proto__", "constructor", "prototype"].includes(m.key) : m.key !== null) return false;
  const valid = (v: unknown) => {
    switch (m.field) {
      case "roleAssignments": case "actorCopiedRole": case "mimeCopiedRole": case "mimeMechanicalRole": case "mimeCornerRole": return optionalRole(v);
      case "actorCopyNoticeNight": case "prophecyDeadAtNight": return v === null || count(v);
      case "powerAllocationIds": return optionalId(v);
      case "travellerUses": case "bureaucratUsesByPlayer": return v === null || count(v);
      case "collectorCopies": return v === null || isCollectorCopies({ entry: v });
      case "actorPowerState": case "mimePowerState": return powerState(v);
      case "dogWolfStates": return dogState(v);
      case "playerEffects": return Array.isArray(v) && v.every(e => typeof e === "string" && normalizeStatusEffect(e) === e);
      case "usedTravellerPowerIds": case "colossusUsedPlayerIds": case "werewolfSeerUsed": case "vampireWolfUsed": case "foxDisabled": case "monkeyDisabled": case "spiderDayChangeUsed": case "motherCurseChangeUsed": return typeof v === "boolean";
      default: return count(v);
    }
  };
  return valid(m.before) && valid(m.after);
}

export function isDeathLedger(v: unknown, attacks: AttackLedger, cycleId: string): v is DeathLedger {
  if (!object(v) || !Array.isArray(v.records) || !Array.isArray(v.tetanus) || !Array.isArray(v.consequences) || !ids(v.corrections)) return false;
  const seen = new Set<string>(), deaths = new Set<string>();
  const causes = new Map<string, { cycleId: string; attackIds: string[] }>();
  const identity = (s: unknown) => { if (!id(s) || seen.has(s)) return false; seen.add(s); return true; };
  for (const d of v.records) {
    if (!object(d) || !identity(d.id) || !id(d.playerId) || !id(d.cycleId) || !id(d.role) || !id(d.ability)
      || !Number.isSafeInteger(d.nightNumber) || Number(d.nightNumber) < 1 || !ids(d.attackIds) || !ids(d.effects)
      || [d.finalized, d.returned, d.revoked, d.exile, d.knightResolved, d.loverResolved].some(b => typeof b !== "boolean")
      || (d.cycleId === cycleId && !d.exile && (!d.attackIds.length || !d.attackIds.every(a => attacks.events.some(e => e.id === a && e.kind === "attack" && e.targetId === d.playerId))))) return false;
    deaths.add(String(d.id));
    causes.set(String(d.id), { cycleId: d.cycleId, attackIds: d.attackIds });
  }
  for (const t of v.tetanus) {
    if (!object(t) || !identity(t.id) || !deaths.has(String(t.deathId)) || !id(t.targetId) || !object(t.source)
      || !count(t.dueNightNumber) || Number(t.dueNightNumber) < 1
      || !["player", "pack", "manual"].includes(String(t.source.kind)) || (t.source.playerId !== null && !id(t.source.playerId))
      || ![t.source.powerId, t.source.mechanicalRole, t.source.label].every(id)
      || (t.attackId !== null && !id(t.attackId))) return false;
  }
  for (const c of v.consequences) {
    if (!object(c) || !identity(c.id) || c.effectId !== undefined && !id(c.effectId) || !ids(c.deathIds) || !c.deathIds.length || !c.deathIds.every(d => deaths.has(d))
      || !["inheritance", "grave-exchange", "death-effect", "knight-trigger"].includes(String(c.kind)) || typeof c.reverted !== "boolean"
      || !ids(c.logIds) || !Array.isArray(c.mutations) || !c.mutations.every(isDeathMutation)) return false;
  }
  return attacks.events.every((e, index) => e.kind !== "attack" || [...(e.deathIds ?? []), ...(e.requiredDeathIds ?? [])].every(id => {
    const death = causes.get(id);
    return death && (death.cycleId !== cycleId || death.attackIds.some(a => attacks.events.slice(0, index).some(prior => prior.id === a)));
  }));
}
