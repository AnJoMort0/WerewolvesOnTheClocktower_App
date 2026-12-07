import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { createDogWolfState, advanceDogWolfStateForNight } from "@/lib/dogWolf";
import { toggleLover, protectCouple, replaceLover, loverIds, reconcileRelationships, revertRelationship, sealRelationships } from "@/lib/relationships";
import { applySourceEffect, effectSource, sealSourceEffects, revertSourceEffect, expireSourceEffects } from "@/lib/sourceEffects";
import { applyAttack, revertAttackEvent, saveAttacks } from "@/lib/attackState";
import { finalizeDeaths, identifyDeaths, reconcileDeaths, reconcileLovers, inheritActorAfterDeath, collectDeadPower, returnFromDeath, linkDeathConsequence, exchangeDogGraveRoles } from "@/lib/deathLifecycle";
import { readPowerState, powerRoles, resetPowerUses } from "@/lib/powerUsage";
import { resolveObjectives } from "@/lib/objectives";
import { changeObjective, revertObjectiveAction } from "@/lib/objectiveActions";
import { projectGMCharacters } from "@/lib/gmRosterProjection";
import { parsePlayerCharacterMetadata } from "@/lib/playerCharacter";
import { detectAutomaticVictory, getVictoryStateSignature, playerWinsVictoryGroup } from "@/lib/victory";
import { startGameplayCycle } from "@/lib/gameplayActions";
import { getPhoneView, applyPhoneCommand, type PhonePlayer, type PhoneSession } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { TRAVELLER_ROLES } from "@/lib/roles";

function fixture() {
  const g = createGMGameState();
  g.roleAssignments = { cupid: "s01", actor: "a04", dog: "a02", collector: "t05", collector2: "t05", mime: "a03", a: "v02", b: "v03", secret: "as01b", wolf: "e01", harlot: "t08" };
  g.playerEffects = { a: new Set(), b: new Set() };
  return g;
}
const pair = (g = fixture()) => reconcileRelationships(toggleLover(toggleLover(g, "a", "cupid"), "b", "cupid"));
const hit = (g: GMGameState, targetId: string, attackKind: Parameters<typeof applyAttack>[1]["attackKind"] = "manual") => applyAttack(g, {
  attackKind, source: { kind: "manual", playerId: null, powerId: "manual", mechanicalRole: "manual", label: "manual" },
  targetId, selectedTargetId: targetId, blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [],
});
const settle = (g: GMGameState) => reconcileLovers(identifyDeaths(reconcileDeaths(g), powerRoles(g)));
const restore = (g: GMGameState) => decodeGMCheckpoint(JSON.parse(JSON.stringify(encodeGMCheckpoint(g))))!;
const arrow = (g: GMGameState, id: string) => sealSourceEffects(g, protectCouple(g, id, false), () => null);
const roster = (g: GMGameState) => Object.keys(g.roleAssignments).map((id, seat_position) => ({ id, name: `Name ${id}`, seat_position, is_traveller: g.roleAssignments[id].startsWith("t"), traveller_alignment: null }));
const victory = (g: GMGameState) => {
  const objectives = resolveObjectives(g);
  return Object.entries(g.roleAssignments).map(([id, role]) => ({ id, role, alive: !g.permanentlyDead.has(id), effects: g.playerEffects[id], objective: objectives[id] }));
};

describe("Traveller copy prohibition", () => {
  it.each(TRAVELLER_ROLES)("excludes %s at selection and at direct or nested acquisition", role => {
    const g = fixture(); g.roleAssignments.a = role;
    const dead = finalizeDeaths(hit(g, "a").state, ["a"]);
    expect(inheritActorAfterDeath(dead, "actor", "a", g.roleAssignments).actorCopiedRole).toBeNull();
    expect(collectDeadPower(dead, "collector", "a", role).collectorCopies).toEqual({});
    const dog = createDogWolfState("a"); g.dogWolfStates.dog = dog;
    expect(powerRoles(g).dog).toBe("a02");
    dog.actorModeActive = true; dog.actorIdolPlayerId = "a";
    expect(advanceDogWolfStateForNight(dog, g.roleAssignments, ["a"], null).independentRole).toBeNull();
    const players: PhonePlayer[] = ["a", "b"].map(id => ({ id, name: id, seat_position: 0, dead: false, redX: false,
      abilityRole: g.roleAssignments[id], displayRole: g.roleAssignments[id], evil: false, werewolfTurned: false, mime: false, canWake: true, powerless: false }));
    for (const mode of [PHONE_MODE.ACTOR_CHOOSE_IDOL, PHONE_MODE.ACTOR_CHANGE_IDOL, PHONE_MODE.WOLF_DOG_CHOOSE_OWNER]) {
      const session: PhoneSession = { id: "selection", lineKey: "line", mode, participantIds: ["actor"], sourcePlayerId: "actor", votes: {}, sequences: {} };
      expect(getPhoneView(session, "actor", { players, packBlocked: false })?.players.find(p => p.id === "a")?.selectable).toBe(false);
    }
    // A selected non-Traveller can change before death; acquisition revalidates.
    dead.roleAssignments.a = "a01";
    expect(inheritActorAfterDeath(dead, "actor", "a", { ...dead.roleAssignments, a: role }).actorCopiedRole).toBeNull();
  });

  it("retains a real Grave Robber/Traveller exchange, fresh uses, objectives, return and correction", () => {
    const g = fixture(); g.roleAssignments.actor = "a05"; g.roleAssignments.a = "t08";
    g.usedTravellerPowerIds.add("actor");
    const attack = hit(g, "a"), dead = finalizeDeaths(attack.state, ["a"]);
    let exchanged = resetPowerUses({ ...dead, roleAssignments: { ...dead.roleAssignments, actor: "t08", a: "a05" } }, "actor", "t08");
    exchanged = linkDeathConsequence(dead, exchanged, [exchanged.gameplay.deaths.records[0].id], "grave-exchange");
    exchanged = restore(exchanged); expect(exchanged.roleAssignments.actor).toBe("t08");
    expect(exchanged.usedTravellerPowerIds.has("actor")).toBe(false);
    expect(resolveObjectives(exchanged).actor.ref.kind).toBe("village");
    expect(returnFromDeath(exchanged, "a").roleAssignments.a).toBe("a05");
    const corrected = reconcileDeaths(revertAttackEvent(exchanged, attack.attack.id));
    expect(corrected.roleAssignments.actor).toBe("a05"); expect(corrected.roleAssignments.a).toBe("t08");
    expect(corrected.usedTravellerPowerIds.has("actor")).toBe(true);
  });

  it.each(["v13", "t08"] as const)("preserves an Actor-Dog's real exchange with %s without copying a Traveller", role => {
    const g = fixture(); g.actorCopiedRole = "a02"; g.roleAssignments.wolf = "a05";
    g.dogWolfStates.actor = createDogWolfState("wolf"); g.roleAssignments.a = role;
    g.judgeCharges = 2; g.usedTravellerPowerIds.add("actor");
    const death = hit(g, "a"), dead = finalizeDeaths(death.state, ["a"]);
    let exchanged = exchangeDogGraveRoles(dead, "actor", "a");
    exchanged = linkDeathConsequence(dead, exchanged, [exchanged.gameplay.deaths.records[0].id], "grave-exchange");
    exchanged = restore(exchanged); expect(exchanged).not.toBeNull();
    expect(exchanged.roleAssignments.a).toBe("a02"); expect(powerRoles(exchanged).actor).toBe(role);
    expect(exchanged.actorCopiedRole).toBe(role === "t08" ? null : role);
    expect(exchanged.roleAssignments.actor).toBe(role === "t08" ? role : "a04");
    if (role === "v13") expect(readPowerState(exchanged, "actor").judgeCharges).toBe(0);
    expect(exchanged.usedTravellerPowerIds.has("actor")).toBe(false);
    expect(returnFromDeath(exchanged, "a").roleAssignments.a).toBe("a02");
    const corrected = reconcileDeaths(revertAttackEvent(exchanged, death.attack.id));
    expect(corrected.actorCopiedRole).toBe("a02"); expect(corrected.roleAssignments.actor).toBe("a04");
    expect(corrected.dogWolfStates.actor.ownerPlayerId).toBe("wolf");
    expect(corrected.usedTravellerPowerIds.has("actor")).toBe(true);
  });

  it("ends Collector-Dog access on a real Traveller exchange and restores it on erroneous-death correction", () => {
    const initial = fixture(); initial.roleAssignments.dog = "a02"; initial.roleAssignments.wolf = "a05";
    initial.dogWolfStates.dog = createDogWolfState("wolf"); initial.roleAssignments.a = "t08";
    const dogDeath = hit(initial, "dog");
    let g = collectDeadPower(finalizeDeaths(dogDeath.state, ["dog"]), "collector", "dog", "a02");
    const originalCopyId = g.collectorCopies.collector.id;
    const targetDeath = hit(g, "a"); g = finalizeDeaths(targetDeath.state, ["a"]);
    g = linkDeathConsequence(g, exchangeDogGraveRoles(g, "collector", "a"), [g.gameplay.deaths.records.find(d => d.playerId === "a")!.id], "grave-exchange");
    expect(g.collectorCopies.collector).toBeUndefined(); expect(powerRoles(g).collector).toBe("t08");
    g = restore(g); expect(returnFromDeath(g, "a").roleAssignments.a).toBe("a02");
    g = reconcileDeaths(revertAttackEvent(g, targetDeath.attack.id));
    expect(g.roleAssignments.collector).toBe("t05"); expect(g.collectorCopies.collector.id).toBe(originalCopyId);
    expect(g.dogWolfStates.collector.ownerPlayerId).toBe("wolf");
  });
});

describe("single pair and independent Cupid sources", () => {
  it("gives original, Actor, Dog, repeated Collectors and Mime separate charges on the same pair", () => {
    let g = pair(); const originalDeath = hit(g, "cupid", "override");
    g = finalizeDeaths(originalDeath.state, ["cupid"]);
    g = inheritActorAfterDeath(g, "actor", "cupid", g.roleAssignments);
    g = collectDeadPower(g, "collector", "cupid", "s01");
    g = collectDeadPower(g, "collector2", "cupid", "s01");
    g.dogWolfStates.dog = createDogWolfState("actor"); g.mimeMechanicalRole = "s01";
    g = reconcileRelationships(g);
    for (const id of ["actor", "dog", "collector", "collector2", "mime"]) {
      const before = g; g = arrow(g, id);
      expect(readPowerState(g, id).cupidCharges).toBe(id === "mime" ? 0 : 1);
      expect(loverIds(g)).toEqual(["a", "b"]);
      expect(toggleLover(g, "wolf", id)).toBe(g);
      expect(g.playerEffects.a.has("immunity_cupid")).toBe(true); expect(g.playerEffects.b.has("immunity_cupid")).toBe(true);
      const app = g.sourceEffects.applications.find(a => !before.sourceEffects.applications.includes(a))!;
      const corrected = revertSourceEffect(g, app.id);
      expect(readPowerState(corrected, id).cupidCharges).toBe(0);
    }
    g = restore(g);
    const projection = projectGMCharacters(g, roster(g));
    for (const id of ["cupid", "actor", "dog", "collector", "collector2", "mime"]) expect(parsePlayerCharacterMetadata(projection[id]).cupidCoupleNames).toEqual(["Name a", "Name b"]);
    for (const id of ["a", "b", "secret", "wolf", "harlot"]) expect(parsePlayerCharacterMetadata(projection[id]).cupidCoupleNames).toBeUndefined();
    const action = g.sourceEffects.applications.find(a => a.source.playerId === "collector")!;
    g = reconcileDeaths(revertSourceEffect(g, action.id));
    expect(g.playerEffects.a.has("immunity_cupid")).toBe(true);
    expect(readPowerState(g, "collector2").cupidCharges).toBe(1);
  });

  it("retains the pair and support after legitimate copy loss; correction removes erroneous support and actions", () => {
    let g = pair(); g.playerEffects.cupid = new Set(["idol"]);
    const death = hit(g, "cupid", "override");
    g = inheritActorAfterDeath(finalizeDeaths(death.state, ["cupid"]), "actor", "cupid", g.roleAssignments);
    g = reconcileRelationships(g); g = arrow(g, "actor");
    const returned = reconcileRelationships(returnFromDeath(g, "cupid"));
    expect(returned.actorCopiedRole).toBeNull(); expect(loverIds(returned)).toEqual(["a", "b"]);
    expect(resolveObjectives(returned).actor).toEqual({ ref: { kind: "lovers" }, supporter: true });
    const corrected = reconcileRelationships(reconcileDeaths(revertAttackEvent(g, death.attack.id)));
    expect(corrected.relationships.cupidSupport.some(s => s.source.playerId === "actor")).toBe(false);
    expect(corrected.playerEffects.a.has("immunity_cupid")).toBe(false);
    expect(corrected.gameLogEvents.some(l => l.actor?.id === "actor")).toBe(false);
  });

  it.each(["group-hunt", "individual", "fire", "tetanus", "suicide", "execution", "permanent"] as const)("protects both Lovers against %s and expires at dawn", kind => {
    let g = arrow(pair(), "cupid");
    for (const id of ["a", "b"]) { g = hit(g, id, kind).state; expect(g.playerStatuses[id]).toBe("alive"); }
    g = expireSourceEffects(g, "dawn", 1);
    expect(g.playerEffects.a.has("immunity_cupid")).toBe(false); expect(g.playerEffects.b.has("immunity_cupid")).toBe(false);
    expect(readPowerState(g, "cupid").cupidCharges).toBe(1);
  });

  it("rejects poisoned arrows and exhausted sources; a fresh life cannot receive an old refund", () => {
    const g = pair(); expect(protectCouple(g, "cupid", true)).toBe(g);
    let used = arrow(arrow(g, "cupid"), "cupid"); expect(protectCouple(used, "cupid", false)).toBe(used);
    const app = used.sourceEffects.applications[0]; used = resetPowerUses(used, "cupid"); used.cupidCharges = 1;
    expect(revertSourceEffect(used, app.id).cupidCharges).toBe(1);
  });

  it("saves or reverts only dependent deaths, preserving independent attacks and suicide immunity", () => {
    const root = hit(pair(), "a"); let g = settle(root.state);
    expect(g.playerStatuses.b).toBe("dead-this-night");
    const independent = hit(g, "b"); g = independent.state;
    g = reconcileDeaths(saveAttacks(g, "a", effectSource(g, "wolf", "e03")));
    expect(g.playerStatuses.a).toBe("alive"); expect(g.playerStatuses.b).toBe("dead-this-night");
    g = reconcileDeaths(revertAttackEvent(g, independent.attack.id)); expect(g.playerStatuses.b).toBe("alive");
    let immune = pair(); immune.playerEffects.b.add("immunity_full"); immune = settle(hit(immune, "a").state);
    expect(immune.playerStatuses.a).toBe("dead-this-night"); expect(immune.playerStatuses.b).toBe("alive");
  });

  it("corrects pair-derived protection, suicide and logs without undoing unrelated later choices", () => {
    const initial = fixture(); let g = sealRelationships(initial, pair(initial), () => null);
    const pairAction = g.relationships.actions[1];
    g = settle(hit(g, "a").state); const independent = hit(g, "b"); g = independent.state;
    g = changeObjective(g, "wolf", "s01");
    g = applySourceEffect(g, { source: effectSource(g, "wolf", "e02"), targetId: "secret", effect: "poison" });
    g = reconcileDeaths(revertRelationship(g, pairAction.id));
    expect(g.playerStatuses.b).toBe("dead-this-night"); expect(g.alignmentOverrides.wolf).toBe("s01");
    expect(Object.values(g.poisonTargetsBySource)).toContain("secret");
    expect(g.gameLogEvents.some(l => l.actionId === pairAction.id)).toBe(false);
    g = reconcileDeaths(revertAttackEvent(g, independent.attack.id)); expect(g.playerStatuses.b).toBe("alive");
    let protectedPair = arrow(pair(), "cupid");
    protectedPair = revertRelationship(protectedPair, protectedPair.relationships.actions[1].id);
    expect(protectedPair.cupidCharges).toBe(0); expect(protectedPair.playerEffects.a.has("immunity_cupid")).toBe(false);
  });

  it("Secret Lover cannot discover protected identities, replaces one member and corrects source-specific changes", () => {
    let g = pair(); const protectedPair = arrow(g, "cupid");
    expect(replaceLover(protectedPair, "secret", "a", false)).toBe(protectedPair);
    expect(replaceLover(g, "secret", "a", true)).toBe(g);
    g = replaceLover(g, "secret", "a", false); expect(loverIds(g)).toEqual(["a", "secret"]);
    expect(replaceLover(g, "secret", "a", false)).toBe(g);
    const replacement = g.relationships.actions[g.relationships.actions.length - 1];
    g = changeObjective(g, "harlot", "as01b", "secret"); g.dogWolfStates.dog = createDogWolfState("harlot");
    const objectives = resolveObjectives(g);
    for (const id of ["cupid", "harlot", "dog"]) expect(objectives[id]).toEqual({ ref: { kind: "secretLover", playerId: "secret" }, supporter: true });
    const signature = getVictoryStateSignature(victory(g), "night:1");
    g = revertRelationship(g, replacement.id); expect(loverIds(g)).toEqual(["a", "b"]);
    expect(g.alignmentOverrides.harlot).toBe("as01b");
    expect(getVictoryStateSignature(victory(g), "night:1")).not.toBe(signature);
  });

  it("conceals the replacement from the former Lover until a deliberate later objective change", () => {
    let g = changeObjective(pair(), "b", "e02");
    g = replaceLover(g, "secret", "a", false);
    const projected = () => parsePlayerCharacterMetadata(projectGMCharacters(g, roster(g)).b);
    expect(resolveObjectives(g).b.ref.kind).toBe("werewolves");
    expect(projected().effectiveObjective?.ref.kind).toBe("lovers");
    g = restore(g); expect(projected().effectiveObjective?.ref.kind).toBe("lovers");
    g = changeObjective(g, "b", "v01");
    expect(projected().effectiveObjective?.ref.kind).toBe("village");
    g = revertObjectiveAction(g, g.objectiveActions[g.objectiveActions.length - 1].id);
    expect(projected().effectiveObjective?.ref.kind).toBe("lovers");
    const replacement = g.relationships.actions[g.relationships.actions.length - 1];
    g = revertRelationship(g, replacement.id); expect(g.relationships.concealedLovers).toEqual([]);
  });

  it("requires both Lovers alive with living or dead supporters, retains membership on return and preserves Tie", () => {
    let g = pair(); g = changeObjective(g, "harlot", "s01"); g.dogWolfStates.dog = createDogWolfState("harlot");
    g.permanentlyDead = new Set(["actor", "collector", "collector2", "mime", "secret", "wolf"]);
    for (const dead of [false, true]) {
      if (dead) for (const id of ["harlot", "cupid", "dog"]) g.permanentlyDead.add(id);
      const players = victory(g); expect(detectAutomaticVictory(players)).toBe("lovers");
      expect(playerWinsVictoryGroup(players.find(p => p.id === "cupid")!, "lovers", players)).toBe(true);
    }
    const root = hit(g, "a"); g = finalizeDeaths(settle(root.state), ["a", "b"]);
    g = returnFromDeath(g, "a"); g = settle(g);
    expect(g.playerStatuses.a).toBe("alive"); expect(loverIds(g)).toEqual(["a", "b"]);
    const returned = victory(g);
    expect(detectAutomaticVictory(returned)).toBe("village");
    expect(playerWinsVictoryGroup(returned.find(p => p.id === "a")!, "lovers", returned)).toBe(false);
    g.permanentlyDead.add("a"); expect(detectAutomaticVictory(victory(g))).toBeNull();
  });

  it("compacts the correction window while retaining pair/support and strictly rejects malformed recovery", () => {
    let g = pair(); g = restore(g); expect(g).not.toBeNull();
    const actionId = g.relationships.actions[0].id;
    g.gameplay = startGameplayCycle(g.gameplay, 2); g.nightNumber = 2;
    g.relationships.actions = [];
    expect(revertRelationship(g, actionId)).toBe(g); expect(loverIds(restore(g))).toEqual(["a", "b"]);
    const encoded = () => JSON.parse(JSON.stringify(encodeGMCheckpoint(pair())));
    const bad = encoded(); bad.state.relationships.actions[0].added = ["missing"]; expect(decodeGMCheckpoint(bad)).toBeNull();
    const future = encoded(); future.state.relationships.actions[0].requiredActionIds = ["future"]; expect(decodeGMCheckpoint(future)).toBeNull();
    const old = encoded(); old.version = 8; expect(decodeGMCheckpoint(old)).toBeNull();
    const nested = encoded(); nested.state.actorCopiedRole = "t08"; expect(decodeGMCheckpoint(nested)).toBeNull();
    const mime = encoded(); mime.state.mimeMechanicalRole = "t08"; expect(decodeGMCheckpoint(mime)).toBeNull();
    const dog = pair(); dog.dogWolfStates.dog = { ...createDogWolfState("cupid"), independentRole: "t08" };
    expect(decodeGMCheckpoint(encodeGMCheckpoint(dog))).toBeNull();
  });

  it("keeps an impossible correction within one pair and requests GM review without choosing a partner", () => {
    let g = pair(); g = toggleLover(g, "a"); const removed = g.relationships.actions[2].id;
    g = toggleLover(g, "wolf"); const added = g.relationships.actions[3].id;
    g = revertRelationship(g, removed);
    expect(loverIds(g)).toEqual(["a", "b"]); expect(g.relationships.corrections).toEqual([added]);
    g = revertRelationship(g, added); expect(g.relationships.corrections).toEqual([]);
  });

  it("phone confirmations reject a target that became a Traveller and protect Cupid identities", () => {
    const phone = (id: string, abilityRole: PhonePlayer["abilityRole"], extra: Partial<PhonePlayer> = {}): PhonePlayer => ({
      id, name: id, abilityRole, displayRole: abilityRole, seat_position: 0, dead: false, redX: false,
      evil: false, werewolfTurned: false, mime: false, canWake: true, powerless: false, ...extra,
    });
    const session: PhoneSession = { id: "choice", mode: PHONE_MODE.ACTOR_CHOOSE_IDOL, lineKey: "line", sourcePlayerId: "actor", participantIds: ["actor"], votes: {}, sequences: {} };
    const world = { packBlocked: false, players: [phone("actor", "a04"), phone("a", "t08")] };
    expect(applyPhoneCommand(session, "actor", { id: "command", sessionId: "choice", sequence: 1, type: "confirm", targetPlayerId: "a" }, world).action).toBeUndefined();
    const check: PhoneSession = { ...session, sourcePlayerId: "secret", participantIds: ["secret"], mode: PHONE_MODE.SECRET_LOVER_CHECK };
    const result = applyPhoneCommand(check, "secret", { id: "command", sessionId: "choice", sequence: 1, type: "confirm", targetPlayerId: "a" }, {
      packBlocked: false, players: [phone("secret", "as01b"), phone("a", "v02", { lover: true, identityProtected: true })],
    });
    expect(result.session?.approvalResult).toBe("denied"); expect(result.action).toBeUndefined();
  });
});
