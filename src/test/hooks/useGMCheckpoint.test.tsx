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

it("does not autosave a property-order-only recovery change", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  act(() => {
    const { roleAssignments, ...rest } = result.current.getState();
    result.current.replaceState({ roleAssignments, ...rest });
  });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 350)); });
  expect(client.commitGMCheckpoint).not.toHaveBeenCalled();
  expect(result.current.checkpoint.ready.current).toBe(true);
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

it("defers subscription recovery until the initial checkpoint read finishes", async () => {
  let finish!: (value: unknown) => void;
  const checkpoint = encodeGMCheckpoint(createGMGameState());
  client.readGMCheckpoint.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  client.readGMAuthority.mockResolvedValue({ revision: 5, checkpoint });
  const { result } = renderHook(useGame);
  act(() => result.current.checkpoint.observeRevision(5));
  expect(client.readGMAuthority).not.toHaveBeenCalled();
  await act(async () => finish({ revision: 4, checkpoint }));
  await waitFor(() => expect(result.current.checkpoint.currentRevision).toBe(5));
  expect(result.current.checkpoint.ready.current).toBe(true);
});

it("does not hydrate a delayed recovery older than an already observed commit", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  let finish!: (value: unknown) => void;
  client.readGMAuthority.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  act(() => result.current.checkpoint.observeRevision(5));
  act(() => result.current.checkpoint.observeRevision(6));
  await act(async () => finish({ revision: 5, checkpoint: encodeGMCheckpoint({ ...result.current.getState(), paranoidCharges: 1 }) }));
  expect(result.current.state.paranoidCharges).toBe(0);
  expect(result.current.checkpoint.ready.current).toBe(false);
  client.readGMAuthority.mockResolvedValue({ revision: 6, checkpoint: encodeGMCheckpoint({ ...result.current.getState(), paranoidCharges: 2 }) });
  await act(async () => { await result.current.checkpoint.recover(); });
  expect(result.current.state.paranoidCharges).toBe(2);
  expect(result.current.checkpoint.ready.current).toBe(true);
});

it("waits for an in-flight command before recovering a newer remote commit", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  let finish!: (value: unknown) => void;
  client.commitGMCheckpoint.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const checkpoint = encodeGMCheckpoint({ ...result.current.getState(), paranoidCharges: 2 });
  client.readGMAuthority.mockResolvedValue({ revision: 6, checkpoint });
  let command!: Promise<unknown>;
  act(() => { command = result.current.checkpoint.execute(() => result.current.planChanges(() => result.current.setters.paranoidCharges(1))); });
  await waitFor(() => expect(client.commitGMCheckpoint).toHaveBeenCalled());
  act(() => result.current.checkpoint.observeRevision(6));
  expect(client.readGMAuthority).not.toHaveBeenCalled();
  await act(async () => { finish({ kind: "committed", result: { revision: 5 } }); await command; });
  await waitFor(() => expect(result.current.state.paranoidCharges).toBe(2));
  expect(result.current.checkpoint.ready.current).toBe(true);
});

it("finishes an acquired command when closing a native dialog requests wake recovery during preflight", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  let finish!: (value: unknown) => void;
  client.readGMCheckpoint.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  client.commitGMCheckpoint.mockResolvedValue({ kind: "committed", result: { revision: 5 } });
  client.readGMAuthority.mockImplementation(async () => ({ revision: 5,
    checkpoint: encodeGMCheckpoint(result.current.getState()) }));
  const effect = vi.fn();
  let command!: Promise<unknown>;
  act(() => { command = result.current.checkpoint.execute(() => result.current.planChanges(() => {
    result.current.setters.paranoidCharges(1);
    result.current.afterCommit(effect);
  }), {}, "reroll"); });
  act(() => window.dispatchEvent(new Event("focus")));
  expect(client.readGMAuthority).not.toHaveBeenCalled();
  await act(async () => { finish({ revision: 4 }); await command; });
  await waitFor(() => expect(result.current.checkpoint.ready.current).toBe(true));
  expect(client.commitGMCheckpoint).toHaveBeenCalledOnce();
  expect(client.commitGMCheckpoint.mock.calls[0][1].expectedRevision).toBe(4);
  expect(effect).toHaveBeenCalledOnce();
  expect(result.current.state.paranoidCharges).toBe(1);
  // A different intent must not be stranded behind a never-sent retained draft.
  client.readGMCheckpoint.mockResolvedValue({ revision: 5 });
  client.commitGMCheckpoint.mockResolvedValue({ kind: "committed", result: { revision: 6 } });
  await act(async () => { expect(await result.current.checkpoint.execute(() => result.current.planChanges(() => {
    result.current.setters.paranoidCharges(2);
  }), {}, "change-role")).not.toBeNull(); });
  expect(result.current.state.paranoidCharges).toBe(2);
});

it("still rejects a competing remote commit when wake recovery arrives during preflight", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  let finish!: (value: unknown) => void;
  client.readGMCheckpoint.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const remote = { ...result.current.getState(), paranoidCharges: 2 };
  client.readGMAuthority.mockResolvedValue({ revision: 5, checkpoint: encodeGMCheckpoint(remote) });
  const plan = vi.fn();
  let command!: Promise<unknown>;
  act(() => { command = result.current.checkpoint.execute(plan, {}, "reroll"); });
  act(() => window.dispatchEvent(new Event("focus")));
  await act(async () => { finish({ revision: 5 }); await command; });
  await waitFor(() => expect(result.current.checkpoint.ready.current).toBe(true));
  expect(plan).not.toHaveBeenCalled();
  expect(client.commitGMCheckpoint).not.toHaveBeenCalled();
  expect(result.current.state.paranoidCharges).toBe(2);
});

it("retries a wake requested while an offline recovery read is still in flight", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  let fail!: (reason: unknown) => void;
  client.readGMAuthority.mockReturnValueOnce(new Promise((_resolve, reject) => { fail = reject; }))
    .mockResolvedValueOnce({ revision: 4, checkpoint: encodeGMCheckpoint(result.current.getState()) });
  act(() => { void result.current.checkpoint.recover(); });
  act(() => { window.dispatchEvent(new Event("online")); });
  await act(async () => { fail(new Error("offline")); });
  await waitFor(() => expect(result.current.checkpoint.ready.current).toBe(true));
  expect(result.current.checkpoint.problem).toBeNull();
  expect(client.readGMAuthority).toHaveBeenCalledTimes(2);
});

it("finishes recovery requested behind an ordinary autosave even when that save satisfies the revision", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  let finish!: (value: unknown) => void;
  client.commitGMCheckpoint.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  act(() => result.current.setters.paranoidCharges(1));
  await waitFor(() => expect(client.commitGMCheckpoint).toHaveBeenCalled());
  client.readGMAuthority.mockResolvedValue({ revision: 5, checkpoint: encodeGMCheckpoint(result.current.getState()) });
  act(() => result.current.checkpoint.observeRevision(5));
  expect(client.readGMAuthority).not.toHaveBeenCalled();
  await act(async () => finish({ kind: "committed", result: { revision: 5 } }));
  await waitFor(() => expect(result.current.checkpoint.busy).toBe(false));
  expect(client.readGMAuthority).toHaveBeenCalledOnce();
  expect(result.current.checkpoint.ready.current).toBe(true);
});

it("discards a rejected plan when a timer conflict leaves the checkpoint revision unchanged", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  client.commitGMCheckpoint.mockResolvedValue({ kind: "stale" });
  client.readGMAuthority.mockResolvedValue({ revision: 4, checkpoint: encodeGMCheckpoint(result.current.getState()) });
  const effect = vi.fn();
  await act(async () => { await result.current.checkpoint.execute(() => result.current.planChanges(() => {
    result.current.setters.paranoidCharges(1); result.current.afterCommit(effect);
  }), {}, "timer-conflict"); });
  expect(result.current.state.paranoidCharges).toBe(0);
  expect(result.current.checkpoint.ready.current).toBe(true);
  expect(effect).not.toHaveBeenCalled();
  client.commitGMCheckpoint.mockResolvedValue({ kind: "committed", result: { revision: 5 } });
  await act(async () => { await result.current.checkpoint.execute(() => result.current.planChanges(() => result.current.setters.paranoidCharges(2)), {}, "new-intent"); });
  expect(result.current.state.paranoidCharges).toBe(2);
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

it("discards an invalid checkpoint intent and permits a different valid command after same-revision recovery", async () => {
  const { result } = renderHook(useGame);
  await waitFor(() => expect(result.current.checkpoint.loaded).toBe(true));
  const before = encodeGMCheckpoint(result.current.getState());
  const authorityVersion = result.current.checkpoint.authorityVersion;
  client.commitGMCheckpoint.mockResolvedValueOnce({ kind: "rejected" });
  client.readGMAuthority.mockResolvedValue({ revision: 4, checkpoint: before });
  const notice = vi.fn();
  await act(async () => { expect(await result.current.checkpoint.execute(() => result.current.planChanges(() => {
    result.current.setters.paranoidCharges(1); result.current.afterCommit(notice);
  }), {}, "invalid-authorization")).toBeNull(); });
  await waitFor(() => expect(result.current.checkpoint.ready.current).toBe(true));
  expect(result.current.checkpoint.authorityVersion).toBeGreaterThan(authorityVersion);
  expect(result.current.state.paranoidCharges).toBe(0);
  expect(notice).not.toHaveBeenCalled();
  client.commitGMCheckpoint.mockResolvedValueOnce({ kind: "committed", result: { revision: 5 } });
  await act(async () => { expect(await result.current.checkpoint.execute(() => result.current.planChanges(() => {
    result.current.setters.paranoidCharges(2);
  }), {}, "ordinary-mutation")).not.toBeNull(); });
  expect(result.current.state.paranoidCharges).toBe(2);
});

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
