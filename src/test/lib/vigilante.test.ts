import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { applyAttack, revertAttackEvent, saveAttacks, sealAttackCommand } from "@/lib/attackState";
import { finalizeDeaths, returnFromDeath, reconcileDeaths } from "@/lib/deathLifecycle";
import { hasCurrentNightDeath, resolveVigilanteTarget, vigilanteEligible, vigilanteTurnReady } from "@/lib/vigilante";
import { startGameplayCycle } from "@/lib/gameplayActions";
import { contextualIntents } from "@/lib/contextualActions";
import { applyPhoneCommand, getPhoneParticipants, getPhoneView, reconcilePhoneSession, type PhoneSession, type PhoneWorld } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { BEGINNER_ROLE_SET, LIMITED_USE_ROLES, ROLES } from "@/lib/roles";
import { localizeNightScripts } from "@/lib/nightScript";
import { RULEBOOK_CHARACTERS, RULEBOOK_NIGHT_SCRIPT } from "@/lib/i18n/rulebookContent";
import { getRoleLabel } from "@/lib/i18n";
import { getRulebookSkinOptions, resolveRoleImage } from "@/lib/skinPacks";
import { getRulebookHtml } from "@/lib/rulebook";

function game() {
  const state = createGMGameState();
  state.roleAssignments = { source: "v32", chosen: "v02", other: "e01", extra: "t11" };
  state.nightNumber = 2; state.gameplay.cycle.nightNumber = 2;
  return state;
}
const attack = (state: GMGameState, role = "e01", options = {}) => applyAttack(state, {
  attackKind: role === "e01" ? "group-hunt" : "individual", source: { kind: "player", playerId: "other", powerId: role, mechanicalRole: role, label: role },
  targetId: "chosen", selectedTargetId: "chosen", blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [], ...options,
});
const source = { kind: "player" as const, playerId: "source", powerId: "source", mechanicalRole: "v32", label: "v32" };
const roster = ["source", "chosen", "other", "extra"].map((id, seat_position) => ({ id, seat_position, dead: false }));
const session: PhoneSession = { id: "activation", lineKey: "2:normal:v32", mode: PHONE_MODE.VIGILANTE_ASSASSINATION,
  sourcePlayerId: "source", participantIds: ["source"], votes: {}, sequences: {} };
const world = (): PhoneWorld => ({ vigilanteReadyPlayerIds: ["source"], nightNumber: 2, packBlocked: false,
  players: roster.map(player => ({ ...player, name: player.id, abilityRole: player.id === "source" ? "v32" : "v02",
    canWake: true, redX: false, evil: false, mime: false, werewolfTurned: false, powerless: false })) });

describe("Vigilante night condition and ordinary attack lifecycle", () => {
  it("counts all successful night sources, pending Red X and permanent deaths without finalizing early", () => {
    for (const role of ["e01", "s02", "t11", "manual"]) {
      const { state } = attack(game(), role);
      expect(vigilanteEligible(state), role).toBe(false);
      expect(state.permanentlyDead.size).toBe(0);
      expect(hasCurrentNightDeath(finalizeDeaths(state, ["chosen"]))).toBe(true);
    }
  });
  it("allows prevented, immune, saved and corrected attacks; an independent remaining attack still blocks", () => {
    for (const options of [{ blocked: true }, { intrinsicProtection: true }]) expect(vigilanteEligible(attack(game(), "e01", options).state)).toBe(true);
    const hit = attack(game());
    const saved = saveAttacks(hit.state, "chosen", { ...source, mechanicalRole: "e03" });
    expect(vigilanteEligible(saved)).toBe(true);
    expect(vigilanteEligible(revertAttackEvent(hit.state, hit.attack.id))).toBe(true);
    const independent = attack(hit.state, "s02");
    expect(vigilanteEligible(revertAttackEvent(independent.state, hit.attack.id))).toBe(false);
  });
  it("retains real death after legitimate return but permits erroneous-death correction", () => {
    const hit = attack(game());
    const finalized = finalizeDeaths(hit.state, ["chosen"]);
    expect(vigilanteEligible(returnFromDeath(finalized, "chosen"))).toBe(false);
    expect(vigilanteEligible(reconcileDeaths(revertAttackEvent(finalized, hit.attack.id)))).toBe(true);
  });
  it("ignores prior-night, Day and Tribunal deaths on a separate eligible night", () => {
    for (const phase of ["night", "day", "tribunal"] as const) {
      let state = game(); state.gameCyclePhase = phase;
      state = finalizeDeaths(attack(state).state, ["chosen"]);
      state.nightNumber = 3; state.gameCyclePhase = "night";
      state.gameplay = startGameplayCycle(state.gameplay, 3);
      expect(vigilanteEligible(state)).toBe(true);
    }
  });
  it("resolves one different poisoned victim once and retains selected/actual targets through checkpoint and correction", () => {
    expect(resolveVigilanteTarget(roster, "source", "chosen", false, () => 0)).toBe("chosen");
    const targetId = resolveVigilanteTarget(roster, "source", "chosen", true, () => 0)!;
    expect(targetId).toBe("other");
    expect(resolveVigilanteTarget(roster.slice(0, 2), "source", "chosen", true, () => 0)).toBeNull();
    const before = game();
    const hit = applyAttack(before, { attackKind: "individual", source, targetId, selectedTargetId: "chosen", blocked: false,
      intrinsicProtection: false, bypassProtection: false, observations: [] });
    hit.state.phoneSessions[session.mode + ":source"] = { ...session, completed: true, pendingTargetPlayerId: "chosen", resolvedTargetPlayerIds: [targetId] };
    const restored = decodeGMCheckpoint(encodeGMCheckpoint(sealAttackCommand(before, hit.state)))!;
    expect(restored).not.toBeNull();
    expect(restored.gameplay.attacks.events.filter(event => event.kind === "attack")).toHaveLength(1);
    expect(restored.gameplay.attacks.events.find(event => event.kind === "attack")).toMatchObject({ targetId: "other", selectedTargetId: "chosen", source: { label: "v32" } });
    expect(restored.killSources.other).toBe("v32");
    expect(restored.phoneSessions[session.mode + ":source"].resolvedTargetPlayerIds).toEqual(["other"]);
    expect(restored.gameLogEvents[0]).toMatchObject({ source: "v32", attackOutcome: "successful" });
    expect(revertAttackEvent(restored, hit.attack.id).playerStatuses.other).toBe("alive");
    restored.phoneSessions[session.mode + ":source"].resolvedTargetPlayerIds = ["missing-player"];
    expect(decodeGMCheckpoint(encodeGMCheckpoint(restored))).toBeNull();
  });
  it("uses ordinary immunity/protection without rerolling the selected random victim", () => {
    const state = game(); state.playerEffects.other = new Set(["immunity_full"]);
    const targetId = resolveVigilanteTarget(roster, "source", "chosen", true, () => 0)!;
    const hit = applyAttack(state, { attackKind: "individual", source, targetId, selectedTargetId: "chosen", blocked: false,
      intrinsicProtection: false, bypassProtection: false, observations: [] });
    expect(hit.state.playerStatuses.other).toBe("alive");
    expect(hit.state.gameplay.attacks.events.filter(event => event.kind === "attack")).toHaveLength(1);
  });
});

describe("Vigilante script, phone and catalogue", () => {
  it("registers a repeatable non-Beginner Villager and final character call in all languages", () => {
    expect(ROLES.v32.category).toBe("v"); expect(BEGINNER_ROLE_SET.has("v32")).toBe(false);
    expect(LIMITED_USE_ROLES).not.toContain("v32");
    for (const language of ["en", "pt", "fr"] as const) {
      expect(getRoleLabel("v32", language)).toBe({ en: "Vigilante", pt: "Justiceira", fr: "Justicière" }[language]);
      expect(getRulebookHtml(language, "v32")).toContain(RULEBOOK_CHARACTERS.v32.details[0].description[language]);
      expect(getRulebookSkinOptions("v32", language)).toEqual([]); // No picker is needed for a single supplied card.
      expect(resolveRoleImage("v32", { skinPackId: "thiercelieux", seasonalEnabled: true }).src).toBe(ROLES.v32.image);
      expect(localizeNightScripts(language).firstNight.some(line => line.requires?.includes("v32"))).toBe(false);
      expect(RULEBOOK_NIGHT_SCRIPT.firstNight.some(line => line.refs.some(ref => String(ref) === "v32"))).toBe(false);
      for (const phase of ["normalNight"] as const) {
        const digital = localizeNightScripts(language)[phase].filter(line => line.requires?.length);
        expect(digital[digital.length - 1]?.requires).toEqual(["v32"]);
        const analog = RULEBOOK_NIGHT_SCRIPT[phase].filter(line => !line.refs.some(ref => ref === "general") && line.id !== "normal-v07.2");
        expect(analog[analog.length - 1]?.refs).toEqual(["v32"]);
      }
    }
  });
  it("preserves the death-free setup night and begins eligibility on Night 2", () => {
    const state = game(); state.nightNumber = 1;
    expect(vigilanteEligible(state)).toBe(false);
    state.nightNumber = 2; expect(vigilanteEligible(state)).toBe(true);
  });
  it("waits for the current preceding lines, including copies, while preserving Mime's earlier position", () => {
    const state = game();
    const lines = [{ key: "2:normal:earlier", requires: ["e01"], participantIds: ["other"] },
      { key: session.lineKey, requires: ["v32"], participantIds: ["source"] },
      { key: "2:normal:later", requires: ["v02"], participantIds: ["extra"] }];
    expect(vigilanteTurnReady(state, lines, "source")).toBe(false);
    state.completedScriptLineKeys.add(lines[0].key);
    expect(vigilanteTurnReady(state, lines, "source")).toBe(true);
    state.nightNumber = 3; expect(vigilanteTurnReady(state, lines, "source")).toBe(false);
  });
  it("withholds premature phone delivery, permits decline under poison, and never exposes the actual victim", () => {
    const w = world(); w.vigilanteReadyPlayerIds = [];
    expect(getPhoneParticipants(session.mode, "source", w)).toEqual([]);
    expect(reconcilePhoneSession(session, w)).toBeNull();
    w.vigilanteReadyPlayerIds = ["source"]; w.players[0].actingPoisoned = true;
    const result = applyPhoneCommand(session, "source", { id: "decline", sessionId: session.id, sequence: 1, type: "ignore" }, w);
    expect(result.completedSession?.ignored).toBe(true); expect(result.action).toBeUndefined();
    const completed = { ...session, completed: true, resolvedTargetPlayerIds: ["other"], pendingTargetPlayerId: "chosen" };
    expect(getPhoneView(completed, "source", w)).not.toHaveProperty("resolvedTargetPlayerIds");
    w.vigilanteReadyPlayerIds = []; expect(reconcilePhoneSession(completed, w)).toEqual(completed);
    expect(applyPhoneCommand(completed, "source", { id: "retry", sessionId: session.id, sequence: 2, type: "confirm", targetPlayerId: "extra" }, w).action).toBeUndefined();
  });
  it("offers attributed manual sources without spending Doomsayer charges", () => {
    const state = game(); state.gameCyclePhase = "day";
    const w = world(); w.players[3].abilityRole = "t11";
    expect(contextualIntents(state, w, "chosen")).toContainEqual(expect.objectContaining({ role: "t11", category: "kill", action: "role-t11" }));
    expect(state.travellerUses).toEqual({});
    state.gameCyclePhase = "night";
    expect(contextualIntents(state, w, "chosen")).toContainEqual(expect.objectContaining({ role: "v32", category: "kill", action: "role-v32" }));
  });
});
