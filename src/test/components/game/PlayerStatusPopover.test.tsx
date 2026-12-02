import { useState } from "react";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlayerStatusPopover } from "@/components/game/PlayerStatusPopover";
import { LanguageContext, t } from "@/lib/i18n";

describe("PlayerStatusPopover", () => {
  it.each(["en", "pt", "fr"] as const)("offers translated alignment actions and Solo reset in %s", async language => {
    const onSetAlignment = vi.fn();
    const { getByRole, queryByRole } = render(<LanguageContext.Provider value={language}>
      <PlayerStatusPopover status="alive" open onSetPoisoned={vi.fn()} onSetDead={vi.fn()} onSetAlive={vi.fn()}
        alignmentOptions={["e02", "v01", "s01"]} alignmentOverride="s01" onSetAlignment={onSetAlignment}>
        <button type="button">Player</button>
      </PlayerStatusPopover>
    </LanguageContext.Provider>);
    fireEvent.click(await waitFor(() => getByRole("button", { name: t("turnEvil", language) })));
    expect(onSetAlignment).toHaveBeenLastCalledWith("e02");
    fireEvent.click(getByRole("button", { name: t("turnVillager", language) }));
    expect(onSetAlignment).toHaveBeenLastCalledWith("v01");
    const solo = getByRole("button", { name: `${t("turnSolo", language)} - s01` });
    expect(solo).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(solo);
    expect(onSetAlignment).toHaveBeenLastCalledWith("s01");
    expect(queryByRole("button", { name: `${t("turnSolo", language)} - s02` })).toBeNull();
    fireEvent.click(getByRole("button", { name: t("removeAlignmentChange", language) }));
    expect(onSetAlignment).toHaveBeenLastCalledWith(null);
  });
  it("does not preselect the first status action when opened", async () => {
    const Harness = () => {
      const [open, setOpen] = useState(false);
      return <PlayerStatusPopover
        status="alive"
        open={open}
        onOpenChange={setOpen}
        onSetPoisoned={vi.fn()}
        onSetDead={vi.fn()}
        onSetAlive={vi.fn()}
      >
        <button type="button">Player</button>
      </PlayerStatusPopover>;
    };
    const { getByRole } = render(<Harness />);
    const player = getByRole("button", { name: "Player" });
    player.focus();

    fireEvent.click(player);
    const firstAction = await waitFor(() => getByRole("button", { name: "Envenenar" }));

    expect(firstAction).not.toHaveFocus();
    expect(getByRole("dialog")).toHaveFocus();
  });

  it("offers exile instead of execution for a Traveller", async () => {
    const onSetExiled = vi.fn();
    const { getByRole, queryByRole } = render(<PlayerStatusPopover
      status="alive"
      isTraveller
      onSetPoisoned={vi.fn()}
      onSetDead={vi.fn()}
      onSetAlive={vi.fn()}
      onSetExecuted={vi.fn()}
      onSetExiled={onSetExiled}
    ><button type="button">Traveller</button></PlayerStatusPopover>);

    fireEvent.click(getByRole("button", { name: "Traveller" }));
    const exile = await waitFor(() => getByRole("button", { name: "Exilar" }));
    expect(queryByRole("button", { name: "Executar" })).toBeNull();
    fireEvent.click(exile);
    expect(onSetExiled).toHaveBeenCalledOnce();
  });
});

it("retains source-specific corrections for prevented actions and distinguishes deliberate Override", async () => {
  const onRevert = vi.fn(), onManualOverride = vi.fn();
  const { getByRole } = render(<LanguageContext.Provider value="en"><PlayerStatusPopover status="alive" open
    onSetPoisoned={vi.fn()} onSetDead={vi.fn()} onSetAlive={vi.fn()} onManualOverride={onManualOverride}
    attackCorrections={[{ id: "attack", label: "Hunter ? prevented", disabled: false, onRevert }]}>
    <button type="button">Player</button></PlayerStatusPopover></LanguageContext.Provider>);
  fireEvent.click(await waitFor(() => getByRole("button", { name: "Revert Hunter ? prevented" })));
  expect(onRevert).toHaveBeenCalledOnce();
  fireEvent.click(getByRole("button", { name: "Manual Override (ignore protection)" }));
  expect(onManualOverride).toHaveBeenCalledOnce();
});
