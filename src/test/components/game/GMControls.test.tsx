import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { GMControls } from "@/components/game/GMControls";
import { SkinPackProvider } from "@/components/game/SkinPackProvider";
import { getTranslation, t, type Language } from "@/lib/i18n";

describe("GM control presentation", () => {
  it.each<Language>(["en", "pt", "fr"])("keeps lifecycle callbacks and approved group order in %s", language => {
    const onStop = vi.fn(), onReset = vi.fn(), onCleanup = vi.fn(), onHide = vi.fn();
    render(<MemoryRouter><SkinPackProvider><GMControls language={language} hidden={false}
      onStop={onStop} onReset={onReset} onCleanup={onCleanup} onHide={onHide}
      onDisplay={vi.fn()} onLog={vi.fn()} onVictory={vi.fn()} onRulebook={vi.fn()} /></SkinPackProvider></MemoryRouter>);
    const groups = screen.getAllByRole("group");
    const copy = getTranslation(language).ui.gmControls;
    expect(groups.map(group => group.getAttribute("aria-label"))).toEqual([copy.room, copy.presentation, copy.victory, copy.reference]);
    const buttons = within(groups[0]).getAllByRole("button");
    expect(buttons.map(b => b.getAttribute("aria-label"))).toEqual([t("endRoom", language), t("resetRoom", language), t("cleanupOldRooms", language)]);
    buttons.forEach(button => fireEvent.click(button));
    expect(onStop).toHaveBeenCalledOnce();
    expect(onReset).toHaveBeenCalledOnce();
    expect(onCleanup).toHaveBeenCalledOnce();
    const hide = screen.getByRole("button", { name: t("hideScreen", language) });
    expect(hide).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(hide);
    expect(onHide).toHaveBeenCalledOnce();
  });
});
