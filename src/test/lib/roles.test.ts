import { describe, expect, it, vi } from "vitest";
import {
  ALL_ROLE_IDS,
  BEGINNER_ROLE_SET,
  EIGHT_TO_ELEVEN_ROLE_SET,
  EVIL_ALLY_ROLES,
  EXTRA_DEATH_ROLES,
  INFO_ROLES,
  LAMPLIGHTER_ASSIGNMENT_ROLES,
  LAMPLIGHTER_VISIBLE_ROLES,
  LIMITED_USE_ROLES,
  MIME_COPY_ROLES,
  NO_UNCONDITIONAL_SCRIPT_ROLES,
  ROLES,
  SPIDER_PERCEIVABLE_ROLES,
  TRAVELLER_ROLES,
  WEREWOLF_ROLES,
  assignRoles,
  canRandomlyAssignRole,
  countRandomAlliesAndFlexibles,
  countRandomPackMembers,
  getExpectedWerewolfCount,
  getMaxAlliesAndFlexibles,
  isRandomAllyOrFlexible,
  isWithinRandomTeamLimit,
  type RoleId,
} from "@/lib/roles";

const EVIL_SPECIAL_WEREWOLVES: RoleId[] = ["m01", "m02", "m03", "m06", "m07", "m08", "m10"];
const IMPLEMENTED_NEW_ROLES: RoleId[] = ["v24", "v25", "m06", "m07", "l05", "l06"];

function wolfRolesFor(playerCount: number) {
  return assignRoles(playerCount, true).filter((role) => WEREWOLF_ROLES.includes(role));
}

function deterministicRng(initialSeed = 916) {
  let seed = initialSeed;
  return vi.spyOn(Math, "random").mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
}

describe("Excel-driven role collection contracts", () => {
  it("matches the owner-confirmed lists for Beginner Mode, 8-11 Players, Info, Lamplighter, Little Girl, Mime, and Spider", () => {
    expect([...BEGINNER_ROLE_SET].sort()).toEqual([
      "e01", "e02", "e03", "e04", "f01", "f02",
      "l01", "l02", "l03", "l04", "l05", "l06",
      "m01", "m04", "m06", "s01", "s02",
      "t01", "t07", "t11",
      "v01", "v02", "v03", "v04", "v06", "v07", "v08", "v10", "v11", "v13", "v14", "v17", "v18", "v27",
    ]);
    expect([...EIGHT_TO_ELEVEN_ROLE_SET].sort()).toEqual([
      "a03", "a04", "a05", "a07",
      "e01", "e02", "e03", "e04",
      "l01", "l03", "l04", "l05", "l06",
      "t01", "t02", "t05", "t07", "t09",
      "v02", "v03", "v04", "v05", "v08", "v11", "v13", "v14", "v19", "v22", "v24", "v26", "v27", "v28", "v29",
    ]);
    expect(INFO_ROLES).toEqual(["v02", "v03", "v04", "v06", "v23", "v25", "v26", "v28", "v30", "v31"]);
    expect(LAMPLIGHTER_VISIBLE_ROLES).toEqual([
      "a04", "e03", "m01", "m03", "m07", "s01", "t03", "t05", "t08", "t09", "t11",
      "v04", "v10", "v13", "v14", "v18", "v23", "v26", "v30", "x01",
    ]);
    expect(LAMPLIGHTER_ASSIGNMENT_ROLES).toEqual(["m01", "m07", "s01", "v10", "v13", "v14", "v18", "v30"]);
    expect(LIMITED_USE_ROLES).toEqual(LAMPLIGHTER_VISIBLE_ROLES);
    expect(LIMITED_USE_ROLES).not.toContain("t01");
    expect(EXTRA_DEATH_ROLES).toEqual(["l06", "s02", "v07", "v08", "v09", "v10", "v15", "v27", "v32"]);
    expect([...MIME_COPY_ROLES].sort()).toEqual([
      "a01", "a02", "a04", "a05", "a07",
      "e01", "e02", "e03", "e04",
      "f01", "l06", "m01", "m02", "m11",
      "v01", "v02", "v03", "v04", "v05", "v08", "v09", "v10", "v11", "v12", "v15", "v17", "v18", "v19", "v20", "v21", "v24", "v26", "v27", "v28", "v29", "v30", "v32",
      "x01",
    ]);
    expect(SPIDER_PERCEIVABLE_ROLES.size).toBe(38);
    expect(SPIDER_PERCEIVABLE_ROLES.has("v04")).toBe(true);
    expect(SPIDER_PERCEIVABLE_ROLES.has("e04")).toBe(false);
    expect(SPIDER_PERCEIVABLE_ROLES.has("v23")).toBe(false);
    expect(SPIDER_PERCEIVABLE_ROLES.has("f02")).toBe(false);
  });
});

describe("assignRoles werewolf balance", () => {
  it("uses only the First Time Game characters while respecting 8-11 exclusions, pack bounds and core roles", () => {
    for (const count of [8, 10, 12, 16, 24, 40, 100]) {
      const roles = assignRoles(count, true, ["m07", "v28", "l03"], true);
      expect(roles).toHaveLength(count);
      expect(roles.every((role) => BEGINNER_ROLE_SET.has(role))).toBe(true);
      if (count < 12) {
        expect(roles.every((role) => EIGHT_TO_ELEVEN_ROLE_SET.has(role))).toBe(true);
        expect(countRandomPackMembers(roles).totalPack).toBe(2);
      } else {
        const pack = countRandomPackMembers(roles);
        const base = getExpectedWerewolfCount(count);
        expect(pack.totalPack).toBeGreaterThanOrEqual(base);
        expect(pack.totalPack).toBeLessThanOrEqual(base + 1);
      }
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

  it("rolls 50/50 +1 werewolf from 12 players upward without combining +1 Evil Wolves with White Wolf or Puppeteer", () => {
    const random = deterministicRng(2026);
    try {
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

      for (const [playerCount, base] of cases) {
        let sawBase = false;
        let sawPlusOne = false;
        for (let draw = 0; draw < 40; draw++) {
          const roles = assignRoles(playerCount, true);
          const pack = countRandomPackMembers(roles);
          expect(pack.totalPack).toBeGreaterThanOrEqual(base);
          expect(pack.totalPack).toBeLessThanOrEqual(base + 1);
          expect(pack.evilWolves > base && (pack.hasWhiteWolf || pack.hasPuppeteer)).toBe(false);
          if (pack.hasPuppeteer) expect(pack.totalPack).toBe(base + 1);
          expect(roles.filter((r) => r === "e01").length).toBeGreaterThanOrEqual(1);
          if (pack.totalPack === base) sawBase = true;
          if (pack.totalPack === base + 1) sawPlusOne = true;
        }
        expect(sawBase).toBe(true);
        expect(sawPlusOne).toBe(true);
      }

      // Check s02 can appear in non-+1 games (as base Evil wolves + s02) and v06 only appears in +1 games.
      let puppeteerSeen = 0;
      let whiteWolfWithBaseEvil = 0;
      for (let draw = 0; draw < 200; draw++) {
        const roles = assignRoles(16, true);
        const pack = countRandomPackMembers(roles);
        if (pack.hasPuppeteer) {
          puppeteerSeen++;
          expect(pack.totalPack).toBe(5);
        }
        if (pack.hasWhiteWolf && pack.evilWolves === 4) {
          whiteWolfWithBaseEvil++;
        }
      }
      expect(puppeteerSeen).toBeGreaterThan(0);
      expect(whiteWolfWithBaseEvil).toBeGreaterThan(0);
    } finally {
      random.mockRestore();
    }
  });

  it("adds extra normal werewolves only after every special werewolf slot is used", () => {
    const roles = assignRoles(60, true);
    const pack = countRandomPackMembers(roles);
    const specialEvilCount = roles.filter((role) => EVIL_SPECIAL_WEREWOLVES.includes(role)).length;
    const normalCount = roles.filter((role) => role === "e01").length;
    expect(specialEvilCount).toBe(EVIL_SPECIAL_WEREWOLVES.length);
    expect(normalCount).toBeGreaterThanOrEqual(1);
    expect(pack.totalPack).toBeGreaterThanOrEqual(15);
    expect(pack.totalPack).toBeLessThanOrEqual(16);
  });

  it("samples allies + flexibles uniformly within [1, max(1, floor(pack / 3))] at 12+ players", () => {
    const random = deterministicRng(555);
    try {
      const seenAt36 = new Set<number>();
      for (let draw = 0; draw < 120; draw++) {
        const roles = assignRoles(36, true);
        const pack = countRandomPackMembers(roles);
        const count = countRandomAlliesAndFlexibles(roles);
        const ceiling = getMaxAlliesAndFlexibles(pack.totalPack, 36);
        expect(ceiling).toBe(3);
        expect(count).toBeGreaterThanOrEqual(1);
        expect(count).toBeLessThanOrEqual(ceiling);
        seenAt36.add(count);
      }
      expect(seenAt36).toEqual(new Set([1, 2, 3]));
    } finally {
      random.mockRestore();
    }
  });
});

describe("random assignment eligibility", () => {
  it("never draws Lame Characters in normal-sized non-beginner games, even with seasonal preference", () => {
    const random = deterministicRng(916);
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
      expect(isWithinRandomTeamLimit(roles, 100)).toBe(true);
      const pack = countRandomPackMembers(roles);
      expect(countRandomAlliesAndFlexibles(roles)).toBeGreaterThanOrEqual(1);
      expect(countRandomAlliesAndFlexibles(roles)).toBeLessThanOrEqual(getMaxAlliesAndFlexibles(pack.totalPack, 100));
      for (const id of ALL_ROLE_IDS) {
        const { category } = ROLES[id];
        if (category === "l" || category === "t" || WEREWOLF_ROLES.includes(id) || isRandomAllyOrFlexible(id) || id === "v06" || (!advanced && category === "a")) continue;
        if (canRandomlyAssignRole(id, roles, 100)) expect(roles).toContain(id);
      }
    }
  });

  it("enforces contextual and player-count thresholds", () => {
    expect(canRandomlyAssignRole("v01", ["v07", "v08"], 12)).toBe(false);
    expect(canRandomlyAssignRole("v01", ["v07", "v08", "v09"], 12)).toBe(true);
    expect(canRandomlyAssignRole("v06", [], 11)).toBe(false);
    expect(canRandomlyAssignRole("v06", [], 12, { plusOne: false })).toBe(false);
    expect(canRandomlyAssignRole("v06", [], 12, { plusOne: true })).toBe(true);
    expect(canRandomlyAssignRole("v21", ["e03", "v10", "s01"], 12)).toBe(false);
    expect(canRandomlyAssignRole("v21", ["m01", "v10", "s01"], 12)).toBe(true);
    expect(canRandomlyAssignRole("a03", ["v02", "v03", "v04", "v05"], 12)).toBe(false);
    expect(canRandomlyAssignRole("a03", ["v02", "v03", "v04", "v05", "v08"], 12)).toBe(true);
    expect(canRandomlyAssignRole("a04", ["a05"], 11)).toBe(false);
    expect(canRandomlyAssignRole("a05", ["a04"], 11)).toBe(false);
    expect(canRandomlyAssignRole("f02", ["v07"], 12)).toBe(false);
    expect(canRandomlyAssignRole("f02", ["v07", "v08"], 12)).toBe(true);
    expect(canRandomlyAssignRole("a01", ["e04"], 12)).toBe(false);
    expect(canRandomlyAssignRole("a01", ["v02"], 12)).toBe(true);
    for (const count of [8, 11, 12, 15, 16, 19, 20, 24, 60]) {
      expect(canRandomlyAssignRole("s02", [], count)).toBe(count >= 12);
    }
  });

  it("keeps extra Evil Beings, Evil Allies, and pure flexibles out of drafts below twelve players", () => {
    const forbiddenBelow12 = [...EVIL_SPECIAL_WEREWOLVES, ...EVIL_ALLY_ROLES, "s02", "f01", "f02", "a02", "l02"] as const;
    for (const role of forbiddenBelow12) {
      expect(canRandomlyAssignRole(role, [], 11)).toBe(false);
    }
    for (const count of [8, 9, 10, 11]) {
      for (let draw = 0; draw < 50; draw++) {
        const roles = assignRoles(count, true);
        expect(roles.filter((role) => forbiddenBelow12.includes(role as typeof forbiddenBelow12[number]))).toEqual([]);
        expect(roles.every((role) => EIGHT_TO_ELEVEN_ROLE_SET.has(role))).toBe(true);
        expect(roles.includes("a04") && roles.includes("a05")).toBe(false);
        expect(roles).toContain("e02");
      }
    }
  });

  it("reserves Traveller roles for late joining instead of the initial draft", () => {
    for (const count of [8, 12, 24, 100]) {
      expect(assignRoles(count, true).some((role) => ROLES[role].category === "t")).toBe(false);
    }
    expect(MIME_COPY_ROLES.filter((role) => TRAVELLER_ROLES.includes(role))).toEqual([]);
    expect(MIME_COPY_ROLES).toContain("a04");
    expect(MIME_COPY_ROLES).toContain("v19");
    expect(MIME_COPY_ROLES).not.toContain("f02");
    expect(MIME_COPY_ROLES).not.toContain("m07");
    expect(MIME_COPY_ROLES).not.toContain("s01");
    expect(LIMITED_USE_ROLES).not.toContain("t01");
    expect(LIMITED_USE_ROLES).not.toContain("t10");
    expect(LIMITED_USE_ROLES).toContain("t03");
    expect(LIMITED_USE_ROLES).toContain("t11");
  });

  it("keeps every generated lot valid, including linked roles and families", () => {
    for (const count of [8, 11, 12, 16, 19, 20, 40, 60]) {
      for (let draw = 0; draw < 40; draw++) {
        const roles = assignRoles(count, draw % 2 === 0);
        expect(roles).toHaveLength(count);
        expect(roles.some((id) => INFO_ROLES.includes(id))).toBe(true);
        if (roles.includes("a01")) expect(roles.filter((id) => id !== "a01").some((id) => INFO_ROLES.includes(id))).toBe(true);
        if (roles.includes("v01")) expect(roles.filter((id) => EXTRA_DEATH_ROLES.includes(id)).length).toBeGreaterThanOrEqual(3);
        if (roles.includes("v21")) expect(roles.filter((id) => LAMPLIGHTER_ASSIGNMENT_ROLES.includes(id)).length).toBeGreaterThanOrEqual(3);
        if (roles.includes("a03")) expect(new Set(roles.filter((id) => id !== "a03" && MIME_COPY_ROLES.includes(id))).size).toBeGreaterThanOrEqual(5);
        if (roles.includes("f02")) expect(roles.filter((id) => NO_UNCONDITIONAL_SCRIPT_ROLES.includes(id)).length).toBeGreaterThanOrEqual(2);
        if (roles.includes("v08b")) expect(roles).toContain("v08");
        if (roles.includes("as01b")) expect(roles).toContain("s01");
        if (count < 12) expect(roles.includes("a04") && roles.includes("a05")).toBe(false);
        for (const id of new Set(roles)) {
          if (id === "e01" || id === "l01") continue;
          expect(roles.filter((role) => role === id)).toHaveLength(ROLES[id].groupSize ?? 1);
        }
        if (draw % 2 === 1) expect(roles.some((id) => ROLES[id].category === "a")).toBe(false);
      }
    }
  });

  it("pushes Bear Tamer under 12 players and raises advanced and seasonal odds without guaranteeing a card", () => {
    const sample = (preferred: RoleId[] = []) => {
      const random = deterministicRng(731);
      let advanced = 0;
      let seasonal = 0;
      let hunter = 0;
      let redRidingHood = 0;
      let cupid = 0;
      let secretLover = 0;
      let bearTamerSmall = 0;
      let ravenTamerSmall = 0;
      for (let draw = 0; draw < 1500; draw++) {
        const roles = assignRoles(12, true, [], false, new Date(), preferred);
        if (roles.some((id) => ROLES[id].category === "a")) advanced++;
        if (roles.includes("v24")) seasonal++;
        if (roles.includes("v08")) hunter++;
        if (roles.includes("v08b")) redRidingHood++;
        if (roles.includes("s01")) cupid++;
        if (roles.includes("as01b")) secretLover++;
        const smallRoles = assignRoles(8, false, [], false, new Date(), []);
        if (smallRoles.includes("v02")) bearTamerSmall++;
        if (smallRoles.includes("v03")) ravenTamerSmall++;
      }
      random.mockRestore();
      return { advanced, seasonal, hunter, redRidingHood, cupid, secretLover, bearTamerSmall, ravenTamerSmall };
    };
    const baseline = sample();
    const preferred = sample(["v24"]);
    expect(baseline.bearTamerSmall).toBeGreaterThan(baseline.ravenTamerSmall);
    expect(baseline.bearTamerSmall).toBeLessThan(1500);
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
