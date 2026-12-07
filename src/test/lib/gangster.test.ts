import { expect, it } from "vitest";
import { resolveGangsterTarget } from "@/lib/gangster";

it("keeps the consenting neighbour distinct and redirects poison to that other seated neighbour", () => {
  const players = ["left", "gangster", "right", "far"].map((id, seat_position) => ({ id, seat_position }));
  expect(resolveGangsterTarget(players, "gangster", "left", false)).toBe("left");
  expect(resolveGangsterTarget(players, "gangster", "left", true)).toBe("right");
  expect(resolveGangsterTarget(players, "gangster", "right", true)).toBe("left");
  expect(resolveGangsterTarget(players, "gangster", "far", true)).toBeNull();
  expect(resolveGangsterTarget(players, "left", "far", true)).toBe("gangster");
});
