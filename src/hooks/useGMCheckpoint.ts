import { useCallback, useEffect, useRef, useState } from "react";
import { createRandomId } from "@/lib/randomId";
import { commitGMCheckpoint, readGMCheckpoint, type CheckpointCommand } from "@/lib/gmCheckpointClient";
import { decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";

type CheckpointProblem = "connection" | "incompatible" | "stale";
type Projections = Awaited<ReturnType<typeof readGMCheckpoint>>;
type CommandChanges = Omit<CheckpointCommand, "id" | "expectedRevision" | "checkpoint">;
type Transaction = { state: GMGameState; players: NonNullable<CheckpointCommand["players"]>; effects: Array<() => void> };

export function useGMCheckpoint(
  roomId: string | undefined,
  roomStatus: string | undefined,
  state: GMGameState,
  getState: () => GMGameState,
  replaceState: (state: GMGameState) => void,
  projectPlayers: (state: GMGameState, changes: CommandChanges) => NonNullable<CheckpointCommand["players"]>,
  publishPlayers: (patches: NonNullable<CheckpointCommand["players"]>) => void,
  onChronicleSaved?: (revision: number) => void,
) {
  const [loaded, setLoaded] = useState(false);
  const [problem, setProblem] = useState<CheckpointProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const saved = useRef("");
  const published = useRef(state.chronicle);
  const loading = useRef(false);
  const blocked = useRef(false);
  const executing = useRef(false);
  const saving = useRef<Promise<Projections | null> | null>(null);
  const pending = useRef<{ intentId: string; base: GMGameState; transaction: Transaction; command: CheckpointCommand } | null>(null);

  useEffect(() => {
    if (!roomId || !roomStatus || loaded || loading.current || blocked.current) return;
    let active = true;
    loading.current = true;
    void readGMCheckpoint(roomId).then(result => {
      if (!active) return;
      const restored = decodeGMCheckpoint(result.checkpoint);
      if (!restored && (result.revision !== 0 || roomStatus === "playing")) {
        blocked.current = true;
        setProblem("incompatible");
        return;
      }
      if (restored) { replaceState(restored); published.current = restored.chronicle; }
      revision.current = result.revision;
      saved.current = JSON.stringify(encodeGMCheckpoint(restored ?? getState()));
      setLoaded(true);
    }).catch(() => {
      if (!active) return;
      blocked.current = true;
      setProblem("connection");
    }).finally(() => { if (active) loading.current = false; });
    return () => { active = false; loading.current = false; };
  }, [roomId, roomStatus, loaded, getState, replaceState]);

  const persist = useCallback(async (next: GMGameState, changes: CommandChanges, ordinary: boolean, resolvedCommand?: CheckpointCommand) => {
    if (!roomId || blocked.current) return null;
    const checkpoint = encodeGMCheckpoint(next);
    const signature = JSON.stringify(checkpoint);
    if (ordinary && signature === saved.current) return null;
    const players = resolvedCommand?.players ?? projectPlayers(next, changes);
    const result = await commitGMCheckpoint(roomId, resolvedCommand ?? {
      ...changes, players, id: createRandomId(), expectedRevision: revision.current, checkpoint,
    });
    if (result.kind === "committed") {
      revision.current = result.result.revision;
      saved.current = signature;
      publishPlayers(players);
      if (published.current !== next.chronicle) {
        published.current = next.chronicle;
        onChronicleSaved?.(revision.current);
      }
      return result.result;
    }
    if (result.kind === "stale" || result.kind === "uncertain" || ordinary) {
      blocked.current = true;
      setProblem(result.kind === "stale" ? "stale" : "connection");
    }
    return null;
  }, [roomId, projectPlayers, publishPlayers, onChronicleSaved]);

  const execute = useCallback(async (plan: () => Transaction, changes: CommandChanges = {}, intentId?: string) => {
    if (!loaded || blocked.current || executing.current) return null;
    // A confirmed failed write retains its resolved randomness and command identity.
    // Other intents must wait so they cannot overtake that staged operation.
    if (pending.current && pending.current.intentId !== intentId) return null;
    executing.current = true;
    setBusy(true);
    try {
      if (saving.current) await saving.current;
      if (blocked.current) return null;
      if (pending.current && pending.current.base !== getState()) {
        // Do not overwrite an intervening local edit with a retained draft.
        blocked.current = true;
        setProblem("stale");
        return null;
      }
      const base = getState();
      const transaction = pending.current?.transaction ?? plan();
      if (intentId && !pending.current) {
        const commandChanges = { ...changes, players: transaction.players };
        pending.current = { intentId, base, transaction, command: {
          ...commandChanges, id: createRandomId(), expectedRevision: revision.current,
          checkpoint: encodeGMCheckpoint(transaction.state), players: projectPlayers(transaction.state, commandChanges),
        } };
      }
      const result = await persist(transaction.state, { ...changes, players: transaction.players }, false, pending.current?.command);
      if (!result) return null;
      pending.current = null;
      replaceState(transaction.state);
      for (const effect of transaction.effects) effect();
      return result;
    } finally {
      executing.current = false;
      setBusy(false);
    }
  }, [loaded, persist, replaceState, projectPlayers, getState]);

  useEffect(() => {
    if (!loaded || (roomStatus !== "playing" && roomStatus !== "lobby") || blocked.current || busy) return;
    let active = true;
    const flush = () => {
      if (!active || executing.current || blocked.current || pending.current) return;
      if (saving.current) {
        void saving.current.then(flush);
        return;
      }
      const save = persist(getState(), {}, true).catch(() => {
        blocked.current = true;
        setProblem("connection");
        return null;
      });
      saving.current = save;
      void save.finally(() => { if (saving.current === save) saving.current = null; });
    };
    const timer = window.setTimeout(flush, 240);
    return () => { active = false; window.clearTimeout(timer); };
  }, [loaded, roomStatus, state, busy, getState, persist]);

  return { loaded, problem, execute, busy, executing };
}
