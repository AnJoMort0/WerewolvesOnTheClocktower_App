import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { decodeGMCheckpoint } from "@/lib/gmGameState";

export type CheckpointPlayerPatch = {
  id: string;
  is_alive?: boolean;
  character?: string | null;
  traveller_state?: "placed" | "exiled";
};

export type CheckpointCommand = {
  id: string;
  expectedRevision: number;
  checkpoint: Json;
  players?: CheckpointPlayerPatch[];
  phase?: { phase: "night" | "day" | "tribunal"; number: number; beginnerMode: boolean; expectedTimerRevision: number };
  decision?: { requestId: string; accepted: boolean; uses?: number };
  actionSync?: { removeRequestIds: string[]; powerUses: Record<string, Record<string, number>> };
  roomStatus?: "lobby" | "playing" | "finished";
  gameOver?: Json;
  resetCode?: string;
  removeTestPlayerId?: string;
};

function envelope(data: Json) {
  if (!data || typeof data !== "object" || Array.isArray(data)
    || typeof data.revision !== "number" || !Number.isSafeInteger(data.revision) || data.revision < 0) return null;
  return {
    revision: data.revision,
    commandId: typeof data.commandId === "string" ? data.commandId : null,
    phaseState: data.phaseState,
    timerState: data.timerState,
    timerDefaults: data.timerDefaults,
    playerActionState: data.playerActionState,
    checkpoint: data.checkpoint,
    status: data.status,
  };
}

export async function readGMCheckpoint(roomId: string) {
  const { data, error } = await supabase.rpc("read_gm_checkpoint", { p_room_id: roomId });
  const response = error ? null : envelope(data);
  if (!response || response.checkpoint === undefined) throw new Error("Could not read the GM checkpoint.");
  return response;
}

/** Recover checkpoint and projections together, retrying a concurrent commit. */
export async function readGMAuthority(roomId: string) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const [checkpoint, room, players] = await Promise.all([
      readGMCheckpoint(roomId),
      supabase.from("rooms").select().eq("id", roomId).single(),
      supabase.from("players").select().eq("room_id", roomId).order("created_at"),
    ]);
    if (room.error || players.error || !room.data || !players.data) throw new Error("Could not recover the room.");
    if (room.data.checkpoint_revision !== checkpoint.revision) continue;
    // A roster request can finish after both earlier reads. Fence the snapshot
    // so rows from a concurrent gameplay commit cannot accompany an older save.
    const confirmed = await readGMCheckpoint(roomId);
    if (confirmed.revision === checkpoint.revision) return { ...checkpoint, room: room.data, players: players.data };
  }
  throw new Error("The room changed during recovery.");
}

export async function commitGMCheckpoint(roomId: string, command: CheckpointCommand) {
  // Storage is deliberately opaque. Validate our resolved gameplay payload here
  // so a malformed local plan cannot overwrite the last usable checkpoint.
  if (!decodeGMCheckpoint(command.checkpoint)) return { kind: "failed" } as const;
  // Retry the identical resolved plan once. Only compute a new plan after recovering the room.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await Promise.resolve(supabase.rpc(command.resetCode ? "reset_game_room" : command.removeTestPlayerId ? "remove_test_player" : "commit_gm_checkpoint", {
      p_room_id: roomId, p_command: command,
    })).catch(() => null);
    const result = response && !response.error ? envelope(response.data) : null;
    if (result?.status === "stale") return { kind: "stale" } as const;
    if (result && (result.status === "saved" || result.status === "duplicate") && result.commandId === command.id) {
      return { kind: "committed", result } as const;
    }
  }
  // A successful response may have been lost. Compare the durable identity.
  const recovered = await readGMCheckpoint(roomId).catch(() => null);
  if (!recovered) return { kind: "uncertain" } as const;
  if (recovered.commandId === command.id) return { kind: "committed", result: recovered } as const;
  return { kind: recovered.revision === command.expectedRevision ? "failed" : "stale" } as const;
}
