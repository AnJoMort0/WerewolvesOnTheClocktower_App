import { createRandomId } from "@/lib/randomId";
import { chooseAttackProtection } from "@/lib/immunity";
import type { StatusEffect } from "@/lib/effects";
import { isRoleId, type RoleId } from "@/lib/roles";

export const ATTACK_SHIELDS = ["immunity_full", "immunity_cupid", "immunity_werewolf", "immunity_execution", "immunity_onetime"] as const;
export type AttackShield = typeof ATTACK_SHIELDS[number];
export type AttackKind = "group-hunt" | "individual" | "fire" | "tetanus" | "suicide" | "execution" | "manual" | "override" | "permanent";
export type AttackSource = {
  kind: "pack" | "player" | "manual";
  playerId: string | null;
  powerId: string;
  mechanicalRole: string;
  actingRole?: RoleId;
  label: string;
};
export type AttackObservation = { playerId: string; effect: StatusEffect | "targeted"; requiresSuccess?: boolean };
export type AttackCost = { path: string[]; before: number | boolean; after: number | boolean; allocationId?: string | null };
type EventBase = { id: string; reverted: boolean; companionIds?: string[] };
export type Attack = EventBase & {
  kind: "attack";
  attackKind: AttackKind;
  source: AttackSource;
  targetId: string;
  selectedTargetId: string;
  /** Frozen at resolution: replay never re-rolls or reads a source's new role. */
  blocked: boolean;
  intrinsicProtection: boolean;
  bypassProtection: boolean;
  dependencyIds?: string[];
  /** Finalized death/copy support, retained independently of the source's return. */
  deathIds?: string[];
  requiredDeathIds?: string[];
  relationshipActionIds?: string[];
  /** Automatic causal withdrawal, distinct from an explicit GM correction. */
  unsupported?: boolean;
  observations: AttackObservation[];
  costs: AttackCost[];
  logIds: string[];
};
export type AttackSave = EventBase & {
  kind: "save"; source: AttackSource; targetId: string; attackIds: string[];
  costs: AttackCost[]; logIds: string[];
  observations?: AttackObservation[];
};
export type ProtectionChange = EventBase & { kind: "protection"; targetId: string; shields: AttackShield[]; changed: AttackShield[]; effectApplications?: string[] };
type AttackEvent = Attack | AttackSave | ProtectionChange;
export type AttackLedger = { events: AttackEvent[]; observationBaseline: AttackObservation[]; finalizedIds: string[] };
type AttackOutcome = "prevented" | "successful" | "saved" | "reverted";
export const createAttackLedger = (): AttackLedger => ({ events: [], observationBaseline: [], finalizedIds: [] });

/** Replay only the current cycle's attack/protection sequence, never room snapshots. */
export function replayAttacks(ledger: AttackLedger) {
  const unsupported = new Set<string>();
  let result = replayAttackPass(ledger, unsupported);
  // Dependencies only point backwards. Cancelled Lover suicide must return its
  // consumed shield before later independent attempts are evaluated again.
  for (let pass = 0; pass < ledger.events.length; pass++) {
    const invalid = ledger.events.filter((e): e is Attack => e.kind === "attack" && !e.reverted && !!e.dependencyIds?.length
      && !unsupported.has(e.id) && !e.dependencyIds.some(id => result.outcomes[id] === "successful"));
    if (!invalid.length) return result;
    for (const attack of invalid) unsupported.add(attack.id);
    result = replayAttackPass(ledger, unsupported);
  }
  return result;
}

function replayAttackPass(ledger: AttackLedger, unsupported: ReadonlySet<string>) {
  const shields: Record<string, Set<AttackShield>> = {};
  const outcomes: Record<string, AttackOutcome> = {};
  const consumedBy: Record<string, string> = {};
  const attacks: Attack[] = [];
  const protect = (attack: Attack, late: boolean) => {
    if (attack.bypassProtection) return false;
    const protection = chooseAttackProtection(shields[attack.targetId] ?? new Set(), attack.attackKind);
    if (!protection && (late || !attack.intrinsicProtection)) return false;
    if (protection === "immunity_onetime" && !(!late && attack.intrinsicProtection)) {
      shields[attack.targetId].delete(protection);
      consumedBy[attack.id] = protection;
    }
    outcomes[attack.id] = late ? "saved" : "prevented";
    return true;
  };
  for (const event of ledger.events) {
    if (event.reverted) {
      if (event.kind === "attack") outcomes[event.id] = "reverted";
      continue;
    }
    if (event.kind === "protection") {
      const current = shields[event.targetId] ?? new Set<AttackShield>();
      for (const shield of event.changed) {
        if (event.shields.includes(shield)) current.add(shield);
        else current.delete(shield);
      }
      shields[event.targetId] = current;
      // Protection granted after an attempt saves pending contributions. Removing
      // it later never retroactively kills a player it already saved.
      for (const attack of attacks) {
        if (attack.targetId === event.targetId && !ledger.finalizedIds.includes(attack.id) && outcomes[attack.id] === "successful") protect(attack, true);
      }
    } else if (event.kind === "save") {
      for (const id of event.attackIds) if (outcomes[id] === "successful") outcomes[id] = "saved";
    } else {
      attacks.push(event);
      if (unsupported.has(event.id)) outcomes[event.id] = "saved";
      else if (event.blocked) outcomes[event.id] = "prevented";
      else if (!protect(event, false)) outcomes[event.id] = "successful";
    }
  }
  const successful = attacks.filter(attack => !ledger.finalizedIds.includes(attack.id) && outcomes[attack.id] === "successful");
  return { outcomes, shields, consumedBy, successful };
}

/** Sync externally applied protection against the *projected* unspent shields. */
export function recordProtectionChanges(ledger: AttackLedger, effects: Record<string, Set<StatusEffect>>): AttackLedger {
  const projected = replayAttacks(ledger).shields;
  const changes: ProtectionChange[] = [];
  for (const id of new Set([...Object.keys(effects), ...Object.keys(projected)])) {
    const shields = ATTACK_SHIELDS.filter(shield => effects[id]?.has(shield));
    const prior = projected[id] ?? new Set();
    if (shields.length === prior.size && shields.every(shield => prior.has(shield))) continue;
    const changed = ATTACK_SHIELDS.filter(shield => prior.has(shield) !== shields.includes(shield));
    changes.push({ id: createRandomId(), kind: "protection", targetId: id, shields, changed, reverted: false });
  }
  return changes.length ? { ...ledger, events: [...ledger.events, ...changes] } : ledger;
}

const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 200;
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every(id);
const source = (v: unknown): boolean => object(v) && ["pack", "player", "manual"].includes(String(v.kind))
  && (v.playerId === null || id(v.playerId)) && id(v.powerId) && id(v.mechanicalRole) && id(v.label)
  && (v.actingRole === undefined || isRoleId(v.actingRole));
const OBSERVATION_EFFECTS = ["targeted", "clothes_damaged", "clothes_bloodied", "clothes_stained", "clothes_charred", "alert", "acted_tonight"] as const;
const observation = (v: unknown): boolean => object(v) && id(v.playerId) && OBSERVATION_EFFECTS.some(e => e === v.effect)
  && (v.requiresSuccess === undefined || typeof v.requiresSuccess === "boolean");
function costPath(path: unknown): boolean {
  if (!strings(path)) return false;
  const [root, owner, store, field] = path;
  const charge = (key: string) => key === "paranoidCharges" || key === "shamanCharges";
  if (path.length === 1) return charge(root);
  if (["actorPowerState", "mimePowerState", "drunkardPowerState"].includes(root)) return path.length === 2 && charge(owner);
  if (root === "dogWolfStates" || root === "collectorCopies") return path.length === 4 && store === "powerState" && charge(field);
  return path.length === 2 && (root === "travellerUses" || root === "colossusUsedPlayerIds" || root === "usedTravellerPowerIds");
}
export function isAttackLedger(v: unknown): v is AttackLedger {
  if (!object(v) || !Array.isArray(v.events) || !Array.isArray(v.observationBaseline) || !v.observationBaseline.every(observation)
    || !strings(v.finalizedIds) || new Set(v.finalizedIds).size !== v.finalizedIds.length) return false;
  const seen = new Set<string>(), attacks = new Set<string>();
  const allEvents = v.events;
  for (const e of v.events) {
    if (!object(e) || !id(e.id) || seen.has(e.id) || typeof e.reverted !== "boolean" || !id(e.targetId)
      || e.companionIds !== undefined && (!strings(e.companionIds) || e.companionIds.includes(e.id)
        || new Set(e.companionIds).size !== e.companionIds.length
        || e.companionIds.some(other => !allEvents.some(candidate => object(candidate) && candidate.id === other && candidate.kind !== "protection")))) return false;
    seen.add(e.id);
    if (e.kind === "protection") {
      if ((e.effectApplications !== undefined && !strings(e.effectApplications)) || !strings(e.shields) || !strings(e.changed) || ![...e.shields, ...e.changed].every(s => ATTACK_SHIELDS.some(known => known === s))) return false;
      continue;
    }
    if (!source(e.source) || !strings(e.logIds) || !Array.isArray(e.costs) || !e.costs.every(c => object(c)
      && costPath(c.path) && (c.allocationId === undefined || c.allocationId === null || id(c.allocationId))
      && [c.before, c.after].every(n => typeof n === "boolean" || typeof n === "number" && Number.isSafeInteger(n) && n >= 0))) return false;
    if (e.kind === "save") {
      if (!strings(e.attackIds) || !e.attackIds.every(a => attacks.has(a))
        || e.observations !== undefined && (!Array.isArray(e.observations) || !e.observations.every(observation))) return false;
    } else if (e.kind === "attack") {
      if (!["group-hunt", "individual", "fire", "tetanus", "suicide", "execution", "manual", "override", "permanent"].includes(String(e.attackKind))
        || !id(e.selectedTargetId) || [e.blocked, e.intrinsicProtection, e.bypassProtection].some(b => typeof b !== "boolean")
        || !Array.isArray(e.observations) || !e.observations.every(observation)
        || (e.dependencyIds !== undefined && (!strings(e.dependencyIds) || !e.dependencyIds.every(a => attacks.has(a))))
        || (e.deathIds !== undefined && !strings(e.deathIds))
        || (e.requiredDeathIds !== undefined && !strings(e.requiredDeathIds))
        || (e.relationshipActionIds !== undefined && !strings(e.relationshipActionIds))) return false;
      if (e.unsupported !== undefined && (typeof e.unsupported !== "boolean" || e.unsupported && !e.reverted)) return false;
      attacks.add(e.id);
    } else return false;
  }
  return v.finalizedIds.every(a => attacks.has(a)) && allEvents.every(e => {
    if (!object(e) || e.companionIds === undefined) return true;
    const actor = object(e.source) ? e.source.playerId : null;
    const role = object(e.source) ? e.source.mechanicalRole : null;
    return e.kind !== "protection" && object(e.source) && ["l06", "t11"].includes(String(e.source.mechanicalRole)) && strings(e.companionIds)
      && e.companionIds.every(otherId => allEvents.some(other => object(other) && other.id === otherId && other.kind !== "protection"
        && object(other.source) && other.source.mechanicalRole === role && other.source.playerId === actor
        && strings(other.companionIds) && other.companionIds.includes(String(e.id))));
  });
}
