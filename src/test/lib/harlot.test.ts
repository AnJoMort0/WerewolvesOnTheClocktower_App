import { expect, it } from "vitest";
import { resolveHarlotChange } from "@/lib/harlot";

it("changes the target's alignment when healthy, and the Harlot's when poisoned", () => {
  const harlot = { id: "harlot", objectiveRole: "t08" as const, evil: false };
  const wolf = { id: "wolf", objectiveRole: "e01" as const, evil: true };
  expect(resolveHarlotChange(harlot, wolf, false)).toEqual({ playerId: "wolf", objective: "v01" });
  expect(resolveHarlotChange(harlot, wolf, true)).toEqual({ playerId: "harlot", objective: "e02" });
});
it("gives a poisoned Harlot the chosen Solo character's objective", () => {
  expect(resolveHarlotChange(
    { id: "harlot", objectiveRole: "t08", evil: false },
    { id: "white", objectiveRole: "s02", evil: true }, true,
  )).toEqual({ playerId: "harlot", objective: "s02" });
});
