import { afterEach, describe, expect, it, vi } from "vitest";
import { assignRoles, BEGINNER_ROLE_SET, INFO_ROLES, isWithinRandomTeamLimit, MIME_COPY_ROLES, ROLES } from "@/lib/roles";
import { getAdventStart, isChristmasSeason } from "@/lib/seasonalCalendar";
import { getActiveSeasonalEvents } from "@/lib/skinPacks";
import { getRoleGroup, getRoleTeam, ROLE_DISPLAY_ORDER } from "@/lib/rolePresentation";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { applySourceEffect, currentApplications, effectSource, expireSourceEffects, revertSourceEffect, sealSourceEffects } from "@/lib/sourceEffects";
import { scheduleSantaGift } from "@/lib/santa";
import { broadAlignment, resolveSantaReveal, resolveShepherdReveal } from "@/lib/characterInformation";
import { applyPhoneCommand, getPhoneParticipants, getPhoneView, phoneInformationInputs, reconcilePhoneInformation, type PhonePlayer, type PhoneSession, type PhoneWorld } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { resetPowerUses, readPowerState } from "@/lib/powerUsage";
import { EMPTY_POWER_STATE } from "@/lib/powerState";
import { getDrunkardReplacementCandidates } from "@/lib/drunkard";
import { gmDisplayEffects } from "@/lib/gmEffectPresentation";
import { hasPoisonedLivingPower, hasPoisonedSecretLover } from "@/lib/gameRules";
import { hasGhostDoubleVote, mediumTribunalInstruction, tribunalEligibility } from "@/lib/tribunal";
import { getScripts } from "@/lib/i18n";
import { revertPhoneAction, sealPhoneActions } from "@/lib/phoneActionCorrection";
import { informationWorld, reconcileCurrentInformation } from "@/lib/informationWorld";
import { observedActors } from "@/lib/observations";
import { contextualIntents } from "@/lib/contextualActions";
import { contextActionPresentation } from "@/lib/actionPresentation";

const player = (id: string, patch: Partial<PhonePlayer> = {}): PhonePlayer => ({ id, name: id, seat_position: 0, dead: false, redX: false,
  abilityRole: "v01", werewolfTurned: false, evil: false, mime: false, canWake: true, powerless: false, ...patch });
const world = (...players: PhonePlayer[]): PhoneWorld => ({ players, nightNumber: 2, packBlocked: false });
const session = (mode: PhoneSession["mode"], sourcePlayerId = "source", count = 1): PhoneSession => ({ id: "session", lineKey: "2:normal:0", mode,
  sourcePlayerId, participantIds: [sourcePlayerId], votes: {}, sequences: {}, targetCount: count, minTargetCount: count, visible: true });
const game = (): GMGameState => { const initial = createGMGameState(); return ({ ...initial, gameplay: { ...initial.gameplay, cycle: { ...initial.gameplay.cycle, nightNumber: 2 } }, nightNumber: 2, roleAssignments: { source: "x01", target: "e01", other: "v17" } }); };

afterEach(() => vi.restoreAllMocks());

describe("Seasonals and shared roster generation", () => {
  it.each([[2022, 10, 27], [2023, 11, 3], [2026, 10, 29], [2028, 11, 3]])("uses movable Advent and inclusive Christmas boundaries in %s", (year, month, date) => {
    const start = new Date(year, month, date), before = new Date(year, month, date - 1);
    expect(getAdventStart(year)).toEqual(start);
    expect(isChristmasSeason(before)).toBe(false);
    expect(isChristmasSeason(start)).toBe(true);
    expect(isChristmasSeason(new Date(year + 1, 0, 6, 23, 59))).toBe(true);
    expect(isChristmasSeason(new Date(year + 1, 0, 7))).toBe(false);
    expect(getActiveSeasonalEvents(start)).toContain("christmas");
  });

  it("keeps category, alignment, copying and Beginner Mode independent", () => {
    expect(ROLES.x01.category).toBe("x"); expect(getRoleGroup("x01")).toBe("seasonal"); expect(getRoleTeam("x01")).toBe("villagers");
    expect(ROLE_DISPLAY_ORDER.indexOf("x01")).toBe(ROLE_DISPLAY_ORDER.indexOf("t10") + 1);
    expect(BEGINNER_ROLE_SET.has("x01")).toBe(false); expect(BEGINNER_ROLE_SET.has("v30")).toBe(false);
    expect(getDrunkardReplacementCandidates()).not.toContain("v30");
    expect(INFO_ROLES).toEqual(expect.arrayContaining(["x01", "v30"]));
    expect(MIME_COPY_ROLES).toEqual(expect.arrayContaining(["x01", "v30"]));
    expect(MIME_COPY_ROLES).not.toContain("v31"); expect(MIME_COPY_ROLES).not.toContain("t10");
    expect(ROLES.x01.image).toBeTruthy(); // Manual pickers use the unfiltered registry all year.
  });

  it("biases active Santa draws without reserving a slot or bypassing balance", () => {
    let seed = 123456;
    vi.spyOn(Math, "random").mockImplementation(() => ((seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32));
    let santa = 0, shepherd = 0;
    for (let i = 0; i < 1200; i++) {
      const roles = assignRoles(8, false, [], false, new Date(2026, 11, 25));
      santa += Number(roles.includes("x01")); shepherd += Number(roles.includes("v30"));
      expect(roles).toHaveLength(8); expect(isWithinRandomTeamLimit(roles, 8)).toBe(true);
      expect(roles.filter(r => r === "e01")).toHaveLength(2);
      expect(assignRoles(8, false, ["x01"], false, new Date(2026, 6, 1))).not.toContain("x01");
    }
    expect(santa).toBeGreaterThan(shepherd * 1.8); expect(santa).toBeLessThan(1100);
  });
});

describe("Santa resolution and scheduled source lifecycle", () => {
  it.each([
    ["village", false, "immunity_full"], ["neutral", false, "immunity_full"], ["werewolves", false, "coal"],
    ["lovers", false, "coal"], ["village", true, "coal"], ["werewolves", true, "immunity_full"],
  ] as const)("resolves current %s objective with poison=%s", (kind, actingPoisoned, effect) => {
    const w = world(player("source", { abilityRole: "x01", actingPoisoned }), player("target", { abilityRole: "e01", effectiveObjective: { ref: { kind }, supporter: false } }));
    expect(resolveSantaReveal("source", "target", w)?.effect).toBe(effect);
  });

  it("classifies Solo supporters and prioritizes illusion over poisoned misinformation", () => {
    const w = world(player("source", { actingPoisoned: true }), player("target", { illusion: true, effectiveObjective: { ref: { kind: "village" }, supporter: false } }));
    expect(resolveSantaReveal("source", "target", w)?.effect).toBe("coal");
    expect(broadAlignment(player("supporter", { effectiveObjective: { ref: { kind: "secretLover", playerId: "lover" }, supporter: true } }))).toBe("solo");
  });

  it("presents automatic Santa outcomes through the shared contextual action catalogue", () => {
    const state = game(), w = world(player("source", { abilityRole: "x01" }), player("target", { evil: true, abilityRole: "e01" }));
    const coal = contextualIntents(state, w, "target").find(a => a.role === "x01")!;
    expect(coal.effect).toBe("coal"); expect(contextActionPresentation(coal, "en").name).toBe("Coal");
    w.players[1].effectiveObjective = { ref: { kind: "neutral" }, supporter: false };
    const gift = contextualIntents(state, w, "target").find(a => a.role === "x01")!;
    expect(gift.effect).toBe("immunity_full"); expect(gift.category).toBe("protection");
    state.playerEffects.source = new Set(["coal"]);
    expect(contextualIntents(state, w, "target").some(a => a.role === "x01")).toBe(false);
  });

  it("has no first-night action, accepts self/red-X/Traveller and rejects permanent death", () => {
    const w = world(player("source", { abilityRole: "x01" }), player("red", { redX: true }), player("traveller", { abilityRole: "t10" }), player("ghost", { dead: true }));
    expect(getPhoneParticipants(PHONE_MODE.SANTA_DELIVER, "source", { ...w, nightNumber: 1 })).toEqual([]);
    for (const id of ["source", "red", "traveller"]) expect(applyPhoneCommand(session(PHONE_MODE.SANTA_DELIVER), "source", { id: id, sessionId: "session", sequence: 1, type: "confirm", targetPlayerId: id }, w).action?.santaReveal).toBeTruthy();
    expect(applyPhoneCommand(session(PHONE_MODE.SANTA_DELIVER), "source", { id: "x", sessionId: "session", sequence: 1, type: "confirm", targetPlayerId: "ghost" }, w).action).toBeUndefined();
    expect(applyPhoneCommand(session(PHONE_MODE.SANTA_DELIVER), "source", { id: "x", sessionId: "session", sequence: 1, type: "ignore" }, w).completedSession).toBeUndefined();
  });

  it("activates only at Dawn, survives source death, and expires even without an available Santa", () => {
    let state = game(); state = scheduleSantaGift(state, "source", { targetPlayerId: "source", effect: "immunity_full" });
    expect(state.playerEffects.source.has("immunity_full")).toBe(false);
    expect(gmDisplayEffects(state, state.roleAssignments, {}, new Set()).source.has("will_immunity_full")).toBe(true);
    state.permanentlyDead.add("source");
    state = expireSourceEffects(state, "dawn", 2); expect(state.playerEffects.source.has("immunity_full")).toBe(true);
    state = { ...state, nightNumber: 3, santaCoalCharges: 2 };
    state = expireSourceEffects(state, "night", 3); expect(state.playerEffects.source.has("immunity_full")).toBe(true);
    state = expireSourceEffects(state, "turn", 3, ["x01"]); expect(state.playerEffects.source.has("immunity_full")).toBe(false);
  });

  it("spends only delivered Coal, refunds correction, and keeps independent immunity", () => {
    const before = game();
    let state = scheduleSantaGift(before, "source", { targetPlayerId: "target", effect: "coal" });
    state = sealSourceEffects(before, state, () => null);
    expect(state.santaCoalCharges).toBe(1); expect(state.playerEffects.target.has("coal")).toBe(false);
    state = expireSourceEffects(state, "dawn", 2); expect(state.playerEffects.target.has("coal")).toBe(true);
    expect(state.playerEffects.target.has("burned")).toBe(false); expect(state.playerStatuses.target).toBeUndefined();
    state = revertSourceEffect(state, state.sourceEffects.applications[0].id);
    expect(state.santaCoalCharges).toBe(0); expect(state.playerEffects.target.has("coal")).toBe(false);
    state = applySourceEffect(state, { source: effectSource(state, "other", "v17"), effect: "immunity_full", targetId: "target", expires: null });
    const independent = state.sourceEffects.applications.slice(-1)[0]!.id;
    state = scheduleSantaGift(state, "source", { targetPlayerId: "target", effect: "immunity_full" });
    const gift = state.sourceEffects.applications.slice(-1)[0]!.id;
    state = expireSourceEffects(state, "dawn", 2); state = revertSourceEffect(state, gift);
    expect(currentApplications(state).some(a => a.id === independent)).toBe(true); expect(state.playerEffects.target.has("immunity_full")).toBe(true);
  });

  it("keeps independent Coal sources and their acquired charges separate", () => {
    let state = game(); state.roleAssignments.copy = "a04"; state.actorCopiedRole = "x01";
    const original = state;
    state = sealSourceEffects(original, scheduleSantaGift(original, "source", { targetPlayerId: "target", effect: "coal" }), () => null);
    const copied = state;
    state = sealSourceEffects(copied, scheduleSantaGift(copied, "copy", { targetPlayerId: "target", effect: "coal" }), () => null);
    state = expireSourceEffects(state, "dawn", 2);
    const first = state.sourceEffects.applications.find(a => a.source.playerId === "source")!;
    state = revertSourceEffect(state, first.id);
    expect(state.playerEffects.target.has("coal")).toBe(true);
    expect(state.santaCoalCharges).toBe(0); expect(state.actorPowerState.santaCoalCharges).toBe(1);
    expect(state.gameplay.attacks.events.some(a => a.kind === "attack")).toBe(false);
  });

  it("restores independent charges on resurrection and preserves Mime's use exception", () => {
    let state = game(); state.santaCoalCharges = 2;
    expect(getPhoneParticipants(PHONE_MODE.SANTA_DELIVER, "source", world(player("source", { abilityRole: "x01", santaCoalCharges: 2 })))).toEqual([]);
    state = resetPowerUses(state, "source", "x01"); expect(state.santaCoalCharges).toBe(0);
    state.roleAssignments.copy = "a04"; state.actorCopiedRole = "x01"; state.actorPowerState.santaCoalCharges = 1;
    state = scheduleSantaGift(state, "copy", { targetPlayerId: "target", effect: "coal" });
    expect(state.actorPowerState.santaCoalCharges).toBe(2); expect(state.santaCoalCharges).toBe(0);
    state.roleAssignments.mime = "a03"; state.mimeMechanicalRole = "x01";
    state = scheduleSantaGift(state, "mime", { targetPlayerId: "target", effect: "coal" }); expect(state.mimePowerState.santaCoalCharges).toBe(0);
  });

  it("corrects the delivered outcome and its own cost without disturbing independent protection or rerolling unrelated results", () => {
    let before = game(); before.roleAssignments.witch = "e02"; before.roleAssignments.target = "v01";
    before = applySourceEffect(before, { source: effectSource(before, "other", "v17"), effect: "immunity_full", targetId: "target", expires: null });
    const base = informationWorld(before, world(...Object.keys(before.roleAssignments).map(id => player(id))));
    const answer = applyPhoneCommand(session(PHONE_MODE.SANTA_DELIVER), "source", { id: "deliver", sessionId: "session", sequence: 1, type: "confirm", targetPlayerId: "target" }, base).completedSession!;
    let resolved = scheduleSantaGift(before, "source", answer.santaReveal!);
    resolved = { ...resolved, phoneSessions: { ...resolved.phoneSessions, santa: answer } };
    resolved = sealPhoneActions(before, sealSourceEffects(before, reconcileCurrentInformation(before, resolved, base), () => null));
    expect(observedActors(resolved).has("source")).toBe(true);
    const poisoned = applySourceEffect(resolved, { source: effectSource(resolved, "witch", "e02"), targetId: "source", effect: "poison" });
    const corrected = reconcileCurrentInformation(resolved, poisoned, base);
    expect(corrected.phoneSessions.santa.santaReveal?.effect).toBe("coal"); expect(corrected.santaCoalCharges).toBe(1);
    expect(corrected.playerEffects.target.has("immunity_full")).toBe(true);
    expect(corrected.playerEffects.target.has("coal")).toBe(false);
    expect(reconcileCurrentInformation(corrected, { ...corrected, angelCharges: 1 }, base).phoneSessions.santa).toEqual(corrected.phoneSessions.santa);
    expect(decodeGMCheckpoint(encodeGMCheckpoint(corrected))).not.toBeNull();
    const reverted = revertPhoneAction(corrected, answer.id);
    expect(reverted.santaCoalCharges).toBe(0); expect(reverted.playerEffects.target.has("immunity_full")).toBe(true);
    expect(reverted.phoneSessions.santa).toBeUndefined();
  });
});

describe("Shepherd selection and stable information", () => {
  it("allows first-night Ghosts and Travellers, repeated pairs, Ignore, and excludes self/duplicates", () => {
    const w = { ...world(player("source", { abilityRole: "v30" }), player("ghost", { dead: true }), player("traveller", { abilityRole: "t10" })), nightNumber: 1 };
    expect(getPhoneParticipants(PHONE_MODE.SHEPHERD_COMPARE, "source", w)).toEqual(["source"]);
    const s = session(PHONE_MODE.SHEPHERD_COMPARE, "source", 2);
    const confirm = (ids: string[]) => applyPhoneCommand(s, "source", { id: "command", sessionId: s.id, sequence: 1, type: "confirm", targetPlayerIds: ids }, w);
    expect(confirm(["ghost", "traveller"]).action?.shepherdReveal).toBeTruthy(); expect(confirm(["ghost", "traveller"]).action?.shepherdReveal).toBeTruthy();
    expect(confirm(["source", "ghost"]).action).toBeUndefined(); expect(confirm(["ghost", "ghost"]).action).toBeUndefined();
    expect(applyPhoneCommand(s, "source", { id: "ignore", sessionId: s.id, sequence: 1, type: "ignore" }, w).completedSession?.ignored).toBe(true);
    expect(getPhoneParticipants(PHONE_MODE.SHEPHERD_COMPARE, "source", world(player("source", { abilityRole: "v30", shepherdCharges: 3 })))).toEqual([]);
  });

  it("compares broad Solo alignments and obeys illusion before poison", () => {
    const w = world(player("source", { abilityRole: "v30" }), player("a", { objectiveRole: "s01" }), player("b", { objectiveRole: "s02" }));
    expect(resolveShepherdReveal("source", ["a", "b"], w)?.sameAlignment).toBe(true);
    w.players[0].actingPoisoned = true; expect(resolveShepherdReveal("source", ["a", "b"], w)?.sameAlignment).toBe(false);
    w.players[1].illusion = true; w.players[2].effectiveObjective = { ref: { kind: "werewolves" }, supporter: false };
    expect(resolveShepherdReveal("source", ["a", "b"], w)?.sameAlignment).toBe(true);
  });

  it("keeps saved answers stable until relevant inputs change, and refunds the same allocation only", () => {
    const w = world(player("source", { abilityRole: "v30" }), player("a"), player("b"));
    let s = { ...session(PHONE_MODE.SHEPHERD_COMPARE), shepherdReveal: resolveShepherdReveal("source", ["a", "b"], w)! };
    s = { ...s, informationInputs: phoneInformationInputs(s, w)! };
    expect(reconcilePhoneInformation(s, { ...w, players: [...w.players, player("unrelated", { evil: true })] })).toBe(s);
    w.players[2].effectiveObjective = { ref: { kind: "werewolves" }, supporter: false };
    expect(reconcilePhoneInformation(s, w)?.shepherdReveal?.sameAlignment).toBe(false);
    let state = game(); state.roleAssignments.source = "v30"; state.shepherdCharges = 3;
    state.phoneSessions.test = { ...s, cycleId: state.gameplay.cycle.id, allocationId: null };
    expect(revertPhoneAction(state, s.id).shepherdCharges).toBe(2);
    state = resetPowerUses(state, "source", "v30"); state.shepherdCharges = 1;
    expect(revertPhoneAction(state, s.id).shepherdCharges).toBe(1);
  });
});

describe("Fraud and current-Tribunal poison announcements", () => {
  it.each([false, true])("shows a living Fraud as the same ally marker with poison=%s, without changing hunt membership", poisoned => {
    const w = world(player("wolf", { abilityRole: "e01", evil: true }), player("fraud", { abilityRole: "v31", poisoned, actingPoisoned: poisoned }), player("ally", { abilityRole: "e02", evil: true }));
    const s = { ...session(PHONE_MODE.WEREWOLF_ALLIES, "wolf"), allyPlayerIds: ["fraud", "ally"] };
    expect(getPhoneView(s, "wolf", w)?.players.filter(p => p.marker === "evil").map(p => p.id)).toEqual(["fraud", "ally"]);
    expect(getPhoneParticipants(PHONE_MODE.WEREWOLF_HUNT, null, w)).toEqual(["wolf"]);
    expect(broadAlignment(w.players[1])).toBe("villager");
    w.players[1].dead = true; expect(getPhoneView(s, "wolf", w)?.players.find(p => p.id === "fraud")?.marker).toBeNull();
    w.players.push(player("late", { abilityRole: "v31" })); expect(getPhoneView(s, "wolf", w)?.players.find(p => p.id === "late")?.marker).toBeNull();
  });

  it("announces current living poison repeatedly and stops immediately after removal for Fraud and Secret Lover", () => {
    let state = game(); state.roleAssignments = { fraud: "v31", secret: "as01b", witch: "e02" };
    const announcement = () => hasPoisonedLivingPower(state.roleAssignments, "v31", new Set(Object.values(state.poisonTargetsBySource)), state.permanentlyDead);
    state = applySourceEffect(state, { source: effectSource(state, "witch", "e02"), effect: "poison", targetId: "fraud" });
    expect(announcement()).toBe(true);
    state = { ...state, nightNumber: 3 };
    state = expireSourceEffects(state, "turn", 3, ["e02"]); expect(announcement()).toBe(false);
    state = applySourceEffect(state, { source: effectSource(state, "witch", "e02"), effect: "poison", targetId: "fraud" });
    expect(announcement()).toBe(true);
    state.permanentlyDead.add("fraud"); expect(announcement()).toBe(false);
    expect(hasPoisonedSecretLover(state.roleAssignments, new Set(), new Set())).toBe(false);
    expect(hasPoisonedSecretLover(state.roleAssignments, new Set(["secret"]), new Set(["secret"]))).toBe(false);
  });
});

describe("Medium's shared ordinary Tribunal rule", () => {
  const fixture = () => {
    const state = game(); state.roleAssignments = { medium: "t10", judge: "v13", ghost: "v14", exile: "t03", villager: "v01" };
    state.permanentlyDead = new Set(["ghost", "exile"]); state.playerStatuses = { ghost: "dead", exile: "dead" };
    const roster = Object.keys(state.roleAssignments).map((id, seat_position) => ({ id, seat_position: id === "exile" ? null : seat_position, traveller_state: id === "exile" ? "exiled" : "placed" }));
    return { state, roster };
  };
  it("grants Ghosts and living Mediums participation while preserving defence and living-only accusations", () => {
    const { state, roster } = fixture(), eligible = tribunalEligibility(state, roster);
    expect([...eligible.participants]).toEqual(["medium", "ghost", "exile"]); expect(eligible.votesNeeded).toBe(2);
    expect(eligible.canDefend("villager")).toBe(true); expect(eligible.accused.has("ghost")).toBe(false);
    expect(eligible.canUseParticipationPower("judge")).toBe(false); expect(eligible.canUseParticipationPower("ghost")).toBe(false);
    state.playerEffects.ghost = new Set(["vote_double"]); state.playerEffects.medium = new Set(["vote_revoked"]);
    expect(tribunalEligibility(state, roster).votesNeeded).toBe(2); // Modifiers do not change the established population denominator.
  });
  it.each(["coal", "burned", "cursed", "host"] as const)("deactivates immediately under %s and resumes on removal", effect => {
    const { state, roster } = fixture(); state.playerEffects.medium = new Set([effect]);
    expect(tribunalEligibility(state, roster).active).toBe(false);
    expect([...tribunalEligibility(state, roster).participants]).toEqual(["medium", "judge", "villager"]);
    state.playerEffects.medium.clear(); expect(tribunalEligibility(state, roster).active).toBe(true);
  });
  it("blocks an Ankou's Ghost power without removing an independently assigned double vote", () => {
    const { state } = fixture(); state.roleAssignments.ghost = "m04"; state.killSources.ghost = "executado";
    expect(hasGhostDoubleVote(state, "ghost", "m04")).toBe(true);
    state.playerEffects.ghost = new Set(["coal"]);
    expect(hasGhostDoubleVote(state, "ghost", "m04")).toBe(false);
    expect(gmDisplayEffects(state, state.roleAssignments, {}, new Set()).ghost.has("vote_double")).toBe(false);
    state.playerEffects.ghost.add("vote_double");
    expect(gmDisplayEffects(state, state.roleAssignments, {}, new Set()).ghost.has("vote_double")).toBe(true);
    expect(state.playerEffects.ghost.has("coal")).toBe(true);
  });
  it("uses any eligible Medium and lets another poisoned Medium participate without revealing poison", () => {
    const { state, roster } = fixture(); state.roleAssignments.second = "t10"; roster.push({ id: "second", seat_position: 6, traveller_state: "placed" });
    state.poisonTargetsBySource.poison = "medium";
    expect(tribunalEligibility(state, roster).active).toBe(true); expect(tribunalEligibility(state, roster).participants.has("medium")).toBe(true);
    state.permanentlyDead.add("second"); expect(tribunalEligibility(state, roster).active).toBe(false);
    expect(mediumTribunalInstruction(state, roster, "en")).toBe("Today, only living players may participate in the Tribunal.");
    delete state.poisonTargetsBySource.poison; expect(tribunalEligibility(state, roster).active).toBe(true);
    roster[0].traveller_state = "exiled"; state.permanentlyDead.add("medium"); expect(tribunalEligibility(state, roster).active).toBe(false);
  });
});

it("recovers current-format pending effects, independent charges and sessions, and places supplied script lines", () => {
  const state = scheduleSantaGift(game(), "source", { targetPlayerId: "target", effect: "coal" });
  state.roleAssignments.copy = "a04"; state.actorCopiedRole = "v30"; state.actorPowerState = { ...EMPTY_POWER_STATE, shepherdCharges: 2 };
  const recovered = decodeGMCheckpoint(encodeGMCheckpoint(state)); expect(recovered).toBeTruthy();
  expect(recovered!.sourceEffects.applications[0].activatesAtDawn).toBe(2); expect(readPowerState(recovered!, "copy").shepherdCharges).toBe(2);
  expect(getScripts("en").firstNight.some(line => line.requires?.includes("x01"))).toBe(false);
  for (const language of ["en", "pt", "fr"] as const) {
    const script = getScripts(language);
    expect(script.firstNight.findIndex(line => line.requires?.includes("v30"))).toBe(script.firstNight.findIndex(line => line.requires?.includes("v28")) + 1);
    expect(script.normalNight.findIndex(line => line.requires?.includes("x01"))).toBe(script.normalNight.findIndex(line => line.requires?.includes("v19")) + 1);
  }
});
