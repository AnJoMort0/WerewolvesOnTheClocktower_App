import type { GMGameState } from "./gmGameState";
import type { PhoneWorld, PhoneSession } from "./phoneActions";
import { powerRoles, readPowerState } from "./powerUsage";
import { observedActors } from "./observations";
import { resolveObjectives, objectiveRole } from "./objectives";
import { EVIL_ROLES } from "./roles";
import { WASHERWOMAN_CLOTHES } from "./washerwoman";
import { hasPhoneInformation, reconcilePhoneInformation, phoneInformationInputs } from "./phoneActions";
import { resolveEyeInformation, revertEyeInformation } from "./informationResolution";
import { writePowerState } from "./powerUsage";
import { revertPhoneAction } from "./phoneActionCorrection";
import { applyAttack, revertAttackEvent, makeAttackObservations, seerTargets } from "./attackState";
import { effectSource, revertSourceEffect, projectSourceEffects } from "./sourceEffects";
import { retainedPowerPlayers } from "./gmPlayerActionSync";
import { reconcileDeaths } from "./deathLifecycle";
import { findInformation, captureInformationConditions, reconcileInformationConditions, type InformationConditions } from "./information";
import { drunkardMechanicPlayers } from "./drunkard";
import { isPlayerActingPoisonedWithButler, resolveButlerAssistance } from "./butler";
import { activeDisguiseTargetId, disguisedCardForPlayer } from "./disguiser";

export function reconcileCurrentInformation(before: GMGameState, after: GMGameState, base: PhoneWorld,
  logDetail?: (session: PhoneSession) => string | undefined): GMGameState {
  if (before.gameplay.cycle.id !== after.gameplay.cycle.id) return after;
  let next = after;
  for (const result of after.informationResults) {
    if (result.cycleId !== after.gameplay.cycle.id) continue;
    const withdrawnHunt = result.role === "m02" && seerTargets(before).has(result.targetIds[0])
      && !seerTargets(next).has(result.targetIds[0]) && !next.permanentlyDead.has(result.targetIds[0]);
    if (withdrawnHunt || result.requiredDeathIds.some(id => next.gameplay.deaths.records.some(d => d.id === id && d.revoked))
      || result.actionIds?.some(id => [...next.sourceEffects.applications, ...next.gameplay.attacks.events].some(a => a.id === id && a.reverted))) {
      next = revertEyeInformation(next, result.id);
      continue;
    }
    if (after.gameCyclePhase !== "night" || !before.informationResults.some(r => r.id === result.id)) continue;
    if (findInformation(next, result.receiverId, result.role)?.id !== result.id
      || result.role !== "a03" && powerRoles(next, retainedPowerPlayers(next))[result.receiverId] !== result.role) continue;
    const world = informationWorld(next, base);
    const conditions = reconcileInformationConditions(before, next, result.conditions);
    next = resolveEyeInformation(next, result.receiverId, result.role, {
      players: world.players, abilities: powerRoles(next, retainedPowerPlayers(next)), illusions: new Set(world.players.filter(p => p.illusion).map(p => p.id)),
      poisoned: !!world.players.find(p => p.id === result.receiverId)?.actingPoisoned,
      conditions,
    });
    // Reconciliation is not a reopen command.
    next = { ...next, informationResults: next.informationResults.map(r => r.id === result.id ? { ...r, visible: result.visible } : r) };
  }
  if (after.gameCyclePhase !== "night") return next;
  for (const [key, session] of Object.entries(next.phoneSessions)) {
    if (!hasPhoneInformation(session)) continue;
    let world = phoneResultWorld(before, next, session, base);
    const old = Object.values(before.phoneSessions).find(s => s.id === session.id && hasPhoneInformation(s));
    const priorWorld = old ? phoneResultWorld(before, before, old, base) : world;
    const captured = old ? old.conditions : session.sourcePlayerId ? captureInformationConditions(next, session.sourcePlayerId,
      !!priorWorld.players.find(p => p.id === session.sourcePlayerId)?.actingPoisoned, new Set(priorWorld.players.filter(p => p.illusion).map(p => p.id))) : undefined;
    if (!captured) throw new Error("The resolved phone information is missing its conditions.");
    const conditions = old ? reconcileInformationConditions(before, next, captured) : captured;
    world = applyInformationConditions(next, world, conditions);
    const initialInputs = !old ? phoneInformationInputs(session, world) : null;
    const reconciled = reconcilePhoneInformation(initialInputs === null ? session : { ...session, informationInputs: initialInputs }, world);
    if (!reconciled) { next = revertPhoneAction(next, session.id); continue; }
    const revised = conditions ? { ...reconciled, conditions } : reconciled;
    if (revised.resultRevision !== session.resultRevision && session.sourcePlayerId
      && (session.allocationId ?? null) === (next.powerAllocationIds[session.sourcePlayerId] ?? null)) {
      const role = powerRoles(next, retainedPowerPlayers(next))[session.sourcePlayerId];
      if (revised.santaReveal && revised.santaReveal.effect !== session.santaReveal?.effect) {
        const apps = next.sourceEffects.applications.filter(a => session.actionIds?.includes(a.id) && a.source.mechanicalRole === "x01" && !a.reverted);
        const delta = Number(revised.santaReveal.effect === "coal") - Number(session.santaReveal?.effect === "coal");
        const charges = readPowerState(next, session.sourcePlayerId).santaCoalCharges;
        const mime = next.roleAssignments[session.sourcePlayerId] === "a03";
        if (!mime) next = writePowerState(next, session.sourcePlayerId, { santaCoalCharges: Math.max(0, charges + delta) });
        const playerEffects = { ...next.playerEffects };
        for (const app of apps) { const effects = new Set(playerEffects[app.targetId]); effects.delete(app.effect as import("./effects").StatusEffect); playerEffects[app.targetId] = effects; }
        next = { ...next, playerEffects };
        next = projectSourceEffects({ ...next, sourceEffects: { ...next.sourceEffects, applications: next.sourceEffects.applications.map(a => apps.includes(a) ? { ...a, effect: revised.santaReveal!.effect,
          costs: stateSantaCosts(a.costs, !mime && revised.santaReveal!.effect === "coal", charges) } : a) } });
        next = { ...next, gameLogEvents: next.gameLogEvents.map(l => session.logIds?.includes(l.id) && l.action === "effect_add" ? { ...l, effect: revised.santaReveal!.effect } : l) };
      }
      if (revised.monkeyReveal && role === "v26") next = writePowerState(next, session.sourcePlayerId, { monkeyDisabled: (next.nightNumber > 1) && revised.monkeyReveal.evil });
      if (revised.foxReveal && role === "v04") next = writePowerState(next, session.sourcePlayerId, { foxDisabled: revised.foxReveal.foxRanAway });
      if (revised.gamblerReveal && revised.gamblerReveal.correct !== session.gamblerReveal?.correct) {
        for (const id of session.actionIds ?? []) next = revertAttackEvent(next, id);
        revised.actionIds = (session.actionIds ?? []).filter(id => !next.gameplay.attacks.events.some(a => a.id === id));
        next = reconcileDeaths(next);
        if (!revised.gamblerReveal.correct && !next.permanentlyDead.has(session.sourcePlayerId)) {
          const source = { ...effectSource(next, session.sourcePlayerId, "t02"), label: "t02-suicide" };
          const attack = applyAttack(next, { source, targetId: session.sourcePlayerId, selectedTargetId: session.sourcePlayerId,
            attackKind: "suicide", blocked: false, intrinsicProtection: false, bypassProtection: false,
            observations: makeAttackObservations(session.sourcePlayerId, source, "suicide") });
          next = attack.state;
          revised.actionIds = [...(revised.actionIds ?? []), attack.attack.id];
        }
      }
    }
    const detail = revised.resultRevision !== session.resultRevision ? logDetail?.(revised) : undefined;
    next = { ...next, phoneSessions: { ...next.phoneSessions, [key]: revised },
      gameLogEvents: detail === undefined ? next.gameLogEvents : next.gameLogEvents.map(l => session.logIds?.includes(l.id) && (l.action === "role_action" || l.action === "traveller_power") ? { ...l, detail } : l) };
  }
  return next;
}

function applyInformationConditions(state: GMGameState, world: PhoneWorld, conditions: InformationConditions): PhoneWorld {
  const abilities = powerRoles(state, retainedPowerPlayers(state));
  return { ...world, players: world.players.map(player => ({ ...player,
    ...(player.id === conditions.receiverId ? { actingPoisoned: conditions.poisoned } : {}),
    illusion: !!conditions.illusionIds[player.id]?.length,
    ...(conditions.disguise !== undefined ? {
      disguisedRole: disguisedCardForPlayer(state, player.id, state.roleAssignments[player.id], abilities, conditions.disguise) ?? undefined,
      disguisedTargetPlayerId: conditions.disguise?.targetPlayerId,
    } : {}),
  })) };
}

/** Read Gypsy's answer before its own transfer, preserving that legitimate effect. */
function phoneResultWorld(before: GMGameState, state: GMGameState, session: PhoneSession, base: PhoneWorld): PhoneWorld {
  let input = state;
  if (session.gypsyReveal) for (const transfer of state.sourceEffects.transfers) {
    if (session.actionIds?.includes(transfer.id) || !Object.values(before.phoneSessions).some(s => s.id === session.id && s.gypsyReveal)
      && !before.sourceEffects.transfers.some(t => t.id === transfer.id) && transfer.source.playerId === session.sourcePlayerId) input = revertSourceEffect(input, transfer.id);
  }
  return informationWorld(input, base);
}

/** Refresh information inputs from the staged checkpoint, never a React render behind it. */
export function informationWorld(state: GMGameState, world: PhoneWorld): PhoneWorld {
  const abilities = powerRoles(state, retainedPowerPlayers(state)), actors = observedActors(state);
  const objectives = resolveObjectives(state, world.players.map(p => ({ id: p.id, traveller_alignment: p.travellerAlignment })));
  const poison = new Set(Object.values(state.poisonTargetsBySource));
  const illusions = new Set(Object.values(state.illusionTargetsBySource));
  const drunkards = drunkardMechanicPlayers(state);
  const butler = resolveButlerAssistance(state, world.players.map(p => ({
    id: p.id, seat_position: p.seat_position,
    traveller_alignment: p.travellerAlignment, traveller_state: p.travellerState,
  })));
  const disguiseTargetId = activeDisguiseTargetId(state) ?? undefined;
  return { ...world, nightNumber: state.nightNumber, players: world.players.map(player => {
    const id = player.id, effects = state.playerEffects[id], power = readPowerState(state, id);
    const role = objectives[id] ? objectiveRole(objectives[id]) ?? undefined : player.objectiveRole;
    return { ...player, displayRole: state.roleAssignments[id],
      disguisedRole: disguisedCardForPlayer(state, id, state.roleAssignments[id], abilities) ?? undefined,
      disguisedTargetPlayerId: disguiseTargetId,
      abilityRole: abilities[id], objectiveRole: role, effectiveObjective: objectives[id],
      werewolfTurned: !!effects?.has("werewolf_turned"), villagerAligned: !!effects?.has("villager_aligned"),
      lover: !!effects?.has("lover"),
      dead: state.permanentlyDead.has(id) || state.playerStatuses[id] === "dead", redX: state.playerStatuses[id] === "dead-this-night",
      poisoned: poison.has(id), actingPoisoned: isPlayerActingPoisonedWithButler(id, drunkards, poison, butler), illusion: illusions.has(id),
      evil: !effects?.has("villager_aligned") && (!!effects?.has("evil_being") || !!role && EVIL_ROLES.includes(role)),
      actedTonight: actors.has(id), clothing: WASHERWOMAN_CLOTHES.filter(effect => effects?.has(effect)),
      santaCoalCharges: power.santaCoalCharges, shepherdCharges: power.shepherdCharges,
      foxDisabled: power.foxDisabled, monkeyDisabled: power.monkeyDisabled };
  }) };
}

function stateSantaCosts(costs: import("./sourceEffects").EffectApplication["costs"], coal: boolean, before: number): import("./sourceEffects").EffectApplication["costs"] {
  const old = costs.find(c => c.field === "santaCoalCharges");
  return [...costs.filter(c => c.field !== "santaCoalCharges"), ...(coal ? [{ field: "santaCoalCharges" as const, before: old?.before ?? before, after: Number(old?.before ?? before) + 1 }] : [])];
}
