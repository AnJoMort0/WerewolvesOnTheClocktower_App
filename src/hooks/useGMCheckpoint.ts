import { useCallback, useEffect, useRef, useState } from "react";
import { createRandomId } from "@/lib/randomId";
import { commitGMCheckpoint, readGMCheckpoint, readGMAuthority, type CheckpointCommand } from "@/lib/gmCheckpointClient";
import { decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";

type CheckpointProblem = "connection" | "incompatible" | "stale";
type Projections = Awaited<ReturnType<typeof readGMCheckpoint>>;
type CommandChanges = Omit<CheckpointCommand, "id" | "expectedRevision" | "checkpoint">;
type Transaction = { state: GMGameState; players: NonNullable<CheckpointCommand["players"]>; effects: Array<() => void> };

/** JSONB recovery may reorder object properties without changing game state.
 * Compare content for autosave/conflict detection; retain array/event order. */
function checkpointSignature(state: GMGameState) {
  return JSON.stringify(encodeGMCheckpoint(state), (_key, value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b))) : value);
}

export function useGMCheckpoint(
  roomId: string | undefined,
  roomStatus: string | undefined,
  state: GMGameState,
  getState: () => GMGameState,
  replaceState: (state: GMGameState) => void,
  projectPlayers: (state: GMGameState, changes: CommandChanges) => NonNullable<CheckpointCommand["players"]>,
  publishPlayers: (patches: NonNullable<CheckpointCommand["players"]>) => void,
  onChronicleSaved?: (revision: number) => void,
  onRecovered?: (result: Awaited<ReturnType<typeof readGMAuthority>>) => void,
  onConflict?: () => void,
) {
  const [loaded, setLoaded] = useState(false);
  const [problem, setProblem] = useState<CheckpointProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const saved = useRef("");
  const published = useRef(state.chronicle);
  const loading = useRef(false);
  const initialized = useRef(false);
  const blocked = useRef(false);
  const executing = useRef(false);
  const saving = useRef<Promise<Projections | null> | null>(null);
  const pending = useRef<{ intentId: string; base: GMGameState; transaction: Transaction; command: CheckpointCommand } | null>(null);
  const ready = useRef(false);
  const requestedRevision = useRef(0);
  const recovering = useRef<Promise<boolean> | null>(null);
  const recoveryAgain = useRef(false);
  const unresolved = useRef<CheckpointCommand | null>(null);
  const stale = useRef(false);
  const rejected = useRef(false);
  const current = useRef({ onRecovered, onConflict });
  current.current = { onRecovered, onConflict };
  const [currentRevision, setCurrentRevision] = useState(0);
  const [authorityVersion, setAuthorityVersion] = useState(0);
  const getRevision = useCallback(() => revision.current, []);

  const recover = useCallback((): Promise<boolean> => {
    ready.current = false;
    if (recovering.current) { recoveryAgain.current = true; return recovering.current; }
    if (!roomId || !initialized.current) return Promise.resolve(false);
    setBusy(true);
    if (executing.current || saving.current) { recoveryAgain.current = true; return Promise.resolve(false); }
    recoveryAgain.current = false;
    const recovery = (async () => {
      try {
        let result = await readGMAuthority(roomId);
        // Reconcile an uncertain write before allowing a different command.
        if (unresolved.current && result.revision === unresolved.current.expectedRevision) {
          const retried = await commitGMCheckpoint(roomId, unresolved.current);
          if (retried.kind === "uncertain") throw new Error("Recovery incomplete");
          result = await readGMAuthority(roomId);
        }
        const restored = decodeGMCheckpoint(result.checkpoint);
        if (!restored && result.revision !== 0) {
          blocked.current = true; setProblem("incompatible"); return false;
        }
        if (result.revision < Math.max(revision.current, requestedRevision.current)) throw new Error("Recovery incomplete");
        if (result.revision > revision.current) {
          const accepted = pending.current && result.commandId === pending.current.command.id ? pending.current.transaction.effects : [];
          const conflict = result.commandId !== unresolved.current?.id
            && (pending.current !== null || checkpointSignature(getState()) !== saved.current);
          pending.current = null;
          if (restored) { replaceState(restored); published.current = restored.chronicle; }
          revision.current = result.revision;
          setCurrentRevision(result.revision);
          saved.current = checkpointSignature(restored ?? getState());
          for (const effect of accepted) effect();
          if (conflict) current.current.onConflict?.();
        }
        if (stale.current || rejected.current) {
          pending.current = null;
          if (restored && result.revision === revision.current) {
            replaceState(restored);
            published.current = restored.chronicle;
            saved.current = checkpointSignature(restored);
          }
          if (stale.current) current.current.onConflict?.();
          stale.current = false;
          rejected.current = false;
        }
        unresolved.current = null;
        current.current.onRecovered?.(result);
        // A rejected authorization may recover the same durable revision. Its
        // phone draft must still be released; transient/uncertain intents stay.
        if (!pending.current) setAuthorityVersion(value => value + 1);
        blocked.current = false; setProblem(null);
        ready.current = requestedRevision.current <= revision.current;
        return ready.current;
      } catch {
        blocked.current = true; setProblem(previous => previous === "stale" ? "stale" : "connection"); return false;
      } finally { setBusy(false); }
    })();
    recovering.current = recovery;
    void recovery.finally(() => {
      if (recovering.current === recovery) recovering.current = null;
      if (recoveryAgain.current || (!blocked.current && requestedRevision.current > revision.current)) {
        recoveryAgain.current = false;
        void recover();
      }
    });
    return recovery;
  }, [roomId, getState, replaceState]);

  const observeRevision = useCallback((value: number) => {
    if (!Number.isSafeInteger(value) || value <= revision.current) return;
    requestedRevision.current = Math.max(requestedRevision.current, value);
    ready.current = false;
    void recover();
  }, [recover]);

  useEffect(() => {
    if (!loaded) return;
    const wake = () => { if (!document.hidden) void recover(); };
    const offline = () => { ready.current = false; };
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [loaded, recover]);

  useEffect(() => {
    if (!roomId || !roomStatus || loaded || loading.current || blocked.current) return;
    let active = true;
    loading.current = true;
    void readGMCheckpoint(roomId).then(result => {
      if (!active) return;
      if (result.revision < revision.current) { setLoaded(true); return; }
      const restored = decodeGMCheckpoint(result.checkpoint);
      if (!restored && (result.revision !== 0 || roomStatus === "playing")) {
        blocked.current = true;
        setProblem("incompatible");
        return;
      }
      if (restored) { replaceState(restored); published.current = restored.chronicle; }
      revision.current = result.revision;
      setCurrentRevision(result.revision);
      setAuthorityVersion(value => value + 1);
      initialized.current = true;
      ready.current = requestedRevision.current <= revision.current;
      saved.current = checkpointSignature(restored ?? getState());
      if (!ready.current) void recover();
      setLoaded(true);
    }).catch(() => {
      if (!active) return;
      blocked.current = true;
      setProblem("connection");
    }).finally(() => { if (active) loading.current = false; });
    return () => { active = false; loading.current = false; };
  }, [roomId, roomStatus, loaded, getState, replaceState, recover]);

  const persist = useCallback(async (next: GMGameState, changes: CommandChanges, ordinary: boolean, resolvedCommand?: CheckpointCommand) => {
    // Wake/rejoin recovery can invalidate readiness while an acquired command
    // awaits preflight (notably after native confirm closes). Let that command
    // reach the atomic revision check, then run the queued recovery. Rejecting
    // it here would strand a retained intent that was never sent to storage.
    if (!roomId || blocked.current || (!ready.current && !executing.current)) return null;
    const checkpoint = encodeGMCheckpoint(next);
    const signature = checkpointSignature(next);
    if (ordinary && signature === saved.current) return null;
    const players = resolvedCommand?.players ?? projectPlayers(next, changes);
    const command = resolvedCommand ?? {
      ...changes, players, id: createRandomId(), expectedRevision: revision.current, checkpoint,
    };
    unresolved.current = command;
    const result = await commitGMCheckpoint(roomId, command);
    if (result.kind === "committed") {
      revision.current = result.result.revision;
      ready.current = requestedRevision.current <= revision.current;
      setCurrentRevision(revision.current);
      setAuthorityVersion(value => value + 1);
      unresolved.current = null;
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
    if (result.kind !== "uncertain") unresolved.current = null;
    if (result.kind === "stale") stale.current = true;
    if (result.kind === "rejected") {
      pending.current = null;
      blocked.current = true;
      rejected.current = true;
    }
    return null;
  }, [roomId, projectPlayers, publishPlayers, onChronicleSaved]);

  const execute = useCallback(async (plan: () => Transaction, changes: CommandChanges = {}, intentId?: string) => {
    if (!loaded || blocked.current || !ready.current || executing.current) {
      console.warn("GM command could not start.", { reason: !loaded ? "not-loaded"
        : blocked.current ? "recovery-required" : executing.current ? "command-in-flight" : "not-ready" });
      return null;
    }
    // A confirmed failed write retains its resolved randomness and command identity.
    // Other intents must wait so they cannot overtake that staged operation.
    if (pending.current && pending.current.intentId !== intentId) {
      console.warn("GM command could not start.", { reason: "pending-command" });
      return null;
    }
    executing.current = true;
    setBusy(true);
    try {
      if (saving.current) await saving.current;
      if (blocked.current) return null;
      const latest = await readGMCheckpoint(roomId!);
      if (latest.revision !== revision.current) {
        requestedRevision.current = Math.max(requestedRevision.current, latest.revision);
        ready.current = false;
        return null;
      }
      if (pending.current && pending.current.base !== getState()) {
        // Do not overwrite an intervening local edit with a retained draft.
        blocked.current = true;
        stale.current = true;
        setProblem("stale");
        return null;
      }
      const base = getState();
      let transaction: Transaction;
      try { transaction = pending.current?.transaction ?? plan(); }
      catch {
        console.warn("GM command rejected.", { reason: "plan-validation" });
        throw new Error("Invalid GM command plan.");
      }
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
    } catch {
      ready.current = false;
      blocked.current = true;
      setProblem("connection");
      return null;
    } finally {
      executing.current = false;
      setBusy(false);
      if (recoveryAgain.current || blocked.current || requestedRevision.current > revision.current || !ready.current) void recover();
      else ready.current = true;
    }
  }, [loaded, persist, replaceState, projectPlayers, getState, roomId, recover]);

  useEffect(() => {
    if (!loaded || (roomStatus !== "playing" && roomStatus !== "lobby") || blocked.current || busy) return;
    let active = true;
    const flush = () => {
      if (!active || executing.current || blocked.current || !ready.current || pending.current) return;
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
      void save.finally(() => {
        if (saving.current === save) saving.current = null;
        if (recoveryAgain.current || blocked.current || requestedRevision.current > revision.current || !ready.current) void recover();
      });
    };
    const timer = window.setTimeout(flush, 240);
    return () => { active = false; window.clearTimeout(timer); };
  }, [loaded, roomStatus, state, busy, getState, persist, recover]);

  return { loaded, problem, execute, busy, executing, ready, recover, observeRevision, currentRevision, authorityVersion, getRevision };
}
