import { beforeEach, expect, it, vi } from "vitest";
import { persistNightDeaths } from "@/lib/nightRoster";

const from = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));

function query(result: () => Promise<unknown>) {
  const builder = {
    update: vi.fn(() => builder),
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    in: vi.fn(() => builder),
    then: (resolve: (value: unknown) => void, reject: (error: unknown) => void) => result().then(resolve, reject),
  };
  return builder;
}
const wholeBatch = { error: null, data: [{ id: "a", is_alive: false }, { id: "b", is_alive: false }] };
beforeEach(() => from.mockReset());

it("confirms the whole room-scoped death batch in a single write", async () => {
  const write = query(async () => wholeBatch);
  from.mockReturnValueOnce(write);
  expect(await persistNightDeaths("room", ["a", "b"])).toBe(true);
  expect(from).toHaveBeenCalledTimes(1);
  expect(write.update).toHaveBeenCalledWith({ is_alive: false });
  expect(write.eq).toHaveBeenCalledWith("room_id", "room");
  expect(write.eq).toHaveBeenCalledWith("is_alive", true);
  expect(write.in).toHaveBeenCalledWith("id", ["a", "b"]);
});

it("uses a read to recover a lost response without repeating the death write", async () => {
  const write = query(async () => { throw new Error("lost response"); });
  const read = query(async () => wholeBatch);
  from.mockReturnValueOnce(write).mockReturnValueOnce(read);
  expect(await persistNightDeaths("room", ["a", "b"])).toBe(true);
  expect(read.update).not.toHaveBeenCalled();
  expect(read.in).toHaveBeenCalledWith("id", ["a", "b"]);
});

it("refuses to confirm a transition with a missing or still-living target", async () => {
  from.mockReturnValueOnce(query(async () => ({ error: null, data: [wholeBatch.data[0]] })))
    .mockReturnValueOnce(query(async () => ({
      error: null, data: [wholeBatch.data[0], { id: "b", is_alive: true }],
    })));
  expect(await persistNightDeaths("room", ["a", "b"])).toBe(false);
});
