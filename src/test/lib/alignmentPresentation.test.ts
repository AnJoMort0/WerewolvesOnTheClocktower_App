import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { resolveObjectives, objectiveRole } from "@/lib/objectives";
import { projectGMCharacters } from "@/lib/gmRosterProjection";
import { parsePlayerCharacterMetadata } from "@/lib/playerCharacter";
import { getCharacterAffiliation } from "@/lib/characterAccent";
import { gmDisplayEffects } from "@/lib/gmEffectPresentation";
import { gmLogSnapshot } from "@/lib/gmLogSnapshot";
import { powerRoles } from "@/lib/powerUsage";
import { contextualIntents } from "@/lib/contextualActions";
import { correctionControl, contextSlotId } from "@/lib/contextualControls";
import { changeObjective, revertObjectiveAction } from "@/lib/objectiveActions";
import { contextActionPresentation, logActionPresentation } from "@/lib/actionPresentation";
import { applyAttack, makeAttackObservations, sealAttackCommand, revertAttackEvent, saveAttacks } from "@/lib/attackState";
import { effectSource } from "@/lib/sourceEffects";
import { createDogWolfState } from "@/lib/dogWolf";
import { detectAutomaticVictory, playerWinsVictoryGroup } from "@/lib/victory";
import { getEffectLabel, getTranslation } from "@/lib/i18n";
import { STATUS_EFFECT_ICONS } from "@/lib/effectPresentation";
import { applyPhoneCommand, getPhoneView, type PhoneSession, type PhoneWorld } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";

const recover = (game: GMGameState) => { const next = decodeGMCheckpoint(encodeGMCheckpoint(game)); expect(next).not.toBeNull(); return next!; };
const roster = (game: GMGameState) => Object.keys(game.roleAssignments).map((id, seat_position) => ({ id, name: id, seat_position, is_traveller: false, traveller_alignment: null }));
const world = (game: GMGameState): PhoneWorld => ({ packBlocked: false, players: roster(game).map(p => ({ ...p,
  abilityRole: powerRoles(game)[p.id], displayRole: game.roleAssignments[p.id], canWake: true, powerless: false,
  dead: game.permanentlyDead.has(p.id), redX: false, evil: false, werewolfTurned: false, mime: game.roleAssignments[p.id] === "a03" })) });

describe("Alignment, action presentation and historical projection", () => {
  it("lets Gambler select themselves or another Traveller and guess their character through the shared GM/phone contract", () => {
    const game = createGMGameState(); game.nightNumber = 2;
    game.roleAssignments = { gambler: "t02", traveller: "t04", dead: "t03", village: "v01" }; game.permanentlyDead.add("dead");
    const session: PhoneSession = { id: "bet", lineKey: "gambler-line", mode: PHONE_MODE.GAMBLER_GUESS, sourcePlayerId: "gambler",
      participantIds: ["gambler"], votes: {}, sequences: {} };
    const currentWorld = { ...world(game), nightNumber: 2 };
    const view = getPhoneView(session, "gambler", currentWorld)!;
    expect(view.players.filter(p => p.selectable).map(p => p.id)).toEqual(["gambler", "traveller", "village"]);
    for (const [target, role] of [["gambler", "t02"], ["traveller", "t04"]] as const) {
      const selected = applyPhoneCommand(session, "gambler", { id: `select-${target}`, sessionId: "bet", sequence: 1,
        type: "confirm", targetPlayerIds: [target] }, currentWorld).session!;
      const result = applyPhoneCommand(selected, "gambler", { id: `guess-${target}`, sessionId: "bet", sequence: 2,
        type: "guess", targetRoleId: role }, currentWorld);
      expect(result.action?.gamblerReveal).toMatchObject({ correct: true, roleId: role, playerIds: [target] });
      const wrong = applyPhoneCommand(selected, "gambler", { id: `wrong-${target}`, sessionId: "bet", sequence: 2,
        type: "guess", targetRoleId: "v01" }, currentWorld);
      expect(wrong.action?.gamblerReveal?.correct).toBe(false);
    }
  });
  it.each(["f01", "f02"] as const)("retains neutral %s through recovery until an actual alignment choice and corrects that source", role => {
    let game = createGMGameState(); game.roleAssignments = { choice: role, wolf: "e01", village: "v01" };
    game = recover(game);
    for (const night of [1, 2, 3]) {
      game.nightNumber = night; game.gameplay.cycle.nightNumber = night;
      expect(resolveObjectives(game).choice.ref.kind).toBe("neutral");
      const objective = objectiveRole(resolveObjectives(game).choice);
      expect(objective).toBeNull();
      expect(getCharacterAffiliation(role, objective, new Set(), night)).toBe("independent");
      const metadata = parsePlayerCharacterMetadata(projectGMCharacters(game, roster(game)).choice);
      expect(metadata.objectiveEffects).toEqual([]); expect(metadata.objectiveRole).toBeNull();
      expect(metadata.effectiveObjective?.ref.kind).toBe("neutral");
      const shown = gmDisplayEffects(game, powerRoles(game), resolveObjectives(game), new Set());
      expect(shown.choice.has("villager_aligned")).toBe(false);
      const choices = contextualIntents(game, world(game), "choice").filter(a => a.operation === "alignment");
      expect(choices.map(a => a.effect)).toEqual(night === 1 ? [] : ["evil_being", "villager_aligned"]);
    }
    const intent = contextualIntents(game, world(game), "choice").find(a => a.effect === "evil_being")!;
    game = recover(changeObjective(game, "choice", "e02", undefined, "choice", "choice", role));
    expect(resolveObjectives(game).choice.ref.kind).toBe("werewolves");
    expect(game.objectiveActions[0].source?.mechanicalRole).toBe(role);
    expect(game.usedTravellerPowerIds.size).toBe(0);
    const correction = correctionControl(game, game.objectiveActions[0].id)!;
    expect(contextSlotId(correction)).toBe(contextSlotId(intent));
    expect(contextActionPresentation(correction, "en")).toEqual(contextActionPresentation(intent, "en"));
    game = recover(revertObjectiveAction(game, game.objectiveActions[0].id));
    expect(resolveObjectives(game).choice.ref.kind).toBe("neutral");
    game = recover(changeObjective(game, "choice", "v01", undefined, "choice", "choice", role));
    expect(parsePlayerCharacterMetadata(projectGMCharacters(game, roster(game)).choice).objectiveEffects).toEqual(["villager_aligned"]);
  });

  it("preserves copied objective exceptions, Dog following, Sister controls and neutral victory membership", () => {
    const game = createGMGameState(); game.nightNumber = 2;
    game.gameplay.cycle.nightNumber = 2;
    game.roleAssignments = { thief: "f01", actor: "a04", mime: "a03", collector: "t01", dog: "a02", sister: "l03" };
    game.actorCopiedRole = "f02"; game.mimeMechanicalRole = "f01";
    game.dogWolfStates.dog = createDogWolfState("thief");
    expect(resolveObjectives(game).actor.ref.kind).toBe("neutral");
    expect(resolveObjectives(game).mime.ref.kind).toBe("village");
    expect(resolveObjectives(game).dog.ref.kind).toBe("neutral");
    for (const id of ["actor", "sister"]) expect(contextualIntents(game, world(game), id).some(a => a.operation === "alignment")).toBe(true);
    for (const id of ["mime", "dog"]) expect(contextualIntents(game, world(game), id).some(a => a.operation === "alignment")).toBe(false);
    const chosen = recover(changeObjective(game, "actor", "e02", undefined, "actor", "actor", "f02"));
    expect(chosen.objectiveActions[0].source?.playerId).toBe("actor");
    expect(resolveObjectives(chosen).actor.ref.kind).toBe("werewolves");
    expect(resolveObjectives(chosen).thief.ref.kind).toBe("neutral");
    expect(resolveObjectives(recover(revertObjectiveAction(chosen, chosen.objectiveActions[0].id))).actor.ref.kind).toBe("neutral");
    const sister = recover(changeObjective(game, "sister", "e02", undefined, "sister", "sister", "l03"));
    expect(sister.roleAssignments.sister).toBe("l03");
    expect(resolveObjectives(recover(revertObjectiveAction(sister, sister.objectiveActions[0].id))).sister.ref.kind).toBe("village");
    const players = [{ id: "thief", role: "f01" as const, alive: true }];
    expect(detectAutomaticVictory(players)).toBeNull();
    expect(playerWinsVictoryGroup(players[0], "village", players)).toBe(false);
  });

  it("captures observer visibility at action time, including acquired powers, without rewriting history or losing observations", () => {
    let game = createGMGameState(); game.roleAssignments = { wolf: "e01", target: "v01", actor: "a04", mime: "a03", dog: "a02" };
    const source = effectSource(game, "wolf", "e01");
    game = applyAttack(game, { attackKind: "group-hunt", source, targetId: "target", selectedTargetId: "target",
      blocked: false, intrinsicProtection: true, bypassProtection: false, observations: makeAttackObservations("target", source, "group-hunt") }).state;
    const first = gmLogSnapshot(game, { id: "target", name: "Target" });
    expect(first.effects).not.toContain("clothes_damaged"); expect(first.effects).not.toContain("alert");
    expect(game.playerEffects.target.has("clothes_damaged")).toBe(true);
    game.actorCopiedRole = "a07"; game.mimeMechanicalRole = "v05";
    game.dogWolfStates.dog = { ...createDogWolfState(), independentRole: "v29" };
    game = recover(game);
    const second = gmLogSnapshot(game, { id: "target", name: "Target" });
    expect(second.effects).toEqual(expect.arrayContaining(["clothes_damaged", "alert"]));
    expect(gmLogSnapshot(game, { id: "wolf", name: "Wolf" }).effects).toContain("acted_tonight");
    game.actorCopiedRole = null; game.mimeMechanicalRole = null; game.dogWolfStates = {};
    expect(gmLogSnapshot(game, { id: "target", name: "Target" }).effects).not.toContain("alert");
    expect(first.effects).not.toContain("clothes_damaged"); expect(second.effects).toContain("clothes_damaged");
    expect(game.gameLogEvents.every(e => !e.effect?.startsWith("clothes_") && e.effect !== "alert" && e.effect !== "acted_tonight")).toBe(true);
    game.nightNumber = 2; game.gameplay.cycle.nightNumber = 2;
    game.dogWolfStates.dog = { ...createDogWolfState(), independentRole: "a07" };
    game.permanentlyDead.add("dog"); game.prophecyDeadAtNight.dog = 1;
    expect(gmLogSnapshot(game, { id: "target", name: "Target" }).effects).toContain("clothes_damaged");
    game.gameCyclePhase = "day";
    expect(gmLogSnapshot(game, { id: "target", name: "Target" }).effects).not.toContain("clothes_damaged");
  });

  it.each(["en", "pt", "fr"] as const)("uses established effect names/artwork and retained prevented/saved attack identity in %s", language => {
    expect(contextActionPresentation({ id: "drag:illusion:source", category: "effect" }, language).artwork).toContain("appears_good.webp");
    const event = { id: "icon", createdAt: 1, phase: "night" as const, phaseNumber: 1 };
    expect(logActionPresentation({ ...event, action: "traveller_join" }, language).artwork).toContain("flexible.webp");
    expect(logActionPresentation({ ...event, action: "role_action", actorRole: "e04" }, language).artwork).toContain("inspect.webp");
    expect(logActionPresentation({ ...event, action: "role_action", actorRole: "m03" }, language).artwork).not.toContain("inspect.webp");
    for (const [role, effect] of [["f01", "vote_revoked"], ["s01", "immunity_cupid"], ["v17", "immunity_full"]] as const) {
      expect(contextActionPresentation({ id: `drag:role-${role}:source`, category: "effect", role, effect }, language))
        .toEqual({ name: getEffectLabel(effect, language), artwork: STATUS_EFFECT_ICONS[effect] });
    }
    let game = createGMGameState(); game.roleAssignments = { wolf: "e01", target: "v08b" };
    const before = game, source = effectSource(game, "wolf", "e01");
    const hit = applyAttack(game, { attackKind: "group-hunt", source, targetId: "target", selectedTargetId: "target", blocked: false,
      intrinsicProtection: true, bypassProtection: false, observations: makeAttackObservations("target", source, "group-hunt") });
    game = recover(sealAttackCommand(before, hit.state));
    expect(game.gameLogEvents[0]).toMatchObject({ action: "kill", attackOutcome: "prevented" });
    expect(logActionPresentation(game.gameLogEvents[0], language).name).toBe(getTranslation(language).ui.actionKill);
    const success = applyAttack(game, { ...hit.attack, id: "override", bypassProtection: true });
    game = sealAttackCommand(game, success.state);
    game = saveAttacks(game, "target", source);
    expect(game.gameLogEvents.find(e => e.actionId === "override")).toMatchObject({ action: "kill", attackOutcome: "saved" });
    game = revertAttackEvent(game, "override");
    expect(game.gameLogEvents).toHaveLength(1); expect(game.gameLogEvents[0].attackOutcome).toBe("prevented");
  });
});
