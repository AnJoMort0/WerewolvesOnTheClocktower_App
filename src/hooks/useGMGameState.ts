import { useMemo, useRef, useState, type SetStateAction } from "react";
import { createGMGameState, type GMGameState } from "@/lib/gmGameState";
import type { CheckpointPlayerPatch } from "@/lib/gmCheckpointClient";
import { reconcileOriginalPowerInstances, startGameplayCycle } from "@/lib/gameplayActions";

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
      if (key === "nightNumber") updated.gameplay = startGameplayCycle(updated.gameplay, updated.nightNumber);
      if (key === "roleAssignments" || key === "permanentlyDead") {
        updated.gameplay = reconcileOriginalPowerInstances(before, updated);
      }
      if (key === "permanentlyDead") {
        // Existing phase hooks still finalize deaths. Retire their pending
        // contributions so legitimate revival cannot reapply an old red-X.
        const attacks = updated.gameplay.attacks;
        const finalized = attacks.events.filter(event => event.kind === "attack"
          && updated.permanentlyDead.has(event.targetId) && !before.permanentlyDead.has(event.targetId)).map(event => event.id);
        updated.gameplay = { ...updated.gameplay, attacks: { ...attacks, finalizedIds: [...new Set([...attacks.finalizedIds, ...finalized])] } };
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
