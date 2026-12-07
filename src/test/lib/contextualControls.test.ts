import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { contextGroup, contextControlLabel, contextSlotId, correctionControl, correctionSlotId, placeContextSlots, type ContextControl } from "@/lib/contextualControls";
import { contextualIntents } from "@/lib/contextualActions";
import { applySourceEffect, effectSource } from "@/lib/sourceEffects";
import { applyAttack } from "@/lib/attackState";
import { createDogWolfState } from "@/lib/dogWolf";
import { powerRoles } from "@/lib/powerUsage";
import { sealSelection } from "@/lib/selectionActions";
import type { PhoneWorld } from "@/lib/phoneActions";
import type { RoleId } from "@/lib/roles";

function game(role: RoleId, copy = false) {
  const state = createGMGameState(); state.nightNumber = 2; state.gameplay.cycle.nightNumber = 2;
  state.roleAssignments = { source: role, copy: "a02", target: "v02" };
  state.playerEffects = { source: new Set(), copy: new Set(), target: new Set() };
  if (copy) state.dogWolfStates.copy = createDogWolfState("source");
  return state;
}
function world(state: ReturnType<typeof game>): PhoneWorld {
  return { packBlocked: false, players: Object.entries(powerRoles(state)).map(([id, abilityRole], seat_position) => ({
    id, name: id, abilityRole, displayRole: state.roleAssignments[id], seat_position, dead: false, redX: false,
    canWake: true, powerless: false, evil: false, werewolfTurned: false, lover: id === "target", mime: false,
  })) };
}

describe("contextual apply/correction slots", () => {
  it("groups the full effect families semantically, including Dog/Mime aliases, without catch-all groups", () => {
    const families = {
      poison: ["poison"], protection: ["immunity_full", "immunity_cupid", "immunity_onetime", "immunity_werewolf", "immunity_execution", "devil_advocate_execution", "devil_advocate_used", "devil_advocate_used_dog"],
      relationship: ["lover", "enemy", "enemy_dog", "owner", "idol", "idol_dog", "adoptive_dad", "adoptive_dad_dog"],
      blockers: ["host", "cursed", "burned"], clothing: ["clothes_bloodied", "clothes_stained", "clothes_charred", "clothes_damaged"],
      votes: ["vote_against", "vote_double", "vote_revoked"], spider: ["webbed", "webbed_dog", "caught", "caught_dog"],
    } as const;
    for (const [family, effects] of Object.entries(families)) for (const effect of effects) {
      expect(contextGroup({ id: effect, category: "effect", effect }), effect).toBe(family);
    }
    for (const effect of ["spied_on", "prophecy", "soldier", "alert"] as const) expect(contextGroup({ id: effect, category: "effect", effect })).toBeNull();
    for (const category of ["kill", "permanent", "tribunal"] as const) expect(contextGroup({ id: category, category })).toBe("kill");
  });
  it("keeps an earlier allocation and another target from hiding the current apply slot", () => {
    let state = game("e02"); state.powerAllocationIds.source = "first-life";
    state = applySourceEffect(state, { source: effectSource(state, "source", "e02"), targetId: "target", effect: "poison" });
    const control = correctionControl(state, state.sourceEffects.applications[0].id)!;
    expect(correctionSlotId(state, control, "target")).toBe(contextSlotId(control));
    expect(correctionSlotId(state, control, "source")).not.toBe(contextSlotId(control));
    state.powerAllocationIds.source = "returned-life";
    expect(correctionSlotId(state, control, "target")).not.toBe(contextSlotId(control));
    expect(control).toMatchObject({ sourceId: "source", targetId: "target", allocationId: "first-life" });
  });
  it.each([false, true])("keeps source-owned poison/protection/effect slots after correction recovery (copy=%s)", copied => {
    for (const [role, effect] of [["e02", "poison"], ["v24", "poison"], ["v17", "immunity_full"],
      ["a06", "illusion"], ["v09", "soldier"], ["v22", copied ? "accused_next_dog" : "accused_next"],
      ["t04", "devil_advocate_execution"]] as const) {
      if (copied && role === "t04") continue; // Travellers cannot be copied.
      let state = game(role, copied);
      if (role === "v22") state.gameCyclePhase = "day";
      const sourceId = copied ? "copy" : "source";
      const intent = contextualIntents(state, world(state), "target").find(a => a.sourceId === sourceId);
      expect(intent, role).toBeDefined();
      state = applySourceEffect(state, { source: effectSource(state, sourceId, role), targetId: "target", effect });
      const id = state.sourceEffects.applications[0].id;
      state.permanentlyDead.add(sourceId); state.gameLogEvents = [];
      const restored = decodeGMCheckpoint(encodeGMCheckpoint(state))!;
      expect(contextSlotId(correctionControl(restored, id)!), role).toBe(contextSlotId(intent!));
    }
  });
  it("retains original and acquired protection as separate slots, even when all charges are used", () => {
    const state = game("m01", true);
    for (const sourceId of ["source", "copy"]) {
      const applied = applySourceEffect(state, { source: effectSource(state, sourceId, "m01"), targetId: sourceId, effect: "immunity_full" });
      const correction = correctionControl(applied, applied.sourceEffects.applications[0].id)!;
      expect(correction.id).toBe(`wolf-protect:immunity_full:${sourceId}`);
      expect(correction.sourceId).toBe(sourceId);
    }
  });
  it("preserves the same copy-selection slot without logs or current power access", () => {
    const before = game("a04");
    let state = sealSelection(before, { ...before, actorIdolUses: 1, playerEffects: { ...before.playerEffects, target: new Set(["idol"]) } }, "role-a04", "source", "target", () => null);
    const intent = contextualIntents(before, world(before), "target").find(a => a.sourceId === "source")!;
    state = { ...state, gameLogEvents: [], actorCopiedRole: "v10" };
    expect(contextSlotId(correctionControl(state, state.selectionActions[0].id)!)).toBe(contextSlotId(intent));
  });
  it.each([false, true])("replaces exactly the Manual attack/Override slot (override=%s)", bypassProtection => {
    const { state, attack } = applyAttack(game("e02"), { attackKind: "manual", targetId: "target", selectedTargetId: "target",
      source: { kind: "manual", playerId: null, mechanicalRole: "manual", powerId: "manual", label: "manual" },
      blocked: false, intrinsicProtection: true, bypassProtection, observations: [] });
    expect(correctionControl(state, attack.id)?.id).toBe(bypassProtection ? "manual-kill:override" : "manual-kill::manual");
  });
  it("replaces apply in place and retains repeated receipts while preserving independent sources", () => {
    const controls: ContextControl[] = [{ id: "one", category: "poison", sourceId: "one", role: "e02" },
      { id: "two", category: "poison", sourceId: "two", role: "e02" }];
    const entries = controls.map(control => ({ id: control.id, slotId: contextSlotId(control), control, correctionId: undefined as string | undefined }));
    const corrections = ["first", "second"].map(id => ({ ...entries[0], id, correctionId: id }));
    expect(placeContextSlots([...entries, ...corrections]).map(a => a.id)).toEqual(["first", "second", "two"]);
    expect(placeContextSlots(entries).map(a => a.slotId)).toEqual([corrections[0].slotId, entries[1].slotId]);
  });
  it("keeps concise labels and adds a source name only when the power has competing instances", () => {
    const control: ContextControl = { id: "one", category: "kill", role: "v10", sourceId: "alice" };
    const options = { action: "Kill", manual: "Manual", override: "Override", roleName: () => "Paranoid", sourceName: () => "Alice", duplicateRoles: new Set<RoleId>() };
    expect(contextControlLabel(control, options)).toBe("Kill – Paranoid");
    expect(contextControlLabel(control, { ...options, duplicateRoles: new Set(["v10"]) })).toBe("Kill – Paranoid · Alice");
    expect(contextControlLabel({ id: "drag:role-soldier-kill:alice", category: "kill" }, { ...options, soldier: "Soldier" })).toBe("Kill – Soldier");
  });
});
