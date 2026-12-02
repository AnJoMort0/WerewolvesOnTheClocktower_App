import { beforeEach, expect, it, vi } from "vitest";
import { commitGMCheckpoint, type CheckpointCommand } from "@/lib/gmCheckpointClient";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
beforeEach(() => rpc.mockReset());

const game = createGMGameState();
game.roleAssignments = { actor: "v10", target: "v18" };
game.playerStatuses = { target: "dead-this-night" };
game.paranoidCharges = 1;
game.completedScriptLineKeys.add("night:1:seer");
game.playerEffects = { target: new Set(["prophecy"]) };
const command: CheckpointCommand = { id: "command", expectedRevision: 4, checkpoint: encodeGMCheckpoint(game),
  decision: { requestId: "request", accepted: true, uses: 1 } };

it("retries the same resolved effect and charge after the first response is lost", async () => {
  rpc.mockRejectedValueOnce(new Error("lost response")).mockResolvedValueOnce({
    data: { status: "duplicate", revision: 5, commandId: "command" }, error: null,
  });
  expect(await commitGMCheckpoint("room", command)).toMatchObject({ kind: "committed", result: { revision: 5 } });
  expect(rpc.mock.calls).toEqual([
    ["commit_gm_checkpoint", { p_room_id: "room", p_command: command }],
    ["commit_gm_checkpoint", { p_room_id: "room", p_command: command }],
  ]);
});

it("recovers from a durable receipt when both operation responses are lost", async () => {
  rpc.mockResolvedValueOnce({ error: {} }).mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce({
    data: { revision: 5, commandId: "command", checkpoint: encodeGMCheckpoint(game) }, error: null,
  });
  const result = await commitGMCheckpoint("room", command);
  expect(result.kind).toBe("committed");
  expect(rpc).toHaveBeenLastCalledWith("read_gm_checkpoint", { p_room_id: "room" });
});

it("rejects stale revisions without retrying with a newly resolved effect", async () => {
  rpc.mockResolvedValueOnce({ data: { status: "stale", revision: 5 }, error: null });
  expect(await commitGMCheckpoint("room", command)).toEqual({ kind: "stale" });
  expect(rpc).toHaveBeenCalledOnce();
});

it("rejects incompatible or malformed gameplay before sending a write to opaque storage", async () => {
  for (const checkpoint of [
    { version: 6, state: {} },
    { version: 5, state: {} },
    { ...encodeGMCheckpoint(game) as object, state: { ...JSON.parse(JSON.stringify(encodeGMCheckpoint(game))).state,
      roleAssignments: { actor: "future_role" } } },
  ]) expect(await commitGMCheckpoint("room", { ...command, checkpoint })).toEqual({ kind: "failed" });
  expect(rpc).not.toHaveBeenCalled();
});

it("restores effects, charges and script progress and rejects obsolete or malformed checkpoints", () => {
  expect(decodeGMCheckpoint(JSON.parse(JSON.stringify(encodeGMCheckpoint(game))))).toEqual(game);
  expect(decodeGMCheckpoint({ version: 1, roleAssignments: {} })).toBeNull();
  expect(decodeGMCheckpoint({ version: 2, state: game })).toBeNull();
  expect(decodeGMCheckpoint({ version: 4, state: game })).toBeNull();
  expect(decodeGMCheckpoint({ version: 5, state: { ...game, roleAssignments: { p: "not-a-role" } } })).toBeNull();
});
