import { describe, expect, it, vi } from "vitest";
import { ALL_ROLE_IDS, FAMILY_ROLES, RANDOM_FLEXIBLE_ROLES, ROLES, assignRoles, canRandomlyAssignRole, getExpectedWerewolfCount, hasSpyInformationPool, isRandomEvilRole, isWithinRandomTeamLimit, type RoleId, WEREWOLF_ROLES } from "@/lib/roles";
import { getRoleTeam } from "@/lib/rolePresentation";
import { validateRoleSelection } from "@/lib/roleValidation";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { exilePlayer } from "@/lib/deathLifecycle";
import type { StatusEffect } from "@/lib/effects";

describe("owner-approved random team balance", () => {
  it("counts hidden Werewolves as Evil, excludes White Werewolf, and keeps Flexible card membership aligned with printed teams", () => {
    expect(isRandomEvilRole("m06")).toBe(true); expect(isRandomEvilRole("s02")).toBe(false);
    expect([...RANDOM_FLEXIBLE_ROLES].sort()).toEqual(ALL_ROLE_IDS.filter(r => ["flexible", "villagersFlex"].includes(getRoleTeam(r))).sort());
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "f02"], 8)).toBe(true);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "a06"], 8)).toBe(false);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "f02", "a02"], 8)).toBe(false);
    expect(isWithinRandomTeamLimit(["e01", "e01", "e02", "s02", "f02"], 8)).toBe(true);
    expect(canRandomlyAssignRole("l03", ["e01", "e01", "e02"], 8)).toBe(false);
  });

  it("preserves core roles, wolf counts, complete families and mode restrictions across deterministic random drafts", () => {
    let seed = 401;
    const random = vi.spyOn(Math, "random").mockImplementation(() => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; });
    try {
      for (const count of [8, 9, 10, 11, 12, 13, 16, 19, 24, 40, 72, 100]) {
        for (let draw = 0; draw < 60; draw++) {
          const beginner = draw % 3 === 0, advanced = draw % 2 === 0;
          const roles = assignRoles(count, advanced, ["a06", "m05", "f02", "a04", "l03", "s02"], beginner);
          expect(roles).toHaveLength(count);
          expect(roles).toEqual(expect.arrayContaining(["e02", "e03", "e04"]));
          expect(roles.filter(r => WEREWOLF_ROLES.includes(r))).toHaveLength(getExpectedWerewolfCount(count));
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
  expect(full).toHaveLength(72);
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
