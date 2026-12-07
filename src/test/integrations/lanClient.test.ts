import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLanClient } from "@/integrations/lan/client";
import { savePlayerSession } from "@/lib/playerSession";

class Stream {
  static instances: Stream[] = [];
  onopen?: () => void;
  onerror?: () => void;
  onmessage?: (message: { data: string }) => void;
  close = vi.fn();
  constructor(readonly url: string) { Stream.instances.push(this); }
  receive(message: unknown) { this.onmessage?.({ data: JSON.stringify(message) }); }
}
const fetchMock = vi.fn();
beforeEach(() => {
  localStorage.clear();
  Stream.instances = [];
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({ data: null, error: null }) });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("EventSource", Stream);
});
afterEach(() => vi.unstubAllGlobals());

describe("LAN browser transport", () => {
  it("delivers an explicit HTTP notice on the existing LAN broadcast protocol without opening a stream", async () => {
    const client = createLanClient();
    expect(await client.channel("player-sync-room").httpSend("sync", { playerIds: ["alice"] })).toEqual({ success: true });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/lan/broadcast");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ topic: "player-sync-room", type: "broadcast", event: "sync", payload: { playerIds: ["alice"] } });
    expect(Stream.instances).toHaveLength(0);
  });
  it("routes timer RPCs through the local server without a new channel", async () => {
    const client = createLanClient();
    await client.rpc("get_server_time");
    await client.rpc("transition_room_timer", {
      p_room_id: "room", p_action: "start", p_expected_revision: 1,
      p_mutation_id: "start-1", p_phase: "day", p_phase_number: 1,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls.map(call => call[0])).toEqual(["/api/lan/rpc", "/api/lan/rpc"]);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({
      name: "transition_room_timer", args: { p_action: "start", p_expected_revision: 1 },
    });
    expect(Stream.instances).toHaveLength(0);
  });

  it("executes discarded mutations and awaited mutations exactly once after filters are added", async () => {
    const client = createLanClient();
    void client.from("players").update({ is_ready: true }).eq("id", "alice");
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ table: "players", operation: "update", filters: [["id", "alice"]] });
    await client.from("rooms").insert({ code: "ABCDE" }).select().single();
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({ operation: "insert", columns: "*", cardinality: "single" });
  });

  it("attaches the current player identity and returns connection failures without losing the identity", async () => {
    savePlayerSession({ playerId: "alice", playerToken: "secret", roomId: "room", roomCode: "ABCDE" });
    const client = createLanClient();
    fetchMock.mockRejectedValueOnce(new Error("Offline"));
    const result = await client.from("players").select().eq("id", "alice").maybeSingle();
    expect(result.error?.message).toBe("Offline");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).player.playerToken).toBe("secret");
    expect(localStorage.getItem("wotct_current_player_session")).not.toBeNull();
  });

  it("reports a malformed success response as a failed write", async () => {
    const client = createLanClient();
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) });
    const result = await client.from("players").update({ is_ready: true }).eq("id", "alice");
    expect(result).toMatchObject({ data: null, error: { code: "LAN_INVALID_RESPONSE" } });
  });

  it("shares one stream, filters private broadcasts and deleted rows, and resubscribes on reconnect", async () => {
    const client = createLanClient();
    const first = vi.fn(), second = vi.fn(), deleted = vi.fn(), status = vi.fn();
    const alice = client.channel("phone-room-alice").on("broadcast", { event: "state" }, first).subscribe(status);
    const bob = client.channel("phone-room-bob").on("broadcast", { event: "state" }, second).subscribe();
    const rows = client.channel("own-player").on("postgres_changes", { event: "DELETE", schema: "public", table: "players", filter: "id=eq.alice" }, deleted).subscribe();
    expect(Stream.instances).toHaveLength(1);
    const stream = Stream.instances[0];
    stream.onopen?.();
    stream.receive({ type: "broadcast", topic: "phone-room-alice", event: "state", payload: { session: "monkey" } });
    expect(first).toHaveBeenCalledWith({ payload: { session: "monkey" } });
    expect(second).not.toHaveBeenCalled();
    stream.receive({ type: "postgres_changes", table: "players", eventType: "DELETE", new: {}, old: { id: "bob" } });
    expect(deleted).not.toHaveBeenCalled();
    stream.receive({ type: "postgres_changes", table: "players", eventType: "DELETE", new: {}, old: { id: "alice" } });
    expect(deleted).toHaveBeenCalledTimes(1);
    stream.onerror?.(); stream.onopen?.();
    expect(status.mock.calls.map(call => call[0])).toEqual(["SUBSCRIBED", "CHANNEL_ERROR", "SUBSCRIBED"]);
    await client.removeChannel(alice); await client.removeChannel(bob);
    expect(stream.close).not.toHaveBeenCalled();
    await client.removeChannel(rows);
    expect(stream.close).toHaveBeenCalledTimes(1);
  });

  it("replays a reveal for a newly mounted channel and sends actions without subscribing another stream", async () => {
    const client = createLanClient(), revealed = vi.fn();
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ data: { type: "broadcast", topic: "mime-reveal-room", event: "mime-reveal", payload: { show: true } }, error: null }) });
    const channel = client.channel("mime-reveal-room").on("broadcast", { event: "mime-reveal" }, revealed).subscribe();
    await vi.waitFor(() => expect(revealed).toHaveBeenCalledWith({ payload: { show: true } }));
    await client.channel("phone-room-alice").send({ type: "broadcast", event: "request", payload: { type: "confirm" } });
    expect(Stream.instances).toHaveLength(1);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/lan/broadcast");
    await client.removeChannel(channel);
  });

  it("keeps a reveal closed when an older replay arrives after its live close", async () => {
    const client = createLanClient(), reveal = vi.fn();
    const topic = "mime-reveal-room";
    const event = (show: boolean) => ({ type: "broadcast", topic, event: "mime-reveal", payload: { show } });
    let replayResponse: (response: { ok: boolean; json: () => Promise<unknown> }) => void = () => undefined;
    fetchMock.mockImplementationOnce(() => new Promise(resolve => { replayResponse = resolve; }));
    const channel = client.channel(topic).on("broadcast", { event: "mime-reveal" }, reveal).subscribe();
    Stream.instances[0].receive(event(false));
    replayResponse({ ok: true, json: async () => ({ data: event(true), error: null }) });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(reveal.mock.calls).toEqual([[{ payload: { show: false } }]]);
    await client.removeChannel(channel);
  });
});
