import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useRoomDisplayLifecycle } from "@/hooks/useRoomDisplayLifecycle";

const backend = vi.hoisted(() => ({
  read: vi.fn(), remove: vi.fn(),
  update: null as null | ((payload: { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> }) => void),
  joined: null as null | ((status: string) => void),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => {
    const query = { select: () => query, eq: () => query, maybeSingle: backend.read };
    return query;
  },
  channel: () => {
    const channel = {
      on: (type: string, _filter: unknown, receive: typeof backend.update) => { if (type === "postgres_changes") backend.update = receive; return channel; },
      subscribe: (joined: typeof backend.joined) => { backend.joined = joined; return channel; },
    };
    return channel;
  },
  removeChannel: backend.remove,
} }));
beforeEach(() => {
  vi.clearAllMocks();
  backend.read.mockResolvedValue({ data: { language: "fr", game_over_state: null }, error: null });
});
afterEach(cleanup);

it.each([{ closed: true }, { closed: true, successor: "new-room" }])("keeps an originally joined room closed after Stop or Reset (%j)", async closure => {
  backend.read.mockResolvedValue({ data: { language: "fr", game_over_state: closure }, error: null });
  const view = renderHook(() => useRoomDisplayLifecycle("original"));
  await waitFor(() => expect(view.result.current.status).toBe("closed"));
  expect(view.result.current.language).toBe("fr");
  act(() => { window.dispatchEvent(new Event("online")); backend.joined?.("SUBSCRIBED"); });
  expect(backend.read).toHaveBeenCalledTimes(1);
  view.unmount();
  const refreshed = renderHook(() => useRoomDisplayLifecycle("original"));
  await waitFor(() => expect(refreshed.result.current.status).toBe("closed"));
});

it("treats a confirmed missing room as closed", async () => {
  backend.read.mockResolvedValue({ data: null, error: null });
  const { result } = renderHook(() => useRoomDisplayLifecycle("room"));
  await waitFor(() => expect(result.current.status).toBe("closed"));
});

it("preserves normal conclusions", async () => {
  backend.read.mockResolvedValue({ data: { language: "en", game_over_state: { kind: "village" } }, error: null });
  const { result } = renderHook(() => useRoomDisplayLifecycle("room"));
  await waitFor(() => expect(result.current.status).toBe("ready"));
});

it("keeps readiness during a background wake and reports genuine channel failure", async () => {
  const { result } = renderHook(() => useRoomDisplayLifecycle("room"));
  await waitFor(() => expect(result.current.status).toBe("ready"));
  let finish!: (value: unknown) => void;
  backend.read.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  act(() => window.dispatchEvent(new Event("focus")));
  expect(result.current.status).toBe("ready");
  act(() => backend.joined?.("CHANNEL_ERROR"));
  expect(result.current.status).toBe("connection");
  await act(async () => finish({ data: { language: "en", game_over_state: null }, error: null }));
  await waitFor(() => expect(result.current.status).toBe("ready"));
});

it("distinguishes connection errors from closure and retries without polling", async () => {
  backend.read.mockResolvedValueOnce({ data: null, error: { message: "offline" } });
  const { result } = renderHook(() => useRoomDisplayLifecycle("room"));
  await waitFor(() => expect(result.current.status).toBe("connection"));
  act(() => result.current.retry());
  await waitFor(() => expect(result.current.status).toBe("ready"));
  expect(backend.read).toHaveBeenCalledTimes(2);
});

it("does not let an interrupted earlier read reopen a confirmed closed room", async () => {
  let finish!: (value: unknown) => void;
  backend.read.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const { result } = renderHook(() => useRoomDisplayLifecycle("room"));
  act(() => backend.update?.({ eventType: "UPDATE", old: {}, new: { language: "pt", game_over_state: { closed: true } } }));
  expect(result.current.status).toBe("closed");
  await act(async () => finish({ data: { language: "en", game_over_state: null }, error: null }));
  expect(result.current.status).toBe("closed");
  expect(result.current.language).toBe("pt");
});

it("closes on deletion and removes recovery listeners on unmount", async () => {
  const { result, unmount } = renderHook(() => useRoomDisplayLifecycle("room"));
  await waitFor(() => expect(result.current.status).toBe("ready"));
  act(() => backend.update?.({ eventType: "DELETE", old: { id: "room" }, new: {} }));
  expect(result.current.status).toBe("closed");
  unmount();
  const reads = backend.read.mock.calls.length;
  act(() => window.dispatchEvent(new Event("focus")));
  expect(backend.read).toHaveBeenCalledTimes(reads);
  expect(backend.remove).toHaveBeenCalledTimes(1);
});
