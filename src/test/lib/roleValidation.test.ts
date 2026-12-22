import { describe, expect, it } from "vitest";
import { WEREWOLF_ROLES, getExpectedWerewolfCount } from "@/lib/roles";
import { autoFixRoleSelection, getDuplicateUniqueRoles, getRoleSeatConflict, validateRoleSelection } from "@/lib/roleValidation";

describe("role validation", () => {
  it("warns about duplicated unique roles in the analog role list", () => {
    const warnings = validateRoleSelection(["e02", "e02", "e03", "e04", "e01", "e01"], "pt");
    expect(warnings.some((warning) => warning.includes("duplicado"))).toBe(true);
  });

  it("auto-fixes extra unique duplicates without removing repeatable roles", () => {
    const fixed = autoFixRoleSelection(["e02", "e02", "e03", "e04", "e01", "e01"]);
    expect(fixed.filter((roleId) => roleId === "e02")).toHaveLength(1);
    expect(fixed.filter((roleId) => roleId === "e01")).toHaveLength(2);
  });

  it("adds repeatable roles without looping when a fix needs multiple replacements", () => {
    const fixed = autoFixRoleSelection([
      "e02", "e03", "e04", "e01", "l03", "l04",
      "v01", "v02", "v03", "v04", "v05", "v06",
    ]);
    expect(fixed.filter((roleId) => WEREWOLF_ROLES.includes(roleId))).toHaveLength(3);
    expect(fixed.filter((roleId) => roleId === "l03")).toHaveLength(2);
    expect(fixed.filter((roleId) => roleId === "l04")).toHaveLength(3);
  });

  it("keeps linked cards while filling prerequisites and both families in available seats", () => {
    const roles = [
      "v08b", "as01b", "l03", "l04", "e02", "e03", "e04", "e01", "e01", "e01",
      "v02", "v03", "v04", "v05", "v06",
    ] as const;
    const fixed = autoFixRoleSelection(roles);
    expect(fixed).toHaveLength(roles.length);
    expect(fixed).toEqual(expect.arrayContaining(["v08b", "v08", "as01b", "s01"]));
    expect(validateRoleSelection(fixed, "en")).toEqual([]);
  });

  it("leaves the unresolved family warning when otherwise valid cards occupy its remaining seats", () => {
    const roles = ["e02", "e03", "e04", "e01", "m02", "v08b", "v08", "l04"] as const;
    const fixed = autoFixRoleSelection(roles);
    expect(fixed).toEqual(roles);
    expect(validateRoleSelection(fixed, "en")).toEqual(validateRoleSelection(roles, "en"));
  });

  it("keeps impossible drafts intact and offers a seat count that includes the next pack threshold", () => {
    const draft = ["e02", "e03", "e04", "e01", "e01", "v08b", "as01b", "l03", "l04", "v02", "v03"] as const;
    const conflict = getRoleSeatConflict(draft);
    expect(conflict).toEqual({ shortfall: 3, seats: 15,
      groups: expect.arrayContaining([["v08b", "v08"], ["as01b", "s01"], ["l03", "l03"], ["l04", "l04", "l04"]]) });
    expect(conflict?.groups).toHaveLength(4);
    expect(autoFixRoleSelection(draft)).toEqual(draft);
    const expanded = autoFixRoleSelection([...draft, "v04", "v05", "v06", "v07"]);
    expect(getRoleSeatConflict(expanded)).toBeNull();
    expect(validateRoleSelection(expanded, "en")).toEqual([]);
  });

  it("replaces a duplicate special wolf without reducing the pack below its minimum", () => {
    const fixed = autoFixRoleSelection(["e02", "e03", "e04", "m02", "m02", "v02", "v03", "v04"]);
    expect(fixed.filter((roleId) => WEREWOLF_ROLES.includes(roleId))).toEqual(["m02", "e01"]);
    expect(validateRoleSelection(fixed, "en")).toEqual([]);
  });

  it("shares expected werewolf and duplicate role helpers", () => {
    expect(getExpectedWerewolfCount(11)).toBe(2);
    expect(getExpectedWerewolfCount(12)).toBe(3);
    expect(getDuplicateUniqueRoles(["l03", "l03", "l04", "l04", "l04", "e02", "e02"])).toEqual(new Set(["e02"]));
  });
});
