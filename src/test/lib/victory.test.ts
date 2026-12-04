import { describe, expect, it } from "vitest";
import { detectAutomaticVictory, getVictoryStateSignature, playerWinsAnyVictoryGroup, playerWinsVictoryGroup, type VictoryPlayer } from "@/lib/victory";
import type { RoleId } from "@/lib/roles";
import { createGMGameState } from "@/lib/gmGameState";
import { normalizeStatusEffectSet } from "@/lib/effects";
import { objectiveRole, resolveObjectives } from "@/lib/objectives";
import { applySourceEffect, effectSource } from "@/lib/sourceEffects";

const player = (
  id: string,
  role: RoleId,
  alive = true,
  effects: string[] = [],
): VictoryPlayer => ({ id, role, alive, effects });

describe("detectAutomaticVictory", () => {
  const endgames: { name: string; players: VictoryPlayer[]; expected: ReturnType<typeof detectAutomaticVictory> }[] = [
    { name: "village", players: [player("villager", "v02"), player("wolf", "e01", false)], expected: "village" },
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
      return Object.keys(game.roleAssignments).map(id => ({ id, role: objectiveRole(objectives[id]),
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

  it("blocks village victory while a tagged lover remains alive", () => {
    expect(detectAutomaticVictory([
      player("wolf", "e01", false),
      player("lover", "v02", true, ["lover"]),
      player("villager", "v03"),
    ])).toBeNull();
  });

  it("allows village victory after all tagged lovers are dead", () => {
    expect(detectAutomaticVictory([
      player("wolf", "e01", false),
      player("lover", "v02", false, ["lover"]),
      player("villager", "v03"),
    ])).toBe("village");
  });

  it("blocks werewolf victory while a tagged lover remains alive", () => {
    expect(detectAutomaticVictory([
      player("lover-wolf", "e01", true, ["lover"]),
      player("witch", "e02"),
      player("villager", "v03", false),
    ])).toBeNull();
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
});
