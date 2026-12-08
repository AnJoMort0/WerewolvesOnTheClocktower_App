import { isSupportedEffect } from "./sourceEffects";
import type { GMGameState } from "./gmGameState";
import type { StatusEffect } from "./effects";
import type { RoleId } from "./roles";
import type { EffectiveObjective } from "./objectives";
import { observedActors } from "./observations";
import { hasIntrinsicProtection } from "./immunity";
import { pendingAngelTargetIds } from "./returnActions";
import { hasGhostDoubleVote } from "./tribunal";

/** GM-only view. Keep observer visibility and intrinsic shields out of saved mechanics. */
export function gmDisplayEffects(state: GMGameState, abilities: Record<string, RoleId>,
  objectives: Record<string, EffectiveObjective>, poisoned: ReadonlySet<string>, owners: Iterable<string> = []): Record<string, Set<StatusEffect>> {
  const roles = Object.values(abilities);
  const clothes = roles.includes("a07"), alert = roles.includes("v05");
  const activity = roles.includes("v29") || roles.includes("v27");
  const actors = observedActors(state), returning = new Set(pendingAngelTargetIds(state)), ownerIds = new Set(owners);
  return Object.fromEntries(Object.keys(state.roleAssignments).map(id => {
    const effects = new Set(state.playerEffects[id]);
    for (const effect of effects) {
      if (effect.startsWith("clothes_") && !clothes || effect === "alert" && !alert || effect === "acted_tonight"
        || effect === "will_resurrect" || effect === "evil_being" || effect === "villager_aligned") effects.delete(effect);
    }
    for (const app of state.sourceEffects.applications) if (app.targetId === id && app.activatesAtDawn && !app.ended && isSupportedEffect(state, app)) {
      if (app.effect === "immunity_full") effects.add("will_immunity_full");
      if (app.effect === "coal") effects.add("will_coal");
    }
    if (activity && actors.has(id)) effects.add("acted_tonight");
    if (objectives[id]?.ref.kind === "werewolves") effects.add("evil_being");
    if (objectives[id]?.ref.kind === "village") effects.add("villager_aligned");
    if (ownerIds.has(id)) effects.add("owner");
    if (returning.has(id)) effects.add("will_resurrect");
    if (hasGhostDoubleVote(state, id, abilities[id])) effects.add("vote_double");
    if (!state.playerEffects[id]?.has("coal") && hasIntrinsicProtection("group-hunt", abilities[id], poisoned.has(id), abilities, state.permanentlyDead)) {
      effects.add(abilities[id] === "e02" ? "immunity_full" : "immunity_werewolf");
    }
    return [id, effects];
  }));
}
