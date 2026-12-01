import { expect, it } from "vitest";
import { hasSameAlignment, resolveHarlotChange } from "@/lib/harlot";
import { SOLO_OBJECTIVES } from "@/lib/alignment";

it("changes the target's alignment when healthy, and the Harlot's when poisoned", () => {
  const harlot = { id: "harlot", objectiveRole: "t08" as const, evil: false };
  const wolf = { id: "wolf", objectiveRole: "e01" as const, evil: true };
  expect(resolveHarlotChange(harlot, wolf, false)).toEqual({ playerId: "wolf", objective: "v01" });
  expect(resolveHarlotChange(harlot, wolf, true)).toEqual({ playerId: "harlot", objective: "e02" });
});
it.each(SOLO_OBJECTIVES)("passes a healthy Harlot's %s objective to the target", objectiveRole => {
  const source = { id: "harlot", objectiveRole, evil: objectiveRole === "s02" };
  const target = { id: "target", objectiveRole: "v02" as const, evil: false };
  expect(resolveHarlotChange(source, target, false)).toEqual({ playerId: "target", objective: objectiveRole });
  expect(hasSameAlignment(source, { ...target, objectiveRole, evil: !source.evil })).toBe(true);
  expect(hasSameAlignment(source, target)).toBe(false);
});
it("gives a poisoned Harlot the chosen Solo character's objective", () => {
  expect(resolveHarlotChange(
    { id: "harlot", objectiveRole: "t08", evil: false },
    { id: "white", objectiveRole: "s02", evil: true }, true,
  )).toEqual({ playerId: "harlot", objective: "s02" });
});
