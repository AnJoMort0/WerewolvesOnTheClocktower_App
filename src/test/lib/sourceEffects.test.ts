import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { applySourceEffect, effectSource, expireSourceEffects, revertSourceEffect, sealSourceEffects, sourceHasHistory, transferPoison, enemyDiedSinceLastNight, projectSourceEffects } from "@/lib/sourceEffects";
import { applyAttack, revertAttackEvent, saveAttacks } from "@/lib/attackState";
import { collectDeadPower, finalizeDeaths, returnFromDeath, reconcileDeaths } from "@/lib/deathLifecycle";
import { startGameplayCycle } from "@/lib/gameplayActions";
import type { GMGameState } from "@/lib/gmGameState";
import type { EffectKind } from "@/lib/sourceEffects";
import type { RoleId } from "@/lib/roles";
import { resolveEyeInformation, sealInformationActions } from "@/lib/informationResolution";
import type { GameLogEvent } from "@/lib/gameLog";
import { cleanClothes, toggleClothing } from "@/lib/observations";

const apply = (s: GMGameState, owner: string, role: RoleId, effect: EffectKind, targetId = "a") => applySourceEffect(s, { source: effectSource(s, owner, role), targetId, effect });
const hit = (s: GMGameState, targetId = "a") => applyAttack(s, { attackKind: "manual", source: { kind: "manual", playerId: null, powerId: "manual", mechanicalRole: "manual", label: "manual" }, targetId, selectedTargetId: targetId, blocked: false, bypassProtection: false, intrinsicProtection: false, observations: [] });
const nextNight = (s: GMGameState): GMGameState => ({ ...s, nightNumber: s.nightNumber + 1, gameplay: startGameplayCycle(s.gameplay, s.nightNumber + 1) });

describe("source application lifecycle", () => {
  it("lifts only the dead Mother's curse at permanent death, restores an erroneous death, and retains legitimate return consequences", () => {
    let s = createGMGameState(); s.roleAssignments = { mother: "m07", copy: "a04", a: "v02", other: "v03" }; s.actorCopiedRole = "m07";
    s = apply(s, "mother", "m07", "cursed");
    s = apply(s, "copy", "m07", "cursed");
    const attack = hit(s, "mother"); s = projectSourceEffects(attack.state);
    expect(s.playerEffects.a.has("cursed")).toBe(true);
    s = finalizeDeaths(s, ["mother"]);
    const original = s.sourceEffects.applications.find(a => a.source.playerId === "mother")!;
    expect(original.ended).toBe(true);
    expect(s.sourceEffects.applications.find(a => a.source.playerId === "copy")?.ended).toBe(false);
    expect(s.playerEffects.a.has("cursed")).toBe(true);
    const recovered = decodeGMCheckpoint(encodeGMCheckpoint(s))!;
    const returned = projectSourceEffects(returnFromDeath(recovered, "mother"));
    expect(returned.sourceEffects.applications.find(a => a.id === original.id)?.ended).toBe(true);
    const corrected = reconcileDeaths(revertAttackEvent(recovered, attack.attack.id));
    expect(corrected.sourceEffects.applications.find(a => a.id === original.id)?.ended).toBe(false);
    expect(corrected.permanentlyDead.has("mother")).toBe(false);
  });
  it.each(["group-hunt", "individual", "execution", "suicide", "manual", "permanent"] as const)("ends a Mother's curse after %s death, preserving saves", attackKind => {
    let s = createGMGameState(); s.roleAssignments = { mother: "m07", a: "v02" };
    s = apply(s, "mother", "m07", "cursed");
    const attack = applyAttack(s, { attackKind, source: effectSource(s, "a", "v08"), targetId: "mother", selectedTargetId: "mother",
      blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] });
    const dead = finalizeDeaths(attack.state, ["mother"]);
    expect(dead.playerEffects.a.has("cursed")).toBe(false);
    expect(projectSourceEffects(decodeGMCheckpoint(encodeGMCheckpoint(dead))!).playerEffects.a.has("cursed")).toBe(false);
    expect(finalizeDeaths(saveAttacks(attack.state, "mother", effectSource(s, "a", "e03")), ["mother"]).playerEffects.a.has("cursed")).toBe(true);
  });
  it("persists manual clothing corrections, preserving unrelated tags and later independent causes", () => {
    let s = createGMGameState(); s.roleAssignments = { a: "v02", visitor: "v16", cupid: "s01" };
    s = apply(s, "cupid", "s01", "immunity_cupid");
    const sourceId = s.sourceEffects.applications[0].id;
    s = toggleClothing(s, "a", "clothes_bloodied");
    s = toggleClothing(s, "a", "clothes_damaged");
    s = projectSourceEffects(s);
    expect(s.playerEffects.a.has("clothes_damaged")).toBe(false);
    expect(s.playerEffects.a.has("clothes_bloodied")).toBe(true);
    s = decodeGMCheckpoint(encodeGMCheckpoint(s))!;
    expect(s).not.toBeNull();
    s = toggleClothing(s, "a", "clothes_damaged");
    s = revertSourceEffect(s, sourceId);
    expect(s.playerEffects.a.has("clothes_damaged")).toBe(true);
    s = cleanClothes(s, "a");
    s = toggleClothing(s, "a", "clothes_damaged");
    s = projectSourceEffects(s);
    expect(s.playerEffects.a.has("clothes_damaged")).toBe(true);
    expect(s.playerEffects.a.has("clothes_bloodied")).toBe(false);
    s = toggleClothing(s, "a", "clothes_damaged");
    s = apply(s, "cupid", "s01", "immunity_cupid");
    expect(s.playerEffects.a.has("clothes_damaged")).toBe(true);
  });
  it.each([false, true])("logs a resolved Spy once, retaining the sole generic record when poisoned=%s", poisoned => {
    const before = createGMGameState(); before.roleAssignments = { spy: "f02", target: "v02", other: "v01" };
    let next = resolveEyeInformation(before, "spy", "f02", { players: [{ id: "spy", name: "Spy", seat_position: 0 },
      { id: "target", name: "Target", seat_position: 1 }], abilities: before.roleAssignments, illusions: new Set(), poisoned, random: () => 0 });
    const result = next.informationResults[0];
    const generic: GameLogEvent = { id: "generic", action: "role_action", actionId: result.id, actorRole: "f02", createdAt: 1, phase: "night", phaseNumber: 1 };
    const distinct: GameLogEvent = { ...generic, id: "other-action", actionId: "unrelated", detail: "An independent action" };
    next.gameLogEvents = [generic, distinct];
    next = sealInformationActions(before, sealSourceEffects(before, next, () => null));
    expect(next.gameLogEvents.map(log => log.id)).toContain(distinct.id);
    expect(next.gameLogEvents.some(log => log.id === generic.id)).toBe(poisoned);
    expect(next.gameLogEvents.filter(log => log.effect === "spied_on")).toHaveLength(poisoned ? 0 : 1);
    const reopened = sealInformationActions(next, resolveEyeInformation(next, "spy", "f02", {
      players: [], abilities: before.roleAssignments, illusions: new Set(), poisoned, random: () => { throw new Error("rerolled"); } }));
    expect(reopened.gameLogEvents).toEqual(next.gameLogEvents);
  });
  it("keeps poison binary while independently correcting overlapping sources", () => {
    let s = apply(apply(createGMGameState(), "witch", "e02", "poison"), "wine", "v24", "poison");
    expect(new Set(Object.values(s.poisonTargetsBySource))).toEqual(new Set(["a"]));
    s = revertSourceEffect(s, s.sourceEffects.applications[0].id);
    expect(Object.values(s.poisonTargetsBySource)).toEqual(["a"]);
    s = revertSourceEffect(s, s.sourceEffects.applications[1].id);
    expect(Object.values(s.poisonTargetsBySource)).toEqual([]);
  });

  it("transfers every poison source, retaining independent origin expiry after recovery", () => {
    let s = apply(apply(createGMGameState(), "witch", "e02", "poison"), "wine", "v24", "poison");
    s = transferPoison(s, effectSource(s, "gypsy", "v12"), "a", "gypsy");
    s = decodeGMCheckpoint(encodeGMCheckpoint(s))!;
    expect(Object.values(s.poisonTargetsBySource)).toEqual(["gypsy", "gypsy"]);
    s = expireSourceEffects(nextNight(s), "night", 2);
    expect(Object.values(s.poisonTargetsBySource)).toEqual(["gypsy"]);
    s = expireSourceEffects(s, "turn", 2, ["e02"]);
    expect(Object.values(s.poisonTargetsBySource)).toEqual([]);
  });

  it("corrects a transfer without resurrecting an expired poison", () => {
    let s = apply(createGMGameState(), "wine", "v24", "poison");
    s = transferPoison(s, effectSource(s, "gypsy", "v12"), "a", "gypsy");
    const id = s.sourceEffects.transfers[0].id;
    s = expireSourceEffects(s, "night", 2);
    s = revertSourceEffect(s, id);
    expect(Object.values(s.poisonTargetsBySource)).toEqual([]);
  });

  it("renews Vintner on consecutive nights and expires both halves when skipped", () => {
    let s = apply(apply(createGMGameState(), "wine", "v24", "poison"), "wine", "v24", "immunity_full");
    s = expireSourceEffects(nextNight(s), "night", 2);
    expect(Object.values(s.poisonTargetsBySource)).toEqual([]);
    expect(s.playerEffects.a.has("immunity_full")).toBe(false);
    s = apply(apply(s, "wine", "v24", "poison"), "wine", "v24", "immunity_full");
    expect(Object.values(s.poisonTargetsBySource)).toEqual(["a"]);
    expect(s.playerEffects.a.has("immunity_full")).toBe(true);
    s = expireSourceEffects(nextNight(s), "night", 3);
    expect(Object.values(s.poisonTargetsBySource)).toEqual([]);
    expect(s.playerEffects.a.has("immunity_full")).toBe(false);
  });

  it("repeated same-target selections renew instead of toggling and retain retry identity", () => {
    let s = apply(createGMGameState(), "wine", "v24", "poison");
    s = apply(s, "wine", "v24", "poison");
    const app = s.sourceEffects.applications[1];
    expect(Object.values(s.poisonTargetsBySource)).toEqual(["a"]);
    expect(app.id).not.toBe(s.sourceEffects.applications[0].id);
    expect(applySourceEffect(s, { ...app, id: app.id })).toBe(s);
  });

  it("expires copied effects by originating power after copy loss, including Mime Witch's own turn", () => {
    let s = createGMGameState(); s.roleAssignments.copy = "a03";
    s = applySourceEffect(s, { source: effectSource(s, "copy", "e02"), targetId: "a", effect: "poison", mime: true });
    s.mimeMechanicalRole = "v01";
    s = expireSourceEffects(nextNight(s), "turn", 2, ["e02"]);
    expect(Object.values(s.poisonTargetsBySource)).toEqual(["a"]);
    s = expireSourceEffects(s, "turn", 2, ["a03"]);
    expect(Object.values(s.poisonTargetsBySource)).toEqual([]);
  });

  it("Saviour and copied Saviour expire at dawn without removing independent Vintner protection", () => {
    let s = apply(apply(apply(createGMGameState(), "wine", "v24", "immunity_full"), "saviour", "v17", "immunity_full"), "collector", "v17", "immunity_full");
    s = expireSourceEffects(s, "dawn", 1);
    expect(s.playerEffects.a.has("immunity_full")).toBe(true);
    s = expireSourceEffects(s, "night", 2);
    expect(s.playerEffects.a.has("immunity_full")).toBe(false);
  });

  it("replays protection at its original time when corrected, retaining later independent protection", () => {
    let s = apply(createGMGameState(), "saviour", "v17", "immunity_full");
    const id = s.sourceEffects.applications[0].id;
    const first = hit(s); s = first.state;
    s = apply(s, "wine", "v24", "immunity_full");
    s = revertSourceEffect(s, id);
    // The later shield legitimately saves the earlier pending attempt.
    expect(s.playerStatuses.a).toBe("alive");
    s = revertSourceEffect(s, s.sourceEffects.applications[1].id);
    expect(s.playerStatuses.a).toBe("dead-this-night");
  });

  it("preserves permanent burns when their source dies or loses its power", () => {
    let s = apply(createGMGameState(), "actor", "v15", "burned");
    s.permanentlyDead.add("actor"); s.actorCopiedRole = null;
    s = expireSourceEffects(expireSourceEffects(s, "dawn", 1), "night", 2);
    expect(s.playerEffects.a.has("burned")).toBe(true);
  });

  it("corrects only an event's own alert, clothing and activity contributions", () => {
    let s = createGMGameState();
    const observations = [{ playerId: "a", effect: "alert" as const }, { playerId: "a", effect: "clothes_stained" as const }, { playerId: "witch", effect: "acted_tonight" as const }];
    s = applySourceEffect(s, { source: effectSource(s, "witch", "e02"), targetId: "a", effect: "poison", observations });
    const id = s.sourceEffects.applications[0].id;
    s = applySourceEffect(s, { source: effectSource(s, "copy", "e02"), targetId: "a", effect: "poison", observations: observations.slice(0, 2) });
    s = revertSourceEffect(s, id);
    expect(s.playerEffects.a.has("alert")).toBe(true); expect(s.playerEffects.a.has("clothes_stained")).toBe(true);
    expect(s.playerEffects.witch.has("acted_tonight")).toBe(false);
  });

  it("links compound effects and logs for one current-cycle correction after recovery", () => {
    const before = createGMGameState();
    let s = apply(apply(before, "wine", "v24", "poison"), "wine", "v24", "immunity_full");
    s = sealSourceEffects(before, s, () => null);
    s = decodeGMCheckpoint(encodeGMCheckpoint(s))!;
    expect(s.gameLogEvents).toHaveLength(2);
    s = revertSourceEffect(s, s.sourceEffects.applications[0].id);
    expect(s.gameLogEvents).toHaveLength(0); expect(Object.values(s.poisonTargetsBySource)).toEqual([]);
    expect(s.playerEffects.a.has("immunity_full")).toBe(false);
  });

  it("keeps Boy and Advocate history independent between original and copies", () => {
    let s = apply(createGMGameState(), "boy", "v22", "accused_next");
    s = apply(s, "advocate", "t04", "devil_advocate_used");
    expect(sourceHasHistory(s, "copy", "a", ["accused_next", "devil_advocate_used"])).toBe(false);
    expect(sourceHasHistory(s, "boy", "a", ["accused_next"])).toBe(true);
    expect(sourceHasHistory(s, "advocate", "a", ["devil_advocate_used"])).toBe(true);
  });

  it("derives the Boy's completed accusation marker without enabling historical reversion", () => {
    let s = createGMGameState(); s.gameCyclePhase = "day";
    s = apply(s, "boy", "v22", "accused_next");
    s = nextNight(s);
    s = expireSourceEffects(s, "dawn", 2);
    expect(s.playerEffects.a.has("accused")).toBe(true);
    expect(s.playerEffects.a.has("accused_next")).toBe(false);
    expect(revertSourceEffect(s, s.sourceEffects.applications[0].id)).toBe(s);
    expect(sourceHasHistory(s, "boy", "a", ["accused_next"])).toBe(true);
    expect(sourceHasHistory(s, "copy", "a", ["accused_next"])).toBe(false);
  });

  it("two Collectors acquire independently, retain charges, and lose only the returning source's copy", () => {
    let s = createGMGameState(); s.roleAssignments = { c1: "t05", c2: "t05", a: "v17", b: "e03" };
    s = finalizeDeaths(hit(hit(s).state, "b").state, ["a", "b"]);
    s = collectDeadPower(collectDeadPower(s, "c1", "a", "v17"), "c2", "b", "e03");
    s.collectorCopies.c2.powerState.shamanCharges = 2;
    s = decodeGMCheckpoint(encodeGMCheckpoint(s))!;
    expect(s.collectorCopies.c1.role).toBe("v17"); expect(s.collectorCopies.c2.powerState.shamanCharges).toBe(2);
    s = apply(s, "c1", "v17", "immunity_full");
    s = returnFromDeath(s, "a");
    expect(s.collectorCopies.c1).toBeUndefined(); expect(s.collectorCopies.c2.role).toBe("e03");
    expect(s.usedTravellerPowerIds.has("c1")).toBe(true);
    s = expireSourceEffects(s, "dawn", 1); expect(s.playerEffects.a.has("immunity_full")).toBe(false);
  });

  it("rejects malformed provenance and incompatible saves in the application", () => {
    const s = apply(createGMGameState(), "witch", "e02", "poison");
    const wire = encodeGMCheckpoint(s) as unknown as { version: number; state: { sourceEffects: { applications: { expires: object }[] } } };
    wire.state.sourceEffects.applications[0].expires = { boundary: "tomorrow", night: 2, role: "e02" };
    expect(decodeGMCheckpoint(wire)).toBeNull();
    const nullEffect = JSON.parse(JSON.stringify(encodeGMCheckpoint(s))) as { state: { sourceEffects: { applications: { effect: unknown }[] } } };
    nullEffect.state.sourceEffects.applications[0].effect = null;
    expect(decodeGMCheckpoint(nullEffect)).toBeNull();
    expect(decodeGMCheckpoint({ ...encodeGMCheckpoint(s) as object, version: 5 })).toBeNull();
  });

  it("refunds only the corrected copy's web-change use and removes its linked logs", () => {
    const before = createGMGameState(); before.roleAssignments = { actor: "a04", a: "v01" }; before.actorCopiedRole = "v23";
    let s = apply(before, "actor", "v23", "webbed");
    s = { ...s, actorPowerState: { ...s.actorPowerState, spiderDayChangeUsed: true } };
    s = sealSourceEffects(before, s, () => null);
    s = revertSourceEffect(decodeGMCheckpoint(encodeGMCheckpoint(s))!, s.sourceEffects.applications[0].id);
    expect(s.actorPowerState.spiderDayChangeUsed).toBe(false);
    expect(s.playerEffects.a.has("webbed")).toBe(false); expect(s.gameLogEvents).toEqual([]);
  });

  it("withdraws an inherited protection when its supporting death is corrected", () => {
    let s = createGMGameState(); s.roleAssignments = { collector: "t05", a: "v17", target: "v01" };
    const death = hit(s); s = collectDeadPower(finalizeDeaths(death.state, ["a"]), "collector", "a", "v17");
    s = apply(s, "collector", "v17", "immunity_full", "target");
    s = hit(s, "target").state;
    expect(s.playerStatuses.target).toBe("alive");
    s = reconcileDeaths(revertAttackEvent(s, death.attack.id));
    expect(s.collectorCopies.collector).toBeUndefined();
    expect(s.playerStatuses.target).toBe("dead-this-night");
    expect(s.playerEffects.target.has("immunity_full")).toBe(false);
  });

  it("withdraws unsupported copied burns with their clothing contribution", () => {
    let s = createGMGameState(); s.roleAssignments = { collector: "t05", a: "v15", target: "v01" };
    const death = hit(s); s = collectDeadPower(finalizeDeaths(death.state, ["a"]), "collector", "a", "v15");
    s = apply(s, "collector", "v15", "burned", "target");
    s = reconcileDeaths(revertAttackEvent(s, death.attack.id));
    expect(s.playerEffects.target.has("burned")).toBe(false);
    expect(s.playerEffects.target.has("clothes_charred")).toBe(false);
    expect(s.clothesPersistentCharredPlayerIds.has("target")).toBe(false);
  });

  it("keeps independent Spider catches and corrects only the catch supported by a reverted attempt", () => {
    const before = createGMGameState();
    const first = hit(before); let s = apply(first.state, "spider", "v23", "caught", "actor1");
    s = sealSourceEffects(before, s, () => null);
    const secondBefore = s;
    s = apply(s, "spider", "v23", "caught", "actor2");
    s = sealSourceEffects(secondBefore, s, () => null);
    expect(s.spiderCaughtBySource.spider).toEqual(["actor1", "actor2"]);
    s = revertAttackEvent(s, first.attack.id);
    expect(s.spiderCaughtBySource.spider).toEqual(["actor2"]);
    expect(s.playerEffects.actor1.has("caught")).toBe(false);
    expect(s.playerEffects.actor2.has("caught")).toBe(true);
  });

  it("detects an Enemy's death after settlement removed the living flag, including refresh and correction", () => {
    let s = createGMGameState(); s.playerEffects.a = new Set(["enemy"]);
    const death = hit(s); s = finalizeDeaths(death.state, ["a"]);
    s.playerEffects.a = new Set(); s = nextNight(s);
    expect(enemyDiedSinceLastNight(decodeGMCheckpoint(encodeGMCheckpoint(s))!)).toBe(true);
    s.gameplay.deaths.records[0].revoked = true;
    expect(enemyDiedSinceLastNight(s)).toBe(false);
  });

  it("retains independent Spy histories through refresh and cannot correct old-cycle effects", () => {
    let s = apply(createGMGameState(), "spy", "f02", "spied_on");
    const id = s.sourceEffects.applications[0].id;
    s = nextNight(s); s = decodeGMCheckpoint(encodeGMCheckpoint(s))!;
    expect(sourceHasHistory(s, "spy", "a", ["spied_on"])).toBe(true);
    expect(sourceHasHistory(s, "copy", "a", ["spied_on"])).toBe(false);
    expect(revertSourceEffect(s, id)).toBe(s);
  });

  it("corrects propagated visit blood without erasing an independent clothing cause", () => {
    let s = apply(createGMGameState(), "visitor", "v16", "host");
    const attempt = applyAttack(s, { attackKind: "manual", source: { kind: "manual", playerId: null, powerId: "manual", mechanicalRole: "manual", label: "manual" },
      targetId: "a", selectedTargetId: "a", blocked: false, bypassProtection: false, intrinsicProtection: false,
      observations: [{ playerId: "a", effect: "clothes_bloodied", requiresSuccess: true }] });
    s = projectSourceEffects(attempt.state);
    expect(s.playerEffects.visitor.has("clothes_bloodied")).toBe(true);
    s = projectSourceEffects(revertAttackEvent(s, attempt.attack.id));
    expect(s.playerEffects.visitor.has("clothes_bloodied")).toBe(false);
    s = applySourceEffect(s, { source: effectSource(s, "witch", "e02"), targetId: "visitor", effect: "poison", observations: [{ playerId: "visitor", effect: "clothes_stained" }] });
    expect(s.playerEffects.visitor.has("clothes_stained")).toBe(true);
  });
});
