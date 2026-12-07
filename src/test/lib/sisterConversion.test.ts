import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { convertPoisonedSisters } from "@/lib/sisterConversion";
import { applySourceEffect, effectSource, endSourceEffect, reconcileSourceEffects, revertSourceEffect } from "@/lib/sourceEffects";
import { applyAttack, revertAttackEvent } from "@/lib/attackState";
import { finalizeDeaths, inheritActorAfterDeath, reconcileDeaths, returnFromDeath, sealDeathCommand } from "@/lib/deathLifecycle";
import { EMPTY_ACTOR_POWER_STATE } from "@/lib/actor";
import { createDogWolfState } from "@/lib/dogWolf";
import { powerRoles } from "@/lib/powerUsage";
import type { RoleId } from "@/lib/roles";
import { resolveObjectives } from "@/lib/objectives";

function game(role: RoleId) {
  let state = createGMGameState();
  state.roleAssignments = { source: role, sister: "l03", witch: "e02", other: "l01" };
  state.playerEffects.source = new Set(["evil_being"]);
  if (role === "a02") {
    state.dogWolfStates.source = createDogWolfState("sister");
    state.playerEffects.sister = new Set(["evil_being"]);
  }
  if (role === "a03") state.mimeCopiedRole = state.mimeMechanicalRole = "l03";
  if (role === "a04") state.actorCopiedRole = "l03";
  if (role === "t05") state.collectorCopies.source = { id: "copy", playerId: "sister", role: "l03", expiresAfterNight: 2, powerState: { ...EMPTY_ACTOR_POWER_STATE } };
  state = applySourceEffect(state, { source: effectSource(state, "witch", "e02"), targetId: "source", effect: "poison" });
  return state;
}

describe("permanent poisoned Sister character changes", () => {
  it("converts an Evil Lover's Sister power without replacing the couple objective", () => {
    const state = game("l03"); state.playerEffects.source.add("lover"); state.playerEffects.other = new Set(["lover"]);
    const converted = convertPoisonedSisters(state);
    expect(converted.roleAssignments.source).toBe("e01");
    expect(resolveObjectives(converted).source.ref.kind).toBe("lovers");
  });
  it.each(["l03", "a02", "a03", "a04", "t05"] as const)("replaces %s with an actual Werewolf and survives expiry/recovery", role => {
    const before = game(role);
    let state = convertPoisonedSisters(before);
    expect(state.roleAssignments.source).toBe("e01");
    expect(powerRoles(state).source).toBe("e01");
    expect(state.collectorCopies.source).toBeUndefined(); expect(state.dogWolfStates.source).toBeUndefined();
    if (role === "a03") expect(state.mimeMechanicalRole).toBeNull();
    if (role === "a04") expect(state.actorCopiedRole).toBeNull();
    state = endSourceEffect(state, before.sourceEffects.applications[0].id);
    state = reconcileSourceEffects(state);
    expect(powerRoles(state).source).toBe("e01");
    const recovered = decodeGMCheckpoint(encodeGMCheckpoint(state));
    expect(recovered?.roleAssignments.source).toBe("e01");
    expect(convertPoisonedSisters(state)).toBe(state);
  });

  it("uses an Evil Collector's actual alignment without needing an Evil effect toggle", () => {
    const state = game("t05"); state.playerEffects.source = new Set();
    expect(convertPoisonedSisters(state, [{ id: "source", traveller_alignment: "evil" }]).roleAssignments.source).toBe("e01");
    expect(convertPoisonedSisters(state, [{ id: "source", traveller_alignment: "villager" }])).toBe(state);
  });

  it("does not convert a healthy, village-aligned or permanently dead Sister", () => {
    const state = game("l03");
    expect(convertPoisonedSisters(endSourceEffect(state, state.sourceEffects.applications[0].id)).roleAssignments.source).toBe("l03");
    state.playerEffects.source = new Set(); expect(convertPoisonedSisters(state)).toBe(state);
    state.playerEffects.source = new Set(["evil_being"]); state.permanentlyDead.add("source");
    expect(convertPoisonedSisters(state)).toBe(state);
  });

  it("corrects its poison cause and own log while retaining an unrelated choice", () => {
    const before = game("t05");
    let state = sealDeathCommand(before, convertPoisonedSisters(before), () => null);
    expect(state.gameLogEvents.some(e => e.action === "role_change")).toBe(true);
    state.playerEffects.other = new Set(["lover"]);
    state = reconcileSourceEffects(revertSourceEffect(state, before.sourceEffects.applications[0].id));
    expect(state.roleAssignments.source).toBe("t05"); expect(state.collectorCopies.source?.role).toBe("l03");
    expect(state.playerEffects.other.has("lover")).toBe(true); expect(state.gameLogEvents).toEqual([]);
    expect(decodeGMCheckpoint(encodeGMCheckpoint(state))).not.toBeNull();
  });

  it("retains conversion when the idol legitimately returns, but withdraws an erroneous acquisition", () => {
    let state = createGMGameState(); state.roleAssignments = { source: "a04", sister: "l03", witch: "e02" };
    const hit = applyAttack(state, { attackKind: "manual", source: { kind: "manual", playerId: null, powerId: "manual", mechanicalRole: "manual", label: "manual" },
      targetId: "sister", selectedTargetId: "sister", blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] });
    state = inheritActorAfterDeath(finalizeDeaths(hit.state, ["sister"]), "source", "sister", state.roleAssignments);
    state.playerEffects.source = new Set(["evil_being"]);
    state = applySourceEffect(state, { source: effectSource(state, "witch", "e02"), targetId: "source", effect: "poison" });
    state = convertPoisonedSisters(state);
    expect(returnFromDeath(state, "sister").roleAssignments.source).toBe("e01");
    const corrected = reconcileDeaths(revertAttackEvent(state, hit.attack.id));
    expect(corrected.roleAssignments.source).toBe("a04"); expect(corrected.actorCopiedRole).toBeNull();
  });

  it("rejects malformed saved conversion receipts", () => {
    const wire = encodeGMCheckpoint(convertPoisonedSisters(game("a03")));
    expect(decodeGMCheckpoint(wire)).not.toBeNull();
    expect(decodeGMCheckpoint({ ...wire as object, state: { ...createGMGameState(), sourceEffects: { applications: [], transfers: [], hostBloodiedPlayerIds: [], conversions: [{}] } } })).toBeNull();
  });
});
