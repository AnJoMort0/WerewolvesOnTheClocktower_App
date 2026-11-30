import { beforeEach, expect, it, vi } from "vitest";
import { resolveRoomPlayerAction } from "@/lib/playerActionClient";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

const decision = { mutationId: "decision", accepted: true, uses: 1 };
const state = { version: 1, revision: 2, requests: [], powerUses: { v10: { actor: 1 } } };
beforeEach(() => rpc.mockReset());

it.each(["rejected promise", "error result"])("recovers the original approval after a %s", async (type) => {
  const lost = new Error("response lost");
  if (type === "rejected promise") rpc.mockRejectedValueOnce(lost);
  else rpc.mockResolvedValueOnce({ data: null, error: lost });
  rpc.mockResolvedValueOnce({
    data: { status: "already-resolved", state, resolution: decision },
    error: null,
  });

  const result = await resolveRoomPlayerAction("room", "request", decision);
  expect(result).toEqual({ status: "already-resolved", state, resolution: decision });
  expect(rpc.mock.calls).toEqual([
    ["resolve_room_player_action", { p_room_id: "room", p_request_id: "request", p_mutation_id: "decision", p_accepted: true, p_power_uses: 1 }],
    ["resolve_room_player_action", { p_room_id: "room", p_request_id: "request", p_mutation_id: "decision", p_accepted: true, p_power_uses: 1 }],
  ]);
});

it("rejects a malformed approval and still recognizes an empty pre-revision queue", async () => {
  const legacy = { version: 1, requests: [], powerUses: {} };
  rpc.mockResolvedValueOnce({ data: { status: "resolved", state: legacy, resolution: decision }, error: null });
  expect(await resolveRoomPlayerAction("room", "request", decision)).toBeNull();
  rpc.mockResolvedValueOnce({ data: { status: "missing", state: legacy }, error: null });
  expect(await resolveRoomPlayerAction("room", "request", decision)).toEqual({ status: "missing", state: legacy, resolution: null });
});
