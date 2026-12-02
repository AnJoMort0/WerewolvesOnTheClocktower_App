import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyAttack, syncAttackProtection } from "@/lib/attackState";
import { useGMGameState } from "@/hooks/useGMGameState";
import { finishParanoidAction, planParanoidAction } from "@/lib/gameplayActions";

it("keeps a planned resurrection, charge and notification out of the live state until committed", () => {
  const { result } = renderHook(useGMGameState);
  const notice = vi.fn();
  const { setters, planChanges, getState, replaceState, stagePlayers, afterCommit } = result.current;
  const previous = getState();

  const plan = planChanges(() => {
    setters.travellerUses(uses => ({ ...uses, archangel: 1 }));
    setters.playerStatuses(statuses => ({ ...statuses, ghost: "alive" }));
    stagePlayers([{ id: "ghost", is_alive: true }]);
    stagePlayers([{ id: "ghost", character: "v18" }]);
    afterCommit(notice);
    expect(getState().travellerUses.archangel).toBe(1);
  });

  expect(getState()).toBe(previous);
  expect(notice).not.toHaveBeenCalled();
  expect(plan.players).toEqual([{ id: "ghost", is_alive: true, character: "v18" }]);

  act(() => {
    replaceState(plan.state);
    plan.effects.forEach(effect => effect());
  });
  expect(result.current.state.playerStatuses.ghost).toBe("alive");
  expect(result.current.state.travellerUses.archangel).toBe(1);
  expect(notice).toHaveBeenCalledOnce();
});

it("keeps the cycle across day/Tribunal and advances it atomically at next night; revival changes life identity only", () => {
  const { result } = renderHook(useGMGameState);
  const { setters, getState, replaceState } = result.current;
  act(() => {
    setters.roleAssignments({ paranoid: "v10" });
    const state = getState();
    replaceState(finishParanoidAction(state, planParanoidAction(state, {
      actorId: "paranoid", targetId: "target", poisoned: false, randomTargetIds: [],
    })!, []));
  });
  const cycle = getState().gameplay.cycle.id;
  const power = getState().gameplay.powerInstances.paranoid;
  act(() => { setters.gameCyclePhase("day"); setters.dayPhase("tribunal"); });
  expect(getState().gameplay.cycle.id).toBe(cycle);
  act(() => { setters.permanentlyDead(new Set(["paranoid"])); setters.permanentlyDead(new Set()); });
  const revived = getState().gameplay.powerInstances.paranoid;
  expect(revived.acquisitionId).toBe(power.acquisitionId);
  expect(revived.lifeId).not.toBe(power.lifeId);
  expect(getState().gameplay.actions[0].power).toEqual(power);
  expect(getState().paranoidCharges).toBe(1); // Metadata does not implement Phase 3 charge resets.
  act(() => setters.nightNumber(2));
  expect(getState().gameplay.cycle.id).not.toBe(cycle);
  expect(getState().gameplay.actions).toEqual([]);
});

it("freezes settled attack contributions so a legitimate revival cannot reapply an old red X", () => {
  const { result } = renderHook(useGMGameState);
  const { getState, replaceState, setters } = result.current;
  act(() => {
    replaceState(applyAttack(getState(), { attackKind: "manual", source: { kind: "manual", playerId: null,
      powerId: "manual", label: "manual", mechanicalRole: "manual" }, targetId: "victim", selectedTargetId: "victim",
      blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] }).state);
    setters.permanentlyDead(new Set(["victim"]));
    setters.playerStatuses({ victim: "dead" });
    setters.permanentlyDead(new Set());
    setters.playerStatuses({ victim: "alive" });
    replaceState(syncAttackProtection(getState()));
  });
  expect(getState().playerStatuses.victim).toBe("alive");
});
