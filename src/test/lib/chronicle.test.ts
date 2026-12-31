import { describe, expect, it } from "vitest";
import { announcementChoices, isChronicle, publicAtmosphere, recentNotices, reconcileChronicle, type Notice } from "@/lib/chronicle";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { applyAttack, revertAttackEvent } from "@/lib/attackState";
import { finalizeDeaths, identifyDeaths, reconcileDeaths } from "@/lib/deathLifecycle";

const players = [{ id: "target", name: "Alex" }];
function attack(attackKind: "individual" | "execution" | "permanent", blocked = false, mechanicalRole = "v10") {
  const state = createGMGameState();
  state.roleAssignments = { target: "v01" };
  return applyAttack(state, { attackKind, targetId: "target", selectedTargetId: "target", blocked,
    source: { kind: mechanicalRole === "manual" ? "manual" : "player", playerId: null, powerId: "private", mechanicalRole, label: "private" },
    intrinsicProtection: false, bypassProtection: false, observations: [] });
}

describe("Village Chronicle", () => {
  it("publishes at Dawn once, remembers retraction and withdraws corrected deaths", () => {
    const hit = attack("individual");
    const state = finalizeDeaths(hit.state, ["target"]);
    state.lastNightDeadPlayerIds = ["target"];
    expect(announcementChoices(state, players)).toEqual([]);
    state.gameCyclePhase = "day";
    state.chronicle = reconcileChronicle(state, players, hit.state).chronicle;
    expect(reconcileChronicle(state, players, state).chronicle).toHaveLength(1);
    const withdrawn = { ...state, chronicle: [] };
    expect(reconcileChronicle(withdrawn, players, state).chronicle).toEqual([]);
    const reloaded = decodeGMCheckpoint(encodeGMCheckpoint(withdrawn))!;
    expect(reconcileChronicle(reloaded, players, reloaded).chronicle).toEqual([]);
    expect(state.chronicle).toEqual([{ id: expect.any(String), kind: "dawn", cycle: 1, name: "Alex" }]);
    const restored = decodeGMCheckpoint(encodeGMCheckpoint(state))!;
    expect(restored.chronicle).toEqual(state.chronicle);
    const corrected = reconcileDeaths(revertAttackEvent(restored, hit.attack.id));
    expect(reconcileChronicle(corrected, players, restored).chronicle).toEqual([]);
  });

  it("distinguishes successful executions from prevented attempts and private red Xs", () => {
    for (const [kind, blocked] of [["execution", true], ["individual", false], ["execution", false]] as const) {
      const state = identifyDeaths(attack(kind, blocked).state);
      state.gameCyclePhase = "day";
      state.dayPhase = "tribunal";
      expect(announcementChoices(state, players)).toEqual([]);
      if (kind === "execution") {
        const committed = reconcileChronicle(finalizeDeaths(state, ["target"]), players, state);
        expect(committed.chronicle.map(n => n.kind)).toEqual(blocked ? [] : ["execution"]);
      }
    }
  });

  it.each(["day", "tribunal"] as const)("keeps the %s phase of a Paranoid death and auto-publishes on settlement", phase => {
    const hit = attack("individual", false, "v10");
    hit.state.gameCyclePhase = "day";
    hit.state.dayPhase = phase;
    const identified = identifyDeaths(hit.state);
    identified.dayPhase = "tribunal";
    identified.dayKilledPlayerIds = ["target"];
    expect(announcementChoices(identified, players).map(n => n.kind)).toEqual(phase === "tribunal" ? ["tribunal-death"] : []);
    expect(reconcileChronicle(identified, players, hit.state).chronicle).toEqual([]);
    const state = finalizeDeaths(identified, ["target"]);
    state.lastNightDeadPlayerIds = ["target"];
    const restored = decodeGMCheckpoint(encodeGMCheckpoint(state))!;
    expect(announcementChoices(restored, players).map(n => n.kind)).toEqual([phase === "day" ? "death" : "tribunal-death"]);
    const published = reconcileChronicle(restored, players, identified);
    expect(published.chronicle.map(n => n.kind)).toEqual([phase === "day" ? "death" : "tribunal-death"]);
    const retracted = { ...published, chronicle: [] };
    expect(reconcileChronicle(retracted, players, published).chronicle).toEqual([]);
    const corrected = reconcileDeaths(revertAttackEvent(published, hit.attack.id));
    expect(reconcileChronicle(corrected, players, published).chronicle).toEqual([]);
  });

  it("holds Doomsayer Tribunal Red X until manual perma-death finalization", () => {
    const hit = attack("individual", false, "t11");
    hit.state.gameCyclePhase = "day";
    hit.state.dayPhase = "tribunal";
    const pending = identifyDeaths(hit.state);
    pending.dayKilledPlayerIds = ["target"];
    expect(announcementChoices(pending, players).map(n => n.kind)).toEqual(["tribunal-death"]);
    expect(reconcileChronicle(pending, players, hit.state).chronicle).toEqual([]);
    const finalized = finalizeDeaths(pending, ["target"]);
    const published = reconcileChronicle(finalized, players, pending);
    expect(published.chronicle.map(n => n.kind)).toEqual(["tribunal-death"]);
  });

  it.each(["t03", "t07"] as const)("auto-publishes %s Tribunal assassination immediately without duplicating on finalization", role => {
    const hit = attack("individual", false, role);
    hit.state.gameCyclePhase = "day";
    hit.state.dayPhase = "tribunal";
    const pending = identifyDeaths(hit.state);
    const published = reconcileChronicle(pending, players, hit.state);
    expect(published.chronicle.map(n => n.kind)).toEqual(["tribunal-death"]);
    const retracted = { ...published, chronicle: [] };
    const finalized = finalizeDeaths(retracted, ["target"]);
    expect(reconcileChronicle(finalized, players, retracted).chronicle).toEqual([]);
    const corrected = reconcileDeaths(revertAttackEvent(published, hit.attack.id));
    expect(reconcileChronicle(corrected, players, published).chronicle).toEqual([]);
  });

  it("keeps direct manual Perma-Kill during Tribunal as a manual publish choice", () => {
    const hit = attack("permanent", false, "manual");
    hit.state.gameCyclePhase = "day";
    hit.state.dayPhase = "tribunal";
    const finalized = finalizeDeaths(hit.state, ["target"]);
    expect(announcementChoices(finalized, players).map(n => n.kind)).toEqual(["tribunal-death"]);
    expect(reconcileChronicle(finalized, players, hit.state).chronicle).toEqual([]);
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
    expect(reconcileChronicle(s, [], s).chronicle).toEqual([]);
  });

  it("counts only published losses for this phase and cycle, beyond the visible headlines", () => {
    const entry = (kind: Notice["kind"], id: string): Notice => ({ kind, cycle: 2, id, name: "Alex" });
    const losses = [entry("dawn", "a"), entry("death", "b"), entry("execution", "c")];
    const entries = [...losses, ...Array.from({ length: 9 }, (_, i) => entry("arrival", String(i)))];
    expect(publicAtmosphere(entries, "night", 2)).toBeUndefined();
    expect(publicAtmosphere(entries, "day", 2)).toBe("heavy");
    expect(publicAtmosphere(entries, "tribunal", 2)).toBe("somber");
    expect(publicAtmosphere(entries, "day", 3)).toBe("clear");
    expect(publicAtmosphere(entries, "tribunal", 3)).toBeUndefined();
    expect(publicAtmosphere(entries.slice(1), "day", 2)).toBe("somber");
    expect(publicAtmosphere(entries.slice(2), "day", 2)).toBe("clear");
    expect(publicAtmosphere([...entries, entry("execution", "d"), entry("execution", "e")], "tribunal", 2)).toBe("severe");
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

it("publishes a Day Red X only at permanent confirmation, once, and reconciles corrections", () => {
  const before = attack("individual");
  before.state.gameCyclePhase = "day";
  before.state.dayPhase = "day";
  const pending = identifyDeaths(before.state);
  expect(reconcileChronicle(pending, players, before.state).chronicle).toEqual([]);
  const confirmed = finalizeDeaths(pending, ["target"]);
  confirmed.gameCyclePhase = "tribunal";
  confirmed.dayPhase = "tribunal";
  const published = reconcileChronicle(confirmed, players, pending);
  expect(published.chronicle.map(n => n.kind)).toEqual(["death"]);
  const recovered = decodeGMCheckpoint(encodeGMCheckpoint(published))!;
  expect(reconcileChronicle(recovered, players, recovered).chronicle).toHaveLength(1);
  const corrected = reconcileDeaths(revertAttackEvent(recovered, before.attack.id));
  expect(reconcileChronicle(corrected, players, recovered).chronicle).toEqual([]);
});
