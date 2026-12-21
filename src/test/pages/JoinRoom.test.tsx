import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import JoinRoom from "@/pages/JoinRoom";

const backend = vi.hoisted(() => ({
  players: [] as { id: string; name: string; player_token: string }[],
  closed: false, missing: false, fail: false, inserts: vi.fn(), error: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { error: backend.error } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: (table: string) => {
    const query = {
      select: () => query, eq: () => query, maybeSingle: () => query,
      insert: backend.inserts,
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({
        data: backend.missing ? null : table === "rooms"
          ? { id: "room", status: "playing", language: "en", game_over_state: backend.closed ? { closed: true } : null }
          : backend.players,
        error: backend.fail ? { message: "offline" } : null,
      }).then(resolve),
    };
    return query;
  },
} }));

const show = () => render(<MemoryRouter initialEntries={["/join/ABCDE"]}><Routes>
  <Route path="/join/:code" element={<JoinRoom />} />
  <Route path="/play/:playerId" element={<p>Recovered player</p>} />
</Routes></MemoryRouter>);
const enterName = async (name: string) => {
  fireEvent.change(await screen.findByRole("textbox", { name: "Your name" }), { target: { value: name } });
};
beforeEach(() => {
  localStorage.clear(); backend.closed = false; backend.fail = false; backend.missing = false;
  backend.players = [{ id: "original", name: "Human", player_token: "original-token" }];
  backend.inserts.mockClear(); backend.error.mockClear();
});
afterEach(cleanup);

it("recovers the existing identity without shared storage, after deliberate confirmation", async () => {
  show(); await enterName(" human ");
  fireEvent.click(screen.getByRole("button", { name: "Return to my player" }));
  fireEvent.submit(screen.getByRole("textbox").closest("form")!);
  const dialog = await screen.findByRole("dialog");
  expect(screen.queryByText("Recovered player")).toBeNull();
  expect(localStorage.getItem("wotct_current_player_session")).toBeNull();
  fireEvent.click(within(dialog).getByRole("button", { name: "Return to my player" }));
  await screen.findByText("Recovered player");
  expect(JSON.parse(localStorage.getItem("wotct_current_player_session")!)).toMatchObject({
    playerId: "original", playerToken: "original-token", roomId: "room", roomCode: "ABCDE",
  });
  expect(backend.inserts).not.toHaveBeenCalled();
});

it.each(["unknown", "ambiguous"])("rejects %s recovery without creating a player", async kind => {
  if (kind === "ambiguous") backend.players.push({ id: "other", name: "HUMAN", player_token: "other" });
  show(); await enterName(kind === "unknown" ? "Typo" : "Human");
  fireEvent.click(screen.getByRole("button", { name: "Return to my player" }));
  fireEvent.submit(screen.getByRole("textbox").closest("form")!);
  await waitFor(() => expect(backend.error).toHaveBeenCalled());
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(localStorage.getItem("wotct_current_player_session")).toBeNull();
  expect(backend.inserts).not.toHaveBeenCalled();
});

it("requires confirmation for a matching name even in ordinary join mode, and permits cancellation", async () => {
  show(); await enterName("Human");
  fireEvent.submit(screen.getByRole("textbox").closest("form")!);
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(localStorage.getItem("wotct_current_player_session")).toBeNull();
});

it.each(["closed", "missing", "changed", "offline"])("rechecks %s state when recovery is confirmed", async kind => {
  show(); await enterName("Human");
  fireEvent.submit(screen.getByRole("textbox").closest("form")!);
  const dialog = await screen.findByRole("dialog");
  if (kind === "closed") backend.closed = true;
  if (kind === "missing") backend.missing = true;
  if (kind === "changed") backend.players = [];
  if (kind === "offline") backend.fail = true;
  await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Return to my player" })));
  expect(screen.queryByText("Recovered player")).toBeNull();
  expect(localStorage.getItem("wotct_current_player_session")).toBeNull();
  expect(backend.inserts).not.toHaveBeenCalled();
});
