import { describe, expect, it } from "vitest";
import { createGMGameState } from "@/lib/gmGameState";
import { applyAttack, paranoidVictimIds, revertAttackEvent, saveAttacks } from "@/lib/attackState";
import { hasPoisonedPackMember, hasPoisonedSecretLover } from "@/lib/gameRules";
import { applySourceEffect, effectSource, endSourceEffect } from "@/lib/sourceEffects";
import { getScripts, getTranslation } from "@/lib/i18n";
import type { RoleId } from "@/lib/roles";

describe("supported Tribunal announcements", () => {
  it("announces both Paranoid victims, deduplicates overlapping attacks and withdraws only corrected causes", () => {
    let state = createGMGameState(); state.roleAssignments = { paranoid: "v10", mime: "a03", a: "l01", b: "l01" };
    const attack = (target: string, actor: string) => applyAttack(state, { attackKind: "individual", source: effectSource(state, actor, "v10"),
      targetId: target, selectedTargetId: target, blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] });
    const first = attack("a", "paranoid"); state = first.state;
    const second = attack("b", "paranoid"); state = second.state;
    const copied = attack("a", "mime"); state = copied.state;
    expect(paranoidVictimIds(state)).toEqual(["a", "b"]);
    state = revertAttackEvent(state, second.attack.id); expect(paranoidVictimIds(state)).toEqual(["a"]);
    state = revertAttackEvent(state, first.attack.id); expect(paranoidVictimIds(state)).toEqual(["a"]);
    state = saveAttacks(state, "a", effectSource(state, "shaman", "e03")); expect(paranoidVictimIds(state)).toEqual([]);
  });

  it.each(["en", "pt", "fr"] as const)("supplies a Tribunal betrayal line independently of Lover membership in %s", language => {
    let state = createGMGameState(); state.roleAssignments = { secret: "as01b", witch: "e02" };
    state = applySourceEffect(state, { source: effectSource(state, "witch", "e02"), targetId: "secret", effect: "poison" });
    expect(hasPoisonedSecretLover(state.roleAssignments, new Set(Object.values(state.poisonTargetsBySource)))).toBe(true);
    expect(getTranslation(language).scriptDynamic.secretLoverBetrayed.length).toBeGreaterThan(10);
    expect(getScripts(language).normalNight.some(line => line.conditionKey === "secretLoverBetrayed")).toBe(false);
    state = endSourceEffect(state, state.sourceEffects.applications[0].id);
    expect(hasPoisonedSecretLover(state.roleAssignments, new Set(Object.values(state.poisonTargetsBySource)))).toBe(false);
  });

  it("ignores a permanently dead poisoned wolf but keeps red-X wolves and existing Dog separation", () => {
    const roles: Record<string, RoleId> = { dead: "e01", redX: "m02", dog: "a02" };
    const dead = new Set(["dead"]), poison = new Set(["dead"]);
    expect(hasPoisonedPackMember(roles, dead, ["dog"], id => poison.has(id), {})).toBe(false);
    poison.add("redX"); expect(hasPoisonedPackMember(roles, dead, ["dog"], id => poison.has(id), {})).toBe(true);
    poison.delete("redX"); poison.add("dog");
    expect(hasPoisonedPackMember({ ...roles, dog: "e01" }, dead, ["dog"], id => poison.has(id), {})).toBe(false);
  });
});
