import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GamblerGuessModal } from "@/components/game/GamblerGuessModal";
import { getGamblerPathPlayerIds } from "@/lib/gambler";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import type { PhoneView } from "@/lib/phoneActions";

const players: PhoneView["players"] = ["A", "B", "C", "D", "E", "F"].map((name, seat_position) => ({
  id: name.toLowerCase(), name, seat_position, dead: false, redX: false, selectable: true, marker: null,
}));
const view: PhoneView = {
  id: "gambler", mode: PHONE_MODE.GAMBLER_GUESS, participantIds: ["gambler"], votes: {}, players,
};

describe("Gambler guess modal", () => {
  it.each([false, true])("reveals a newly confirmed answer once in the existing body (embedded=%s)", embedded => {
    const props = { embedded, language: "en" as const, onConfirmPlayers: vi.fn(), onConfirmRole: vi.fn() };
    const selecting = { ...view, pendingTargetPlayerIds: ["b", "c"] };
    const { rerender } = render(<GamblerGuessModal {...props} session={selecting} />);
    const body = document.querySelector<HTMLDivElement>("[data-game-body]")!;
    body.scrollTop = 800;
    rerender(<GamblerGuessModal {...props} pending session={selecting} />);
    expect(body.scrollTop).toBe(800);
    const completed = { ...selecting, completed: true, gamblerReveal: { playerIds: ["b", "c"], roleId: "v02" as const, correct: true } };
    rerender(<GamblerGuessModal {...props} session={completed} />);
    expect(body.scrollTop).toBe(0);
    expect(screen.getByRole("status")).toHaveTextContent("YES");
    body.scrollTop = 200;
    rerender(<GamblerGuessModal {...props} connected={false} session={{ ...completed }} />);
    expect(body.scrollTop).toBe(200);
  });
  it("calculates both circular paths including their endpoints", () => {
    const ids = players.map((player) => player.id);
    expect(getGamblerPathPlayerIds(ids, "a", "d")).toEqual(["a", "b", "c", "d"]);
    expect(getGamblerPathPlayerIds(ids, "a", "d", true)).toEqual(["a", "f", "e", "d"]);
    expect(getGamblerPathPlayerIds(ids, "c")).toEqual(["c"]);
  });

  it("switches to the longer path when an endpoint is deselected and selected again", () => {
    const onConfirmPlayers = vi.fn();
    render(<GamblerGuessModal embedded session={view} language="en"
      onConfirmPlayers={onConfirmPlayers} onConfirmRole={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "A" }));
    fireEvent.click(screen.getByRole("button", { name: "D" }));
    expect(screen.getByRole("button", { name: "B" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "F" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: "D" }));
    fireEvent.click(screen.getByRole("button", { name: "D" }));
    expect(screen.getByRole("button", { name: "B" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "F" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onConfirmPlayers).toHaveBeenCalledWith(["a", "f", "e", "d"]);
  });

  it("switches paths when the first endpoint is the one selected again", () => {
    render(<GamblerGuessModal embedded session={view} language="en"
      onConfirmPlayers={vi.fn()} onConfirmRole={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "A" }));
    fireEvent.click(screen.getByRole("button", { name: "D" }));
    fireEvent.click(screen.getByRole("button", { name: "A" }));
    fireEvent.click(screen.getByRole("button", { name: "A" }));
    expect(screen.getByRole("button", { name: "B" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "F" })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows the character list and then a persistent result", () => {
    const onConfirmRole = vi.fn();
    const props = { embedded: true, language: "en" as const, onConfirmPlayers: vi.fn(), onConfirmRole };
    const { rerender } = render(<GamblerGuessModal {...props} session={{ ...view, pendingTargetPlayerIds: ["b", "c"] }} />);
    expect(screen.getByTestId("gambler-role-grid")).toBeVisible();
    expect(screen.getByRole("button", { name: "Gambler" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Bear Tamer" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onConfirmRole).toHaveBeenCalledWith("v02");

    rerender(<GamblerGuessModal {...props} session={{ ...view, pendingTargetPlayerIds: ["b", "c"], completed: true,
      gamblerReveal: { playerIds: ["b", "c"], roleId: "v02", correct: false } }} />);
    expect(screen.getByRole("status")).toHaveTextContent("NO");
    expect(screen.getByRole("status")).toHaveTextContent("commits suicide");
  });

  it("keeps its embedded character list scrollable and groups the available roles", () => {
    const props = { embedded: true, language: "en" as const, onConfirmPlayers: vi.fn(), onConfirmRole: vi.fn() };
    const { rerender } = render(<GamblerGuessModal {...props}
      session={{ ...view, pendingTargetPlayerIds: ["b", "c"] }} />);

    expect(screen.getByRole("region", { name: "Gambler" })).toHaveClass("max-h-[calc(100dvh-12rem)]");
    expect(screen.getByRole("heading", { name: "Villagers" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Evil Beings" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Flexible" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Solo" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Actor" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ordinary Townsfolk" })).not.toBeInTheDocument();

    rerender(<GamblerGuessModal {...props} session={{ ...view, pendingTargetPlayerIds: ["b", "c"],
      hasAdvancedRolesInGame: true, hasLameRolesInGame: true }} />);
    expect(screen.getByRole("button", { name: "Actor" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Ordinary Townsfolk" })).toBeVisible();
  });

  it("lets the player ignore only before confirming a group and leaves later closing to the GM", () => {
    const onIgnore = vi.fn();
    const props = { embedded: true, language: "en" as const, onConfirmPlayers: vi.fn(), onConfirmRole: vi.fn(), onIgnore };
    const { rerender } = render(<GamblerGuessModal {...props} session={view} />);
    fireEvent.click(screen.getByRole("button", { name: "Ignore" }));
    expect(onIgnore).toHaveBeenCalledOnce();

    rerender(<GamblerGuessModal {...props} session={{ ...view, pendingTargetPlayerIds: ["b", "c"] }} />);
    expect(screen.queryByRole("button", { name: "Ignore" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /close/i })).not.toBeInTheDocument();

    rerender(<GamblerGuessModal {...props} session={{ ...view, completed: true, ignored: true }} />);
    expect(screen.getByRole("status")).toHaveTextContent("chose not to use this action");
    expect(screen.queryByRole("button", { name: "Ignore" })).not.toBeInTheDocument();
  });

  it("filters roles case- and accent-insensitively by name or ID and hides empty sections", () => {
    const onConfirmRole = vi.fn();
    const choosing = { ...view, pendingTargetPlayerIds: ["b", "c"] };
    const { rerender } = render(<GamblerGuessModal embedded session={choosing} language="en"
      onConfirmPlayers={vi.fn()} onConfirmRole={onConfirmRole} />);

    const search = screen.getByRole("searchbox", { name: "Search characters..." });
    fireEvent.change(search, { target: { value: "BEAR" } });
    expect(screen.getByRole("button", { name: "Bear Tamer" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Villagers" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Evil Beings" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Flexible" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Solo" })).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: "m11" } });
    expect(screen.getByRole("button", { name: "Illusionist" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Evil Beings" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Villagers" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Illusionist" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onConfirmRole).toHaveBeenCalledWith("m11");

    fireEvent.change(search, { target: { value: "zzz-no-match" } });
    expect(screen.getByRole("status")).toHaveTextContent("No matching characters.");

    fireEvent.change(search, { target: { value: "" } });
    expect(screen.queryByText("No matching characters.")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Villagers" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Flexible" })).toBeVisible();

    rerender(<GamblerGuessModal embedded session={choosing} language="pt"
      onConfirmPlayers={vi.fn()} onConfirmRole={onConfirmRole} />);
    const ptSearch = screen.getByRole("searchbox", { name: "Pesquisar personagens..." });
    fireEvent.change(ptSearch, { target: { value: "espiao" } });
    expect(screen.getByRole("button", { name: "Espião" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Aldeões" })).not.toBeInTheDocument();
  });

  it("hides the search bar during player selection and after reveal, keeping the full reveal list", () => {
    const props = { embedded: true, language: "en" as const, onConfirmPlayers: vi.fn(), onConfirmRole: vi.fn() };
    const { rerender } = render(<GamblerGuessModal {...props} session={view} />);
    expect(screen.queryByRole("searchbox", { name: "Search characters..." })).not.toBeInTheDocument();

    const choosing = { ...view, pendingTargetPlayerIds: ["b", "c"] };
    rerender(<GamblerGuessModal {...props} session={choosing} />);
    const search = screen.getByRole("searchbox", { name: "Search characters..." });
    fireEvent.change(search, { target: { value: "m11" } });
    expect(screen.queryByRole("button", { name: "Bear Tamer" })).not.toBeInTheDocument();

    const body = document.querySelector<HTMLDivElement>("[data-game-body]")!;
    body.scrollTop = 500;
    rerender(<GamblerGuessModal {...props} session={{ ...choosing, completed: true,
      gamblerReveal: { playerIds: ["b", "c"], roleId: "m11", correct: false } }} />);

    expect(body.scrollTop).toBe(0);
    expect(screen.queryByRole("searchbox", { name: "Search characters..." })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bear Tamer" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Illusionist" })).toHaveAttribute("aria-pressed", "true");
  });
});
