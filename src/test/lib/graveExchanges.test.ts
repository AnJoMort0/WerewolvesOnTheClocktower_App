import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { applyAttack, revertAttackEvent } from "@/lib/attackState";
import { finalizeDeaths, reconcileDeaths, returnFromDeath, settleGraveExchanges, sealDeathCommand } from "@/lib/deathLifecycle";
import { applySourceEffect, effectSource, reconcileSourceEffects, revertSourceEffect } from "@/lib/sourceEffects";
import { EMPTY_ACTOR_POWER_STATE } from "@/lib/actor";
import { createDogWolfState } from "@/lib/dogWolf";

function game() {
  const state = createGMGameState();
  state.roleAssignments = { robber: "a05", mime: "a03", dog: "a02", actor: "a04", collector: "t05", target: "v02", other: "v03" };
  state.mimeCopiedRole = state.mimeMechanicalRole = "a05"; state.actorCopiedRole = "a05";
  state.dogWolfStates.dog = createDogWolfState("robber");
  state.collectorCopies.collector = { id: "copy", role: "a05", playerId: "robber", expiresAfterNight: 2, powerState: { ...EMPTY_ACTOR_POWER_STATE } };
  return state;
}
function kill(state: ReturnType<typeof game>, id = "target") {
  return applyAttack(state, { attackKind: "manual", source: { kind: "manual", playerId: null, powerId: "manual", mechanicalRole: "manual", label: "manual" },
    targetId: id, selectedTargetId: id, blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] });
}
function select(state: ReturnType<typeof game>, id: string, target = "target") {
  return applySourceEffect(state, { source: effectSource(state, id, "a05"), targetId: target,
    effect: id === "mime" ? "dug_up_mime" : id === "dog" ? "dug_up_dog" : "dug_up" });
}

describe("ordered actual Grave Robber exchanges", () => {
  it("settles a Robber's valid red-X action even when that Robber also dies at dawn", () => {
    let state = select(kill(kill(game(), "robber").state).state, "robber");
    state = settleGraveExchanges(finalizeDeaths(state, ["robber", "target"]), ["robber", "target"]);
    expect(state.roleAssignments).toMatchObject({ robber: "v02", target: "a05" });
    expect(state.permanentlyDead.has("robber")).toBe(true);
  });
  it("corrects the first claim and replays the remaining exchange without undoing an independent attack", () => {
    let state = select(select(kill(game()).state, "mime"), "robber");
    const mimeSelection = state.sourceEffects.applications.find(a => a.source.playerId === "mime")!.id;
    state = settleGraveExchanges(finalizeDeaths(state, ["target"]), ["target"]);
    state = kill(state, "other").state;
    state = reconcileSourceEffects(revertSourceEffect(state, mimeSelection));
    expect(state.roleAssignments).toMatchObject({ mime: "a03", robber: "v02", target: "a05" });
    expect(state.playerStatuses.other).toBe("dead-this-night");
    expect(decodeGMCheckpoint(encodeGMCheckpoint(state))).not.toBeNull();
  });
  it("resolves Mime first and then exchanges the victim's current role", () => {
    let state = select(select(kill(game()).state, "robber"), "mime");
    state = settleGraveExchanges(finalizeDeaths(state, ["target"]), ["target"]);
    expect(state.roleAssignments).toMatchObject({ mime: "v02", target: "a05", robber: "a03" });
    expect(Object.values(state.roleAssignments).filter(r => r === "v02")).toHaveLength(1);
    expect(returnFromDeath(state, "target").roleAssignments.target).toBe("a05");
    expect(settleGraveExchanges(state, ["target"]).roleAssignments).toEqual(state.roleAssignments);
    expect(decodeGMCheckpoint(encodeGMCheckpoint(state))).not.toBeNull();
  });

  it("follows the supplied displayed order across independent victims", () => {
    let state = kill(kill(game()).state, "other").state;
    state = select(select(state, "robber"), "mime", "other");
    state = settleGraveExchanges(finalizeDeaths(state, ["target", "other"]), ["target", "other"], ["mime", "robber"]);
    expect(state.roleAssignments).toMatchObject({ robber: "v02", target: "a05", mime: "v03", other: "a03" });
  });

  it.each(["actor", "collector", "dog"] as const)("awards %s's exchange to that source, never the dead original", id => {
    let state = finalizeDeaths(kill(game(), "robber").state, ["robber"]);
    if (id === "dog") state.dogWolfStates.dog.independentRole = "a05";
    state = select(kill(state).state, id);
    state = settleGraveExchanges(finalizeDeaths(state, ["target"]), ["target"]);
    expect(state.roleAssignments[id]).toBe("v02"); expect(state.roleAssignments.robber).toBe("a05");
    expect(state.roleAssignments.target).toBe(id === "actor" ? "a04" : id === "collector" ? "t05" : "a02");
    expect(state.collectorCopies[id]).toBeUndefined();
  });

  it("withdraws the full ordered exchange chain if its victim death was erroneous", () => {
    const hit = kill(game());
    const selected = select(select(hit.state, "robber"), "mime");
    let state = sealDeathCommand(selected, settleGraveExchanges(finalizeDeaths(selected, ["target"]), ["target"]), () => null);
    state = reconcileDeaths(revertAttackEvent(state, hit.attack.id));
    expect(state.roleAssignments).toEqual(selected.roleAssignments);
    expect(state.permanentlyDead.has("target")).toBe(false); expect(state.gameLogEvents).toEqual([]);
    expect(decodeGMCheckpoint(encodeGMCheckpoint(state))).not.toBeNull();
  });
});
