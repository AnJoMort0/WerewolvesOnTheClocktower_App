import type { Notice } from "./chronicle";
import type { GameLogSnapshot } from "./gameLog";
import type { Conclusion } from "./conclusion";
import type { Language } from "@/lib/i18n";
import type { RoleId } from "@/lib/roles";
import type { TimerState } from "@/lib/timerState";
import { supabase } from "@/integrations/supabase/client";
import { createRandomId } from "./randomId";

/** Only this narrow operation is available to an independent display. */
export async function setRoomDisplayRoles(roomId: string, enabled: boolean, revision: number) {
  const args = { p_room_id: roomId, p_enabled: enabled, p_expected_revision: revision, p_command_id: createRandomId() };
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await Promise.resolve(supabase.rpc("set_room_display_roles", args)).catch(() => null);
    const data = response?.data;
    if (!response?.error && data && typeof data === "object" && !Array.isArray(data)) {
      if ((data.status === "saved" || data.status === "duplicate") && data.commandId === args.p_command_id) return true;
      if (data.status === "stale") return false;
    }
  }
  return false;
}

export const ROOM_DISPLAY_SNAPSHOT_VERSION = 2;
type RoomDisplayPlayer = {
  id: string;
  name: string;
  seat_position: number | null;
  character: null;
  is_alive: boolean;
  is_traveller?: boolean;
  traveller_role?: RoleId | null;
};

export type RoomDisplaySnapshot = {
  version: typeof ROOM_DISPLAY_SNAPSHOT_VERSION;
  updatedAt: number;
  checkpointRevision: number;
  roomId: string;
  roomCode: string;
  joinUrl?: string;
  language: Language;
  beginnerMode?: boolean;
  status: string;
  players: RoomDisplayPlayer[];
  phase: "night" | "day" | "tribunal";
  phaseNumber: number;
  timerState: TimerState | null;
  permanentlyDead: string[];
  chronicle?: Notice[];
  publicRoleAssignments?: Record<string, RoleId>;
  liveLog: GameLogSnapshot | null;
  gameOver: ({ id: string } & Omit<Conclusion, "outcome">) | null;
};

// The explicitly opened shared log, never the complete GM save.
export const DISPLAY_LOG_COLUMNS = "events:checkpoint->state->gameLogEvents,roles:checkpoint->state->roleAssignments,statuses:checkpoint->state->playerStatuses,dead:checkpoint->state->permanentlyDead,effects:checkpoint->state->playerEffects,poison:checkpoint->state->poisonTargetsBySource,illusion:checkpoint->state->illusionTargetsBySource";
