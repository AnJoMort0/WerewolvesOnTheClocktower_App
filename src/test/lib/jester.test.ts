import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { applyAttack, revertAttackEvent, sealAttackCommand } from "@/lib/attackState";
import { finalizeDeaths, reconcileDeaths, returnFromDeath } from "@/lib/deathLifecycle";
import { startGameplayCycle } from "@/lib/gameplayActions";
import { canMarkJesterVotes, clearJesterVotes, jesterTargetPools, jesterTargets, planJesterAssassination, setJesterVote } from "@/lib/jester";
import { applyPhoneCommand, getPhoneParticipants, getPhoneView, reconcilePhoneSession, type PhoneSession, type PhoneWorld } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { applySourceEffect, effectSource, expireSourceEffects } from "@/lib/sourceEffects";
import { BEGINNER_ROLE_SET, EVIL_ROLES, LIMITED_USE_ROLES, WEREWOLF_ROLES } from "@/lib/roles";
import { getRoleTeam, ROLE_DISPLAY_ORDER } from "@/lib/rolePresentation";
import { RULEBOOK_CHARACTERS, RULEBOOK_NIGHT_SCRIPT } from "@/lib/i18n/rulebookContent";
import { localizeNightScripts } from "@/lib/nightScript";
import { getRulebookSkinOptions } from "@/lib/skinPacks";
import { hasCurrentNightDeath } from "@/lib/vigilante";
import { contextualIntents } from "@/lib/contextualActions";
import { resolveKillerCard } from "@/lib/killerCard";
import { announcementChoices } from "@/lib/chronicle";
import { revertPhoneAction } from "@/lib/phoneActionCorrection";

const roster = ["jester", "voter", "accuser", "other", "witch"].map((id, seat_position) => ({ id, name: id, seat_position }));
function game() {
  const state = createGMGameState();
  state.roleAssignments = { jester: "m09", voter: "v02", accuser: "v14", other: "e01", witch: "e02" };
  state.gameCyclePhase = "tribunal";
  return state;
}
function kill(state: GMGameState, execution = true) {
  const result = applyAttack(state, { attackKind: execution ? "execution" : "individual",
    source: { kind: "manual", playerId: null, mechanicalRole: "manual", label: execution ? "executado" : "manual", powerId: "manual" },
    targetId: "jester", selectedTargetId: "jester", blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] });
  return { state: finalizeDeaths(result.state, ["jester"]), attack: result.attack };
}
function execution() {
  return kill(setJesterVote(setJesterVote(game(), "voter", true), "accuser", true)).state;
}
function night(state = execution()) {
  return { ...state, nightNumber: 2, gameCyclePhase: "night" as const, gameplay: startGameplayCycle(state.gameplay, 2) };
}
const session: PhoneSession = { id: "jester-session", lineKey: "2:jester", mode: PHONE_MODE.JESTER_ASSASSINATION,
  sourcePlayerId: "jester", participantIds: ["jester"], votes: {}, sequences: {} };
function world(state: GMGameState = night()): PhoneWorld {
  return { nightNumber: state.nightNumber, packBlocked: false, jesterTargetsBySource: jesterTargetPools(state, roster),
    jesterExecutionIdsBySource: { jester: state.jesterExecutions[0]?.deathId },
    players: roster.map(p => ({ ...p, abilityRole: state.roleAssignments[p.id], dead: state.permanentlyDead.has(p.id), canWake: !state.permanentlyDead.has(p.id),
      redX: false, evil: false, mime: false, werewolfTurned: false, powerless: false })) };
}
function attack(state: GMGameState, selected = "voter", random = () => 0) {
  const plan = planJesterAssassination(state, "jester", selected, session.id, roster, random)!;
  if (!plan.targetId) return plan.state;
  return applyAttack(plan.state, { attackKind: "individual", source: effectSource(plan.state, "jester", "m09"),
    targetId: plan.targetId, selectedTargetId: selected, blocked: false, intrinsicProtection: false, bypassProtection: false,
    deathIds: [plan.deathId], observations: [] }).state;
}

describe("Jester execution authority and lifecycle", () => {
  it("offers daytime tracking before execution, preserves marks through reconciliation/recovery and expires them at dawn", () => {
    const initial = game(); initial.gameCyclePhase = "day";
    expect(canMarkJesterVotes(initial)).toBe(true);
    let marked = reconcileDeaths(setJesterVote(initial, "voter", true));
    expect(marked.playerEffects.voter.has("vote_jester")).toBe(true);
    expect(marked.jesterExecutions).toEqual([]);
    marked = decodeGMCheckpoint(encodeGMCheckpoint(marked))!;
    const executed = kill(marked).state;
    expect(jesterTargetPools(night(executed), roster)).toEqual({ jester: ["voter"] });
    const dawn = clearJesterVotes({ ...night(executed), gameCyclePhase: "day" });
    expect(dawn.playerEffects.voter.has("vote_jester")).toBe(false);
    expect(jesterTargetPools(night(kill(dawn).state), roster)).toEqual({});
    initial.roleAssignments.jester = "v01";
    expect(canMarkJesterVotes(initial)).toBe(false);
  });
  it("activates only after execution, with a fresh manual participant record", () => {
    expect(kill(game(), false).state.jesterExecutions).toEqual([]);
    const state = kill(game()).state;
    expect(state.jesterExecutions).toMatchObject([{ night: 2, resolution: null }]);
    expect(jesterTargetPools(night(state), roster)).toEqual({});
    const registered = execution();
    expect(jesterTargets(registered, registered.jesterExecutions[0])).toEqual(["voter", "accuser"]);
  });
  it("uses ordinary status toggles for voters and a non-voting Accuser, with independent removal", () => {
    let state = execution();
    state = setJesterVote(state, "voter", true);
    expect(jesterTargets(state, state.jesterExecutions[0])).toEqual(["voter", "accuser"]);
    state = setJesterVote(state, "voter", false);
    expect(jesterTargets(state, state.jesterExecutions[0])).toEqual(["accuser"]);
    expect(() => setJesterVote(state, "invented", true)).toThrow();
  });
  it("survives night transitions and strict checkpoint recovery with the original execution identity", () => {
    const state = night(), restored = decodeGMCheckpoint(encodeGMCheckpoint(state))!;
    expect(restored).not.toBeNull();
    expect(jesterTargetPools(restored, roster)).toEqual({ jester: ["voter", "accuser"] });
    expect(restored.jesterExecutions[0].deathId).toBe(state.jesterExecutions[0].deathId);
    const invalid = { ...state, jesterExecutions: [{ ...state.jesterExecutions[0], resolution: { selectedId: "absent", actualId: null, sessionId: "bad", markedPlayerIds: ["absent"] } }] };
    expect(decodeGMCheckpoint(encodeGMCheckpoint(invalid))).toBeNull();
  });
  it("restricts healthy targets, ignores dead participants and does not recur", () => {
    const state = night();
    expect(planJesterAssassination(state, "jester", "other", session.id, roster)).toBeNull();
    expect(planJesterAssassination(state, "jester", "voter", session.id, roster)?.targetId).toBe("voter");
    expect(jesterTargetPools({ ...state, permanentlyDead: new Set(["jester", "voter", "accuser"]) }, roster)).toEqual({});
    expect(jesterTargetPools({ ...state, nightNumber: 3 }, roster)).toEqual({});
    expect(jesterTargets({ ...state, gameCyclePhase: "day" }, state.jesterExecutions[0])).toEqual([]);
  });
  it("cancels before resurrection, and a later execution receives its own new record", () => {
    let state = returnFromDeath(execution(), "jester");
    expect(state.jesterExecutions[0].cancelled).toBe(true);
    expect(jesterTargetPools(night(kill(state, false).state), roster)).toEqual({});
    state = returnFromDeath(kill(state, false).state, "jester");
    state = kill(state).state;
    expect(state.jesterExecutions).toHaveLength(2);
    expect(state.jesterExecutions[1]).toMatchObject({ resolution: null });
    expect(Object.values(clearJesterVotes(state).playerEffects).some(e => e.has("vote_jester"))).toBe(false);
  });
  it("invalidates a reverted execution without granting the ability for another death source", () => {
    const hit = kill(game());
    let state = setJesterVote(hit.state, "voter", true);
    state = reconcileDeaths(revertAttackEvent(state, hit.attack.id));
    expect(state.jesterExecutions[0].cancelled).toBe(true);
    expect(jesterTargetPools(night(kill(state, false).state), roster)).toEqual({});
  });
  it("evaluates remaining Witch poison at Ghost action time, before the Witch's next turn", () => {
    let state = game();
    state.gameCyclePhase = "night";
    state = applySourceEffect(state, { source: effectSource(state, "witch", "e02"), targetId: "jester", effect: "poison", observations: [] });
    state = expireSourceEffects(state, "dawn", 1);
    state.gameCyclePhase = "tribunal";
    state = kill(state).state;
    state = setJesterVote(state, "voter", true);
    state = expireSourceEffects(night(state), "night", 2);
    expect(planJesterAssassination(state, "jester", "voter", session.id, roster, () => 0.5)?.targetId).toBe("other");
    const expired = expireSourceEffects(state, "turn", 2, ["e02"]);
    expect(planJesterAssassination(expired, "jester", "voter", session.id, roster)?.targetId).toBe("voter");
  });
  it("stores one substituted victim and one ordinary protected attack, without rerolls or duplicate use", () => {
    const state = night(); state.poisonTargetsBySource = { witch: "jester" }; state.playerEffects.other = new Set(["immunity_full"]);
    const result = attack(state, "voter", () => 0.5);
    expect(result.jesterExecutions[0].resolution).toMatchObject({ selectedId: "voter", actualId: "other", sessionId: session.id, markedPlayerIds: ["voter", "accuser"] });
    expect(result.playerStatuses.other).toBe("alive");
    expect(result.gameplay.attacks.events.filter(e => e.kind === "attack")).toHaveLength(1);
    expect(planJesterAssassination(result, "jester", "voter", "second-session", roster)).toBeNull();
    expect(decodeGMCheckpoint(encodeGMCheckpoint(result))?.jesterExecutions).toEqual(result.jesterExecutions);
  });
  it("uses the established no-victim shortage rule and still consumes the activation", () => {
    const state = night(); state.poisonTargetsBySource = { witch: "jester" };
    const plan = planJesterAssassination(state, "jester", "voter", session.id, roster.slice(0, 2))!;
    expect(plan.targetId).toBeNull();
    expect(jesterTargetPools(plan.state, roster)).toEqual({});
  });
  it("keeps tracking marks until dawn and never restores a manually removed mark on action correction", () => {
    let state = attack(night());
    state.phoneSessions.jester = { ...session, completed: true, cycleId: state.gameplay.cycle.id,
      jesterExecutionId: state.jesterExecutions[0].deathId, eligibleTargetPlayerIds: ["voter", "accuser"],
      actionIds: state.gameplay.attacks.events.filter(e => e.kind === "attack").map(e => e.id) };
    state = reconcileDeaths(state);
    expect(state.playerEffects.voter.has("vote_jester")).toBe(true);
    state.playerEffects.voter.delete("vote_jester");
    const corrected = revertPhoneAction(state, session.id);
    expect(jesterTargetPools(corrected, roster)).toEqual({ jester: ["accuser"] });
    expect(corrected.playerStatuses.voter).toBe("alive");
    expect(decodeGMCheckpoint(encodeGMCheckpoint(corrected))).not.toBeNull();
    // A later legitimate life/execution must keep its own fresh marks when an
    // earlier action in the same cycle is corrected.
    state = returnFromDeath(state, "jester");
    state = clearJesterVotes(state);
    state.gameCyclePhase = "tribunal";
    state = setJesterVote(kill(state).state, "other", true);
    const later = revertPhoneAction(state, session.id);
    expect(later.playerEffects.other.has("vote_jester")).toBe(true);
    expect(later.playerEffects.voter.has("vote_jester")).toBe(false);
    expect(later.playerEffects.accuser.has("vote_jester")).toBe(false);
  });
  it("retains a new execution's unresolved phone session independently of an earlier resolved or cancelled life", () => {
    let state = clearJesterVotes(returnFromDeath(attack(night()), "jester"));
    state.gameCyclePhase = "tribunal";
    state = kill(state).state;
    const second = state.jesterExecutions[1];
    state = setJesterVote(state, "other", true);
    state = { ...state, nightNumber: 3, gameCyclePhase: "night", gameplay: startGameplayCycle(state.gameplay, 3) };
    const pending = { ...session, id: "second-session", lineKey: "3:jester", jesterExecutionId: second.deathId };
    state.phoneSessions = { jester: pending };
    state = reconcileDeaths(state);
    expect(state.phoneSessions.jester).toEqual(pending);
    expect(jesterTargetPools(state, roster)).toEqual({ jester: ["other"] });
    const w = { ...world(state), jesterExecutionIdsBySource: { jester: second.deathId } };
    expect(reconcilePhoneSession(pending, w)).not.toBeNull();
    expect(reconcilePhoneSession({ ...pending, jesterExecutionId: state.jesterExecutions[0].deathId }, w)).toBeNull();
    expect(jesterTargetPools(state, roster.map(p => ({ ...p, seat_position: p.id === "other" ? null : p.seat_position })))).toEqual({});
  });
  it("keeps the completed assassination after source resurrection and counts it for Vigilante", () => {
    const before = night(), result = attack(before);
    expect(result.permanentlyDead.has("jester")).toBe(true);
    expect(result.killSources.voter).toBe("m09");
    expect(hasCurrentNightDeath(result)).toBe(true);
    expect(returnFromDeath(result, "jester").playerStatuses.voter).toBe("dead-this-night");
    const logged = sealAttackCommand(before, result, id => ({ id, name: id, role: before.roleAssignments[id], effects: [], status: "alive", permanentlyDead: false, poisoned: false, illusion: false }));
    expect(logged.gameLogEvents.some(e => e.source === "m09" && e.attackOutcome === "successful")).toBe(true);
    const dawn = { ...finalizeDeaths(result, ["voter"]), gameCyclePhase: "day" as const };
    expect(announcementChoices(dawn, roster).some(notice => notice.name === "voter" && notice.kind === "dawn")).toBe(true);
  });
});

describe("Jester private phone, catalogue and scripts", () => {
  it("authorizes the executed Ghost and only living execution participants, with no decline", () => {
    const state = night(), w = world(state), scheduled = { ...session, jesterExecutionId: state.jesterExecutions[0].deathId };
    expect(getPhoneParticipants(session.mode, "jester", w)).toEqual(["jester"]);
    const view = getPhoneView(reconcilePhoneSession(scheduled, w)!, "jester", w)!;
    expect(view.players.filter(p => p.selectable).map(p => p.id)).toEqual(["voter", "accuser"]);
    expect(applyPhoneCommand(scheduled, "jester", { id: "decline", sessionId: session.id, sequence: 1, type: "ignore" }, w).completedSession).toBeUndefined();
    expect(applyPhoneCommand(scheduled, "jester", { id: "outside", sessionId: session.id, sequence: 2, type: "confirm", targetPlayerIds: ["other"] }, w).action).toBeUndefined();
    const completed = applyPhoneCommand(scheduled, "jester", { id: "choose", sessionId: session.id, sequence: 3, type: "confirm", targetPlayerIds: ["voter"] }, w);
    expect(completed.action).toMatchObject({ sourcePlayerId: "jester", targetPlayerId: "voter" });
    expect(getPhoneView({ ...completed.completedSession!, resolvedTargetPlayerIds: ["other"] }, "jester", w)).not.toHaveProperty("resolvedTargetPlayerIds");
    expect(reconcilePhoneSession(scheduled, { ...w, jesterTargetsBySource: {} })).toBeNull();
  });
  it("registers an ordinary non-Beginner Evil Being, its source artwork, manual Ghost source and two available skins", () => {
    expect(EVIL_ROLES).toContain("m09"); expect(WEREWOLF_ROLES).not.toContain("m09");
    expect(BEGINNER_ROLE_SET.has("m09")).toBe(false); expect(LIMITED_USE_ROLES).not.toContain("m09");
    expect(getRoleTeam("m09")).toBe("evilBeing");
    expect(ROLE_DISPLAY_ORDER.filter(role => getRoleTeam(role) === "evilBeing" && role.startsWith("m")).slice(-2)).toEqual(["m09", "m11"]);
    expect(RULEBOOK_CHARACTERS.m09.objective).toEqual(RULEBOOK_CHARACTERS.m04.objective);
    expect(contextualIntents(night(), world(), "other")).toContainEqual(expect.objectContaining({ role: "m09", action: "role-m09", category: "kill" }));
    for (const language of ["en", "pt", "fr"] as const) {
      expect(resolveKillerCard("m09", {}, null, language).label).toBe(RULEBOOK_CHARACTERS.m09.name[language]);
      expect(getRulebookSkinOptions("m09", language).some(option => option.value === "thiercelieux")).toBe(true);
      const lines = localizeNightScripts(language).normalNight;
      expect(lines.findIndex(line => line.phoneMode === session.mode)).toBe(lines.findIndex(line => line.phoneMode === PHONE_MODE.SOLDIER_ASSASSINATION) + 1);
      const analog = RULEBOOK_NIGHT_SCRIPT.normalNight;
      expect(analog.findIndex(line => line.id === "normal-m09")).toBe(analog.findIndex(line => line.id === "normal-v09.1") + 1);
    }
  });
});
