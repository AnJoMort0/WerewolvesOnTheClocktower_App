import { describe, expect, it } from "vitest";
import { BEGINNER_PLAYER_ROLES, beginnerEligible, matchBeginnerSeats } from "@/lib/beginnerPlayers";
import { TRAVELLER_ROLES, isRoleId } from "@/lib/roles";
import { beginnerTraveller } from "@/lib/travellers";

describe("individual beginner assignment", () => {
  it("uses unique canonical registry identifiers and includes all complexity <= 4 additions", () => {
    expect(new Set(BEGINNER_PLAYER_ROLES).size).toBe(BEGINNER_PLAYER_ROLES.length);
    expect(BEGINNER_PLAYER_ROLES.every(isRoleId)).toBe(true);
    for (const id of ["m09", "t10", "v06", "v32", "x01"] as const) {
      expect(BEGINNER_PLAYER_ROLES).toContain(id);
    }
  });

  it("reserves eligible cards by player identity, retaining repeated cards", () => {
    const marked = new Set(["b", "d", "removed"]);
    const players = ["a", "b", "c", "d"];
    expect(matchBeginnerSeats(players, marked, ["e01", "v31", "a04", "e01"])).toEqual({
      a: "v31", b: "e01", c: "a04", d: "e01",
    });
    expect(matchBeginnerSeats(players, marked, ["v30", "v31", "a04", "a01"])).toBeNull();
    expect(matchBeginnerSeats(players, marked, ["v30", "v30"])).toBeNull();
  });

  it("retains valid Traveller assignments and repeats only after exhausting the eligible pool", () => {
    const eligible = TRAVELLER_ROLES.filter(beginnerEligible);
    const other = TRAVELLER_ROLES.find(id => !beginnerEligible(id))!;
    expect(beginnerTraveller(eligible[0], eligible, () => 0.99)).toBe(eligible[0]);
    expect(beginnerTraveller(other, eligible.slice(1), () => 0.99)).toBe(eligible[0]);
    expect(beginnerTraveller(other, TRAVELLER_ROLES, () => 0)).toBe(eligible[0]);
    expect(beginnerTraveller(other, TRAVELLER_ROLES, () => 0.999)).toBe(eligible[eligible.length - 1]);
  });
});
