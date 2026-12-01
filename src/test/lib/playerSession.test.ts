import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getPlayerSession,
  savePlayerSession,
  touchPlayerSession,
} from "@/lib/playerSession";

const SESSION_KEY = "wotct_current_player_session";

describe("playerSession", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("stores the current session while leaving unrelated keys alone", () => {
    window.localStorage.setItem("player_id_OLDROOM", "old-player");
    window.localStorage.setItem("player_token_old-player", "old-token");

    savePlayerSession({
      playerId: "player-1",
      playerToken: "token-1",
      roomId: "room-1",
      roomCode: "abcd",
    });

    expect(getPlayerSession()).toMatchObject({
      playerId: "player-1",
      playerToken: "token-1",
      roomId: "room-1",
      roomCode: "ABCD",
    });
    expect(window.localStorage.getItem("player_id_OLDROOM")).toBe("old-player");
    expect(window.localStorage.getItem("player_token_old-player")).toBe("old-token");
  });

  it("expires a session after 24 hours", () => {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify({
      playerId: "player-1",
      playerToken: "token-1",
      roomId: "room-1",
      roomCode: "ABCD",
      version: 2,
      touchedAt: Date.now() - (24 * 60 * 60 * 1000) - 1,
    }));

    expect(getPlayerSession()).toBeNull();
    expect(window.localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it("rejects an obsolete session without a room code", () => {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify({
      playerId: "player-1", playerToken: "token-1", roomId: "room-1", touchedAt: Date.now(),
    }));

    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(getPlayerSession({ roomId: "room-1", roomCode: "abcd" })).toBeNull();
    expect(getPlayerSession({ roomId: "room-2" })).toBeNull();
  });

  it("rejects a malformed saved token without printing the stored session", () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    window.localStorage.setItem(SESSION_KEY, JSON.stringify({
      version: 2, roomCode: "ABCD", playerId: "player-1", playerToken: ["private"], roomId: "room-1", touchedAt: Date.now(),
    }));

    expect(getPlayerSession()).toBeNull();
    expect(window.localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(warning).toHaveBeenCalledOnce();
    expect(JSON.stringify(warning.mock.calls)).not.toContain("private");
  });

  it("refreshes the active session timestamp", () => {
    vi.spyOn(Date, "now").mockReturnValueOnce(100).mockReturnValue(200);
    savePlayerSession({
      playerId: "player-1",
      playerToken: "token-1",
      roomId: "room-1",
      roomCode: "ABCD",
    });
    touchPlayerSession("player-1");

    expect(JSON.parse(window.localStorage.getItem(SESSION_KEY) || "{}").touchedAt).toBe(200);
  });

  it("does not reuse a current identity in another room", () => {
    savePlayerSession({ playerId: "player-1", playerToken: "token-1", roomId: "room-1", roomCode: "ABCD" });
    window.localStorage.setItem("preferred_language", "fr");
    expect(getPlayerSession({ roomId: "room-2" })).toBeNull();
    expect(getPlayerSession({ roomCode: "ZXCV" })).toBeNull();
    expect(window.localStorage.getItem("preferred_language")).toBe("fr");
  });
});
