import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { applyAttack, revertAttackEvent, saveAttacks, sealAttackCommand } from "@/lib/attackState";
import { replayAttacks, type AttackKind, type AttackSource } from "@/lib/attackResolution";
import { collectDeadPower, currentDeath, exilePlayer, finalizeDeaths, identifyDeaths, inheritActorAfterDeath, linkDeathConsequence,
  powerDeathSupport, reconcileDeaths, reconcileLovers, resolveKnightTriggers, resolveTetanus, returnFromDeath, sealDeathCommand } from "@/lib/deathLifecycle";
import { startGameplayCycle } from "@/lib/gameplayActions";
import { advanceDogWolfStateForNight, createDogWolfState } from "@/lib/dogWolf";
import { hasIntrinsicProtection } from "@/lib/immunity";

const source = (id: string, role = "v10"): AttackSource => ({ kind: "player", playerId: id, powerId: `${id}:${role}`, mechanicalRole: role, label: role });
function game() {
  const state = createGMGameState();
  state.roleAssignments = { a: "v07", b: "v07", wolf: "e01", turned: "v01", target: "v01", hunter: "v08", actor: "a04", collector: "t05", robber: "a05" };
  return state;
}
function hit(state: GMGameState, targetId: string, kind: AttackKind = "manual", extra: Partial<Parameters<typeof applyAttack>[1]> = {}) {
  return applyAttack(state, { attackKind: kind, source: source("hunter", "v08"), targetId, selectedTargetId: targetId,
    blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [], ...extra });
}
function finalize(state: GMGameState, ...ids: string[]) { return finalizeDeaths(identifyDeaths(state), ids); }
const correct = (state: GMGameState, id: string) => reconcileDeaths(revertAttackEvent(state, id));
const knightPlayers = [
  { id: "a", seat: 0, werewolf: false, poisoned: false }, { id: "turned", seat: 1, werewolf: true, poisoned: false },
  { id: "wolf", seat: 2, werewolf: true, poisoned: false }, { id: "b", seat: 3, werewolf: false, poisoned: false },
];
const knights = (s: GMGameState) => resolveKnightTriggers(identifyDeaths(s), knightPlayers, id => source(id, "v07"));

describe("death instances and corrections", () => {
  it("keeps red-X night-active until shared finalization and preserves another finalized cause", () => {
    const first = hit(game(), "target");
    expect(first.state.permanentlyDead.has("target")).toBe(false);
    const second = hit(first.state, "target");
    let state = finalize(second.state, "target");
    expect(state.permanentlyDead.has("target")).toBe(true);
    state = correct(state, first.attack.id);
    expect(state.permanentlyDead.has("target")).toBe(true);
    expect(state.playerStatuses.target).toBe("dead");
    state = correct(state, second.attack.id);
    expect(state.permanentlyDead.has("target")).toBe(false);
    expect(state.playerStatuses.target).toBe("alive");
  });

  it("keeps Little Red protected through Hunter red-X, and ends protection at actual death", () => {
    const attack = hit(game(), "hunter");
    expect(hasIntrinsicProtection("group-hunt", "v08b", false, attack.state.roleAssignments, attack.state.permanentlyDead)).toBe(true);
    const dead = finalize(attack.state, "hunter");
    expect(hasIntrinsicProtection("group-hunt", "v08b", false, dead.roleAssignments, dead.permanentlyDead)).toBe(false);
    const corrected = correct(dead, attack.attack.id);
    expect(hasIntrinsicProtection("group-hunt", "v08b", false, corrected.roleAssignments, corrected.permanentlyDead)).toBe(true);
  });

  it("corrects a shield-consuming attempt and its later finalized death", () => {
    const initial = game(); initial.playerEffects.target = new Set(["immunity_onetime"]);
    const shield = hit(initial, "target"), lethal = hit(shield.state, "target");
    const state = correct(finalize(lethal.state, "target"), shield.attack.id);
    expect(state.permanentlyDead.has("target")).toBe(false);
    expect(replayAttacks(state.gameplay.attacks).outcomes[lethal.attack.id]).toBe("prevented");
  });

  it.each(["save", "correction"] as const)("does not recreate a Lover's dependent suicide after %s", mode => {
    const initial = game(); initial.playerEffects.a = new Set(["lover"]); initial.playerEffects.b = new Set(["lover"]);
    const root = hit(initial, "a");
    let state = identifyDeaths(reconcileLovers(identifyDeaths(root.state)));
    expect(state.playerStatuses.b).toBe("dead-this-night");
    state = mode === "save" ? reconcileDeaths(saveAttacks(state, "a", source("shaman", "e03"))) : correct(state, root.attack.id);
    state = reconcileLovers(identifyDeaths(state));
    expect(state.playerStatuses.a).toBe("alive");
    expect(state.playerStatuses.b).toBe("alive");
    expect(reconcileLovers(state).playerStatuses.a).toBe("alive");
  });

  it("keeps Lover suicide supported by another independent attack on the partner", () => {
    const initial = game(); initial.playerEffects.a = new Set(["lover"]); initial.playerEffects.b = new Set(["lover"]);
    const first = hit(initial, "a");
    let state = identifyDeaths(reconcileLovers(identifyDeaths(first.state)));
    const second = hit(state, "a"); state = identifyDeaths(second.state);
    state = correct(state, first.attack.id);
    expect(state.playerStatuses.a).toBe("dead-this-night"); expect(state.playerStatuses.b).toBe("dead-this-night");
    expect(correct(state, second.attack.id).playerStatuses.b).toBe("alive");
  });

  it("retains applicable suicide protection without creating another couple", () => {
    const initial = game(); initial.playerEffects.a = new Set(["lover"]); initial.playerEffects.b = new Set(["lover", "immunity_full"]);
    const state = reconcileLovers(identifyDeaths(hit(initial, "a").state));
    expect(state.playerStatuses.b).toBe("alive");
    expect(state.gameplay.attacks.events.filter(e => e.kind === "attack")).toHaveLength(2);
  });

  it("does not replay an old Lover suicide at a new cycle or after legitimate return", () => {
    const initial = game(); initial.playerEffects.a = new Set(["lover"]); initial.playerEffects.b = new Set(["lover"]);
    let state = finalize(identifyDeaths(reconcileLovers(identifyDeaths(hit(initial, "a").state))), "a", "b");
    state = returnFromDeath(returnFromDeath(state, "a"), "b");
    state = { ...state, nightNumber: 2, gameplay: startGameplayCycle(state.gameplay, 2) };
    state = reconcileLovers(state);
    expect(state.gameplay.attacks.events).toEqual([]);
    expect(state.playerStatuses.b).toBe("alive");
  });

  it("traces independent Knight triggers, including a turned Villager retaining powers", () => {
    const first = hit(game(), "a"); let state = knights(first.state);
    const second = hit(state, "b"); state = knights(second.state);
    expect(state.gameplay.deaths.tetanus.map(t => t.targetId)).toEqual(["turned", "wolf"]);
    state = correct(finalize(state, "a", "b"), first.attack.id);
    expect(state.playerEffects.turned.has("tetanus")).toBe(false);
    expect(state.playerEffects.wolf.has("tetanus")).toBe(true);
  });

  it("preserves another Knight's Tetanus on the same target", () => {
    const first = hit(game(), "a");
    let state = resolveKnightTriggers(identifyDeaths(first.state), knightPlayers.filter(p => p.id !== "turned"), id => source(id, "v07"));
    const second = hit(state, "b");
    state = resolveKnightTriggers(identifyDeaths(second.state), knightPlayers.filter(p => p.id !== "turned"), id => source(id, "v07"));
    state = correct(state, first.attack.id);
    expect(state.gameplay.deaths.tetanus.filter(t => !state.gameplay.deaths.records.find(d => d.id === t.deathId)?.revoked)).toHaveLength(1);
    expect(state.playerEffects.wolf.has("tetanus")).toBe(true);
  });

  it("corrects only Knight-caused clothing and retains independent stains", () => {
    const initial = game(); initial.playerEffects.turned = new Set(["clothes_stained"]);
    const attack = hit(initial, "a");
    let state = resolveKnightTriggers(identifyDeaths(attack.state), knightPlayers, id => source(id, "v07"), () => 0, true);
    expect(state.playerEffects.turned.has("clothes_damaged")).toBe(true);
    state = correct(state, attack.attack.id);
    expect(state.playerEffects.turned).toEqual(new Set(["clothes_stained"]));
  });

  it("keeps Tetanus after legitimate Knight return but corrects its resolved delayed death", () => {
    const attack = hit(game(), "a");
    let state = finalize(knights(attack.state), "a");
    state = returnFromDeath(state, "a");
    expect(resolveTetanus(state).playerStatuses.turned).toBe("dead-this-night");
    state = finalize(resolveTetanus(state), "turned");
    state = correct(state, attack.attack.id);
    expect(state.permanentlyDead.has("turned")).toBe(false);
    expect(state.playerStatuses.turned).toBe("alive");
    expect(state.playerStatuses.a).toBe("alive");
  });

  it("evaluates protection when Tetanus resolves and Shaman cannot remove it", () => {
    let state = finalize(knights(hit(game(), "a").state), "a");
    state = saveAttacks(state, "turned", source("shaman", "e03"));
    expect(state.playerEffects.turned.has("tetanus")).toBe(true);
    state.playerEffects.turned.add("immunity_onetime");
    state = resolveTetanus(state);
    expect(state.playerStatuses.turned).toBe("alive");
    expect(state.playerEffects.turned.has("immunity_onetime")).toBe(false);
    expect(resolveTetanus(state).gameplay.attacks.events).toEqual(state.gameplay.attacks.events);
  });

  it("delays a daytime Knight death until the following day's Tribunal", () => {
    const initial = game(); initial.gameCyclePhase = "day";
    let state = finalize(knights(hit(initial, "a", "execution").state), "a");
    expect(state.gameplay.deaths.tetanus[0].dueNightNumber).toBe(2);
    expect(resolveTetanus(state).playerStatuses.turned).toBeUndefined();
    state = { ...state, nightNumber: 2, gameplay: startGameplayCycle(state.gameplay, 2) };
    expect(resolveTetanus(state).playerStatuses.turned).toBe("dead-this-night");
  });

  it("redirects poisoned execution across the complete living pool and persists its choice", () => {
    const attack = hit(game(), "a", "execution");
    let state = resolveKnightTriggers(identifyDeaths(attack.state), knightPlayers.map(p => p.id === "a" ? { ...p, poisoned: true } : p), id => source(id, "v07"), () => 0);
    expect(state.gameplay.deaths.tetanus[0].targetId).toBe("turned");
    state = decodeGMCheckpoint(JSON.parse(JSON.stringify(encodeGMCheckpoint(state))))!;
    expect(resolveKnightTriggers(state, knightPlayers, id => source(id), () => 0.99).gameplay.deaths.tetanus).toEqual(state.gameplay.deaths.tetanus);
  });

  it("does not invent a Knight target later when none existed at resolution", () => {
    let state = resolveKnightTriggers(identifyDeaths(hit(game(), "a").state), knightPlayers.filter(p => !p.werewolf), id => source(id));
    state = resolveKnightTriggers(state, knightPlayers, id => source(id));
    expect(state.gameplay.deaths.tetanus).toEqual([]);
  });

  it("reuses the same resolved suicide and Knight target when correcting a save", () => {
    const initial = game(); initial.playerEffects.a = new Set(["lover"]); initial.playerEffects.b = new Set(["lover"]);
    const attack = hit(initial, "a");
    const before = knights(attack.state);
    let state = identifyDeaths(reconcileLovers(before));
    const suicide = state.gameplay.attacks.events.find(e => e.kind === "attack" && e.attackKind === "suicide")!;
    state = reconcileDeaths(saveAttacks(state, "a", source("shaman", "e03")));
    const save = state.gameplay.attacks.events.find(e => e.kind === "save")!;
    expect(state.playerStatuses.b).toBe("alive");
    state = correct(state, save.id);
    expect(state.playerStatuses.b).toBe("dead-this-night");
    expect(state.gameplay.attacks.events.find(e => e.id === suicide.id)?.reverted).toBe(false);
    expect(state.gameplay.deaths.tetanus).toEqual(before.gameplay.deaths.tetanus);
    expect(state.playerEffects.turned.has("tetanus")).toBe(true);
  });

  it("keeps a single life-ending instance when a saved Knight is attacked again", () => {
    const first = hit(game(), "a"); const before = knights(first.state);
    let state = reconcileDeaths(saveAttacks(before, "a", source("shaman", "e03")));
    state = knights(hit(state, "a").state);
    expect(state.gameplay.deaths.records.filter(d => d.playerId === "a")).toHaveLength(1);
    expect(state.gameplay.deaths.tetanus).toEqual(before.gameplay.deaths.tetanus);
    expect(state.playerEffects.turned.has("tetanus")).toBe(true);
  });

  it("removes unsupported Hunter and Colossus retaliation, costs and logs while retaining independent attacks", () => {
    const root = hit(game(), "hunter", "group-hunt");
    let state = finalize(root.state, "hunter");
    const death = currentDeath(state, "hunter")!;
    const shot = hit(state, "target", "individual", { deathIds: [death.id] }); state = shot.state;
    state = sealAttackCommand(root.state, state);
    const unrelated = hit(state, "target"); state = unrelated.state;
    state = correct(state, root.attack.id);
    expect(state.gameplay.attacks.events.find(e => e.id === shot.attack.id)?.reverted).toBe(true);
    expect(state.gameLogEvents.some(e => e.actionId === shot.attack.id)).toBe(false);
    expect(state.playerStatuses.target).toBe("dead-this-night");
    const pack = hit(game(), "a", "group-hunt");
    const colossus = hit(pack.state, "target", "individual", { dependencyIds: [pack.attack.id] });
    expect(correct(colossus.state, pack.attack.id).playerStatuses.target).toBe("alive");
  });

  it("withdraws Cub, Astronomer and Fortune Teller consequences only when their support is removed", () => {
    const initial = game(); initial.roleAssignments.a = "m08"; initial.roleAssignments.b = "l05";
    const cub = hit(initial, "a"), astronomer = hit(cub.state, "b");
    let state = finalize(astronomer.state, "a", "b");
    state = { ...state, lastNightDeadPlayerIds: ["a", "b"], cubSecondHunt: true, astronomerBlocksWerewolvesTonight: true };
    state = correct(state, cub.attack.id);
    expect(state.cubSecondHunt).toBe(false); expect(state.astronomerBlocksWerewolvesTonight).toBe(true);
    expect(state.lastNightDeadPlayerIds).toEqual(["b"]);
    state = returnFromDeath(state, "b");
    expect(state.lastNightDeadPlayerIds).toEqual(["b"]);
    expect(correct(state, astronomer.attack.id).astronomerBlocksWerewolvesTonight).toBe(false);
  });

  it("allows Actor inheritance only after permanent death and preserves Dog owner with fresh uses", () => {
    const initial = game(); initial.roleAssignments.a = "a02"; initial.dogWolfStates.a = createDogWolfState("wolf"); initial.dogWolfStates.a.powerState.paranoidCharges = 2;
    const attack = hit(initial, "a");
    expect(inheritActorAfterDeath(identifyDeaths(attack.state), "actor", "a", initial.roleAssignments).actorCopiedRole).toBeNull();
    let state = inheritActorAfterDeath(finalize(attack.state, "a"), "actor", "a", initial.roleAssignments);
    expect(state.actorCopiedRole).toBe("a02"); expect(state.dogWolfStates.actor.ownerPlayerId).toBe("wolf");
    expect(state.dogWolfStates.actor.powerState.paranoidCharges).toBe(0);
    state = correct(state, attack.attack.id);
    expect(state.actorCopiedRole).toBeNull(); expect(state.dogWolfStates.actor).toBeUndefined();
  });

  it("corrects Collector acquisition and attacks without refunding unrelated uses", () => {
    const initial = game(); initial.roleAssignments.a = "a02"; initial.dogWolfStates.a = createDogWolfState("wolf"); initial.dogWolfStates.a.powerState.paranoidCharges = 2;
    const attack = hit(initial, "a");
    let state = collectDeadPower(finalize(attack.state, "a"), "collector", "a", "a02");
    expect(state.dogWolfStates.collector.ownerPlayerId).toBe("wolf"); expect(state.dogWolfStates.collector.powerState.paranoidCharges).toBe(0);
    state.usedTravellerPowerIds.add("other");
    state = hit(state, "target", "individual", { requiredDeathIds: powerDeathSupport(state, "collector") }).state;
    state = correct(state, attack.attack.id);
    expect(state.collectorCopies.collector).toBeUndefined(); expect(state.usedTravellerPowerIds.has("collector")).toBe(false);
    expect(state.usedTravellerPowerIds.has("other")).toBe(true); expect(state.playerStatuses.target).toBe("alive");
  });

  it("ends copied access on legitimate source return, preserving activation use and real death consequences", () => {
    const initial = game(); initial.playerEffects.a = new Set(["idol"]);
    const attack = hit(initial, "a");
    let state = knights(attack.state);
    state = inheritActorAfterDeath(finalize(state, "a"), "actor", "a", initial.roleAssignments);
    state = collectDeadPower(state, "collector", "a", "v07");
    state.playerEffects.target = new Set(["burned"]);
    state = returnFromDeath(state, "a");
    expect(state.actorCopiedRole).toBeNull(); expect(state.collectorCopies.collector).toBeUndefined();
    expect(state.usedTravellerPowerIds.has("collector")).toBe(true);
    expect(state.playerEffects.target.has("burned")).toBe(true); expect(state.playerEffects.turned.has("tetanus")).toBe(true);
    expect(state.gameplay.deaths.records[0].revoked).toBe(false);
  });

  it.each(["m05", "l02", "s01", "l04"] as const)("inherits %s through the same death contract without replacing established relationships", role => {
    const initial = game(); initial.roleAssignments.a = role;
    initial.playerEffects.b = new Set(["enemy", "adoptive_dad", "lover"]); initial.playerEffects.target = new Set(["lover"]);
    const attack = hit(initial, "a");
    const state = inheritActorAfterDeath(finalize(attack.state, "a"), "actor", "a", initial.roleAssignments);
    expect(state.actorCopiedRole).toBe(role); expect(state.actorPowerState.cupidCharges).toBe(0);
    expect(state.playerEffects.b).toEqual(initial.playerEffects.b); expect(state.playerEffects.target).toEqual(initial.playerEffects.target);
    expect(correct(state, attack.attack.id).actorCopiedRole).toBeNull();
  });

  it("preserves the real Grave Robber exchange on resurrection, and undoes only an erroneous exchange", () => {
    const attack = hit(game(), "target"); const before = finalize(attack.state, "target");
    const state = sealDeathCommand(before, linkDeathConsequence(before, { ...before, roleAssignments: { ...before.roleAssignments, robber: "v01", target: "a05" } }, [currentDeath(before, "target")!.id], "grave-exchange"), () => null);
    expect(state.gameLogEvents.map(e => e.actorRole)).toEqual(["a05", "a05"]);
    expect(returnFromDeath(state, "target").roleAssignments.target).toBe("a05");
    const corrected = correct(state, attack.attack.id);
    expect(corrected.roleAssignments.robber).toBe("a05"); expect(corrected.roleAssignments.target).toBe("v01");
    expect(corrected.gameLogEvents).toEqual([]);
    const changed = { ...state, roleAssignments: { ...state.roleAssignments, target: "e01" as const } };
    expect(correct(changed, attack.attack.id).gameplay.deaths.corrections).toHaveLength(1);
    expect(correct(changed, attack.attack.id).roleAssignments.target).toBe("e01");
  });

  it("restores disabled Monkey power when its Grave Robber exchange was erroneous", () => {
    const initial = game(); initial.roleAssignments.target = "v26"; initial.monkeyDisabled = true;
    const attack = hit(initial, "target"); const before = finalize(attack.state, "target");
    let state = linkDeathConsequence(before, { ...before, monkeyDisabled: false,
      roleAssignments: { ...before.roleAssignments, robber: "v26", target: "a05" } }, [currentDeath(before, "target")!.id], "grave-exchange");
    state = decodeGMCheckpoint(JSON.parse(JSON.stringify(encodeGMCheckpoint(state))))!;
    expect(correct(state, attack.attack.id).monkeyDisabled).toBe(true);
  });

  it("does not resurrect expired grave-selection markers when correcting an exchange after dawn", () => {
    const initial = game(); initial.playerEffects.target = new Set(["dug_up_mime"]);
    const attack = hit(initial, "target"); const before = finalize(attack.state, "target");
    const swapped = linkDeathConsequence(before, { ...before, playerEffects: { ...before.playerEffects, target: new Set() } },
      [currentDeath(before, "target")!.id], "grave-exchange");
    expect(correct({ ...swapped, gameCyclePhase: "day" }, attack.attack.id).playerEffects.target.has("dug_up_mime")).toBe(false);
  });

  it("retains legitimate revival logs and removes erroneous dependent logs without artificial resurrection", () => {
    const attack = hit(game(), "a"); const dead = finalize(attack.state, "a");
    const returned = sealDeathCommand(dead, returnFromDeath(dead, "a"), () => null);
    expect(returned.gameLogEvents.map(e => e.action)).toEqual(["resurrect"]);
    expect(correct(returned, attack.attack.id).gameLogEvents).toEqual([]);
    expect(sealDeathCommand(dead, correct(dead, attack.attack.id), () => null).gameLogEvents).toEqual([]);
  });

  it("commits Actor and Dog inheritance logs once while the next night closes the old correction window", () => {
    const initial = game(); initial.playerEffects.a = new Set(["idol"]); initial.roleAssignments.dog = "a02";
    initial.dogWolfStates.dog = { ...createDogWolfState(), actorModeActive: true, actorIdolPlayerId: "a" };
    const before = finalize(hit(initial, "a").state, "a");
    let state = inheritActorAfterDeath(before, "actor", "a", before.roleAssignments);
    state = { ...state, dogWolfStates: { ...state.dogWolfStates,
      dog: advanceDogWolfStateForNight(state.dogWolfStates.dog, state.roleAssignments, state.permanentlyDead, null) },
      nightNumber: 2, gameplay: startGameplayCycle(state.gameplay, 2) };
    state = sealDeathCommand(before, state, () => null);
    expect(state.gameLogEvents.map(e => e.actorRole)).toEqual(["a04", "a02"]);
    expect(sealDeathCommand(state, state, () => null).gameLogEvents).toEqual(state.gameLogEvents);
    expect(state.gameLogEvents.every(e => e.action === "role_change")).toBe(true);
  });

  it("keeps exile separate from direct permanent death triggers and rejects old-cycle rollback", () => {
    expect(knights(exilePlayer(game(), "a")).gameplay.deaths.records).toEqual([]);
    const attack = hit(game(), "a", "permanent"); let state = finalize(knights(attack.state), "a");
    state = { ...state, nightNumber: 2, gameplay: startGameplayCycle(state.gameplay, 2) };
    expect(correct(state, attack.attack.id).permanentlyDead.has("a")).toBe(true);
    expect(resolveTetanus(state).playerStatuses.turned).toBe("dead-this-night");
    const nextDawn = finalizeDeaths(state, []);
    expect(nextDawn.gameplay.attacks.finalizedIds).toEqual([]);
    expect(decodeGMCheckpoint(JSON.parse(JSON.stringify(encodeGMCheckpoint(nextDawn))))).toEqual(nextDawn);
  });

  it("rejects self-supporting death dependencies and inconsistent automatic withdrawals", () => {
    const attack = hit(game(), "a"); const state = identifyDeaths(attack.state);
    const wire = JSON.parse(JSON.stringify(encodeGMCheckpoint(state)));
    wire.state.gameplay.attacks.events[0].deathIds = [state.gameplay.deaths.records[0].id];
    expect(decodeGMCheckpoint(wire)).toBeNull();
    delete wire.state.gameplay.attacks.events[0].deathIds;
    wire.state.gameplay.attacks.events[0].unsupported = true;
    expect(decodeGMCheckpoint(wire)).toBeNull();
  });
});
