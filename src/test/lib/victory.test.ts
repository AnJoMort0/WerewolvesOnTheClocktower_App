import { describe, expect, it } from "vitest";
import { detectAutomaticVictory, playerWinsAnyVictoryGroup, playerWinsVictoryGroup, type VictoryPlayer } from "@/lib/victory";
import type { RoleId } from "@/lib/roles";

const player = (
  id: string,
  role: RoleId,
  alive = true,
  effects: string[] = [],
): VictoryPlayer => ({ id, role, alive, effects });

describe("detectAutomaticVictory", () => {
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
