import { describe, expect, it, vi } from "vitest";
import {
  activeDisguise,
  activeDisguiseTargetId,
  appearsAsWerewolfToBoy,
  compactDisguiserForNextNight,
  disguisedCardForPlayer,
  hasDisguiserInGame,
  reconcileDisguiser,
  setDisguiseTarget,
  spiderGroupHuntDisguisedCard,
} from "@/lib/disguiser";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { startGameplayCycle } from "@/lib/gameplayActions";
import { BEGINNER_ROLE_SET, EVIL_ROLES, INFO_ROLES, LIMITED_USE_ROLES, MIME_COPY_ROLES, NO_UNCONDITIONAL_SCRIPT_ROLES, ROLES, WEB_IMMUNE_ROLES, WEREWOLF_ROLES, isDetectableWerewolfRole, type RoleId } from "@/lib/roles";
import { BEGINNER_PLAYER_ROLES } from "@/lib/beginnerPlayers";
import { ROLE_DISPLAY_ORDER, getRoleGroup, getRoleTeam } from "@/lib/rolePresentation";
import { RULEBOOK_CHARACTERS } from "@/lib/i18n/rulebookContent";
import { getEffectLabel, getRoleLabel } from "@/lib/i18n";
import { STATUS_EFFECT_ICONS } from "@/lib/effectPresentation";
import { applyAttack, revertAttackEvent, saveAttacks } from "@/lib/attackState";
import { applySourceEffect, projectSourceEffects, reconcileSourceEffects, revertSourceEffect } from "@/lib/sourceEffects";
import { finalizeDeaths, returnFromDeath, settleGraveExchanges } from "@/lib/deathLifecycle";
import { resolveEyeInformation, type InformationContext } from "@/lib/informationResolution";
import { captureInformationConditions, findInformation, resolveIdentity, resolveObservation } from "@/lib/information";
import { applyPhoneCommand, getPhoneView, resolveMonkeyReveal, type PhoneSession, type PhoneWorld } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { gmDisplayEffects } from "@/lib/gmEffectPresentation";
import { informationWorld, reconcileCurrentInformation } from "@/lib/informationWorld";
import { resolveObjectives } from "@/lib/objectives";
import { resolveSantaReveal, resolveShepherdReveal } from "@/lib/characterInformation";

function baseGame(roles: Record<string, RoleId>): GMGameState {
  const s = createGMGameState();
  s.rolesAssigned = true;
  s.nightNumber = 2;
  s.gameplay = startGameplayCycle(s.gameplay, 2);
  s.gameCyclePhase = "night";
  s.roleAssignments = { ...roles };
  for (const id of Object.keys(roles)) {
    s.playerStatuses[id] = "alive";
    s.playerEffects[id] = new Set();
  }
  return s;
}

function packAttack(state: GMGameState, targetId: string, blocked = false) {
  const res = applyAttack(state, {
    source: { kind: "pack", label: "e01", mechanicalRole: "e01", playerId: null, powerId: "pack:e01" },
    targetId,
    selectedTargetId: targetId,
    attackKind: "group-hunt",
    blocked,
    intrinsicProtection: false,
    bypassProtection: false,
    observations: [],
  });
  return { state: reconcileDisguiser(res.state), attack: res.attack };
}

function buildPlayers(state: GMGameState) {
  return Object.keys(state.roleAssignments).map((id, seat_position) => ({
    id,
    name: id,
    seat_position,
    is_traveller: false,
  }));
}

function buildPhoneWorld(state: GMGameState): PhoneWorld {
  const base: PhoneWorld = {
    packBlocked: false,
    nightNumber: state.nightNumber,
    players: Object.keys(state.roleAssignments).map((id, seat_position) => ({
      id,
      name: id,
      seat_position,
      dead: state.permanentlyDead.has(id) || state.playerStatuses[id] === "dead",
      redX: state.playerStatuses[id] === "dead-this-night",
      werewolfTurned: false,
      evil: EVIL_ROLES.includes(state.roleAssignments[id]),
      mime: false,
      canWake: true,
      powerless: false,
    })),
  };
  return informationWorld(state, base);
}

describe("Disguiser Werewolf (m10) registration and localization", () => {
  it("registers m10 as an Evil Werewolf after m08 and before m04, excluded from restricted pools", () => {
    expect(ROLES.m10.category).toBe("m");
    expect(getRoleGroup("m10")).toBe("evil");
    expect(getRoleTeam("m10")).toBe("evilBeing");
    expect(EVIL_ROLES).toContain("m10");
    expect(WEREWOLF_ROLES).toContain("m10");
    expect(isDetectableWerewolfRole("m10")).toBe(true);
    expect(BEGINNER_ROLE_SET.has("m10")).toBe(false);
    expect(BEGINNER_PLAYER_ROLES).not.toContain("m10");
    expect(MIME_COPY_ROLES).not.toContain("m10");
    expect(LIMITED_USE_ROLES).not.toContain("m10");
    expect(INFO_ROLES).not.toContain("m10");
    expect(WEB_IMMUNE_ROLES).not.toContain("m10");
    expect(NO_UNCONDITIONAL_SCRIPT_ROLES).not.toContain("m10");
    const m08 = ROLE_DISPLAY_ORDER.indexOf("m08");
    const m10 = ROLE_DISPLAY_ORDER.indexOf("m10");
    const m04 = ROLE_DISPLAY_ORDER.indexOf("m04");
    expect(m10).toBe(m08 + 1);
    expect(m04).toBe(m10 + 1);
  });

  it("provides grammatically accurate EN, PT-PT, and FR names, effect labels, and TOS origins", () => {
    expect(getRoleLabel("m10", "en")).toBe("Disguiser Werewolf");
    expect(getRoleLabel("m10", "pt")).toBe("Lobisomem Disfarçador");
    expect(getRoleLabel("m10", "fr")).toBe("Loup-garou Masqué");
    expect(getEffectLabel("disguise", "en")).toBe("Disguise");
    expect(getEffectLabel("disguise", "pt")).toBe("Disfarce");
    expect(getEffectLabel("disguise", "fr")).toBe("Déguisement");
    expect(STATUS_EFFECT_ICONS.disguise).toBeTruthy();

    expect("lore" in RULEBOOK_CHARACTERS.m10).toBe(false);
    expect(RULEBOOK_CHARACTERS.m10.mainDescription.en[0]).toContain("target");
    expect(RULEBOOK_CHARACTERS.m10.mainDescription.en[0]).not.toMatch(/victim/i);
    expect(RULEBOOK_CHARACTERS.m10.origin).toEqual({
      en: ["Disguiser", { pt: "Town of Salem", fr: "Town of Salem", en: "Town of Salem" }],
      pt: ["Disfarçador", { pt: "Town of Salem", fr: "Town of Salem", en: "Town of Salem" }],
      fr: ["Masqué", { pt: "Town of Salem", fr: "Town of Salem", en: "Town of Salem" }],
    });
    expect(RULEBOOK_CHARACTERS.m09.origin).toEqual({
      en: ["Jester", { pt: "Town of Salem", fr: "Town of Salem", en: "Town of Salem" }],
      pt: ["Bufão", { pt: "Town of Salem", fr: "Town of Salem", en: "Town of Salem" }],
      fr: ["Bouffon", { pt: "Town of Salem", fr: "Town of Salem", en: "Town of Salem" }],
    });
  });
});

describe("Disguiser Werewolf tracking, snapshots, and manual override", () => {
  it("reveals as m10 before any hunt target exists, then tracks unblocked group hunts including saved/protected ones", () => {
    let s = baseGame({ d: "m10", v: "v02", s: "v17", w: "e01", x: "v03" });
    expect(activeDisguiseTargetId(s)).toBeNull();
    expect(disguisedCardForPlayer(s, "d")).toBeNull();

    // Blocked (poisoned) hunt must NOT set Disguise.
    s = packAttack(s, "v", true).state;
    expect(activeDisguiseTargetId(s)).toBeNull();

    // Unblocked hunt on protected/saved target MUST set Disguise and snapshot role at hunt time.
    s.playerEffects.v = new Set(["immunity_full"]);
    const first = packAttack(s, "v", false);
    s = first.state;
    expect(activeDisguiseTargetId(s)).toBe("v");
    expect(activeDisguise(s)?.roleId).toBe("v02");
    expect(disguisedCardForPlayer(s, "d")).toBe("v02");

    // Shaman save does NOT clear the disguise.
    s = saveAttacks(s, "v", { kind: "player", label: "e03", mechanicalRole: "e03", playerId: "s", powerId: "player:s:e03" }, true);
    s = reconcileDisguiser(s);
    expect(activeDisguiseTargetId(s)).toBe("v");
    expect(disguisedCardForPlayer(s, "d")).toBe("v02");

    // Werewolf Cub second hunt replaces target; reverting it restores the first hunt target.
    const second = packAttack(s, "x", false);
    s = second.state;
    expect(activeDisguiseTargetId(s)).toBe("x");
    expect(disguisedCardForPlayer(s, "d")).toBe("v03");

    s = reconcileDisguiser(revertAttackEvent(s, second.attack.id));
    expect(activeDisguiseTargetId(s)).toBe("v");
    expect(disguisedCardForPlayer(s, "d")).toBe("v02");
  });

  it("snapshots role when hunted across resurrection, Grave Robber role swap, and night compaction", () => {
    let s = baseGame({ d: "m10", v: "v02", other: "v05" });
    s = packAttack(s, "v", false).state;
    s.permanentlyDead.add("v");
    s.playerStatuses.v = "dead";

    // Resurrect and swap v's role to v05; disguise must remain v02 on player v.
    s = returnFromDeath(s, "v");
    s.roleAssignments = { ...s.roleAssignments, v: "v05", other: "v02" };
    s = reconcileDisguiser(s);
    expect(activeDisguiseTargetId(s)).toBe("v");
    expect(disguisedCardForPlayer(s, "d")).toBe("v02");

    // Compacting across night boundary carries the active disguise forward.
    s = { ...s, disguiser: compactDisguiserForNextNight(s.disguiser), nightNumber: 3, gameplay: startGameplayCycle(s.gameplay, 3) };
    const restored = decodeGMCheckpoint(encodeGMCheckpoint(s));
    expect(restored).not.toBeNull();
    expect(activeDisguiseTargetId(restored!)).toBe("v");
    expect(disguisedCardForPlayer(restored!, "d")).toBe("v02");
  });

  it("supports manual GM popover toggle on living and dead players without being overwritten by handled hunts", () => {
    let s = baseGame({ d: "m10", living: "v03", dead: "v02" });
    s.permanentlyDead.add("dead");
    s.playerStatuses.dead = "dead";

    s = packAttack(s, "living", false).state;
    expect(activeDisguiseTargetId(s)).toBe("living");

    // Move mark manually to dead player; previous handled hunt must not overwrite it.
    s = setDisguiseTarget(s, "dead", true);
    s = reconcileDisguiser(s);
    expect(activeDisguiseTargetId(s)).toBe("dead");
    expect(disguisedCardForPlayer(s, "d")).toBe("v02");

    // Toggle off.
    s = setDisguiseTarget(s, "dead", false);
    expect(activeDisguiseTargetId(s)).toBeNull();
    expect(disguisedCardForPlayer(s, "d")).toBeNull();
    expect(hasDisguiserInGame(s)).toBe(true);
  });
});

describe("Disguiser Werewolf reveal scope, precedence, and blockers", () => {
  it("replaces card reveals for e04, f02, m02, v23, v26 (keeps power), v25 (living & ghost), and t02", () => {
    let s = baseGame({
      d: "m10", target: "v02", ft: "e04", spy: "f02", seer: "m02",
      spider: "v23", monkey: "v26", priest: "v25", gambler: "t02",
    });
    s = packAttack(s, "target", false).state;
    s.lastNightDeadPlayerIds = ["d"];
    s.spiderCaughtBySource = { spider: ["d"] };

    const ctx = (extra: Partial<InformationContext> = {}): InformationContext => ({
      players: buildPlayers(s),
      abilities: { ...s.roleAssignments },
      illusions: new Set(),
      poisoned: false,
      ...extra,
    });

    // Fortune Teller (e04)
    const afterFt = resolveEyeInformation(s, "ft", "e04", ctx());
    expect(findInformation(afterFt, "ft", "e04")?.cards[0].roleId).toBe("v02");

    // Spy (f02)
    const afterSpy = resolveEyeInformation(s, "spy", "f02", ctx({
      players: buildPlayers(s).filter(p => p.id === "spy" || p.id === "d"),
    }));
    expect(findInformation(afterSpy, "spy", "f02")?.cards[0].roleId).toBe("v02");

    // Werewolf Seer (m02)
    const afterSeer = resolveEyeInformation(s, "seer", "m02", ctx({ seerTargetId: "d" }));
    expect(findInformation(afterSeer, "seer", "m02")?.cards[0].roleId).toBe("v02");

    // Spider Tamer (v23)
    const afterSpider = resolveEyeInformation(s, "spider", "v23", ctx());
    expect(findInformation(afterSpider, "spider", "v23")?.cards).toEqual([{ roleId: "v02" }]);

    // Monkey Tamer (v26): sees disguised Villager card and keeps power (evil: false)
    const world = buildPhoneWorld(s);
    const monkey = resolveMonkeyReveal("monkey", "d", world);
    expect(monkey).toEqual({ targetPlayerId: "d", roleId: "v02", evil: false });

    // Gambler (t02): matches disguised card, not true m10
    const gamblerSession: PhoneSession = {
      id: "g1", lineKey: "normal-t02", mode: PHONE_MODE.GAMBLER_GUESS, sourcePlayerId: "gambler",
      participantIds: ["gambler"], votes: {}, sequences: {}, pendingTargetPlayerId: "d", pendingTargetPlayerIds: ["d"],
    };
    const guessDisguise = applyPhoneCommand(gamblerSession, "gambler", { id: "c1", sessionId: "g1", sequence: 1, type: "guess", targetRoleId: "v02" }, world);
    expect(guessDisguise.session?.gamblerReveal?.correct).toBe(true);
    const guessReal = applyPhoneCommand(gamblerSession, "gambler", { id: "c2", sessionId: "g1", sequence: 1, type: "guess", targetRoleId: "m10" }, world);
    expect(guessReal.session?.gamblerReveal?.correct).toBe(false);

    // Priest (v25) reconciliation (also when d is dead / Ghost)
    s.permanentlyDead.add("d");
    s.playerStatuses.d = "dead";
    const priestSession: PhoneSession = {
      id: "p1", lineKey: "normal-v25", mode: PHONE_MODE.PRIEST_CONFESSION, sourcePlayerId: "priest",
      participantIds: ["priest"], votes: {}, sequences: {},
      priestReveal: { targetPlayerId: "d", roleId: "m10" },
      informationInputs: "[]",
      conditions: captureInformationConditions(s, "priest", false, new Set()),
    };
    s.phoneSessions.p1 = priestSession;
    const rec = reconcileCurrentInformation(s, s, world);
    expect(rec.phoneSessions.p1.priestReveal?.roleId).toBe("v02");
  });

  it("uses disguised-as player alignment when Monkey inspects m10 disguised as Wolf-Dog (a02)", () => {
    let s = baseGame({ d: "m10", dog: "a02", monkey: "v26" });
    s.playerEffects.dog = new Set(["evil_being"]);
    s = packAttack(s, "dog", false).state;
    const world = buildPhoneWorld(s);
    expect(resolveMonkeyReveal("monkey", "d", world)).toEqual({ targetPlayerId: "d", roleId: "a02", evil: true });

    s.playerEffects.dog = new Set(["villager_aligned"]);
    expect(resolveMonkeyReveal("monkey", "d", buildPhoneWorld(s))).toEqual({ targetPlayerId: "d", roleId: "a02", evil: false });
  });

  it("applies Illusion > Poison > Disguise precedence; Coal & Burn suppress while Poison on m10 does not", () => {
    // resolveIdentity precedence
    expect(resolveIdentity("m10", true, true, ["v02", "v03"], () => 0, "v02")).toBe("m11");
    expect(resolveIdentity("m10", true, false, ["v02", "v03"], () => 0, "v02")).toBe("m11");
    expect(resolveIdentity("m10", false, false, ["v02", "v03"], () => 0, "v02")).toBe("v02");
    expect(resolveIdentity("m10", false, true, ["m10", "v02", "v03"], () => 0, "v02")).toBe("v03");

    let s = baseGame({ d: "m10", v: "v02", extra: "v03", ft: "e04", monkey: "v26" });
    s = packAttack(s, "v", false).state;
    s.lastNightDeadPlayerIds = ["d"];

    // Poisoned m10 still disguises
    s.poisonTargetsBySource = { witch: "d" };
    expect(disguisedCardForPlayer(s, "d")).toBe("v02");

    // Coal suppresses
    s.playerEffects.d = new Set(["coal"]);
    expect(disguisedCardForPlayer(s, "d")).toBeNull();

    // Burn suppresses
    s.playerEffects.d = new Set(["burned"]);
    expect(disguisedCardForPlayer(s, "d")).toBeNull();

    // Clear blockers; Illusion overrides Disguise for Monkey and poisoned Monkey excludes both m10 and v02
    s.playerEffects.d = new Set();
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0);
    try {
      const poisonedMonkeyWorld = buildPhoneWorld({ ...s, poisonTargetsBySource: { witch: "monkey" } });
      expect(resolveMonkeyReveal("monkey", "d", poisonedMonkeyWorld)?.roleId).toBe("v03");

      const illusionedWorld = buildPhoneWorld({ ...s, illusionTargetsBySource: { ill: "d" } });
      expect(resolveMonkeyReveal("monkey", "d", illusionedWorld)?.roleId).toBe("m11");
    } finally {
      randomSpy.mockRestore();
    }
  });

  it("never exposes disguisedRole on PhoneView and keeps disguise icon GM-only", () => {
    let s = baseGame({ d: "m10", v: "v02", w: "e01", monkey: "v26" });
    s = packAttack(s, "v", false).state;
    const world = buildPhoneWorld(s);
    const session: PhoneSession = {
      id: "s1", lineKey: "normal-v26", mode: PHONE_MODE.MONKEY_TAMER_REVEAL,
      sourcePlayerId: "monkey", participantIds: ["monkey"], votes: {}, sequences: {},
    };
    const view = getPhoneView(session, "monkey", world, "player")!;
    expect(JSON.stringify(view)).not.toContain("disguisedRole");
    expect(JSON.stringify(view)).not.toContain("disguisedTargetPlayerId");

    const shown = gmDisplayEffects(s, { ...s.roleAssignments }, resolveObjectives(s, []), new Set());
    expect(shown.v.has("disguise")).toBe(true);
    expect(shown.d.has("disguise")).toBe(false);
  });

  it("leaves Lamplighter, alignment/count powers, and non-disguised characters unaffected", () => {
    let s = baseGame({ d: "m10", lamp: "v21", bear: "v02", santa: "x01", shepherd: "v30", v: "v09", w: "e01" });
    s = packAttack(s, "v", false).state;
    // Lamplighter never considers m10 even when disguised as a limited-use role.
    const lampRes = resolveEyeInformation(s, "lamp", "v21", {
      players: buildPlayers(s).filter(p => p.id === "d"),
      abilities: { ...s.roleAssignments },
      illusions: new Set(),
      poisoned: false,
    });
    expect(findInformation(lampRes, "lamp", "v21")?.cards).toEqual([]);

    // Non-card alignment/count checks still see m10 as Evil.
    const obs = resolveObservation("v03", "bear", false, [
      { id: "bear", seat_position: 0, dead: false, evil: false, illusion: false, poisoned: false, alert: false },
      { id: "d", seat_position: 1, dead: false, evil: true, illusion: false, poisoned: false, alert: false },
    ]);
    expect(obs).toEqual({ kind: "count", value: 1 });
    const world = buildPhoneWorld(s);
    expect(resolveSantaReveal("santa", "d", world)?.effect).toBe("coal");
    expect(resolveShepherdReveal("shepherd", ["d", "v"], world)?.sameAlignment).toBe(false);
  });

  it("keeps pre-hunt answers unchanged after a later normal hunt, but reconciles on hunt revert or manual override", () => {
    let before = baseGame({ d: "m10", t1: "v02", t2: "v03", ft: "e04" });
    before.lastNightDeadPlayerIds = ["d"];
    before = resolveEyeInformation(before, "ft", "e04", {
      players: buildPlayers(before),
      abilities: { ...before.roleAssignments },
      illusions: new Set(),
      poisoned: false,
    });
    expect(findInformation(before, "ft", "e04")?.cards[0].roleId).toBe("m10");

    // A later normal group hunt does NOT retroactively rewrite the earlier answer.
    const afterHunt = packAttack(before, "t1", false).state;
    const afterReconcile = reconcileCurrentInformation(before, afterHunt, buildPhoneWorld(afterHunt));
    expect(findInformation(afterReconcile, "ft", "e04")?.cards[0].roleId).toBe("m10");

    // Manual GM override DOES reconcile current-night answers.
    const afterManual = setDisguiseTarget(afterReconcile, "t2", true);
    const reconciledManual = reconcileCurrentInformation(afterReconcile, afterManual, buildPhoneWorld(afterManual));
    expect(findInformation(reconciledManual, "ft", "e04")?.cards[0].roleId).toBe("v03");

    // Reverting the hunt that created a saved disguise reconciles back.
    const huntState = packAttack(before, "t1", false).state;
    const postHuntFt = resolveEyeInformation(huntState, "ft", "e04", {
      players: buildPlayers(huntState),
      abilities: { ...huntState.roleAssignments },
      illusions: new Set(),
      poisoned: false,
      conditions: captureInformationConditions(huntState, "ft", false, new Set()),
    });
    const attackId = huntState.gameplay.attacks.events[0].id;
    const reverted = reconcileDisguiser(revertAttackEvent(postHuntFt, attackId));
    const reconciledRevert = reconcileCurrentInformation(postHuntFt, reverted, buildPhoneWorld(reverted));
    expect(findInformation(reconciledRevert, "ft", "e04")?.cards[0].roleId).toBe("m10");
  });

  it("supports Actor copying m10 and enforces checkpoint v22 validation", () => {
    let s = baseGame({ actor: "a04", deadIdol: "m10", v: "v02" });
    s.permanentlyDead.add("deadIdol");
    s.playerStatuses.deadIdol = "dead";
    s.actorCopiedRole = "m10";
    s = packAttack(s, "v", false).state;
    expect(disguisedCardForPlayer(s, "actor")).toBe("v02");

    // Source effect Coal on actor suppresses actor's copied disguise.
    s = projectSourceEffects(applySourceEffect(s, {
      source: { kind: "player", label: "x01", mechanicalRole: "x01", playerId: null, powerId: "player:santa:x01" },
      targetId: "actor",
      effect: "coal",
    }));
    expect(disguisedCardForPlayer(s, "actor")).toBeNull();

    // Valid round-trip
    expect(decodeGMCheckpoint(encodeGMCheckpoint(s))).not.toBeNull();

    // Invalid disguise entry rejected
    const bad = encodeGMCheckpoint(s) as { version: number; state: Record<string, unknown> };
    bad.state.disguiser = { stack: [{ id: "bad", targetPlayerId: "missing", roleId: "v02", attackId: null }], handledAttackIds: [] };
    expect(decodeGMCheckpoint(bad)).toBeNull();
  });

  it("evaluates Boy (v22) werewolf checks for m06, m10 disguises, and Santa Claus (x01) on m06", () => {
    expect(appearsAsWerewolfToBoy({ abilityRole: "m06", objectiveRole: "m06" })).toBe(false);
    expect(appearsAsWerewolfToBoy({ abilityRole: "m10", objectiveRole: "m10", disguisedRole: "v02" })).toBe(false);
    expect(appearsAsWerewolfToBoy({ abilityRole: "m10", objectiveRole: "m10", disguisedRole: "m06" })).toBe(false);
    expect(appearsAsWerewolfToBoy({ abilityRole: "m10", objectiveRole: "m10", disguisedRole: "e02" })).toBe(false);
    expect(appearsAsWerewolfToBoy({ abilityRole: "m10", objectiveRole: "m10", disguisedRole: "e01" })).toBe(true);
    expect(appearsAsWerewolfToBoy({ abilityRole: "m10", objectiveRole: "m10" })).toBe(true);
    expect(appearsAsWerewolfToBoy({ abilityRole: "v01", objectiveRole: "v01", werewolfTurned: true })).toBe(true);
    expect(appearsAsWerewolfToBoy({ abilityRole: "t08", objectiveRole: "s02" })).toBe(false);

    // Santa Claus on (Were)wolf Tamer (m06)
    const s = baseGame({ santa: "x01", tamer: "m06" });
    expect(resolveSantaReveal("santa", "tamer", buildPhoneWorld(s))?.effect).toBe("immunity_full");
    expect(resolveSantaReveal("santa", "tamer", buildPhoneWorld({ ...s, poisonTargetsBySource: { w: "santa" } }))?.effect).toBe("coal");
    expect(resolveSantaReveal("santa", "tamer", buildPhoneWorld({ ...s, illusionTargetsBySource: { i: "tamer" } }))?.effect).toBe("coal");

    const loverWorld = buildPhoneWorld(s);
    loverWorld.players = loverWorld.players.map(p => p.id === "tamer"
      ? { ...p, effectiveObjective: { ref: { kind: "lovers" }, supporter: false } }
      : p);
    expect(resolveSantaReveal("santa", "tamer", loverWorld)?.effect).toBe("coal");
  });

  it("shows the Disguise to Spider Tamer (v23) when the webbed player is hit by a group hunt while m10 is disguised", () => {
    let s = baseGame({ spider: "v23", webbed: "v02", wolf: "e01", disg: "m10", seer: "m02", extra: "v03", hunter: "v08" });
    s = projectSourceEffects(applySourceEffect(s, {
      source: { kind: "player", label: "v23", mechanicalRole: "v23", playerId: "spider", powerId: "player:spider:v23" },
      targetId: "webbed",
      effect: "webbed",
    }));
    s = packAttack(s, "webbed", false).state;
    s.spiderCaughtBySource = { spider: ["wolf"] };

    const ctx = (extra: Partial<InformationContext> = {}): InformationContext => ({
      players: buildPlayers(s),
      abilities: { ...s.roleAssignments },
      illusions: new Set(),
      poisoned: false,
      ...extra,
    });

    // Caught e01 resolves to Disguiser's active disguise (webbed player's v02).
    expect(spiderGroupHuntDisguisedCard(s, "spider", "wolf")).toBe("v02");
    const healthy = resolveEyeInformation(s, "spider", "v23", ctx());
    expect(findInformation(healthy, "spider", "v23")?.cards).toEqual([{ roleId: "v02" }]);

    // Individual special wolf action (m02) is NOT masked by group-hunt disguise logic.
    expect(spiderGroupHuntDisguisedCard(s, "spider", "seer")).toBeNull();

    // Illusion on caught wolf overrides disguise -> m11.
    const illRes = resolveEyeInformation(s, "spider", "v23", ctx({ illusions: new Set(["wolf"]) }));
    expect(findInformation(illRes, "spider", "v23")?.cards).toEqual([{ roleId: "m11" }]);

    // Poisoned Spider excludes disguised card (v02), caught wolf (e01), and m10.
    const poisoned = resolveEyeInformation(s, "spider", "v23", ctx({ poisoned: true }));
    const shownPoisoned = findInformation(poisoned, "spider", "v23")?.cards[0].roleId;
    expect(shownPoisoned).not.toBe("v02");
    expect(shownPoisoned).not.toBe("e01");
    expect(shownPoisoned).not.toBe("m10");

    // Coal/Burn on m10 suppresses disguise -> Spider sees real e01.
    const coalState = { ...s, playerEffects: { ...s.playerEffects, disg: new Set(["coal" as const]) } };
    const coalRes = resolveEyeInformation(coalState, "spider", "v23", ctx());
    expect(findInformation(coalRes, "spider", "v23")?.cards).toEqual([{ roleId: "e01" }]);

    // Manual GM Disguise override reconciles current-night Spider reveal.
    const afterManual = setDisguiseTarget(healthy, "extra", true);
    const reconciled = reconcileCurrentInformation(healthy, afterManual, buildPhoneWorld(afterManual));
    expect(findInformation(reconciled, "spider", "v23")?.cards).toEqual([{ roleId: "v03" }]);

    // Clearing Disguise restores real e01.
    const cleared = setDisguiseTarget(reconciled, "extra", false);
    const reconciledClear = reconcileCurrentInformation(reconciled, cleared, buildPhoneWorld(cleared));
    expect(findInformation(reconciledClear, "spider", "v23")?.cards).toEqual([{ roleId: "e01" }]);
  });

  it("clears Disguise when Grave Robber swaps with m10 and restores it on revert", () => {
    let s = baseGame({ d: "m10", v: "v02", gr: "a05", wolf: "e01" });
    s = packAttack(s, "v", false).state;
    expect(activeDisguiseTargetId(s)).toBe("v");

    // Kill d and dig d up with Grave Robber.
    s = packAttack(s, "d", false).state;
    s = applySourceEffect(s, {
      source: { kind: "player", label: "a05", mechanicalRole: "a05", playerId: "gr", powerId: "player:gr:a05" },
      targetId: "d",
      effect: "dug_up",
    });
    s = finalizeDeaths(s, ["d"]);

    const beforeSwap = s;
    const afterSwap = reconcileDisguiser(settleGraveExchanges(s, ["d"], ["gr"]));
    expect(afterSwap.roleAssignments.gr).toBe("m10");
    expect(afterSwap.roleAssignments.d).toBe("a05");
    expect(activeDisguise(afterSwap)).toBeNull();

    // Reverting the Grave Robber selection restores both roles AND the prior disguise.
    const dugApp = afterSwap.sourceEffects.applications.find(a => a.effect === "dug_up")!;
    const reverted = reconcileDisguiser(reconcileSourceEffects(revertSourceEffect(afterSwap, dugApp.id)));
    expect(reverted.roleAssignments.d).toBe("m10");
    expect(activeDisguiseTargetId(reverted)).toBe("d");
    expect(disguisedCardForPlayer(reverted, "d")).toBe("m10");
    expect(beforeSwap.roleAssignments.d).toBe("m10");
  });
});
