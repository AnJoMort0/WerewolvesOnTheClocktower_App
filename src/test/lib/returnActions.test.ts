import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { applyAttack, revertAttackEvent, sealAttackCommand } from "@/lib/attackState";
import { finalizeDeaths, returnFromDeath, currentDeath, collectDeadPower, inheritActorAfterDeath, reconcileDeaths, reconcileLovers, settleGraveExchanges, brotherRescueTargets, linkDeathConsequence } from "@/lib/deathLifecycle";
import { queueAngelReturn, resolveAngelReturns, convertVampireTarget, conversionDisablesPower, setConversionRetention, revertReturnAction, reconcileReturnActions } from "@/lib/returnActions";
import { readPowerState, writePowerState, resetPowerUses, powerRoles } from "@/lib/powerUsage";
import { createDogWolfState } from "@/lib/dogWolf";
import { applySourceEffect, effectSource, projectSourceEffects, sealSourceEffects, revertSourceEffect, expireSourceEffects } from "@/lib/sourceEffects";
import { startGameplayCycle } from "@/lib/gameplayActions";
import { parsePlayerCharacterMetadata } from "@/lib/playerCharacter";
import { projectGMCharacters } from "@/lib/gmRosterProjection";
import type { RoleId } from "@/lib/roles";

function game() {
  const state = createGMGameState();
  state.roleAssignments = { angel: "v18", vampire: "m03", actor: "a04", dog: "a02", collector: "t05", drunk: "a01", mime: "a03", target: "v13", other: "v14", wolf: "e01" };
  return state;
}
const attack = (s: GMGameState, id: string, hunt = false, override = false) => applyAttack(s, {
  attackKind: hunt ? "group-hunt" : "manual", source: { kind: "pack", playerId: null, powerId: "pack", mechanicalRole: "e01", label: "e01" },
  targetId: id, selectedTargetId: id, blocked: false, intrinsicProtection: false, bypassProtection: override, observations: [],
});
const kill = (s: GMGameState, id: string) => finalizeDeaths(attack(s, id).state, [id]);
const recover = (s: GMGameState) => {
  const restored = decodeGMCheckpoint(encodeGMCheckpoint(s)); expect(restored).not.toBeNull(); return restored!;
};

describe("legitimate allocations", () => {
  it.each([ ["v13", "judgeCharges", 2], ["v14", "accuserCharges", 2], ["v04", "foxDisabled", true], ["v26", "monkeyDisabled", true] ] as const)("replenishes %s once; correcting its red-X/death never allocates", (role, field, value) => {
    let s = game(); s.roleAssignments.target = role; Object.assign(s, { [field]: value });
    const pending = attack(s, "target");
    expect(reconcileDeaths(revertAttackEvent(pending.state, pending.attack.id))[field]).toBe(value);
    const dead = finalizeDeaths(pending.state, ["target"]);
    expect(reconcileDeaths(revertAttackEvent(dead, pending.attack.id))[field]).toBe(value);
    s = recover(returnFromDeath(dead, "target"));
    expect(s[field]).toBe(typeof value === "boolean" ? false : 0);
    Object.assign(s, { [field]: value });
    expect(returnFromDeath(s, "target")).toBe(s);
  });

  it("restores a burned Lover alone, preserving turn, relationship, objective and original death", () => {
    let s = game(); s.playerEffects.target = new Set(["lover", "werewolf_turned"]); s.playerEffects.other = new Set(["lover"]);
    s.alignmentOverrides.target = "s02"; s.objectiveSupportTargets.target = "wolf";
    s = applySourceEffect(s, { source: effectSource(s, "angel", "v15"), targetId: "target", effect: "burned" });
    s = kill(kill(s, "target"), "other"); const original = currentDeath(s, "target")!.id;
    s = projectSourceEffects(returnFromDeath(s, "target"));
    expect(s.permanentlyDead.has("other")).toBe(true);
    expect(s.playerEffects.target).toEqual(new Set(["lover", "werewolf_turned", "clothes_charred"]));
    expect(s.alignmentOverrides.target).toBe("s02"); expect(s.clothesPersistentCharredPlayerIds.has("target")).toBe(true);
    expect(s.gameplay.deaths.records.find(d => d.id === original)?.returned).toBe(true);
    expect(reconcileLovers(s).playerStatuses.target).toBe("alive");
  });

  it.each(["actor", "dog", "collector", "drunk", "mime"])("renews %s's independent allocation without touching the original", id => {
    let s = game(); s.judgeCharges = 2;
    if (id === "actor") { s.actorCopiedRole = "v13"; s.actorPowerState.judgeCharges = 2; }
    if (id === "dog") { s.dogWolfStates.dog = createDogWolfState("target"); s.dogWolfStates.dog.powerState.judgeCharges = 2; }
    if (id === "collector") s.collectorCopies.collector = { id: "copy", role: "v13", playerId: "other", expiresAfterNight: 3, powerState: { ...s.actorPowerState, judgeCharges: 2 } };
    if (id === "drunk") { s.drunkardReplacementRole = "v13"; s.drunkardPowerState.judgeCharges = 2; }
    if (id === "mime") { s.mimeMechanicalRole = "v13"; s.mimeCopiedRole = "v13"; s.mimePowerState.judgeCharges = 2; }
    s = recover(returnFromDeath(kill(s, id), id));
    expect(readPowerState(s, id).judgeCharges).toBe(0); expect(s.judgeCharges).toBe(2);
  });

  it.each(["t01", "t03", "t05", "t08", "t09", "a04", "v27"] as RoleId[])("renews %s's own finite tracking", role => {
    let s = game(); s.roleAssignments.target = role; s.actorIdolUses = 2;
    s.travellerUses.target = 2; s.usedTravellerPowerIds.add("target"); s.colossusUsedPlayerIds.add("target");
    s.usedTravellerPowerIds.add("collector"); s = returnFromDeath(kill(s, "target"), "target");
    expect(s.travellerUses.target).toBe(0);
    expect(s.usedTravellerPowerIds.has("target")).toBe(false); expect(s.colossusUsedPlayerIds.has("target")).toBe(false);
    expect(s.usedTravellerPowerIds.has("collector")).toBe(true); if (role === "a04") expect(s.actorIdolUses).toBe(0);
  });

  it("does not refund old attack or shield costs into a revived source's new allocation", () => {
    const initial = game(); initial.roleAssignments.actor = "v10";
    let s = applyAttack(initial, { attackKind: "individual", source: effectSource(initial, "actor", "v10"),
      targetId: "target", selectedTargetId: "target", blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] }).state;
    s = sealAttackCommand(initial, { ...s, paranoidCharges: 1 }); const id = s.gameplay.attacks.events[0].id;
    s = returnFromDeath(kill(s, "actor"), "actor"); s.paranoidCharges = 1;
    expect(revertAttackEvent(s, id).paranoidCharges).toBe(1);
    const before = game(); before.roleAssignments.vampire = "m01";
    s = applySourceEffect(before, { source: effectSource(before, "vampire", "m01"), targetId: "vampire", effect: "immunity_full" });
    s = sealSourceEffects(before, { ...s, bigBadWolfCharges: 1 }, () => null);
    s = returnFromDeath(finalizeDeaths(attack(s, "vampire", false, true).state, ["vampire"]), "vampire"); s.bigBadWolfCharges = 1;
    expect(revertSourceEffect(s, s.sourceEffects.applications[0].id).bigBadWolfCharges).toBe(1);
  });
});

describe("approved return actions", () => {
  it("queues once, recovers approval, remains Ghost in the day, returns at next night once", () => {
    let s = kill(game(), "target"); s.judgeCharges = 2; s.gameCyclePhase = "day";
    const input = { actorId: "angel", targetId: "target", selectedTargetId: "target", requestId: "request" };
    s = recover(queueAngelReturn(s, input));
    expect(s.permanentlyDead.has("target")).toBe(true); expect(s.angelCharges).toBe(1);
    expect(queueAngelReturn(s, input)).toBe(s); expect(resolveAngelReturns(s, 1)).toBe(s);
    s = recover(resolveAngelReturns(s, 2));
    expect(s.permanentlyDead.has("target")).toBe(false); expect(s.judgeCharges).toBe(0);
    s.judgeCharges = 1; expect(resolveAngelReturns(s, 2)).toBe(s); expect(s.judgeCharges).toBe(1);
    expect(s.returnActions[0]).toMatchObject({ completed: true });
  });

  it("reverts only its own queued use; does not refund an allocation after source revival", () => {
    let s = queueAngelReturn(kill(game(), "target"), { actorId: "angel", targetId: "target", selectedTargetId: "target" });
    const id = s.returnActions[0].id;
    expect(revertReturnAction(s, id).angelCharges).toBe(0);
    s = returnFromDeath(kill(s, "angel"), "angel"); s.angelCharges = 1;
    expect(revertReturnAction(s, id).angelCharges).toBe(1);
  });

  it("keeps independent stains on approval correction and expires the queued stain at dawn", () => {
    let s = kill(game(), "target"); s.gameCyclePhase = "day";
    s.playerEffects.angel = new Set(["clothes_stained"]);
    s = queueAngelReturn(s, { actorId: "angel", targetId: "target", selectedTargetId: "target", stained: true });
    expect(revertReturnAction(s, s.returnActions[0].id).playerEffects.angel.has("clothes_stained")).toBe(true);
    let clean = kill(game(), "target"); clean.gameCyclePhase = "day";
    clean = queueAngelReturn(clean, { actorId: "angel", targetId: "target", selectedTargetId: "target", stained: true });
    expect(clean.playerEffects.angel.has("clothes_stained")).toBe(true);
    clean = { ...clean, nightNumber: 2, gameCyclePhase: "night", gameplay: startGameplayCycle(clean.gameplay, 2) };
    expect(expireSourceEffects(clean, "dawn", 2).playerEffects.angel.has("clothes_stained")).toBe(false);
  });

  it("retains Mime's exception to spending copied limited uses", () => {
    let s = kill(game(), "target"); s.mimeMechanicalRole = "v18";
    s = queueAngelReturn(s, { actorId: "mime", targetId: "target", selectedTargetId: "target" });
    expect(s.mimePowerState.angelCharges).toBe(0);
    s = game(); s.mimeMechanicalRole = "m03";
    s = convertVampireTarget(attack(s, "target", true).state, "mime", "target");
    s = convertVampireTarget(attack(s, "other", true).state, "mime", "other");
    expect(s.mimePowerState.vampireWolfUsed).toBe(false); expect(s.returnActions).toHaveLength(2);
  });

  it("does not resurrect a different life when the queued target returns and dies again", () => {
    let s = queueAngelReturn(kill(game(), "target"), { actorId: "angel", targetId: "target", selectedTargetId: "target" });
    s = kill(returnFromDeath(s, "target"), "target");
    expect(resolveAngelReturns(s, 2).permanentlyDead.has("target")).toBe(true);
  });

  it("withdraws an approval supported only by an erroneous death, with its own use refund", () => {
    const hit = attack(game(), "target");
    let s = queueAngelReturn(finalizeDeaths(hit.state, ["target"]), { actorId: "angel", targetId: "target", selectedTargetId: "target" });
    s = reconcileReturnActions(reconcileDeaths(revertAttackEvent(s, hit.attack.id)));
    expect(s.returnActions[0].reverted).toBe(true); expect(s.angelCharges).toBe(0);
    expect(resolveAngelReturns(s, 2)).toBe(s);
  });

  it("withdraws only the conversion whose pack attack was corrected", () => {
    const first = attack(game(), "target", true);
    let s = game(); s.actorCopiedRole = "m03";
    s = { ...first.state, actorCopiedRole: "m03" }; s = attack(s, "other", true).state;
    s = convertVampireTarget(s, "vampire", "target"); s = convertVampireTarget(s, "actor", "other");
    s = reconcileReturnActions(reconcileDeaths(revertAttackEvent(s, first.attack.id)));
    expect(s.returnActions.map(a => a.reverted)).toEqual([true, false]);
    expect(s.playerEffects.other.has("werewolf_turned")).toBe(true); expect(s.vampireWolfUsed).toBe(false);
  });

  it("rejects malformed revival/retention records at recovery while keeping opaque storage independent", () => {
    const s = queueAngelReturn(kill(game(), "target"), { actorId: "angel", targetId: "target", selectedTargetId: "target" });
    const wire = JSON.parse(JSON.stringify(encodeGMCheckpoint(s)));
    for (const mutate of [
      (v: typeof wire) => { v.state.returnActions[0].dueNight = -1; },
      (v: typeof wire) => { v.state.returnActions[0].deathId = "missing"; },
      (v: typeof wire) => { v.state.returnActions[0].requiredDeathIds = ["missing"]; },
      (v: typeof wire) => { v.state.returnActions[0].source.mechanicalRole = "m03"; },
      (v: typeof wire) => { v.state.returnActions.push(v.state.returnActions[0]); },
      (v: typeof wire) => { v.state.returnActions[0] = null; },
      (v: typeof wire) => { v.version = 6; },
    ]) {
      const invalid = structuredClone(wire); mutate(invalid); expect(decodeGMCheckpoint(invalid)).toBeNull();
    }
  });

  it("keeps opposite Vampire choices, copied state and objectives through independent revivals", () => {
    let s = game(); s.actorCopiedRole = "m03"; s.dogWolfStates.dog = createDogWolfState("target"); s.dogWolfStates.dog.powerState.judgeCharges = 2;
    s = attack(attack(s, "dog", true).state, "other", true).state;
    s = convertVampireTarget(s, "vampire", "dog"); s = convertVampireTarget(s, "actor", "other");
    expect(readPowerState(s, "dog").judgeCharges).toBe(0); expect(s.dogWolfStates.dog.ownerPlayerId).toBe("target");
    s = setConversionRetention(s, "dog", false); s.alignmentOverrides.other = "s02"; s.objectiveSupportTargets.other = "wolf";
    s = recover(returnFromDeath(returnFromDeath(kill(kill(s, "dog"), "other"), "dog"), "other"));
    expect(conversionDisablesPower(s, "dog")).toBe(true); expect(conversionDisablesPower(s, "other")).toBe(false);
    expect(s.playerEffects.dog.has("werewolf_turned")).toBe(true); expect(s.alignmentOverrides.other).toBe("s02");
    const roster = Object.keys(s.roleAssignments).map((id, seat_position) => ({ id, seat_position, is_traveller: false, traveller_alignment: null }));
    const projection = projectGMCharacters(s, roster);
    expect(parsePlayerCharacterMetadata(projection.dog).powersDisabled).toBe(true);
    expect(parsePlayerCharacterMetadata(projection.other).powersDisabled).toBeUndefined();
  });

  it("keeps a converted Dog's copied power usable with its own charges", () => {
    let s = game(); s.dogWolfStates.dog = createDogWolfState("target"); s.judgeCharges = 2;
    s = convertVampireTarget(attack(s, "dog", true).state, "vampire", "dog");
    expect(conversionDisablesPower(s, "dog")).toBe(false); expect(powerRoles(s).dog).toBe("v13");
    s = writePowerState(s, "dog", { judgeCharges: 1 }); expect(s.judgeCharges).toBe(2);
    s = recover(returnFromDeath(kill(s, "dog"), "dog"));
    expect(s.dogWolfStates.dog.ownerPlayerId).toBe("target"); expect(readPowerState(s, "dog").judgeCharges).toBe(0);
    expect(conversionDisablesPower(s, "dog")).toBe(false);
  });

  it("reverts one conversion, restores its allocation and pack attack, preserves unrelated attack/objective", () => {
    let s = game(); s.judgeCharges = 2; s.actorCopiedRole = "m03";
    s = attack(attack(attack(s, "target", true).state, "target").state, "other", true).state;
    s = convertVampireTarget(s, "vampire", "target"); s = convertVampireTarget(s, "actor", "other");
    s.alignmentOverrides.target = "s02"; s.objectiveSupportTargets.target = "wolf"; s.judgeCharges = 1;
    s = recover(revertReturnAction(s, s.returnActions[0].id));
    expect(s.vampireWolfUsed).toBe(false); expect(s.actorPowerState.vampireWolfUsed).toBe(true);
    expect(s.judgeCharges).toBe(2); expect(s.playerStatuses.target).toBe("dead-this-night");
    expect(s.playerEffects.target.has("werewolf_turned")).toBe(false); expect(s.playerEffects.other.has("werewolf_turned")).toBe(true);
    expect(s.alignmentOverrides.target).toBe("s02");
  });

  it("closes reversion at next night while retention survives", () => {
    let s = convertVampireTarget(attack(game(), "target", true).state, "vampire", "target"); const id = s.returnActions[0].id;
    s = { ...s, nightNumber: 2, gameplay: startGameplayCycle(s.gameplay, 2) };
    expect(revertReturnAction(recover(s), id)).toBeDefined(); expect(revertReturnAction(s, id)).toBe(s);
  });
});

describe("copy return rules", () => {
  it("restores the original spent allocation when correcting an erroneous Grave Robber exchange", () => {
    const initial = game(); initial.roleAssignments.actor = "a05"; initial.judgeCharges = 2;
    const hit = attack(initial, "target"); const before = finalizeDeaths(hit.state, ["target"]);
    const exchanged = resetPowerUses({ ...before, roleAssignments: { ...before.roleAssignments, actor: "v13", target: "a05" } }, "actor", "v13");
    const journalled = recover(linkDeathConsequence(before, exchanged, [currentDeath(before, "target")!.id], "grave-exchange"));
    expect(journalled.judgeCharges).toBe(0);
    const corrected = recover(reconcileDeaths(revertAttackEvent(journalled, hit.attack.id)));
    expect(corrected.roleAssignments.target).toBe("v13"); expect(corrected.roleAssignments.actor).toBe("a05");
    expect(corrected.judgeCharges).toBe(2); expect(corrected.powerAllocationIds.actor).toBeUndefined();
    const revived = recover(returnFromDeath(journalled, "target"));
    expect(revived.roleAssignments.target).toBe("a05"); expect(revived.roleAssignments.actor).toBe("v13");
  });
  it("includes copied Brothers in the existing rescue family and its shared poison gate", () => {
    let s = game(); s.roleAssignments.target = "l04"; s.roleAssignments.other = "l04";
    s.collectorCopies.collector = { id: "brother-copy", role: "l04", playerId: "wolf", expiresAfterNight: 3, powerState: { ...s.actorPowerState } };
    s = attack(s, "collector").state;
    const assignments = { ...s.roleAssignments };
    expect(brotherRescueTargets(s, () => false)).toEqual(["collector"]);
    expect(brotherRescueTargets(s, id => id === "target")).toEqual([]);
    expect(brotherRescueTargets(s, id => id === "collector")).toEqual([]);
    expect(powerRoles(s).collector).toBe("l04"); expect(s.roleAssignments).toEqual(assignments);
  });

  it("ends Actor/Collector access on source return, retaining permanent burn and Collector activation", () => {
    let s = kill(game(), "target"); s.judgeCharges = 2; s.playerEffects.target = new Set(["idol"]);
    s = inheritActorAfterDeath(s, "actor", "target", s.roleAssignments); s = collectDeadPower(s, "collector", "target", "v13");
    expect(s.collectorCopies.collector.powerState.judgeCharges).toBe(0); expect(s.judgeCharges).toBe(2);
    s = applySourceEffect(s, { source: effectSource(s, "actor", "v15"), targetId: "other", effect: "burned" });
    s = returnFromDeath(s, "target");
    expect(s.actorCopiedRole).toBeNull(); expect(s.collectorCopies.collector).toBeUndefined();
    expect(s.usedTravellerPowerIds.has("collector")).toBe(true); expect(s.playerEffects.other.has("burned")).toBe(true);
  });

  it.each([null, "target"])("Collector-Dog inherits only owner %s with independent charges", owner => {
    let s = game(); s.dogWolfStates.dog = createDogWolfState(owner); s.dogWolfStates.dog.powerState.judgeCharges = 2;
    s = collectDeadPower(kill(s, "dog"), "collector", "dog", "a02");
    expect(s.dogWolfStates.collector.ownerPlayerId).toBe(owner); expect(s.dogWolfStates.collector.powerState.judgeCharges).toBe(0);
  });

  it("transfers Secret Lover (as01b) lover mark on Actor inheritance and Grave Robber swap so partner survives", () => {
    // Actor inheritance
    let s = game(); s.roleAssignments = { actor: "a04", sl: "as01b", partner: "v02" };
    s.playerEffects.sl = new Set(["lover"]); s.playerEffects.partner = new Set(["lover"]);
    s = kill(s, "sl");
    s = inheritActorAfterDeath(s, "actor", "sl", s.roleAssignments);
    expect(s.actorCopiedRole).toBe("as01b");
    expect(s.playerEffects.actor?.has("lover")).toBe(true);
    expect(s.playerEffects.sl?.has("lover")).toBe(false);
    expect(reconcileLovers(s).playerStatuses.partner).not.toBe("dead-this-night");

    // Grave Robber swap
    let g = game(); g.roleAssignments = { gr: "a05", sl: "as01b", partner: "v02" };
    g.playerEffects.sl = new Set(["lover"]); g.playerEffects.partner = new Set(["lover"]);
    g = applySourceEffect(g, { source: effectSource(g, "gr", "a05"), targetId: "sl", effect: "dug_up" });
    g = kill(g, "sl");
    g = settleGraveExchanges(g, ["sl"], ["gr"]);
    expect(g.roleAssignments.gr).toBe("as01b");
    expect(g.playerEffects.gr?.has("lover")).toBe(true);
    expect(g.playerEffects.sl?.has("lover")).toBe(false);
    expect(reconcileLovers(g).playerStatuses.partner).not.toBe("dead-this-night");
  });

  it("marks both Vampire Werewolf (m03) and saved target with clothes_bloodied", () => {
    let s = attack(game(), "target", true).state;
    s = convertVampireTarget(s, "vampire", "target");
    s = projectSourceEffects(s);
    expect(s.playerEffects.vampire?.has("clothes_bloodied")).toBe(true);
    expect(s.playerEffects.target?.has("clothes_bloodied")).toBe(true);
  });

});
