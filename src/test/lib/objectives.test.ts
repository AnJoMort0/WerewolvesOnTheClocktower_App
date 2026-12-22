import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { createDogWolfState } from "@/lib/dogWolf";
import { resolveObjectives, objectiveRole } from "@/lib/objectives";
import { changeObjective, revertObjectiveAction, applyHarlotObjective, sealObjectiveActions } from "@/lib/objectiveActions";
import { projectGMCharacters } from "@/lib/gmRosterProjection";
import { parsePlayerCharacterMetadata } from "@/lib/playerCharacter";
import { detectAutomaticVictory, getVictoryStateSignature, playerWinsVictoryGroup, type VictoryPlayer } from "@/lib/victory";
import { startGameplayCycle } from "@/lib/gameplayActions";
import { resetPowerUses } from "@/lib/powerUsage";
import { applySourceEffect, effectSource, sealSourceEffects } from "@/lib/sourceEffects";
import { applyAttack } from "@/lib/attackState";
import { finalizeDeaths, inheritActorAfterDeath } from "@/lib/deathLifecycle";

const fixture = () => {
  const game = createGMGameState();
  game.roleAssignments = { white: "s02", second: "s02", harlot: "t08", otherHarlot: "t08", dog: "a02", a: "v02", b: "v03", cupid: "s01", secret: "as01b" };
  game.dogWolfStates.dog = createDogWolfState("harlot");
  return game;
};
const roster = (game: ReturnType<typeof fixture>) => Object.keys(game.roleAssignments).map((id, seat_position) => ({
  id, name: `Name ${id}`, seat_position, is_traveller: id.includes("Harlot") || id === "harlot", traveller_alignment: null,
}));
const victory = (game: ReturnType<typeof fixture>): VictoryPlayer[] => {
  const objectives = resolveObjectives(game, roster(game));
  return Object.keys(game.roleAssignments).map(id => ({ id, role: objectiveRole(objectives[id]) ?? game.roleAssignments[id], characterRole: game.roleAssignments[id],
    alive: !game.permanentlyDead.has(id), effects: game.playerEffects[id], objective: objectives[id] }));
};

describe("one effective objective", () => {
  it("prioritizes the couple, then Solo, ahead of faction changes without altering powers or poison eligibility", () => {
    let game = fixture(); game.playerEffects.white = new Set(["lover", "werewolf_turned", "evil_being", "villager_aligned"]);
    game = changeObjective(game, "white", "e02");
    expect(resolveObjectives(game).white).toEqual({ ref: { kind: "lovers" }, supporter: false });
    game.playerEffects.white.delete("lover");
    expect(resolveObjectives(game).white.ref).toEqual({ kind: "whiteWolf", playerId: "white" });
    game = changeObjective(game, "a", "s02", "white"); game.playerEffects.a.add("werewolf_turned");
    game.poisonTargetsBySource.harlot = "a";
    expect(resolveObjectives(game).a).toEqual({ ref: { kind: "whiteWolf", playerId: "white" }, supporter: true });
    expect(game.roleAssignments.a).toBe("v02");
  });

  it("makes the Dog follow repeated owner changes after death, with its own transformation/override taking precedence", () => {
    let game = fixture(); game.permanentlyDead.add("harlot");
    for (const objective of ["e02", "v01", "s02", "as01b", "s01"] as const) {
      game = changeObjective(game, "harlot", objective, objective === "s02" ? "white" : objective === "as01b" ? "secret" : undefined);
      expect(resolveObjectives(game).dog.ref).toEqual(resolveObjectives(game).harlot.ref);
    }
    game.dogWolfStates.dog.objectiveRoleOverride = "e01";
    expect(resolveObjectives(game).dog.ref.kind).toBe("werewolves");
    game = changeObjective(game, "dog", "s02", "second");
    expect(resolveObjectives(game).dog.ref).toEqual({ kind: "whiteWolf", playerId: "second" });
  });

  it("keeps Drunkard, Mime and Collector objectives separate from copied powers, including Collector-Dog", () => {
    const game = fixture(); game.roleAssignments.drunk = "a01"; game.drunkardReplacementRole = "s02";
    game.roleAssignments.mime = "a03"; game.mimeMechanicalRole = "s02";
    game.roleAssignments.collector = "t05"; game.dogWolfStates.collector = createDogWolfState("white");
    const objectives = resolveObjectives(game);
    expect(objectives.drunk.ref.kind).toBe("village"); expect(objectives.mime.ref.kind).toBe("village");
    expect(objectives.collector).toEqual({ ref: { kind: "whiteWolf", playerId: "white" }, supporter: true });
  });

  it("projects exactly the same identified objective to each applicable phone after checkpoint recovery", () => {
    let game = changeObjective(fixture(), "harlot", "s02", "white");
    game = decodeGMCheckpoint(JSON.parse(JSON.stringify(encodeGMCheckpoint(game))))!;
    expect(game).not.toBeNull();
    const projection = projectGMCharacters(game, roster(game)), objectives = resolveObjectives(game, roster(game));
    for (const id of Object.keys(projection)) {
      expect(parsePlayerCharacterMetadata(projection[id]).effectiveObjective).toEqual(objectives[id]);
    }
    expect(parsePlayerCharacterMetadata(projection.dog).objectiveSourceName).toBe("Name white");
    expect(projection.a).not.toContain("Name white");
  });
});

describe("identified optional supporters", () => {
  it.each([true, false])("allows Harlot and Dog survival=%s with their exact White Werewolf", alive => {
    let game = changeObjective(fixture(), "harlot", "s02", "white");
    game.permanentlyDead = new Set(Object.keys(game.roleAssignments).filter(id => id !== "white" && !(alive && ["harlot", "dog"].includes(id))));
    const players = victory(game);
    expect(detectAutomaticVictory(players)).toBe("whiteWolf");
    for (const id of ["harlot", "dog"]) expect(playerWinsVictoryGroup(players.find(p => p.id === id)!, "whiteWolf", players)).toBe(true);
    game = changeObjective(game, "otherHarlot", "s02", "second");
    game.permanentlyDead.delete("otherHarlot");
    const competing = victory(game);
    expect(detectAutomaticVictory(competing)).toBe("village");
    expect(playerWinsVictoryGroup(competing.find(p => p.id === "white")!, "whiteWolf", competing)).toBe(false);
    game.permanentlyDead.add("otherHarlot"); game.permanentlyDead.add("white"); game.permanentlyDead.delete("harlot");
    const failed = victory(game);
    expect(detectAutomaticVictory(failed)).toBe("village");
    expect(playerWinsVictoryGroup(failed.find(p => p.id === "harlot")!, "whiteWolf", failed)).toBe(false);
  });

  it("permits optional couple supporters but requires both Lovers to survive", () => {
    let game = fixture(); game.playerEffects.a = new Set(["lover"]); game.playerEffects.b = new Set(["lover"]);
    game = changeObjective(game, "harlot", "s01");
    game.permanentlyDead = new Set(["white", "second", "secret", "otherHarlot", "cupid", "dog"]);
    expect(detectAutomaticVictory(victory(game))).toBe("lovers");
    game.permanentlyDead.add("harlot"); expect(detectAutomaticVictory(victory(game))).toBe("lovers");
    game.permanentlyDead.add("b");
    const failed = victory(game);
    expect(detectAutomaticVictory(failed)).toBe("village");
    expect(playerWinsVictoryGroup(failed.find(p => p.id === "a")!, "lovers", failed)).toBe(false);
  });

  it("anchors Secret Lover supporters to the Secret Lover and the surviving partner", () => {
    let game = fixture(); game.playerEffects.a = new Set(["lover"]); game.playerEffects.secret = new Set(["lover"]);
    game = changeObjective(game, "harlot", "as01b", "secret");
    game.permanentlyDead = new Set(["white", "second", "b", "otherHarlot", "cupid"]);
    expect(detectAutomaticVictory(victory(game))).toBe("secretLover");
    game.permanentlyDead.add("harlot"); game.permanentlyDead.add("dog");
    expect(detectAutomaticVictory(victory(game))).toBe("secretLover");
    game.permanentlyDead.add("secret");
    const failed = victory(game);
    expect(detectAutomaticVictory(failed)).toBe("village");
    expect(playerWinsVictoryGroup(failed.find(p => p.id === "a")!, "secretLover", failed)).toBe(false);
  });
});

describe("objective correction and suggestion recovery", () => {
  it("does not acquire the now-prohibited Harlot power or its objective action", () => {
    const initial = fixture(); initial.roleAssignments.actor = "a04";
    const attack = applyAttack(initial, { attackKind: "manual", source: { kind: "manual", playerId: null,
      powerId: "manual", mechanicalRole: "manual", label: "manual" }, targetId: "harlot", selectedTargetId: "harlot",
      blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] });
    let game = inheritActorAfterDeath(finalizeDeaths(attack.state, ["harlot"]), "actor", "harlot", initial.roleAssignments);
    game = applyHarlotObjective(game, "actor", "a", false);
    expect(game.alignmentOverrides.a).toBeUndefined();
    expect(game.objectiveActions).toEqual([]); expect(game.actorCopiedRole).toBeNull();
    expect(game.usedTravellerPowerIds.has("actor")).toBe(false);
  });

  it("keeps repeated Harlots' uses, objectives and dependent catches independent", () => {
    const initial = fixture();
    let game = applySourceEffect(initial, { source: effectSource(initial, "harlot", "t08"), targetId: "a", effect: "caught" });
    game = applyHarlotObjective(game, "harlot", "a", false);
    game = sealObjectiveActions(initial, sealSourceEffects(initial, game, () => null), () => null, role => role);
    const first = game.objectiveActions[0];
    expect(first.effectIds).toHaveLength(1);
    game = applyHarlotObjective(game, "otherHarlot", "b", false);
    const second = game.objectiveActions[1];
    game = revertObjectiveAction(game, first.id);
    expect(game.usedTravellerPowerIds).toEqual(new Set(["otherHarlot"]));
    expect(game.objectiveActions.find(a => a.id === second.id)?.reverted).toBe(false);
    expect(game.sourceEffects.applications.find(a => a.id === first.effectIds[0])?.reverted).toBe(true);
    expect(game.alignmentOverrides.a).toBeUndefined(); expect(game.alignmentOverrides.b).toBe("v01");
  });

  it("reverts an earlier change without erasing a later independent choice, source death or unrelated effects", () => {
    let game = changeObjective(fixture(), "a", "s02", "white"); const first = game.objectiveActions[0].id;
    game = changeObjective(game, "a", "as01b", "secret"); const second = game.objectiveActions[1].id;
    game.playerEffects.a.add("host"); game.permanentlyDead.add("white");
    game = revertObjectiveAction(game, first);
    expect(resolveObjectives(game).a.ref).toEqual({ kind: "secretLover", playerId: "secret" });
    game = revertObjectiveAction(game, second);
    expect(resolveObjectives(game).a.ref.kind).toBe("village"); expect(game.playerEffects.a.has("host")).toBe(true);
    expect(revertObjectiveAction(game, second)).toBe(game);
    const next = changeObjective(game, "a", "s02", "white"), id = next.objectiveActions[2].id;
    next.gameplay = startGameplayCycle(next.gameplay, 2); next.nightNumber = 2;
    expect(revertObjectiveAction(next, id)).toBe(next); expect(resolveObjectives(next).a.ref.kind).toBe("whiteWolf");
  });

  it("links logs and refunds only the specific source's original use allocation", () => {
    const initial = fixture(); let game = applyHarlotObjective(initial, "harlot", "a", false);
    game = sealObjectiveActions(initial, game, () => null, role => role);
    const action = game.objectiveActions[0];
    expect(game.gameLogEvents.filter(l => l.actionId === action.id)).toHaveLength(1);
    game = resetPowerUses(game, "harlot", "t08"); game.usedTravellerPowerIds.add("harlot");
    game = revertObjectiveAction(game, action.id);
    expect(game.usedTravellerPowerIds.has("harlot")).toBe(true);
    expect(game.gameLogEvents).toHaveLength(0);
  });

  it.each(["e02", "v01"] as const)("logs faction %s without a misleading character subtitle", role => {
    const before = fixture(); before.roleAssignments.a = "f01";
    const next = sealObjectiveActions(before, changeObjective(before, "a", role, undefined, "a", "a", "f01"),
      () => null, () => "Character name must not appear");
    expect(next.gameLogEvents[0].effect).toBe(role === "e02" ? "evil_being" : "villager_aligned");
    expect(next.gameLogEvents[0].detail).toBeUndefined();
  });

  it("changes declined-victory signatures for ability identity, support target and supporter state, preserving order stability", () => {
    let game = changeObjective(fixture(), "harlot", "s02", "white");
    const players = victory(game), signature = getVictoryStateSignature(players, "day:1");
    expect(getVictoryStateSignature([...players].reverse(), "day:1")).toBe(signature);
    game = changeObjective(game, "harlot", "s02", "second");
    expect(getVictoryStateSignature(victory(game), "day:1")).not.toBe(signature);
    expect(getVictoryStateSignature(players.map(p => p.id === "a" ? { ...p, characterRole: "m01" } : p), "day:1")).not.toBe(signature);
    expect(getVictoryStateSignature(players.map(p => p.id === "harlot" ? { ...p, objective: { ...p.objective!, supporter: false } } : p), "day:1")).not.toBe(signature);
    expect(detectAutomaticVictory(players.map(p => ({ ...p, alive: false })))).toBeNull();
  });

  it("rejects unbound, missing-source and malformed checkpoint objectives and old versions", () => {
    const game = changeObjective(fixture(), "harlot", "s02", "white");
    const encoded = () => JSON.parse(JSON.stringify(encodeGMCheckpoint(game)));
    const unbound = encoded(); delete unbound.state.objectiveSupportTargets.harlot;
    expect(decodeGMCheckpoint(unbound)).toBeNull();
    const missing = encoded(); missing.state.objectiveSupportTargets.harlot = "missing";
    expect(decodeGMCheckpoint(missing)).toBeNull();
    const malformed = encoded(); malformed.state.objectiveActions[0].after.role = "m01";
    expect(decodeGMCheckpoint(malformed)).toBeNull();
    const old = encoded(); old.version = 7; expect(decodeGMCheckpoint(old)).toBeNull();
  });
});
