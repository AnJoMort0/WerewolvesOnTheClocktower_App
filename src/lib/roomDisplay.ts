import type { Notice } from "./chronicle";
import { normalizeGameLogSnapshot, type GameLogSnapshot } from "./gameLog";
import type { Conclusion } from "./conclusion";
import type { Language } from "@/lib/i18n";
import type { RoleId } from "@/lib/roles";
import type { TimerState } from "@/lib/timerState";

export const ROOM_DISPLAY_SNAPSHOT_VERSION = 2;
export const roomDisplayLogKey = (roomId: string) => `wotct_shared_display_log_${roomId}`;
export function readRoomDisplayLog(roomId: string) {
  try { return normalizeGameLogSnapshot(JSON.parse(localStorage.getItem(roomDisplayLogKey(roomId)) ?? "null")); }
  catch { return null; }
}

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
