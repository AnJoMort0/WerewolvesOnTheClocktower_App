import { beforeEach, expect, it, vi } from "vitest";
import { setRoomDisplayRoles } from "@/lib/roomDisplay";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
beforeEach(() => rpc.mockReset());

it("retries a lost disclosure response with the identical command and accepts its durable duplicate", async () => {
  rpc.mockRejectedValueOnce(new Error("lost response"));
  rpc.mockImplementationOnce((_name, args) => ({ data: { status: "duplicate", commandId: args.p_command_id }, error: null }));
  expect(await setRoomDisplayRoles("room", true, 4)).toBe(true);
  expect(rpc.mock.calls[0]).toEqual(rpc.mock.calls[1]);
  expect(rpc.mock.calls[0][1]).toMatchObject({ p_room_id: "room", p_enabled: true, p_expected_revision: 4 });
});

it("does not retry a stale toggle or claim another command succeeded", async () => {
  rpc.mockResolvedValueOnce({ data: { status: "stale" }, error: null });
  expect(await setRoomDisplayRoles("room", false, 4)).toBe(false);
  expect(rpc).toHaveBeenCalledTimes(1);
  rpc.mockResolvedValue({ data: { status: "saved", commandId: "other" }, error: null });
  expect(await setRoomDisplayRoles("room", false, 4)).toBe(false);
});
