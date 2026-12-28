import { describe, expect, it } from "vitest";
import { isTestPlayer, nextTestPlayers } from "@/lib/testPlayers";

describe("additional test players", () => {
  it("adds eight on every activation without changing existing names or seats", () => {
    const players = [
      { name: "Real player", seat_position: 2 },
      { name: "tEsTe1", seat_position: null },
      { name: "Teste4", seat_position: 6 },
    ];
    const original = structuredClone(players);
    const first = nextTestPlayers(players);
    expect(first).toHaveLength(8);
    expect(first[0]).toMatchObject({ name: "Teste2", seat_position: 0 });
    expect(first.every(isTestPlayer)).toBe(true);
    expect(new Set(first.map(player => player.id)).size).toBe(8);
    expect(first.map(p => p.seat_position)).toEqual([0, 1, 3, 4, 5, 7, 8, 9]);
    const all = [...players, ...first, ...nextTestPlayers([...players, ...first])];
    expect(all).toHaveLength(19);
    expect(new Set(all.map(p => p.name.toLowerCase())).size).toBe(19);
    expect(new Set(all.filter(p => p.seat_position !== null).map(p => p.seat_position)).size).toBe(18);
    expect(players).toEqual(original);
  });
  it("identifies generated players after rename/recovery and never identifies a real Teste name", () => {
    const generated = nextTestPlayers([])[0];
    const renamed = { ...generated, name: "Renamed" };
    expect(isTestPlayer(renamed)).toBe(true);
    expect(isTestPlayer({ id: "fdb132a8-3e69-40d6-9fa2-0d42ca0071a1" })).toBe(false);
    const remaining = nextTestPlayers([]).filter(player => player.seat_position !== 3);
    expect(nextTestPlayers(remaining)[0].seat_position).toBe(3);
  });
});
