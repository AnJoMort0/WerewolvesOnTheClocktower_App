import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { applyAttack, revertAttackEvent, saveAttacks, sealAttackCommand, syncAttackProtection } from "@/lib/attackState";
import { replayAttacks, type AttackKind, type AttackSource } from "@/lib/attackResolution";
import type { StatusEffect } from "@/lib/effects";

const source = (label = "e01", playerId: string | null = null): AttackSource => ({
  kind: playerId ? "player" : "pack", playerId, label, mechanicalRole: label, powerId: playerId ?? "pack",
});
function game(shields: StatusEffect[] = []) {
  const state = createGMGameState();
  state.roleAssignments = { victim: "v01", hunter: "v08", white: "s02", shaman: "e03" };
  state.playerEffects.victim = new Set(shields);
  return state;
}
function hit(state: GMGameState, kind: AttackKind = "group-hunt", actor = source(), extra: Partial<Parameters<typeof applyAttack>[1]> = {}) {
  return applyAttack(state, { attackKind: kind, source: actor, targetId: "victim", selectedTargetId: "victim", blocked: false,
    intrinsicProtection: false, bypassProtection: kind === "override", observations: [{ playerId: "victim", effect: "targeted" }], ...extra });
}
const result = (state: GMGameState) => replayAttacks(state.gameplay.attacks);

describe("independent attacks and protection", () => {
  it("does not discard a restored one-time shield when an unrelated later protection changes", () => {
    const first = hit(game(["immunity_onetime"]));
    first.state.playerEffects.victim.add("immunity_full");
    let state = syncAttackProtection(first.state);
    state = revertAttackEvent(state, first.attack.id);
    expect(state.playerEffects.victim.has("immunity_onetime")).toBe(true);
    state.playerEffects.victim.delete("immunity_full");
    state = syncAttackProtection(state);
    expect(state.playerEffects.victim.has("immunity_onetime")).toBe(true);
    expect(hit(state).state.playerStatuses.victim).toBe("alive");
  });
  it("retains pack, Hunter and White Werewolf as independent successful sources", () => {
    let state = hit(game()).state;
    state = hit(state, "individual", source("v08", "hunter")).state;
    state = hit(state, "individual", source("s02", "white")).state;
    expect(result(state).successful.map(a => a.source.label)).toEqual(["e01", "v08", "s02"]);
    const [pack, hunter] = result(state).successful;
    state = revertAttackEvent(state, hunter.id);
    expect(state.playerStatuses.victim).toBe("dead-this-night");
    expect(result(state).successful.map(a => a.source.label)).toEqual(["e01", "s02"]);
    state = revertAttackEvent(state, pack.id);
    expect(state.playerStatuses.victim).toBe("dead-this-night");
  });

  it("records prevented attempts and deterministically replays later attacks when the first consuming attempt is corrected", () => {
    const first = hit(game(["immunity_onetime"]));
    const second = hit(first.state);
    expect(second.attack.id).not.toBe(first.attack.id);
    expect(result(second.state).outcomes).toMatchObject({ [first.attack.id]: "prevented", [second.attack.id]: "successful" });
    const corrected = revertAttackEvent(second.state, first.attack.id);
    expect(result(corrected).outcomes[second.attack.id]).toBe("prevented");
    expect(corrected.playerStatuses.victim).toBe("alive");
    expect(corrected.playerEffects.victim.has("immunity_onetime")).toBe(false);
    expect(corrected.nightTargetedPlayerIds.has("victim")).toBe(true);
    const allCorrected = revertAttackEvent(corrected, second.attack.id);
    expect(allCorrected.playerEffects.victim.has("immunity_onetime")).toBe(true);
    expect(allCorrected.nightTargetedPlayerIds.has("victim")).toBe(false);
  });

  it.each<StatusEffect>(["immunity_full", "immunity_cupid", "immunity_werewolf"])("%s precedes overlapping one-time immunity", shield => {
    const resolved = hit(game([shield, "immunity_onetime"]));
    expect(result(resolved.state).outcomes[resolved.attack.id]).toBe("prevented");
    expect(resolved.state.playerEffects.victim.has("immunity_onetime")).toBe(true);
  });

  it.each<AttackKind>(["individual", "fire", "tetanus", "suicide", "manual", "execution", "permanent"])(
    "Werewolf-only protection does not cover %s even when the actor is a Werewolf", kind => {
      const resolved = hit(game(["immunity_werewolf"]), kind, source("s02", "white"));
      expect(result(resolved.state).outcomes[resolved.attack.id]).toBe("successful");
    });

  it.each<AttackKind>(["fire", "tetanus", "suicide", "manual", "execution", "permanent"])(
    "full/Cupid/one-time protection covers %s with the same consumption contract", kind => {
      for (const shield of ["immunity_full", "immunity_cupid", "immunity_onetime"] as const) {
        const resolved = hit(game([shield]), kind);
        expect(resolved.state.playerStatuses.victim).toBe("alive");
        expect(resolved.state.playerEffects.victim.has(shield)).toBe(shield !== "immunity_onetime");
      }
    });

  it("Manual Kill respects protection while deliberate Override bypasses it without spending it", () => {
    expect(hit(game(["immunity_full"]), "manual").state.playerStatuses.victim).toBe("alive");
    const resolved = hit(game(["immunity_full", "immunity_onetime"]), "override");
    expect(resolved.state.playerStatuses.victim).toBe("dead-this-night");
    expect(resolved.state.playerEffects.victim.has("immunity_onetime")).toBe(true);
  });

  it("execution bypass depends on supplied physical nomination/vote context, not role presence", () => {
    const state = game(["immunity_execution", "immunity_full"]);
    state.roleAssignments.victim = "m01";
    state.roleAssignments.red = "v08b";
    expect(hit(state, "execution").state.playerStatuses.victim).toBe("alive");
    expect(hit(state, "execution", source("executado"), { bypassProtection: true }).state.playerStatuses.victim).toBe("dead-this-night");
  });

  it("intrinsic Little Red/Witch protection preserves a one-time shield", () => {
    const resolved = hit(game(["immunity_onetime"]), "group-hunt", source(), { intrinsicProtection: true });
    expect(resolved.state.playerStatuses.victim).toBe("alive");
    expect(resolved.state.playerEffects.victim.has("immunity_onetime")).toBe(true);
  });

  it("late one-time protection saves one contribution; late full protection saves all without killing after expiry", () => {
    let state = hit(hit(game()).state, "individual", source("v08", "hunter")).state;
    state.playerEffects.victim.add("immunity_onetime");
    state = syncAttackProtection(state);
    expect(result(state).successful).toHaveLength(1);
    expect(state.playerStatuses.victim).toBe("dead-this-night");
    state.playerEffects.victim.add("immunity_full");
    state = syncAttackProtection(state);
    expect(result(state).successful).toHaveLength(0);
    state.playerEffects.victim.delete("immunity_full");
    state = syncAttackProtection(state);
    expect(state.playerStatuses.victim).toBe("alive");
    expect(hit(state).state.playerStatuses.victim).toBe("dead-this-night");
  });

  it("Shaman saves all prior successes, preserves attempted observations/Tetanus, and a later attack kills again", () => {
    let state = hit(hit(game()).state, "individual", source("v08", "hunter")).state;
    state.playerEffects.victim.add("tetanus");
    state = saveAttacks(state, "victim", source("e03", "shaman"));
    expect(state.playerStatuses.victim).toBe("alive");
    expect(Object.values(result(state).outcomes)).toEqual(["saved", "saved"]);
    expect(state.playerEffects.victim.has("tetanus")).toBe(true);
    expect(state.nightTargetedPlayerIds.has("victim")).toBe(true);
    state = hit(state, "individual", source("s02", "white")).state;
    expect(result(state).successful.map(a => a.source.label)).toEqual(["s02"]);
  });

  it("Shaman cannot heal the resolved delayed Tetanus attack", () => {
    const state = hit(game(), "tetanus").state;
    expect(saveAttacks(state, "victim", source("e03", "shaman")).playerStatuses.victim).toBe("dead-this-night");
  });

  it("Servant save survives prevention of its separate suicidal attack", () => {
    let state = hit(game()).state;
    state.playerEffects.servant = new Set(["immunity_full"]);
    state = saveAttacks(state, "victim", source("l06", "servant"));
    const suicide = hit(state, "suicide", source("l06", "servant"), { targetId: "servant" });
    expect(suicide.state.playerStatuses).toMatchObject({ victim: "alive", servant: "alive" });
    expect(result(suicide.state).outcomes[suicide.attack.id]).toBe("prevented");
  });

  it("saving the attacked Lover cancels only its dependent suicide and returns the partner's shield", () => {
    const attacked = hit(game());
    attacked.state.playerEffects.lover = new Set(["immunity_onetime"]);
    const suicide = hit(attacked.state, "suicide", source("s01-suicide"), { targetId: "lover", dependencyIds: [attacked.attack.id] });
    let state = saveAttacks(suicide.state, "victim", source("e03", "shaman"));
    expect(state.playerStatuses.lover).toBe("alive");
    expect(state.playerEffects.lover.has("immunity_onetime")).toBe(true);
    state = hit(state, "individual", source("v10", "paranoid"), { targetId: "lover" }).state;
    expect(state.playerEffects.lover.has("immunity_onetime")).toBe(false);
    state = hit(state, "individual", source("v10", "paranoid"), { targetId: "lover" }).state;
    expect(revertAttackEvent(state, attacked.attack.id).playerStatuses.lover).toBe("dead-this-night");
  });

  it("corrects use and logs once after refresh while preserving an independent random resolution", () => {
    const before = game();
    before.roleAssignments.paranoid = "v10";
    const first = hit(before, "individual", source("v10", "paranoid"), { selectedTargetId: "chosen" });
    first.state.paranoidCharges = 1;
    let state = sealAttackCommand(before, first.state);
    const second = hit(state, "individual", source("v10", "paranoid"), { selectedTargetId: "chosen2" });
    second.state.paranoidCharges = 2;
    state = sealAttackCommand(state, second.state);
    const restored = decodeGMCheckpoint(JSON.parse(JSON.stringify(encodeGMCheckpoint(state))))!;
    const corrected = revertAttackEvent(restored, first.attack.id);
    expect(corrected.paranoidCharges).toBe(1);
    expect(corrected.gameLogEvents.map(log => log.actionId)).toEqual([second.attack.id]);
    expect(result(corrected).successful[0].selectedTargetId).toBe("chosen2");
    expect(revertAttackEvent(corrected, first.attack.id)).toBe(corrected);
  });

  it("does not revive finalized deaths or perform historical rollback through attempt correction", () => {
    const resolved = hit(game());
    resolved.state.permanentlyDead.add("victim");
    resolved.state.playerStatuses.victim = "dead";
    expect(() => revertAttackEvent(resolved.state, resolved.attack.id)).toThrow("Finalized death");
    expect(syncAttackProtection(resolved.state).playerStatuses.victim).toBe("dead");
  });
});
