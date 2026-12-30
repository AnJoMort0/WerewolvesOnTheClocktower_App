import { describe, expect, it } from "vitest";
import { beginnerEligible, matchBeginnerSeats } from "@/lib/beginnerPlayers";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import {
  ALL_ROLE_IDS,
  EIGHT_TO_ELEVEN_ROLE_SET,
  INFO_ROLES,
  ROLES,
  assignRoles,
  countRandomAlliesAndFlexibles,
  countRandomPackMembers,
  generateRoster,
  getExpectedWerewolfCount,
  getMaxAlliesAndFlexibles,
  hasSpyInformationPool,
  isWithinRandomTeamLimit,
  type RoleId,
} from "@/lib/roles";

describe("explicit preferences", () => {
  const winter = new Date(2026, 11, 25);
  it("reserves complete compatible sets in both generators, even against seasonal weights", () => {
    for (const [count, selected] of [
      [8, ["v02", "v03", "v08"]], [10, ["l03", "v02", "v08", "v13"]], [10, ["l04", "v02", "a04"]],
      [11, ["a05", "v03", "v11", "v14", "v22"]], [12, ["m01", "m02", "f02", "v30"]],
      [16, ["s02", "as01b", "m05", "v08b", "v30"]], [24, ["s02", "as01b", "m05", "a06", "l04", "v21", "v01", "x01"]],
      [36, ["l03", "m05", "a06", "v21", "v01", "a03"]],
    ] as [number, RoleId[]][]) {
      for (let draw = 0; draw < 25; draw++) {
        const deal = draw % 2 ? assignRoles(count, true, selected, false, winter, ["v24"])
          : generateRoster(count, true, selected, false, winter, 1)!;
        expect(deal).toEqual(expect.arrayContaining(selected));
        expect(deal).toHaveLength(count);
        expect(isWithinRandomTeamLimit(deal, count)).toBe(true);
      }
    }
  });
  it("maximizes distinct choices when a family, prerequisites and team limits compete", () => {
    for (let draw = 0; draw < 40; draw++) {
      const small = assignRoles(8, true, ["l04", "v02", "v03", "v11", "v13"]);
      expect(small.some(r => INFO_ROLES.includes(r))).toBe(true);
      expect(small.filter(r => ["v02", "v03", "v11", "v13"].includes(r))).toHaveLength(3);
      expect(small).not.toContain("l04");
      const roles = assignRoles(12, true, ["m01", "m02", "m03", "m04", "v30", "t01"]);
      const pack = countRandomPackMembers(roles);
      expect(roles.filter(r => ["m01", "m02", "m03"].includes(r)).length).toBeGreaterThanOrEqual(2);
      expect(roles.filter(r => ["m01", "m02", "m03"].includes(r)).length).toBeLessThanOrEqual(pack.totalPack - 1);
      expect(roles).toContain("m04");
      expect(roles).toContain("v30");
      expect(roles).not.toContain("t01");
      expect(isWithinRandomTeamLimit(roles, 12)).toBe(true);
    }
  });
  it("handles catalogue-wide requests without duplicates or partial families", () => {
    for (const count of [8, 12, 16, 24, 40, 72]) {
      const roles = assignRoles(count, true, ALL_ROLE_IDS, false, winter);
      expect(roles).toHaveLength(count);
      expect(isWithinRandomTeamLimit(roles, count)).toBe(true);
      for (const role of new Set(roles)) {
        if (role !== "l01" && role !== "e01") expect(roles.filter(r => r === role)).toHaveLength(ROLES[role].groupSize ?? 1);
      }
    }
  });
  it("uses independent Beginner lists, availability and prerequisites", () => {
    const preferred: RoleId[] = ["v30", "s01", "v08b", "a01", "x01"];
    const summer = new Date(2026, 6, 1);
    const room = assignRoles(12, false, preferred, true, summer);
    expect(room).toContain("s01"); expect(room).not.toContain("v30");
    const individual = generateRoster(12, true, preferred, false, summer, 12)!;
    expect(individual).toEqual(expect.arrayContaining(["v30", "v08", "v08b"]));
    expect(individual.every(beginnerEligible)).toBe(true);
    expect(individual).not.toContain("x01");
    // 8-11 players also stays valid with all seats marked beginners in both modes.
    for (const beginnerMode of [false, true]) {
      const small = generateRoster(10, true, [], beginnerMode, summer, 10)!;
      expect(small).toHaveLength(10);
      expect(small.every(beginnerEligible)).toBe(true);
      expect(small.every(id => EIGHT_TO_ELEVEN_ROLE_SET.has(id))).toBe(true);
    }
  });
});

describe("individual beginner generation", () => {
  for (const count of [8, 11, 12, 16, 24, 32, 48, 100]) {
    it("satisfies marked seats and balance at " + count, () => {
      const ids = Array.from({ length: count }, (_, i) => "p" + i);
      for (const advanced of [false, true]) for (const marked of [1, count - 2, count]) {
        const players = new Set(ids.slice(-marked));
        for (let attempt = 0; attempt < 8; attempt++) {
          const roles = generateRoster(count, advanced, ["a01", "v31", "m07", "x01"], false, new Date(2026, 11, 20), marked)!;
          expect(roles).toHaveLength(count);
          const pack = countRandomPackMembers(roles);
          const base = getExpectedWerewolfCount(count);
          if (count < 12) {
            expect(pack.totalPack).toBe(2);
            expect(roles.every(id => EIGHT_TO_ELEVEN_ROLE_SET.has(id))).toBe(true);
          } else {
            expect(pack.totalPack).toBeGreaterThanOrEqual(base);
            expect(pack.totalPack).toBeLessThanOrEqual(base + 1);
            expect(countRandomAlliesAndFlexibles(roles)).toBeGreaterThanOrEqual(1);
            expect(countRandomAlliesAndFlexibles(roles)).toBeLessThanOrEqual(getMaxAlliesAndFlexibles(pack.totalPack, count));
          }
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
