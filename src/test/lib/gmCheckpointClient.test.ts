import { beforeEach, expect, it, vi } from "vitest";
import { commitGMCheckpoint, readGMAuthority, type CheckpointCommand } from "@/lib/gmCheckpointClient";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";

const { rpc, from } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc, from } }));
beforeEach(() => rpc.mockReset());

const game = createGMGameState();
game.roleAssignments = { actor: "v10", target: "v18" };
game.playerStatuses = { target: "dead-this-night" };
game.paranoidCharges = 1;
game.completedScriptLineKeys.add("night:1:seer");
game.playerEffects = { target: new Set(["prophecy"]) };
const command: CheckpointCommand = { id: "command", expectedRevision: 4, checkpoint: encodeGMCheckpoint(game),
  decision: { requestId: "request", accepted: true, uses: 1 } };

it("retries recovery if a roster read crosses a gameplay commit", async () => {
  const snapshots = [4, 5, 5, 5];
  rpc.mockImplementation(async () => ({ data: { revision: snapshots.shift(), checkpoint: command.checkpoint } }));
  let roomReads = 0;
  from.mockImplementation(() => ({ select: () => ({ eq: () => ({
    single: async () => ({ data: { checkpoint_revision: ++roomReads === 1 ? 4 : 5 } }),
    order: async () => ({ data: [{ id: "player", is_alive: false, roomReads }] }),
  }) }) }));
  const result = await readGMAuthority("room");
  expect(result.revision).toBe(5);
  expect(result.players[0]).toMatchObject({ roomReads: 2 });
  expect(rpc).toHaveBeenCalledTimes(4);
});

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

it("retries an atomic generated-player removal with the identical command and deletion identity", async () => {
  const removal = { id: "remove-one", expectedRevision: 4, checkpoint: encodeGMCheckpoint(createGMGameState()),
    removeTestPlayerId: "7e57c0de-1234-4123-8123-123456789abc" };
  rpc.mockRejectedValueOnce(new Error("response lost")).mockResolvedValueOnce({ data: { status: "duplicate", revision: 5, commandId: removal.id } });
  expect((await commitGMCheckpoint("room", removal)).kind).toBe("committed");
  expect(rpc.mock.calls).toEqual([1, 2].map(() => ["remove_test_player", { p_room_id: "room", p_command: removal }]));
});

it("rejects incompatible or malformed gameplay before sending a write to opaque storage", async () => {
  for (const checkpoint of [
    { version: 6, state: {} },
    { version: 5, state: {} },
    { ...encodeGMCheckpoint(game) as object, state: { ...JSON.parse(JSON.stringify(encodeGMCheckpoint(game))).state,
      roleAssignments: { actor: "future_role" } } },
  ]) expect(await commitGMCheckpoint("room", { ...command, checkpoint })).toEqual({ kind: "rejected" });
  expect(rpc).not.toHaveBeenCalled();
});

it.each(["22023", "P0001", "LAN_ERROR"])("releases a definitively rejected %s storage command without retrying its invalid payload", async code => {
  rpc.mockResolvedValueOnce({ error: { code, message: "GM_CHECKPOINT_INVALID_COMMAND" } });
  expect(await commitGMCheckpoint("room", command)).toEqual({ kind: "rejected" });
  expect(rpc).toHaveBeenCalledOnce();
});

it("restores effects, charges and script progress and rejects obsolete or malformed checkpoints", () => {
  expect(decodeGMCheckpoint(JSON.parse(JSON.stringify(encodeGMCheckpoint(game))))).toEqual(game);
  expect(decodeGMCheckpoint({ version: 1, roleAssignments: {} })).toBeNull();
  expect(decodeGMCheckpoint({ version: 2, state: game })).toBeNull();
  expect(decodeGMCheckpoint({ version: 4, state: game })).toBeNull();
  expect(decodeGMCheckpoint({ version: 5, state: { ...game, roleAssignments: { p: "not-a-role" } } })).toBeNull();
});
