const PLAYER_SESSION_KEY = "wotct_current_player_session";
const PLAYER_SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export type PlayerSession = {
  playerId: string;
  playerToken: string;
  roomId: string;
  roomCode: string;
  touchedAt: number;
};

function removeLegacyPlayerKeys(storage: Storage) {
  for (let index = storage.length - 1; index >= 0; index -= 1) {
    const key = storage.key(index);
    if (!key) continue;
    if (
      key === "player_id"
      || key === "player_token"
      || key === "player_room"
      || key.startsWith("player_id_")
      || key.startsWith("player_token_")
      || key.startsWith("wotct_hidden_")
    ) {
      storage.removeItem(key);
    }
  }
}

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
  if (!value || typeof value !== "object") return null;
  if (!("playerId" in value) || typeof value.playerId !== "string" || !value.playerId) return null;
  if (!("roomId" in value) || typeof value.roomId !== "string" || !value.roomId) return null;
  if (!("touchedAt" in value) || typeof value.touchedAt !== "number" || !Number.isFinite(value.touchedAt)) return null;
  const roomCode = "roomCode" in value ? value.roomCode : "";
  const playerToken = "playerToken" in value ? value.playerToken : "";
  if (typeof roomCode !== "string" || typeof playerToken !== "string") return null;
  return { playerId: value.playerId, roomId: value.roomId, touchedAt: value.touchedAt, roomCode, playerToken };
}

export function getPlayerSession(expected?: { roomId?: string; roomCode?: string }): PlayerSession | null {
  if (typeof window === "undefined") return null;
  try {
    const storage = window.localStorage;
    const raw = storage.getItem(PLAYER_SESSION_KEY);
    if (raw !== null) {
      const session = decodePlayerSession(raw);
      if (!session) {
        console.warn("Invalid saved player session. Rejoin with the same room code and player name.");
        storage.removeItem(PLAYER_SESSION_KEY);
        return null;
      }
      if (Date.now() - session.touchedAt > PLAYER_SESSION_TTL_MS) {
        storage.removeItem(PLAYER_SESSION_KEY);
        return null;
      }
      if (expected?.roomId && session.roomId !== expected.roomId) return null;
      if (expected?.roomCode && session.roomCode && session.roomCode !== expected.roomCode.toUpperCase()) return null;
      if (expected?.roomCode && !session.roomCode) {
        const upgraded = { ...session, roomCode: expected.roomCode.toUpperCase() };
        savePlayerSession(upgraded);
        return upgraded;
      }
      return session;
    }

    // One-time migration from the previous accumulating key layout.
    const roomCode = expected?.roomCode?.toUpperCase() ?? "";
    const roomId = expected?.roomId ?? storage.getItem("player_room") ?? "";
    const playerId = (roomCode ? storage.getItem(`player_id_${roomCode}`) : null)
      ?? storage.getItem("player_id")
      ?? "";
    if (!playerId || !roomId) return null;
    const migrated: PlayerSession = {
      playerId,
      playerToken: storage.getItem(`player_token_${playerId}`) ?? "",
      roomId,
      roomCode,
      touchedAt: Date.now(),
    };
    savePlayerSession(migrated);
    return migrated;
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
    roomCode: session.roomCode.toUpperCase(),
    touchedAt: Date.now(),
  }));
  removeLegacyPlayerKeys(storage);
}

export function touchPlayerSession(playerId: string) {
  const session = getPlayerSession();
  if (!session || session.playerId !== playerId) return;
  try { window.localStorage.setItem(PLAYER_SESSION_KEY, JSON.stringify({ ...session, touchedAt: Date.now() })); }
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
    removeLegacyPlayerKeys(storage);
  } catch (error) {
    if (!unavailableStorage(error)) throw error;
  }
}

export function cleanupObsoleteGameStorage() {
  if (typeof window === "undefined") return;
  getPlayerSession();
  try {
    const storage = window.localStorage;
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index);
      if (key?.startsWith("gm_token_")) storage.removeItem(key);
    }
    removeLegacyPlayerKeys(storage);
  } catch (error) {
    if (!unavailableStorage(error)) throw error;
  }
}
