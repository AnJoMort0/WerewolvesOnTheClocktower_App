import { ROLES, BEGINNER_ROLE_SET, TRAVELLER_ROLES, isCopyableRole, LIMITED_USE_ROLES } from "@/lib/roles";
import { beginnerEligible } from "@/lib/beginnerPlayers";
import { createGMGameState, encodeGMCheckpoint, decodeGMCheckpoint } from "@/lib/gmGameState";
import { applyAttack, sealAttackCommand, revertAttackEvent, paranoidVictimIds } from "@/lib/attackState";
import { localizeNightScripts } from "@/lib/nightScript";
import { getRoleLabel } from "@/lib/i18n";
import { resolveRoleImage, getRulebookSkinOptions } from "@/lib/skinPacks";
import { describe, expect, it } from "vitest";
import { chooseDoomsayerTargets, planDoomsayerActivation } from "@/lib/doomsayer";

const player = (id: string, dead = false, seat_position: number | null = 1) => ({ id, dead, seat_position });
describe("Doomsayer random victims", () => {
  it("chooses one other living seated player while retaining pending victims and Travellers", () => {
    expect(chooseDoomsayerTargets([player("source"), player("dead", true), player("unseated", false, null), player("pending"), player("traveller")], "source", false, () => 0)).toEqual(["pending"]);
  });
  it("samples two distinct victims without replacing a shortage with the source", () => {
    expect(chooseDoomsayerTargets([player("source"), player("a"), player("b")], "source", true, () => 0)).toEqual(["a", "b"]);
    expect(chooseDoomsayerTargets([player("source"), player("a")], "source", true, () => 0)).toEqual(["a"]);
  });
  it("selects the source only when no others are eligible", () => {
    expect(chooseDoomsayerTargets([player("source"), player("dead", true)], "source", true, () => 0)).toEqual(["source"]);
    expect(chooseDoomsayerTargets([player("source", true)], "source", false, () => 0)).toEqual([]);
  });
  it("retains protected victims for ordinary attack resolution", () => {
    expect(chooseDoomsayerTargets([player("source"), { ...player("protected"), host: true }], "source", false, () => 0)).toEqual(["protected"]);
  });
});

describe("Doomsayer integration", () => {
  it("registers a Beginner Traveller with independent finite uses, never copyable", () => {
    expect(ROLES.t11.category).toBe("t"); expect(TRAVELLER_ROLES).toContain("t11");
    expect(BEGINNER_ROLE_SET.has("t11")).toBe(true); expect(beginnerEligible("t11")).toBe(true);
    expect(isCopyableRole("t11")).toBe(false); expect(LIMITED_USE_ROLES).not.toContain("t11");
  });
  it("uses the supplied names without a nightly call", () => {
    for (const [language, name] of [["en", "Doomsayer"], ["pt", "Fatalista"], ["fr", "Fataliste"]] as const) {
      expect(getRoleLabel("t11", language)).toBe(name);
      expect(Object.values(localizeNightScripts(language)).flat().some(line => line.requires?.includes("t11"))).toBe(false);
    }
  });
  it("discovers alignment artwork in both packs and falls back to the canonical card", () => {
    for (const skinPackId of ["default", "thiercelieux"] as const) {
      expect(resolveRoleImage("t11", { skinPackId, flexible: { objectiveRoleId: "e02" } }).src).toContain("t11_evil");
      expect(resolveRoleImage("t11", { skinPackId, flexibleEnabled: false }).src).toBe(ROLES.t11.image);
    }
    expect(getRulebookSkinOptions("t11", "en").length).toBeGreaterThanOrEqual(5);
  });
  it("persists two distinct attempts with one source-owned charge and corrects them together", () => {
    const before = createGMGameState(); before.roleAssignments = { source: "t11", a: "v01", b: "v02" };
    let state = before;
    for (const targetId of ["a", "b"]) state = applyAttack(state, {
      attackKind: "individual", source: { kind: "player", playerId: "source", powerId: "source", mechanicalRole: "t11", label: "t11" },
      targetId, selectedTargetId: targetId, blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [],
    }).state;
    state = sealAttackCommand(before, { ...state, travellerUses: { source: 1 } });
    const restored = decodeGMCheckpoint(encodeGMCheckpoint(state))!;
    expect(restored).not.toBeNull(); expect(restored.travellerUses.source).toBe(1);
    expect(restored.gameplay.attacks.events.filter(e => e.kind === "attack").map(e => e.targetId)).toEqual(["a", "b"]);
    expect(paranoidVictimIds(restored)).toEqual(["a", "b"]);
    expect(restored.gameLogEvents.map(e => e.source)).toEqual(["t11", "t11"]);
    const corrected = revertAttackEvent(restored, restored.gameplay.attacks.events[0].id);
    expect(corrected.travellerUses.source).toBe(0); expect(paranoidVictimIds(corrected)).toEqual([]);
    expect(corrected.gameLogEvents).toEqual([]);
  });
});

it("spends one charge for either activation, refuses a third and stops after exile", () => {
  const state = createGMGameState(); state.roleAssignments = { source: "t11", a: "v01", b: "v02", other: "t11" };
  const roster = Object.keys(state.roleAssignments).map(id => ({ id, seat_position: 1 }));
  for (const poisoned of [false, true]) {
    state.travellerUses.source = 0;
    for (const uses of [1, 2]) {
      const plan = planDoomsayerActivation(state, roster, "source", poisoned, () => 0)!;
      expect(plan.uses).toBe(uses); expect(plan.targets).toHaveLength(poisoned ? 2 : 1);
      state.travellerUses.source = plan.uses;
    }
    expect(planDoomsayerActivation(state, roster, "source", poisoned, () => 0)).toBeNull();
    expect(planDoomsayerActivation(state, roster, "other", poisoned, () => 0)?.uses).toBe(1);
  }
  state.travellerUses.source = 0;
  expect(planDoomsayerActivation(state, roster.map(p => ({ ...p, traveller_state: p.id === "source" ? "exiled" : "placed" })), "source", false)).toBeNull();
});
