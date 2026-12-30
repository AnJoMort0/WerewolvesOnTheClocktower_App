import { describe, expect, it, vi } from "vitest";
import { BEGINNER_ROLE_SET, ALL_ROLE_IDS, assignRoles, canRandomlyAssignRole, EXTRA_DEATH_ROLES, INFO_ROLES, LIMITED_USE_ROLES, MIME_COPY_ROLES, NO_UNCONDITIONAL_SCRIPT_ROLES, ROLES, TRAVELLER_ROLES, WEREWOLF_ROLES, isWithinRandomTeamLimit, type RoleId } from "@/lib/roles";

const SPECIAL_WEREWOLVES: RoleId[] = ["m01", "m02", "m03", "m06", "m07", "m08", "m10", "s02"];
const IMPLEMENTED_NEW_ROLES: RoleId[] = ["v24", "v25", "m06", "m07", "l05", "l06"];

function wolfRolesFor(playerCount: number) {
  return assignRoles(playerCount, true).filter((role) => WEREWOLF_ROLES.includes(role));
}

describe("assignRoles werewolf balance", () => {
  it("uses only the First Time Game characters while retaining normal wolf counts and core roles", () => {
    for (const count of [8, 10, 12, 16, 24, 40, 100]) {
      const roles = assignRoles(count, true, ["m07", "v28", "l03"], true);
      expect(roles).toHaveLength(count);
      expect(roles.every((role) => BEGINNER_ROLE_SET.has(role))).toBe(true);
      expect(roles.filter((role) => WEREWOLF_ROLES.includes(role))).toHaveLength(count < 12 ? 2 : Math.floor(count / 4));
      expect(roles).toEqual(expect.arrayContaining(["e02", "e03", "e04"]));
    }
  });
  it("registers new rulebook roles for manual assignment", () => {
    for (const roleId of IMPLEMENTED_NEW_ROLES) {
      expect(ROLES).toHaveProperty(roleId);
    }

    expect(WEREWOLF_ROLES).toContain("m06");
    expect(WEREWOLF_ROLES).toContain("m07");
    expect(NO_UNCONDITIONAL_SCRIPT_ROLES).not.toContain("m07");
  });

  it("allows implemented new rulebook roles in automatic assignment", () => {
    const assignedRoles = assignRoles(100, true);

    for (const roleId of IMPLEMENTED_NEW_ROLES) {
      expect(assignedRoles).toContain(roleId);
    }
  });

  it("uses exactly two normal werewolves for 8 to 11 players", () => {
    for (const playerCount of [8, 9, 10, 11]) {
      const wolves = wolfRolesFor(playerCount);

      expect(wolves).toHaveLength(2);
      expect(wolves.every((role) => role === "e01")).toBe(true);
    }
  });

  it("adds one werewolf-type role per four players from 12 players upward", () => {
    const cases = [
      [12, 3],
      [15, 3],
      [16, 4],
      [19, 4],
      [20, 5],
      [23, 5],
      [24, 6],
      [35, 8],
      [40, 10],
      [60, 15],
    ] as const;

    for (const [playerCount, expectedWolfCount] of cases) {
      expect(wolfRolesFor(playerCount)).toHaveLength(expectedWolfCount);
    }
  });

  it("keeps one normal werewolf from 12 players upward and fills with special werewolves first", () => {
    for (const playerCount of [12, 16, 20]) {
      const wolves = wolfRolesFor(playerCount);
      const normalCount = wolves.filter((role) => role === "e01").length;
      const specialCount = wolves.filter((role) => SPECIAL_WEREWOLVES.includes(role)).length;

      expect(normalCount).toBe(1);
      expect(specialCount).toBe(wolves.length - 1);
    }
  });

  it("adds extra normal werewolves only after every special werewolf slot is used", () => {
    const wolves = wolfRolesFor(60);
    const normalCount = wolves.filter((role) => role === "e01").length;
    const specialCount = wolves.filter((role) => SPECIAL_WEREWOLVES.includes(role)).length;

    expect(wolves).toContain("s02");
    expect(specialCount).toBe(SPECIAL_WEREWOLVES.length);
    expect(normalCount).toBe(wolves.length - specialCount);
  });
});

describe("random assignment eligibility", () => {
  it("never draws Lame Characters in normal-sized games, even with seasonal preference", () => {
    let seed = 916;
    const random = vi.spyOn(Math, "random").mockImplementation(() => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    });
    try {
      for (const advanced of [false, true]) {
        for (const count of [8, 10, 12, 16, 24]) {
          for (let draw = 0; draw < 40; draw++) {
            const roles = assignRoles(count, advanced, [], false, new Date(), ["l02", "l03", "l04", "l05", "l06"]);
            expect(roles.filter((id) => ROLES[id].category === "l")).toEqual([]);
          }
        }
      }
    } finally {
      random.mockRestore();
    }
  });

  it("uses Lame Characters once the main pool is exhausted and keeps complete families", () => {
    for (const advanced of [false, true]) {
      const roles = assignRoles(100, advanced, ["l04"]);
      expect(roles).toHaveLength(100);
      expect(roles.filter((id) => id === "l03")).toHaveLength(roles.includes("l03") ? 2 : 0);
      expect(roles.filter((id) => id === "l04")).toHaveLength(3);
      expect(roles).toContain("l01");
      for (const id of ["l05", "l06"] as const) expect(roles).toContain(id);
      if (canRandomlyAssignRole("l02", roles, 100)) expect(roles).toContain("l02");
      expect(isWithinRandomTeamLimit(roles, 100)).toBe(true);
      for (const id of ALL_ROLE_IDS) {
        const { category } = ROLES[id];
        if (category === "l" || category === "t" || WEREWOLF_ROLES.includes(id) || (!advanced && category === "a")) continue;
        if (canRandomlyAssignRole(id, roles, 100)) expect(roles).toContain(id);
      }
    }
  });

  it("enforces contextual and player-count thresholds", () => {
    expect(canRandomlyAssignRole("v01", ["v07"], 12)).toBe(false);
    expect(canRandomlyAssignRole("v01", ["v07", "v08"], 12)).toBe(true);
    expect(canRandomlyAssignRole("v06", [], 11)).toBe(false);
    expect(canRandomlyAssignRole("v06", [], 12)).toBe(true);
    expect(canRandomlyAssignRole("v21", ["e03", "v10"], 12)).toBe(false);
    expect(canRandomlyAssignRole("v21", ["e03", "v10", "s01"], 12)).toBe(true);
    expect(canRandomlyAssignRole("f02", ["v07"], 12)).toBe(false);
    expect(canRandomlyAssignRole("f02", ["v07", "v08"], 12)).toBe(true);
    expect(canRandomlyAssignRole("a01", ["e04"], 12)).toBe(false);
    expect(canRandomlyAssignRole("a01", ["v02"], 12)).toBe(true);
    for (const count of [8, 12, 15, 16, 19, 20, 24, 60]) {
      expect(canRandomlyAssignRole("s02", [], count)).toBe(count >= 16);
    }
  });

  it("keeps extra Evil Beings out of drafts below twelve players", () => {
    const extraEvilRoles = ["m01", "m02", "m03", "m04", "m05", "m07", "m08", "m10", "s02", "a06"] as const;
    for (const role of extraEvilRoles) {
      expect(canRandomlyAssignRole(role, [], 11)).toBe(false);
    }
    for (const role of ["m01", "m02", "m03", "m04", "m05", "m07", "m08", "m10", "a06"] as const) {
      expect(canRandomlyAssignRole(role, [], 12)).toBe(true);
    }

    for (const count of [8, 9, 10, 11]) {
      for (let draw = 0; draw < 50; draw++) {
        const roles = assignRoles(count, true);
        expect(roles.filter((role) => extraEvilRoles.includes(role as typeof extraEvilRoles[number]))).toEqual([]);
        expect(roles).toContain("e02");
      }
    }
  });

  it("reserves Traveller roles for late joining instead of the initial draft", () => {
    for (const count of [8, 12, 24, 100]) {
      expect(assignRoles(count, true).some((role) => ROLES[role].category === "t")).toBe(false);
    }
    expect(MIME_COPY_ROLES.filter((role) => TRAVELLER_ROLES.includes(role))).toEqual([]);
    expect(MIME_COPY_ROLES).toContain("m07");
    expect(LIMITED_USE_ROLES).not.toContain("t01");
    expect(LIMITED_USE_ROLES).not.toContain("t03");
  });

  it("keeps every generated lot valid, including linked roles and families", () => {
    for (const count of [8, 11, 12, 16, 19, 20, 40, 60]) {
      for (let draw = 0; draw < 40; draw++) {
        const roles = assignRoles(count, draw % 2 === 0);
        expect(roles).toHaveLength(count);
        expect(roles.some((id) => INFO_ROLES.includes(id))).toBe(true);
        if (roles.includes("a01")) expect(roles.filter((id) => id !== "a01").some((id) => INFO_ROLES.includes(id))).toBe(true);
        if (roles.includes("v01")) expect(roles.filter((id) => EXTRA_DEATH_ROLES.includes(id)).length).toBeGreaterThanOrEqual(2);
        if (roles.includes("v21")) expect(roles.filter((id) => LIMITED_USE_ROLES.includes(id)).length).toBeGreaterThanOrEqual(3);
        if (roles.includes("f02")) expect(roles.filter((id) => NO_UNCONDITIONAL_SCRIPT_ROLES.includes(id)).length).toBeGreaterThanOrEqual(2);
        if (roles.includes("v08b")) expect(roles).toContain("v08");
        if (roles.includes("as01b")) expect(roles).toContain("s01");
        for (const id of new Set(roles)) {
          if (id === "e01" || id === "l01") continue;
          expect(roles.filter((role) => role === id)).toHaveLength(ROLES[id].groupSize ?? 1);
        }
        if (draw % 2 === 1) expect(roles.some((id) => ROLES[id].category === "a")).toBe(false);
      }
    }
  });

  it("raises advanced and seasonal odds without guaranteeing a card", () => {
    // Repeatable pseudo-random stream makes probability assertions deterministic.
    const sample = (preferred: RoleId[] = []) => {
      let seed = 731;
      const random = vi.spyOn(Math, "random").mockImplementation(() => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      });
      let advanced = 0;
      let seasonal = 0;
      let hunter = 0;
      let redRidingHood = 0;
      let cupid = 0;
      let secretLover = 0;
      for (let draw = 0; draw < 1500; draw++) {
        const roles = assignRoles(12, true, [], false, new Date(), preferred);
        if (roles.some((id) => ROLES[id].category === "a")) advanced++;
        if (roles.includes("v24")) seasonal++;
        if (roles.includes("v08")) hunter++;
        if (roles.includes("v08b")) redRidingHood++;
        if (roles.includes("s01")) cupid++;
        if (roles.includes("as01b")) secretLover++;
      }
      random.mockRestore();
      return { advanced, seasonal, hunter, redRidingHood, cupid, secretLover };
    };
    const baseline = sample();
    const preferred = sample(["v24"]);
    expect(baseline.advanced).toBeGreaterThan(750);
    expect(baseline.advanced).toBeLessThan(1500);
    expect(preferred.seasonal).toBeGreaterThan(baseline.seasonal);
    expect(preferred.seasonal).toBeLessThan(1500);
    expect(baseline.redRidingHood).toBeGreaterThan(0);
    expect(baseline.redRidingHood).toBeLessThan(baseline.hunter);
    expect(baseline.secretLover).toBeGreaterThan(0);
    expect(baseline.secretLover).toBeLessThan(baseline.cupid);
  });
});
