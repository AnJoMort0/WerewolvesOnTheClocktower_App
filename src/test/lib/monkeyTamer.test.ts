import { PHONE_MODE } from "@/lib/phoneActionModes";
import { describe, expect, it } from "vitest";
import { EVIL_ROLES, EXTRA_DEATH_ROLES } from "@/lib/roles";
import { getScripts } from "@/lib/i18n";
import { RULEBOOK_NIGHT_SCRIPT } from "@/lib/i18n/rulebookContent";
import { ROLE_DISPLAY_ORDER } from "@/lib/rolePresentation";
import { applyPhoneCommand, getPhoneView, reconcilePhoneSession, shouldExhaustMonkeyPower, type PhonePlayer, type PhoneSession, type PhoneWorld } from "@/lib/phoneActions";

const player = (id: string, role: PhonePlayer["abilityRole"], extra: Partial<PhonePlayer> = {}): PhonePlayer => ({
  id, name: id, seat_position: 0, abilityRole: role, displayRole: role,
  dead: false, redX: false, canWake: true, powerless: false, mime: false, evil: false, werewolfTurned: false, ...extra,
});
const world: PhoneWorld = { packBlocked: false, players: [player("monkey", "v26"), player("wolf", "e01"), player("seer", "e04"), player("shaman", "e03")] };
const session = (): PhoneSession => ({ id: "monkey-session", mode: PHONE_MODE.MONKEY_TAMER_REVEAL, lineKey: "monkey-line", sourcePlayerId: "monkey", participantIds: ["monkey"], votes: {}, sequences: {} });
const reveal = (target: string, changed = world) => applyPhoneCommand(session(), "monkey", { id: "confirm", sessionId: "monkey-session", sequence: 1, type: "confirm", targetPlayerId: target }, changed);

describe("Monkey Tamer", () => {
  it("reveals Evil Beings safely on the first night and exhausts powers from the second night", () => {
    const evilCard = reveal("wolf").action!.monkeyReveal!;
    expect(evilCard).toMatchObject({ roleId: "e01", evil: true });
    expect(shouldExhaustMonkeyPower(evilCard, 1)).toBe(false);
    expect(shouldExhaustMonkeyPower(evilCard, 2)).toBe(true);
    expect(shouldExhaustMonkeyPower(evilCard, 3)).toBe(true);
    expect(shouldExhaustMonkeyPower(reveal("seer").action!.monkeyReveal!, 2)).toBe(false);
  });

  it("treats a Dog following an Evil Being as an Evil Being while keeping the Dog-Wolf card", () => {
    const dogWorld: PhoneWorld = {
      packBlocked: false,
      players: [
        player("monkey", "v26"),
        player("dog", "a02", { displayRole: "a02", objectiveRole: "e02" }),
      ],
    };

    expect(reveal("dog", dogWorld).action?.monkeyReveal).toEqual({
      targetPlayerId: "dog",
      roleId: "a02",
      evil: true,
    });
  });

  it("reveals the chosen card once and flags only revealed Evil Being cards", () => {
    expect(EXTRA_DEATH_ROLES).not.toContain("v26");
    const result = reveal("wolf");
    expect(result.action).toMatchObject({ action: PHONE_MODE.MONKEY_TAMER_REVEAL, sourcePlayerId: "monkey", monkeyReveal: { roleId: "e01", evil: true } });
    expect(result.completedSession?.lineKey).toBe("monkey-line");
    expect(reveal("seer").action?.monkeyReveal).toMatchObject({ roleId: "e04", evil: false });
    expect(applyPhoneCommand(result.session, "monkey", { id: "again", sessionId: "monkey-session", sequence: 2, type: "confirm", targetPlayerId: "seer" }, world).action).toBeUndefined();
    expect(getPhoneView(result.session, "seer", world)).toBeNull();
    const view = getPhoneView(result.session, "monkey", world)!;
    expect(view.monkeyReveal?.roleId).toBe("e01");
    expect(view.players.every((p) => !("displayRole" in p))).toBe(true);
  });

  it("poison returns another current character, including Evil identities and Ghosts", () => {
    const poisoned = { ...world, players: world.players.map((p) => p.id === "monkey" ? { ...p, actingPoisoned: true } : p) };
    for (const target of world.players) {
      for (let draw = 0; draw < 20; draw++) {
        const result = reveal(target.id, poisoned).action!.monkeyReveal!;
        expect(result.roleId).not.toBe(target.displayRole);
        expect(world.players.some((p) => p.id !== target.id && p.displayRole === result.roleId)).toBe(true);
        expect(result.evil).toBe(EVIL_ROLES.includes(result.roleId));
      }
    }
  });

  it("uses a dead Evil card for poisoned self-inspection without inventing an absent role", () => {
    const result = reveal("monkey", { packBlocked: false, players: [player("monkey", "v26", { actingPoisoned: true }), player("wolf", "e01", { dead: true })] });
    expect(result.session?.error).toBeUndefined();
    expect(result.action?.monkeyReveal).toMatchObject({ roleId: "e01", evil: true });
    expect(result.completedSession).toBeDefined();
  });

  it("retains the result after power loss for GM reopening and rejects player visibility commands", () => {
    const result = reveal("wolf");
    const disabled = { ...world, players: world.players.map((p) => p.id === "monkey" ? { ...p, monkeyDisabled: true, powerless: true } : p) };
    expect(reconcilePhoneSession(result.session, disabled)?.monkeyReveal?.roleId).toBe("e01");
    expect(reconcilePhoneSession(session(), disabled)).toBeNull();
    const closed = applyPhoneCommand(result.session, "monkey", { id: "close", sessionId: "monkey-session", sequence: 2, type: "close" }, disabled);
    expect(closed.session).toBe(result.session);
    const reopened = applyPhoneCommand(closed.session, "monkey", { id: "reopen", sessionId: "monkey-session", sequence: 3, type: "reopen" }, disabled);
    expect(reopened.session?.visible).toBe(true);
    expect(reopened.session?.monkeyReveal).toEqual(result.session?.monkeyReveal);
    expect(getPhoneView(reopened.session, "monkey", disabled)?.players.find((p) => p.id === "monkey")).toMatchObject({ dead: false, redX: false });
    expect(reopened.action).toBeUndefined();
  });

  it("only selects living targets and resolves an illusion to the Illusionist card", () => {
    expect(reveal("seer", { ...world, players: world.players.map((p) => p.id === "seer" ? { ...p, dead: true } : p) }).action).toBeUndefined();
    expect(reveal("seer", { ...world, players: world.players.map((p) => p.id === "seer" ? { ...p, illusion: true } : p) }).action?.monkeyReveal).toMatchObject({ roleId: "a06", evil: true });
  });

  it.each(["pt", "fr", "en"] as const)("registers the card and ordered script in %s", (language) => {
    expect(ROLE_DISPLAY_ORDER[ROLE_DISPLAY_ORDER.indexOf("v05") + 1]).toBe("v26");
    const lines = getScripts(language).normalNight;
    expect(lines[lines.findIndex((line) => line.requires?.includes("v05")) + 1].requires).toEqual(["v26"]);
    expect(getScripts(language).firstNight.some((line) => line.requires?.includes("v26"))).toBe(true);
    const analog = RULEBOOK_NIGHT_SCRIPT.normalNight;
    expect(analog[analog.findIndex((line) => line.id === "normal-v05") + 1].id).toBe("normal-v26");
  });
});
