import { describe, expect, it } from "vitest";
import { LIMITED_USE_ROLES, MIME_COPY_ROLES, ROLES, TRAVELLER_ROLES } from "@/lib/roles";
import { desiredPublicTravellerRole, pickTravellerAlignment, pickTravellerRole } from "@/lib/travellers";

describe("Traveller setup rules", () => {
  it("uses every unique Traveller before allowing a duplicate", () => {
    expect(pickTravellerRole([], () => 0)).toBe("t01");
    expect(pickTravellerRole(["t01"], () => 0)).toBe("t02");
    expect(pickTravellerRole(["t01", "t02"], () => 0)).toBe("t03");
    expect(TRAVELLER_ROLES).toContain(pickTravellerRole(TRAVELLER_ROLES, () => 0.99));
  });

  it("assigns either alignment with equal halves of the random range", () => {
    expect(pickTravellerAlignment(() => 0.49)).toBe("villager");
    expect(pickTravellerAlignment(() => 0.5)).toBe("evil");
  });

  it("excludes archived Bureaucrat (t06) from playable Travellers, Mime, and Lamplighter", () => {
    expect("t06" in ROLES).toBe(false);
    expect(pickTravellerRole(["t01", "t02", "t03", "t04", "t05"], () => 0)).toBe("t07");
    expect((MIME_COPY_ROLES as readonly string[])).not.toContain("t06");
    expect((LIMITED_USE_ROLES as readonly string[])).not.toContain("t06");
  });

  it("publishes only Traveller roles as the public traveller_role", () => {
    expect(desiredPublicTravellerRole("t03")).toBe("t03");
    expect(desiredPublicTravellerRole("v01")).toBeNull();
    expect(desiredPublicTravellerRole(undefined)).toBeNull();
  });

});
