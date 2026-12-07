import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { applyAttack, paranoidVictimIds, revertAttackEvent } from "@/lib/attackState";
import { finalizeDeaths, identifyDeaths, reconcileDeaths, resolveKnightTriggers, resolveTetanus, returnFromDeath } from "@/lib/deathLifecycle";
import { pendingAngelTargetIds, queueAngelReturn, reconcileReturnActions, resolveAngelReturns, revertReturnAction } from "@/lib/returnActions";
import { createDogWolfState } from "@/lib/dogWolf";
import { contextualIntents } from "@/lib/contextualActions";
import { powerRoles } from "@/lib/powerUsage";

const game = () => { const s = createGMGameState(); s.roleAssignments = { actor: "a04", idol: "v10", knight: "v07", wolf: "e01", angel: "v18", dog: "a02", other: "v02" } as const; return s; };
const hit = (s: ReturnType<typeof game>, targetId: string) => applyAttack(s, { attackKind: "individual", source: { kind: "player", playerId: "idol", powerId: "idol:v10", mechanicalRole: "v10", label: "v10" }, targetId, selectedTargetId: targetId, blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] });
const recover = (s: ReturnType<typeof game>) => { const result = decodeGMCheckpoint(encodeGMCheckpoint(s)); expect(result).not.toBeNull(); return result!; };

describe("Death and phase boundaries", () => {
  it("acquires Actor and Dog-Actor powers at permanent death, once, with recoverable correction", () => {
    const initial = game(); initial.playerEffects.idol = new Set(["idol"]);
    initial.dogWolfStates.dog = { ...createDogWolfState(), actorModeActive: true, actorIdolPlayerId: "idol" };
    const attack = hit(initial, "idol");
    expect(identifyDeaths(attack.state).actorCopiedRole).toBeNull();
    let s = recover(finalizeDeaths(attack.state, ["idol"]));
    expect(s.actorCopiedRole).toBe("v10"); expect(s.actorPowerState.paranoidCharges).toBe(0);
    expect(s.dogWolfStates.dog.independentRole).toBe("v10");
    const allocation = s.powerAllocationIds.actor;
    expect(allocation).toBeTruthy(); expect(finalizeDeaths(s, ["idol"]).powerAllocationIds.actor).toBe(allocation);
    s = reconcileDeaths(revertAttackEvent(s, attack.attack.id));
    expect(s.actorCopiedRole).toBeNull(); expect(s.dogWolfStates.dog.independentRole).toBeNull();
  });

  it.each(["night", "day", "tribunal"] as const)("schedules Knight from %s at the correct Tribunal and preserves legitimate return", phase => {
    let s = game(); s.gameCyclePhase = phase === "night" ? "night" : "day"; s.dayPhase = phase === "tribunal" ? "tribunal" : "day";
    const attack = hit(s, "knight"); s = finalizeDeaths(attack.state, ["knight"]);
    s = resolveKnightTriggers(s, [{ id: "knight", seat: 0, werewolf: false, poisoned: false }, { id: "wolf", seat: 1, werewolf: true, poisoned: false }], () => ({ kind: "player", playerId: "knight", mechanicalRole: "v07", powerId: "knight:v07", label: "v07" }));
    expect(s.gameplay.deaths.tetanus[0].dueNightNumber).toBe(phase === "tribunal" ? 2 : 1);
    s = returnFromDeath(recover(s), "knight");
    s = resolveTetanus(s);
    expect(s.playerStatuses.wolf).toBe(phase === "tribunal" ? undefined : "dead-this-night");
    if (phase !== "tribunal") {
      s = finalizeDeaths(s, ["wolf"]); expect(s.permanentlyDead.has("wolf")).toBe(true);
      s = reconcileDeaths(revertAttackEvent(s, attack.attack.id)); expect(s.permanentlyDead.has("wolf")).toBe(false);
    }
  });

  it("retains all Paranoid announcements after finalization and removes only a corrected cause", () => {
    let s = game(); const a = hit(s, "other"), b = hit(a.state, "wolf");
    s = finalizeDeaths(b.state, ["other", "wolf"]);
    expect(paranoidVictimIds(s)).toEqual(["other", "wolf"]);
    s = reconcileDeaths(revertAttackEvent(s, b.attack.id)); expect(paranoidVictimIds(s)).toEqual(["other"]);
  });

  it("projects queued Angel targets through refresh, correction and next-night settlement", () => {
    let s = game(); s.gameCyclePhase = "day";
    const death = hit(s, "other"); s = finalizeDeaths(death.state, ["other"]);
    s = recover(queueAngelReturn(s, { actorId: "angel", targetId: "other", selectedTargetId: "other" }));
    expect(pendingAngelTargetIds(s)).toEqual(["other"]); expect(s.permanentlyDead.has("other")).toBe(true);
    const corrected = revertReturnAction(s, s.returnActions[0].id);
    expect(pendingAngelTargetIds(corrected)).toEqual([]); expect(corrected.angelCharges).toBe(0);
    expect(pendingAngelTargetIds(reconcileReturnActions(reconcileDeaths(revertAttackEvent(s, death.attack.id))))).toEqual([]);
    const returned = resolveAngelReturns(s, 2); expect(pendingAngelTargetIds(returned)).toEqual([]);
    expect(returned.permanentlyDead.has("other")).toBe(false);
    expect(resolveAngelReturns(returned, 2).powerAllocationIds.other).toBe(returned.powerAllocationIds.other);
  });

  it("does not let a stale Angel queue hide contextual resurrection for a later death", () => {
    let s = game(); s.gameCyclePhase = "day";
    s = finalizeDeaths(hit(s, "other").state, ["other"]);
    s = queueAngelReturn(s, { actorId: "angel", targetId: "other", selectedTargetId: "other" });
    s = returnFromDeath(s, "other"); s = finalizeDeaths(hit(s, "other").state, ["other"]);
    expect(pendingAngelTargetIds(s)).toEqual([]);
    const world = { packBlocked: false, players: Object.entries(powerRoles(s)).map(([id, role], seat_position) => ({ id, name: id, seat_position, abilityRole: role, displayRole: s.roleAssignments[id], dead: s.permanentlyDead.has(id), canWake: !s.permanentlyDead.has(id), powerless: false, redX: false, werewolfTurned: false, evil: false, mime: false })) };
    expect(contextualIntents(s, world, "other").some(a => a.role === "v18")).toBe(true);
    s = queueAngelReturn(s, { actorId: "angel", targetId: "other", selectedTargetId: "other" });
    expect(pendingAngelTargetIds(recover(s))).toEqual(["other"]); expect(s.angelCharges).toBe(2);
  });
});
