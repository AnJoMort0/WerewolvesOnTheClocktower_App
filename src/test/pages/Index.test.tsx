import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SkinPackProvider } from "@/components/game/SkinPackProvider";
import Index from "@/pages/Index";

const db = vi.hoisted(() => ({ insert: vi.fn(), single: vi.fn(), maybeSingle: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({
    insert: (value: unknown) => { db.insert(value); return { select: () => ({ single: db.single }) }; },
    select: () => ({ eq: () => ({ maybeSingle: db.maybeSingle }) }),
  }),
} }));
vi.mock("@/lib/pwaInstall", () => ({ usePwaInstallPrompt: () => ({ isInstalled: true }) }));
vi.mock("@/lib/lanMode", () => ({ getLanConfig: () => null }));

function home() {
  render(<MemoryRouter><SkinPackProvider><Routes>
    <Route path="/" element={<Index />} />
    <Route path="/gm/:id" element={<p>Recovered lobby</p>} />
  </Routes></SkinPackProvider></MemoryRouter>);
}

describe("home room entry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem("preferred_language", "en");
    localStorage.setItem("preferred_skin_pack", "default");
    db.single.mockResolvedValue({ data: { id: "room-id" }, error: null });
    db.maybeSingle.mockResolvedValue({ data: { id: "room-id" }, error: null });
  });

  it.each([false, true])("uses the same hosted creation flow with beginner=%s", async (beginner) => {
    home();
    fireEvent.click(screen.getByRole("button", { name: beginner ? "Create Beginner Room" : "Create Room" }));
    await screen.findByText("Recovered lobby");
    expect(db.insert).toHaveBeenCalledExactlyOnceWith({
      code: expect.stringMatching(/^[A-Z0-9]{5}$/), language: "en",
      ...(beginner ? { phase_state: { phase: "night", number: 1, beginnerMode: true } } : {}),
    });
  });

  it("retains beginner selection when retrying a room-code collision", async () => {
    db.single.mockResolvedValueOnce({ data: null, error: { code: "23505" } });
    home();
    fireEvent.click(screen.getByRole("button", { name: "Create Beginner Room" }));
    await screen.findByText("Recovered lobby");
    expect(db.insert).toHaveBeenCalledTimes(2);
    for (const [value] of db.insert.mock.calls) expect(value.phase_state.beginnerMode).toBe(true);
  });

  it("requires a valid code and confirmation before querying GM recovery", async () => {
    home();
    const input = screen.getByRole("textbox", { name: "Room code" });
    for (const value of ["", "AB", "AB!D"]) {
      fireEvent.change(input, { target: { value } });
      expect(screen.queryByRole("button", { name: "Recover as GM" })).not.toBeInTheDocument();
    }
    fireEvent.change(input, { target: { value: "ABCDE" } });
    fireEvent.click(screen.getByRole("button", { name: "Recover as GM" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("technical issue");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(db.maybeSingle).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Recover as GM" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByText("Recovered lobby");
    expect(db.maybeSingle).toHaveBeenCalledOnce();
  });
});
