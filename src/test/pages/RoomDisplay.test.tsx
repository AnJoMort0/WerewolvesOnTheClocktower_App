import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RoomDisplay from "@/pages/RoomDisplay";
import { ROOM_DISPLAY_SNAPSHOT_VERSION, type RoomDisplaySnapshot } from "@/lib/roomDisplay";

const mockState = vi.hoisted(() => ({
  lifecycle: {
    status: "ready" as const,
    language: "en" as const,
    room: { checkpoint_revision: 3 },
    retry: vi.fn(),
    snapshot: null as RoomDisplaySnapshot | null,
  },
  setRoomDisplayRoles: vi.fn().mockResolvedValue(true),
  navigate: vi.fn(),
}));

vi.mock("react-router-dom", () => ({
  useParams: () => ({ roomId: "room-1" }),
  useNavigate: () => mockState.navigate,
}));

vi.mock("@/hooks/usePublicRoomDisplay", () => ({
  usePublicRoomDisplay: () => mockState.lifecycle,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: vi.fn() },
}));

vi.mock("@/lib/roomDisplay", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/roomDisplay")>();
  return { ...actual, setRoomDisplayRoles: mockState.setRoomDisplayRoles };
});

function makeSnapshot(overrides: Partial<RoomDisplaySnapshot> = {}): RoomDisplaySnapshot {
  return {
    version: ROOM_DISPLAY_SNAPSHOT_VERSION,
    updatedAt: 1,
    checkpointRevision: 3,
    roomId: "room-1",
    roomCode: "ABCDE",
    language: "en",
    status: "playing",
    players: [
      { id: "alice", name: "Alice", seat_position: 0, character: null, is_alive: true },
      { id: "bob", name: "Bob", seat_position: 1, character: null, is_alive: false },
    ],
    phase: "night",
    phaseNumber: 1,
    timerState: null,
    permanentlyDead: ["bob"],
    chronicle: [],
    publicRoleAssignments: {},
    liveLog: null,
    gameOver: null,
    ...overrides,
  };
}

describe("RoomDisplay", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.lifecycle.snapshot = makeSnapshot();
  });

  it("renders the phase indicator in the top-left header when no timer is active", () => {
    render(<RoomDisplay />);
    const indicators = document.querySelectorAll(".phase-indicator");
    expect(indicators).toHaveLength(1);
    const phase = document.querySelector("[data-display-phase]");
    expect(phase).toHaveTextContent("Night 1");
    expect(document.querySelector("[data-player-circle]")).toHaveTextContent("2/2");
  });

  it.each([
    { phase: "day" as const, phaseNumber: 2, label: "Day 2" },
    { phase: "tribunal" as const, phaseNumber: 2, label: "Tribunal 2" },
  ])("keeps $label in the top-left header and embeds the timer inside the player circle", ({ phase, phaseNumber, label }) => {
    mockState.lifecycle.snapshot = makeSnapshot({
      phase,
      phaseNumber,
      timerState: {
        version: 2,
        revision: 1,
        phase,
        phaseNumber,
        status: "paused",
        remainingMs: 120_000,
        deadlineAt: null,
        lastMutationId: null,
      },
    });
    render(<RoomDisplay />);
    const timer = screen.getByRole("timer");
    expect(timer).toBeVisible();
    const circle = document.querySelector("[data-player-circle]")!;
    expect(circle).toContainElement(timer);
    expect(circle).not.toHaveTextContent("2/2");
    const indicators = document.querySelectorAll(".phase-indicator");
    expect(indicators).toHaveLength(1);
    expect(document.querySelector("[data-display-phase]")).toHaveTextContent(label);
  });

  it("renders the Show log button and opens the shared Game Log modal", () => {
    mockState.lifecycle.snapshot = makeSnapshot({
      liveLog: {
        runtimeMs: 1000,
        events: [{
          id: "log-1",
          createdAt: 1000,
          phase: "day",
          phaseNumber: 2,
          action: "phase",
        }],
        players: [{ id: "alice", name: "Alice", seat_position: 0, character: null, is_alive: true }],
        roleAssignments: { alice: "v01" },
        playerStatuses: { alice: "alive" },
        permanentlyDead: [],
        playerEffects: {},
        poisonedPlayerId: null,
        poisonedPlayerIds: [],
        illusionPlayerId: null,
        illusionPlayerIds: [],
      },
    });
    render(<RoomDisplay />);
    const logButton = screen.getByRole("button", { name: "Game log" });
    fireEvent.click(logButton);
    expect(screen.getByRole("dialog")).toBeVisible();
  });

  it("shows exiled Traveller and dead players' roles without dead styling in post-game reveal", () => {
    const players = [
      { id: "bob", name: "Bob", seat_position: 0, character: null, is_alive: false },
      { id: "trav", name: "Exiled", seat_position: 1, character: null, is_alive: false, is_traveller: true, traveller_role: null },
    ];
    mockState.lifecycle.snapshot = makeSnapshot({
      status: "finished",
      players,
      permanentlyDead: ["bob", "trav"],
      gameOver: { id: "room-1:conclusion", kind: "village", tieWinnerGroups: [] },
      publicRoleAssignments: {},
    });
    const { rerender } = render(<RoomDisplay />);
    const dismissButton = document.querySelector("[data-conclusion] button");
    if (dismissButton) fireEvent.click(dismissButton);
    expect(document.querySelector("[data-player-circle] .grayscale")).not.toBeNull();

    mockState.lifecycle.snapshot = makeSnapshot({
      status: "finished",
      players,
      permanentlyDead: ["bob", "trav"],
      gameOver: { id: "room-1:conclusion", kind: "village", tieWinnerGroups: [] },
      publicRoleAssignments: { bob: "v02", trav: "t03" },
    });
    rerender(<RoomDisplay />);
    expect(screen.getByRole("button", { name: "Hide all roles" })).toHaveAttribute("aria-pressed", "true");
    expect(document.querySelector('img[src*="v02"]')).not.toBeNull();
    expect(document.querySelector('img[src*="t03"]')).not.toBeNull();
    expect(document.querySelector("[data-player-circle] .grayscale")).toBeNull();
    expect(document.querySelector("[data-player-circle] .opacity-50")).toBeNull();
  });
});
