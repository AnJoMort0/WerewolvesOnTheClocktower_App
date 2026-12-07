import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GameModal } from "@/components/game/GameModal";
import { GameModalMinimizeContext } from "@/lib/gameModalMinimize";
import { LanguageContext } from "@/lib/i18n";

describe("GM action modal", () => {
  it("expands and restores the same unfinished controls without dismissing or applying them", () => {
    const onClose = vi.fn(), apply = vi.fn();
    const { getByRole } = render(<LanguageContext.Provider value="en"><GameModal open title="Private action" closeLabel="Close" onClose={onClose}
      footer={<button type="button" onClick={apply}>Apply</button>}>
      <input aria-label="Unfinished selection" defaultValue="Alice" />
    </GameModal></LanguageContext.Provider>);
    const selection = getByRole("textbox");
    fireEvent.click(getByRole("button", { name: "Expand" }));
    expect(getByRole("dialog")).toHaveAttribute("data-expanded", "true");
    expect(selection).toHaveValue("Alice");
    fireEvent.click(getByRole("button", { name: "Restore size" }));
    expect(getByRole("dialog")).toHaveAttribute("data-expanded", "false");
    expect(getByRole("textbox")).toBe(selection);
    expect(onClose).not.toHaveBeenCalled(); expect(apply).not.toHaveBeenCalled();
  });
  it("minimizes without closing the action and can render the same content again", () => {
    const onClose = vi.fn(), onMinimize = vi.fn();
    const renderModal = (minimized: boolean) => <LanguageContext.Provider value="en">
      <GameModalMinimizeContext.Provider value={{ minimized, onMinimize }}>
        <GameModal open title="Private action" closeLabel="Close" onClose={onClose}>
          <p>Unfinished choice</p>
        </GameModal>
      </GameModalMinimizeContext.Provider>
    </LanguageContext.Provider>;
    const { rerender, queryByText, getByRole } = render(renderModal(false));
    fireEvent.click(getByRole("button", { name: "Minimize" }));
    expect(onMinimize).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
    rerender(renderModal(true));
    expect(queryByText("Unfinished choice")).toBeNull();
    rerender(renderModal(false));
    expect(queryByText("Unfinished choice")).toBeInTheDocument();
  });
});
