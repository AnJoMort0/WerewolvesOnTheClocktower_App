import type { GMGameState } from "./gmGameState";
import type { StatusEffect } from "./effects";
import type { RoleId } from "./roles";
import type { AttackKind, AttackShield } from "./attackResolution";
import { chooseAttackProtection, hasIntrinsicProtection } from "./immunity";

export const GM_GLOW_ORDER = ["poison", "illusion", "blocker", "full", "cupid", "execution", "werewolf"] as const;
export type GMGlowCategory = typeof GM_GLOW_ORDER[number];
const SHIELD_CATEGORY: Record<AttackShield, GMGlowCategory> = {
  immunity_full: "full", immunity_onetime: "full", immunity_cupid: "cupid",
  immunity_execution: "execution", immunity_werewolf: "werewolf",
};

/** Same shield choice as attack replay: intrinsic continuing protection also precedes one-time use. */
function applicableShield(state: GMGameState, id: string, abilities: Record<string, RoleId>, poisoned: boolean,
  kind: AttackKind): AttackShield | null {
  const effects = state.playerEffects[id] ?? new Set<StatusEffect>();
  const shield = chooseAttackProtection(effects, kind);
  if (kind !== "override" && !effects.has("coal")
    && hasIntrinsicProtection(kind, abilities[id], poisoned, abilities, state.permanentlyDead)
    && (!shield || shield === "immunity_onetime")) {
    return abilities[id] === "e02" ? "immunity_full" : "immunity_werewolf";
  }
  return shield;
}

/** GM projection only. Unknown attacks show possible applicable categories, never spend/select a use. */
export function gmEffectGlows(state: GMGameState, abilities: Record<string, RoleId>, poisoned: ReadonlySet<string>,
  illusions: ReadonlySet<string>, attackKind?: AttackKind,
  activeDeadPlayerIds: ReadonlySet<string> = new Set()): Record<string, GMGlowCategory[]> {
  return Object.fromEntries(Object.keys(state.roleAssignments).map(id => {
    // Callers supply current participants from the existing script/retained-power/Tribunal selectors.
    if ((state.permanentlyDead.has(id) || state.playerStatuses[id] === "dead") && !activeDeadPlayerIds.has(id)) return [id, []];
    const effects = state.playerEffects[id] ?? new Set<StatusEffect>();
    const categories = new Set<GMGlowCategory>();
    if (poisoned.has(id)) categories.add("poison");
    if (illusions.has(id)) categories.add("illusion");
    if ((["coal", "burned", "cursed", "host"] as const).some(effect => effects.has(effect))) categories.add("blocker");
    // These three attack scopes cover the distinct applicable shields. Other ordinary attacks share individual scope.
    for (const kind of attackKind ? [attackKind] : ["individual", "group-hunt", "execution"] as const) {
      const shield = applicableShield(state, id, abilities, poisoned.has(id), kind);
      if (shield) categories.add(SHIELD_CATEGORY[shield]);
    }
    return [id, GM_GLOW_ORDER.filter(category => categories.has(category))];
  }));
}
