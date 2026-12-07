import { describe, expect, it } from "vitest";
import { applyPlayerAlignment, getAlignmentOptions, SOLO_OBJECTIVES } from "@/lib/alignment";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { projectGMCharacters } from "@/lib/gmRosterProjection";
import { parsePlayerCharacterMetadata } from "@/lib/playerCharacter";
import { createDogWolfState } from "@/lib/dogWolf";
import { getCharacterAffiliation } from "@/lib/characterAccent";
import { applyHarlotObjective } from "@/lib/objectiveActions";

describe("shared alignment changes", () => {
  it("offers only Solo objectives in play, and no controls without a Harlot", () => {
    expect(getAlignmentOptions(["s01", "s02", "as01b", "l03"])).toEqual([]);
    expect(getAlignmentOptions(["t08", "v01"])).toEqual(["e02", "v01"]);
    expect(getAlignmentOptions(["t08", "s02", "s02"])).toEqual(["e02", "v01", "s02"]);
    expect(getAlignmentOptions(["t08", ...SOLO_OBJECTIVES])).toEqual(["e02", "v01", ...SOLO_OBJECTIVES]);
  });

  it("replaces contradictory faction effects, preserves powers, and removes the override on correction", () => {
    const initial = createGMGameState();
    initial.roleAssignments = { target: "v02" };
    initial.playerEffects.target = new Set(["werewolf_turned", "host", "villager_aligned"]);
    const evil = applyPlayerAlignment(initial, "target", "e02");
    expect(evil.playerEffects.target).toEqual(new Set(["werewolf_turned", "host", "evil_being"]));
    const good = applyPlayerAlignment(evil, "target", "v01");
    expect(good.playerEffects.target).toEqual(new Set(["werewolf_turned", "host", "villager_aligned"]));
    const solo = applyPlayerAlignment(good, "target", "s01");
    expect(solo.playerEffects.target).toEqual(new Set(["werewolf_turned", "host"]));
    const reset = applyPlayerAlignment(solo, "target", null);
    expect(reset.alignmentOverrides).toEqual({});
    expect(reset.playerEffects.target).toEqual(new Set(["werewolf_turned", "host"]));
    expect(initial.playerEffects.target).toEqual(new Set(["werewolf_turned", "host", "villager_aligned"]));
  });

  it.each(["v01", "e02", ...SOLO_OBJECTIVES] as const)("recovers %s and delivers the same objective to phones without changing roles", objective => {
    const initial = createGMGameState();
    initial.roleAssignments = { target: "v02", dog: "a02", harlot: "t08", wolf: "m01", white: "s02", secret: "as01b" };
    initial.dogWolfStates.dog = createDogWolfState("target");
    const changed = applyPlayerAlignment(initial, "target", objective);
    const recovered = decodeGMCheckpoint(JSON.parse(JSON.stringify(encodeGMCheckpoint(changed))))!;
    expect(recovered).toEqual(changed);
    const roster = Object.keys(initial.roleAssignments).map(id => ({ id, seat_position: 0, is_traveller: id === "harlot", traveller_alignment: null }));
    const characters = projectGMCharacters(recovered, roster);
    for (const id of ["target", "dog"]) {
      expect(parsePlayerCharacterMetadata(characters[id]).objectiveRole).toBe(objective);
    }
    expect(characters.target.split("|")[0]).toBe("v02");
    expect(parsePlayerCharacterMetadata(characters.target).knownWerewolfPlayerIds).toEqual(objective === "e02" ? ["wolf", "white"] : []);
    if (SOLO_OBJECTIVES.some(role => role === objective)) {
      expect(getCharacterAffiliation("v02", objective, recovered.playerEffects.target, 1, objective)).toBe("independent");
    }
  });

  it("applies the healthy and poisoned Harlot outcomes through the same correction path", () => {
    const initial = createGMGameState();
    initial.roleAssignments = { source: "t08", target: "s01", white: "s02" };
    const source = applyPlayerAlignment(initial, "source", "s02", "white");
    for (const poisoned of [true, false]) {
      const changed = applyHarlotObjective(source, "source", "target", poisoned);
      expect(changed.alignmentOverrides[poisoned ? "source" : "target"]).toBe(poisoned ? "s01" : "s02");
      if (!poisoned) expect(changed.objectiveSupportTargets.target).toBe("white");
    }
  });

  it("shows the Solo objective on a converted Werewolf phone while retaining the GM power marker", () => {
    const initial = createGMGameState();
    initial.roleAssignments = { target: "v02" };
    initial.playerEffects.target = new Set(["werewolf_turned"]);
    const converted = applyPlayerAlignment(initial, "target", "s01");
    const character = projectGMCharacters(converted, [{ id: "target", seat_position: 0, is_traveller: false, traveller_alignment: null }]).target;
    expect(parsePlayerCharacterMetadata(character)).toMatchObject({ objectiveRole: "s01", objectiveEffects: [] });
    expect(converted.playerEffects.target.has("werewolf_turned")).toBe(true);
  });
});
