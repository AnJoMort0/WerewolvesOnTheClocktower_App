import { isSupportedEffect } from "./sourceEffects";
import type { GMGameState } from "./gmGameState";
import type { StatusEffect } from "./effects";
import type { RoleId } from "./roles";
import type { EffectiveObjective } from "./objectives";
import { observedActors } from "./observations";
import { hasIntrinsicProtection } from "./immunity";
import { pendingAngelTargetIds } from "./returnActions";
import { hasGhostDoubleVote } from "./tribunal";
import { getEffectLabel, getRoleLabel, type Language } from "./i18n";
import { isRoleId } from "./roles";
import { activeDisguiseTargetId } from "./disguiser";

/** Gift and queued-return labels retain the actual acting sources. */
export function gmEffectLabel(state: GMGameState, targetId: string, effect: StatusEffect, language: Language): string {
  const pending = effect.startsWith("will_");
  const label = getEffectLabel(effect, language);
  if (!pending && effect !== "coal" && effect !== "immunity_full") return label;
  const actual = effect === "will_coal" ? "coal" : effect === "will_immunity_full" ? "immunity_full" : effect;
  const sources = effect === "will_resurrect"
    ? state.returnActions.filter(a => a.kind === "angel" && !a.reverted && !a.completed && a.targetId === targetId).map(a => a.source)
    : state.sourceEffects.applications.filter(a => a.targetId === targetId && a.effect === actual && !a.ended
      && isSupportedEffect(state, a) && !!a.activatesAtDawn === pending).map(a => a.source);
  if (!pending && !sources.some(source => source.mechanicalRole === "x01")) return label;
  const names = [...new Set(sources.flatMap(source => {
    const role = source.actingRole ?? source.mechanicalRole;
    return isRoleId(role) ? [getRoleLabel(role, language)] : [];
  }))];
  return names.length ? `${label} - ${names.join(", ")}` : label;
}

/** GM-only view. Keep observer visibility and intrinsic shields out of saved mechanics. */
export function gmDisplayEffects(state: GMGameState, abilities: Record<string, RoleId>,
  objectives: Record<string, EffectiveObjective>, poisoned: ReadonlySet<string>, owners: Iterable<string> = [],
  visibility: "ordinary" | "diagnostic" = "ordinary", masters: Iterable<string> = []): Record<string, Set<StatusEffect>> {
  const roles = Object.values(abilities);
  const diagnostic = visibility === "diagnostic";
  const clothes = diagnostic || roles.includes("a07"), alert = diagnostic || roles.includes("v05");
  const activity = diagnostic || roles.includes("v29") || roles.includes("v27");
  const actors = observedActors(state), returning = new Set(pendingAngelTargetIds(state)), ownerIds = new Set(owners), masterIds = new Set(masters);
  const disguiseTargetId = activeDisguiseTargetId(state);
  return Object.fromEntries(Object.keys(state.roleAssignments).map(id => {
    const effects = new Set(state.playerEffects[id]);
    for (const effect of effects) {
      if (effect.startsWith("clothes_") && !clothes || effect === "alert" && !alert || effect === "acted_tonight"
        || effect === "will_resurrect" || effect === "evil_being" || effect === "villager_aligned" || effect === "master" || effect === "disguise") effects.delete(effect);
    }
    for (const app of state.sourceEffects.applications) if (app.targetId === id && app.activatesAtDawn && !app.ended && isSupportedEffect(state, app)) {
      if (app.effect === "immunity_full") effects.add("will_immunity_full");
      if (app.effect === "coal") effects.add("will_coal");
    }
    if (activity && actors.has(id)) effects.add("acted_tonight");
    if (objectives[id]?.ref.kind === "werewolves") effects.add("evil_being");
    if (objectives[id]?.ref.kind === "village") effects.add("villager_aligned");
    if (ownerIds.has(id)) effects.add("owner");
    if (masterIds.has(id)) effects.add("master");
    if (disguiseTargetId === id) effects.add("disguise");
    if (returning.has(id)) effects.add("will_resurrect");
    if (hasGhostDoubleVote(state, id, abilities[id])) effects.add("vote_double");
    if (!state.playerEffects[id]?.has("coal") && hasIntrinsicProtection("group-hunt", abilities[id], poisoned.has(id), abilities, state.permanentlyDead)) {
      effects.add(abilities[id] === "e02" ? "immunity_full" : "immunity_werewolf");
    }
    return [id, effects];
  }));
}
