import { describe, expect, it } from "vitest";
import { detectAutomaticVictory, getVictoryStateSignature, playerWinsAnyVictoryGroup, playerWinsVictoryGroup, type VictoryPlayer } from "@/lib/victory";
import type { RoleId } from "@/lib/roles";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { normalizeStatusEffectSet } from "@/lib/effects";
import { objectiveRole, resolveObjectives } from "@/lib/objectives";
import { applySourceEffect, effectSource } from "@/lib/sourceEffects";
import { applyAttack, revertAttackEvent } from "@/lib/attackState";
import { finalizeDeaths, reconcileDeaths } from "@/lib/deathLifecycle";
import { changeObjective, revertObjectiveAction, applyHarlotObjective } from "@/lib/objectiveActions";
import { convertVampireTarget, revertReturnAction } from "@/lib/returnActions";
import { powerRoles } from "@/lib/powerUsage";
import { createDogWolfState } from "@/lib/dogWolf";
import { EMPTY_ACTOR_POWER_STATE } from "@/lib/actor";

const player = (
  id: string,
  role: RoleId,
  alive = true,
  effects: string[] = [],
): VictoryPlayer => ({ id, role, alive, effects });

function project(game: GMGameState, roster: Parameters<typeof resolveObjectives>[1] = []): VictoryPlayer[] {
  const objectives = resolveObjectives(game, roster), abilities = powerRoles(game);
  return Object.keys(game.roleAssignments).map(id => ({ id, role: objectiveRole(objectives[id]) ?? game.roleAssignments[id],
    characterRole: abilities[id], objective: objectives[id], alive: !game.permanentlyDead.has(id), effects: game.playerEffects[id] }));
}
const restored = (game: GMGameState) => {
  const decoded = decodeGMCheckpoint(JSON.parse(JSON.stringify(encodeGMCheckpoint(game))));
  expect(decoded).not.toBeNull();
  return decoded!;
};
const attack = (game: GMGameState, targetId: string) => applyAttack(game, {
  attackKind: "manual", targetId, selectedTargetId: targetId,
  source: { kind: "manual", playerId: null, powerId: "manual", mechanicalRole: "manual", label: "manual" },
  blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [],
});

describe("detectAutomaticVictory", () => {
  const endgames: { name: string; players: VictoryPlayer[]; expected: ReturnType<typeof detectAutomaticVictory> }[] = [
    { name: "village", players: [player("villager", "v02"), player("wolf", "e01", false)], expected: "village" },
    { name: "Village with unfulfilled Lovers and Cupid", players: [player("villager", "v01"),
      player("a", "v02", true, ["lover"]), player("b", "v03", true, ["lover"]), player("cupid", "s01"),
      player("wolf", "e01", false)], expected: "village" },
    { name: "Evil faction including a non-Werewolf", players: [player("wolf", "e01"), player("witch", "e02")], expected: "werewolves" },
    { name: "White Werewolf with living and dead supporters", players: [player("white", "s02"),
      ...[true, false].map((alive, index): VictoryPlayer => ({ ...player(`support${index}`, "t08", alive),
        objective: { ref: { kind: "whiteWolf", playerId: "white" }, supporter: true } }))], expected: "whiteWolf" },
    { name: "couple with Cupid", players: [player("one", "v02", true, ["lover"]), player("two", "v03", true, ["lover"]),
      player("cupid", "s01")], expected: "lovers" },
    { name: "Secret Lover with partner", players: [player("secret", "as01b"), player("partner", "v02", true, ["lover"])], expected: "secretLover" },
    { name: "ongoing game", players: [player("wolf", "e01"), player("villager", "v02")], expected: null },
  ];

  it.each(endgames)("real source poison preserves $name outcomes for every player", ({ players, expected }) => {
    const groups = ["village", "werewolves", "whiteWolf", "lovers", "secretLover"] as const;
    const outcomes = (roster: VictoryPlayer[]) => roster.map(p => groups.map(group => playerWinsVictoryGroup(p, group, roster)));
    const state = createGMGameState();
    const witchId = players.find(p => p.role === "e02")?.id ?? "poisoner";
    state.roleAssignments = Object.fromEntries(players.map(p => [p.id, p.role]));
    if (!(witchId in state.roleAssignments)) {
      state.roleAssignments[witchId] = "e02";
      state.permanentlyDead.add(witchId);
    }
    for (const p of players) {
      state.playerEffects[p.id] = normalizeStatusEffectSet(p.effects);
      if (!p.alive) state.permanentlyDead.add(p.id);
      if (p.objective?.ref.kind === "whiteWolf" && p.objective.supporter) {
        state.alignmentOverrides[p.id] = "s02";
        state.objectiveSupportTargets[p.id] = p.objective.ref.playerId;
      }
    }
    const project = (game: typeof state): VictoryPlayer[] => {
      const objectives = resolveObjectives(game);
      return Object.keys(game.roleAssignments).map(id => ({ id, role: objectiveRole(objectives[id]) ?? game.roleAssignments[id],
        characterRole: game.roleAssignments[id], alive: !game.permanentlyDead.has(id),
        effects: game.playerEffects[id], objective: objectives[id] }));
    };
    const healthy = project(state), healthyOutcomes = outcomes(healthy);
    expect(detectAutomaticVictory(healthy)).toBe(expected);
    for (const p of players) {
      const changed = applySourceEffect(state, { source: effectSource(state, witchId, "e02"), targetId: p.id, effect: "poison" });
      expect(Object.values(changed.poisonTargetsBySource)).toContain(p.id);
      const poisoned = project(changed);
      expect(detectAutomaticVictory(poisoned)).toBe(expected);
      expect(outcomes(poisoned)).toEqual(healthyOutcomes);
      expect(getVictoryStateSignature(poisoned, "tribunal")).toBe(getVictoryStateSignature(healthy, "tribunal"));
    }
  });

  it.each(endgames)("leaves simultaneous final deaths in $name to the GM Tie flow", ({ players }) => {
    const dead = players.map(p => ({ ...p, alive: false }));
    expect(detectAutomaticVictory(dead)).toBeNull();
    for (const p of dead) {
      for (const group of ["whiteWolf", "lovers", "secretLover"] as const) {
        expect(playerWinsVictoryGroup(p, group, dead)).toBe(false);
      }
    }
    expect(detectAutomaticVictory([])).toBeNull();
  });

  it("keeps Solo supporters out of faction victories despite retained Werewolf powers", () => {
    const converted: VictoryPlayer = { ...player("converted", "v02", true, ["werewolf_turned"]),
      objective: { ref: { kind: "whiteWolf", playerId: "white" }, supporter: true } };
    expect(playerWinsVictoryGroup(converted, "werewolves")).toBe(false);
    expect(playerWinsVictoryGroup(converted, "village")).toBe(false);
    expect(playerWinsVictoryGroup(converted, "whiteWolf")).toBe(false);
  });
  it("uses the same normalized effects for all victory checks in one evaluation", () => {
    const lover: VictoryPlayer = { ...player("lover", "v01"), effects: ["namorado"].values() };
    expect(playerWinsVictoryGroup(lover, "village")).toBe(false);
  });

  it("allows living Villager Werewolves when the last Evil Werewolf is eliminated", () => {
    const goodWolf = { ...player("good", "v01", true, ["villager_aligned"]), characterRole: "m01" as const };
    expect(detectAutomaticVictory([goodWolf, player("villager", "v02")])).toBe("village");
    expect(playerWinsVictoryGroup(goodWolf, "village")).toBe(true);
    expect(detectAutomaticVictory([goodWolf, player("evil", "e01")])).toBeNull();
  });
  it("allows optional Harlot survival only with its supported White Werewolf", () => {
    const harlot: VictoryPlayer = { ...player("harlot", "t08"), objective: { ref: { kind: "whiteWolf", playerId: "wolf" }, supporter: true } };
    expect(detectAutomaticVictory([harlot, player("wolf", "s02")])).toBe("whiteWolf");
    expect(detectAutomaticVictory([harlot])).toBeNull();
    expect(playerWinsVictoryGroup(harlot, "whiteWolf", [harlot, player("wolf", "s02", false)])).toBe(false);
  });

  it("detects village victory when no living werewolf remains", () => {
    expect(detectAutomaticVictory([
      player("wolf", "e01", false),
      player("villager", "v02"),
      player("witch", "e02"),
    ])).toBe("village");
  });

  it("detects werewolf victory when only evil beings remain", () => {
    expect(detectAutomaticVictory([
      player("wolf", "e01"),
      player("witch", "e02"),
      player("villager", "v02", false),
    ])).toBe("werewolves");
  });

  it("treats the Wolf Master as a werewolf for victory", () => {
    expect(detectAutomaticVictory([
      player("master", "m06"),
      player("villager", "v02", false),
    ])).toBe("werewolves");
  });

  it("detects lovers and Cupid victory", () => {
    expect(detectAutomaticVictory([
      player("lover-a", "v02", true, ["lover"]),
      player("lover-b", "e01", true, ["lover"]),
      player("cupid", "s01"),
      player("other", "v03", false),
    ])).toBe("lovers");
  });

  it("does not award lovers victory to only one surviving tagged lover", () => {
    expect(detectAutomaticVictory([
      player("lover", "v02", true, ["lover"]),
      player("cupid", "s01"),
      player("other-lover", "v03", false, ["lover"]),
    ])).toBeNull();
  });

  it("allows the sole replaced pair to win with its optional Cupid supporter", () => {
    expect(detectAutomaticVictory([
      player("secret", "as01b", true, ["lover"]),
      player("lover", "v02", true, ["lover"]),
      player("cupid", "s01"),
    ])).toBe("secretLover");
  });

  it("does not let an unfulfilled Lover objective block Village victory", () => {
    expect(detectAutomaticVictory([
      player("wolf", "e01", false),
      player("lover", "v02", true, ["lover"]),
      player("villager", "v03"),
    ])).toBe("village");
  });

  it("allows village victory after all tagged lovers are dead", () => {
    expect(detectAutomaticVictory([
      player("wolf", "e01", false),
      player("lover", "v02", false, ["lover"]),
      player("villager", "v03"),
    ])).toBe("village");
  });

  it("keeps a Lover's Werewolf powers separate from Evil's objective", () => {
    expect(detectAutomaticVictory([
      player("lover-wolf", "e01", true, ["lover"]),
      player("witch", "e02"),
      player("villager", "v03", false),
    ])).toBe("village");
  });

  it("prioritizes a lone White Werewolf over the general werewolf condition", () => {
    expect(detectAutomaticVictory([
      player("white", "s02"),
      player("other", "v02", false),
    ])).toBe("whiteWolf");
  });

  it("lets a Dog-Wolf sharing the White Werewolf objective win with its owner", () => {
    expect(detectAutomaticVictory([
      player("white", "s02"),
      { ...player("dog", "a02"), objective: { ref: { kind: "whiteWolf", playerId: "white" }, supporter: true } },
      player("other", "v02", false),
    ])).toBe("whiteWolf");
  });

  it("keeps independent White Werewolf objectives distinct until only one survives", () => {
    const whiteWolf = player("white", "s02");
    const actor = player("actor", "s02");
    const players = [whiteWolf, actor];

    expect(detectAutomaticVictory(players)).toBeNull();
    expect(playerWinsVictoryGroup(whiteWolf, "whiteWolf", players)).toBe(false);
    expect(playerWinsVictoryGroup(actor, "whiteWolf", players)).toBe(false);
    actor.alive = false;
    expect(detectAutomaticVictory(players)).toBe("whiteWolf");
    expect(playerWinsVictoryGroup(actor, "whiteWolf", players)).toBe(false);
  });

  it("blocks werewolf victory until the White Werewolf dies", () => {
    expect(detectAutomaticVictory([
      player("white", "s02"),
      player("wolf", "e01"),
      player("villager", "v02", false),
    ])).toBeNull();
  });

  it("allows werewolf victory after the White Werewolf dies", () => {
    expect(detectAutomaticVictory([
      player("white", "s02", false),
      player("wolf", "e01"),
      player("villager", "v02", false),
    ])).toBe("werewolves");
  });

  it("detects Secret Lover victory with one surviving lover", () => {
    expect(detectAutomaticVictory([
      player("secret", "as01b"),
      player("lover", "v02", true, ["lover"]),
      player("other", "e01", false),
    ])).toBe("secretLover");
  });

  it("allows a Dog-Wolf sharing the Secret Lover objective in that endgame", () => {
    expect(detectAutomaticVictory([
      player("secret", "as01b"),
      { ...player("dog", "a02"), objective: { ref: { kind: "secretLover", playerId: "secret" }, supporter: true } },
      player("lover", "v02", true, ["lover"]),
    ])).toBe("secretLover");
  });

  it("does not trigger while villagers and werewolves both remain", () => {
    expect(detectAutomaticVictory([
      player("wolf", "e01"),
      player("villager", "v02"),
    ])).toBeNull();
  });

  it("awards Secret Lover victory to the Secret Lover and the surviving lover", () => {
    const secret = player("secret", "as01b");
    const survivingLover = player("lover", "v02", true, ["lover"]);
    const deadFormerLover = player("former", "v03", false, ["lover"]);

    const players = [secret, survivingLover, deadFormerLover];
    expect(playerWinsVictoryGroup(secret, "secretLover", players)).toBe(true);
    expect(playerWinsVictoryGroup(survivingLover, "secretLover", players)).toBe(true);
    expect(playerWinsVictoryGroup(deadFormerLover, "secretLover", players)).toBe(false);
  });

  it("supports no, some, or multiple winner groups for a tie", () => {
    const lover = player("lover", "v02", true, ["lover"]);
    const wolf = player("wolf", "e01");

    expect(playerWinsAnyVictoryGroup(lover, [])).toBe(false);
    expect(playerWinsAnyVictoryGroup(lover, ["lovers"], [lover, player("partner", "v03", true, ["lover"])])).toBe(true);
    expect(playerWinsAnyVictoryGroup(lover, ["secretLover"], [lover])).toBe(false);
    expect(playerWinsAnyVictoryGroup(wolf, ["village", "werewolves"])).toBe(true);
  });

  it.each([
    { name: "both Lovers with an unrelated survivor", solo: [player("a", "v02", true, ["lover"]), player("b", "v03", true, ["lover"]), player("cupid", "s01")] },
    { name: "Cupid after both Lovers die", solo: [player("a", "v02", false, ["lover"]), player("b", "v03", false, ["lover"]), player("cupid", "s01")] },
    { name: "White Werewolf with an unrelated survivor", solo: [player("white", "s02")] },
    { name: "independent White Werewolves", solo: [player("white", "s02"), player("copy", "s02")] },
    { name: "Secret Lover without the required partner", solo: [player("secret", "as01b")] },
  ])("awards only Village members when $name leaves a Solo objective unfulfilled", ({ solo }) => {
    const villager = player("village", "v01"), wolf = player("evil", "e01", false);
    const players = [...solo, villager, wolf];
    expect(detectAutomaticVictory(players)).toBe("village");
    expect(playerWinsVictoryGroup(villager, "village", players)).toBe(true);
    for (const p of solo) {
      expect(playerWinsVictoryGroup(p, "village", players)).toBe(false);
      expect(playerWinsAnyVictoryGroup(p, ["lovers", "whiteWolf", "secretLover"], players)).toBe(false);
    }
  });

  it("requires a Village objective to exist instead of inventing a faction winner among competing Solo players", () => {
    const players = [player("one", "s02"), player("two", "s02")];
    expect(detectAutomaticVictory(players)).toBeNull();
    const deadVillager = player("village", "v01", false);
    const roster = [...players, deadVillager];
    expect(detectAutomaticVictory(roster)).toBe("village");
    expect(playerWinsVictoryGroup(deadVillager, "village", roster)).toBe(true);
  });

  it.each([
    { name: "Lovers", expected: "lovers" as const, solo: [player("a", "v02", true, ["lover"]), player("b", "v03", true, ["lover"]), player("cupid", "s01", false)] },
    { name: "White Werewolf", expected: "whiteWolf" as const, solo: [player("white", "s02")] },
    { name: "Secret Lover", expected: "secretLover" as const, solo: [player("secret", "as01b"), player("partner", "v03", true, ["lover"])] },
  ])("prioritizes fulfilled $name over the simultaneously fulfilled Village condition", ({ expected, solo }) => {
    const deadVillager = player("village", "v01", false), players = [...solo, deadVillager];
    expect(detectAutomaticVictory(players)).toBe(expected);
    expect(detectAutomaticVictory([...players].reverse())).toBe(expected);
    expect(playerWinsVictoryGroup(deadVillager, expected, players)).toBe(false);
    for (const p of solo) expect(playerWinsVictoryGroup(p, expected, players)).toBe(true);
  });

  it("retains Evil's existing priority when both faction predicates are fulfilled", () => {
    const witch = player("witch", "e02"), deadVillager = player("village", "v01", false);
    expect(detectAutomaticVictory([witch, deadVillager])).toBe("werewolves");
    // The GM can still explicitly select Village or multiple Tie groups.
    expect(playerWinsVictoryGroup(deadVillager, "village", [witch, deadVillager])).toBe(true);
    expect(playerWinsAnyVictoryGroup(witch, ["village", "werewolves"], [witch, deadVillager])).toBe(true);
  });

  it("does not let absent, dead or mismatched supported Solo sources create a winner", () => {
    const supporter: VictoryPlayer = { ...player("support", "t08"),
      objective: { ref: { kind: "whiteWolf", playerId: "missing" }, supporter: true } };
    const white = player("white", "s02"), villager = player("village", "v01", false);
    const players = [supporter, white, villager];
    expect(detectAutomaticVictory(players)).toBe("village");
    expect(playerWinsVictoryGroup(supporter, "whiteWolf", players)).toBe(false);
    expect(playerWinsVictoryGroup(white, "whiteWolf", players)).toBe(false);
    supporter.alive = false;
    expect(detectAutomaticVictory(players)).toBe("whiteWolf");
    expect(playerWinsVictoryGroup(supporter, "whiteWolf", players)).toBe(false);
  });
});

describe("victory from authoritative gameplay projections", () => {
  it("waits for permanent death, preserves independent causes and restores a threat on correction after recovery", () => {
    const initial = createGMGameState(); initial.roleAssignments = { wolf: "e01", village: "v01", cupid: "s01" };
    const first = attack(initial, "wolf"), second = attack(first.state, "wolf");
    expect(second.state.playerStatuses.wolf).toBe("dead-this-night");
    expect(detectAutomaticVictory(project(second.state))).toBeNull();
    let game = restored(finalizeDeaths(second.state, ["wolf"]));
    expect(detectAutomaticVictory(project(game))).toBe("village");
    game = restored(reconcileDeaths(revertAttackEvent(game, first.attack.id)));
    expect(detectAutomaticVictory(project(game))).toBe("village");
    game = restored(reconcileDeaths(revertAttackEvent(game, second.attack.id)));
    expect(game.permanentlyDead.has("wolf")).toBe(false);
    expect(detectAutomaticVictory(project(game))).toBeNull();
  });

  it.each(["original", "Actor", "Dog", "Mime", "Collector"] as const)("uses the %s's objective separately from its Werewolf power", copy => {
    let game = createGMGameState();
    game.roleAssignments = { source: "e01", village: "v01", cupid: "s01", power: "e01" };
    if (copy === "Actor") { game.roleAssignments.power = "a04"; game.actorCopiedRole = "e01"; }
    if (copy === "Dog") { game.roleAssignments.power = "a02"; game.dogWolfStates.power = createDogWolfState("source"); }
    if (copy === "Mime") { game.roleAssignments.power = "a03"; game.mimeMechanicalRole = "e01"; }
    if (copy === "Collector") {
      game.roleAssignments.power = "t05";
      game.collectorCopies.power = { id: "copy", role: "e01", playerId: "source", expiresAfterNight: 2, powerState: { ...EMPTY_ACTOR_POWER_STATE } };
    }
    // End the original source through its existing operation; Dog retains its
    // owner's objective even after its copied action becomes unavailable.
    game = finalizeDeaths(attack(game, "source").state, ["source"]);
    expect(detectAutomaticVictory(project(game))).toBe(copy === "Mime" || copy === "Collector" || copy === "Dog" ? "village" : null);
    game = changeObjective(game, "power", "e02");
    // A Dog with a dead owner has no Werewolf power; a copied power alone
    // cannot create a turned trait. Test its actual independent transformation.
    if (copy === "Dog") game.playerEffects.power = new Set(["werewolf_turned"]);
    expect(detectAutomaticVictory(project(game))).toBeNull();
    game = changeObjective(game, "power", "v01");
    game = restored(game);
    const players = project(game);
    expect(detectAutomaticVictory(players)).toBe("village");
    expect(playerWinsVictoryGroup(players.find(p => p.id === "power")!, "village", players)).toBe(true);
    const current = game.objectiveActions[game.objectiveActions.length - 1];
    game = revertObjectiveAction(game, current.id);
    expect(detectAutomaticVictory(project(game))).toBeNull();
  });

  it.each([false, true])("keeps Harlot's poisoned=%s couple support distinct from a fulfilled victory and Traveller alignment", poisoned => {
    let game = createGMGameState(); game.roleAssignments = { harlot: "t08", a: "v02", b: "v03", village: "v01", other: "v04", evilTraveller: "t01" };
    game.playerEffects = { a: new Set(["lover"]), b: new Set(["lover"]) };
    const roster = [{ id: "evilTraveller", traveller_alignment: "evil" as const }];
    if (!poisoned) game = changeObjective(game, "harlot", "s01");
    game = applyHarlotObjective(game, "harlot", poisoned ? "a" : "village", poisoned, roster);
    game = restored(game);
    const players = project(game, roster), supporter = players.find(p => p.id === (poisoned ? "harlot" : "village"))!;
    expect(supporter.objective).toEqual({ ref: { kind: "lovers" }, supporter: true });
    expect(detectAutomaticVictory(players)).toBe("village");
    expect(playerWinsVictoryGroup(supporter, "lovers", players)).toBe(false);
    expect(playerWinsVictoryGroup(supporter, "village", players)).toBe(false);
    expect(playerWinsVictoryGroup(players.find(p => p.id === "evilTraveller")!, "village", players)).toBe(false);
  });

  it("counts a converted Werewolf retaining Villager powers until its conversion is corrected", () => {
    let game = createGMGameState(); game.roleAssignments = { vampire: "m03", target: "v02", village: "v01", cupid: "s01" };
    const hunt = applyAttack(game, { attackKind: "group-hunt", source: effectSource(game, "vampire", "m03"),
      targetId: "target", selectedTargetId: "target", blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] });
    game = convertVampireTarget(hunt.state, "vampire", "target");
    expect(game.returnActions).toHaveLength(1);
    game = restored(finalizeDeaths(attack(game, "vampire").state, ["vampire"]));
    expect(powerRoles(game).target).toBe("v02");
    expect(detectAutomaticVictory(project(game))).toBeNull();
    const changedSignature = getVictoryStateSignature(project(game), "night:1");
    game = restored(revertReturnAction(game, game.returnActions[0].id));
    expect(detectAutomaticVictory(project(game))).toBe("village");
    expect(getVictoryStateSignature(project(game), "night:1")).not.toBe(changedSignature);
  });
});
