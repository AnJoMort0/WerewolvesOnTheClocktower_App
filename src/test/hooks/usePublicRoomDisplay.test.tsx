import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePublicRoomDisplay } from "@/hooks/usePublicRoomDisplay";

const backend = vi.hoisted(() => ({
  lifecycle: { status: "ready", room: {} as Record<string, unknown>, language: "en", retry: vi.fn() },
  roster: vi.fn(), projection: vi.fn(), selects: [] as string[],
  update: null as null | ((payload: { eventType: string; new: Record<string, unknown> }) => void),
}));
vi.mock("@/hooks/useRoomDisplayLifecycle", () => ({ useRoomDisplayLifecycle: () => backend.lifecycle }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: (table: string) => {
    const query = { select: (columns: string) => { backend.selects.push(columns); return query; }, eq: () => query,
      order: backend.roster, maybeSingle: backend.projection };
    expect(["players", "gm_checkpoints"]).toContain(table);
    return query;
  },
  channel: () => { const channel = { on: (_type: string, _filter: unknown, update: typeof backend.update) => { backend.update = update; return channel; }, subscribe: () => channel }; return channel; },
  removeChannel: vi.fn(),
} }));
beforeEach(() => {
  vi.clearAllMocks(); backend.selects = [];
  backend.lifecycle.room = { id: "room", code: "ABCDE", status: "playing", language: "en", checkpoint_revision: 3,
    phase_state: { phase: "day", number: 2 }, timer_state: null, game_over_state: null };
  backend.roster.mockResolvedValue({ data: [
    { id: "alice", name: "Alice", seat_position: 0, is_alive: true },
    { id: "private", name: "Pending traveller", is_traveller: true, traveller_state: "requested" },
  ], error: null });
  backend.projection.mockResolvedValue({ data: { revision: 3, chronicle: [], displayRoles: { alice: "a04" } }, error: null });
});
afterEach(cleanup);

it("loads independently without requesting characters, effects, private logs or phone identity", async () => {
  const { result } = renderHook(() => usePublicRoomDisplay("room"));
  await waitFor(() => expect(result.current.snapshot?.players).toHaveLength(1));
  expect(result.current.snapshot).toMatchObject({ publicRoleAssignments: {}, liveLog: null, gameOver: null, permanentlyDead: [] });
  expect(backend.selects).toEqual([
    "id,name,seat_position,is_alive,is_traveller,traveller_state,traveller_role",
    "revision,chronicle:checkpoint->state->chronicle,displayRoles:checkpoint->state->displayRoles",
  ]);
});

it.each(["playing", "finished"])("withholds roles for %s without a confirmed conclusion", async status => {
  backend.lifecycle.room = { ...backend.lifecycle.room, status };
  const { result } = renderHook(() => usePublicRoomDisplay("room"));
  await waitFor(() => expect(result.current.snapshot).not.toBeNull());
  expect(result.current.snapshot?.publicRoleAssignments).toEqual({});
});

it("reproduces a deliberate final reveal, retains it during revision recovery, and accepts the authoritative disable", async () => {
  backend.lifecycle.room = { ...backend.lifecycle.room, status: "finished", game_over_state: { kind: "village", perPlayer: { alice: "defeat" } } };
  const { result, rerender } = renderHook(() => usePublicRoomDisplay("room"));
  await waitFor(() => expect(result.current.snapshot?.publicRoleAssignments).toEqual({ alice: "a04" }));
  expect(result.current.snapshot?.gameOver).toEqual({ id: "room:conclusion", kind: "village", tieWinnerGroups: [] });
  let finish!: (value: unknown) => void;
  backend.projection.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  backend.lifecycle.room = { ...backend.lifecycle.room, checkpoint_revision: 4 };
  const previous = result.current.snapshot;
  rerender();
  expect(result.current.snapshot).toBe(previous);
  await act(async () => finish({ data: { revision: 4, chronicle: [], displayRoles: null }, error: null }));
  await waitFor(() => expect(result.current.snapshot?.publicRoleAssignments).toEqual({}));
});

it("treats a failed or mismatched projection as connectivity, never closure or a cached reveal", async () => {
  backend.projection.mockResolvedValue({ data: { revision: 2, chronicle: [], displayRoles: { alice: "a04" } }, error: null });
  const { result } = renderHook(() => usePublicRoomDisplay("room"));
  await waitFor(() => expect(result.current.status).toBe("connection"), { timeout: 5000 });
  expect(result.current.snapshot).toBeNull();
});

it("preserves public snapshot identity for private-only checkpoint revisions", async () => {
  const { result, rerender } = renderHook(() => usePublicRoomDisplay("room"));
  await waitFor(() => expect(result.current.snapshot).not.toBeNull());
  const snapshot = result.current.snapshot;
  backend.projection.mockResolvedValue({ data: { revision: 4, chronicle: [], displayRoles: null }, error: null });
  backend.lifecycle.room = { ...backend.lifecycle.room, checkpoint_revision: 4 };
  rerender();
  await waitFor(() => expect(backend.projection).toHaveBeenCalledTimes(2));
  expect(result.current.snapshot).toBe(snapshot);
});

it("skips private character/readiness/heartbeat roster events and recovers missed roster changes on wake", async () => {
  const { result } = renderHook(() => usePublicRoomDisplay("room"));
  await waitFor(() => expect(result.current.snapshot).not.toBeNull());
  act(() => backend.update?.({ eventType: "UPDATE", new: { id: "alice", name: "Alice", seat_position: 0,
    is_alive: true, character: "e02", last_seen_at: "later", is_ready: true } }));
  expect(backend.roster).toHaveBeenCalledTimes(1);
  backend.roster.mockResolvedValue({ data: [{ id: "alice", name: "Renamed", seat_position: 0, is_alive: true }], error: null });
  act(() => window.dispatchEvent(new Event("focus")));
  await waitFor(() => expect(result.current.snapshot?.players[0].name).toBe("Renamed"));
});

it("requests the established shared Game Log only when explicitly opened", async () => {
  const { result, rerender } = renderHook(({ open }) => usePublicRoomDisplay("room", open), { initialProps: { open: false } });
  await waitFor(() => expect(result.current.snapshot).not.toBeNull());
  expect(backend.selects.some(columns => columns.includes("gameLogEvents"))).toBe(false);
  backend.projection.mockResolvedValue({ data: { revision: 3, chronicle: [], displayRoles: null,
    events: [{ id: "event", createdAt: 1, phase: "day", phaseNumber: 2, action: "phase" }],
    roles: { alice: "v01" }, statuses: { alice: "alive" }, dead: [], effects: {}, poison: {}, illusion: {} }, error: null });
  rerender({ open: true });
  await waitFor(() => expect(result.current.snapshot?.liveLog?.events[0].id).toBe("event"));
  expect(result.current.snapshot?.publicRoleAssignments).toEqual({});
  expect(backend.selects[backend.selects.length - 1]).toContain("gameLogEvents");
});

it("includes exiled Travellers only in final disclosure and compacts their display seats", async () => {
  backend.roster.mockResolvedValue({ data: [
    { id: "alice", name: "Alice", seat_position: 0, is_alive: false },
    { id: "exiled", name: "Traveller", seat_position: 0, is_alive: false, is_traveller: true, traveller_state: "exiled", traveller_role: "t01" },
  ], error: null });
  backend.lifecycle.room = { ...backend.lifecycle.room, status: "finished", game_over_state: { kind: "village" } };
  backend.projection.mockResolvedValue({ data: { revision: 3, chronicle: [], displayRoles: { alice: "a04", exiled: "t01" } }, error: null });
  const { result, rerender } = renderHook(() => usePublicRoomDisplay("room"));
  await waitFor(() => expect(result.current.snapshot?.players).toHaveLength(2));
  expect(result.current.snapshot?.players.map(p => p.seat_position)).toEqual([0, 1]);
  expect(result.current.snapshot?.permanentlyDead).toEqual(["alice", "exiled"]);
  backend.projection.mockResolvedValue({ data: { revision: 4, chronicle: [], displayRoles: null }, error: null });
  backend.lifecycle.room = { ...backend.lifecycle.room, checkpoint_revision: 4 };
  rerender();
  await waitFor(() => expect(result.current.snapshot?.players).toHaveLength(1));
});
