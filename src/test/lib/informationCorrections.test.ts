import { describe, expect, it, vi } from "vitest";
import { createGMGameState, encodeGMCheckpoint, decodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { resolveEyeInformation, revertEyeInformation } from "@/lib/informationResolution";
import { findInformation, captureInformationConditions } from "@/lib/information";
import { informationWorld, reconcileCurrentInformation } from "@/lib/informationWorld";
import { applySourceEffect, effectSource, revertSourceEffect, transferPoison } from "@/lib/sourceEffects";
import { applyAttack, revertAttackEvent, saveAttacks, makeAttackObservations } from "@/lib/attackState";
import { sealPhoneActions, reconcileActionSessions, revertPhoneAction } from "@/lib/phoneActionCorrection";
import { applyPhoneCommand, phoneCompletionKey, resolveGypsyReveal, resolveMonkeyReveal, resolveFoxReveal, resolveWasherwomanReveal, type PhoneSession, type PhoneWorld } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { createDogWolfState } from "@/lib/dogWolf";
import { EMPTY_POWER_STATE } from "@/lib/powerState";
import { playerActionUses, planPlayerActionSync } from "@/lib/gmPlayerActionSync";
import { normalizePlayerActionState } from "@/lib/playerActions";
import { cleanClothes } from "@/lib/observations";
import { projectSourceEffects } from "@/lib/sourceEffects";
import { expireSourceEffects } from "@/lib/sourceEffects";
import { revertAcquiredPowerActions } from "@/lib/selectionActions";
import { replaceLover, toggleLover } from "@/lib/relationships";

function game() {
  const s = createGMGameState();
  s.roleAssignments = { source: "e04", copy: "a04", first: "e01", second: "v02", witch: "e02", illusionist: "a06" };
  s.actorCopiedRole = "e04";
  s.lastNightDeadPlayerIds = ["first", "second"];
  return s;
}
function world(s: GMGameState): PhoneWorld {
  return informationWorld(s, { nightNumber: s.nightNumber, packBlocked: false, players: Object.keys(s.roleAssignments).map((id, seat_position) => ({
    id, seat_position, name: id, dead: false, redX: false, werewolfTurned: false, evil: false, mime: false, canWake: true, powerless: false,
  })) });
}
function resolve(s: GMGameState, receiver = "source", role = s.roleAssignments.source as "e04" | "f02" | "v01" | "m02") {
  const w = world(s);
  return resolveEyeInformation(s, receiver, role, { players: w.players, abilities: Object.fromEntries(w.players.map(p => [p.id, p.abilityRole!])),
    illusions: new Set(w.players.filter(p => p.illusion).map(p => p.id)), poisoned: !!w.players.find(p => p.id === receiver)?.actingPoisoned, random: () => 0,
    seerTargetId: "first" });
}
const reconcile = (before: GMGameState, next: GMGameState) => reconcileCurrentInformation(before, next, world(before));
const poison = (s: GMGameState, targetId: string, source = "witch") => applySourceEffect(s, { source: effectSource(s, source, "e02"), targetId, effect: "poison" });
const recovered = (s: GMGameState) => { const restored = decodeGMCheckpoint(encodeGMCheckpoint(s)); expect(restored).not.toBeNull(); return restored!; };
const session = (s: GMGameState, mode: PhoneSession["mode"]): PhoneSession => ({ id: "session", lineKey: "1:line", sourcePlayerId: "source", mode,
  cycleId: s.gameplay.cycle.id, participantIds: ["source"], votes: {}, sequences: {}, visible: true });

describe("Current-action information corrections", () => {
  it("keeps completion identities within checkpoint bounds for legal large Gambler groups and separates corrected attempts", () => {
    const s = game(); s.roleAssignments.source = "t02";
    const pending = { ...session(s, PHONE_MODE.GAMBLER_GUESS), id: "0123456789abcdef0123456789abcdef" };
    const targets = Array.from({ length: 50 }, (_, i) => `12345678-1234-1234-1234-${String(i).padStart(12, "0")}`);
    const oversized = `${pending.id}:${pending.mode}:${targets.join(":")}`;
    const compact = phoneCompletionKey(pending);
    expect(oversized.length).toBeGreaterThan(200);
    s.gameplay.completedPhoneActionIds = [oversized];
    expect(decodeGMCheckpoint(encodeGMCheckpoint(s))).toBeNull();
    s.gameplay.completedPhoneActionIds = [compact];
    expect(decodeGMCheckpoint(encodeGMCheckpoint(s))).not.toBeNull();
    expect(phoneCompletionKey({ ...pending, pendingTargetPlayerIds: targets })).toBe(compact);
    expect(phoneCompletionKey({ ...pending, pendingTargetPlayerIds: targets.slice(0, 4) })).toBe(compact);
    expect(phoneCompletionKey({ ...pending, id: "fresh-corrected-session" })).not.toBe(compact);
  });
  it("samples information at confirmation and links completed effects when the GM authorization was already saved", () => {
    let s = game(); s.roleAssignments.source = "v12";
    s.phoneSessions.gypsy = session(s, PHONE_MODE.GYPSY_POISON_CHECK);
    s = reconcile(s, s);
    expect(s.phoneSessions.gypsy.conditions).toBeUndefined();
    const before = poison(s, "first");
    const answer = resolveGypsyReveal("first", world(before))!.reveal;
    const after = transferPoison(before, effectSource(before, "source", "v12"), "first", "source");
    after.phoneSessions = { gypsy: { ...before.phoneSessions.gypsy, gypsyReveal: answer } };
    const sealed = sealPhoneActions(before, reconcile(before, after));
    expect(sealed.phoneSessions.gypsy.gypsyReveal?.poisoned).toBe(true);
    expect(sealed.phoneSessions.gypsy.conditions?.poisoned).toBe(false);
    expect(sealed.phoneSessions.gypsy.actionIds).toContain(sealed.sourceEffects.transfers[0].id);
    const corrected = revertPhoneAction(recovered(sealed), sealed.phoneSessions.gypsy.id);
    expect(corrected.phoneSessions.gypsy).toBeUndefined();
    expect(Object.values(corrected.poisonTargetsBySource)).toContain("first");
    expect(Object.values(corrected.poisonTargetsBySource)).not.toContain("source");
  });
  it("links a resolved Secret Lover attempt to its saved authorization so correction restores only that relationship", () => {
    let before = game(); before.roleAssignments.source = "as01b";
    before = toggleLover(toggleLover(before, "first"), "second");
    before.phoneSessions.secret = session(before, PHONE_MODE.SECRET_LOVER_CHECK);
    const after = replaceLover(before, "source", "first", false);
    after.phoneSessions = { secret: { ...before.phoneSessions.secret, pendingTargetPlayerId: "first", approvalResult: "accepted" } };
    const sealed = sealPhoneActions(before, after);
    expect(sealed.phoneSessions.secret.actionIds).toContain(after.relationships.actions[after.relationships.actions.length - 1].id);
    const corrected = revertPhoneAction(recovered(sealed), sealed.phoneSessions.secret.id);
    expect(corrected.phoneSessions.secret).toBeUndefined();
    expect(Object.keys(corrected.playerEffects).filter(id => corrected.playerEffects[id].has("lover")).sort()).toEqual(["first", "second"]);
  });
  it.each(["original", "Actor", "Dog", "Mime", "Collector", "Drunkard"])("corrects erroneous poison for %s without another action or allocation", variant => {
    let s = game();
    if (variant === "Actor") { s.roleAssignments.source = "a04"; s.roleAssignments.copy = "v03"; }
    if (variant === "Dog") { s.roleAssignments.source = "a02"; s.roleAssignments.second = "e04"; s.dogWolfStates.source = { ...createDogWolfState(), ownerPlayerId: "second" }; }
    if (variant === "Mime") { s.roleAssignments.source = "a03"; s.mimeCopiedRole = "e04"; s.mimeMechanicalRole = "e04"; }
    if (variant === "Collector") { s.roleAssignments.source = "t05"; s.collectorCopies.source = { id: "copy", role: "e04", playerId: "second", expiresAfterNight: 2, powerState: { ...EMPTY_POWER_STATE } }; }
    if (variant === "Drunkard") { s.roleAssignments.source = "a01"; s.drunkardReplacementRole = "e04"; }
    s = poison(s, "source");
    s = resolve(s, "source", "e04");
    const old = findInformation(s, "source", "e04")!;
    const next = reconcile(s, revertSourceEffect(s, s.sourceEffects.applications[0].id));
    const result = findInformation(recovered(next), "source", "e04")!;
    expect(result.id).toBe(old.id); expect(result.revision).toBe(2);
    if (variant !== "Drunkard") expect(result.cards.map(c => c.roleId)).toEqual(["e01", s.roleAssignments.second]);
    else expect(result.cards.map(c => c.roleId)).not.toEqual(["e01", s.roleAssignments.second]);
    expect(next.powerAllocationIds).toEqual(s.powerAllocationIds);
    expect(reconcile(next, { ...next, advancedEnabled: true }).informationResults).toEqual(next.informationResults);
  });

  it("retains an independent poison and each unchanged random item", () => {
    let s = poison(poison(game(), "source"), "source", "illusionist");
    s = resolve(s);
    const old = findInformation(s, "source", "e04")!;
    const independent = reconcile(s, revertSourceEffect(s, s.sourceEffects.applications[0].id));
    expect(findInformation(independent, "source", "e04")).toMatchObject({ id: old.id, revision: old.revision, cards: old.cards });
    const changed = applySourceEffect(independent, { source: effectSource(s, "illusionist", "a06"), effect: "illusion", targetId: "first" });
    const next = reconcile(independent, changed), result = findInformation(next, "source", "e04")!;
    expect(result.cards[0].roleId).toBe("a06"); expect(result.cards[1]).toEqual(old.cards[1]);
    expect(reconcile(next, next).informationResults).toEqual(next.informationResults);
  });

  it("preserves sampled poison through ordinary expiry/reopen and corrects its expired erroneous source", () => {
    let s = game(); s.nightNumber = 2; s.gameplay.cycle.nightNumber = 2;
    s = applySourceEffect(s, { source: effectSource(s, "witch", "e02"), targetId: "source", effect: "poison", expires: { boundary: "turn", night: 2, role: "e02" } });
    s = resolve(s); const receipt = findInformation(s, "source", "e04")!;
    const expired = reconcile(s, expireSourceEffects(s, "turn", 2, ["e02"]));
    expect(Object.values(expired.poisonTargetsBySource)).not.toContain("source");
    expect(findInformation(expired, "source", "e04")).toEqual(receipt);
    const ctx = { players: world(expired).players, abilities: expired.roleAssignments, poisoned: false, illusions: new Set<string>(), conditions: receipt.conditions };
    const reopened = resolveEyeInformation(expired, "source", "e04", ctx);
    expect(findInformation(reopened, "source", "e04")?.cards).toEqual(receipt.cards);
    const corrected = reconcile(expired, revertSourceEffect(expired, s.sourceEffects.applications[0].id));
    expect(findInformation(corrected, "source", "e04")?.cards.map(c => c.roleId)).toEqual(["e01", "v02"]);
  });

  it("preserves a phone's illusion answer through source expiry and corrects it without another action", () => {
    let s = game(); s.roleAssignments.source = "v26"; s.nightNumber = 2; s.gameplay.cycle.nightNumber = 2;
    s = applySourceEffect(s, { source: effectSource(s, "illusionist", "a06"), targetId: "first", effect: "illusion", expires: { boundary: "turn", night: 2, role: "a06" } });
    s.phoneSessions.monkey = { ...session(s, PHONE_MODE.MONKEY_TAMER_REVEAL), monkeyReveal: resolveMonkeyReveal("source", "first", world(s))! };
    s = reconcile({ ...s, phoneSessions: {} }, s); const receipt = s.phoneSessions.monkey;
    const expired = reconcile(s, expireSourceEffects(s, "turn", 2, ["a06"]));
    expect(expired.phoneSessions.monkey.monkeyReveal).toEqual(receipt.monkeyReveal);
    expect(expired.phoneSessions.monkey.resultRevision).toBe(receipt.resultRevision);
    const corrected = reconcile(expired, revertSourceEffect(expired, s.sourceEffects.applications[0].id));
    expect(corrected.phoneSessions.monkey.monkeyReveal?.roleId).toBe("e01");
    expect(corrected.monkeyDisabled).toBe(true);
  });

  it("does not rewrite previous-cycle or daytime information", () => {
    const s = resolve(game());
    const daytime = { ...s, gameCyclePhase: "day" as const };
    expect(reconcile(daytime, poison(daytime, "source")).informationResults).toEqual(s.informationResults);
    const nextCycle = { ...s, gameplay: { ...s.gameplay, cycle: { ...s.gameplay.cycle, id: "next" } } };
    expect(reconcile(s, poison(nextCycle, "source")).informationResults).toEqual(s.informationResults);
  });

  it("withdraws an erroneous dependent information action during day without rewriting independent night answers", () => {
    let s = resolve(game()); s = resolve(s, "copy", "e04");
    const original = findInformation(s, "source", "e04")!;
    const copied = findInformation(s, "copy", "e04")!;
    s.informationResults = s.informationResults.map(r => r.id === copied.id ? { ...r, requiredDeathIds: ["idol-death"] } : r);
    s.gameplay.deaths.records = [{ id: "idol-death", phase: "night", playerId: "first", cycleId: s.gameplay.cycle.id, nightNumber: 1, attackIds: [],
      role: "e04", ability: "e04", effects: [], finalized: true, returned: false, revoked: true, exile: false, knightResolved: false, loverResolved: false }];
    s.gameCyclePhase = "day";
    const next = reconcile(s, s);
    expect(next.informationResults).toEqual([original]);
  });

  it("reconciles Little Girl after saves/corrections and preserves other successful killers", () => {
    let s = game(); s.roleAssignments.source = "v01";
    const hit = (state: GMGameState, actor: string) => applyAttack(state, { source: effectSource(state, actor, "v08"), targetId: "first", selectedTargetId: "first",
      attackKind: "individual", blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] }).state;
    s = hit(hit(s, "second"), "witch"); s = resolve(s, "source", "v01");
    const next = reconcile(s, revertAttackEvent(s, s.gameplay.attacks.events[0].id));
    expect(findInformation(next, "source", "v01")?.cards).toHaveLength(1);
    const saved = reconcile(next, saveAttacks(next, "first", effectSource(next, "second", "e03")));
    expect(findInformation(saved, "source", "v01")?.cards).toEqual([]);
  });

  it("corrects Spy history once and allows an explicitly reverted result to become a fresh attempt", () => {
    let s = game(); s.roleAssignments.source = "f02"; s = poison(s, "source"); s = resolve(s, "source", "f02");
    const old = findInformation(s, "source", "f02")!;
    const next = reconcile(s, revertSourceEffect(s, s.sourceEffects.applications[0].id));
    expect(next.sourceEffects.applications.filter(a => a.effect === "spied_on" && !a.reverted)).toHaveLength(1);
    const corrected = revertEyeInformation(next, old.id);
    expect(corrected.sourceEffects.applications.filter(a => a.effect === "spied_on" && !a.reverted)).toHaveLength(0);
    expect(findInformation(resolve(corrected, "source", "f02"), "source", "f02")?.id).not.toBe(old.id);
  });

  it("withdraws the Seer result when the protected hunt is corrected, without needing a save", () => {
    const s = game(); s.roleAssignments.source = "m02";
    const hunt = applyAttack(s, { source: effectSource(s, "first", "e01"), targetId: "first", selectedTargetId: "first", attackKind: "group-hunt", blocked: false,
      intrinsicProtection: true, bypassProtection: false, observations: [] });
    const shown = resolve(hunt.state, "source", "m02");
    const corrected = reconcile(shown, revertAttackEvent(shown, hunt.attack.id));
    expect(corrected.werewolfSeerUsed).toBe(false);
    expect(corrected.informationResults).toHaveLength(0);
  });

  it("keeps the Seer's legitimate save stable and withdraws use/result with its erroneous save", () => {
    let s = game(); s.roleAssignments.source = "m02";
    s = applyAttack(s, { source: effectSource(s, "first", "e01"), targetId: "first", selectedTargetId: "first", attackKind: "group-hunt", blocked: false,
      intrinsicProtection: false, bypassProtection: false, observations: [] }).state;
    s = resolve(s, "source", "m02"); const receipt = findInformation(s, "source", "m02")!;
    expect(reconcile(s, s).informationResults).toEqual(s.informationResults);
    const save = s.gameplay.attacks.events.find(a => a.kind === "save")!;
    const next = reconcile(s, revertAttackEvent(s, save.id));
    expect(next.werewolfSeerUsed).toBe(false); expect(next.informationResults.some(r => r.id === receipt.id)).toBe(false);
  });

  it("withdraws an erroneous Mime acquisition and its copied save without changing the independent attack", () => {
    let s = game(); s.roleAssignments.source = "a03";
    s = applyAttack(s, { source: effectSource(s, "first", "e01"), targetId: "second", selectedTargetId: "second", attackKind: "group-hunt", blocked: false,
      intrinsicProtection: false, bypassProtection: false, observations: [] }).state;
    s = resolveEyeInformation(s, "source", "a03", { players: world(s).players, abilities: s.roleAssignments, poisoned: false, illusions: new Set(),
      mimeCandidates: [{ displayRole: "e03", mechanicalRole: "e03", cornerRole: null }] });
    const result = findInformation(s, "source", "a03")!;
    s = saveAttacks(s, "second", effectSource(s, "source", "e03"));
    const next = revertEyeInformation(recovered(s), result.id);
    expect(next.mimeMechanicalRole).toBeNull(); expect(next.playerStatuses.second).toBe("dead-this-night");
    expect(next.gameplay.attacks.events.find(a => a.kind === "attack")?.reverted).toBe(false);
    expect(next.gameplay.attacks.events.find(a => a.kind === "save")?.reverted).toBe(true);
  });

  it("ignores unrelated Lamplighter charge fields but reconciles its relevant use and observation", () => {
    let s = game(); s.roleAssignments.source = "v21"; s.roleAssignments.first = "e03";
    const ctx = { players: world(s).players, abilities: { first: "e03" as const }, poisoned: false, illusions: new Set<string>(), random: () => 0 };
    s = resolveEyeInformation(s, "source", "v21", ctx); const old = findInformation(s, "source", "v21")!;
    expect(findInformation(resolveEyeInformation({ ...s, angelCharges: 1 }, "source", "v21", ctx), "source", "v21")).toEqual(old);
    const used = resolveEyeInformation({ ...s, shamanCharges: 1 }, "source", "v21", ctx);
    expect(findInformation(used, "source", "v21")?.cards[0].checkboxes).toEqual([true, false]);
    const poisoned = resolveEyeInformation(used, "source", "v21", { ...ctx, poisoned: true });
    expect(findInformation(poisoned, "source", "v21")?.observations).toEqual([]);
  });
});

describe("Durable phone action corrections", () => {
  it("withdraws only the erroneous acquired power's session, preserving the original selection and its script", () => {
    const s = game(); s.roleAssignments.source = "a04"; s.actorCopiedRole = null;
    const originalPower = effectSource(s, "source", "a04").powerId;
    s.actorCopiedRole = "v26";
    const acquiredPower = effectSource(s, "source", "v26").powerId;
    s.phoneSessions.original = { ...session(s, PHONE_MODE.ACTOR_CHOOSE_IDOL), id: "idol", lineKey: "1:idol", powerId: originalPower };
    s.phoneSessions.acquired = { ...session(s, PHONE_MODE.MONKEY_TAMER_REVEAL), powerId: acquiredPower };
    s.completedScriptLineKeys = new Set(["1:idol", "1:line"]);
    s.completedScriptLineActors = { "1:idol": ["source"], "1:line": ["source"] };
    const next = revertAcquiredPowerActions(s, "source", new Set([acquiredPower]));
    expect(Object.keys(next.phoneSessions)).toEqual(["original"]);
    expect([...next.completedScriptLineKeys]).toEqual(["1:idol"]);
  });
  it("retains a Traveller's roster alignment when refreshing information inputs", () => {
    const s = game(); s.roleAssignments.second = "t04";
    const base = world(s); base.players.find(p => p.id === "second")!.travellerAlignment = "evil";
    expect(informationWorld(s, base).players.find(p => p.id === "second")?.evil).toBe(true);
    s.alignmentOverrides.second = "v01";
    expect(informationWorld(s, base).players.find(p => p.id === "second")?.evil).toBe(false);
  });
  it("reverts only a confession's own cleaning, retaining a later confession and later independent stains", () => {
    let s = game(); s.roleAssignments.source = "v25";
    const src = effectSource(s, "first", "v08");
    s = applyAttack(s, { source: src, targetId: "second", selectedTargetId: "second", attackKind: "individual", blocked: true,
      intrinsicProtection: false, bypassProtection: false, observations: makeAttackObservations("second", src, "individual") }).state;
    s.gameplay.attacks.observationBaseline.push({ playerId: "second", effect: "clothes_stained" });
    s = cleanClothes(s, "second", "session");
    s.phoneSessions.priest = { ...session(s, PHONE_MODE.PRIEST_CONFESSION), informationInputs: "[]", conditions: captureInformationConditions(s, "source", false, new Set()), priestReveal: { targetPlayerId: "second", roleId: "v02" } };
    const cleaned = projectSourceEffects(s);
    expect(cleaned.playerEffects.second.has("clothes_damaged")).toBe(false);
    const restored = projectSourceEffects(revertPhoneAction(recovered(cleaned), "session"));
    expect(restored.playerEffects.second.has("clothes_damaged")).toBe(true);
    expect(restored.playerEffects.second.has("clothes_stained")).toBe(true);
    const later = cleanClothes(cleaned, "second", "later-confession");
    const corrected = projectSourceEffects(revertPhoneAction(later, "session"));
    expect(corrected.playerEffects.second.has("clothes_damaged")).toBe(false);
  });
  it("reconciles Gambler's consequence and result without self-invalidation or erasing an independent attack", () => {
    let s = game(); s.roleAssignments.source = "t02"; s.nightNumber = 2; s.gameplay.cycle.nightNumber = 2;
    s.phoneSessions.gambler = { ...session(s, PHONE_MODE.GAMBLER_GUESS), gamblerReveal: { playerIds: ["first"], roleId: "e01", correct: true } };
    s = reconcile({ ...s, phoneSessions: {} }, s);
    const illusion = applySourceEffect(s, { source: effectSource(s, "illusionist", "a06"), targetId: "first", effect: "illusion" });
    const wrong = reconcile(s, illusion);
    expect(wrong.phoneSessions.gambler.gamblerReveal?.correct).toBe(false); expect(wrong.playerStatuses.source).toBe("dead-this-night");
    expect(reconcileActionSessions(reconcile(wrong, recovered(wrong))).phoneSessions.gambler).toEqual(wrong.phoneSessions.gambler);
    const hit = applyAttack(wrong, { source: effectSource(wrong, "second", "v08"), targetId: "source", selectedTargetId: "source", attackKind: "individual",
      blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] }).state;
    const corrected = reconcile(hit, revertSourceEffect(hit, illusion.sourceEffects.applications[0].id));
    expect(corrected.phoneSessions.gambler.gamblerReveal?.correct).toBe(true);
    expect(corrected.playerStatuses.source).toBe("dead-this-night");
    expect(reconcileActionSessions(corrected).phoneSessions.gambler).toBeDefined();
  });
  it("updates only the affected Washerwoman answer while retaining its identity, visibility and other clothes", () => {
    let s = game(); s.roleAssignments.source = "a07";
    const source = effectSource(s, "first", "e01");
    s = applyAttack(s, { source, targetId: "second", selectedTargetId: "second", attackKind: "group-hunt", blocked: true,
      intrinsicProtection: false, bypassProtection: false, observations: makeAttackObservations("second", source, "group-hunt") }).state;
    const result = { ...session(s, PHONE_MODE.WASHERWOMAN_CHECK), visible: false, washerwomanReveal: resolveWasherwomanReveal("source", "second", world(s))! };
    s.phoneSessions.washer = result; s = reconcile({ ...s, phoneSessions: {} }, s);
    const next = reconcile(s, revertAttackEvent(s, s.gameplay.attacks.events[0].id));
    expect(next.phoneSessions.washer).toMatchObject({ id: result.id, visible: false, resultRevision: 2, washerwomanReveal: { numbers: [] } });
    expect(reconcile(next, next).phoneSessions).toEqual(next.phoneSessions);
  });

  it("does not invalidate Gypsy through its own legitimate poison transfer", () => {
    let s = game(); s.roleAssignments.source = "v12"; s = poison(s, "first");
    const before = s, reveal = resolveGypsyReveal("first", world(s))!.reveal;
    s = transferPoison(s, effectSource(s, "source", "v12"), "first", "source");
    s = { ...s, phoneSessions: { gypsy: { ...session(s, PHONE_MODE.GYPSY_POISON_CHECK), gypsyReveal: reveal } } };
    s = sealPhoneActions(before, reconcile(before, s)); const receipt = s.phoneSessions.gypsy;
    expect(receipt.gypsyReveal?.poisoned).toBe(true);
    expect(reconcile(s, recovered(s)).phoneSessions.gypsy).toEqual(receipt);
  });

  it.each(["monkey", "fox"] as const)("reconciles %s exhaustion independently for an Actor", kind => {
    let s = game(); s.nightNumber = 2; s.gameplay.cycle.nightNumber = 2;
    s.roleAssignments.source = "a04"; s.roleAssignments.copy = "v03"; s.actorCopiedRole = kind === "monkey" ? "v26" : "v04";
    s = poison(s, "source");
    const w = world(s), result = kind === "monkey" ? { monkeyReveal: resolveMonkeyReveal("source", "second", w)! } : { foxReveal: resolveFoxReveal("source", "second", w)! };
    s.phoneSessions.result = { ...session(s, kind === "monkey" ? PHONE_MODE.MONKEY_TAMER_REVEAL : PHONE_MODE.FOX_TAMER_CHECK), ...result };
    s = reconcile({ ...s, phoneSessions: {} }, s);
    const next = reconcile(s, revertSourceEffect(s, s.sourceEffects.applications[0].id));
    expect(next.phoneSessions.result.resultRevision).toBe(2);
    expect(next.monkeyDisabled).toBe(false); expect(next.foxDisabled).toBe(false);
    expect(next.actorPowerState[kind === "monkey" ? "monkeyDisabled" : "foxDisabled"]).toBe(kind === "monkey" ? false : next.phoneSessions.result.foxReveal!.foxRanAway);
  });

  it("withdraws corrected sessions/script/logs but retains duplicate tombstones and another source", () => {
    const before = game(); let s = poison(before, "second");
    s = { ...s, phoneSessions: { witch: { ...session(s, PHONE_MODE.EVIL_WITCH_POISON), sourcePlayerId: "witch", participantIds: ["witch"], completed: true } } };
    s.gameplay.completedPhoneActionIds = ["old-command"];
    s.completedScriptLineKeys.add("1:line"); s.completedScriptLineActors["1:line"] = ["witch"];
    s = sealPhoneActions(before, s);
    s = poison(s, "second", "illusionist");
    const next = reconcileActionSessions(revertSourceEffect(s, s.sourceEffects.applications[0].id));
    expect(next.phoneSessions).toEqual({}); expect(next.gameplay.completedPhoneActionIds).toEqual(["old-command"]);
    expect(Object.values(next.poisonTargetsBySource)).toContain("second"); expect(next.completedScriptLineKeys.has("1:line")).toBe(false);
    const pending = { ...session(next, PHONE_MODE.EVIL_WITCH_POISON), id: "new-session", sourcePlayerId: "witch", participantIds: ["witch"] };
    expect(applyPhoneCommand(pending, "witch", { id: "old-message", sessionId: "session", sequence: 20, type: "confirm", targetPlayerId: "second" }, world(next)).action).toBeUndefined();
    expect(applyPhoneCommand(pending, "witch", { id: "new-message", sessionId: "new-session", sequence: 1, type: "confirm", targetPlayerId: "second" }, world(next)).action).toBeDefined();
  });

  it("removes an earlier corrected hunt target while retaining a later independent hunt", () => {
    let s = game();
    for (const targetId of ["first", "second"]) s = applyAttack(s, { source: effectSource(s, "witch", "e01"), targetId, selectedTargetId: targetId,
      attackKind: "group-hunt", blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] }).state;
    s.packHuntTargets = ["first", "second"];
    expect(reconcileActionSessions(revertAttackEvent(s, s.gameplay.attacks.events[0].id)).packHuntTargets).toEqual(["second"]);
  });

  it("does not refund a phone result into a legitimately returned source's new allocation", () => {
    const s = game(); s.roleAssignments.source = "v26"; s.monkeyDisabled = true;
    s.phoneSessions.monkey = { ...session(s, PHONE_MODE.MONKEY_TAMER_REVEAL), allocationId: "previous-life", monkeyReveal: { targetPlayerId: "first", roleId: "e01", evil: true } };
    s.powerAllocationIds.source = "current-life";
    expect(revertPhoneAction(s, "session").monkeyDisabled).toBe(true);
  });

  it("projects corrected original/copied day uses even while another request remains pending", () => {
    const s = game(); s.roleAssignments.source = "v10"; s.paranoidCharges = 1; s.actorCopiedRole = "v10"; s.actorPowerState.paranoidCharges = 2;
    const queue = normalizePlayerActionState({ version: 1, revision: 4, requests: [{ id: "request", actorPlayerId: "source", targetPlayerId: "second", kind: "v10-assassinate", requestedAt: 1 }], powerUses: { v10: { source: 2, copy: 2 } } });
    expect(queue.requests).toHaveLength(1);
    expect(playerActionUses(s).v10).toEqual({ source: 1, copy: 2 });
    expect(planPlayerActionSync(s, queue)?.powerUses.v10).toEqual({ source: 1, copy: 2 });
  });

  it("requires resolved information descriptors while recovering unresolved authorization", () => {
    const s = resolve(game());
    s.phoneSessions.pending = session(s, PHONE_MODE.GYPSY_POISON_CHECK);
    expect(decodeGMCheckpoint(encodeGMCheckpoint(s))).not.toBeNull();
    s.phoneSessions.pending.gypsyReveal = resolveGypsyReveal("first", world(s))!.reveal;
    const completed = reconcile({ ...s, phoneSessions: {} }, s);
    expect(decodeGMCheckpoint(encodeGMCheckpoint(completed))).not.toBeNull();
    for (const collection of ["informationResults", "phoneSessions"] as const) {
      for (const field of collection === "informationResults" ? ["inputs", "conditions"] : ["informationInputs", "conditions"]) {
        const wire = structuredClone(encodeGMCheckpoint(completed)) as { state: Record<string, Record<string, unknown> | Record<string, unknown>[]> };
        const entries = wire.state[collection];
        const receipt = Array.isArray(entries) ? entries[0] : entries.pending as Record<string, unknown>;
        delete receipt[field];
        expect(decodeGMCheckpoint(wire)).toBeNull();
      }
    }
    const malformed = resolve(game());
    malformed.informationResults[0].inputs = "not-json";
    expect(decodeGMCheckpoint(encodeGMCheckpoint(malformed))).toBeNull();
    const invalid = resolve(game());
    invalid.informationResults[0].conditions.illusionIds.unknownPlayer = [];
    expect(decodeGMCheckpoint(encodeGMCheckpoint(invalid))).toBeNull();
    const restored = recovered(completed), random = vi.spyOn(Math, "random");
    reconcile(restored, restored);
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
  });
});
