import { expect, it } from "vitest";
import { hasSameAlignment } from "@/lib/harlot";
import { applyHarlotObjective, changeObjective, revertObjectiveAction } from "@/lib/objectiveActions";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { resolveObjectives } from "@/lib/objectives";

it.each([true, false])("preserves the identified objective through a %s poisoned Harlot, recovery and correction", poisoned => {
  let game = createGMGameState();
  game.roleAssignments = { harlot: "t08", white: "s02", other: "s02", target: "v02" };
  game = changeObjective(game, "harlot", "s02", "white");
  game = changeObjective(game, "target", "s02", "other");
  game = applyHarlotObjective(game, "harlot", "target", poisoned);
  const recipient = poisoned ? "harlot" : "target", reference = poisoned ? "other" : "white";
  expect(game.objectiveSupportTargets[recipient]).toBe(reference);
  expect(game.usedTravellerPowerIds.has("harlot")).toBe(true);
  expect(applyHarlotObjective(game, "harlot", "target", poisoned)).toBe(game);
  const recovered = decodeGMCheckpoint(encodeGMCheckpoint(game))!;
  expect(recovered).not.toBeNull();
  game = revertObjectiveAction(recovered, recovered.objectiveActions[2].id);
  expect(game.objectiveSupportTargets[recipient]).toBe(poisoned ? "white" : "other");
  expect(game.usedTravellerPowerIds.has("harlot")).toBe(false);
});

it("compares objective identity rather than powers or supporter status", () => {
  const game = createGMGameState(); game.roleAssignments = { first: "s02", second: "s02", harlot: "t08" };
  const objectives = resolveObjectives(changeObjective(game, "harlot", "s02", "first"));
  expect(hasSameAlignment({ effectiveObjective: objectives.first }, { effectiveObjective: objectives.second })).toBe(false);
  expect(hasSameAlignment({ effectiveObjective: objectives.first }, { effectiveObjective: objectives.harlot })).toBe(true);
});
