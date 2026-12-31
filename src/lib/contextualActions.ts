import { isAbilityGhost } from "./travellers";
import { CHARGE_POWERS } from "@/lib/powerState";
import type { GMGameState } from "./gmGameState";
import { readPowerState } from "./powerUsage";
import { isCopyableRole, WEREWOLF_ROLES, type RoleId } from "./roles";
import { chooseAttackProtection, hasIntrinsicProtection } from "./immunity";
import { replayAttacks } from "./attackResolution";
import { canWhiteWolfTarget } from "./gameRules";
import type { PhoneWorld } from "./phoneActions";
import { currentApplications, sourceHasHistory, type EffectKind } from "./sourceEffects";
import { hasFirstNightAction } from "./nightScript";
import { pendingAngelTargetIds } from "./returnActions";
import { resolveSantaReveal } from "./characterInformation";

type ContextCategory = "kill" | "permanent" | "poison" | "protection" | "relationship" | "effect" | "copy" | "resurrect";
export type ContextIntent = { id: string; category: ContextCategory; sourceId?: string; role?: RoleId; effect?: EffectKind;
  operation: "drag" | "manual-kill" | "manual-permanent" | "manual-resurrect" | "cupid-protect" | "wolf-protect" | "enemy-protect" | "alignment";
  action?: string; override?: boolean };

/** Living Boy Owner and living-owner Dog share their "Accused" history/tag. */
function getBoyPairedGroup(state: GMGameState, playerId: string): string[] {
  const dog = state.dogWolfStates[playerId];
  const ownerId = dog && !dog.actorModeActive && dog.ownerPlayerId && !state.permanentlyDead.has(dog.ownerPlayerId)
    ? dog.ownerPlayerId
    : !dog && !state.permanentlyDead.has(playerId) ? playerId : null;
  if (!ownerId) return [playerId];
  const pairedDogs = Object.entries(state.dogWolfStates)
    .filter(([, s]) => !s.actorModeActive && s.ownerPlayerId === ownerId)
    .map(([id]) => id);
  return [...new Set([ownerId, ...pairedDogs])];
}

/** Presentation adapter only. Selection invokes the same operation as a script, drag or phone. */
export function contextualIntents(state: GMGameState, world: PhoneWorld, targetId: string): ContextIntent[] {
  const target = world.players.find(p => p.id === targetId);
  if (!target) return [];
  const night = state.gameCyclePhase === "night", intents: ContextIntent[] = [];
  const applications = currentApplications(state);
  const add = (category: ContextCategory, operation: ContextIntent["operation"], sourceId?: string, role?: RoleId, action?: string, effect?: EffectKind) =>
    intents.push({ id: `${operation}:${action ?? effect ?? ""}:${sourceId ?? "manual"}`, category, operation, sourceId, role, action, effect });
  if (target.dead || target.redX) add("resurrect", "manual-resurrect");
  if (!target.dead) {
    add("kill", "manual-kill"); add("permanent", "manual-permanent");
    if (chooseAttackProtection(state.playerEffects[targetId] ?? new Set(), "manual")
      || !state.playerEffects[targetId]?.has("coal") && hasIntrinsicProtection("manual", target.abilityRole, !!target.poisoned,
        Object.fromEntries(world.players.flatMap(p => p.abilityRole ? [[p.id, p.abilityRole]] : [])), state.permanentlyDead)) {
      intents.push({ id: "manual-kill:override", category: "kill", operation: "manual-kill", override: true });
      intents.push({ id: "manual-permanent:override", category: "permanent", operation: "manual-permanent", override: true });
    }
    if (night && state.nightNumber > 1 && !world.packBlocked && world.players.some(p => p.canWake && !p.powerless && (p.werewolfTurned || p.abilityRole && WEREWOLF_ROLES.includes(p.abilityRole))))
      add("kill", "drag", undefined, "e01", "kill");
  }
  for (const source of world.players) {
    const role = source.abilityRole;
    if (!role) continue;
    // Manual attribution remains available for a Jester acting as a Ghost.
    if (role === "m09" && !target.dead) add("kill", "drag", source.id, role, "role-m09");
    // Alignment is an objective choice, independent of whether this power wakes on night one.
    // Mime/Collector keep their own objective; Dog follows its owner.
    const choosesFaction = (role === "f01" || role === "f02") && [role, "a04"].includes(state.roleAssignments[source.id]);
    if (source.id === targetId && !source.dead && (choosesFaction && night && state.nightNumber >= 2 || role === "l03")) {
      for (const effect of ["evil_being", "villager_aligned"] as const) add("relationship", "alignment", source.id, role, undefined, effect);
    }
    if (state.playerEffects[source.id]?.has("coal") || source.powerless || night && state.nightNumber === 1 && !hasFirstNightAction(role)) continue;
    const power = readPowerState(state, source.id), mime = source.mime;
    const dyingHunter = role === "v08" && state.lastNightDeadPlayerIds.some(id => id === source.id
      || state.gameplay.deaths.records.some(d => d.playerId === id && d.ability === "v08b" && d.finalized && !d.revoked));
    const soldier = !!source.soldier && source.dead && state.lastNightDeadPlayerIds.includes(source.id);
    if (night && soldier && !target.dead && source.id !== targetId) add("kill", "drag", source.id, "v09", "role-soldier-kill");
    // Day powers do not require a night wake. Keep the same life, retained
    // power, target and usage restrictions as a phone assassination.
    if (!night && role === "v10" && source.id !== targetId && !target.dead && !target.redX
      && !source.redX && (!source.dead || source.canWake) && !state.playerEffects[source.id]?.has("burned")
      && (mime || power.paranoidCharges < CHARGE_POWERS.v10.max)) add("kill", "drag", source.id, role, "role-v10");
    if (!(source.canWake || night && dyingHunter) || night && source.host) continue;
    const drag = (category: ContextCategory, action = `role-${role}`, effect?: EffectKind) => add(category, "drag", source.id, role, action, effect);
    const own = source.id === targetId;
    if (!target.dead) {
      // Source attribution is independent of the Doomsayer's voluntary random activation.
      if (role === "t11") drag("kill");
      if (role === "v32") add("kill", "manual-kill", source.id, role, "role-v32");
      if (night && role === "x01" && (mime || power.santaCoalCharges < CHARGE_POWERS.x01.max)) {
        const outcome = resolveSantaReveal(source.id, targetId, world);
        if (outcome) drag(outcome.effect === "coal" ? "effect" : "protection", undefined, outcome.effect);
      }
      if (night && role === "e02") drag("poison", "poison");
      if (night && role === "v24") drag("poison");
      if (night && role === "m11" && !source.actingPoisoned) drag("effect", "illusion", "illusion");
      if (night && dyingHunter) drag("kill");
      if (night && role === "s02" && state.nightNumber % 3 === 0 && canWhiteWolfTarget(world.players.map(p => ({
        id: p.id, role: p.abilityRole, alive: !p.dead, werewolfTurned: p.werewolfTurned,
      })), source.id, targetId)) drag("kill");
      if (night && role === "v27" && source.colossusReady && !state.colossusUsedPlayerIds.has(source.id) && target.actedTonight && !target.host) drag("kill");
      if (!night && !source.redX && !own && role === "t03" && !state.usedTravellerPowerIds.has(source.id)) drag("kill");
      if (!night && !source.redX && !own && role === "t07") {
        const seats = world.players.filter(p => p.seat_position !== null).sort((a, b) => a.seat_position! - b.seat_position!);
        const i = seats.findIndex(p => p.id === source.id);
        if (i >= 0 && [seats[(i + 1) % seats.length]?.id, seats[(i - 1 + seats.length) % seats.length]?.id].includes(targetId)) drag("kill");
      }
      if (night && role === "v17" && power.saviourLastTarget !== targetId) drag("protection", undefined, "immunity_full");
      if (night && role === "m01" && own && (mime || power.bigBadWolfCharges < CHARGE_POWERS.m01.max)) add("protection", "wolf-protect", source.id, role, undefined, "immunity_full");
      if (night && role === "s01" && target.lover && (mime || power.cupidCharges < CHARGE_POWERS.s01.max) && !source.actingPoisoned)
        add("protection", "cupid-protect", source.id, role, undefined, "immunity_cupid");
      if (role === "m05" && (state.dogWolfStates[source.id]?.enemyPlayerIds.includes(targetId) || !state.dogWolfStates[source.id] && target.enemy))
        add("protection", "enemy-protect", source.id, role, undefined, "immunity_onetime");
      if (night && role === "t04" && !target.redX && !sourceHasHistory(state, source.id, targetId, ["devil_advocate_used", "devil_advocate_used_dog"])) drag("protection", undefined, "immunity_execution");
      if (night && role === "v09") drag("effect", undefined, "soldier");
      if (night && role === "v11" && power.villageElderLastTarget !== targetId) drag("effect", undefined, "vote_against");
      if (night && role === "v16" && !own) drag("effect", undefined, "host");
      if (night && role === "v19" && !source.actingPoisoned) drag("effect", undefined, "prophecy");
      if (!night && role === "v22" && !getBoyPairedGroup(state, source.id).some(id => sourceHasHistory(state, id, targetId, ["accused", "accused_dog", "accused_next", "accused_next_dog"]))) drag("effect", undefined, "accused_next");
      if (night && role === "f01" && state.nightNumber > 1 && !source.actingPoisoned) drag("effect", undefined, "vote_revoked");
      if (role === "v23") {
        const web = applications.find(a => a.source.playerId === source.id && (a.effect === "webbed" || a.effect === "webbed_dog"));
        if (night ? !web || state.permanentlyDead.has(web.targetId) : mime || !power.spiderDayChangeUsed)
          drag("effect", undefined, state.dogWolfStates[source.id] ? "webbed_dog" : "webbed");
      }
      if (night && role === "m07" && !own && !source.actingPoisoned) {
        const prior = applications.find(a => a.source.playerId === source.id && a.effect === "cursed");
        if (!prior || prior.targetId !== targetId && (state.permanentlyDead.has(prior.targetId) || mime || !power.motherCurseChangeUsed)) drag("effect", undefined, "cursed");
      }
      if (night && role === "v15" && target.acquitted && target.acquittedSourceIds?.includes(source.id)) drag("effect", undefined, "burned");
      if (!night && role === "v15") drag("effect", undefined, "acquitted");
      if (night && role === "a05" && target.redX && !own && !source.actingPoisoned) drag("copy", undefined, "dug_up");
      if (night && role === "m03" && target.huntVictim && target.redX && !source.actingPoisoned && (mime || !power.vampireWolfUsed)) drag("effect", undefined, "werewolf_turned");
      if (night && role === "e03" && target.redX && (mime || power.shamanCharges < CHARGE_POWERS.e03.max) && !source.actingPoisoned
        && replayAttacks(state.gameplay.attacks).successful.some(a => a.targetId === targetId && a.attackKind !== "tetanus")) drag("resurrect", "shaman");
      if (night && role === "l06" && target.redX && !own && !source.actingPoisoned) drag("resurrect");
      if (night && role === "s01" && state.roleAssignments[source.id] === "s01" && !target.lover
        && Object.values(state.playerEffects).filter(f => f.has("lover")).length < 2) drag("relationship", undefined, "lover");
      if (night && role === "as01b" && target.lover && !own && !source.lover && !target.identityProtected && !source.actingPoisoned) drag("relationship", undefined, "lover");
      if (night && role === "m05") {
        const enemies = state.dogWolfStates[source.id]?.enemyPlayerIds ?? world.players.filter(p => p.enemy).map(p => p.id);
        if (!enemies.includes(targetId) && enemies.filter(id => !state.permanentlyDead.has(id)).length < 2) drag("relationship", undefined, state.dogWolfStates[source.id] ? "enemy_dog" : "enemy");
      }
      if (!night && role === "t08" && !own && !target.redX && !state.usedTravellerPowerIds.has(source.id)) drag("relationship");
      if (night && !own && isCopyableRole(target.displayRole) && isCopyableRole(target.abilityRole)) {
        if (role === "a02" && !target.redX && !state.dogWolfStates[source.id]?.ownerPlayerId) drag("relationship", undefined, "owner");
        if (role === "a04" && (state.dogWolfStates[source.id]?.actorIdolUses ?? state.actorIdolUses) < 2
          && !state.dogWolfStates[source.id]?.independentRole && (state.dogWolfStates[source.id] || !state.actorCopiedRole)) drag("copy", undefined, state.dogWolfStates[source.id] ? "idol_dog" : "idol");
      }
      if (night && role === "l02" && !own && !(state.dogWolfStates[source.id]?.adoptiveDadPlayerId
        ?? applications.find(a => a.source.playerId === source.id && a.effect === "adoptive_dad"))) drag("relationship", undefined, "adoptive_dad");
    } else if (isAbilityGhost(target.dead, target.travellerState)) {
      if (!night && role === "v18" && (mime || power.angelCharges < CHARGE_POWERS.v18.max)
        && !pendingAngelTargetIds(state).includes(targetId)) drag("resurrect");
      if (!night && role === "t09" && (state.travellerUses[source.id] ?? 0) < 2) drag("resurrect");
      if (night && role === "t05" && !own && !state.usedTravellerPowerIds.has(source.id) && isCopyableRole(target.displayRole) && isCopyableRole(target.abilityRole)) drag("copy");
    }
  }
  return intents.filter(intent => {
    if (!intent.sourceId || intent.category === "kill" || intent.category === "resurrect") return true;
    return !applications.some(a => a.source.playerId === intent.sourceId && a.selectedTargetId === targetId
      && (intent.category === "poison" && a.effect === "poison" || intent.effect === a.effect));
  });
}
