import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { contextGroup, contextControlLabel, contextSlotId, correctionControl, correctionSlotId, placeContextSlots, type ContextControl } from "@/lib/contextualControls";
import { contextualIntents } from "@/lib/contextualActions";
import { applySourceEffect, effectSource, transferPoison } from "@/lib/sourceEffects";
import { applyAttack } from "@/lib/attackState";
import { createDogWolfState } from "@/lib/dogWolf";
import { powerRoles } from "@/lib/powerUsage";
import { sealSelection } from "@/lib/selectionActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { resolveEyeInformation } from "@/lib/informationResolution";
import { sealPhoneActions } from "@/lib/phoneActionCorrection";
import { captureInformationConditions } from "@/lib/information";
import { contextActionPresentation } from "@/lib/actionPresentation";
import { getRoleLabel } from "@/lib/i18n";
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

it("retains the named Lover suicide in Revert without labelling it Manual or Cupid", () => {
  const { state, attack } = applyAttack(createGMGameState(), { attackKind: "suicide", targetId: "partner", selectedTargetId: "partner",
    source: { kind: "manual", playerId: null, powerId: "lover", mechanicalRole: "s01", label: "s01-suicide" },
    observations: [], blocked: false, intrinsicProtection: false, bypassProtection: false });
  const control = correctionControl(state, attack.id)!;
  const action = contextActionPresentation(control, "en").name;
  expect(contextControlLabel(control, { action, manual: "Manual", override: "Override", roleName: () => "Cupid",
    sourceName: () => undefined, duplicateRoles: new Set() })).toBe("Lover’s suicide");
  expect(contextGroup(control)).toBe("kill");
});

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
    for (const category of ["kill", "permanent"] as const) expect(contextGroup({ id: category, category })).toBe("kill");
    expect(contextGroup({ id: "execute", category: "tribunal" })).toBe("tribunal");
    expect(contextGroup({ id: "exile", category: "tribunal" })).toBe("tribunal");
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
      ["m11", "illusion"], ["v09", "soldier"], ["v22", copied ? "accused_next_dog" : "accused_next"],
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
  it.each(["a02", "a03", "a04", "t05"] as const)("names the actual %s actor without changing its Witch power or correction slot", actingRole => {
    let state = game("e02"); state.roleAssignments.copy = actingRole;
    state = applySourceEffect(state, { source: effectSource(state, "copy", "e02"), targetId: "target", effect: "poison" });
    const id = state.sourceEffects.applications[0].id;
    const control = correctionControl(state, id)!;
    const slot = contextSlotId(control);
    state.roleAssignments.copy = "v01";
    const restored = decodeGMCheckpoint(encodeGMCheckpoint(state))!;
    const corrected = correctionControl(restored, id)!;
    expect(corrected).toMatchObject({ role: "e02", actingRole, sourceId: "copy" });
    expect(contextSlotId(corrected)).toBe(slot);
    expect(contextControlLabel(corrected, { action: "Poison", manual: "Manual", override: "Override",
      roleName: role => role, sourceName: () => "Player B", duplicateRoles: new Set() })).toBe(`Poison – ${actingRole}`);
  });
  it.each(["a02", "a03", "a04", "t05"] as const)("retains %s presentation for information, phone and transfer corrections through role changes", actingRole => {
    const informationBefore = game("f02"); informationBefore.roleAssignments.copy = actingRole;
    const information = resolveEyeInformation(informationBefore, "copy", "f02", { players: world(informationBefore).players,
      abilities: informationBefore.roleAssignments, illusions: new Set(), poisoned: false, random: () => 0 });
    const phoneBefore = game("v04"); phoneBefore.roleAssignments.copy = actingRole;
    const phone = sealPhoneActions(phoneBefore, { ...phoneBefore, phoneSessions: { result: {
      id: "phone-result", lineKey: "2:fox", mode: PHONE_MODE.FOX_TAMER_CHECK, sourcePlayerId: "copy", participantIds: ["copy"],
      votes: {}, sequences: {}, informationInputs: "[]", conditions: captureInformationConditions(phoneBefore, "copy", false, new Set()),
      foxReveal: { targetPlayerId: "target", playerIds: ["target"], result: "clear", foxRanAway: false },
    } } });
    let transfer = game("e02"); transfer.roleAssignments.copy = actingRole;
    transfer = applySourceEffect(transfer, { source: effectSource(transfer, "source", "e02"), targetId: "target", effect: "poison" });
    transfer = transferPoison(transfer, effectSource(transfer, "copy", "v12"), "target", "copy");
    for (const [state, id, mechanicalRole] of [[information, information.informationResults[0].id, "f02"],
      [phone, "phone-result", "v04"], [transfer, transfer.sourceEffects.transfers[0].id, "v12"]] as const) {
      state.gameLogEvents = [];
      state.roleAssignments.copy = "v01";
      const restored = decodeGMCheckpoint(encodeGMCheckpoint(state))!;
      expect(restored).not.toBeNull();
      const control = correctionControl(restored, id)!;
      expect(control).toMatchObject({ sourceId: "copy", actingRole });
      expect(contextSlotId(control)).toBe(`revert:${id}`);
      expect(correctionSlotId(restored, control, "copy")).toBe(`revert:${id}`);
      expect(contextGroup(control)).toBeNull();
      for (const language of ["en", "pt", "fr"] as const) {
        const presentation = contextActionPresentation(control, language);
        expect(presentation.name).toBe(getRoleLabel(mechanicalRole, language));
        if (control.presentation?.kind === "information" || control.presentation?.kind === "poison-transfer") expect(presentation.artwork).toContain("/inspect.webp");
        else if (control.presentation?.kind === "phone") expect(presentation.artwork).toBeTruthy();
        expect(contextControlLabel(control, { action: presentation.name, manual: "Manual", override: "Override",
          roleName: role => getRoleLabel(role, language), sourceName: () => "Player B", duplicateRoles: new Set() }))
          .toBe(`${getRoleLabel(mechanicalRole, language)} – ${getRoleLabel(actingRole, language)}`);
      }
      expect(placeContextSlots([{ id: "unrelated", slotId: "revert:a" }, { id, slotId: contextSlotId(control), control }]).map(entry => entry.slotId))
        .toEqual(["revert:a", `revert:${id}`].sort());
    }
  });

});
