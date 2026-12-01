const PLAYER_SESSION_KEY = "wotct_current_player_session";
const PLAYER_SESSION_VERSION = 2;
const PLAYER_SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export type PlayerSession = {
  playerId: string;
  playerToken: string;
  roomId: string;
  roomCode: string;
  touchedAt: number;
};

function unavailableStorage(error: unknown): boolean {
  return error instanceof DOMException && (error.name === "SecurityError" || error.name === "QuotaExceededError");
}

function decodePlayerSession(raw: string): PlayerSession | null {
  let value: unknown;
  try { value = JSON.parse(raw); }
  catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  if (!value || typeof value !== "object" || !("version" in value) || value.version !== PLAYER_SESSION_VERSION) return null;
  if (!("playerId" in value) || typeof value.playerId !== "string" || !value.playerId) return null;
  if (!("roomId" in value) || typeof value.roomId !== "string" || !value.roomId) return null;
  if (!("touchedAt" in value) || typeof value.touchedAt !== "number" || !Number.isFinite(value.touchedAt)) return null;
  if (!("roomCode" in value) || typeof value.roomCode !== "string" || !value.roomCode
    || !("playerToken" in value) || typeof value.playerToken !== "string" || !value.playerToken) return null;
  return { playerId: value.playerId, roomId: value.roomId, touchedAt: value.touchedAt,
    roomCode: value.roomCode, playerToken: value.playerToken };
}

export function getPlayerSession(expected?: { roomId?: string; roomCode?: string }): PlayerSession | null {
  if (typeof window === "undefined") return null;
  try {
    const storage = window.localStorage;
    const raw = storage.getItem(PLAYER_SESSION_KEY);
    if (raw === null) return null;
    const session = decodePlayerSession(raw);
    if (!session) {
      console.warn("Obsolete or invalid saved player session. Rejoin with the same room code and player name.");
      storage.removeItem(PLAYER_SESSION_KEY);
      return null;
    }
    if (Date.now() - session.touchedAt > PLAYER_SESSION_TTL_MS) {
      storage.removeItem(PLAYER_SESSION_KEY);
      return null;
    }
    if (expected?.roomId && session.roomId !== expected.roomId) return null;
    if (expected?.roomCode && session.roomCode !== expected.roomCode.toUpperCase()) return null;
    return session;
  } catch (error) {
    if (!unavailableStorage(error)) throw error;
    return null;
  }
}

export function savePlayerSession(session: Omit<PlayerSession, "touchedAt"> | PlayerSession) {
  if (typeof window === "undefined") return;
  const storage = window.localStorage;
  storage.setItem(PLAYER_SESSION_KEY, JSON.stringify({
    ...session,
    version: PLAYER_SESSION_VERSION,
    roomCode: session.roomCode.toUpperCase(),
    touchedAt: Date.now(),
  }));
}

export function touchPlayerSession(playerId: string) {
  const session = getPlayerSession();
  if (!session || session.playerId !== playerId) return;
  try { window.localStorage.setItem(PLAYER_SESSION_KEY, JSON.stringify({ ...session, version: PLAYER_SESSION_VERSION, touchedAt: Date.now() })); }
  catch (error) {
    if (!unavailableStorage(error)) throw error;
    // The active connection can continue when extending the saved session fails.
  }
}

export function clearPlayerSession() {
  if (typeof window === "undefined") return;
  try {
    const storage = window.localStorage;
    storage.removeItem(PLAYER_SESSION_KEY);
  } catch (error) {
    if (!unavailableStorage(error)) throw error;
  }
}
