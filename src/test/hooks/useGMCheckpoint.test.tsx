import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useGMCheckpoint } from "@/hooks/useGMCheckpoint";
import { useGMGameState } from "@/hooks/useGMGameState";
import { createGMGameState, encodeGMCheckpoint } from "@/lib/gmGameState";
import { finishParanoidAction, planParanoidAction } from "@/lib/gameplayActions";
import type { CheckpointCommand } from "@/lib/gmCheckpointClient";

const client = vi.hoisted(() => ({ readGMCheckpoint: vi.fn(), readGMAuthority: vi.fn(), commitGMCheckpoint: vi.fn() }));
vi.mock("@/lib/gmCheckpointClient", () => client);
const publish = vi.fn();
const project = (_state: unknown, changes: { players?: CheckpointCommand["players"] }) => changes.players ?? [];
beforeEach(() => {
  vi.clearAllMocks();
  const state = createGMGameState();
  state.roleAssignments.paranoid = "v10";
  client.readGMCheckpoint.mockResolvedValue({ revision: 4, checkpoint: encodeGMCheckpoint(state) });
  client.readGMAuthority.mockRejectedValue(new Error("Unavailable recovery"));
});

it("hydrates a private remote commit before accepting another command", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  const newer = { ...result.current.getState(), paranoidCharges: 1 };
  let finish!: (value: unknown) => void;
  client.readGMAuthority.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  act(() => result.current.checkpoint.observeRevision(5));
  const plan = vi.fn();
  await act(async () => { expect(await result.current.checkpoint.execute(plan)).toBeNull(); });
  expect(plan).not.toHaveBeenCalled();
  expect(result.current.checkpoint.ready.current).toBe(false);
  await act(async () => finish({ revision: 5, commandId: "remote", checkpoint: encodeGMCheckpoint(newer) }));
  expect(result.current.state.paranoidCharges).toBe(1);
  expect(result.current.checkpoint.ready.current).toBe(true);
  expect(client.commitGMCheckpoint).not.toHaveBeenCalled();
});

it("rejects a stale command at preflight and loads the newest checkpoint without planning it", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  const checkpoint = encodeGMCheckpoint({ ...result.current.getState(), paranoidCharges: 1 });
  client.readGMCheckpoint.mockResolvedValue({ revision: 5, checkpoint });
  client.readGMAuthority.mockResolvedValue({ revision: 5, commandId: "other", checkpoint });
  const plan = vi.fn();
  await act(async () => { expect(await result.current.checkpoint.execute(plan)).toBeNull(); });
  expect(plan).not.toHaveBeenCalled();
  expect(client.commitGMCheckpoint).not.toHaveBeenCalled();
  expect(result.current.state.paranoidCharges).toBe(1);
  expect(result.current.checkpoint.ready.current).toBe(true);
});

it("recovers a rejected racing command without applying its effects or retaining its old plan", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  const checkpoint = encodeGMCheckpoint({ ...result.current.getState(), paranoidCharges: 2 });
  client.commitGMCheckpoint.mockResolvedValue({ kind: "stale" });
  client.readGMAuthority.mockResolvedValue({ revision: 5, commandId: "winner", checkpoint });
  const effect = vi.fn();
  await act(async () => { await result.current.checkpoint.execute(() => result.current.planChanges(() => {
    result.current.setters.paranoidCharges(1); result.current.afterCommit(effect);
  }), {}, "loser"); });
  expect(result.current.state.paranoidCharges).toBe(2);
  expect(result.current.checkpoint.problem).toBeNull();
  expect(result.current.checkpoint.ready.current).toBe(true);
  expect(effect).not.toHaveBeenCalled();
});

it("retries an uncertain write with its identical resolved command and applies its effects once", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  const before = encodeGMCheckpoint(result.current.getState());
  let accepted: CheckpointCommand | null = null;
  client.commitGMCheckpoint.mockResolvedValueOnce({ kind: "uncertain" }).mockImplementationOnce(async (_room, command) => {
    accepted = command;
    return { kind: "committed", result: { revision: 5 } };
  });
  client.readGMAuthority.mockImplementation(async () => accepted
    ? { revision: 5, commandId: accepted.id, checkpoint: accepted.checkpoint }
    : { revision: 4, checkpoint: before });
  const effect = vi.fn();
  await act(async () => { await result.current.checkpoint.execute(() => result.current.planChanges(() => {
    result.current.setters.paranoidCharges(1); result.current.afterCommit(effect);
  }), {}, "uncertain"); });
  await waitFor(() => expect(result.current.checkpoint.ready.current).toBe(true));
  expect(client.commitGMCheckpoint.mock.calls[1][1]).toBe(client.commitGMCheckpoint.mock.calls[0][1]);
  expect(result.current.state.paranoidCharges).toBe(1);
  expect(effect).toHaveBeenCalledOnce();
});

function useGame() {
  const game = useGMGameState();
  const checkpoint = useGMCheckpoint("room", "playing", game.state, game.getState, game.replaceState, project, publish);
  return { ...game, checkpoint };
}

it("retains a confirmed failed intent and retries its identical plan/command before publishing anything", async () => {
  client.commitGMCheckpoint.mockResolvedValueOnce({ kind: "failed" }).mockResolvedValueOnce({ kind: "committed", result: { revision: 5 } });
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  const notice = vi.fn();
  const plan = vi.fn(() => result.current.planChanges(() => {
    const state = result.current.getState();
    const action = planParanoidAction(state, { actorId: "paranoid", targetId: "target", poisoned: true, randomTargetIds: ["random-a", "random-b"] })!;
    result.current.replaceState(finishParanoidAction(state, action, []));
    result.current.afterCommit(notice);
  }));
  await act(async () => { expect(await result.current.checkpoint.execute(plan, {}, "intent")).toBeNull(); });
  expect(result.current.state.paranoidCharges).toBe(0);
  expect(notice).not.toHaveBeenCalled();
  expect(publish).not.toHaveBeenCalled();
  const otherPlan = vi.fn();
  await act(async () => { expect(await result.current.checkpoint.execute(otherPlan, {}, "other-intent")).toBeNull(); });
  expect(otherPlan).not.toHaveBeenCalled();
  await act(async () => { await result.current.checkpoint.execute(plan, {}, "intent"); });
  expect(plan).toHaveBeenCalledOnce();
  expect(client.commitGMCheckpoint.mock.calls[1][1]).toBe(client.commitGMCheckpoint.mock.calls[0][1]);
  expect(result.current.state.paranoidCharges).toBe(1);
  expect(result.current.state.gameplay.actions).toHaveLength(1);
  expect(notice).toHaveBeenCalledOnce();
  expect(publish).toHaveBeenCalledOnce();
});

it.each(["stale", "uncertain"])("blocks a %s writer with the usable prior state intact", async kind => {
  client.commitGMCheckpoint.mockResolvedValue({ kind });
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  const previous = result.current.getState();
  const plan = () => result.current.planChanges(() => result.current.setters.paranoidCharges(1));
  await act(async () => { expect(await result.current.checkpoint.execute(plan, {}, "intent")).toBeNull(); });
  expect(result.current.getState()).toBe(previous);
  expect(result.current.checkpoint.problem).toBe(kind === "stale" ? "stale" : "connection");
  await act(async () => { expect(await result.current.checkpoint.execute(plan, {}, "intent")).toBeNull(); });
  expect(client.commitGMCheckpoint).toHaveBeenCalledOnce();
});

it("does not overwrite a local edit made while an earlier intent is awaiting retry", async () => {
  client.commitGMCheckpoint.mockResolvedValue({ kind: "failed" });
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  const plan = () => result.current.planChanges(() => result.current.setters.paranoidCharges(1));
  await act(async () => { await result.current.checkpoint.execute(plan, {}, "intent"); });
  act(() => result.current.setters.paranoidCharges(2));
  await act(async () => { expect(await result.current.checkpoint.execute(plan, {}, "intent")).toBeNull(); });
  expect(result.current.state.paranoidCharges).toBe(2);
  expect(result.current.checkpoint.problem).toBe("stale");
  expect(client.commitGMCheckpoint).toHaveBeenCalledOnce();
});
