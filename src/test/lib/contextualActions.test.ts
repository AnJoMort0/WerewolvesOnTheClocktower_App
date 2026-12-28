import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { contextualIntents } from "@/lib/contextualActions";
import { createDogWolfState } from "@/lib/dogWolf";
import { powerRoles, writePowerState } from "@/lib/powerUsage";
import { applySourceEffect, effectSource, endSourceEffect, projectSourceEffects, revertSourceEffect, transferPoison } from "@/lib/sourceEffects";
import { applyAttack, saveAttacks, sealAttackCommand, revertAttackEvent } from "@/lib/attackState";
import { replayAttacks } from "@/lib/attackResolution";
import { finalizeDeaths, collectDeadPower, inheritActorAfterDeath, reconcileDeaths, returnFromDeath, sealDeathCommand } from "@/lib/deathLifecycle";
import { sealSelection, revertSelection } from "@/lib/selectionActions";
import { getRoleActionPhoneConfig, isRoleActionPhoneMode, type PhoneWorld } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { resolveKillerCard } from "@/lib/killerCard";
import { ROLES } from "@/lib/roles";
import type { RoleId } from "@/lib/roles";

function game(roles: Record<string, RoleId>) {
  const g = createGMGameState(); g.roleAssignments = roles;
  g.nightNumber = 2; g.gameplay.cycle.nightNumber = 2;
  g.playerEffects = Object.fromEntries(Object.keys(roles).map(id => [id, new Set()]));
  return g;
}

it("registers every scheduled assassination character in the manual kill menu and death artwork catalogue", () => {
  const modes = Object.values(PHONE_MODE).filter(mode => mode.endsWith("-assassination")).filter(isRoleActionPhoneMode);
  for (const mode of modes) {
    const role = getRoleActionPhoneConfig(mode).roleId;
    const g = game({ source: role, victim: "e01" });
    g.nightNumber = 3; g.gameplay.cycle.nightNumber = 3;
    g.lastNightDeadPlayerIds = ["source"];
    const w = world(g);
    w.players[0].soldier = role === "v09";
    w.players[0].dead = role === "v09";
    expect(contextualIntents(g, w, "victim"), mode).toContainEqual(expect.objectContaining({ role, sourceId: "source", category: "kill" }));
    expect(resolveKillerCard(role, g.roleAssignments, null, "en").image, mode).toBe(ROLES[role].image);
  }
  const g = game({ source: "v32", victim: "v02" }); g.gameCyclePhase = "day";
  expect(contextualIntents(g, world(g), "victim")).toContainEqual(expect.objectContaining({ role: "v32", operation: "manual-kill" }));
  g.roleAssignments.source = "v02";
  expect(contextualIntents(g, world(g), "victim").filter(a => a.sourceId === "source" && a.category === "kill")).toEqual([]);
});
function world(g: GMGameState): PhoneWorld {
  return { packBlocked: false, players: Object.entries(powerRoles(g)).map(([id, role], seat_position) => ({
    id, name: id, seat_position, abilityRole: role, displayRole: g.roleAssignments[id],
    dead: g.permanentlyDead.has(id), redX: g.playerStatuses[id] === "dead-this-night", evil: false,
    canWake: !g.permanentlyDead.has(id), powerless: false, werewolfTurned: false, mime: g.roleAssignments[id] === "a03",
  })) };
}
const hit = (g: GMGameState, targetId: string, sourceId?: string) => applyAttack(g, { attackKind: "individual",
  targetId, selectedTargetId: targetId, source: sourceId ? effectSource(g, sourceId, powerRoles(g)[sourceId])
    : { kind: "manual", playerId: null, powerId: "manual", mechanicalRole: "manual", label: "manual" },
  blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] });
function recover(g: GMGameState) {
  const result = decodeGMCheckpoint(encodeGMCheckpoint(g)); expect(result).not.toBeNull(); return result!;
}

describe("contextual source eligibility", () => {
  it("offers daytime Paranoid despite a night wake restriction, excluding pending victims and exhausted powers", () => {
    const g = game({ source: "v10", target: "v01" });
    g.gameCyclePhase = "day"; g.dayPhase = "tribunal";
    const w = world(g); w.players[0].canWake = false;
    const available = () => contextualIntents(g, w, "target").some(a => a.action === "role-v10");
    expect(available()).toBe(true);
    w.players[1].redX = true; expect(available()).toBe(false);
    w.players[1].redX = false; g.paranoidCharges = 2; expect(available()).toBe(false);
  });

  it("retains GM correction but excludes exiles from Angel and Archangel powers", () => {
    const s = game({ angel: "v18", archangel: "t09", traveller: "t01" });
    s.gameCyclePhase = "day"; s.permanentlyDead.add("traveller");
    const w = world(s), traveller = w.players.find(p => p.id === "traveller")!;
    traveller.travellerState = "placed";
    const returns = () => contextualIntents(s, w, "traveller").filter(a => a.category === "resurrect").map(a => a.sourceId);
    expect(returns()).toEqual([undefined, "angel", "archangel"]);
    traveller.travellerState = "exiled";
    expect(returns()).toEqual([undefined]);
  });

  it("uses the script's first-night power availability without hiding Manual correction controls", () => {
    const g = game({ wolf: "e01", witch: "e02", elder: "v11", target: "v02" });
    g.nightNumber = 1; g.gameplay.cycle.nightNumber = 1;
    const actions = contextualIntents(g, world(g), "target");
    expect(actions.some(a => a.category === "poison" || a.action === "kill")).toBe(false);
    expect(actions.some(a => a.sourceId === "elder")).toBe(true);
    expect(actions.some(a => a.operation === "manual-kill")).toBe(true);
  });
  it("separates Manual Kill and live-target Perma-Kill, offering Overrides only for applicable protection", () => {
    const g = game({ target: "v02", hood: "v08b", hunter: "v08" });
    let actions = contextualIntents(g, world(g), "target");
    expect(actions.filter(a => a.operation.startsWith("manual-")).map(a => a.operation)).toEqual(["manual-kill", "manual-permanent"]);
    expect(actions.some(a => a.override)).toBe(false);
    g.playerEffects.target.add("immunity_werewolf");
    expect(contextualIntents(g, world(g), "target").some(a => a.override)).toBe(false);
    g.playerEffects.target.add("immunity_onetime");
    actions = contextualIntents(g, world(g), "target");
    expect(actions.filter(a => a.override).map(a => a.category)).toEqual(["kill", "permanent"]);
    g.permanentlyDead.add("target");
    expect(contextualIntents(g, world(g), "target").map(a => a.operation)).toEqual(["manual-resurrect"]);
  });

  it("uses the target's actual poison for Witch immunity rather than an inverted acting condition", () => {
    const g = game({ witch: "e02" }), w = world(g);
    w.players[0].poisoned = true; w.players[0].actingPoisoned = false;
    expect(contextualIntents(g, w, "witch").filter(a => a.override)).toHaveLength(2);
    w.players[0].poisoned = false; w.players[0].actingPoisoned = true;
    expect(contextualIntents(g, w, "witch").some(a => a.override)).toBe(false);
  });

  it("identifies original, Actor, Dog, Mime and repeated Collector poison sources without Manual Poison", () => {
    const g = game({ witch: "e02", actor: "a04", dog: "a02", mime: "a03", collector: "t05", otherCollector: "t05", target: "v02" });
    g.actorCopiedRole = "v24"; g.mimeMechanicalRole = "e02";
    g.dogWolfStates.dog = createDogWolfState("witch");
    for (const id of ["collector", "otherCollector"]) g.collectorCopies[id] = { id: `copy-${id}`, role: "e02", playerId: "witch", expiresAfterNight: 2, powerState: { ...g.actorPowerState } };
    const poison = contextualIntents(g, world(g), "target").filter(a => a.category === "poison");
    expect(poison.map(a => a.sourceId).sort()).toEqual(["witch", "actor", "dog", "mime", "collector", "otherCollector"].sort());
    expect(new Set(poison.map(a => a.id)).size).toBe(6);
    g.permanentlyDead.add("witch");
    expect(contextualIntents(g, world(g), "target").filter(a => a.category === "poison").map(a => a.sourceId)).not.toContain("witch");
  });

  it("replaces the applied source option with its saved correction while keeping independent poison sources", () => {
    let g = game({ witch: "e02", actor: "a04", target: "v02", gypsy: "v12" }); g.actorCopiedRole = "e02";
    g = applySourceEffect(g, { source: effectSource(g, "witch", "e02"), targetId: "target", effect: "poison" });
    g = applySourceEffect(g, { source: effectSource(g, "actor", "e02"), targetId: "target", effect: "poison" });
    expect(contextualIntents(g, world(g), "target").filter(a => a.category === "poison")).toEqual([]);
    const first = g.sourceEffects.applications[0];
    g = transferPoison(g, effectSource(g, "gypsy", "v12"), "target", "gypsy");
    g = recover(revertSourceEffect(g, first.id));
    expect(Object.values(g.poisonTargetsBySource)).toEqual(["gypsy"]);
  });

  it("keeps spent copied assassination uses independent and honours Mime's limited-use exception", () => {
    let g = game({ paranoid: "v10", actor: "a04", mime: "a03", target: "v02" });
    g.gameCyclePhase = "day"; g.actorCopiedRole = "v10"; g.mimeMechanicalRole = "v10";
    g = writePowerState(g, "actor", { paranoidCharges: 2 }); g = writePowerState(g, "mime", { paranoidCharges: 2 });
    expect(contextualIntents(g, world(g), "target").filter(a => a.action === "role-v10").map(a => a.sourceId)).toEqual(["paranoid", "mime"]);
  });

  it("offers dead Hunter and Soldier actions only in their supported window and excludes Traveller copying", () => {
    const g = game({ hunter: "v08", soldier: "v02", actor: "a04", traveller: "t08", target: "v03" });
    g.permanentlyDead = new Set(["hunter", "soldier"]); g.lastNightDeadPlayerIds = ["hunter", "soldier"];
    const w = world(g); w.players.find(p => p.id === "soldier")!.soldier = true;
    expect(contextualIntents(g, w, "target").filter(a => a.category === "kill" && a.sourceId).map(a => a.action)).toEqual(["role-v08", "role-soldier-kill"]);
    expect(contextualIntents(g, w, "traveller").some(a => a.action === "role-a04")).toBe(false);
    g.lastNightDeadPlayerIds = [];
    expect(contextualIntents(g, w, "target").some(a => a.sourceId === "hunter")).toBe(false);
  });
});

describe("current-cycle control corrections", () => {
  it("retains both Enemy choices and corrects only the selected source after death/refresh", () => {
    let g = game({ cupid: "m05", a: "v02", b: "v03" });
    g = applySourceEffect(g, { source: effectSource(g, "cupid", "m05"), targetId: "a", effect: "enemy" });
    g = applySourceEffect(g, { source: effectSource(g, "cupid", "m05"), targetId: "b", effect: "enemy" });
    expect(g.playerEffects.a.has("enemy")).toBe(true); expect(g.playerEffects.b.has("enemy")).toBe(true);
    const first = g.sourceEffects.applications[0];
    g = projectSourceEffects(finalizeDeaths(hit(g, "a").state, ["a"]));
    expect(g.playerEffects.a.has("enemy")).toBe(false);
    g = revertSourceEffect(recover(g), first.id);
    expect(g.playerEffects.b.has("enemy")).toBe(true); expect(g.permanentlyDead.has("a")).toBe(true);
  });

  it("keeps Enemy removal through legitimate revival but restores it when the death itself was erroneous", () => {
    let g = game({ cupid: "m05", target: "v02" });
    g = applySourceEffect(g, { source: effectSource(g, "cupid", "m05"), targetId: "target", effect: "enemy" });
    const attack = hit(g, "target");
    g = projectSourceEffects(finalizeDeaths(attack.state, ["target"]));
    expect(g.sourceEffects.applications[0].endedByDeathId).toBeDefined();
    const returned = projectSourceEffects(returnFromDeath(recover(g), "target"));
    expect(returned.playerEffects.target.has("enemy")).toBe(false);
    const corrected = projectSourceEffects(reconcileDeaths(revertAttackEvent(g, attack.attack.id)));
    expect(corrected.playerEffects.target.has("enemy")).toBe(true);
  });
  it("ends only the selected older effect without rewriting its logs or refunding an old use", () => {
    let g = game({ witch: "e02", actor: "a04", target: "v02" }); g.actorCopiedRole = "e02";
    g = applySourceEffect(g, { source: effectSource(g, "witch", "e02"), targetId: "target", effect: "poison" });
    g = applySourceEffect(g, { source: effectSource(g, "actor", "e02"), targetId: "target", effect: "poison" });
    const first = g.sourceEffects.applications[0];
    g.sourceEffects.applications = g.sourceEffects.applications.map(a => ({ ...a, cycleId: "older" }));
    expect(revertSourceEffect(g, first.id)).toBe(g);
    g = endSourceEffect(g, first.id);
    expect(Object.values(g.poisonTargetsBySource)).toEqual(["target"]);
    expect(g.sourceEffects.applications[0]).toMatchObject({ ended: true, reverted: false });
  });
  it("recovers and reverts a Dog owner selection and only its acquired power actions, retaining another poison source", () => {
    const before = game({ dog: "a02", witch: "e02", target: "v02" });
    let g: GMGameState = { ...before, dogWolfStates: { dog: createDogWolfState("witch") } };
    g = sealSelection(before, g, "role-a02", "dog", "witch", () => null);
    const selection = g.selectionActions[0];
    g = applySourceEffect(g, { source: effectSource(g, "dog", "e02"), targetId: "target", effect: "poison" });
    g = applySourceEffect(g, { source: effectSource(g, "witch", "e02"), targetId: "target", effect: "poison" });
    g = recover(g); g = revertSelection(g, selection.id);
    expect(g.dogWolfStates.dog).toBeUndefined(); expect(Object.values(g.poisonTargetsBySource)).toEqual(["target"]);
    expect(g.sourceEffects.applications.find(a => a.source.playerId === "dog")?.reverted).toBe(true);
    expect(g.gameLogEvents.some(l => l.actionId === selection.id)).toBe(false);
    expect(revertSelection(g, selection.id)).toBe(g);
  });

  it("retains a later independent owner choice and surfaces a correction requirement instead of restoring an old snapshot", () => {
    const before = game({ dog: "a02", one: "e02", two: "v24" });
    let g = sealSelection(before, { ...before, dogWolfStates: { dog: createDogWolfState("one") } }, "role-a02", "dog", "one", () => null);
    const id = g.selectionActions[0].id; g.dogWolfStates.dog = createDogWolfState("two");
    g = revertSelection(g, id);
    expect(g.dogWolfStates.dog.ownerPlayerId).toBe("two"); expect(g.gameplay.deaths.corrections).toContain(id);
  });

  it("withdraws an Actor's erroneous Idol selection, acquired copy and copied effect while retaining the Idol's legitimate death", () => {
    const before = game({ actor: "a04", idol: "e02", target: "v02" });
    let g: GMGameState = { ...before, actorIdolUses: 1, playerEffects: { ...before.playerEffects, idol: new Set(["idol" as const]) } };
    g = sealSelection(before, g, "role-a04", "actor", "idol", () => null);
    const id = g.selectionActions[0].id;
    g = finalizeDeaths(hit(g, "idol").state, ["idol"]);
    g = inheritActorAfterDeath(g, "actor", "idol", powerRoles(g));
    expect(g.actorCopiedRole).toBe("e02");
    g = applySourceEffect(g, { source: effectSource(g, "actor", "e02"), targetId: "target", effect: "poison" });
    g = revertSelection(recover(g), id);
    expect(g.actorCopiedRole).toBeNull(); expect(g.actorIdolUses).toBe(0);
    expect(g.permanentlyDead.has("idol")).toBe(true); expect(Object.values(g.poisonTargetsBySource)).toEqual([]);
  });

  it("refunds Collector activation on erroneous acquisition and removes only the acquisition's log rows after copied use", () => {
    let g = game({ collector: "t05", dead: "v10", target: "v02" });
    g = finalizeDeaths(hit(g, "dead").state, ["dead"]);
    const before = g;
    g = sealSelection(before, collectDeadPower(g, "collector", "dead", "v10"), "role-t05", "collector", "dead", () => null);
    g = sealDeathCommand(before, g, () => null);
    const id = g.selectionActions[0].id;
    const attackBefore = g; g = hit(g, "target", "collector").state;
    g = writePowerState(g, "collector", { paranoidCharges: 1 }); g = sealAttackCommand(attackBefore, g);
    g = revertSelection(recover(g), id);
    expect(g.collectorCopies.collector).toBeUndefined(); expect(g.usedTravellerPowerIds.has("collector")).toBe(false);
    expect(g.playerStatuses.target).toBe("alive"); expect(g.permanentlyDead.has("dead")).toBe(true);
    expect(g.gameLogEvents.filter(l => l.actorRole === "t05")).toEqual([]);
  });

  it("reverts an Archangel return without replenishing or deleting the original legitimate death", () => {
    let g = game({ angel: "t09", dead: "v13" }); g.judgeCharges = 2;
    g = finalizeDeaths(hit(g, "dead").state, ["dead"]);
    const before = g; g = returnFromDeath(g, "dead"); g.travellerUses.angel = 1;
    g = sealSelection(before, g, "role-t09", "angel", "dead", () => null); g = sealDeathCommand(before, g, () => null);
    expect(g.judgeCharges).toBe(0);
    g = revertSelection(recover(g), g.selectionActions[0].id);
    expect(g.permanentlyDead.has("dead")).toBe(true); expect(g.judgeCharges).toBe(2); expect(g.travellerUses.angel).toBeUndefined();
    expect(g.gameLogEvents.some(l => l.action === "resurrect")).toBe(false);
  });

  it("persists an unsuccessful Archangel use with no resolved Ghost and lets its source correct that use", () => {
    const before = game({ angel: "t09", target: "v02" });
    let g = sealSelection(before, { ...before, travellerUses: { angel: 1 } }, "role-t09", "angel", "", () => null);
    g = recover(g); expect(g.selectionActions[0].targetId).toBeNull();
    expect(revertSelection(g, g.selectionActions[0].id).travellerUses.angel).toBeUndefined();
  });

  it("does not overwrite a later life allocation or another Actor's usage when correcting an old selection", () => {
    let g = game({ angel: "t09", target: "v13" });
    g = finalizeDeaths(hit(g, "target").state, ["target"]);
    const beforeReturn = g;
    g = returnFromDeath(g, "target"); g.travellerUses.angel = 1;
    g = sealSelection(beforeReturn, g, "role-t09", "angel", "target", () => null);
    const id = g.selectionActions[0].id;
    g.powerAllocationIds.target = "later-life"; g.judgeCharges = 1;
    const retained = revertSelection(g, id);
    expect(retained.judgeCharges).toBe(1); expect(retained.powerAllocationIds.target).toBe("later-life");
    expect(retained.gameplay.deaths.corrections).toContain(id);

    const actor = game({ actor: "a04", target: "v02" });
    let choice = sealSelection(actor, { ...actor, actorIdolUses: 1, playerEffects: { ...actor.playerEffects, target: new Set(["idol"]) } }, "role-a04", "actor", "target", () => null);
    choice.roleAssignments = { actor: "v02", target: "a04" };
    choice = revertSelection(choice, choice.selectionActions[0].id);
    expect(choice.actorIdolUses).toBe(1);
  });

  it("reverts a prevented attack after source death/role loss and restores a consumed shield and its logs", () => {
    let g = game({ hunter: "v08", target: "v02" });
    g.playerEffects.target.add("immunity_onetime"); const before = g;
    const hitResult = hit(g, "target", "hunter"); g = sealAttackCommand(before, hitResult.state);
    expect(replayAttacks(g.gameplay.attacks).outcomes[hitResult.attack.id]).toBe("prevented");
    g.permanentlyDead.add("hunter"); g.roleAssignments.hunter = "v03";
    g = revertAttackEvent(recover(g), hitResult.attack.id);
    expect(g.playerEffects.target.has("immunity_onetime")).toBe(true);
    expect(g.gameLogEvents.some(l => l.actionId === hitResult.attack.id)).toBe(false);
  });

  it("treats a Servant save and sacrifice as one correction, including a protected suicide", () => {
    let g = game({ servant: "l06", victim: "v02", other: "v03" });
    g = hit(g, "victim").state; g = hit(g, "other").state;
    g.playerEffects.servant.add("immunity_onetime"); const before = g;
    g = saveAttacks(g, "victim", effectSource(g, "servant", "l06"));
    g = applyAttack(g, { attackKind: "suicide", targetId: "servant", selectedTargetId: "servant",
      source: effectSource(g, "servant", "l06"), blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] }).state;
    g = sealAttackCommand(before, g);
    const save = g.gameplay.attacks.events.find(e => e.kind === "save")!;
    g = revertAttackEvent(recover(g), save.id);
    expect(g.playerStatuses.victim).toBe("dead-this-night"); expect(g.playerStatuses.other).toBe("dead-this-night");
    expect(g.playerEffects.servant.has("immunity_onetime")).toBe(true);
    expect(g.gameplay.attacks.events.filter(e => e.kind !== "protection" && e.source.playerId === "servant").every(e => e.reverted)).toBe(true);
  });

  it("does not interpret old checkpoints or malformed selection receipts", () => {
    const g = game({ actor: "a04", target: "v02" });
    const wire = encodeGMCheckpoint(g) as { version: number; state: Record<string, unknown> };
    expect(decodeGMCheckpoint({ ...wire, version: 10 })).toBeNull();
    wire.state.selectionActions = [{ id: "invalid" }]; expect(decodeGMCheckpoint(wire)).toBeNull();
  });
});
