import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { JesterExecutionModal } from "@/components/game/JesterExecutionModal";
import { PlayerEffectIcons } from "@/components/game/PlayerEffectIcons";
import { getTranslation } from "@/lib/i18n";
import type { JesterExecution } from "@/lib/jester";

const execution: JesterExecution = { deathId: "execution", playerId: "jester", night: 2, voters: [], accuserId: null,
  registered: false, cancelled: false, resolution: null };
const players = ["jester", "voter", "accuser"].map((id, seat_position) => ({ id, name: id, seat_position }));

describe("private Jester execution selection", () => {
  it.each(["en", "pt", "fr"] as const)("uses the shared multi-selection with an explicit Accuser and confirmation in %s", async language => {
    const save = vi.fn().mockResolvedValue(true), close = vi.fn();
    render(<JesterExecutionModal execution={execution} players={players} language={language} onSave={save} onClose={close} />);
    expect(screen.queryByText(getTranslation(language).ui.phoneActions.chooseOneOrTwoPlayers)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "voter" }));
    expect(save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(getTranslation(language).ui.jesterAccuser), { target: { value: "accuser" } });
    fireEvent.click(screen.getByRole("button", { name: getTranslation(language).ui.actions.confirm }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(["voter"], "accuser"));
    expect(close).toHaveBeenCalled();
  });
  it("allows an explicitly empty registration and retains the form on failed persistence", async () => {
    const save = vi.fn().mockResolvedValue(false), close = vi.fn();
    render(<JesterExecutionModal execution={execution} players={players} language="en" onSave={save} onClose={close} />);
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith([], null));
    expect(close).not.toHaveBeenCalled();
  });
  it("derives one eligible-victim icon beside independent status effects and removes it on resolution", () => {
    const props = { effects: new Set(["lover"] as const), poisoned: true, illusion: false, language: "en" as const };
    const { container, rerender } = render(<PlayerEffectIcons {...props} jesterEligible />);
    expect(container.querySelectorAll('[data-status-icon="vote_jester"]')).toHaveLength(1);
    expect(container.querySelector('[data-status-icon="lover"]')).not.toBeNull();
    rerender(<PlayerEffectIcons {...props} />);
    expect(container.querySelector('[data-status-icon="vote_jester"]')).toBeNull();
  });
});
