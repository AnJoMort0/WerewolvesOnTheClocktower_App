import { getChargePower } from "@/lib/powerState";
import type { GMGameState } from "./gmGameState";
import { findInformation, resolveIdentity, saveInformation, captureInformationConditions, type InformationConditions, type EyeRole, type InformationCard, type InformationResult } from "./information";
import { getLittleGirlAnswerKind, LITTLE_GIRL_POISONED_ANSWERS } from "./gameRules";
import { LAMPLIGHTER_VISIBLE_ROLES, MIME_COPY_ROLES, ROLES, SPIDER_PERCEIVABLE_ROLES, isCopyableRole, isRoleId, type RoleId } from "./roles";
import { getDrunkardReplacementCandidates } from "./drunkard";
import type { DogWolfStates } from "./dogWolf";
import { replayAttacks } from "./attackResolution";
import { applySourceEffect, effectSource, sourceHasHistory, revertSourceEffect } from "./sourceEffects";
import { readPowerState, writePowerState, powerRoles } from "./powerUsage";
import { saveAttacks, revertAttackEvent } from "./attackState";
import { EMPTY_POWER_STATE } from "./powerState";
import { revertAcquiredPowerActions } from "./selectionActions";
import { reconcileDeaths } from "./deathLifecycle";
import { clearScriptActors } from "./scriptActionTracking";
import { disguisedCardForPlayer, spiderGroupHuntDisguisedCard } from "./disguiser";

export type MimeCandidate = { displayRole: RoleId; mechanicalRole: RoleId; cornerRole: RoleId | null };
export type MimeCopyCandidatesInput = {
  mimeId: string;
  roleAssignments: Readonly<Record<string, RoleId>>;
  effectiveRoleAssignments: Readonly<Record<string, RoleId>>;
  abilityRoleAssignments: Readonly<Record<string, RoleId>>;
  travellerPlayerIds: ReadonlySet<string>;
  playerStatuses: Readonly<Record<string, string>>;
  playerEffects: Readonly<Record<string, ReadonlySet<string>>>;
  permanentlyDead: ReadonlySet<string>;
  dogWolfPlayerIds: readonly string[];
  dogWolfStates: DogWolfStates;
  drunkardReplacementRole: RoleId | null;
  illusionPlayerIds: ReadonlySet<string>;
  poisonedPlayerIds: ReadonlySet<string>;
  lastNightDeadPlayerIds: readonly string[];
  seerVictims: ReadonlySet<string>;
  abilityGhosts: readonly unknown[];
  random?: () => number;
};

/** Candidate roles for the Mime (a03): any non-Traveller role in play (living or Ghost) eligible tonight. */
export function getMimeCopyCandidates({
  mimeId,
  roleAssignments,
  effectiveRoleAssignments,
  abilityRoleAssignments,
  travellerPlayerIds,
  playerStatuses,
  playerEffects,
  permanentlyDead,
  dogWolfPlayerIds,
  dogWolfStates,
  drunkardReplacementRole,
  illusionPlayerIds,
  poisonedPlayerIds,
  lastNightDeadPlayerIds,
  seerVictims,
  abilityGhosts,
  random = Math.random,
}: MimeCopyCandidatesInput): MimeCandidate[] {
  const hasRedX = Object.values(playerStatuses).some((status) => status === "dead-this-night");
  const hasInnocentPlayer = Object.values(playerEffects).some((effects) => effects.has("acquitted"));
  const hasAliveLover = Object.entries(playerEffects).some(([playerId, effects]) => (
    effects.has("lover")
    && !permanentlyDead.has(playerId)
    && playerStatuses[playerId] !== "dead"
    && playerStatuses[playerId] !== "dead-this-night"
  ));
  const dogOwnerRoles = dogWolfPlayerIds.flatMap((dogPlayerId) => {
    const dogState = dogWolfStates[dogPlayerId];
    const ownerPlayerId = dogState?.ownerPlayerId;
    const abilityRole = abilityRoleAssignments[dogPlayerId];
    const ownerRole = dogState?.independentRole
      ?? (ownerPlayerId
        ? (abilityRole && abilityRole !== "a02" ? abilityRole : effectiveRoleAssignments[ownerPlayerId])
        : undefined);
    return ownerRole && ownerRole !== "a02" && MIME_COPY_ROLES.includes(ownerRole) ? [ownerRole] : [];
  });
  const drunkardExcludedRoles = Object.entries(roleAssignments)
    .filter(([playerId, role]) => playerId !== mimeId && role !== "a01")
    .map(([, role]) => role);
  const drunkardReplacementCandidates = getDrunkardReplacementCandidates(drunkardExcludedRoles)
    .filter((role): role is RoleId => MIME_COPY_ROLES.includes(role));
  const drunkardFallbackRole = drunkardReplacementRole
    ? MIME_COPY_ROLES.includes(drunkardReplacementRole) ? drunkardReplacementRole : null
    : drunkardReplacementCandidates[Math.floor(random() * drunkardReplacementCandidates.length)] ?? null;

  const isRoleEligibleTonight = (role: RoleId): boolean => {
    if ((role === "e03" || role === "a05" || role === "l06" || role === "v01") && !hasRedX) return false;
    if ((role === "v20" || role === "v12") && poisonedPlayerIds.size === 0) return false;
    if (role === "e04" && lastNightDeadPlayerIds.length === 0) return false;
    if (role === "m02" && !seerVictims.size) return false;
    if (role === "v18" && !abilityGhosts.length) return false;
    if (role === "v15" && !hasInnocentPlayer) return false;
    if (role === "s01" && !hasAliveLover) return false;
    return true;
  };

  return Object.entries(roleAssignments).flatMap<MimeCandidate>(([playerId, role]) => {
    if (playerId === mimeId || travellerPlayerIds.has(playerId) || !isCopyableRole(role) || !isCopyableRole(abilityRoleAssignments[playerId])) return [];
    if (illusionPlayerIds.has(playerId)) {
      return [{ displayRole: "m11" as RoleId, mechanicalRole: "m11" as RoleId, cornerRole: null }];
    }
    if (!MIME_COPY_ROLES.includes(role)) return [];
    if (role === "a04") {
      const copied = abilityRoleAssignments[playerId];
      if (!copied || copied === "a04" || !MIME_COPY_ROLES.includes(copied)) return [];
      if (copied === "a01") {
        if (!drunkardFallbackRole || !isRoleEligibleTonight(drunkardFallbackRole)) return [];
        return [{ displayRole: "a04" as RoleId, mechanicalRole: drunkardFallbackRole, cornerRole: drunkardFallbackRole }];
      }
      if (copied === "a02") {
        if (dogOwnerRoles.length === 0) return [];
        const ownerRole = dogOwnerRoles[Math.floor(random() * dogOwnerRoles.length)];
        return [{ displayRole: "a04" as RoleId, mechanicalRole: ownerRole, cornerRole: ownerRole }];
      }
      if (!isRoleEligibleTonight(copied)) return [];
      return [{ displayRole: "a04" as RoleId, mechanicalRole: copied, cornerRole: copied }];
    }
    if (!isRoleEligibleTonight(role)) return [];
    if (role === "a01") {
      if (!drunkardFallbackRole) return [];
      return [{ displayRole: "a01" as RoleId, mechanicalRole: drunkardFallbackRole, cornerRole: drunkardFallbackRole }];
    }
    if (role === "a02") {
      if (dogOwnerRoles.length === 0) return [];
      const ownerRole = dogOwnerRoles[Math.floor(random() * dogOwnerRoles.length)];
      return [{ displayRole: "a02" as RoleId, mechanicalRole: ownerRole, cornerRole: ownerRole }];
    }
    return [{ displayRole: role, mechanicalRole: role, cornerRole: null }];
  });
}

/** Distinct in-game perceivable roles that a poisoned Spider Tamer may falsely show. */
export function getSpiderEligibleWrongCards(
  state: Pick<GMGameState, "roleAssignments" | "spiderCaughtBySource" | "sourceEffects" | "playerEffects" | "gameplay" | "permanentlyDead" | "disguiser" | "actorCopiedRole" | "drunkardReplacementRole" | "collectorCopies" | "dogWolfStates" | "mimeMechanicalRole">,
  receiver: string,
  abilities: Readonly<Record<string, RoleId>>,
  illusions: ReadonlySet<string>,
  disguiseOverride?: { roleId: RoleId } | null,
): RoleId[] {
  const fullState = state as GMGameState;
  const targetIds = state.spiderCaughtBySource[receiver] ?? [];
  const disguisedFor = (id: string, actual = state.roleAssignments[id]) =>
    disguisedCardForPlayer(fullState, id, actual, abilities, disguiseOverride);
  const spiderDisguised = (id: string) => disguisedFor(id)
    ?? spiderGroupHuntDisguisedCard(fullState, receiver, id, abilities, disguiseOverride);
  const normal = targetIds.map(id => ({ roleId: illusions.has(id) ? "m11" as const : (spiderDisguised(id) ?? state.roleAssignments[id]) }));
  const correct = new Set<RoleId>([
    ...normal.map(card => card.roleId),
    ...targetIds.filter(id => !illusions.has(id)).map(id => state.roleAssignments[id]),
    ...targetIds.flatMap(id => !illusions.has(id)
      && spiderGroupHuntDisguisedCard(fullState, receiver, id, abilities, disguiseOverride)
      ? ["m10" as const] : []),
  ]);
  return [...new Set(Object.entries(state.roleAssignments).filter(([id, card]) =>
    SPIDER_PERCEIVABLE_ROLES.has(abilities[id] ?? card) && !correct.has(card)).map(([, card]) => card))];
}

/** Returns false when poisoned Spider Tamer has 0 eligible wrong cards and no Illusion override (so it wrongly stays asleep). */
export function hasSpiderDisplayableCards(
  state: Pick<GMGameState, "roleAssignments" | "spiderCaughtBySource" | "sourceEffects" | "playerEffects" | "gameplay" | "permanentlyDead" | "disguiser" | "actorCopiedRole" | "drunkardReplacementRole" | "collectorCopies" | "dogWolfStates" | "mimeMechanicalRole">,
  receiver: string,
  abilities: Readonly<Record<string, RoleId>>,
  illusions: ReadonlySet<string>,
  poisoned: boolean,
): boolean {
  const targetIds = state.spiderCaughtBySource[receiver] ?? [];
  if (targetIds.length === 0) return false;
  if (!poisoned) return true;
  if (targetIds.some(id => illusions.has(id))) return true;
  const webbedIllusion = state.sourceEffects.applications.some(a =>
    a.source.playerId === receiver && (a.effect === "webbed" || a.effect === "webbed_dog")
    && !a.ended && !a.reverted && illusions.has(a.targetId));
  if (webbedIllusion) return true;
  return getSpiderEligibleWrongCards(state, receiver, abilities, illusions).length > 0;
}

/** Compute Lamplighter (v21) checkbox states for any visible limited-use card. */
export function getLamplighterCheckboxes(state: GMGameState, playerId: string, ability: RoleId): boolean[] {
  const power = readPowerState(state, playerId);
  const charge = getChargePower(ability);
  if (charge) return Array.from({ length: charge.max }, (_, i) => power[charge.field] > i);
  switch (ability) {
    case "m03": return [power.vampireWolfUsed];
    case "v23": return [power.spiderDayChangeUsed];
    case "m07": return [power.motherCurseChangeUsed];
    case "a04": {
      const uses = state.dogWolfStates[playerId]?.actorIdolUses ?? state.actorIdolUses;
      return Array.from({ length: 2 }, (_, i) => uses > i);
    }
    case "v04": return [power.foxDisabled];
    case "v26": return [power.monkeyDisabled];
    case "t03":
    case "t05":
    case "t08":
      return [state.usedTravellerPowerIds.has(playerId)];
    case "t09":
    case "t11":
      return Array.from({ length: 2 }, (_, i) => (state.travellerUses[playerId] ?? 0) > i);
    case "t10":
      return [];
    default:
      return [];
  }
}

/** Spy Owner + paired Dog share spied_on history; Actor inherits Idol's spied_on marks without resetting. */
export function hasSharedSpyHistory(state: GMGameState, receiver: string, targetId: string): boolean {
  if (sourceHasHistory(state, receiver, targetId, ["spied_on"])) return true;
  if (state.playerEffects[targetId]?.has("spied_on")) return true;
  const dog = state.dogWolfStates[receiver];
  if (dog && !dog.actorModeActive && dog.ownerPlayerId && sourceHasHistory(state, dog.ownerPlayerId, targetId, ["spied_on"])) return true;
  return Object.entries(state.dogWolfStates).some(([dogId, s]) =>
    !s.actorModeActive && s.ownerPlayerId === receiver && sourceHasHistory(state, dogId, targetId, ["spied_on"]));
}
export type InformationContext = {
  players: readonly { id: string; name: string; seat_position: number | null; is_traveller?: boolean }[];
  abilities: Readonly<Record<string, RoleId>>; illusions: ReadonlySet<string>; poisoned: boolean;
  seerTargetId?: string; mimeCandidates?: readonly MimeCandidate[]; random?: () => number;
  conditions?: InformationConditions;
};

/** One resolution path for originals and copies. Retry persists this resolved plan. */
export function resolveEyeInformation(state: GMGameState, receiver: string, role: EyeRole, context: InformationContext): GMGameState {
  if (context.conditions) context = { ...context, poisoned: context.conditions.poisoned,
    illusions: new Set(Object.entries(context.conditions.illusionIds).filter(([, ids]) => ids.length).map(([id]) => id)) };
  const old = findInformation(state, receiver, role);
  const changed = old && state.gameCyclePhase === "night" && old.inputs !== eyeInputs(state, old, context);
  if (old && !changed) {
    return saveInformation(state, receiver, role, () => old);
  }
  const random = context.random ?? Math.random;
  const pick = <T,>(items: readonly T[]): T => {
    if (!items.length) throw new Error("No information target is available.");
    return items[Math.floor(random() * items.length)];
  };
  let next = state;
  if (old && changed && role === "f02") for (const id of old.actionIds ?? []) next = revertSourceEffect(next, id);
  let targetIds: string[] = [];
  let cards: InformationCard[] = [];
  const pool = Object.values(state.roleAssignments);
  const disguisedFor = (id: string, actual = state.roleAssignments[id]) =>
    disguisedCardForPlayer(state, id, actual, context.abilities, context.conditions?.disguise);
  const identity = (id: string, actual = state.roleAssignments[id]) => resolveIdentity(actual, context.illusions.has(id), context.poisoned, pool, random, disguisedFor(id, actual));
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
        if (a.source.playerId && context.illusions.has(a.source.playerId)) return { roleId: "m11", name: name(a.targetId) };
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
      const targets = context.players.filter(p => !state.permanentlyDead.has(p.id) && LAMPLIGHTER_VISIBLE_ROLES.includes(context.abilities[p.id]));
      const id = old?.targetIds[0] ?? (targets.length ? pick(targets).id : undefined);
      if (!id) break;
      targetIds = [id];
      const ability = context.abilities[id];
      let checkboxes = getLamplighterCheckboxes(state, id, ability);
      let roleId = state.roleAssignments[id];
      if (context.illusions.has(id)) { roleId = "m11"; checkboxes = []; }
      else if (context.poisoned && checkboxes.length > 0) { const index = Math.floor(random() * checkboxes.length); checkboxes = checkboxes.map((v, i) => i === index ? !v : v); }
      cards = [{ roleId, checkboxes }];
      break;
    }
    case "v23": {
      targetIds = state.spiderCaughtBySource[receiver] ?? [];
      const spiderDisguised = (id: string) => disguisedFor(id)
        ?? spiderGroupHuntDisguisedCard(state, receiver, id, context.abilities, context.conditions?.disguise);
      const normal = targetIds.map(id => ({ roleId: context.illusions.has(id) ? "m11" as const : (spiderDisguised(id) ?? state.roleAssignments[id]) }));
      cards = normal;
      if (!context.poisoned) break;
      const eligible = getSpiderEligibleWrongCards(state, receiver, context.abilities, context.illusions, context.conditions?.disguise);
      const priorInputs: unknown[] = old ? JSON.parse(old.inputs) : [];
      const nextInputs: unknown[] = JSON.parse(eyeInputs(state, { role, receiverId: receiver, targetIds }, context));
      // Keep valid random items on correction; when poisoned, only draw distinct in-game perceivable wrong roles (fewer or 0 on shortage).
      cards = normal.flatMap((card, index) => {
        if (context.illusions.has(targetIds[index])) return [card];
        if (!eligible.length) return [];
        const priorIndex = old?.targetIds.indexOf(targetIds[index]) ?? -1;
        const previous = old?.cards[priorIndex];
        const unchanged = priorIndex >= 0 && Array.isArray(priorInputs[0]) && Array.isArray(nextInputs[0])
          && JSON.stringify(priorInputs[0][priorIndex]) === JSON.stringify(nextInputs[0][index])
          && JSON.stringify(priorInputs[1]) === JSON.stringify(nextInputs[1]);
        const retained = unchanged && previous ? eligible.indexOf(previous.roleId) : -1;
        const selected = retained >= 0 ? retained : Math.floor(random() * eligible.length);
        return [{ roleId: eligible.splice(selected, 1)[0] }];
      });
      break;
    }
    case "f02": {
      const targets = context.players.filter(p => p.seat_position !== null && !p.is_traveller && p.id !== receiver && !hasSharedSpyHistory(state, receiver, p.id));
      const id = old?.targetIds[0] ?? (targets.length ? pick(targets).id : undefined);
      if (!id) break;
      targetIds = [id];
      // Spy's poisoned answer is an absent role, not an in-play identity.
      const roleId = resolveIdentity(state.roleAssignments[id], context.illusions.has(id), context.poisoned,
        (Object.keys(ROLES) as RoleId[]).filter(r => !pool.includes(r)), random, disguisedFor(id));
      cards = [{ roleId }];
      if (!context.poisoned) next = applySourceEffect(next, { source: effectSource(state, receiver, role), targetId: id, effect: "spied_on" });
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
        mimeCornerRole: acquired.cornerRole, mimePowerState: { ...EMPTY_POWER_STATE } };
      cards = [{ roleId: acquired.displayRole, ...(acquired.cornerRole ? { cornerRoleId: acquired.cornerRole } : {}) }];
      break;
    }
  }
  const observations = role === "v21" && targetIds.length > 0 && !context.poisoned && !["host", "burned", "cursed"].some(e => state.playerEffects[receiver]?.has(e as import("./effects").StatusEffect))
    ? [{ playerId: receiver, effect: "clothes_charred" as const }] : [];
  const inputs = eyeInputs(next, { role, receiverId: receiver, targetIds }, context);
  // Preserve each unaffected item, including its already resolved random answer.
  if (old?.inputs && changed && ["e04", "v01"].includes(role)) {
    const previous: unknown[] = JSON.parse(old.inputs), current: unknown[] = JSON.parse(inputs);
    cards = cards.map((card, i) => {
      const index = previous.findIndex(input => JSON.stringify(input) === JSON.stringify(current[i]));
      return index >= 0 && old.cards[index] ? old.cards[index] : card;
    });
  }
  const actionIds = [...(old?.actionIds ?? []).filter(id => !next.sourceEffects.applications.some(a => a.id === id && a.reverted)), ...next.sourceEffects.applications.filter(a => !state.sourceEffects.applications.some(prior => prior.id === a.id)).map(a => a.id),
    ...next.gameplay.attacks.events.filter(a => !state.gameplay.attacks.events.some(prior => prior.id === a.id)).map(a => a.id)];
  return saveInformation(next, receiver, role, () => ({ cards, targetIds, observations, inputs, actionIds,
    conditions: context.conditions ?? captureInformationConditions(state, receiver, context.poisoned, context.illusions),
    allocationId: old?.allocationId ?? state.powerAllocationIds[receiver] ?? null }), !!changed);
}

/** Only inputs used by this answer; own saves/history/acquisition are not inputs. */
function eyeInputs(state: GMGameState, result: Pick<InformationResult, "role" | "receiverId" | "targetIds">, context: InformationContext): string {
  const { role, receiverId, targetIds } = result;
  if (role === "a03") return "acquired";
  const identity = (id: string, actual = state.roleAssignments[id]) => {
    const shown = disguisedCardForPlayer(state, id, actual, context.abilities, context.conditions?.disguise) ?? actual;
    return context.illusions.has(id) ? [id, "m11"] : [id, shown, context.poisoned];
  };
  switch (role) {
    case "e04": return JSON.stringify(state.lastNightDeadPlayerIds.map(id => {
      const death = [...state.gameplay.deaths.records].reverse().find(d => d.playerId === id && d.finalized && !d.revoked);
      return identity(id, death && isRoleId(death.ability) ? death.ability : state.roleAssignments[id]);
    }));
    case "v01": return JSON.stringify(replayAttacks(state.gameplay.attacks).successful.filter(a => state.playerStatuses[a.targetId] === "dead-this-night")
      .map(a => [a.id, a.targetId, a.source.playerId && context.illusions.has(a.source.playerId) ? "m11" : [a.source.label, a.source.mechanicalRole, context.poisoned]]));
    case "v23": {
      const targets = state.spiderCaughtBySource[receiverId] ?? [];
      return JSON.stringify([targets.map(id => {
        const shown = disguisedCardForPlayer(state, id, state.roleAssignments[id], context.abilities, context.conditions?.disguise)
          ?? spiderGroupHuntDisguisedCard(state, receiverId, id, context.abilities, context.conditions?.disguise)
          ?? state.roleAssignments[id];
        return context.illusions.has(id) ? [id, "m11"] : [id, shown, context.poisoned];
      }), context.poisoned
        ? Object.entries(state.roleAssignments).map(([playerId, card]) => [playerId, card, context.abilities[playerId]]) : null]);
    }
    case "v21": return JSON.stringify(targetIds.map(id => [identity(id), context.illusions.has(id) ? null : [context.abilities[id], getLamplighterCheckboxes(state, id, context.abilities[id])]]));
    case "f02":
    case "m02": return JSON.stringify(targetIds.map(id => identity(id)));
  }
}

export function revertEyeInformation(state: GMGameState, id: string): GMGameState {
  const result = state.informationResults.find(r => r.id === id && r.cycleId === state.gameplay.cycle.id);
  if (!result) return state;
  let next = state;
  for (const actionId of result.actionIds ?? []) {
    next = revertAttackEvent(next, actionId);
    next = revertSourceEffect(next, actionId);
  }
  const sameAllocation = (result.allocationId ?? null) === (state.powerAllocationIds[result.receiverId] ?? null);
  if (result.role === "m02" && sameAllocation && powerRoles(state)[result.receiverId] === "m02") next = writePowerState(next, result.receiverId, { werewolfSeerUsed: false });
  if (result.role === "a03" && sameAllocation && state.roleAssignments[result.receiverId] === "a03" && state.mimeMechanicalRole) {
    next = revertAcquiredPowerActions(next, result.receiverId, new Set([effectSource(next, result.receiverId, state.mimeMechanicalRole).powerId]));
    next = { ...next, mimeCopiedRole: null, mimeMechanicalRole: null, mimeCornerRole: null, mimePowerState: { ...EMPTY_POWER_STATE } };
  }
  return reconcileDeaths({ ...clearScriptActors(next, result.lineKeys ?? [], [result.receiverId]), informationResults: next.informationResults.filter(r => r.id !== id),
    usedNightPowerKeys: new Set([...next.usedNightPowerKeys].filter(key => !key.startsWith(`${next.nightNumber}:${result.role}:${result.receiverId}:`))),
    gameLogEvents: next.gameLogEvents.filter(l => l.actionId !== id),
  });
}

export function sealInformationActions(before: GMGameState, after: GMGameState): GMGameState {
  const resolved = after.informationResults.filter(r => !before.informationResults.some(old => old.id === r.id));
  // A result can own several distinct consequences. Only its empty use marker
  // is superseded, and only by a meaningful log of one of its own operations.
  const represented = new Set(resolved.filter(r => after.gameLogEvents.some(log =>
    log.actionId && r.actionIds?.includes(log.actionId) && log.action !== "role_action"
    && !before.gameLogEvents.some(old => old.id === log.id))).map(r => r.id));
  return { ...after, gameLogEvents: after.gameLogEvents.filter(log => !(log.action === "role_action"
    && log.actionId && represented.has(log.actionId) && !log.detail && !log.title && !log.attackOutcome)),
    informationResults: after.informationResults.map(r => before.informationResults.some(old => old.id === r.id) ? r : {
    ...r, lineKeys: Object.entries(after.completedScriptLineActors).filter(([key, ids]) => ids.includes(r.receiverId)
      && !before.completedScriptLineActors[key]?.includes(r.receiverId)).map(([key]) => key),
  }) };
}
