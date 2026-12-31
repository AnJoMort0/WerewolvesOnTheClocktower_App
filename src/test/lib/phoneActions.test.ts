import { PHONE_MODE } from "@/lib/phoneActionModes";
import { describe, expect, it } from "vitest";
import { getScripts } from "@/lib/i18n";
import type { RoleId } from "@/lib/roles";
import { resolveShepherdReveal } from "@/lib/characterInformation";
import { phoneInformationLogDetail } from "@/lib/informationPresentation";
import {
  applyPhoneCommand, getCompletedPhoneActionParticipants, getHuntConsensus, getPriestConsensus, getPhoneMinimumTargetCount, getPhoneParticipants,
  isPhoneTarget, getPhoneTargetCount, getPhoneView, getRoleActionPhoneConfig, getScriptPhoneMode,
  reconcilePhoneSession, resolveFoxReveal, resolveGypsyReveal, resolveInvestigatorReveal, resolveWasherwomanReveal,
  type PhonePlayer, type PhoneSession, type PhoneWorld,
} from "@/lib/phoneActions";

export const phonePlayer = (id: string, role: RoleId, overrides: Partial<PhonePlayer> = {}): PhonePlayer => ({
  id, name: id, seat_position: 0, dead: false, redX: false, abilityRole: role, objectiveRole: role,
  werewolfTurned: false, evil: false, mime: false, canWake: true, powerless: false, ...overrides,
});
const world: PhoneWorld = { packBlocked: false, players: [
  phonePlayer("wolf", "e01"), phonePlayer("hiddenWolf", "m06"), phonePlayer("puppeteer", "v06"),
  phonePlayer("witch", "e02"), phonePlayer("shaman", "e03"), phonePlayer("villager", "v02"),
] };
const hunt = (): PhoneSession => ({
  id: "night-hunt", mode: PHONE_MODE.WEREWOLF_HUNT, lineKey: "hunt-line", sourcePlayerId: null,
  participantIds: ["wolf", "hiddenWolf", "puppeteer"], votes: {}, sequences: {},
});

it.each(["coal", "immunity_full"] as const)("keeps Santa's %s classification in the GM view only", effect => {
  const currentWorld = { ...world, nightNumber: 2, players: [...world.players, phonePlayer("santa", "x01")] };
  const session: PhoneSession = { ...hunt(), mode: PHONE_MODE.SANTA_DELIVER, participantIds: ["santa"], sourcePlayerId: "santa",
    completed: true, pendingTargetPlayerId: "villager", santaReveal: { targetPlayerId: "villager", effect } };
  const view = getPhoneView(session, "santa", currentWorld)!;
  expect(view).not.toHaveProperty("santaReveal");
  expect(view.completed).toBe(true);
  expect(getPhoneView(session, "santa", currentWorld, "gm")?.santaReveal?.effect).toBe(effect);
  expect(getPhoneView(session, "villager", currentWorld)).toBeNull();
});

it("retires Secret Lover interaction after success without changing the established relationship", () => {
  const currentWorld = { ...world, players: [phonePlayer("secret", "as01b", { lover: true }), phonePlayer("partner", "v02", { lover: true })] };
  const pending: PhoneSession = { ...hunt(), mode: PHONE_MODE.SECRET_LOVER_CHECK, sourcePlayerId: "secret", participantIds: ["secret"] };
  expect(getPhoneParticipants(PHONE_MODE.SECRET_LOVER_CHECK, "secret", currentWorld)).toEqual([]);
  const attempt = applyPhoneCommand(pending, "secret", { id: "later", sessionId: pending.id, sequence: 1, type: "confirm", targetPlayerId: "partner" }, currentWorld);
  expect(attempt.session).toBeNull(); expect(attempt.action).toBeUndefined();
  expect(currentWorld.players.every(p => p.lover)).toBe(true);
});

it.each([PHONE_MODE.GAMBLER_GUESS, PHONE_MODE.MONKEY_TAMER_REVEAL, PHONE_MODE.EVIL_WITCH_POISON])("rejects player close/reopen and submission against a closed %s session", mode => {
  const sourceRole = mode === PHONE_MODE.GAMBLER_GUESS ? "t02" : mode === PHONE_MODE.MONKEY_TAMER_REVEAL ? "v26" : "e02";
  const currentWorld: PhoneWorld = { ...world, nightNumber: 2, players: [...world.players, phonePlayer("source", sourceRole)] };
  const session: PhoneSession = { ...hunt(), id: "scheduled", sourcePlayerId: "source", participantIds: ["source"], mode, visible: true };
  for (const type of ["close", "reopen"] as const) {
    const result = applyPhoneCommand(session, "source", { id: type, sessionId: session.id, sequence: 1, type }, currentWorld);
    expect(result.session).toBe(session); expect(result.action).toBeUndefined();
  }
  const closed = { ...session, visible: false };
  const result = applyPhoneCommand(closed, "source", { id: "stale-confirm", sessionId: closed.id, sequence: 2, type: "confirm", targetPlayerId: "villager" }, currentWorld);
  expect(result.session).toBe(closed); expect(result.action).toBeUndefined();
});

it.each([PHONE_MODE.PRIEST_CONFESSION, PHONE_MODE.SHEPHERD_COMPARE])("distinguishes Ghosts from exiled Travellers for %s", mode => {
  const session = { ...hunt(), mode };
  const ghost = phonePlayer("ghost", "t01", { dead: true });
  expect(isPhoneTarget(session, ghost)).toBe(true);
  expect(isPhoneTarget(session, { ...ghost, travellerState: "exiled" })).toBe(false);
});

it("lets only the Seer select an already protected group victim", () => {
  const target = phonePlayer("saved", "v02", { seerVictim: true });
  const seer = { ...hunt(), mode: PHONE_MODE.WEREWOLF_SEER_SAVE };
  expect(isPhoneTarget(seer, target)).toBe(true);
  expect(isPhoneTarget(seer, { ...target, dead: true })).toBe(false);
  expect(isPhoneTarget({ ...hunt(), mode: PHONE_MODE.VAMPIRE_WEREWOLF_TURN }, target)).toBe(false);
});

describe("Harlot phone choice", () => {
  it("reports no change when Harlot and target share the same Solo objective", () => {
    const world: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("harlot", "t08", { objectiveRole: "s02", evil: true, effectiveObjective: { ref: { kind: "whiteWolf", playerId: "white" }, supporter: true } }),
      phonePlayer("target", "v02", { objectiveRole: "s02", evil: true, effectiveObjective: { ref: { kind: "whiteWolf", playerId: "white" }, supporter: true } }),
    ] };
    const session: PhoneSession = { ...hunt(), mode: PHONE_MODE.HARLOT_CONVERT, sourcePlayerId: "harlot", participantIds: ["harlot"] };
    const confirmed = applyPhoneCommand(session, "harlot", { id: "confirm", sessionId: session.id, sequence: 1, type: "confirm", targetPlayerId: "target" }, world);
    expect(confirmed.session?.alignmentChanged).toBe(false);
  });
  it("keeps an inherited Solo objective from granting the Harlot a Werewolf hunt", () => {
    const world: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("wolf", "e01"),
      phonePlayer("harlot", "t08", { objectiveRole: "s02", evil: true }),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.WEREWOLF_HUNT, null, world)).toEqual(["wolf"]);
  });
  it("requires a living target and confirmation, then reports whether alignment changes", () => {
    const harlotWorld: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("harlot", "t08"), phonePlayer("wolf", "e01", { evil: true }),
      phonePlayer("ghost", "v01", { dead: true }), phonePlayer("red", "v02", { redX: true }),
    ] };
    const session: PhoneSession = { ...hunt(), mode: PHONE_MODE.HARLOT_CONVERT, sourcePlayerId: "harlot", participantIds: ["harlot"] };
    const view = getPhoneView(session, "harlot", harlotWorld)!;
    expect(view.players.filter(player => player.selectable).map(player => player.id)).toEqual(["wolf"]);
    const selected = applyPhoneCommand(session, "harlot", { id: "select", sessionId: session.id, sequence: 1, type: "select", targetPlayerId: "wolf" }, harlotWorld);
    expect(selected.action).toBeUndefined();
    const confirmed = applyPhoneCommand(session, "harlot", { id: "confirm", sessionId: session.id, sequence: 2, type: "confirm", targetPlayerId: "wolf" }, harlotWorld);
    expect(confirmed.action?.action).toBe(PHONE_MODE.HARLOT_CONVERT);
    expect(confirmed.session?.alignmentChanged).toBe(true);
    expect(getPhoneView(confirmed.session, "ghost", harlotWorld)).toBeNull();
  });
});

describe("GM-controlled phone rules", () => {
  it("blocks first-night Gambler sessions, including a restored pending guess", () => {
    const gamblerWorld = { packBlocked: false, nightNumber: 1, players: [phonePlayer("gambler", "t02"), phonePlayer("target", "v02")] };
    const session: PhoneSession = { ...hunt(), mode: PHONE_MODE.GAMBLER_GUESS, sourcePlayerId: "gambler", participantIds: ["gambler"] };
    expect(getPhoneParticipants(PHONE_MODE.GAMBLER_GUESS, "gambler", gamblerWorld)).toEqual([]);
    expect(reconcilePhoneSession(session, gamblerWorld)).toBeNull();
    expect(applyPhoneCommand(session, "gambler", { id: "first-night", sessionId: session.id, sequence: 1, type: "confirm", targetPlayerIds: ["target"] }, gamblerWorld).action).toBeUndefined();
    expect(getPhoneParticipants(PHONE_MODE.GAMBLER_GUESS, "gambler", { ...gamblerWorld, nightNumber: 2 })).toEqual(["gambler"]);
  });
  it("keeps every phone mode unique and descriptively named", () => {
    const modes = Object.values(PHONE_MODE);
    expect(new Set(modes)).toHaveLength(modes.length);
    expect(modes.every((mode) => /^[a-z]+(?:-[a-z]+)+$/.test(mode))).toBe(true);
  });

  it.each(["pt", "fr", "en"] as const)("finds the allies line independently of the %s wording", (language) => {
    expect(getScripts(language).secondNight.filter((line) => getScriptPhoneMode(line) === PHONE_MODE.WEREWOLF_ALLIES)).toHaveLength(1);
  });

  it.each(["pt", "fr", "en"] as const)("registers Fox Tamer controls on both scripts in %s", (language) => {
    const scripts = getScripts(language);
    expect(scripts.firstNight.find((line) => line.requires?.includes("v04"))?.phoneMode).toBe(PHONE_MODE.FOX_TAMER_CHECK);
    expect(scripts.normalNight.find((line) => line.requires?.includes("v04"))?.phoneMode).toBe(PHONE_MODE.FOX_TAMER_CHECK);
  });

  it.each(["pt", "fr", "en"] as const)("registers the Investigator on both nights in %s", (language) => {
    const scripts = getScripts(language);
    expect(scripts.firstNight.find((line) => line.requires?.includes("v29"))?.phoneMode).toBe(PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK);
    expect(scripts.normalNight.find((line) => line.requires?.includes("v29"))?.phoneMode).toBe(PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK);
    expect(scripts.firstNight.some((line) => line.requires?.includes("a07"))).toBe(false);
    expect(scripts.normalNight.findIndex((line) => line.requires?.includes("a07")))
      .toBeLessThan(scripts.normalNight.findIndex((line) => line.requires?.includes("v29")));
  });

  it.each(["pt", "fr", "en"] as const)("registers the Washerwoman from night two in %s", (language) => {
    const scripts = getScripts(language);
    expect(scripts.firstNight.some((line) => line.requires?.includes("a07"))).toBe(false);
    expect(scripts.normalNight.find((line) => line.requires?.includes("a07"))?.phoneMode).toBe(PHONE_MODE.WASHERWOMAN_CHECK);
  });

  it("lets a copied Washerwoman inspect living and red-X players, but keeps the result private", () => {
    const inspection: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("mime", "a07", { objectiveRole: "a03", mime: true }),
      phonePlayer("living", "v01", { clothing: ["clothes_bloodied", "clothes_damaged"] }),
      phonePlayer("victim", "v02", { redX: true, clothing: ["clothes_damaged"] }),
      phonePlayer("ghost", "v03", { dead: true, clothing: ["clothes_stained"] }),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.WASHERWOMAN_CHECK, "mime", inspection)).toEqual(["mime"]);
    expect(resolveWasherwomanReveal("mime", "living", inspection)?.numbers).toEqual([1, 4]);
    const session: PhoneSession = { id: "inspection", lineKey: "normal-a07", mode: PHONE_MODE.WASHERWOMAN_CHECK,
      sourcePlayerId: "mime", participantIds: ["mime"], votes: {}, sequences: {} };
    const revealed = applyPhoneCommand(session, "mime", { id: "inspect", sessionId: session.id, sequence: 1,
      type: "confirm", targetPlayerId: "victim" }, inspection);
    expect(revealed.action?.washerwomanReveal?.numbers).toEqual([4]);
    expect(getPhoneView(revealed.session, "mime", inspection)?.washerwomanReveal?.numbers).toEqual([4]);
    expect(getPhoneView(revealed.session, "living", inspection)).toBeNull();
    expect(applyPhoneCommand(session, "mime", { id: "ghost", sessionId: session.id, sequence: 1,
      type: "confirm", targetPlayerId: "ghost" }, inspection).completedSession).toBeUndefined();
    inspection.players[0].actingPoisoned = true;
    expect(resolveWasherwomanReveal("mime", "living", inspection)?.numbers).not.toEqual([1, 4]);
  });

  it("counts performed night actions for the Investigator, including poisoned attempts and copied powers", () => {
    const investigation: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("mime", "v29", { seat_position: 0, objectiveRole: "a03", mime: true }),
      phonePlayer("acted", "e03", { seat_position: 1, actedTonight: true, actingPoisoned: true }),
      phonePlayer("idle", "v28", { seat_position: 2 }),
      phonePlayer("wolf", "e01", { seat_position: 3, actedTonight: true }),
      phonePlayer("ghost", "v02", { seat_position: 4, dead: true, actedTonight: true }),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK, "mime", investigation)).toEqual(["mime"]);
    expect(resolveInvestigatorReveal("mime", "idle", investigation)).toEqual({
      targetPlayerId: "idle", playerIds: ["acted", "idle", "wolf"], count: 2,
    });
    const session: PhoneSession = { id: "investigation", lineKey: "normal-v29", mode: PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK,
      sourcePlayerId: "mime", participantIds: ["mime"], votes: {}, sequences: {} };
    const result = applyPhoneCommand(session, "mime", { id: "check", sessionId: session.id, sequence: 1,
      type: "confirm", targetPlayerId: "idle" }, investigation);
    expect(result.session?.investigatorReveal?.count).toBe(2);
    expect(result.action?.investigatorReveal?.count).toBe(2);
    expect(result.completedSession).toBeTruthy();
    expect(getPhoneView(result.session, "wolf", investigation)).toBeNull();
    expect(getPhoneView(result.session, "mime", investigation)?.investigatorReveal?.count).toBe(2);
    investigation.players[1].actedTonight = false;
    expect(resolveInvestigatorReveal("mime", "idle", investigation)?.count).toBe(1);
    investigation.players[1].actedTonight = true;
    expect(applyPhoneCommand(result.session, "mime", { id: "again", sessionId: session.id, sequence: 2,
      type: "confirm", targetPlayerId: "wolf" }, investigation).completedSession).toBeUndefined();
    investigation.players[0].actingPoisoned = true;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const count = resolveInvestigatorReveal("mime", "idle", investigation)?.count;
      expect([0, 1, 3]).toContain(count);
    }
  });

  it.each(["pt", "fr", "en"] as const)("registers Spider Tamer controls for the first web and its replacement in %s", (language) => {
    const scripts = getScripts(language);
    expect(scripts.firstNight.find((line) => line.requires?.includes("v23"))?.phoneMode).toBe(PHONE_MODE.SPIDER_TAMER_WEB);
    expect(scripts.normalNight.find((line) => line.conditionKey === "spiderWebbedDied")?.phoneMode).toBe(PHONE_MODE.SPIDER_TAMER_WEB);
  });

  it.each(["pt", "fr", "en"] as const)("registers Mother of Werewolves controls every night in %s", (language) => {
    const scripts = getScripts(language);
    expect(scripts.firstNight.find((line) => line.requires?.includes("m07"))?.phoneMode).toBe(PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE);
    const normalLine = scripts.normalNight.find((line) => line.requires?.includes("m07"));
    expect(normalLine?.conditionKey).toBeUndefined();
    expect(normalLine?.phoneMode).toBe(PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE);
  });

  it("lets the Mother or a copy curse another player and privately notifies the target", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("mime", "m07", { objectiveRole: "a03", mime: true }),
      phonePlayer("target", "v02"),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE, "mime", changed)).toEqual(["mime"]);
    const session: PhoneSession = {
      id: "curse", lineKey: "mother-line", mode: PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE,
      sourcePlayerId: "mime", participantIds: ["mime"], votes: {}, sequences: {},
    };
    expect(applyPhoneCommand(session, "mime", {
      id: "self", sessionId: session.id, sequence: 1, type: "confirm", targetPlayerId: "mime",
    }, changed).action).toBeUndefined();
    const result = applyPhoneCommand(session, "mime", {
      id: "target", sessionId: session.id, sequence: 2, type: "confirm", targetPlayerId: "target",
    }, changed);
    expect(result.action).toMatchObject({
      action: PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE, sourcePlayerId: "mime", targetPlayerId: "target",
    });
    expect(result.session).toMatchObject({ completed: true, participantIds: ["mime", "target"] });
    expect(getPhoneView(result.session, "target", changed)).not.toBeNull();
  });

  it("does not offer the Mother's curse while she is poisoned", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("mother", "m07", { actingPoisoned: true }),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE, "mother", changed)).toEqual([]);
  });

  it.each(["pt", "fr", "en"] as const)("registers Priest and Sleepwalker controls in %s", (language) => {
    const scripts = getScripts(language).normalNight;
    expect(scripts.find((line) => line.requires?.includes("v25"))?.phoneMode).toBe(PHONE_MODE.PRIEST_CONFESSION);
    expect(scripts.find((line) => line.requires?.includes("v16"))?.phoneMode).toBe(PHONE_MODE.SLEEPWALKER_VISIT);
  });

  it.each(["pt", "fr", "en"] as const)("registers Gypsy and Pyromaniac controls in %s", (language) => {
    const scripts = getScripts(language).normalNight;
    expect(scripts.find((line) => line.requires?.includes("v12"))?.phoneMode).toBe(PHONE_MODE.GYPSY_POISON_CHECK);
    expect(scripts.find((line) => line.requires?.includes("v15"))?.phoneMode).toBe(PHONE_MODE.PYROMANIAC_BURN);
  });

  it.each(["pt", "fr", "en"] as const)("calls Gambler only after the first night in %s", (language) => {
    const scripts = getScripts(language);
    expect(scripts.firstNight.some((line) => line.requires?.includes("t02"))).toBe(false);
    expect(scripts.normalNight.find((line) => line.requires?.includes("t02"))?.phoneMode).toBe(PHONE_MODE.GAMBLER_GUESS);
  });

  it("resolves the Gambler guess only after both the group and character are confirmed", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("gambler", "t02", { seat_position: 0 }),
      phonePlayer("bear", "v02", { seat_position: 1, displayRole: "v02" }),
      phonePlayer("fox", "v04", { seat_position: 2, displayRole: "v04" }),
    ] };
    const session: PhoneSession = {
      id: "gambler", lineKey: "gambler-line", mode: PHONE_MODE.GAMBLER_GUESS,
      sourcePlayerId: "gambler", participantIds: ["gambler"], votes: {}, sequences: {},
    };
    const selected = applyPhoneCommand(session, "gambler", {
      id: "group", sessionId: "gambler", sequence: 1, type: "confirm", targetPlayerIds: ["bear", "fox"],
    }, changed);
    expect(selected.action).toBeUndefined();
    expect(selected.completedSession).toBeUndefined();
    expect(selected.session?.pendingTargetPlayerIds).toEqual(["bear", "fox"]);

    const correct = applyPhoneCommand(selected.session, "gambler", {
      id: "guess", sessionId: "gambler", sequence: 2, type: "guess", targetRoleId: "v04",
    }, changed);
    expect(correct.session?.gamblerReveal).toEqual({ playerIds: ["bear", "fox"], roleId: "v04", correct: true });
    expect(correct.action?.gamblerReveal?.correct).toBe(true);
    expect(correct.completedSession?.completed).toBe(true);

    const wrong = applyPhoneCommand(selected.session, "gambler", {
      id: "wrong", sessionId: "gambler", sequence: 3, type: "guess", targetRoleId: "v03",
    }, changed);
    expect(wrong.action?.gamblerReveal).toMatchObject({ roleId: "v03", correct: false });
  });

  it("treats an Illusion as the Illusionist instead of the hidden role for Gambler bets", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("gambler", "t02", { seat_position: 0 }),
      phonePlayer("hiddenBear", "v02", { seat_position: 1, displayRole: "v02", illusion: true }),
      phonePlayer("illusionist", "m11", { seat_position: 2, displayRole: "m11" }),
    ] };
    const session: PhoneSession = {
      id: "gambler-illusion", lineKey: "gambler-line", mode: PHONE_MODE.GAMBLER_GUESS,
      sourcePlayerId: "gambler", participantIds: ["gambler"], votes: {}, sequences: {},
    };
    const selected = applyPhoneCommand(session, "gambler", {
      id: "group", sessionId: session.id, sequence: 1, type: "confirm", targetPlayerIds: ["hiddenBear"],
    }, changed).session;

    const hiddenRoleGuess = applyPhoneCommand(selected, "gambler", {
      id: "hidden-role", sessionId: session.id, sequence: 2, type: "guess", targetRoleId: "v02",
    }, changed);
    expect(hiddenRoleGuess.action?.gamblerReveal).toMatchObject({ roleId: "v02", correct: false });

    const illusionistGuess = applyPhoneCommand(selected, "gambler", {
      id: "illusionist", sessionId: session.id, sequence: 3, type: "guess", targetRoleId: "m11",
    }, changed);
    expect(illusionistGuess.action?.gamblerReveal).toMatchObject({ roleId: "m11", correct: true });
  });

  it("does not wake a poisoned Gambler", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("gambler", "t02", { actingPoisoned: true }),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.GAMBLER_GUESS, "gambler", changed)).toEqual([]);
  });

  it("lets the Gambler ignore before confirming players but not after", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("gambler", "t02"), phonePlayer("bear", "v02"),
    ] };
    const session: PhoneSession = {
      id: "gambler-ignore", lineKey: "gambler-line", mode: PHONE_MODE.GAMBLER_GUESS,
      sourcePlayerId: "gambler", participantIds: ["gambler"], votes: {}, sequences: {},
    };
    const ignored = applyPhoneCommand(session, "gambler", {
      id: "ignore", sessionId: session.id, sequence: 1, type: "ignore",
    }, changed);
    expect(ignored.session).toMatchObject({ completed: true, ignored: true });
    expect(ignored.completedSession).toMatchObject({ completed: true, ignored: true });

    const selected = applyPhoneCommand(session, "gambler", {
      id: "select", sessionId: session.id, sequence: 1, type: "confirm", targetPlayerIds: ["bear"],
    }, changed).session;
    const lateIgnore = applyPhoneCommand(selected, "gambler", {
      id: "late-ignore", sessionId: session.id, sequence: 2, type: "ignore",
    }, changed);
    expect(lateIgnore.session?.completed).not.toBe(true);
    expect(lateIgnore.session?.ignored).not.toBe(true);
  });

  it("tells the Gambler whether Advanced and Lame role groups are present", () => {
    const session: PhoneSession = {
      id: "gambler", lineKey: "gambler-line", mode: PHONE_MODE.GAMBLER_GUESS,
      sourcePlayerId: "gambler", participantIds: ["gambler"], votes: {}, sequences: {},
    };
    const regular = { packBlocked: false, players: [phonePlayer("gambler", "t02"), phonePlayer("bear", "v02")] };
    expect(getPhoneView(session, "gambler", regular)).toMatchObject({
      hasAdvancedRolesInGame: false,
      hasLameRolesInGame: false,
    });

    const expanded = { packBlocked: false, players: [
      ...regular.players,
      phonePlayer("actor", "a04", { displayRole: "a04" }),
      phonePlayer("townsfolk", "l01", { displayRole: "l01" }),
    ] };
    expect(getPhoneView(session, "gambler", expanded)).toMatchObject({
      hasAdvancedRolesInGame: true,
      hasLameRolesInGame: true,
    });
  });

  it.each(["pt", "fr", "en"] as const)("registers every new role action on the intended script line in %s", (language) => {
    const scripts = getScripts(language);
    expect(scripts.firstNight.find((line) => line.requires?.includes("s01"))?.phoneMode).toBe(PHONE_MODE.CUPID_PAIR);
    expect(scripts.firstNight.find((line) => line.requires?.includes("m05"))?.phoneMode).toBe(PHONE_MODE.EVIL_CUPID_PAIR);
    expect(scripts.secondNight.find((line) => line.requires?.includes("a02"))?.phoneMode).toBe(PHONE_MODE.WOLF_DOG_CHOOSE_OWNER);
    expect(scripts.secondNight.find((line) => line.requires?.includes("l02"))?.phoneMode).toBe(PHONE_MODE.WILD_CHILD_CHOOSE_PARENT);
    const normal = scripts.normalNight;
    expect(normal.find((line) => line.conditionKey === "hunterDied")?.phoneMode).toBe(PHONE_MODE.HUNTER_ASSASSINATION);
    expect(normal.find((line) => line.conditionKey === "soldierDied")?.phoneMode).toBe(PHONE_MODE.SOLDIER_ASSASSINATION);
    expect(normal.find((line) => line.conditionKey === "whitewolfNight")?.phoneMode).toBe(PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION);
    expect(normal.find((line) => line.conditionKey === "secretLoverBetrayed")?.phoneMode).toBeUndefined();
    const roleModes = [
      ["v09", PHONE_MODE.CAPTAIN_APPOINT_SOLDIER],
      ["v11", PHONE_MODE.VILLAGE_ELDER_ASSIGN_VOTES],
      ["v17", PHONE_MODE.SAVIOUR_PROTECT],
      ["v19", PHONE_MODE.PROPHET_MARK],
      ["v24", PHONE_MODE.VINTNER_POISON],
      ["f01", PHONE_MODE.THIEF_REVOKE_VOTE],
      ["a05", PHONE_MODE.GRAVE_ROBBER_SWAP],
      ["m11", PHONE_MODE.ILLUSIONIST_HIDE],
      ["as01b", PHONE_MODE.SECRET_LOVER_CHECK],
      ["l06", PHONE_MODE.DEVOUT_SERVANT_SAVE],
    ] as const;
    for (const [role, mode] of roleModes) {
      expect(normal.find((line) => line.requires?.includes(role))?.phoneMode).toBe(mode);
    }
  });

  it("supports copied roles and death-triggered Hunter and Soldier actions", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("copy", "v17", { objectiveRole: "a04" }),
      phonePlayer("hunter", "v08", { dead: true, canWake: false }),
      phonePlayer("soldier", "v01", { dead: true, canWake: false, soldier: true }),
      phonePlayer("poisonedRobber", "a05", { actingPoisoned: true }),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.SAVIOUR_PROTECT, "copy", changed)).toEqual(["copy"]);
    expect(getPhoneParticipants(PHONE_MODE.HUNTER_ASSASSINATION, "hunter", changed)).toEqual(["hunter"]);
    expect(getPhoneParticipants(PHONE_MODE.SOLDIER_ASSASSINATION, "soldier", changed)).toEqual(["soldier"]);
    expect(getPhoneParticipants(PHONE_MODE.GRAVE_ROBBER_SWAP, "poisonedRobber", changed)).toEqual([]);
    expect(getRoleActionPhoneConfig(PHONE_MODE.ILLUSIONIST_HIDE).dragAction).toBe("illusion");
    expect(getRoleActionPhoneConfig(PHONE_MODE.SOLDIER_ASSASSINATION).dragAction).toBe("role-soldier-kill");
  });

  it("limits victim-only roles and White Werewolf targets", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("white", "s02"),
      phonePlayer("wolf", "e01"),
      phonePlayer("turned", "v01", { werewolfTurned: true }),
      phonePlayer("villager", "v01"),
      phonePlayer("victim", "v01", { redX: true }),
    ] };
    const whiteSession: PhoneSession = { id: "white", mode: PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION, lineKey: "white", sourcePlayerId: "white", participantIds: ["white"], votes: {}, sequences: {} };
    expect(getPhoneView(whiteSession, "white", changed)?.players.filter((player) => player.selectable).map((player) => player.id)).toEqual(["wolf", "turned"]);
    const soloView = getPhoneView({ ...whiteSession, whiteWolfSolo: true }, "white", changed)!;
    expect(soloView.players.find((player) => player.id === "villager")?.selectable).toBe(true);
    const victimSession: PhoneSession = { ...whiteSession, mode: PHONE_MODE.DEVOUT_SERVANT_SAVE };
    expect(getPhoneView(victimSession, "white", changed)?.players.filter((player) => player.selectable).map((player) => player.id)).toEqual(["victim"]);
  });

  it("does not offer a copied Evil Cupid's surviving Enemy as the replacement", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("dog", "m05", { objectiveRole: "a02" }),
      phonePlayer("enemy", "v01", { enemySourceIds: ["dog"] }),
      phonePlayer("available", "v02"),
    ] };
    const session: PhoneSession = { id: "enemy", mode: PHONE_MODE.EVIL_CUPID_REPLACE, lineKey: "enemy", sourcePlayerId: "dog", participantIds: ["dog"], votes: {}, sequences: {} };
    const selectable = getPhoneView(session, "dog", changed)?.players.filter((player) => player.selectable).map((player) => player.id);
    expect(selectable).toContain("available");
    expect(selectable).not.toContain("enemy");
  });

  it("accepts both members of a pair and an optional second poisoned White Werewolf victim", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("cupid", "s01"), phonePlayer("one", "v01"), phonePlayer("two", "v02"),
      phonePlayer("white", "s02", { actingPoisoned: true }), phonePlayer("wolf", "e01"), phonePlayer("otherWolf", "m01"),
    ] };
    const pair: PhoneSession = { id: "pair", mode: PHONE_MODE.CUPID_PAIR, lineKey: "pair", sourcePlayerId: "cupid", participantIds: ["cupid"], votes: {}, sequences: {}, minTargetCount: 2, targetCount: 2 };
    expect(applyPhoneCommand(pair, "cupid", { id: "one", sessionId: "pair", sequence: 1, type: "confirm", targetPlayerIds: ["one"] }, changed).action).toBeUndefined();
    expect(applyPhoneCommand(pair, "cupid", { id: "two", sessionId: "pair", sequence: 1, type: "confirm", targetPlayerIds: ["one", "two"] }, changed).action).toMatchObject({
      action: PHONE_MODE.CUPID_PAIR, sourcePlayerId: "cupid", targetPlayerIds: ["one", "two"],
    });
    expect(getPhoneMinimumTargetCount(PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION)).toBe(1);
    expect(getPhoneTargetCount(PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION, "white", changed)).toBe(2);
    const white: PhoneSession = { id: "white", mode: PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION, lineKey: "white", sourcePlayerId: "white", participantIds: ["white"], votes: {}, sequences: {}, minTargetCount: 1, targetCount: 2 };
    expect(applyPhoneCommand(white, "white", { id: "one-wolf", sessionId: "white", sequence: 1, type: "confirm", targetPlayerIds: ["wolf"] }, changed).action?.targetPlayerIds).toEqual(["wolf"]);
    expect(applyPhoneCommand(white, "white", { id: "two-wolves", sessionId: "white", sequence: 1, type: "confirm", targetPlayerIds: ["wolf", "otherWolf"] }, changed).action?.targetPlayerIds).toEqual(["wolf", "otherWolf"]);
  });

  it("automatically tells the Secret Lover whether the chosen identity is exposed", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("secret", "as01b"),
      phonePlayer("lover", "v01", { lover: true }),
      phonePlayer("protected", "v02", { lover: true, identityProtected: true }),
      phonePlayer("other", "v03"),
    ] };
    const session: PhoneSession = { id: "secret", mode: PHONE_MODE.SECRET_LOVER_CHECK, lineKey: "secret", sourcePlayerId: "secret", participantIds: ["secret"], votes: {}, sequences: {}, targetCount: 1 };
    const correct = applyPhoneCommand(session, "secret", { id: "correct", sessionId: "secret", sequence: 1, type: "confirm", targetPlayerId: "lover" }, changed);
    expect(correct).toMatchObject({ session: { approvalResult: "accepted", pendingTargetPlayerId: "lover" }, completedSession: { approvalResult: "accepted" }, action: { action: PHONE_MODE.SECRET_LOVER_CHECK, targetPlayerId: "lover" } });
    expect(reconcilePhoneSession(correct.session, changed)?.approvalResult).toBe("accepted");
    const protectedResult = applyPhoneCommand(session, "secret", { id: "protected", sessionId: "secret", sequence: 1, type: "confirm", targetPlayerId: "protected" }, changed);
    expect(protectedResult.session?.approvalResult).toBe("denied");
    expect(protectedResult.action).toBeUndefined();
    const wrong = applyPhoneCommand(session, "secret", { id: "wrong", sessionId: "secret", sequence: 1, type: "confirm", targetPlayerId: "other" }, changed);
    expect(wrong.session?.approvalResult).toBe("denied");
    expect(wrong.action).toBeUndefined();
  });

  it("lets copied Spider powers choose a living web target and completes the script action", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("dog", "v23", { objectiveRole: "a02", seat_position: 0 }),
      phonePlayer("target", "v01", { seat_position: 1 }),
      phonePlayer("ghost", "v01", { seat_position: 2, dead: true }),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.SPIDER_TAMER_WEB, "dog", changed)).toEqual(["dog"]);
    const session: PhoneSession = { id: "web", mode: PHONE_MODE.SPIDER_TAMER_WEB, lineKey: "web-line", sourcePlayerId: "dog", participantIds: ["dog"], votes: {}, sequences: {} };
    const premature = applyPhoneCommand(session, "dog", {
      id: "select", sessionId: "web", sequence: 1, type: "select", targetPlayerId: "target",
    }, changed);
    expect(premature.action).toBeUndefined();
    expect(premature.session?.pendingTargetPlayerId).toBeUndefined();
    const confirmed = applyPhoneCommand(premature.session, "dog", {
      id: "confirm", sessionId: "web", sequence: 2, type: "confirm", targetPlayerId: "target",
    }, changed);
    expect(confirmed).toMatchObject({
      session: { pendingTargetPlayerId: "target" },
      completedSession: { pendingTargetPlayerId: "target" },
      action: { action: PHONE_MODE.SPIDER_TAMER_WEB, sourcePlayerId: "dog", targetPlayerId: "target" },
    });
    expect(applyPhoneCommand(session, "dog", {
      id: "dead", sessionId: "web", sequence: 1, type: "confirm", targetPlayerId: "ghost",
    }, changed).action).toBeUndefined();
  });

  it("lets a copied Sleepwalker confirm a visit and keeps the selection visible", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("actor", "v16", { objectiveRole: "a04", seat_position: 0 }),
      phonePlayer("target", "v01", { seat_position: 1 }),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.SLEEPWALKER_VISIT, "actor", changed)).toEqual(["actor"]);
    const session: PhoneSession = { id: "visit", mode: PHONE_MODE.SLEEPWALKER_VISIT, lineKey: "visit-line", sourcePlayerId: "actor", participantIds: ["actor"], votes: {}, sequences: {} };
    const result = applyPhoneCommand(session, "actor", {
      id: "visit", sessionId: "visit", sequence: 1, type: "confirm", targetPlayerId: "target",
    }, changed);
    expect(result).toMatchObject({
      session: { pendingTargetPlayerId: "target" },
      completedSession: { pendingTargetPlayerId: "target" },
      action: { action: PHONE_MODE.SLEEPWALKER_VISIT, sourcePlayerId: "actor", targetPlayerId: "target" },
    });
  });

  it("lets living players and Ghosts confess, excludes the Priest, and blocks a poisoned copied Priest", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("mime", "v25", { objectiveRole: "a03", mime: true, seat_position: 0 }),
      phonePlayer("living", "v01", { seat_position: 1 }),
      phonePlayer("ghost", "v03", { seat_position: 2, dead: true, canWake: false }),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.PRIEST_CONFESSION, "mime", changed)).toEqual(["mime"]);
    const session: PhoneSession = { id: "confess", mode: PHONE_MODE.PRIEST_CONFESSION, lineKey: "priest-line", sourcePlayerId: "mime", participantIds: ["mime"], votes: {}, sequences: {} };
    const view = getPhoneView(session, "mime", changed)!;
    expect(view.players.filter((player) => player.selectable).map((player) => player.id)).toEqual(["living", "ghost"]);
    const proposed = applyPhoneCommand(session, "mime", {
      id: "ghost", sessionId: "confess", sequence: 1, type: "confirm", targetPlayerId: "ghost",
    }, changed);
    expect(proposed).toEqual({ session: expect.objectContaining({ pendingTargetPlayerId: "ghost" }) });
    const poisoned = { ...changed, players: changed.players.map((player) => player.id === "mime" ? { ...player, actingPoisoned: true } : player) };
    expect(getPhoneParticipants(PHONE_MODE.PRIEST_CONFESSION, "mime", poisoned)).toEqual([]);
  });

  it("resolves truthful, poisoned, first-night, runaway, and Illusionist Fox information", () => {
    const players = [
      phonePlayer("fox", "v04", { seat_position: 0 }),
      phonePlayer("left", "v01", { seat_position: 1 }),
      phonePlayer("target", "v01", { seat_position: 2 }),
      phonePlayer("wolf", "e01", { seat_position: 3 }),
      phonePlayer("outside", "v01", { seat_position: 4 }),
    ];
    expect(resolveFoxReveal("fox", "target", { packBlocked: false, nightNumber: 2, players })).toMatchObject({
      playerIds: ["left", "target", "wolf"], result: "evil", foxRanAway: false,
    });
    const clearPlayers = players.map((player) => player.id === "wolf" ? { ...player, objectiveRole: "v01" as const, abilityRole: "v01" as const } : player);
    expect(resolveFoxReveal("fox", "target", { packBlocked: false, nightNumber: 1, players: clearPlayers })).toMatchObject({ result: "clear", foxRanAway: false });
    expect(resolveFoxReveal("fox", "target", { packBlocked: false, nightNumber: 2, players: clearPlayers })).toMatchObject({ result: "clear", foxRanAway: true });
    const poisoned = clearPlayers.map((player) => player.id === "fox" ? { ...player, actingPoisoned: true } : player);
    expect(resolveFoxReveal("fox", "target", { packBlocked: false, nightNumber: 2, players: poisoned })).toMatchObject({ result: "evil", foxRanAway: false });
    const illusion = players.map((player) => player.id === "left" ? { ...player, illusion: true } : player);
    expect(resolveFoxReveal("fox", "target", { packBlocked: false, nightNumber: 2, players: illusion })).toMatchObject({ result: "confused", foxRanAway: false });
  });

  it("supports a (Were)wolf Tamer using the Fox power and preserves the confirmed result", () => {
    const changed: PhoneWorld = { packBlocked: false, nightNumber: 2, players: [
      phonePlayer("dog", "v04", { objectiveRole: "m06", seat_position: 0 }),
      phonePlayer("left", "v01", { seat_position: 1 }),
      phonePlayer("target", "v01", { seat_position: 2 }),
      phonePlayer("right", "v01", { seat_position: 3 }),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.FOX_TAMER_CHECK, "dog", changed)).toEqual(["dog"]);
    const session: PhoneSession = { id: "fox", mode: PHONE_MODE.FOX_TAMER_CHECK, lineKey: "fox-line", sourcePlayerId: "dog", participantIds: ["dog"], votes: {}, sequences: {} };
    const result = applyPhoneCommand(session, "dog", { id: "confirm", sessionId: "fox", sequence: 1, type: "confirm", targetPlayerId: "target" }, changed);
    expect(result.action).toMatchObject({ action: PHONE_MODE.FOX_TAMER_CHECK, sourcePlayerId: "dog", foxReveal: { result: "clear", foxRanAway: true } });
    const exhausted = { ...changed, players: changed.players.map((player) => player.id === "dog" ? { ...player, foxDisabled: true, powerless: true } : player) };
    expect(reconcilePhoneSession(result.session, exhausted)?.foxReveal?.targetPlayerId).toBe("target");
  });

  it("checks the Gypsy's chosen trio and transfers the actual poisoned target without revealing who it was", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("gypsy", "v12", { seat_position: 0 }),
      phonePlayer("left", "v01", { seat_position: 1, poisoned: true }),
      phonePlayer("target", "v02", { seat_position: 2 }),
      phonePlayer("right", "v03", { seat_position: 3 }),
      phonePlayer("outside", "v04", { seat_position: 4, poisoned: true }),
    ] };
    expect(resolveGypsyReveal("target", changed)).toEqual({
      reveal: { targetPlayerId: "target", playerIds: ["left", "target", "right"], poisoned: true },
      poisonedPlayerId: "left",
    });
    const session: PhoneSession = { id: "gypsy", mode: PHONE_MODE.GYPSY_POISON_CHECK, lineKey: "gypsy-line", sourcePlayerId: "gypsy", participantIds: ["gypsy"], votes: {}, sequences: {} };
    const result = applyPhoneCommand(session, "gypsy", {
      id: "confirm", sessionId: "gypsy", sequence: 1, type: "confirm", targetPlayerId: "target",
    }, changed);
    expect(result.action).toMatchObject({ action: PHONE_MODE.GYPSY_POISON_CHECK, sourcePlayerId: "gypsy", targetPlayerId: "left", targetPlayerIds: ["left", "target", "right"] });
    expect(result.session?.gypsyReveal).toEqual({ targetPlayerId: "target", playerIds: ["left", "target", "right"], poisoned: true });
    expect(JSON.stringify(getPhoneView(result.session, "gypsy", changed))).not.toContain("poisonedPlayerId");

    // Still emits an action with all 3 inspected players when none are poisoned so Spider Tamer can catch Gypsy.
    const cleanWorld: PhoneWorld = { packBlocked: false, players: changed.players.map((p) => ({ ...p, poisoned: false })) };
    const cleanResult = applyPhoneCommand(session, "gypsy", {
      id: "confirm-clean", sessionId: "gypsy", sequence: 2, type: "confirm", targetPlayerId: "target",
    }, cleanWorld);
    expect(cleanResult.action).toMatchObject({
      action: PHONE_MODE.GYPSY_POISON_CHECK,
      sourcePlayerId: "gypsy",
      targetPlayerId: "target",
      targetPlayerIds: ["left", "target", "right"],
      gypsyReveal: { targetPlayerId: "target", playerIds: ["left", "target", "right"], poisoned: false },
    });
  });

  it("only offers the Pyromaniac the acquitted target belonging to that copied power", () => {
    const changed: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("pyro", "v15", { objectiveRole: "a04" }),
      phonePlayer("own", "v01", { acquitted: true, acquittedSourceIds: ["pyro"] }),
      phonePlayer("other", "v02", { acquitted: true, acquittedSourceIds: ["another"] }),
      phonePlayer("ordinary", "v03"),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.PYROMANIAC_BURN, "pyro", changed)).toEqual(["pyro"]);
    const session: PhoneSession = { id: "pyro", mode: PHONE_MODE.PYROMANIAC_BURN, lineKey: "pyro-line", sourcePlayerId: "pyro", participantIds: ["pyro"], votes: {}, sequences: {} };
    expect(getPhoneView(session, "pyro", changed)?.players.filter((player) => player.selectable).map((player) => player.id)).toEqual(["own"]);
    expect(applyPhoneCommand(session, "pyro", {
      id: "burn", sessionId: "pyro", sequence: 1, type: "confirm", targetPlayerId: "own",
    }, changed).action).toMatchObject({ action: PHONE_MODE.PYROMANIAC_BURN, targetPlayerId: "own", sourcePlayerId: "pyro" });
  });

  it("requires every wolf and the Puppeteer to agree", () => {
    let session = hunt();
    for (const id of session.participantIds) {
      expect(getHuntConsensus(session)).toBeNull();
      session = applyPhoneCommand(session, id, {
        id, sessionId: session.id, sequence: 1, type: "select", targetPlayerId: "villager",
      }, world).session!;
    }
    expect(getHuntConsensus(session)).toBe("villager");
    session = applyPhoneCommand(session, "puppeteer", {
      id: "change", sessionId: session.id, sequence: 2, type: "select", targetPlayerId: "witch",
    }, world).session!;
    expect(getHuntConsensus(session)).toBeNull();
  });

  it("shows the Puppeteer as a wolf, including on the allies map", () => {
    const session = { ...hunt(), mode: PHONE_MODE.WEREWOLF_ALLIES };
    for (const viewer of session.participantIds) {
      const view = getPhoneView(session, viewer, world)!;
      expect(view.players.find((p) => p.id === "puppeteer")?.marker).toBe("werewolf");
      expect(view.players.find((p) => p.id === "witch")?.marker).toBe("evil");
      expect(view.players.find((p) => p.id === "hiddenWolf")?.marker).toBe("werewolf");
    }
    expect(getPhoneView(session, "villager", world)).toBeNull();
    expect(getPhoneView(hunt(), "wolf", world)?.players.find((p) => p.id === "witch")?.marker).toBeNull();
  });

  it("includes turned players and copied wolf objectives, but not a villager Mime", () => {
    const changed = { ...world, players: [...world.players,
      phonePlayer("turned", "v03", { werewolfTurned: true, powerless: true }),
      phonePlayer("actor", "e01", { objectiveRole: "e01" }),
      phonePlayer("mime", "e01", { mime: true, objectiveRole: "a03" }),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.WEREWOLF_HUNT, null, changed)).toEqual(["wolf", "hiddenWolf", "puppeteer", "turned", "actor"]);
    const solo: PhoneSession = { ...hunt(), sourcePlayerId: "mime", participantIds: ["mime"] };
    expect(getPhoneView(solo, "mime", changed)?.players.every((p) => p.marker === null)).toBe(true);
  });

  it("still lets a poisoned pack hunt, but does not let the Puppeteer hunt alone", () => {
    const poisonedWorld = { ...world, players: world.players.map((player) => (
      player.id === "wolf" ? { ...player, actingPoisoned: true } : player
    )) };
    expect(getPhoneParticipants(PHONE_MODE.WEREWOLF_HUNT, null, poisonedWorld)).toEqual(["wolf", "hiddenWolf", "puppeteer"]);
    const poisonedPuppeteerWorld = { ...world, players: world.players.map((player) => (
      player.id === "puppeteer" ? { ...player, actingPoisoned: true, canWake: false } : player
    )) };
    expect(getPhoneParticipants(PHONE_MODE.WEREWOLF_HUNT, null, poisonedPuppeteerWorld)).toEqual(["wolf", "hiddenWolf"]);
    expect(getPhoneView(hunt(), "wolf", poisonedPuppeteerWorld)?.players.find((player) => player.id === "puppeteer")?.marker).toBeNull();
    let session = hunt();
    for (const id of session.participantIds) {
      session = applyPhoneCommand(session, id, {
        id: `poisoned-${id}`, sessionId: session.id, sequence: 1, type: "select", targetPlayerId: "villager",
      }, poisonedWorld).session!;
    }
    expect(getHuntConsensus(session)).toBe("villager");
    expect(getPhoneParticipants(PHONE_MODE.WEREWOLF_HUNT, null, { ...world, players: [phonePlayer("puppeteer", "v06")] })).toEqual([]);
  });

  it("resets consensus when participants change and revokes a copied power that changed", () => {
    const session = { ...hunt(), votes: { wolf: "villager", hiddenWolf: "villager", puppeteer: "villager" } };
    const changed = { ...world, players: world.players.map((p) => p.id === "puppeteer" ? { ...p, canWake: false } : p) };
    expect(reconcilePhoneSession(session, changed)?.votes).toEqual({});
    const witch = { ...session, mode: PHONE_MODE.EVIL_WITCH_POISON, sourcePlayerId: "witch", participantIds: ["witch"] };
    expect(reconcilePhoneSession(witch, { ...world, players: world.players.map((p) => p.id === "witch" ? { ...p, abilityRole: "v01" as const } : p) })).toBeNull();
  });

  it("rejects outsiders, expired sessions, and older selections", () => {
    const session = { ...hunt(), sequences: { wolf: 10 } };
    const command = { id: "stale", sessionId: session.id, sequence: 9, type: "select" as const, targetPlayerId: "villager" };
    expect(applyPhoneCommand(session, "wolf", command, world).session?.votes).toEqual({});
    expect(applyPhoneCommand(session, "villager", { ...command, sequence: 11 }, world).session?.votes).toEqual({});
    expect(applyPhoneCommand(session, "wolf", { ...command, sequence: 11, sessionId: "old" }, world).session?.votes).toEqual({});
  });

  it("poisons once with the actual copied source and permits self-poisoning", () => {
    const changed = { ...world, players: [...world.players, phonePlayer("mime", "e02", { mime: true, objectiveRole: "a03" })] };
    const session: PhoneSession = { ...hunt(), mode: PHONE_MODE.EVIL_WITCH_POISON, sourcePlayerId: "mime", participantIds: ["mime"] };
    const command = { id: "poison", sessionId: session.id, sequence: 1, type: "confirm" as const, targetPlayerId: "mime" };
    const result = applyPhoneCommand(session, "mime", command, changed);
    expect(result).toMatchObject({
      session: { completed: true, pendingTargetPlayerId: "mime" },
      completedSession: { completed: true, pendingTargetPlayerId: "mime" },
      action: { action: PHONE_MODE.EVIL_WITCH_POISON, sourcePlayerId: "mime", targetPlayerId: "mime" },
    });
    expect(applyPhoneCommand(result.session, "mime", command, changed).action).toBeUndefined();
  });

  it("only exposes red Xs to the Shaman, who can save or ignore", () => {
    const changed = { ...world, players: [...world.players,
      phonePlayer("victim", "v01", { redX: true }), phonePlayer("ghost", "v03", { dead: true, canWake: false }),
    ] };
    const session: PhoneSession = { ...hunt(), mode: PHONE_MODE.SHAMAN_SAVE, sourcePlayerId: "shaman", participantIds: ["shaman"] };
    const view = getPhoneView(session, "shaman", changed)!;
    expect(view.players.filter((p) => p.selectable).map((p) => p.id)).toEqual(["victim"]);
    expect(view.players.find((p) => p.id === "victim")?.redX).toBe(true);
    const packView = getPhoneView(hunt(), "wolf", changed)!;
    expect(packView.players.find((p) => p.id === "victim")).toMatchObject({ redX: false, selectable: true });
    const command = { id: "save", sessionId: session.id, sequence: 1, type: "confirm" as const, targetPlayerId: "victim" };
    expect(applyPhoneCommand(session, "shaman", command, changed).action?.targetPlayerId).toBe("victim");
    expect(applyPhoneCommand(session, "shaman", { ...command, targetPlayerId: "ghost" }, changed).action).toBeUndefined();
    const ignored = applyPhoneCommand(session, "shaman", { ...command, type: "ignore" }, changed);
    expect(ignored).toMatchObject({
      session: { completed: true, ignored: true },
      completedSession: { completed: true, ignored: true },
    });
    expect(getCompletedPhoneActionParticipants(ignored.completedSession!)).toEqual([]);
    expect(getCompletedPhoneActionParticipants(applyPhoneCommand(session, "shaman", command, changed).completedSession!)).toEqual(["shaman"]);
  });
});

it.each([PHONE_MODE.WEREWOLF_HUNT, PHONE_MODE.HUNTER_ASSASSINATION, PHONE_MODE.SOLDIER_ASSASSINATION,
  PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION, PHONE_MODE.COLOSSUS_RETALIATION])("%s keeps independent pending victims selectable without exposing their red X", mode => {
  const source = phonePlayer("source", mode === PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION ? "s02" : mode === PHONE_MODE.COLOSSUS_RETALIATION ? "v27" : "v08");
  const players = [source, phonePlayer("target", "e01", { redX: true, actedTonight: true })];
  const session: PhoneSession = { id: "action", lineKey: "line", mode, sourcePlayerId: "source", participantIds: ["source"], votes: {}, sequences: {} };
  const view = getPhoneView(session, "source", { packBlocked: false, players })!;
  expect(view.players.find(p => p.id === "target")).toMatchObject({ selectable: true, redX: false });
});

describe("Phase B Shepherd Illusion & Priest+Dog consensus", () => {
  it("confuses Shepherd (v30) when either target has Illusion (healthy or poisoned) and logs confused", () => {
    const shepherdWorld: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("s", "v30", { actingPoisoned: true }),
      phonePlayer("a", "v02", { illusion: true }),
      phonePlayer("b", "e01", { evil: true }),
    ] };
    const reveal = resolveShepherdReveal("s", ["a", "b"], shepherdWorld);
    expect(reveal).toEqual({ playerIds: ["a", "b"], sameAlignment: false, confused: true });
    expect(phoneInformationLogDetail({ shepherdReveal: reveal! }, "en", id => id)).toContain("Confused");
  });

  it("pairs unpoisoned Priest (v25) and Dog (a02) into a single unanimous consensus modal", () => {
    const w: PhoneWorld = { packBlocked: false, players: [
      phonePlayer("priest", "v25"),
      phonePlayer("dog", "v25", { dogOwnerPlayerId: "priest" }),
      phonePlayer("t1", "v02"),
      phonePlayer("t2", "e01", { evil: true }),
    ] };
    expect(getPhoneParticipants(PHONE_MODE.PRIEST_CONFESSION, "priest", w)).toEqual(["priest", "dog"]);
    const s: PhoneSession = {
      id: "priest-shared", lineKey: "2:normal:v25", mode: PHONE_MODE.PRIEST_CONFESSION,
      sourcePlayerId: "priest", participantIds: ["priest", "dog"], votes: {}, sequences: {},
    };
    expect(isPhoneTarget(s, w.players[0])).toBe(false);
    expect(isPhoneTarget(s, w.players[1])).toBe(false);
    expect(isPhoneTarget(s, w.players[2])).toBe(true);

    const v1 = applyPhoneCommand(s, "priest", { id: "c1", sessionId: s.id, sequence: 1, type: "select", targetPlayerId: "t1" }, w).session!;
    const v2 = applyPhoneCommand(v1, "dog", { id: "c2", sessionId: s.id, sequence: 1, type: "select", targetPlayerId: "t2" }, w).session!;
    expect(getPriestConsensus(v2)).toBeNull();
    const v3 = applyPhoneCommand(v2, "dog", { id: "c3", sessionId: s.id, sequence: 2, type: "select", targetPlayerId: "t1" }, w).session!;
    expect(getPriestConsensus(v3)).toBe("t1");

    // Poisoned Priest excludes Dog from Priest's session so Dog acts independently.
    const poisonedPriestWorld: PhoneWorld = { ...w, players: w.players.map(p => p.id === "priest" ? { ...p, actingPoisoned: true } : p) };
    expect(getPhoneParticipants(PHONE_MODE.PRIEST_CONFESSION, "priest", poisonedPriestWorld)).toEqual([]);
    expect(getPhoneParticipants(PHONE_MODE.PRIEST_CONFESSION, "dog", poisonedPriestWorld)).toEqual(["dog"]);
  });
});
