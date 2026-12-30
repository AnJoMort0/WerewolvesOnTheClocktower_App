import { compactSourceEffects } from "@/lib/sourceEffects";
import { useMemo, useRef, useState, type SetStateAction } from "react";
import { createGMGameState, type GMGameState } from "@/lib/gmGameState";
import type { CheckpointPlayerPatch } from "@/lib/gmCheckpointClient";
import { reconcileOriginalPowerInstances, startGameplayCycle } from "@/lib/gameplayActions";
import { createButlerNightState } from "@/lib/butler";
import { compactDisguiserForNextNight } from "@/lib/disguiser";

type GameSetters = { [K in keyof GMGameState]: (action: SetStateAction<GMGameState[K]>) => void };
type Draft = { state: GMGameState; players: Map<string, CheckpointPlayerPatch>; effects: Array<() => void> };

/** Synchronous staging lets a command reuse the existing GM rules before publishing any changes. */
export function useGMGameState() {
  const [state, renderState] = useState(createGMGameState);
  const latest = useRef(state);
  const draft = useRef<Draft | null>(null);
  const methods = useMemo(() => {
    const replaceState = (next: GMGameState) => {
      if (draft.current) {
        draft.current.state = next;
        return;
      }
      latest.current = next;
      renderState(next);
    };
    const set = <K extends keyof GMGameState>(key: K, action: SetStateAction<GMGameState[K]>) => {
      const active = draft.current;
      const previous = (active?.state ?? latest.current)[key];
      const next = typeof action === "function" ? (action as (value: GMGameState[K]) => GMGameState[K])(previous) : action;
      if (Object.is(previous, next)) return;
      // A field updater may update another field. Preserve those accumulated changes.
      const before = active?.state ?? latest.current;
      const updated = { ...before, [key]: next };
      if (key === "nightNumber") {
        updated.selectionActions = [];
        updated.informationResults = [];
        updated.phoneSessions = {};
        updated.butlerNight = createButlerNightState();
        updated.disguiser = compactDisguiserForNextNight(updated.disguiser);
        updated.gameplay = startGameplayCycle(updated.gameplay, updated.nightNumber);
        updated.relationships = { ...updated.relationships, actions: updated.relationships.actions.filter(a => a.cycleId === updated.gameplay.cycle.id), corrections: [],
          concealedLovers: updated.relationships.concealedLovers.filter(c => !updated.objectiveActions.some(a => a.targetId === c.playerId && !a.reverted && !c.objectiveActionIds.includes(a.id)))
            .map(c => ({ ...c, objectiveActionIds: [] })) };
        updated.objectiveActions = updated.objectiveActions.filter(a => a.cycleId === updated.gameplay.cycle.id);
        updated.returnActions = updated.returnActions.filter(a => !a.reverted && (a.kind === "conversion" || !a.completed || a.dueNight >= updated.nightNumber));
        updated.sourceEffects = compactSourceEffects(updated);
        const retainedContributionIds = new Set(updated.sourceEffects.applications.map(a => a.id));
        const cleanings = updated.clothingCleanings.map(c => ({ ...c, contributionIds: c.contributionIds.filter(id => retainedContributionIds.has(id)) })).filter(c => c.contributionIds.length);
        updated.clothingCleanings = [...new Set(cleanings.map(c => c.playerId))].map(playerId => ({ playerId,
          contributionIds: [...new Set(cleanings.filter(c => c.playerId === playerId).flatMap(c => c.contributionIds))] }));
        updated.sourceEffects = { ...updated.sourceEffects, applications: updated.sourceEffects.applications.map(a => ({ ...a, relationshipActionIds: [] })) };
      }
      if (key === "roleAssignments" || key === "permanentlyDead") {
        if (key === "roleAssignments") updated.collectorCopies = Object.fromEntries(Object.entries(updated.collectorCopies)
          .filter(([id]) => updated.roleAssignments[id] === "t05"));
        updated.gameplay = reconcileOriginalPowerInstances(before, updated);
      }
      if (active) active.state = updated;
      else replaceState(updated);
    };
    return {
      setters: Object.fromEntries(Object.keys(latest.current).map(key => [
        key, (action: SetStateAction<GMGameState[keyof GMGameState]>) => set(key as keyof GMGameState, action),
      ])) as GameSetters,
      getState: () => draft.current?.state ?? latest.current,
      replaceState,
      planning: () => draft.current !== null,
      stagePlayers(patches: CheckpointPlayerPatch[]) {
        const active = draft.current;
        if (!active) return false;
        for (const patch of patches) active.players.set(patch.id, { ...active.players.get(patch.id), ...patch });
        return true;
      },
      afterCommit(effect: () => void) {
        if (draft.current) draft.current.effects.push(effect);
        else effect();
      },
      planChanges(operation: () => void) {
        if (draft.current) throw new Error("A GM command is already being planned.");
        const active: Draft = { state: latest.current, players: new Map(), effects: [] };
        draft.current = active;
        try { operation(); }
        finally { draft.current = null; }
        return { state: active.state, players: [...active.players.values()], effects: active.effects };
      },
    };
  }, []);
  return { state, ...methods };
}
