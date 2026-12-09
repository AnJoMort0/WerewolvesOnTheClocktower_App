import { describe, expect, it } from "vitest";
import { nextTestPlayers } from "@/lib/testPlayers";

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
    expect(first[0]).toEqual({ name: "Teste2", seat_position: 0 });
    expect(first.map(p => p.seat_position)).toEqual([0, 1, 3, 4, 5, 7, 8, 9]);
    const all = [...players, ...first, ...nextTestPlayers([...players, ...first])];
    expect(all).toHaveLength(19);
    expect(new Set(all.map(p => p.name.toLowerCase())).size).toBe(19);
    expect(new Set(all.filter(p => p.seat_position !== null).map(p => p.seat_position)).size).toBe(18);
    expect(players).toEqual(original);
  });
});
