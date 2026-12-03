import type { GMGameState } from "./gmGameState";
import { findInformation, resolveIdentity, saveInformation, type EyeRole, type InformationCard } from "./information";
import { getLittleGirlAnswerKind, LITTLE_GIRL_POISONED_ANSWERS } from "./gameRules";
import { LIMITED_USE_ROLES, ROLES, isRoleId, type RoleId } from "./roles";
import { replayAttacks } from "./attackResolution";
import { applySourceEffect, effectSource, sourceHasHistory } from "./sourceEffects";
import { readPowerState, writePowerState } from "./powerUsage";
import { saveAttacks } from "./attackState";
import { EMPTY_ACTOR_POWER_STATE } from "./actor";

export type MimeCandidate = { displayRole: RoleId; mechanicalRole: RoleId; cornerRole: RoleId | null };
export type InformationContext = {
  players: readonly { id: string; name: string; seat_position: number | null; is_traveller?: boolean }[];
  abilities: Readonly<Record<string, RoleId>>; illusions: ReadonlySet<string>; poisoned: boolean;
  seerTargetId?: string; mimeCandidates?: readonly MimeCandidate[]; random?: () => number;
};

/** One resolution path for originals and copies. Retry persists this resolved plan. */
export function resolveEyeInformation(state: GMGameState, receiver: string, role: EyeRole, context: InformationContext, replace = false): GMGameState {
  const old = findInformation(state, receiver, role);
  if (old && !replace) return saveInformation(state, receiver, role, () => old);
  const random = context.random ?? Math.random;
  const pick = <T,>(items: readonly T[]): T => {
    if (!items.length) throw new Error("No information target is available.");
    return items[Math.floor(random() * items.length)];
  };
  let next = state;
  let targetIds: string[] = [];
  let cards: InformationCard[] = [];
  const pool = Object.values(state.roleAssignments);
  const identity = (id: string, actual = state.roleAssignments[id]) => resolveIdentity(actual, context.illusions.has(id), context.poisoned, pool, random);
  const name = (id: string) => context.players.find(p => p.id === id)?.name;
  switch (role) {
    case "e04":
      targetIds = state.lastNightDeadPlayerIds;
      cards = targetIds.map(id => {
        const death = [...state.gameplay.deaths.records].reverse().find(d => d.playerId === id && d.finalized && !d.revoked);
        const actual = death && isRoleId(death.ability) ? death.ability : state.roleAssignments[id];
        return { roleId: identity(id, actual), name: name(id) };
      });
      break;
    case "v01": {
      const attacks = replayAttacks(state.gameplay.attacks).successful.filter(a => state.playerStatuses[a.targetId] === "dead-this-night");
      targetIds = attacks.map(a => a.targetId);
      cards = attacks.map(a => {
        if (a.source.playerId && context.illusions.has(a.source.playerId)) return { roleId: "a06", name: name(a.targetId) };
        const kind = getLittleGirlAnswerKind(a.source.label);
        const answer = context.poisoned ? pick(LITTLE_GIRL_POISONED_ANSWERS.filter(r => r.kind !== kind))
          : LITTLE_GIRL_POISONED_ANSWERS.find(r => r.kind === kind);
        const roleId = !context.poisoned && a.source.label === "t02-suicide" ? "t02" : answer?.roleId ?? (isRoleId(a.source.label) ? a.source.label : isRoleId(a.source.mechanicalRole) ? a.source.mechanicalRole : "l01");
        const label = answer?.kind ?? (!context.poisoned && !isRoleId(a.source.label) ? a.source.label === "manual" ? "manual" : a.source.label === "executado" ? "execution" : "unknown" : undefined);
        return { roleId, name: name(a.targetId), ...(label === "soldier" || label === "suicide" || label === "werewolves" || label === "manual" || label === "execution" || label === "unknown" ? { answer: label } : {}) };
      });
      break;
    }
    case "v21": {
      const targets = context.players.filter(p => !state.permanentlyDead.has(p.id) && LIMITED_USE_ROLES.includes(context.abilities[p.id]));
      const id = old?.targetIds[0] ?? (targets.length ? pick(targets).id : undefined);
      if (!id) break;
      targetIds = [id];
      const ability = context.abilities[id], power = readPowerState(state, id);
      const charge = ability === "e03" ? power.shamanCharges : ability === "v10" ? power.paranoidCharges
        : ability === "v18" ? power.angelCharges : ability === "m01" ? power.bigBadWolfCharges
        : ability === "s01" ? power.cupidCharges : ability === "v13" ? power.judgeCharges : ability === "v14" ? power.accuserCharges : null;
      let checkboxes = charge !== null ? [charge > 0, charge > 1]
        : [ability === "m03" ? power.vampireWolfUsed : ability === "v23" ? power.spiderDayChangeUsed : power.motherCurseChangeUsed];
      let roleId = state.roleAssignments[id];
      if (context.illusions.has(id)) { roleId = "a06"; checkboxes = []; }
      else if (context.poisoned) { const index = Math.floor(random() * checkboxes.length); checkboxes = checkboxes.map((v, i) => i === index ? !v : v); }
      cards = [{ roleId, checkboxes }];
      break;
    }
    case "v23":
      targetIds = state.spiderCaughtBySource[receiver] ?? [];
      cards = targetIds.length ? targetIds.map(id => ({ roleId: identity(id) })) : context.poisoned ? [{ roleId: pick(pool) }] : [];
      break;
    case "f02": {
      const targets = context.players.filter(p => p.seat_position !== null && !state.permanentlyDead.has(p.id) && !p.is_traveller && p.id !== receiver && !sourceHasHistory(state, receiver, p.id, ["spied_on"]));
      const id = old?.targetIds[0] ?? (targets.length ? pick(targets).id : undefined);
      if (!id) break;
      targetIds = [id];
      // Spy's poisoned answer is an absent role, not an in-play identity.
      const roleId = resolveIdentity(state.roleAssignments[id], context.illusions.has(id), context.poisoned,
        (Object.keys(ROLES) as RoleId[]).filter(r => !pool.includes(r)), random);
      cards = [{ roleId }];
      if (!old && !context.poisoned) next = applySourceEffect(next, { source: effectSource(state, receiver, role), targetId: id, effect: "spied_on" });
      break;
    }
    case "m02": {
      const id = old?.targetIds[0] ?? context.seerTargetId;
      if (!id) throw new Error("The saved hunt victim is required.");
      targetIds = [id]; cards = [{ roleId: identity(id), name: name(id) }];
      if (!old) {
        next = saveAttacks(next, id, effectSource(state, receiver, role), true);
        next = writePowerState(next, receiver, { werewolfSeerUsed: true });
      }
      break;
    }
    case "a03": {
      if (!old && !context.mimeCandidates?.length) return state;
      const acquired = old ? { displayRole: state.mimeCopiedRole, mechanicalRole: state.mimeMechanicalRole, cornerRole: state.mimeCornerRole } : pick(context.mimeCandidates ?? []);
      if (!acquired.displayRole || !acquired.mechanicalRole) throw new Error("The Mime has no acquired power.");
      if (!old) next = { ...next, mimeCopiedRole: acquired.displayRole, mimeMechanicalRole: acquired.mechanicalRole,
        mimeCornerRole: acquired.cornerRole, mimePowerState: { ...EMPTY_ACTOR_POWER_STATE } };
      cards = [{ roleId: acquired.displayRole, ...(acquired.cornerRole ? { cornerRoleId: acquired.cornerRole } : {}) }];
      break;
    }
  }
  const observations = role === "v21" && targetIds.length > 0 && !context.poisoned && !["host", "burned", "cursed"].some(e => state.playerEffects[receiver]?.has(e as import("./effects").StatusEffect))
    ? [{ playerId: receiver, effect: "clothes_charred" as const }] : [];
  return saveInformation(next, receiver, role, () => ({ cards, targetIds, observations }), replace);
}
