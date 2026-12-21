import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePublicRoomDisplay } from "@/hooks/usePublicRoomDisplay";

const backend = vi.hoisted(() => ({
  lifecycle: { status: "ready", room: {} as Record<string, unknown>, language: "en", retry: vi.fn() },
  roster: vi.fn(), projection: vi.fn(), selects: [] as string[],
}));
vi.mock("@/hooks/useRoomDisplayLifecycle", () => ({ useRoomDisplayLifecycle: () => backend.lifecycle }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: (table: string) => {
    const query = { select: (columns: string) => { backend.selects.push(columns); return query; }, eq: () => query,
      order: backend.roster, maybeSingle: backend.projection };
    expect(["players", "gm_checkpoints"]).toContain(table);
    return query;
  },
  channel: () => { const channel = { on: () => channel, subscribe: () => channel }; return channel; },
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

it("reproduces a deliberate final reveal, hides it on revision recovery, and accepts the authoritative disable", async () => {
  backend.lifecycle.room = { ...backend.lifecycle.room, status: "finished", game_over_state: { kind: "village", perPlayer: { alice: "defeat" } } };
  const { result, rerender } = renderHook(() => usePublicRoomDisplay("room"));
  await waitFor(() => expect(result.current.snapshot?.publicRoleAssignments).toEqual({ alice: "a04" }));
  expect(result.current.snapshot?.gameOver).toEqual({ id: "room:conclusion", kind: "village", tieWinnerGroups: [] });
  let finish!: (value: unknown) => void;
  backend.projection.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  backend.lifecycle.room = { ...backend.lifecycle.room, checkpoint_revision: 4 };
  rerender();
  expect(result.current.snapshot).toBeNull();
  await act(async () => finish({ data: { revision: 4, chronicle: [], displayRoles: null }, error: null }));
  await waitFor(() => expect(result.current.snapshot?.publicRoleAssignments).toEqual({}));
});

it("treats a failed or mismatched projection as connectivity, never closure or a cached reveal", async () => {
  backend.projection.mockResolvedValue({ data: { revision: 2, chronicle: [], displayRoles: { alice: "a04" } }, error: null });
  const { result } = renderHook(() => usePublicRoomDisplay("room"));
  await waitFor(() => expect(result.current.status).toBe("connection"));
  expect(result.current.snapshot).toBeNull();
});
