import { describe, expect, it } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { gmDisplayEffects } from "@/lib/gmEffectPresentation";
import { orderStatusIndicators, visibleEffectIcons, visiblePlayerIndicators } from "@/lib/effectPresentation";
import type { StatusEffect } from "@/lib/effects";
import { resolveObjectives } from "@/lib/objectives";
import { observedActors } from "@/lib/observations";
import { applyAttack, makeAttackObservations, revertAttackEvent, saveAttacks } from "@/lib/attackState";
import { effectSource, expireSourceEffects, sealSourceEffects } from "@/lib/sourceEffects";
import { powerRoles, readPowerState } from "@/lib/powerUsage";
import { toggleLover } from "@/lib/relationships";
import { spendProtectionUse, toggleProtectionUse } from "@/lib/protectionUsage";
import { startGameplayCycle } from "@/lib/gameplayActions";
import { createDogWolfState } from "@/lib/dogWolf";

const recover = (s: GMGameState) => { const saved = decodeGMCheckpoint(encodeGMCheckpoint(s)); expect(saved).not.toBeNull(); return saved!; };
const display = (s: GMGameState, poisoned = new Set<string>()) => gmDisplayEffects(s, powerRoles(s), resolveObjectives(s), poisoned);
const seal = (s: GMGameState, operation: (s: GMGameState) => GMGameState) => sealSourceEffects(s, operation(s), () => null);
function game() {
  const s = createGMGameState(); s.nightNumber = 2; s.gameplay = startGameplayCycle(s.gameplay, 2);
  s.roleAssignments = { cupid: "s01", wolf: "m01", hunter: "v08", hood: "v08b", a: "v01", b: "v02", actor: "a04", dog: "a02", mime: "a03" };
  return toggleLover(toggleLover(s, "a"), "b");
}

describe("GM projections and protection usage", () => {
  it("orders conditions by GM reading significance independently of insertion and resolution order", () => {
    const effects: StatusEffect[] = ["will_immunity_full", "clothes_bloodied", "accused", "enemy_dog", "enemy", "lover", "immunity_onetime", "immunity_full", "cursed", "burned", "evil_being"];
    const expected = ["evil_being", "burned", "cursed", "poison", "illusion", "immunity_full", "immunity_onetime", "lover", "enemy", "enemy_dog", "accused", "clothes_bloodied", "will_immunity_full"];
    expect(visiblePlayerIndicators("v01", new Set(effects), true, true)).toEqual(expected);
    expect(visiblePlayerIndicators("v01", new Set([...effects].reverse()), true, true)).toEqual(expected);
    expect(orderStatusIndicators(["poison", "permanent_death", "pending_death", "cursed", "evil_being"])).toEqual(["evil_being", "cursed", "pending_death", "permanent_death", "poison"]);
    expect(effects[0]).toBe("will_immunity_full");
  });

  it("shows changed or flexible alignments without redundant printed faction icons", () => {
    expect(visibleEffectIcons("e01", new Set(["evil_being"]))).toEqual([]);
    expect(visibleEffectIcons("v01", new Set(["villager_aligned"]))).toEqual([]);
    expect(visibleEffectIcons("f02", new Set(["evil_being"]))).toEqual(["evil_being"]);
    expect(visibleEffectIcons("v01", new Set(["evil_being", "werewolf_turned"]))).toEqual(["werewolf_turned"]);
    expect(visibleEffectIcons("e01", new Set(["villager_aligned"]))).toEqual(["villager_aligned"]);
  });

  it("retains prevented and saved observation facts for later acquired observers, independently of visibility", () => {
    let s = game(); const source = effectSource(s, "wolf", "m01");
    const hit = applyAttack(s, { attackKind: "group-hunt", source, targetId: "hood", selectedTargetId: "hood", blocked: false,
      intrinsicProtection: true, bypassProtection: false, observations: makeAttackObservations("hood", source, "group-hunt") });
    s = hit.state;
    expect(s.playerEffects.hood.has("clothes_damaged")).toBe(true);
    expect(display(s).hood.has("clothes_damaged")).toBe(false);
    expect(display(s).hood.has("alert")).toBe(false);
    const before = encodeGMCheckpoint(s);
    const inspected = gmDisplayEffects(s, powerRoles(s), resolveObjectives(s), new Set(), [], "diagnostic");
    expect(inspected.hood.has("clothes_damaged")).toBe(true);
    expect(inspected.hood.has("clothes_bloodied")).toBe(false);
    expect(inspected.hood.has("alert")).toBe(true);
    expect(inspected.wolf.has("acted_tonight")).toBe(true);
    expect(display(s).wolf.has("acted_tonight")).toBe(false);
    expect(encodeGMCheckpoint(s)).toEqual(before);
    s.actorCopiedRole = "a07"; s.mimeMechanicalRole = "v05";
    s.dogWolfStates.dog = { ...createDogWolfState(), independentRole: "v29" };
    let shown = display(recover(s));
    expect(shown.hood.has("clothes_damaged")).toBe(true); expect(shown.hood.has("clothes_bloodied")).toBe(false);
    expect(shown.hood.has("alert")).toBe(true); expect(shown.wolf.has("acted_tonight")).toBe(true);
    const second = applyAttack(s, { ...hit.attack, id: "successful", intrinsicProtection: false }); s = second.state;
    s = saveAttacks(s, "hood", effectSource(s, "hunter", "e03"));
    shown = display(recover(s)); expect(shown.hood.has("clothes_bloodied")).toBe(true);
    s = revertAttackEvent(s, second.attack.id);
    expect(display(s).hood.has("clothes_damaged")).toBe(true); expect(display(s).hood.has("clothes_bloodied")).toBe(false);
    s = revertAttackEvent(s, hit.attack.id); expect(display(s).hood.has("clothes_damaged")).toBe(false);
  });

  it("tracks actual night contributions and never attributes a day attack to night activity", () => {
    let s = game(); s.gameCyclePhase = "day";
    const source = effectSource(s, "wolf", "m01");
    s = applyAttack(s, { attackKind: "individual", source, targetId: "a", selectedTargetId: "a", blocked: false,
      intrinsicProtection: false, bypassProtection: false, observations: [] }).state;
    expect(observedActors(s).size).toBe(0);
    s.gameCyclePhase = "night"; expect(observedActors(s).size).toBe(0);
    s.usedNightPowerKeys.add("2:v13:hunter:0"); expect(observedActors(s).has("hunter")).toBe(true);
  });

  it("projects intrinsic immunity using the same permanent-death and poison conditions as attacks", () => {
    const s = game(); expect(display(s).hood.has("immunity_werewolf")).toBe(true);
    s.playerStatuses.hunter = "dead-this-night"; expect(display(s).hood.has("immunity_werewolf")).toBe(true);
    expect(display(s, new Set(["hood"])).hood.has("immunity_werewolf")).toBe(false);
    s.permanentlyDead.add("hunter"); expect(display(s).hood.has("immunity_werewolf")).toBe(false);
    s.actorCopiedRole = "e02"; expect(display(s, new Set(["actor"])).actor.has("immunity_full")).toBe(true);
    expect(s.playerEffects.hood?.has("immunity_werewolf")).not.toBe(true);
  });

  it.each(["original", "Actor", "Dog", "Mime"])("uses shared Cupid grants and correction for %s", variant => {
    let s = game(); const id = variant === "Actor" ? "actor" : variant === "Dog" ? "dog" : variant === "Mime" ? "mime" : "cupid";
    if (variant === "Actor") s.actorCopiedRole = "s01";
    if (variant === "Dog") s.dogWolfStates.dog = { ...createDogWolfState(), independentRole: "s01" };
    if (variant === "Mime") s.mimeMechanicalRole = "s01";
    s = seal(s, old => spendProtectionUse(old, id, "s01", false));
    expect(s.playerEffects.a.has("immunity_cupid")).toBe(true);
    expect(readPowerState(s, id).cupidCharges).toBe(variant === "Mime" ? 0 : 1);
    if (variant === "Mime") return;
    s = seal(s, old => toggleProtectionUse(old, "wolf", "m01", 0, false));
    const wolfLogs = s.gameLogEvents.filter(e => e.actorRole === "m01");
    s = toggleProtectionUse(recover(s), id, "s01", 0, false);
    expect(readPowerState(s, id).cupidCharges).toBe(0); expect(s.playerEffects.a.has("immunity_cupid")).toBe(false);
    expect(s.playerEffects.wolf.has("immunity_full")).toBe(true); expect(s.gameLogEvents).toEqual(wolfLogs);
    expect(s.cupidCharges).toBe(0);
  });

  it("restores copied disguise usage with independent overlapping grants and the established expiry", () => {
    let s = game(); s.actorCopiedRole = "m01";
    s = seal(s, old => toggleProtectionUse(old, "actor", "m01", 0, false));
    s = seal(s, old => toggleProtectionUse(old, "actor", "m01", 1, false));
    expect(s.actorPowerState.bigBadWolfCharges).toBe(2);
    expect(s.sourceEffects.applications.filter(a => !a.reverted && a.source.playerId === "actor")).toHaveLength(2);
    s = toggleProtectionUse(recover(s), "actor", "m01", 1, false);
    expect(s.actorPowerState.bigBadWolfCharges).toBe(1); expect(s.playerEffects.actor.has("immunity_full")).toBe(true);
    s = expireSourceEffects(s, "dawn", 2); expect(s.playerEffects.actor.has("immunity_full")).toBe(true);
    s = expireSourceEffects(s, "night", 3); expect(s.playerEffects.actor.has("immunity_full")).toBe(false);
    expect(s.bigBadWolfCharges).toBe(0);
  });

  it("does not spend poisoned Cupid uses or mutate the source checkpoint while resolving a draft", () => {
    const s = game(), bytes = encodeGMCheckpoint(s);
    expect(toggleProtectionUse(s, "cupid", "s01", 0, true)).toBe(s);
    const draft = seal(s, old => toggleProtectionUse(old, "cupid", "s01", 0, false));
    expect(draft.cupidCharges).toBe(1); expect(encodeGMCheckpoint(s)).toEqual(bytes);
    expect(recover(draft).sourceEffects.applications).toEqual(draft.sourceEffects.applications);
  });
});
