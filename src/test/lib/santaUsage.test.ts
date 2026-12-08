import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { scheduleSantaGift } from "@/lib/santa";
import { expireSourceEffects, effectSource, revertSourceEffect, sealSourceEffects } from "@/lib/sourceEffects";
import { readPowerState, resetPowerUses, writePowerState } from "@/lib/powerUsage";
import { revertPhoneAction, sealPhoneActions, setLimitedInformationUses } from "@/lib/phoneActionCorrection";
import { correctionControl, contextControlLabel } from "@/lib/contextualControls";
import { contextActionPresentation } from "@/lib/actionPresentation";
import { gmDisplayEffects, gmEffectLabel } from "@/lib/gmEffectPresentation";
import { getEffectLabel, getRoleLabel } from "@/lib/i18n";
import { createDogWolfState } from "@/lib/dogWolf";
import { EMPTY_POWER_STATE } from "@/lib/powerState";
import { captureInformationConditions } from "@/lib/information";

function game() {
  const state = createGMGameState(); state.nightNumber = 2; state.gameplay.cycle.nightNumber = 2;
  state.roleAssignments = { santa: "x01", actor: "a04", dog: "a02", collector: "t05", target: "e01" };
  state.actorCopiedRole = "x01";
  state.dogWolfStates.dog = createDogWolfState("santa");
  state.collectorCopies.collector = { id: "copy", role: "x01", playerId: "santa", expiresAfterNight: 3, powerState: { ...EMPTY_POWER_STATE } };
  return state;
}
function deliver(state: ReturnType<typeof game>, id: string, effect: "coal" | "immunity_full" = "coal") {
  return sealSourceEffects(state, scheduleSantaGift(state, id, { targetPlayerId: "target", effect }), () => null);
}

describe("Santa use correction and pending presentation", () => {
  it.each(["santa", "actor", "dog", "collector"])("corrects %s's delivery and its own use while retaining another source", id => {
    const other = id === "santa" ? "actor" : "santa";
    let state = deliver(deliver(game(), other), id);
    const gift = state.sourceEffects.applications.find(a => a.source.playerId === id)!;
    expect(gift.costs).toContainEqual({ field: "santaCoalCharges", before: 0, after: 1 });
    expect(readPowerState(state, id).santaCoalCharges).toBe(1);
    state = expireSourceEffects(state, "dawn", 2);
    expect(state.playerEffects.target.has("coal")).toBe(true);
    state = setLimitedInformationUses(state, id, "x01", 0);
    expect(readPowerState(state, id).santaCoalCharges).toBe(0);
    expect(readPowerState(state, other).santaCoalCharges).toBe(1);
    expect(state.playerEffects.target.has("coal")).toBe(true);
    expect(state.sourceEffects.applications.find(a => a.id === gift.id)?.reverted).toBe(true);
    expect(state.gameLogEvents.some(log => log.actionId === gift.actionId)).toBe(false);
    expect(decodeGMCheckpoint(encodeGMCheckpoint(state))).not.toBeNull();
  });

  it("shares the same counter/refund across effect correction and checkbox correction", () => {
    let state = deliver(game(), "santa");
    const first = state.sourceEffects.applications[0];
    state = revertSourceEffect(state, first.id);
    expect(readPowerState(state, "santa").santaCoalCharges).toBe(0);
    state = deliver(state, "santa");
    state = setLimitedInformationUses(state, "santa", "x01", 0);
    expect(state.sourceEffects.applications.every(a => a.reverted)).toBe(true);
    expect(state.gameLogEvents).toHaveLength(0);
  });

  it("ignores an older reverted phone result when correcting a later delivered Coal", () => {
    let state = deliver(game(), "santa");
    const old = state.sourceEffects.applications[0];
    state = deliver(revertSourceEffect(state, old.id), "santa");
    state.phoneSessions.old = { id: "old", lineKey: "old-line", mode: "santa-deliver", sourcePlayerId: "santa", participantIds: ["santa"], votes: {}, sequences: {},
      cycleId: state.gameplay.cycle.id, powerId: old.source.powerId, allocationId: old.allocationId, completed: true, actionIds: [old.id],
      santaReveal: { targetPlayerId: "target", effect: "coal" } };
    const corrected = setLimitedInformationUses(state, "santa", "x01", 0);
    expect(corrected.santaCoalCharges).toBe(0);
    expect(corrected.sourceEffects.applications.every(a => a.reverted)).toBe(true);
  });

  it("withdraws a delivered phone result, its effect, charge, log and own script participation together", () => {
    const state = deliver(game(), "santa"), gift = state.sourceEffects.applications[0];
    state.phoneSessions.gift = { id: "gift", lineKey: "drag-line", mode: "santa-deliver", sourcePlayerId: "santa", participantIds: ["santa"], votes: {}, sequences: {},
      cycleId: state.gameplay.cycle.id, powerId: gift.source.powerId, allocationId: gift.allocationId, completed: true, actionIds: [gift.id], logIds: state.gameLogEvents.map(log => log.id),
      informationInputs: "[]", conditions: captureInformationConditions(state, "santa", false, new Set()), santaReveal: { targetPlayerId: "target", effect: "coal" } };
    state.completedScriptLineActors.line = ["santa", "actor"]; state.completedScriptLineKeys.add("line"); state.scriptActionLineKeys.add("line");
    const before = game(); before.completedScriptLineActors.line = ["actor"];
    const sealed = sealPhoneActions(before, state);
    expect(sealed.phoneSessions.gift.lineKeys).toContain("line");
    const corrected = setLimitedInformationUses(sealed, "santa", "x01", 0);
    expect(corrected.santaCoalCharges).toBe(0); expect(corrected.phoneSessions.gift).toBeUndefined();
    expect(corrected.sourceEffects.applications[0].reverted).toBe(true);
    expect(corrected.gameLogEvents).toHaveLength(0); expect(corrected.completedScriptLineActors.line).toEqual(["actor"]);
    expect(decodeGMCheckpoint(encodeGMCheckpoint(corrected))).not.toBeNull();
  });

  it("does not spend a use on Full Immunity or refund an earlier allocation's receipt", () => {
    const free = deliver(game(), "santa", "immunity_full");
    expect(free.santaCoalCharges).toBe(0); expect(free.sourceEffects.applications[0].costs).toEqual([]);
    const old = deliver(game(), "santa");
    let renewed = resetPowerUses(old, "santa", "x01");
    renewed = writePowerState(renewed, "santa", { santaCoalCharges: 1 });
    const corrected = setLimitedInformationUses(renewed, "santa", "x01", 0);
    expect(corrected.sourceEffects.applications[0].reverted).toBe(false);
    expect(corrected.powerAllocationIds.santa).toBe(renewed.powerAllocationIds.santa);
    const olderCycle = { ...old, gameplay: { ...old.gameplay, cycle: { ...old.gameplay.cycle, id: "later" } } };
    expect(setLimitedInformationUses(olderCycle, "santa", "x01", 0).sourceEffects.applications[0].reverted).toBe(false);
  });

  it.each(["en", "pt", "fr"] as const)("uses localized pending names and actual acting sources in %s", language => {
    for (const effect of ["coal", "immunity_full"] as const) {
      let state = deliver(game(), "actor", effect);
      const app = state.sourceEffects.applications[0];
      const pending = effect === "coal" ? "will_coal" : "will_immunity_full";
      expect(gmEffectLabel(state, "target", pending, language)).toBe(`${getEffectLabel(pending, language)} - ${getRoleLabel("a04", language)}`);
      const control = correctionControl(state, app.id)!;
      expect(control.pending).toBe(true);
      expect(contextActionPresentation(control, language).name).toBe(getEffectLabel(pending, language));
      expect(contextControlLabel(control, { action: contextActionPresentation(control, language).name, manual: "manual", override: "override",
        roleName: role => getRoleLabel(role, language), sourceName: () => "actor", duplicateRoles: new Set() })).toBe(`${getEffectLabel(pending, language)} - ${getRoleLabel("a04", language)}`);
      state = expireSourceEffects(state, "dawn", 2);
      expect(correctionControl(state, app.id)?.pending).toBe(false);
      expect(gmDisplayEffects(state, state.roleAssignments, {}, new Set()).target.has(pending)).toBe(false);
      expect(gmEffectLabel(state, "target", effect, language)).toBe(`${getEffectLabel(effect, language)} - ${getRoleLabel("a04", language)}`);
    }
  });

  it("matches Shepherd's own current allocation before withdrawing an information receipt", () => {
    const state = game(); state.roleAssignments.santa = "v30"; state.shepherdCharges = 1;
    const source = effectSource(state, "santa", "v30");
    state.phoneSessions.compare = { id: "compare", lineKey: "line", mode: "shepherd-compare", sourcePlayerId: "santa", participantIds: ["santa"], votes: {}, sequences: {},
      cycleId: state.gameplay.cycle.id, powerId: source.powerId, allocationId: null, completed: true, shepherdReveal: { playerIds: ["target", "actor"], sameAlignment: false } };
    const corrected = setLimitedInformationUses(state, "santa", "v30", 0);
    expect(corrected.shepherdCharges).toBe(0); expect(corrected.phoneSessions.compare).toBeUndefined();
    expect(revertPhoneAction(corrected, "compare")).toEqual(corrected);
    const fresh = { ...state, powerAllocationIds: { santa: "new" } };
    expect(setLimitedInformationUses(fresh, "santa", "v30", 0).phoneSessions.compare).toBeDefined();
  });

  it.each(["en", "pt", "fr"] as const)("presents Angel's queued return through the same pending convention in %s", language => {
    const state = game(); state.roleAssignments.angel = "v18";
    state.returnActions = [{ id: "return", cycleId: state.gameplay.cycle.id, source: effectSource(state, "angel", "v18"), requestId: null,
      selectedTargetId: "target", targetId: "target", allocationId: null, reverted: false, effectIds: [], requiredDeathIds: [],
      kind: "angel", deathId: "death", dueNight: 3, completed: false, spendsUse: true }];
    expect(gmEffectLabel(state, "target", "will_resurrect", language)).toBe(`${getEffectLabel("will_resurrect", language)} - ${getRoleLabel("v18", language)}`);
    expect(contextActionPresentation(correctionControl(state, "return")!, language).name).toBe(getEffectLabel("will_resurrect", language));
    const queued = state.returnActions[0];
    if (queued.kind !== "angel") throw new Error("Expected an Angel return");
    state.returnActions[0] = { ...queued, completed: true };
    expect(correctionControl(state, "return")?.pending).toBe(false);
    expect(contextActionPresentation(correctionControl(state, "return")!, language).name).not.toBe(getEffectLabel("will_resurrect", language));
  });
});
