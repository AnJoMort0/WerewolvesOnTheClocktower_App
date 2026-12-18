import { isChronicle, type Notice } from "./chronicle";
import { normalizeGameLogSnapshot, type GameLogSnapshot } from "@/lib/gameLog";
import { conclusion, type Conclusion } from "@/lib/conclusion";
import type { Language } from "@/lib/i18n";
import type { RoleId } from "@/lib/roles";
import type { TimerState } from "@/lib/timerState";

const ROOM_DISPLAY_STORAGE_PREFIX = "wotct_room_display_";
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
  liveLog: GameLogSnapshot | null;
  gameOver: ({ id: string } & Omit<Conclusion, "outcome">) | null;
};

export function getRoomDisplayStorageKey(roomId: string) {
  return `${ROOM_DISPLAY_STORAGE_PREFIX}${roomId}`;
}

export function readRoomDisplaySnapshot(roomId: string): RoomDisplaySnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getRoomDisplayStorageKey(roomId));
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<RoomDisplaySnapshot>;
    if (value.version !== ROOM_DISPLAY_SNAPSHOT_VERSION || value.roomId !== roomId
      || !Array.isArray(value.players) || !Array.isArray(value.permanentlyDead)) return null;
    const result = conclusion(value.gameOver?.kind, value.gameOver?.tieWinnerGroups);
    return {
      ...value,
      gameOver: result && typeof value.gameOver?.id === "string" ? { id: value.gameOver.id, ...result } : null,
      chronicle: isChronicle(value.chronicle) ? value.chronicle : [],
      liveLog: normalizeGameLogSnapshot(value.liveLog),
    } as RoomDisplaySnapshot;
  } catch {
    return null;
  }
}
