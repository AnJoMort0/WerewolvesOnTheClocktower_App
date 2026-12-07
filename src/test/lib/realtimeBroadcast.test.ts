import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { REALTIME_CHANNEL_STATES } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { broadcastMirror, broadcastNotification, broadcastOnSubscription } from "@/lib/realtimeBroadcast";

const network = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return { supabase: createClient("http://127.0.0.1:54321", "test-public-key", {
    auth: { persistSession: false }, global: { fetch: network }, realtime: { fetch: network },
  }) };
});
beforeEach(() => { network.mockReset().mockResolvedValue(new Response(null, { status: 202 })); });
afterEach(() => { vi.restoreAllMocks(); });

it("uses the installed SDK's explicit HTTP API for a send-only notice without a fallback warning", async () => {
  const warning = vi.spyOn(console, "warn");
  const remove = vi.spyOn(supabase, "removeChannel");
  expect(await broadcastNotification("player-sync-room", "sync", { playerIds: ["intended"] })).toBe(true);
  expect(network).toHaveBeenCalledOnce();
  const [url, init] = network.mock.calls[0];
  expect(url).toContain("/realtime/v1/api/broadcast");
  expect(JSON.parse(init.body).messages).toEqual([{ topic: "player-sync-room", event: "sync", payload: { playerIds: ["intended"] }, private: false }]);
  expect(warning).not.toHaveBeenCalled();
  expect(remove).toHaveBeenCalledOnce();
});

it("defers subscribed traffic while disconnected and retains WebSocket delivery when joined", async () => {
  const channel = supabase.channel("phone-room-player"), send = vi.spyOn(channel, "send").mockResolvedValue("ok");
  expect(await broadcastOnSubscription(channel, "state", { session: null })).toBe(false);
  expect(send).not.toHaveBeenCalled(); expect(network).not.toHaveBeenCalled();
  channel.state = REALTIME_CHANNEL_STATES.joined;
  vi.spyOn(channel.socket, "isConnected").mockReturnValue(true);
  expect(await broadcastOnSubscription(channel, "state", { session: null })).toBe(true);
  expect(send).toHaveBeenCalledExactlyOnceWith({ type: "broadcast", event: "state", payload: { session: null } });
  expect(network).not.toHaveBeenCalled();
});

it("explicitly delivers a mirror close over HTTP during subscription recovery and handles delivery failure", async () => {
  const channel = supabase.channel("player-action-modes-room"), warning = vi.spyOn(console, "warn");
  expect(await broadcastMirror(channel, "player-action-mode-closed", { id: "picker" })).toBe(true);
  expect(network).toHaveBeenCalledOnce(); expect(warning).not.toHaveBeenCalled();
  network.mockRejectedValueOnce(new Error("Disconnected"));
  expect(await broadcastMirror(channel, "player-action-mode-closed", { id: "picker" })).toBe(false);
});
