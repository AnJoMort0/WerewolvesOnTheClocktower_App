import { describe, expect, it } from "vitest";
import { announcementChoices, isChronicle, recentNotices, reconcileChronicle, type Notice } from "@/lib/chronicle";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { applyAttack, revertAttackEvent } from "@/lib/attackState";
import { finalizeDeaths, identifyDeaths, reconcileDeaths } from "@/lib/deathLifecycle";

const players = [{ id: "target", name: "Alex" }];
function attack(attackKind: "individual" | "execution", blocked = false) {
  const state = createGMGameState();
  state.roleAssignments = { target: "v01" };
  return applyAttack(state, { attackKind, targetId: "target", selectedTargetId: "target", blocked,
    source: { kind: "manual", playerId: null, powerId: "private", mechanicalRole: "v10", label: "private" },
    intrinsicProtection: false, bypassProtection: false, observations: [] });
}

describe("Village Chronicle", () => {
  it("waits for Dawn and an explicit announcement, then withdraws corrected deaths", () => {
    const hit = attack("individual");
    const state = finalizeDeaths(hit.state, ["target"]);
    state.lastNightDeadPlayerIds = ["target"];
    expect(announcementChoices(state, players)).toEqual([]);
    state.gameCyclePhase = "day";
    expect(reconcileChronicle(state, players).chronicle).toEqual([]);
    state.chronicle = announcementChoices(state, players);
    expect(state.chronicle).toEqual([{ id: expect.any(String), kind: "dawn", cycle: 1, name: "Alex" }]);
    const restored = decodeGMCheckpoint(encodeGMCheckpoint(state))!;
    expect(restored.chronicle).toEqual(state.chronicle);
    const corrected = reconcileDeaths(revertAttackEvent(restored, hit.attack.id));
    expect(reconcileChronicle(corrected, players).chronicle).toEqual([]);
  });

  it("distinguishes successful executions from prevented attempts and private red Xs", () => {
    for (const [kind, blocked] of [["execution", true], ["individual", false], ["execution", false]] as const) {
      const state = identifyDeaths(attack(kind, blocked).state);
      state.gameCyclePhase = "day";
      state.dayPhase = "tribunal";
      expect(announcementChoices(state, players).map(n => n.kind)).toEqual(kind === "execution" && !blocked ? ["execution"] : []);
    }
  });

  it("exposes only eligible anonymous gossip for publication and drops it after correction", () => {
    const s = createGMGameState();
    s.roleAssignments = { a: "as01b", b: "v31" };
    s.poisonTargetsBySource = { first: "a", other: "b" };
    s.gameCyclePhase = "day";
    expect(announcementChoices(s, [])).toEqual([]);
    s.dayPhase = "tribunal";
    s.chronicle = announcementChoices(s, []);
    expect(s.chronicle.map(n => [n.kind, n.name])).toEqual([["fraud", null], ["secret-lover", null]]);
    s.poisonTargetsBySource = {};
    expect(reconcileChronicle(s, []).chronicle).toEqual([]);
  });

  it("limits the view without trimming history and rejects private fields", () => {
    const entries: Notice[] = Array.from({ length: 12 }, (_, i) => ({ id: String(i), cycle: 1 + Math.floor(i / 4), kind: "arrival", name: "Guest" }));
    expect(recentNotices(entries, 3).map(e => e.id)).toEqual(["11", "10", "9", "8", "7", "6", "5", "4"]);
    expect(recentNotices(entries, 4)).toHaveLength(4);
    expect(entries).toHaveLength(12);
    expect(isChronicle(entries)).toBe(true);
    expect(isChronicle([{ ...entries[0], role: "v01" }])).toBe(false);
    expect(isChronicle([{ ...entries[0], kind: "fraud" }])).toBe(false);
    expect(isChronicle([...entries, entries[0]])).toBe(false);
  });
});
