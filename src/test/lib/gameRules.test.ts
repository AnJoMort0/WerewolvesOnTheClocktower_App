import { describe, expect, it } from "vitest";
import {
  canWhiteWolfTarget,
  countAdjacentEvilPairs,
  getCircularDistances,
  getFortuneTellerFalseRoles,
  getGuaranteedWrongCount,
  getLittleGirlAnswerKind,
  getLivingSeatGroup,
  hasOtherLivingWerewolf,
  LITTLE_GIRL_POISONED_ANSWERS,
  shouldTransformEvilPoisonedSister,
  type WhiteWolfPlayerState,
} from "@/lib/gameRules";

describe("poisoned information rules", () => {
  it("maps every supported LittleGirl source to its answer category", () => {
    expect(getLittleGirlAnswerKind("soldier")).toBe("soldier");
    expect(getLittleGirlAnswerKind("soldado")).toBe("soldier");
    expect(getLittleGirlAnswerKind("s01-suicide")).toBe("suicide");
    expect(getLittleGirlAnswerKind("t02-suicide")).toBe("suicide");
    expect(getLittleGirlAnswerKind("e01")).toBe("werewolves");
    expect(getLittleGirlAnswerKind("m06")).toBeNull();
    expect(getLittleGirlAnswerKind("s02")).toBe("whiteWerewolf");
    expect(getLittleGirlAnswerKind("v27")).toBe("colossus");
  });

  it("keeps a distinct poisoned answer for every supported death category", () => {
    expect(LITTLE_GIRL_POISONED_ANSWERS).toHaveLength(11);
    expect(new Set(LITTLE_GIRL_POISONED_ANSWERS.map(({ kind }) => kind)).size).toBe(11);
  });

  it("always returns a different evil-being count", () => {
    for (let actual = 0; actual <= 20; actual += 1) {
      expect(getGuaranteedWrongCount(actual)).not.toBe(actual);
    }
  });

  it("gives the poisoned Fortune Teller eligible distinct false roles before repeating", () => {
    const dead = ["first", "second", "third"];
    const assignments = { first: "v01", second: "v01", third: "v02", diviner: "e04", other: "v02", wolf: "e01", witch: "e02" } as const;
    expect(getFortuneTellerFalseRoles(dead, assignments, () => 0)).toEqual({
      first: "e01", second: "e02", third: "e01",
    });
    expect(getFortuneTellerFalseRoles(dead, { first: "v01", diviner: "e04" })).toEqual({});
  });
});

it("uses nearest living seats in both directions, wrapping and deduplicating the last neighbor", () => {
  const seats = [
    { id: "four", seat_position: 3 },
    { id: "one", seat_position: 0 },
    { id: "dead", seat_position: 1 },
    { id: "three", seat_position: 2 },
    { id: "unseated", seat_position: null },
  ];
  expect(getLivingSeatGroup(seats, "three", player => player.id === "dead")).toEqual(["one", "three", "four"]);
  expect(getLivingSeatGroup(seats, "one", player => player.id === "dead")).toEqual(["four", "one", "three"]);
  expect(getLivingSeatGroup(seats, "one", player => ["dead", "three"].includes(player.id))).toEqual(["four", "one"]);
  expect(getLivingSeatGroup(seats, "unseated", () => false)).toEqual([]);
});

describe("Swan Tamer neighboring pairs", () => {
  it("counts overlapping pairs and the circular boundary", () => {
    const seats = ["evil-a", "evil-b", "evil-c", "good", "evil-d"];
    expect(countAdjacentEvilPairs(seats, new Set(["evil-a", "evil-b", "evil-c", "evil-d"]))).toBe(3);
  });

  it("counts neighbors after dead players are omitted, with no duplicate two-player edge", () => {
    const evil = new Set(["evil-a", "evil-b"]);
    expect(countAdjacentEvilPairs(["evil-a", "evil-b", "good"], evil)).toBe(1);
    expect(countAdjacentEvilPairs(["evil-a", "evil-b"], evil)).toBe(1);
    expect(countAdjacentEvilPairs(["evil-a"], evil)).toBe(0);
  });
});

describe("White Werewolf targeting", () => {
  const player = (id: string, role: WhiteWolfPlayerState["role"], alive = true, werewolfTurned = false): WhiteWolfPlayerState => ({
    id,
    role,
    alive,
    werewolfTurned,
  });

  it("must target a werewolf while another living werewolf remains", () => {
    const players = [player("white", "s02"), player("wolf", "e01"), player("villager", "v02")];
    expect(hasOtherLivingWerewolf(players, "white")).toBe(true);
    expect(canWhiteWolfTarget(players, "white", "wolf")).toBe(true);
    expect(canWhiteWolfTarget(players, "white", "villager")).toBe(false);
  });

  it("may target any other living player once no werewolves remain", () => {
    const players = [player("white", "s02"), player("wolf", "e01", false), player("villager", "v02")];
    expect(hasOtherLivingWerewolf(players, "white")).toBe(false);
    expect(canWhiteWolfTarget(players, "white", "villager")).toBe(true);
    expect(canWhiteWolfTarget(players, "white", "white")).toBe(false);
  });

  it("counts a turned player as another living werewolf", () => {
    const players = [player("white", "s02"), player("turned", "v02", true, true), player("villager", "v03")];
    expect(hasOtherLivingWerewolf(players, "white")).toBe(true);
    expect(canWhiteWolfTarget(players, "white", "turned")).toBe(true);
  });
});

describe("multi-target and transformation rules", () => {
  it("returns every circular distance in stable nearest-first order", () => {
    expect(getCircularDistances("maid", ["maid", "a", "b", "c", "d", "e"], ["b", "e", "c"]))
      .toEqual([1, 2, 3]);
  });

  it("only transforms a poisoned Sister who is an Evil Being", () => {
    expect(shouldTransformEvilPoisonedSister("l03", ["evil_being"], true)).toBe(true);
    expect(shouldTransformEvilPoisonedSister("l03", ["evil_being"], false)).toBe(false);
    expect(shouldTransformEvilPoisonedSister("l03", [], true)).toBe(false);
    expect(shouldTransformEvilPoisonedSister("l04", ["evil_being"], true)).toBe(false);
  });
});
