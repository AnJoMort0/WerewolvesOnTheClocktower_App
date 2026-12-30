import { describe, expect, it, vi } from "vitest";
import {
  ALL_ROLE_IDS,
  EIGHT_TO_ELEVEN_ROLE_SET,
  EVIL_ALLY_ROLES,
  EVIL_WEREWOLF_ROLES,
  FAMILY_ROLES,
  RANDOM_FLEXIBLE_ROLES,
  ROLES,
  assignRoles,
  canRandomlyAssignRole,
  countRandomAlliesAndFlexibles,
  countRandomPackMembers,
  getExpectedWerewolfCount,
  getMaxAlliesAndFlexibles,
  hasSpyInformationPool,
  isRandomEvilRole,
  isWithinRandomTeamLimit,
  type RoleId,
} from "@/lib/roles";
import { getRoleTeam } from "@/lib/rolePresentation";
import { validateRoleSelection } from "@/lib/roleValidation";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { exilePlayer } from "@/lib/deathLifecycle";
import type { StatusEffect } from "@/lib/effects";

describe("owner-approved random team balance", () => {
  it("excludes Evil Witch and White Werewolf from random Evil Being count and keeps Flexible membership aligned with printed teams", () => {
    expect(isRandomEvilRole("m06")).toBe(true);
    expect(isRandomEvilRole("s02")).toBe(false);
    expect(isRandomEvilRole("e02")).toBe(false);
    expect(EVIL_ALLY_ROLES).not.toContain("e02");
    expect(EVIL_WEREWOLF_ROLES).not.toContain("s02");
    expect([...RANDOM_FLEXIBLE_ROLES].sort()).toEqual(ALL_ROLE_IDS.filter(r => ["flexible", "villagersFlex"].includes(getRoleTeam(r))).sort());

    // 8–11 players: only 8-11 pool, no Evil Allies except e02, no f01/f02/a02/l02, a04/a05 mutually exclusive.
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "v02"], 8)).toBe(true);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "a04"], 8)).toBe(true);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "a04", "a05"], 8)).toBe(false);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "f02"], 8)).toBe(false);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "a06"], 8)).toBe(false);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "m04"], 8)).toBe(false);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "a02"], 8)).toBe(false);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "l02"], 8)).toBe(false);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "s02"], 8)).toBe(false);
    expect(canRandomlyAssignRole("l03", ["e01", "e01", "e02"], 8)).toBe(true);
    expect(canRandomlyAssignRole("a05", ["e01", "e01", "e02", "a04"], 11)).toBe(false);

    // 12+ players: never +1 Evil Wolves with s02 or v06, v06 only in +1 games, cap max(1, floor(pack / 3)).
    expect(isWithinRandomTeamLimit(["e01", "e01", "e01", "e01", "e02", "s02"], 12)).toBe(false);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e01", "e01", "e02", "v06"], 12)).toBe(false);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e01", "e02", "s02"], 12, false)).toBe(true);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e01", "e02", "v06"], 12, false)).toBe(false);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e01", "e02", "v06"], 12, true)).toBe(true);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e01", "e02", "m04"], 12)).toBe(true);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e01", "e02", "m04", "f02"], 12)).toBe(false);
    expect(getMaxAlliesAndFlexibles(3, 12)).toBe(1);
    expect(getMaxAlliesAndFlexibles(6, 24)).toBe(2);
    expect(getMaxAlliesAndFlexibles(9, 36)).toBe(3);
  });

  it("preserves core roles, pack rules, ally/flex bounds, complete families and mode restrictions across deterministic random drafts", () => {
    let seed = 401;
    const random = vi.spyOn(Math, "random").mockImplementation(() => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; });
    try {
      for (const count of [8, 9, 10, 11, 12, 13, 16, 19, 24, 40, 72, 100]) {
        for (let draw = 0; draw < 60; draw++) {
          const beginner = draw % 3 === 0, advanced = draw % 2 === 0;
          const roles = assignRoles(count, advanced, ["a06", "m05", "f02", "a04", "l03", "s02"], beginner);
          expect(roles).toHaveLength(count);
          expect(roles).toEqual(expect.arrayContaining(["e02", "e03", "e04"]));
          const pack = countRandomPackMembers(roles);
          const base = getExpectedWerewolfCount(count);
          if (count < 12) {
            expect(pack.evilWolves).toBe(2);
            expect(pack.totalPack).toBe(2);
            expect(roles.every(r => EIGHT_TO_ELEVEN_ROLE_SET.has(r))).toBe(true);
            expect(roles.includes("a04") && roles.includes("a05")).toBe(false);
          } else {
            expect(pack.totalPack).toBeGreaterThanOrEqual(base);
            expect(pack.totalPack).toBeLessThanOrEqual(base + 1);
            expect(pack.evilWolves > base && (pack.hasWhiteWolf || pack.hasPuppeteer)).toBe(false);
            if (pack.hasPuppeteer) expect(pack.totalPack).toBe(base + 1);
            const alliesFlex = countRandomAlliesAndFlexibles(roles);
            expect(alliesFlex).toBeGreaterThanOrEqual(1);
            expect(alliesFlex).toBeLessThanOrEqual(getMaxAlliesAndFlexibles(pack.totalPack, count));
          }
          expect(isWithinRandomTeamLimit(roles, count)).toBe(true);
          expect(hasSpyInformationPool(roles)).toBe(true);
          for (const role of FAMILY_ROLES) expect(roles.filter(r => r === role).length).toBe(roles.includes(role) ? ROLES[role].groupSize : 0);
        }
      }
    } finally { random.mockRestore(); }
  });
});

it("rejects a complete catalogue with Spy in setup, random eligibility and checkpoint recovery while retaining ordinary manual team freedom", () => {
  const full: RoleId[] = ALL_ROLE_IDS.flatMap(r => Array.from({ length: ROLES[r].groupSize ?? 1 }, () => r));
  expect(full).toHaveLength(81);
  expect(hasSpyInformationPool(full)).toBe(false);
  expect(validateRoleSelection(full, "en")).toContain("The Spy requires at least one character to be absent from the game.");
  expect(canRandomlyAssignRole("f02", full.filter(r => r !== "f02"), full.length)).toBe(false);
  const s = createGMGameState(); s.roleAssignments = Object.fromEntries(full.map((r, i) => [String(i), r]));
  expect(decodeGMCheckpoint(encodeGMCheckpoint(s))).toBeNull();
  delete s.roleAssignments[Object.keys(s.roleAssignments).find(id => s.roleAssignments[id] === "a07")!];
  expect(hasSpyInformationPool(Object.values(s.roleAssignments))).toBe(true);
  expect(decodeGMCheckpoint(encodeGMCheckpoint(s))).not.toBeNull();
});

it.each(["t04", "e02", "m01", "s01"] as const)("exiles a Traveller with actual role %s through all immunities without consuming shields or triggering death powers", role => {
  const s = createGMGameState(); s.roleAssignments = { traveller: role };
  const shields: StatusEffect[] = ["immunity_full", "immunity_cupid", "immunity_onetime", "immunity_execution", "immunity_werewolf"];
  s.playerEffects.traveller = new Set(shields); s.poisonTargetsBySource = { poison: "traveller" };
  const exiled = decodeGMCheckpoint(encodeGMCheckpoint(exilePlayer(s, "traveller")))!;
  expect(exiled.permanentlyDead.has("traveller")).toBe(true); expect(exiled.playerStatuses.traveller).toBe("dead");
  expect(exiled.gameplay.attacks.events).toEqual([]); expect(exiled.gameplay.deaths.records).toEqual([]);
  expect(exiled.playerEffects.traveller).toEqual(new Set(shields));
});
