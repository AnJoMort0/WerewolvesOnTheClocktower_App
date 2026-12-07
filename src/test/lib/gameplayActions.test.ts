import { expect, it, vi } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { finishParanoidAction, isGameplayState, planParanoidAction, startGameplayCycle } from "@/lib/gameplayActions";
import type { GameLogEvent } from "@/lib/gameLog";

function game() {
  const state = createGMGameState();
  state.roleAssignments = { paranoid: "v10", target: "l01", other: "l01" };
  return state;
}
const input = { actorId: "paranoid", targetId: "target", poisoned: false, randomTargetIds: [] };

it("recovers the same source, resolved poisoned choice, spent use and linked result/log identity", () => {
  const state = game();
  const random = vi.fn(() => 0.9);
  const action = planParanoidAction(state, { ...input, poisoned: true, randomTargetIds: ["other", "third"], requestId: "request" }, random)!;
  const log: GameLogEvent = { id: "log", actionId: action.id, action: "kill", createdAt: 1, phase: "day", phaseNumber: 1 };
  const committed = finishParanoidAction(state, action, [log]);
  const restored = decodeGMCheckpoint(JSON.parse(JSON.stringify(encodeGMCheckpoint(committed))))!;
  expect(restored.gameplay.actions[0]).toEqual({ ...action, logIds: ["log"] });
  expect(restored.gameplay.actions[0].resolvedTargetIds).toEqual(["third"]);
  expect(restored.gameplay.powerInstances.paranoid).toEqual(action.power);
  expect(restored.paranoidCharges).toBe(1);
  expect(random).toHaveBeenCalledOnce();
  expect(planParanoidAction(restored, { ...input, requestId: "request" })).toBeNull();
  expect(finishParanoidAction(restored, action, [log])).toBe(restored);
});

it("distinguishes two valid attempts from one source, including a prevented attempt that spends a charge", () => {
  const state = game();
  const first = planParanoidAction(state, input)!;
  first.result.outcome = "prevented";
  const after = finishParanoidAction(state, first, []);
  const second = planParanoidAction(after, input)!;
  second.result.outcome = "successful";
  expect(second.id).not.toBe(first.id);
  expect(second.result.id).not.toBe(first.result.id);
  expect(second.order).toBe(2);
  expect(second.power).toEqual(first.power);
  const spent = finishParanoidAction(after, second, []);
  expect(spent.paranoidCharges).toBe(2);
  expect(planParanoidAction(spent, input)).toBeNull();
  expect(isGameplayState(spent.gameplay, 1)).toBe(true);
});

it("does not spend a use when poisoned redirection has no legal alternative", () => {
  const state = game();
  expect(planParanoidAction(state, { ...input, poisoned: true, randomTargetIds: ["paranoid", "target"] })).toBeNull();
  expect(state.paranoidCharges).toBe(0);
  expect(state.gameplay.actions).toEqual([]);
});

it("does not move copy charges into the original store", () => {
  const state = game();
  state.roleAssignments.paranoid = "a04";
  expect(() => planParanoidAction(state, input)).toThrow("original Paranoid");
});

it("keeps mechanical receipts independently of log truncation and retires them only at the next night", () => {
  let state = game();
  const action = planParanoidAction(state, input)!;
  const log: GameLogEvent = { id: "first-log", action: "kill", actionId: action.id, createdAt: 1, phase: "day", phaseNumber: 1 };
  state = finishParanoidAction(state, action, [log, ...Array.from({ length: 500 }, (_, i) => ({ ...log, id: `log-${i}` }))]);
  expect(state.gameLogEvents).toHaveLength(500);
  expect(state.gameplay.actions[0].logIds).toContain("first-log");
  expect(startGameplayCycle(state.gameplay, 1)).toBe(state.gameplay);
  const next = startGameplayCycle(state.gameplay, 2);
  expect(next.cycle.id).not.toBe(state.gameplay.cycle.id);
  expect(next.actions).toEqual([]);
  expect(next.powerInstances).toEqual(state.gameplay.powerInstances);
  expect(next.nextOrder).toBe(1);
});

it("rejects malformed, duplicate and cross-cycle identities rather than repairing a saved game", () => {
  const state = game();
  const action = planParanoidAction(state, input)!;
  const saved = finishParanoidAction(state, action, []).gameplay;
  const invalid = [
    { ...saved, cycle: { ...saved.cycle, nightNumber: 2 } },
    { ...saved, actions: [{ ...action, power: { ...action.power, lifeId: null } }] },
    { ...saved, actions: [action, action] },
    { ...saved, actions: [{ ...action, order: 2 }] },
    { ...saved, actions: [{ ...action, randomChoices: ["unresolved"] }] },
    { ...saved, actions: [{ ...action, dependencyIds: ["future-action"] }] },
    { ...saved, actions: [{ ...action, use: { ...action.use, after: 2 } }] },
  ];
  for (const value of invalid) expect(isGameplayState(value, 1)).toBe(false);
});
