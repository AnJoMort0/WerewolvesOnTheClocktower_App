import { describe, expect, it } from "vitest";
import { beginnerEligible, matchBeginnerSeats } from "@/lib/beginnerPlayers";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { generateRoster, getExpectedWerewolfCount, hasSpyInformationPool, INFO_ROLES, isWithinRandomTeamLimit, ROLES, WEREWOLF_ROLES } from "@/lib/roles";

describe("individual beginner generation", () => {
  for (const count of [8, 11, 12, 16, 24, 32, 48, 100]) {
    it("satisfies marked seats and balance at " + count, () => {
      const ids = Array.from({ length: count }, (_, i) => "p" + i);
      for (const advanced of [false, true]) for (const marked of [1, count - 2, count]) {
        const players = new Set(ids.slice(-marked));
        for (let attempt = 0; attempt < 8; attempt++) {
          const roles = generateRoster(count, advanced, ["a01", "v31", "m07", "x01"], false, new Date(2026, 11, 20), marked)!;
          expect(roles).toHaveLength(count);
          expect(roles.filter(id => WEREWOLF_ROLES.includes(id))).toHaveLength(getExpectedWerewolfCount(count));
          expect(isWithinRandomTeamLimit(roles, count)).toBe(true);
          expect(hasSpyInformationPool(roles)).toBe(true);
          expect(roles.some(id => INFO_ROLES.includes(id))).toBe(true);
          for (const id of new Set(roles)) {
            const { requires, groupSize } = ROLES[id];
            if (requires) expect(roles).toContain(requires);
            if (groupSize) expect(roles.filter(role => role === id)).toHaveLength(groupSize);
          }
          const deal = matchBeginnerSeats(ids, players, roles)!;
          expect([...players].every(id => beginnerEligible(deal[id]))).toBe(true);
        }
      }
    });
  }
  it("recovers draw preferences and rejects unknown characters", () => {
    const state = createGMGameState();
    state.preferredRoles = ["v01", "a01"];
    const saved = encodeGMCheckpoint(state);
    expect(decodeGMCheckpoint(saved)?.preferredRoles).toEqual(state.preferredRoles);
    expect(decodeGMCheckpoint(JSON.parse(JSON.stringify(saved, (key, value) => key === "preferredRoles" ? ["unknown"] : value)))).toBeNull();
  });
  it("recovers the same marked identities independently of the room mode", () => {
    const state = createGMGameState();
    state.beginnerPlayerIds.add("p2");
    state.beginnerMode = true;
    expect(decodeGMCheckpoint(encodeGMCheckpoint(state))?.beginnerPlayerIds).toEqual(new Set(["p2"]));
  });
});
