import { useCallback, useEffect, useRef, useState } from "react";
import { createRandomId } from "@/lib/randomId";
import { commitGMCheckpoint, readGMCheckpoint, type CheckpointCommand } from "@/lib/gmCheckpointClient";
import { decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";

type CheckpointProblem = "connection" | "incompatible" | "stale";
type Projections = Awaited<ReturnType<typeof readGMCheckpoint>>;
type CommandChanges = Omit<CheckpointCommand, "id" | "expectedRevision" | "checkpoint">;

export function useGMCheckpoint(
  roomId: string | undefined,
  roomStatus: string | undefined,
  state: GMGameState,
  getState: () => GMGameState,
  replaceState: (state: GMGameState) => void,
  projectPlayers: (state: GMGameState, changes: CommandChanges) => NonNullable<CheckpointCommand["players"]>,
  publishPlayers: (patches: NonNullable<CheckpointCommand["players"]>) => void,
) {
  const [loaded, setLoaded] = useState(false);
  const [problem, setProblem] = useState<CheckpointProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const saved = useRef("");
  const loading = useRef(false);
  const blocked = useRef(false);
  const executing = useRef(false);
  const saving = useRef<Promise<Projections | null> | null>(null);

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
      if (restored) replaceState(restored);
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

  const persist = useCallback(async (next: GMGameState, changes: CommandChanges, ordinary: boolean) => {
    if (!roomId || blocked.current) return null;
    const checkpoint = encodeGMCheckpoint(next);
    const signature = JSON.stringify(checkpoint);
    if (ordinary && signature === saved.current) return null;
    const players = projectPlayers(next, changes);
    const result = await commitGMCheckpoint(roomId, {
      ...changes, players, id: createRandomId(), expectedRevision: revision.current, checkpoint,
    });
    if (result.kind === "committed") {
      revision.current = result.result.revision;
      saved.current = signature;
      publishPlayers(players);
      return result.result;
    }
    if (result.kind === "stale" || result.kind === "uncertain" || ordinary) {
      blocked.current = true;
      setProblem(result.kind === "stale" ? "stale" : "connection");
    }
    return null;
  }, [roomId, projectPlayers, publishPlayers]);

  const execute = useCallback(async (plan: () => {
    state: GMGameState;
    players: NonNullable<CheckpointCommand["players"]>;
    effects: Array<() => void>;
  }, changes: CommandChanges = {}) => {
    if (!loaded || blocked.current || executing.current) return null;
    executing.current = true;
    setBusy(true);
    try {
      if (saving.current) await saving.current;
      if (blocked.current) return null;
      const transaction = plan();
      const result = await persist(transaction.state, { ...changes, players: transaction.players }, false);
      if (!result) return null;
      replaceState(transaction.state);
      for (const effect of transaction.effects) effect();
      return result;
    } finally {
      executing.current = false;
      setBusy(false);
    }
  }, [loaded, persist, replaceState]);

  useEffect(() => {
    if (!loaded || (roomStatus !== "playing" && roomStatus !== "lobby") || blocked.current || busy) return;
    let active = true;
    const flush = () => {
      if (!active || executing.current || blocked.current) return;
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
