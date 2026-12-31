import { describe, expect, it, vi } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { findInformation, captureInformationConditions, resolveObservation, type ObservationPlayer, type EyeRole } from "@/lib/information";
import { getLamplighterCheckboxes, getMimeCopyCandidates, hasSharedSpyHistory, hasSpiderDisplayableCards, resolveEyeInformation, revertEyeInformation, type InformationContext } from "@/lib/informationResolution";
import { presentInformationCard } from "@/lib/informationPresentation";
import { seerTargets, applyAttack, makeAttackObservations, revertAttackEvent, saveAttacks, projectAttackState } from "@/lib/attackState";
import { applySourceEffect, effectSource, projectSourceEffects, revertSourceEffect, sealSourceEffects, sourceHasHistory, transferPoison } from "@/lib/sourceEffects";
import { toggleLover, revertRelationship } from "@/lib/relationships";
import { cleanClothes } from "@/lib/observations";
import { EMPTY_POWER_STATE } from "@/lib/powerState";
import { createDogWolfState } from "@/lib/dogWolf";
import { clothingNumbers } from "@/lib/washerwoman";
import { resolveFoxReveal, resolveInvestigatorReveal, resolveMonkeyReveal, resolveWasherwomanReveal, resolveGypsyReveal, reconcilePhoneInformation, type PhoneWorld, type PhoneSession } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { type RoleId } from "@/lib/roles";

const roster = (ids: string[]) => ids.map((id, seat_position) => ({ id, name: id, seat_position }));
function game(): GMGameState {
  const state = createGMGameState();
  state.roleAssignments = { source: "e04", copy: "a04", first: "e01", second: "v02", illusionist: "m11", hunter: "v08" };
  state.actorCopiedRole = "e04";
  state.lastNightDeadPlayerIds = ["first", "second"];
  return state;
}
const context = (s: GMGameState, poisoned = false): InformationContext => ({ players: roster(Object.keys(s.roleAssignments)), abilities: s.roleAssignments, illusions: new Set(), poisoned, random: () => 0 });
const restored = (s: GMGameState) => { const decoded = decodeGMCheckpoint(encodeGMCheckpoint(s)); expect(decoded).not.toBeNull(); return decoded!; };
const observer = (id: string, seat_position: number, patch: Partial<ObservationPlayer> = {}): ObservationPlayer => ({ id, seat_position, dead: false, evil: false, poisoned: false, illusion: false, alert: false, ...patch });

describe("shared information resolution", () => {
  it("keeps Spider's normal card count and uses only eligible perceivable in-game wrong characters when poisoned", () => {
    let s = game(); s.roleAssignments = { source: "v23", first: "e02", second: "e03", hunter: "v08", healer: "v17", nonPerceivable: "v02" };
    s.spiderCaughtBySource.source = ["first", "second"];
    s = resolveEyeInformation(s, "source", "v23", context(s, true));
    const result = findInformation(s, "source", "v23")!;
    expect(result.cards).toHaveLength(2);
    expect(new Set(result.cards.map(c => c.roleId)).size).toBe(2);
    for (const card of result.cards) expect(["v08", "v17"]).toContain(card.roleId);
    const saved = restored(s);
    expect(findInformation(resolveEyeInformation(saved, "source", "v23", context(saved, true)), "source", "v23")).toEqual(result);
  });
  it("shows fewer cards (down to 0) when poisoned Spider lacks enough in-game perceivable wrong cards", () => {
    let s = game(); s.roleAssignments = { source: "v23", first: "e02", second: "e03", third: "v02", immune: "v10", extra: "v08" };
    s.spiderCaughtBySource.source = ["first", "second", "third"];
    s = resolveEyeInformation(s, "source", "v23", context(s, true));
    expect(findInformation(s, "source", "v23")!.cards.map(c => c.roleId)).toEqual(["v08"]);
    // Zero eligible wrong perceivable in-game roles -> 0 cards and stays asleep.
    delete s.roleAssignments.extra;
    s = resolveEyeInformation(s, "source", "v23", context(s, true));
    expect(findInformation(s, "source", "v23")?.cards).toEqual([]);
    s.spiderCaughtBySource.source = [];
    s = resolveEyeInformation(s, "source", "v23", context(s, true));
    expect(findInformation(s, "source", "v23")?.cards).toEqual([]);
  });
  it("preserves Spider's real multiplicity and illusion precedence using only perceivable in-game roles", () => {
    let s = game(); s.roleAssignments = { source: "v23", first: "e02", second: "e03", wolfA: "e01", wolfB: "e01", copy: "a04", extraA: "v08", extraB: "v17" };
    s.spiderCaughtBySource.source = ["source", "first", "second"];
    const ctx = { ...context(s, true), abilities: { ...s.roleAssignments, copy: "v22" as const } };
    s = resolveEyeInformation(s, "source", "v23", ctx);
    const cards = findInformation(s, "source", "v23")!.cards.map(c => c.roleId);
    expect(cards).toHaveLength(3); expect(new Set(cards).size).toBe(3); expect(cards).not.toContain("a04");
    for (const role of cards) expect(["e01", "v08", "v17"]).toContain(role);
    const ordinary = game(); ordinary.spiderCaughtBySource.source = ["first", "first"];
    expect(findInformation(resolveEyeInformation(ordinary, "source", "v23", context(ordinary)), "source", "v23")?.cards).toEqual([{ roleId: "e01" }, { roleId: "e01" }]);
  });
  it("does not invent absent or repeated cards when poisoned Spider catches more targets than eligible perceivable roles", () => {
    let s = createGMGameState();
    s.roleAssignments = { source: "v23", wolfA: "e01", wolfB: "e01", ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`caught${i}`, "e02" as const])) };
    s.spiderCaughtBySource.source = Object.keys(s.roleAssignments).filter(id => id !== "source");
    s = resolveEyeInformation(s, "source", "v23", context(s, true));
    const result = findInformation(s, "source", "v23")!;
    expect(result.cards).toEqual([]);
    const saved = restored(s);
    expect(findInformation(resolveEyeInformation(saved, "source", "v23", context(saved, true)), "source", "v23")).toEqual(result);
  });
  it("keeps simultaneous original/copied Spy results independently correctable when sealed in one command", () => {
    const before = game(); before.roleAssignments.source = "f02"; before.actorCopiedRole = "f02";
    let s = resolveEyeInformation(before, "source", "f02", context(before));
    s = resolveEyeInformation(s, "copy", "f02", context(s));
    s = sealSourceEffects(before, s, () => null);
    const original = findInformation(s, "source", "f02")!, copy = findInformation(s, "copy", "f02")!;
    s = revertEyeInformation(s, original.id);
    expect(findInformation(s, "copy", "f02")?.id).toBe(copy.id);
    expect(sourceHasHistory(s, "copy", copy.targetIds[0], ["spied_on"])).toBe(true);
    expect(s.gameLogEvents.filter(l => l.effect === "spied_on")).toHaveLength(1);
  });
  it("logs Spied-on only for fresh power use, retaining passive history, independent copied uses and source correction", () => {
    let s = game(); s.roleAssignments.source = "f02"; s.actorCopiedRole = "f02";
    const before = s;
    s = sealSourceEffects(before, applySourceEffect(s, { source: effectSource(s, "source", "f02"), targetId: "first", effect: "spied_on" }), () => null);
    expect(sourceHasHistory(s, "source", "first", ["spied_on"])).toBe(true);
    expect(s.gameLogEvents).toHaveLength(0);
    const passive = s.sourceEffects.applications[0].id;
    const originalBefore = s;
    s = sealSourceEffects(s, resolveEyeInformation(s, "source", "f02", context(s)), () => null);
    const original = findInformation(s, "source", "f02")!;
    expect(s.gameLogEvents.filter(l => l.effect === "spied_on")).toHaveLength(1);
    expect(s.sourceEffects.applications.length).toBe(originalBefore.sourceEffects.applications.length + 1);
    const logged = s.gameLogEvents;
    s = sealSourceEffects(s, resolveEyeInformation(restored(s), "source", "f02", context(s)), () => null);
    expect(s.gameLogEvents).toEqual(logged);
    s = sealSourceEffects(s, resolveEyeInformation(s, "copy", "f02", context(s)), () => null);
    const copy = findInformation(s, "copy", "f02")!;
    expect(s.gameLogEvents.filter(l => l.effect === "spied_on")).toHaveLength(2);
    s = revertEyeInformation(restored(s), original.id);
    expect(s.gameLogEvents.filter(l => l.effect === "spied_on")).toHaveLength(1);
    expect(findInformation(s, "copy", "f02")?.id).toBe(copy.id);
    expect(s.sourceEffects.applications.find(a => a.id === passive)?.reverted).toBe(false);
  });
  it("resolves mixed poisoned Fortune Teller cards per item, independently for an Actor, and preserves the committed result", () => {
    let s = game(); const ctx = { ...context(s, true), illusions: new Set(["first"]) };
    s = resolveEyeInformation(s, "source", "e04", ctx);
    s = resolveEyeInformation(s, "copy", "e04", { ...ctx, poisoned: false });
    expect(findInformation(s, "source", "e04")?.cards.map(c => c.roleId)).toEqual(["m11", "e04"]);
    expect(findInformation(s, "copy", "e04")?.cards.map(c => c.roleId)).toEqual(["m11", "v02"]);
    const result = findInformation(s, "source", "e04");
    s = restored(s);
    const random = vi.fn(() => .9);
    s = resolveEyeInformation(s, "source", "e04", { ...ctx, random });
    expect(findInformation(s, "source", "e04")).toEqual(result);
    expect(random).not.toHaveBeenCalled();
    s = resolveEyeInformation(s, "source", "e04", { ...ctx, poisoned: false, illusions: new Set() });
    expect(findInformation(s, "source", "e04")).toMatchObject({ id: result!.id, revision: 2, cards: [{ roleId: "e01" }, { roleId: "v02" }] });
    expect(findInformation(s, "copy", "e04")?.revision).toBe(1);
  });

  it.each(["original", "Actor", "Dog", "Mime", "Collector", "Drunkard"])("uses the same information rules and durable identity for %s", variant => {
    let s = game();
    if (variant === "Actor") { s.roleAssignments.source = "a04"; s.actorCopiedRole = "e04"; }
    if (variant === "Dog") { s.roleAssignments.source = "a02"; s.dogWolfStates.source = { ...createDogWolfState(), ownerPlayerId: "first" }; }
    if (variant === "Mime") { s.roleAssignments.source = "a03"; s.mimeCopiedRole = "e04"; s.mimeMechanicalRole = "e04"; }
    if (variant === "Collector") { s.roleAssignments.source = "t05"; s.collectorCopies.source = { id: "acquisition", playerId: "first", role: "e04", expiresAfterNight: 2, powerState: { ...EMPTY_POWER_STATE } }; }
    if (variant === "Drunkard") { s.roleAssignments.source = "a01"; s.drunkardReplacementRole = "e04"; }
    s = resolveEyeInformation(s, "source", "e04", { ...context(s, true), illusions: new Set(["first"]) });
    const saved = findInformation(restored(s), "source", "e04")!;
    expect(saved.cards[0].roleId).toBe("m11"); expect(saved.cards[1].roleId).not.toBe("v02");
    const again = resolveEyeInformation(s, "source", "e04", { ...context(s, true), illusions: new Set(["first"]) });
    expect(findInformation(again, "source", "e04")).toEqual(saved);
  });

  it.each(["v02", "v03", "v05", "v28"] as const)("gives applicable illusion priority over poison to %s", role => {
    const players = [observer("source", 0), observer("evil", 1, { evil: true, illusion: true, alert: true }), observer("other", 2)];
    expect(resolveObservation(role, "source", true, players)).toEqual({ kind: "confused" });
  });

  it("limits Raven and Swan confusion to living Evil illusions while preserving their counts and poison", () => {
    const players = [observer("source", 0), observer("good", 1, { illusion: true }), observer("evil", 2, { evil: true }), observer("other", 3, { evil: true })];
    expect(resolveObservation("v03", "source", false, players)).toEqual({ kind: "count", value: 2 });
    expect(resolveObservation("v03", "source", true, players)).toEqual({ kind: "count", value: 1 });
    expect(resolveObservation("v28", "source", false, players)).toEqual({ kind: "count", value: 1 });
    expect(resolveObservation("v28", "source", true, players)).toEqual({ kind: "count", value: 0 });
    players[2].illusion = true;
    for (const role of ["v03", "v28"] as const) {
      expect(resolveObservation(role, "source", false, players)).toEqual({ kind: "confused" });
      expect(resolveObservation(role, "source", true, players)).toEqual({ kind: "confused" });
    }
    players[2].dead = true; players[2].illusion = true;
    expect(resolveObservation("v03", "source", false, players)).toEqual({ kind: "count", value: 1 });
    expect(resolveObservation("v28", "source", false, players)).toEqual({ kind: "count", value: 0 });
  });

  it("reports every visible living Housemaid distance and is false even when everyone is poisoned", () => {
    const players = Array.from({ length: 7 }, (_, i) => observer(String(i), i, { poisoned: true }));
    expect(resolveObservation("v20", "0", false, players)).toEqual({ kind: "distances", values: [0, 1, 1, 2, 2, 3, 3] });
    expect(resolveObservation("v20", "0", true, players)).toEqual({ kind: "distances", values: [1, 1, 2, 2, 3, 3] });
    expect(resolveObservation("v20", "0", true, [players[0]])).toEqual({ kind: "distances", values: [] });
  });

  it("counts both living half-circles through illusions, omitting dead seats and retaining equal distances", () => {
    const players = Array.from({ length: 11 }, (_, i) => observer(String(i), i));
    for (const i of [1, 2, 4, 9]) players[i].poisoned = true;
    players[3].illusion = true;
    expect(resolveObservation("v20", "0", false, players)).toEqual({ kind: "distances", values: [1, 2, 2, 4] });
    players[3].illusion = false;
    expect(resolveObservation("v20", "0", false, players)).toEqual({ kind: "distances", values: [1, 2, 2, 4] });
    players[3].dead = true; players[3].illusion = true;
    expect(resolveObservation("v20", "0", false, players)).toEqual({ kind: "distances", values: [1, 2, 2, 3] });
    players[1].dead = true;
    expect(resolveObservation("v20", "0", false, players)).toEqual({ kind: "distances", values: [1, 2, 2] });
  });

  it("reports poison beyond an illusion and counts an opposite living player only once", () => {
    const players = Array.from({ length: 10 }, (_, i) => observer(String(i), i));
    players[2].illusion = true; players[3].poisoned = true;
    expect(resolveObservation("v20", "0", false, players)).toEqual({ kind: "distances", values: [3] });
    players[5].poisoned = true;
    expect(resolveObservation("v20", "0", false, players)).toEqual({ kind: "distances", values: [3, 5] });
    players[2].illusion = false;
    expect(resolveObservation("v20", "0", false, players)).toEqual({ kind: "distances", values: [3, 5] });
  });

  it("ignores illusions on Housemaid and poisoned players, including when Housemaid is poisoned", () => {
    const players = Array.from({ length: 7 }, (_, i) => observer(String(i), i, { illusion: true, poisoned: [0, 1, 3].includes(i) }));
    expect(resolveObservation("v20", "0", false, players)).toEqual({ kind: "distances", values: [0, 1, 3] });
    expect(resolveObservation("v20", "0", true, players)).toEqual({ kind: "distances", values: [1, 3] });
    for (const player of players) player.poisoned = false;
    expect(resolveObservation("v20", "0", false, players)).toEqual({ kind: "distances", values: [] });
    expect(resolveObservation("v20", "0", true, players)).toEqual({ kind: "distances", values: [0] });
  });

  it("anchors a Prophet-retained Ghost's observation at their seat while counting only living targets", () => {
    const players = [observer("source", 0, { dead: true }), observer("first", 1, { poisoned: true, evil: true }), observer("other", 2), observer("last", 3, { poisoned: true })];
    expect(resolveObservation("v20", "source", false, players)).toEqual({ kind: "distances", values: [1, 1] });
    expect(resolveObservation("v02", "source", false, players)).toEqual({ kind: "signal", value: true });
  });

  it.each(["v21", "v23", "f02", "m02"] as EyeRole[])("applies illusion before poisoned identity for %s and preserves resend targets", role => {
    let s = game(); s.roleAssignments.source = role; s.roleAssignments.copy = "v02";
    s.spiderCaughtBySource.source = ["first"]; s.shamanCharges = 1;
    // Only the target has a limited power, and only the target is eligible for Spy.
    const ctx = { ...context(s, true), illusions: new Set(["first"]), seerTargetId: "first",
      players: roster(["source", "first"]), abilities: { first: "e03" as const } };
    s = resolveEyeInformation(s, "source", role, ctx);
    expect(findInformation(s, "source", role)?.cards[0].roleId).toBe("m11");
    const saved = findInformation(s, "source", role);
    const random = vi.fn(() => .9);
    s = resolveEyeInformation(restored(s), "source", role, { ...ctx, random });
    expect(findInformation(s, "source", role)).toEqual(saved); expect(random).not.toHaveBeenCalled();
  });

  it("preserves an empty answer when v21 has no living eligible target or f02 has no unseen eligible target", () => {
    let lamp = game(); lamp.roleAssignments.source = "v21"; lamp.roleAssignments.first = "e03";
    lamp.permanentlyDead = new Set(Object.keys(lamp.roleAssignments).filter(id => id !== "source"));
    lamp = resolveEyeInformation(lamp, "source", "v21", context(lamp));
    const lampResult = findInformation(lamp, "source", "v21")!;
    expect(lampResult).toMatchObject({ cards: [], targetIds: [], observations: [] });
    expect(lamp.sourceEffects.applications).toEqual([]);
    expect(findInformation(resolveEyeInformation(restored(lamp), "source", "v21", context(lamp)), "source", "v21")).toEqual(lampResult);

    let spy = game(); spy.roleAssignments.source = "f02";
    for (const id of Object.keys(spy.roleAssignments).filter(id => id !== "source")) {
      spy = applySourceEffect(spy, { source: effectSource(spy, "source", "f02"), targetId: id, effect: "spied_on" });
    }
    const priorApplications = spy.sourceEffects.applications.length;
    spy = resolveEyeInformation(spy, "source", "f02", context(spy));
    const spyResult = findInformation(spy, "source", "f02")!;
    expect(spyResult).toMatchObject({ cards: [], targetIds: [], observations: [] });
    expect(spy.sourceEffects.applications).toHaveLength(priorApplications);
    expect(findInformation(resolveEyeInformation(restored(spy), "source", "f02", context(spy)), "source", "f02")).toEqual(spyResult);
  });

  it("does not acquire or spend Mime's power when there is no eligible living character", () => {
    const s = game(); s.roleAssignments.source = "a03";
    expect(resolveEyeInformation(s, "source", "a03", { ...context(s), mimeCandidates: [] })).toBe(s);
  });

  it("resends Spy without advancing history, after an unrelated update", () => {
    let s = game(); s.roleAssignments.source = "f02";
    s = resolveEyeInformation(s, "source", "f02", context(s));
    const result = findInformation(s, "source", "f02")!;
    expect(sourceHasHistory(s, "source", result.targetIds[0], ["spied_on"])).toBe(true);
    s = resolveEyeInformation(restored(s), "source", "f02", context(s));
    expect(s.sourceEffects.applications.filter(a => a.effect === "spied_on")).toHaveLength(1);
    expect(findInformation(s, "source", "f02")).toMatchObject({ id: result.id, revision: 1, targetIds: result.targetIds });
  });

  it("lets Spy see permanently dead Ghosts without repeating them, excluding self/Travellers, and returns an absent role when poisoned", () => {
    let s = createGMGameState();
    s.roleAssignments = { spy: "f02", ghost: "v02", traveller: "t02" };
    s.permanentlyDead = new Set(["ghost"]);
    const players = [
      { id: "spy", name: "spy", seat_position: 0 },
      { id: "ghost", name: "ghost", seat_position: 1 },
      { id: "traveller", name: "traveller", seat_position: 2, is_traveller: true },
    ];
    const ctx: InformationContext = { players, abilities: s.roleAssignments, illusions: new Set(), poisoned: false, random: () => 0 };
    s = resolveEyeInformation(s, "spy", "f02", ctx);
    const result = findInformation(s, "spy", "f02")!;
    expect(result.targetIds).toEqual(["ghost"]);
    expect(result.cards).toEqual([{ roleId: "v02" }]);
    expect(sourceHasHistory(s, "spy", "ghost", ["spied_on"])).toBe(true);

    // Next night: Ghost is already spied on, Traveller and self stay excluded.
    s = { ...s, gameplay: { ...s.gameplay, cycle: { ...s.gameplay.cycle, id: "cycle-2" } }, informationResults: [] };
    const next = resolveEyeInformation(s, "spy", "f02", ctx);
    expect(findInformation(next, "spy", "f02")?.targetIds).toEqual([]);
    expect(findInformation(next, "spy", "f02")?.cards).toEqual([]);

    // Poisoned Spy targeting the Ghost receives an absent role.
    let poisonedState = createGMGameState();
    poisonedState.roleAssignments = { spy: "f02", ghost: "v02" };
    poisonedState.permanentlyDead = new Set(["ghost"]);
    poisonedState = resolveEyeInformation(poisonedState, "spy", "f02", {
      players: [{ id: "spy", name: "spy", seat_position: 0 }, { id: "ghost", name: "ghost", seat_position: 1 }],
      abilities: poisonedState.roleAssignments,
      illusions: new Set(),
      poisoned: true,
      random: () => 0,
    });
    const poisonedCard = findInformation(poisonedState, "spy", "f02")!.cards[0].roleId;
    expect(Object.values(poisonedState.roleAssignments)).not.toContain(poisonedCard);
  });

  it("includes permanently dead non-Traveller roles in Mime copy candidates while preserving all other guards", () => {
    const baseInput = (overrides: Partial<Parameters<typeof getMimeCopyCandidates>[0]> = {}) => ({
      mimeId: "mime",
      roleAssignments: {
        mime: "a03" as RoleId,
        ghostSeer: "v02" as RoleId,
        ghostDrunk: "a01" as RoleId,
        ghostDog: "a02" as RoleId,
        ghostDogOwner: "v03" as RoleId,
        ownerlessDog: "a02" as RoleId,
        traveller: "t02" as RoleId,
        shaman: "e03" as RoleId,
        nonMime: "m10" as RoleId,
      },
      effectiveRoleAssignments: {
        mime: "a03" as RoleId,
        ghostSeer: "v02" as RoleId,
        ghostDrunk: "v04" as RoleId,
        ghostDog: "a02" as RoleId,
        ghostDogOwner: "v03" as RoleId,
        ownerlessDog: "a02" as RoleId,
        traveller: "t02" as RoleId,
        shaman: "e03" as RoleId,
        nonMime: "m10" as RoleId,
      },
      abilityRoleAssignments: {
        mime: "a03" as RoleId,
        ghostSeer: "v02" as RoleId,
        ghostDrunk: "v04" as RoleId,
        ghostDog: "a02" as RoleId,
        ghostDogOwner: "v03" as RoleId,
        ownerlessDog: "a02" as RoleId,
        traveller: "t02" as RoleId,
        shaman: "e03" as RoleId,
        nonMime: "m10" as RoleId,
      },
      travellerPlayerIds: new Set(["traveller"]),
      playerStatuses: {},
      playerEffects: {},
      permanentlyDead: new Set(["ghostSeer", "ghostDrunk", "ghostDog", "ghostDogOwner"]),
      dogWolfPlayerIds: ["ghostDog", "ownerlessDog"],
      dogWolfStates: {
        ghostDog: { ...createDogWolfState(), ownerPlayerId: "ghostDogOwner" },
        ownerlessDog: createDogWolfState(),
      },
      drunkardReplacementRole: "v04" as RoleId,
      illusionPlayerIds: new Set<string>(),
      poisonedPlayerIds: new Set<string>(),
      lastNightDeadPlayerIds: [],
      seerVictims: new Set<string>(),
      abilityGhosts: [],
      random: () => 0,
      ...overrides,
    });

    const candidates = getMimeCopyCandidates(baseInput());
    expect(candidates).toEqual(expect.arrayContaining([
      { displayRole: "v02", mechanicalRole: "v02", cornerRole: null },
      { displayRole: "a01", mechanicalRole: "v04", cornerRole: "v04" },
      { displayRole: "a02", mechanicalRole: "v03", cornerRole: "v03" },
      { displayRole: "v03", mechanicalRole: "v03", cornerRole: null },
    ]));
    const roles = candidates.map((c) => c.displayRole);
    expect(roles).not.toContain("a03"); // self
    expect(roles).not.toContain("t02"); // Traveller
    expect(roles).not.toContain("m10"); // excluded from MIME_COPY_ROLES
    expect(roles).not.toContain("e03"); // unmet tonight condition (no Red-X)

    // An ownerless Dog alone (no owner, no independentRole) yields no a02 candidate.
    const ownerlessOnly = getMimeCopyCandidates(baseInput({
      roleAssignments: { mime: "a03", ownerlessDog: "a02" },
      effectiveRoleAssignments: { mime: "a03", ownerlessDog: "a02" },
      abilityRoleAssignments: { mime: "a03", ownerlessDog: "a02" },
      permanentlyDead: new Set(),
      dogWolfPlayerIds: ["ownerlessDog"],
      dogWolfStates: { ownerlessDog: createDogWolfState() },
    }));
    expect(ownerlessOnly).toEqual([]);

    // Dead Dog with an independentRole (e.g. Wild Child / Actor inheritance) is still copyable.
    const independent = getMimeCopyCandidates(baseInput({
      roleAssignments: { mime: "a03", ghostDog: "a02" },
      effectiveRoleAssignments: { mime: "a03", ghostDog: "a02" },
      abilityRoleAssignments: { mime: "a03", ghostDog: "a02" },
      permanentlyDead: new Set(["ghostDog"]),
      dogWolfPlayerIds: ["ghostDog"],
      dogWolfStates: { ghostDog: { ...createDogWolfState(), independentRole: "v05" } },
    }));
    expect(independent).toEqual([{ displayRole: "a02", mechanicalRole: "v05", cornerRole: "v05" }]);
  });

  it("never rerolls Mime or resets spent copied state on resend", () => {
    let s = game(); s.roleAssignments.source = "a03";
    s = resolveEyeInformation(s, "source", "a03", { ...context(s), mimeCandidates: [{ displayRole: "e03", mechanicalRole: "e03", cornerRole: null }] });
    s.mimePowerState.shamanCharges = 2;
    s = resolveEyeInformation(restored(s), "source", "a03", { ...context(s), mimeCandidates: [] });
    s = resolveEyeInformation(s, "source", "a03", { ...context(s), mimeCandidates: [] });
    expect(s.mimeMechanicalRole).toBe("e03"); expect(s.mimePowerState.shamanCharges).toBe(2);
    expect(findInformation(s, "source", "a03")?.revision).toBe(1);
  });

  it("shows every remaining successful killer, respecting per-source illusion and saved/prevented/reverted contributions", () => {
    let s = game(); s.roleAssignments.source = "v01";
    for (const [role, actor, blocked] of [["e01", null, false], ["v08", "hunter", false], ["s02", "first", false], ["e01", null, true]] as const) {
      s = applyAttack(s, { source: { kind: actor ? "player" : "pack", playerId: actor, powerId: role, mechanicalRole: role, label: role }, attackKind: actor ? "individual" : "group-hunt", targetId: "second", selectedTargetId: "second", blocked, intrinsicProtection: false, bypassProtection: false, observations: [] }).state;
    }
    s = resolveEyeInformation(s, "source", "v01", { ...context(s), illusions: new Set(["hunter"]) });
    expect(findInformation(s, "source", "v01")?.cards.map(c => c.roleId)).toEqual(["e01", "m11", "s02"]);
    s = revertAttackEvent(s, s.gameplay.attacks.events[0].id);
    // Correcting a current action reconciles its delivered answer.
    s = resolveEyeInformation(s, "source", "v01", context(s));
    expect(findInformation(s, "source", "v01")?.cards).toHaveLength(2);
    s = resolveEyeInformation(s, "source", "v01", context(s));
    expect(findInformation(s, "source", "v01")?.cards).toHaveLength(2);
    s = saveAttacks(s, "second", effectSource(s, "source", "e03"));
    s = resolveEyeInformation(s, "source", "v01", context(s));
    expect(findInformation(s, "source", "v01")?.cards).toEqual([]);
    expect(presentInformationCard({ roleId: "t02", answer: "suicide" }, "en").label).toBe("Suicide");
  });
});

describe("information from resolved contributions", () => {
  it("removes only a corrected Shaman save's clothing and preserves the independent attack's clothing", () => {
    let s = game(); s.roleAssignments.source = "e03";
    const source = effectSource(s, "hunter", "v08");
    s = applyAttack(s, { source, attackKind: "individual", targetId: "second", selectedTargetId: "second", blocked: false, intrinsicProtection: false, bypassProtection: false,
      observations: makeAttackObservations("second", source, "individual") }).state;
    s = saveAttacks(s, "second", effectSource(s, "source", "e03"), false, true);
    expect(s.playerEffects.source.has("clothes_bloodied")).toBe(true);
    s = revertAttackEvent(restored(s), s.gameplay.attacks.events[s.gameplay.attacks.events.length - 1].id);
    expect(s.playerEffects.source.has("clothes_bloodied")).toBe(false);
    expect(s.playerEffects.second.has("clothes_bloodied")).toBe(true);
  });

  it("derives Gypsy's stains from the transfer without clearing an independent poison's stains", () => {
    let s = game(); s.roleAssignments.source = "v12";
    s = applySourceEffect(s, { source: effectSource(s, "hunter", "e02"), targetId: "first", effect: "poison", observations: [{ playerId: "first", effect: "clothes_stained" }] });
    s = transferPoison(s, effectSource(s, "source", "v12"), "first", "source");
    const transfer = s.sourceEffects.transfers[0].id;
    expect(s.playerEffects.source.has("clothes_stained")).toBe(true);
    s = applySourceEffect(s, { source: effectSource(s, "copy", "e02"), targetId: "source", effect: "poison", observations: [{ playerId: "source", effect: "clothes_stained" }] });
    const independent = s.sourceEffects.applications[s.sourceEffects.applications.length - 1].id;
    s = revertSourceEffect(restored(s), transfer);
    expect(s.playerEffects.source.has("clothes_stained")).toBe(true);
    s = revertSourceEffect(s, independent);
    expect(s.playerEffects.source.has("clothes_stained")).toBe(false);
    expect(s.playerEffects.first.has("clothes_stained")).toBe(true);
  });

  it("allows the later Lamplighter call to char clothes after an earlier confession", () => {
    let s = game(); s.roleAssignments.source = "v21";
    s = cleanClothes(s, "source", "confession");
    s = resolveEyeInformation(s, "source", "v21", { ...context(s), abilities: { first: "e03" } });
    expect(projectSourceEffects(restored(s)).playerEffects.source.has("clothes_charred")).toBe(true);
  });

  it("keeps Lamp and Monkey observations durable through manual counter edits and cleans them without restaining on resend", () => {
    let s = game(); s.roleAssignments.source = "v21";
    s = resolveEyeInformation(s, "source", "v21", { ...context(s), abilities: { first: "e03" } });
    s = projectSourceEffects(s); expect(s.playerEffects.source.has("clothes_charred")).toBe(true);
    s = projectSourceEffects(resolveEyeInformation(cleanClothes(restored(s), "source"), "source", "v21", context(s)));
    expect(s.playerEffects.source.has("clothes_charred")).toBe(false);
    s.nightNumber = 2; s.gameplay.cycle.nightNumber = 2;
    s.phoneSessions.monkey = { id: "monkey-result", lineKey: "monkey", sourcePlayerId: "copy", mode: PHONE_MODE.MONKEY_TAMER_REVEAL, participantIds: ["copy"], votes: {}, sequences: {}, informationInputs: "[]", conditions: captureInformationConditions(s, "copy", false, new Set()), monkeyReveal: { targetPlayerId: "first", roleId: "e01", evil: true } };
    s = projectSourceEffects(s); expect(s.playerEffects.copy.has("clothes_bloodied")).toBe(true);
    s.monkeyDisabled = false; s = projectSourceEffects(restored(s)); expect(s.playerEffects.copy.has("clothes_bloodied")).toBe(true);
    s = projectSourceEffects(cleanClothes(s, "copy")); expect(s.playerEffects.copy.has("clothes_bloodied")).toBe(false);
  });

  it("derives Lover damage from its relationship action while preserving an independent attack", () => {
    let s = game(); s.roleAssignments.source = "s01";
    s = projectSourceEffects(toggleLover(s, "second", "source"));
    const relationship = s.relationships.actions[0].id;
    expect(s.playerEffects.second.has("clothes_damaged")).toBe(true);
    const source = effectSource(s, "hunter", "v08");
    const hit = applyAttack(s, { source, attackKind: "individual", targetId: "second", selectedTargetId: "second", blocked: true, intrinsicProtection: false, bypassProtection: false,
      observations: makeAttackObservations("second", source, "individual") });
    s = projectSourceEffects(revertRelationship(hit.state, relationship));
    expect(s.playerEffects.second.has("clothes_damaged")).toBe(true);
    s = revertAttackEvent(s, hit.attack.id); expect(s.playerEffects.second.has("clothes_damaged")).toBe(false);
  });

  it("projects only damage for poisoned hunts, preserving independent clothes and correcting each attempt", () => {
    const s = game(); s.roleAssignments.copy = "m02";
    const source = effectSource(s, "first", "e01");
    s.playerEffects.second = new Set(["clothes_stained"]);
    const input = { source, attackKind: "group-hunt" as const, targetId: "second", selectedTargetId: "second", blocked: true,
      intrinsicProtection: false, bypassProtection: false, observations: makeAttackObservations("second", source, "group-hunt", [], ["first", "copy"], true) };
    const a = applyAttack(s, input), b = applyAttack(a.state, input);
    const after = projectAttackState(restored(revertAttackEvent(b.state, a.attack.id)));
    for (const id of ["first", "copy"]) {
      expect(after.playerEffects[id].has("clothes_damaged")).toBe(true);
      expect(after.playerEffects[id].has("clothes_bloodied")).toBe(false);
    }
    expect([...after.playerEffects.second].filter(e => e.startsWith("clothes_"))).toEqual(["clothes_stained"]);
    expect(clothingNumbers(after.playerEffects.first)).toEqual([4]);
    expect(seerTargets(after).size).toBe(0);
    expect(revertAttackEvent(after, b.attack.id).playerEffects.first?.has("clothes_damaged")).toBeFalsy();
  });

  it.each([[true, false], [false, true], [true, true]])("keeps a Seer choice through immunity=%s and save=%s", (immune, save) => {
    const s = game(); s.roleAssignments.source = "m02";
    const a = applyAttack(s, { source: effectSource(s, "first", "e01"), attackKind: "group-hunt", targetId: "second",
      selectedTargetId: "second", blocked: false, intrinsicProtection: immune, bypassProtection: false, observations: [] });
    const before = save ? saveAttacks(a.state, "second", effectSource(s, "copy", "e03")) : a.state;
    expect(seerTargets(restored(before))).toEqual(new Set(["second"]));
    const after = resolveEyeInformation(before, "source", "m02", { ...context(before), seerTargetId: "second" });
    expect(findInformation(after, "source", "m02")?.cards[0].roleId).toBe("v02");
    expect(after.playerStatuses.second).not.toBe("dead-this-night");
    expect(after.gameplay.attacks.events).toEqual(before.gameplay.attacks.events);
    expect(seerTargets(revertAttackEvent(before, a.attack.id)).size).toBe(0);
  });

  it("keeps Bunny's group-hunt attempt through prevention and save, excluding individual attacks and Vintner poison", () => {
    let s = game(); const source = effectSource(s, "first", "s02");
    const hunt = applyAttack(s, { source: { ...source, kind: "pack", playerId: null }, attackKind: "group-hunt", targetId: "second", selectedTargetId: "second", blocked: true, intrinsicProtection: false, bypassProtection: false, observations: makeAttackObservations("second", source, "group-hunt") }); s = hunt.state;
    expect(s.playerEffects.second.has("alert")).toBe(true);
    s = applySourceEffect(s, { source: effectSource(s, "source", "v24"), targetId: "second", effect: "poison" });
    s = revertAttackEvent(s, hunt.attack.id);
    expect(s.playerEffects.second.has("alert")).toBe(false);
    s = applyAttack(s, { source, attackKind: "individual", targetId: "second", selectedTargetId: "second", blocked: false, intrinsicProtection: false, bypassProtection: false, observations: makeAttackObservations("second", source, "individual") }).state;
    expect(s.playerEffects.second.has("alert")).toBe(false);
    s = applySourceEffect(s, { source: effectSource(s, "hunter", "e02"), targetId: "second", effect: "poison", observations: [{ playerId: "second", effect: "alert" }] });
    expect(s.playerEffects.second.has("alert")).toBe(true);
    s = revertSourceEffect(s, s.sourceEffects.applications[s.sourceEffects.applications.length - 1].id);
    expect(s.playerEffects.second.has("alert")).toBe(false);
  });

  it("retains independent clothes through correction, confession, refresh and later actions", () => {
    let s = game();
    s = applySourceEffect(s, { source: effectSource(s, "source", "v15"), targetId: "second", effect: "burned" });
    const burn = s.sourceEffects.applications[0].id;
    const hit = () => { const source = effectSource(s, "hunter", "v08"); const result = applyAttack(s, { source, attackKind: "individual", targetId: "second", selectedTargetId: "second", blocked: true, intrinsicProtection: false, bypassProtection: false, observations: makeAttackObservations("second", source, "individual") }); s = result.state; return result.attack.id; };
    const first = hit(), second = hit();
    s = revertAttackEvent(s, first); expect(s.playerEffects.second.has("clothes_damaged")).toBe(true);
    s = cleanClothes(s, "second"); s = projectSourceEffects(projectAttackState(restored(s)));
    expect([...s.playerEffects.second].filter(e => e.startsWith("clothes_"))).toEqual([]);
    expect(s.playerEffects.second.has("burned")).toBe(true); expect(s.clothesPersistentCharredPlayerIds.has("second")).toBe(false);
    const later = hit(); expect(s.playerEffects.second.has("clothes_damaged")).toBe(true);
    s = revertAttackEvent(s, later); expect(s.playerEffects.second.has("clothes_damaged")).toBe(false);
    s = revertAttackEvent(s, second); s = revertSourceEffect(s, burn);
    expect([...s.playerEffects.second].filter(e => e.startsWith("clothes_"))).toEqual([]);
  });
});

describe("selected phone information", () => {
  const world = (): PhoneWorld => ({ packBlocked: false, players: roster(["source", "one", "two"]).map(p => ({ ...p, dead: false, redX: false, werewolfTurned: false, evil: p.id !== "source", mime: false, canWake: true, powerless: false, abilityRole: p.id === "source" ? "v26" : "e01", displayRole: p.id === "source" ? "v26" : p.id === "one" ? "e01" : "e02" })) });
  it("uses any other current character, including Evil Ghosts, for a poisoned Monkey self-inspection", () => {
    const w = world(); w.players[0].actingPoisoned = true; w.players[1].dead = true; w.players[2].dead = true;
    const result = resolveMonkeyReveal("source", "source", w)!;
    expect(["e01", "e02"]).toContain(result.roleId); expect(result.evil).toBe(true);
    w.players[1].illusion = true;
    expect(resolveMonkeyReveal("source", "one", w)?.roleId).toBe("m11");
  });
  it("confuses Fox, Investigator and Washerwoman before poison while Gypsy ignores illusions", () => {
    const w = world(); w.players[0].actingPoisoned = true; w.players[1].illusion = true; w.players[1].poisoned = true;
    expect(resolveFoxReveal("source", "one", w)?.result).toBe("confused");
    expect(resolveInvestigatorReveal("source", "one", w)).toMatchObject({ confused: true });
    expect(resolveWasherwomanReveal("source", "one", w)).toMatchObject({ confused: true, numbers: [] });
    expect(resolveGypsyReveal("one", w)?.reveal.poisoned).toBe(true);
    const session: PhoneSession = { id: "resolved", lineKey: "line", mode: PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK, sourcePlayerId: "source", participantIds: ["source"], votes: {}, sequences: {}, investigatorReveal: { targetPlayerId: "one", playerIds: ["source", "one", "two"], count: 1 } };
    expect(reconcilePhoneInformation({ ...session, informationInputs: "changed" }, w)).toMatchObject({ id: "resolved", resultRevision: 2, investigatorReveal: { confused: true } });
  });

  it("rejects malformed durable results and phone sessions at the application boundary", () => {
    const s = resolveEyeInformation(game(), "source", "e04", context(game()));
    for (const change of [(v: GMGameState) => { v.informationResults[0].cards[0].roleId = "unknown" as RoleId; },
      (v: GMGameState) => { v.informationResults[0].revision = 0; },
      (v: GMGameState) => { v.phoneSessions.bad = { id: "bad" } as PhoneSession; }]) {
      const draft = structuredClone(s); change(draft); expect(decodeGMCheckpoint(encodeGMCheckpoint(draft))).toBeNull();
    }
    expect(decodeGMCheckpoint({ ...encodeGMCheckpoint(s) as object, version: 9 })).toBeNull();
  });

  it("handles Spider Tamer (v23) zero-eligible sleep suppression and Illusion override when poisoned", () => {
    const s = game();
    s.roleAssignments = { source: "v23", first: "e02", second: "e03", third: "v02" };
    s.spiderCaughtBySource = { source: ["first", "second"] };
    expect(hasSpiderDisplayableCards(s, "source", s.roleAssignments, new Set(), true)).toBe(false);
    const singleCaught = { ...s, spiderCaughtBySource: { source: ["first"] } };
    expect(hasSpiderDisplayableCards(singleCaught, "source", singleCaught.roleAssignments, new Set(["first"]), true)).toBe(true);
    expect(findInformation(resolveEyeInformation(singleCaught, "source", "v23", {
      ...context(singleCaught, true), illusions: new Set(["first"]),
    }), "source", "v23")?.cards.map(c => c.roleId)).toEqual(["m11"]);
  });

  it("lets Mime (a03) copy Actor (a04) as dual card only when Actor actively copies an eligible Mime role", () => {
    const base = {
      mimeId: "mime",
      travellerPlayerIds: new Set<string>(),
      playerStatuses: {},
      playerEffects: {},
      permanentlyDead: new Set<string>(),
      dogWolfPlayerIds: [],
      dogWolfStates: {},
      drunkardReplacementRole: null,
      illusionPlayerIds: new Set<string>(),
      poisonedPlayerIds: new Set<string>(),
      lastNightDeadPlayerIds: [],
      seerVictims: new Set<string>(),
      abilityGhosts: [],
      random: () => 0,
    };
    const roleAssignments = { mime: "a03" as RoleId, actor: "a04" as RoleId };
    // Before inheritance: excluded.
    expect(getMimeCopyCandidates({ ...base, roleAssignments, effectiveRoleAssignments: roleAssignments, abilityRoleAssignments: roleAssignments })).toEqual([]);
    // Actively copying Mime-eligible v02: dual card { a04, v02, v02 }.
    const copyingBear = { ...roleAssignments, actor: "v02" as RoleId };
    expect(getMimeCopyCandidates({ ...base, roleAssignments, effectiveRoleAssignments: copyingBear, abilityRoleAssignments: copyingBear }))
      .toEqual([{ displayRole: "a04", mechanicalRole: "v02", cornerRole: "v02" }]);
    // Actively copying non-Mime role l03: excluded.
    const copyingSister = { ...roleAssignments, actor: "l03" as RoleId };
    expect(getMimeCopyCandidates({ ...base, roleAssignments, effectiveRoleAssignments: copyingSister, abilityRoleAssignments: copyingSister })).toEqual([]);
  });

  it("computes Lamplighter (v21) expanded 20-role checkboxes including t11 and excluding t01/t10", () => {
    const s = createGMGameState();
    s.roleAssignments = { lamp: "v21", actor: "a04", fox: "v04", monkey: "v26", gun: "t03", collector: "t05", harlot: "t08", bone: "t09", med: "t10", doom: "t11", lawyer: "t01" };
    s.actorIdolUses = 1; s.foxDisabled = true; s.monkeyDisabled = false;
    s.usedTravellerPowerIds = new Set(["gun", "harlot"]);
    s.travellerUses = { bone: 2, doom: 1 };
    expect(getLamplighterCheckboxes(s, "actor", "a04")).toEqual([true, false]);
    expect(getLamplighterCheckboxes(s, "fox", "v04")).toEqual([true]);
    expect(getLamplighterCheckboxes(s, "monkey", "v26")).toEqual([false]);
    expect(getLamplighterCheckboxes(s, "gun", "t03")).toEqual([true]);
    expect(getLamplighterCheckboxes(s, "collector", "t05")).toEqual([false]);
    expect(getLamplighterCheckboxes(s, "harlot", "t08")).toEqual([true]);
    expect(getLamplighterCheckboxes(s, "bone", "t09")).toEqual([true, true]);
    expect(getLamplighterCheckboxes(s, "doom", "t11")).toEqual([true, false]);

    // t11 Doomsayer is eligible while t01 Lawyer and t10 Medium are excluded.
    const doomOnly = createGMGameState();
    doomOnly.roleAssignments = { lamp: "v21", doom: "t11", med: "t10", lawyer: "t01" };
    doomOnly.travellerUses = { doom: 1 };
    const res = resolveEyeInformation(doomOnly, "lamp", "v21", context(doomOnly, false));
    expect(findInformation(res, "lamp", "v21")?.cards).toEqual([{ roleId: "t11", checkboxes: [true, false] }]);
    const excludedOnly = createGMGameState();
    excludedOnly.roleAssignments = { lamp: "v21", med: "t10", lawyer: "t01" };
    const emptyRes = resolveEyeInformation(excludedOnly, "lamp", "v21", context(excludedOnly, false));
    expect(findInformation(emptyRes, "lamp", "v21")?.cards).toEqual([]);
  });

  it("shares Spy spied_on history across a paired Owner and Dog", () => {
    let s = game();
    s.roleAssignments = { spy: "f02", dog: "a02", target: "v02" };
    s.dogWolfStates = { dog: { ownerPlayerId: "spy", ownerSelectedNight: 1, powerState: { ...EMPTY_POWER_STATE }, independentRole: null, objectiveRoleOverride: null, actorCopiedRole: null, actorIdolPlayerId: null, actorIdolUses: 0, actorModeActive: false, adoptiveDadPlayerId: null, enemyPlayerIds: [] } };
    s = applySourceEffect(s, { source: effectSource(s, "spy", "f02"), targetId: "target", effect: "spied_on" });
    expect(hasSharedSpyHistory(s, "spy", "target")).toBe(true);
    expect(hasSharedSpyHistory(s, "dog", "target")).toBe(true);
  });
});
