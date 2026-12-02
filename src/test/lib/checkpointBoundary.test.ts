import { expect, it } from "vitest";
import { isCheckpointEnvelope } from "../../../server/lan/checkpoint-envelope.mjs";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { finishParanoidAction, planParanoidAction } from "@/lib/gameplayActions";
import { applyAttack } from "@/lib/attackState";
import { collectDeadPower, finalizeDeaths } from "@/lib/deathLifecycle";

function checkpoint() {
  const game = createGMGameState(); game.roleAssignments = { actor: "v10", target: "v01", collector: "t05" };
  const action = planParanoidAction(game, { actorId: "actor", targetId: "target", poisoned: false, randomTargetIds: [] })!;
  const hit = applyAttack(game, { id: action.id, attackKind: "individual", targetId: "target", selectedTargetId: "target",
    source: { kind: "player", playerId: "actor", powerId: action.power.id, mechanicalRole: "v10", label: "v10" },
    blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] });
  return encodeGMCheckpoint(collectDeadPower(finalizeDeaths(finishParanoidAction(hit.state, action, []), ["target"]), "collector", "target", "v01"));
}

it("keeps semantic gameplay validation in the application while storage preserves opaque state", () => {
  const valid = checkpoint();
  expect(isCheckpointEnvelope(valid)).toBe(true);
  expect(decodeGMCheckpoint(valid)).not.toBeNull();
  // Each case was previously also enforced by a duplicated backend gameplay validator.
  for (const mutate of [
    (wire: ReturnType<typeof draft>) => { wire.state.gameplay.attacks.events[0].dependencyIds = ["future"]; },
    (wire: ReturnType<typeof draft>) => { wire.state.gameplay.attacks.events.push(wire.state.gameplay.attacks.events[0]); },
    (wire: ReturnType<typeof draft>) => { wire.state.gameplay.attacks.events[0].attackKind = "unknown"; },
    (wire: ReturnType<typeof draft>) => { wire.state.gameplay.deaths.records = []; },
    (wire: ReturnType<typeof draft>) => { wire.state.gameplay.deaths.records.push(wire.state.gameplay.deaths.records[0]); },
    (wire: ReturnType<typeof draft>) => { wire.state.gameplay.deaths.consequences[0].deathIds = ["missing"]; },
    (wire: ReturnType<typeof draft>) => { wire.state.gameplay.deaths.consequences[0].mutations[0].field = "permanentlyDead"; },
    (wire: ReturnType<typeof draft>) => { wire.state.gameplay.actions[0].power.lifeId = ""; },
    (wire: ReturnType<typeof draft>) => { wire.state.gameplay.actions[0].cycleId = "other"; },
    (wire: ReturnType<typeof draft>) => { wire.state.gameplay.actions[0].use.after = 2; },
    (wire: ReturnType<typeof draft>) => { wire.state.gameplay.actions.push(wire.state.gameplay.actions[0]); },
    (wire: ReturnType<typeof draft>) => { wire.state.roleAssignments.actor = "future_role"; },
    (wire: ReturnType<typeof draft>) => { wire.state.playerEffects.actor = ["future_votes_triple"]; },
  ]) {
    const wire = draft(); mutate(wire);
    expect(isCheckpointEnvelope(wire)).toBe(true);
    expect(decodeGMCheckpoint(wire)).toBeNull();
  }
  function draft() {
    return structuredClone(valid) as {
      state: { roleAssignments: Record<string, string>; playerEffects: Record<string, string[]>; gameplay: {
        attacks: { events: { dependencyIds?: string[]; attackKind: string }[] };
        deaths: { records: object[]; consequences: { deathIds: string[]; mutations: { field: string }[] }[] };
        actions: { power: { lifeId: string }; cycleId: string; use: { after: number } }[];
      } };
    };
  }
});

it("leaves old and future gameplay compatibility decisions to the app", () => {
  for (const version of [1, 2, 3, 4, 6, 42]) {
    const wire = { version, state: { futureRole: "future_role", effects: ["future_votes_triple"], newCharge: 3 } };
    expect(isCheckpointEnvelope(wire)).toBe(true);
    expect(decodeGMCheckpoint(wire)).toBeNull();
  }
});

it("rejects malformed, unsafe, cyclic, oversized and excessively nested storage envelopes", () => {
  const cyclic: Record<string, unknown> = {}; cyclic.self = cyclic;
  let nested: object = {}; for (let i = 0; i < 70; i++) nested = { child: nested };
  for (const wire of [null, {}, { version: "5", state: {} }, { version: 0, state: {} }, { version: 1.5, state: {} },
    { version: Number.MAX_SAFE_INTEGER + 1, state: {} }, { version: 5, state: [] }, { version: 5, state: null },
    { version: 5, state: {}, extra: true }, { version: 5, state: { value: NaN } }, { version: 5, state: { missing: undefined } },
    { version: 5, state: cyclic }, { version: 5, state: nested }, { version: 5, state: new Date() },
    { version: 5, state: { text: "x".repeat(750000) } },
    JSON.parse('{"version":5,"state":{"__proto__":{"polluted":true}}}'),
  ]) expect(isCheckpointEnvelope(wire)).toBe(false);
});
