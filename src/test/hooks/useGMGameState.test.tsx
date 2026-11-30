import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useGMGameState } from "@/hooks/useGMGameState";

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
