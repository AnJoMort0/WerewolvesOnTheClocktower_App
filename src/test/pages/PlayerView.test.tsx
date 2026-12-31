import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PlayerView from "@/pages/PlayerView";
import { getRoleLabel, getTranslation, t } from "@/lib/i18n";
import { encodePlayerCharacterMetadata } from "@/lib/playerCharacter";

const backend = vi.hoisted(() => {
  type Result = { data: unknown; error: { message: string } | null };
  type Listener = { type: string; filter: { event: string }; handler: (payload: Record<string, unknown>) => void };
  type Channel = { topic: string; listeners: Listener[]; subscriber?: (status: string) => void };
  const channels = new Set<Channel>();
  const state = {
    failOwn: false, missing: false, ownReads: 0, phase: 1,
    phaseKind: "night" as "night" | "day" | "tribunal",
    phaseOverride: undefined as unknown,
    conclusion: null as unknown,
    timerOverride: undefined as unknown,
    character: "v01",
    alive: true,
    traveller: false,
    travellerState: null as string | null,
    travellerRole: null as string | null,
    travellerAlignment: null as string | null,
    pending: null as Promise<Result> | null,
  };
  return {
    state, channels,
    from: (table: string) => {
      let columns = "";
      const query = {
        select: (value: string) => { columns = value; return query; },
        eq: () => query,
        order: () => query,
        update: () => query,
        maybeSingle: () => query,
        single: () => query,
        then: (resolve: (result: Result) => unknown, reject?: (error: unknown) => unknown) => {
          if (table === "players" && columns.startsWith("name, character, is_alive, seat_position, room_id")) {
            state.ownReads++;
            const result = state.pending ?? Promise.resolve({
              data: state.failOwn || state.missing ? null : {
                name: "Human", character: state.character, is_alive: state.alive, seat_position: 0, room_id: "room",
                is_traveller: state.traveller, traveller_state: state.travellerState,
                traveller_role: state.travellerRole, traveller_alignment: state.travellerAlignment,
              },
              error: state.failOwn ? { message: "Temporary network failure" } : null,
            });
            return result.then(resolve, reject);
          }
          const data = table === "rooms"
            ? { status: "playing", language: "en", player_action_state: null,
              phase_state: state.phaseOverride === undefined ? { phase: state.phaseKind, number: state.phase } : state.phaseOverride,
              timer_state: state.timerOverride === undefined ? { version: 2, revision: state.phase, phase: state.phaseKind, phaseNumber: state.phase,
                status: state.phaseKind === "night" ? "inactive" : "paused",
                remainingMs: state.phaseKind === "night" ? 0 : 300000,
                deadlineAt: null, lastMutationId: "phase" } : state.timerOverride, game_over_state: state.conclusion }
            : [{ id: "player", name: "Human", seat_position: 0, is_alive: state.alive,
              is_traveller: state.traveller, traveller_state: state.travellerState, traveller_role: state.travellerRole }];
          return Promise.resolve({ data, error: null }).then(resolve, reject);
        },
      };
      return query;
    },
    channel: (topic: string) => {
      const channel = {
        topic, listeners: [] as Listener[], subscriber: undefined as ((status: string) => void) | undefined,
        on: (type: string, filter: { event: string }, handler: Listener["handler"]) => {
          channel.listeners.push({ type, filter, handler }); return channel;
        },
        subscribe: (subscriber?: (status: string) => void) => {
          channel.subscriber = subscriber; channels.add(channel); subscriber?.("SUBSCRIBED"); return channel;
        },
        send: () => Promise.resolve("ok"),
      };
      return channel;
    },
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: backend.from, channel: backend.channel,
  removeChannel: (channel: Parameters<typeof backend.channels.delete>[0]) => { backend.channels.delete(channel); return Promise.resolve("ok"); },
} }));

const showPlayer = () => render(<MemoryRouter initialEntries={["/play/player"]}>
  <Routes><Route path="/play/:playerId" element={<PlayerView />} /></Routes>
</MemoryRouter>);
const loaded = () => waitFor(() => expect(screen.getAllByText("Human").length).toBeGreaterThan(0));

beforeEach(() => {
  window.localStorage.clear();
  Object.assign(backend.state, {
    failOwn: false, missing: false, ownReads: 0, phase: 1, phaseKind: "night", character: "v01", alive: true,
    traveller: false, travellerState: null, travellerRole: null, travellerAlignment: null, pending: null,
    phaseOverride: undefined, timerOverride: undefined, conclusion: null,
  });
});
afterEach(() => { cleanup(); backend.channels.clear(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe("player recovery and room isolation", () => {
  it.each([false, true])("keeps the stopwatch absent after conclusion, including late timer events and recovery (hidden=%s)", async hidden => {
    localStorage.setItem("wotct_hidden_player", hidden ? "1" : "0");
    backend.state.phaseKind = "day";
    const view = showPlayer();
    await screen.findByText("05:00");
    const outcome = { kind: "village", perPlayer: { player: "victory" } };
    const channel = Array.from(backend.channels).find(c => c.topic === "game-over-room")!;
    act(() => channel.listeners.find(l => l.filter.event === "game-over")!.handler({ payload: outcome }));
    expect(screen.queryByText("05:00")).toBeNull();
    const room = Array.from(backend.channels).find(c => c.topic === "room-room-status")!;
    act(() => room.listeners.find(l => l.filter.event === "UPDATE")!.handler({ new: {
      status: "playing", game_over_state: null, phase_state: { phase: "day", number: 1 },
      timer_state: { version: 2, revision: 20, phase: "day", phaseNumber: 1,
        status: "paused", remainingMs: 300000, deadlineAt: null, lastMutationId: "late" },
    } }));
    expect(screen.queryByText("05:00")).toBeNull();
    backend.state.conclusion = outcome;
    view.unmount();
    showPlayer();
    await loaded();
    expect(screen.queryByText("05:00")).toBeNull();
    act(() => window.dispatchEvent(new Event("online")));
    await act(async () => {});
    expect(screen.queryByText("05:00")).toBeNull();
  });

  it.each([false, true])("keeps a stopped room closed on initial load, hidden=%s", async hidden => {
    if (hidden) localStorage.setItem("wotct_hidden_player", "1");
    backend.state.conclusion = { closed: true };
    showPlayer();
    await screen.findByText(t("roomClosed", "en"));
    expect(document.querySelector("[data-character-card],[data-phone-action],[data-conclusion]")).toBeNull();
  });

  it("immediately replaces a private screen when room closure arrives", async () => {
    showPlayer(); await loaded();
    const channel = [...backend.channels].find(c => c.topic === "room-room-status")!;
    const update = channel.listeners.find(l => l.filter.event === "UPDATE")!;
    act(() => update.handler({ new: { status: "finished", game_over_state: { closed: true } } }));
    expect(screen.getByText(t("roomClosed", "en"))).toBeVisible();
    expect(document.querySelector("[data-character-card]")).toBeNull();
  });

  it("opens only a pending night action over a restored hidden screen without revealing or acknowledging other information", async () => {
    window.localStorage.setItem("wotct_hidden_player", "1");
    backend.state.traveller = true;
    backend.state.travellerState = "revealing";
    backend.state.travellerRole = "t01";
    backend.state.travellerAlignment = "evil";
    showPlayer();
    await loaded();
    const channel = Array.from(backend.channels).find(c => c.topic === "phone-room-player")!;
    const receive = channel.listeners.find(l => l.filter.event === "state")!;
    const session = { id: "current", mode: "evil-witch-poison", participantIds: ["player"], votes: {}, players: [] };
    act(() => receive.handler({ payload: { revision: 1, session, information: [
      { id: "private", role: "v01", revision: 1, visible: true, cards: [{ roleId: "e01", name: "Private result" }] },
    ] } }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Poison");
    expect(document.querySelector('[data-character-card]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Private result")).not.toBeInTheDocument();
    expect(screen.queryByText("Evil Witch")).not.toBeInTheDocument();
    const outcome = Array.from(backend.channels).find(c => c.topic === "game-over-room")!
      .listeners.find(l => l.filter.event === "game-over")!;
    act(() => outcome.handler({ payload: { kind: "lovers", perPlayer: { player: "victory" } } }));
    expect(document.body.textContent).not.toContain("Lovers");
    expect(screen.getByRole("button", { name: t("holdToShowRole", "en") })).toBeInTheDocument();
    expect(document.querySelector(".phase-atmosphere")).toHaveAttribute("data-atmosphere", "public");
    expect(document.querySelector(".phase-atmosphere")).toHaveAttribute("data-phase", "night");
    // Closing/correcting a session while hidden does not change the public control.
    act(() => receive.handler({ payload: { revision: 2, session: null, information: [] } }));
    expect(screen.getByRole("button", { name: t("holdToShowRole", "en") })).toBeInTheDocument();
    expect(window.localStorage.getItem("wotct_hidden_player")).toBe("1");
  });

  it.each(["t10", "t01", "f01", "f02"] as const)("presents encoded %s without losing the assigned objective", async role => {
    backend.state.traveller = role.startsWith("t");
    backend.state.travellerState = backend.state.traveller ? "placed" : null;
    backend.state.travellerRole = backend.state.traveller ? role : null;
    backend.state.travellerAlignment = backend.state.traveller ? "evil" : null;
    backend.state.character = encodePlayerCharacterMetadata(role, { effectiveObjective: { ref: { kind: "lovers" }, supporter: false } });
    const assigned = backend.state.character;
    showPlayer();
    await loaded();
    const label = getRoleLabel(role, "en");
    expect(await screen.findByRole("heading", { name: label })).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: label }).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Current objective:.*Lovers/i })).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("|objective=");
    expect(backend.state.character).toBe(assigned);
  });

  it("uses the canonical Traveller role when its projected identity is unavailable, retaining private metadata", async () => {
    backend.state.traveller = true; backend.state.travellerState = "placed"; backend.state.travellerRole = "t10";
    backend.state.character = encodePlayerCharacterMetadata("unavailable", { effectiveObjective: { ref: { kind: "werewolves" }, supporter: false } });
    showPlayer(); await loaded();
    expect(await screen.findByRole("heading", { name: "Medium" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Current objective:.*Werewolves/i })).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("unavailable|");
  });
  it.each([
    ["null", null],
    ["invalid", { version: 2, revision: 4, phase: "day", phaseNumber: 1, status: "running", deadlineAt: null }],
    ["legacy", { phase: "day", timeLeft: 120, isRunning: true, timerDone: false }],
    ["mismatched", { version: 2, revision: 4, phase: "tribunal", phaseNumber: 1, status: "paused", remainingMs: 120000, deadlineAt: null, lastMutationId: "other" }],
  ])("shows the authoritative phase when timer data is %s", async (_case, timer) => {
    backend.state.phaseKind = "day";
    backend.state.timerOverride = timer;
    showPlayer();
    await waitFor(() => expect(screen.getByText("Day 1")).toBeInTheDocument());
    expect(screen.queryByText("02:00")).toBeNull();
  });

  it("shows a Realtime phase update when the timer field is missing", async () => {
    showPlayer();
    await loaded();
    const roomChannel = Array.from(backend.channels).find((channel) => channel.topic === "room-room-status")!;
    const updated = roomChannel.listeners.find((listener) => listener.filter.event === "UPDATE")!;
    act(() => updated.handler({ new: { status: "playing", phase_state: { phase: "day", number: 1 } } }));
    expect(screen.getByText("Day 1")).toBeInTheDocument();
    expect(screen.queryByText("05:00")).toBeNull();
  });

  it("does not invent a phase when the room has none, even with a valid timer", async () => {
    backend.state.phaseOverride = null;
    backend.state.timerOverride = { version: 2, revision: 4, phase: "day", phaseNumber: 1,
      status: "paused", remainingMs: 120000, deadlineAt: null, lastMutationId: "orphan" };
    showPlayer();
    await loaded();
    expect(screen.queryByText("Day 1")).toBeNull();
    expect(screen.queryByText("02:00")).toBeNull();
  });

  it("keeps a newer timer revision while rejecting a stale same-phase event", async () => {
    backend.state.phaseKind = "day";
    backend.state.timerOverride = { version: 2, revision: 5, phase: "day", phaseNumber: 1,
      status: "paused", remainingMs: 300000, deadlineAt: null, lastMutationId: "new" };
    showPlayer();
    await waitFor(() => expect(screen.getByText("05:00")).toBeInTheDocument());
    const roomChannel = Array.from(backend.channels).find((channel) => channel.topic === "room-room-status")!;
    const updated = roomChannel.listeners.find((listener) => listener.filter.event === "UPDATE")!;
    act(() => updated.handler({ new: { status: "playing", phase_state: { phase: "day", number: 1 },
      timer_state: { version: 2, revision: 4, phase: "day", phaseNumber: 1,
        status: "paused", remainingMs: 120000, deadlineAt: null, lastMutationId: "old" } } }));
    expect(screen.getByText("Day 1")).toBeInTheDocument();
    expect(screen.getByText("05:00")).toBeInTheDocument();
    expect(screen.queryByText("02:00")).toBeNull();
  });

  it("keeps a transient fetch failure recoverable and loads current state when the network returns", async () => {
    backend.state.failOwn = true;
    showPlayer();
    await waitFor(() => expect(backend.state.ownReads).toBe(1));
    expect(screen.queryByText(t("sessionEnded", "pt"))).toBeNull();
    backend.state.failOwn = false;
    act(() => window.dispatchEvent(new Event("online")));
    await loaded();
    expect(screen.queryByText(t("sessionEnded", "en"))).toBeNull();
  });

  it("coalesces recovery events, preserves the session on API errors, and cleans up listeners", async () => {
    const view = showPlayer();
    await loaded();
    await act(async () => {});
    let resolve!: (result: { data: null; error: { message: string } }) => void;
    backend.state.pending = new Promise((done) => { resolve = done; });
    const before = backend.state.ownReads;
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("online"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(backend.state.ownReads).toBe(before + 1);
    await act(async () => resolve({ data: null, error: { message: "Offline" } }));
    expect(screen.queryByText(t("sessionEnded", "en"))).toBeNull();
    backend.state.pending = null;
    view.unmount();
    act(() => window.dispatchEvent(new Event("focus")));
    expect(backend.state.ownReads).toBe(before + 1);
    expect(backend.channels.size).toBe(0);
  });

  it("fetches current room state after a socket rejoin", async () => {
    showPlayer();
    await loaded();
    backend.state.phase = 2;
    const ownChannel = Array.from(backend.channels).find((channel) => channel.topic === "player-player")!;
    act(() => ownChannel.subscriber?.("SUBSCRIBED"));
    await waitFor(() => expect(screen.getByText("Night 2")).toBeInTheDocument());
    expect(document.querySelector(".phase-atmosphere")).toHaveAttribute("data-phase", "night");
  });

  it("ignores an older room event so its phase cannot expose the previous timer", async () => {
    backend.state.phase = 2;
    showPlayer();
    await loaded();
    await waitFor(() => expect(screen.getByText("Night 2")).toBeInTheDocument());
    const roomChannel = Array.from(backend.channels).find((channel) => channel.topic === "room-room-status")!;
    const updated = roomChannel.listeners.find((listener) => listener.filter.event === "UPDATE")!;
    act(() => updated.handler({ new: {
      status: "playing", phase_state: { phase: "day", number: 1 },
      timer_state: { version: 2, revision: 1, phase: "day", phaseNumber: 1,
        status: "paused", remainingMs: 300000, deadlineAt: null, lastMutationId: "old" },
    } }));
    expect(screen.getByText("Night 2")).toBeInTheDocument();
    expect(document.querySelector(".phase-atmosphere")).toHaveAttribute("data-phase", "night");
    expect(screen.queryByText("05:00")).toBeNull();
  });

  it("ignores a stale phase event even when that event has no timer", async () => {
    backend.state.phase = 2;
    showPlayer();
    await waitFor(() => expect(screen.getByText("Night 2")).toBeInTheDocument());
    const roomChannel = Array.from(backend.channels).find((channel) => channel.topic === "room-room-status")!;
    const updated = roomChannel.listeners.find((listener) => listener.filter.event === "UPDATE")!;
    act(() => updated.handler({ new: { status: "playing", phase_state: { phase: "day", number: 1 }, timer_state: null } }));
    expect(screen.getByText("Night 2")).toBeInTheDocument();
    expect(screen.queryByText("Day 1")).toBeNull();
  });

  it("clears the previous phase and timer when the room returns to the lobby", async () => {
    backend.state.phaseKind = "day";
    showPlayer();
    await loaded();
    await waitFor(() => expect(screen.getByText("Day 1")).toBeInTheDocument());
    const roomChannel = Array.from(backend.channels).find((channel) => channel.topic === "room-room-status")!;
    const updated = roomChannel.listeners.find((listener) => listener.filter.event === "UPDATE")!;
    act(() => updated.handler({ new: { status: "lobby", phase_state: null, timer_state: null } }));
    expect(screen.queryByText("Day 1")).toBeNull();
    expect(screen.queryByText("05:00")).toBeNull();
    expect(document.querySelector(".phase-atmosphere")).not.toHaveAttribute("data-phase");
  });

  it("ignores another player's deletion but handles its own deletion", async () => {
    showPlayer();
    await loaded();
    const ownChannel = Array.from(backend.channels).find((channel) => channel.topic === "player-player")!;
    const deleted = ownChannel.listeners.find((listener) => listener.type === "postgres_changes" && listener.filter.event === "DELETE")!;
    act(() => deleted.handler({ old: { id: "other-game-player" } }));
    expect(screen.queryByText(t("sessionEnded", "en"))).toBeNull();
    act(() => deleted.handler({ old: { id: "player" } }));
    expect(screen.getByText(t("sessionEnded", "en"))).toBeInTheDocument();
  });

  it("handles a genuinely missing player row as removal", async () => {
    backend.state.missing = true;
    showPlayer();
    await waitFor(() => expect(screen.getByText(t("sessionEnded", "pt"))).toBeInTheDocument());
  });

  it("lets the Archangel choose a character instead of a player", async () => {
    backend.state.character = encodePlayerCharacterMetadata("t09", { advancedEnabled: false });
    backend.state.phaseKind = "day";
    showPlayer();
    await loaded();
    fireEvent.click(screen.getByRole("button", { name: t("resurrectPlayer", "en") }));
    expect(await screen.findByText("Choose a character.")).toBeInTheDocument();
    expect(screen.getByTestId("archangel-role-grid")).toBeInTheDocument();
    const confirm = screen.getByRole("button", { name: "Confirm" });
    expect(confirm).toBeDisabled();
    const search = screen.getByRole("searchbox", { name: getTranslation("en").ui.searchRoles });
    fireEvent.change(search, { target: { value: "v01" } });
    const targetRoleButton = screen.getByRole("button", { name: getRoleLabel("v01", "en") });
    fireEvent.click(targetRoleButton);
    expect(confirm).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Human" })).not.toBeInTheDocument();
  });

  it("lets a prophetic dead Angel select and resurrect themself on the following day", async () => {
    backend.state.character = encodePlayerCharacterMetadata("v18", { prophecyRetainedUntilNight: 2 });
    backend.state.alive = false;
    backend.state.phaseKind = "day";
    showPlayer();
    await loaded();

    const resurrect = screen.getByRole("button", { name: t("resurrectPlayer", "en") });
    expect(resurrect).toBeEnabled();
    fireEvent.click(resurrect);
    await screen.findByText(t("resurrectionMode", "en"));
    const selfTarget = screen.getByRole("button", { name: "Human" });
    expect(selfTarget).toBeEnabled();
  });

  it("reveals a late Traveller's secret alignment while keeping the Traveller role public", async () => {
    backend.state.traveller = true;
    backend.state.travellerState = "revealing";
    backend.state.travellerRole = "t01";
    backend.state.travellerAlignment = "evil";
    backend.state.character = encodePlayerCharacterMetadata("t01", {
      objectiveEffects: ["evil_being"],
      knownWerewolfPlayerIds: ["player"],
    });

    showPlayer();
    expect((await screen.findAllByText("You are an Evil Being")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Lawyer").length).toBeGreaterThan(0);
    expect(screen.getByText("The Werewolves are marked below.")).toBeInTheDocument();
  });

  it("uses the public Traveller card in place of the player's initial", async () => {
    backend.state.traveller = true;
    backend.state.travellerState = "placed";
    backend.state.travellerRole = "t03";
    backend.state.travellerAlignment = "villager";
    backend.state.character = encodePlayerCharacterMetadata("t03", {});

    showPlayer();
    await loaded();
    fireEvent.click(screen.getByRole("button", { name: "Hide Role" }));
    const publicCard = await screen.findByRole("button", { name: "Gunslinger" });
    expect(publicCard.querySelector("img")).toHaveAttribute("alt", "Gunslinger");
    expect(publicCard.textContent).toBe("");
  });

  it("updates the hidden player circle immediately when a Traveller's public role changes", async () => {
    backend.state.traveller = true;
    backend.state.travellerState = "placed";
    backend.state.travellerRole = "t01";
    backend.state.travellerAlignment = "villager";
    backend.state.character = encodePlayerCharacterMetadata("t01", {});

    showPlayer();
    await loaded();
    fireEvent.click(screen.getByRole("button", { name: "Hide Role" }));
    expect(await screen.findByRole("button", { name: getRoleLabel("t01", "en") })).toBeInTheDocument();

    backend.state.travellerRole = "t03";
    const allPlayersChannel = Array.from(backend.channels).find((c) => c.topic === "room-room-all-players")!;
    act(() => {
      allPlayersChannel.listeners.find((l) => l.filter.event === "*")!.handler({ new: { id: "player", traveller_role: "t03" } });
    });
    expect(await screen.findByRole("button", { name: getRoleLabel("t03", "en") })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: getRoleLabel("t01", "en") })).not.toBeInTheDocument();

    backend.state.travellerRole = null;
    act(() => {
      allPlayersChannel.listeners.find((l) => l.filter.event === "*")!.handler({ new: { id: "player", traveller_role: null } });
    });
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: getRoleLabel("t03", "en") })).not.toBeInTheDocument();
    });
  });
});
