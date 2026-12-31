import { useState } from "react";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlayerStatusPopover } from "@/components/game/PlayerStatusPopover";
import { LanguageContext, t, getRoleLabel, getTranslation, type Language } from "@/lib/i18n";

describe("PlayerStatusPopover", () => {
  it.each<Language>(["en", "pt", "fr"])("offers the existing player route only with a development preview identity (%s)", language => {
    const label = getTranslation(language).ui.gmControls.playerDevice;
    const menu = (playerDeviceId?: string) => <LanguageContext.Provider value={language}><PlayerStatusPopover open actions={[]} playerDeviceId={playerDeviceId}>
      <button type="button">Player</button>
    </PlayerStatusPopover></LanguageContext.Provider>;
    const { queryByRole, getByRole, rerender } = render(menu());
    expect(queryByRole("link", { name: label })).toBeNull();
    rerender(menu("selected-player"));
    const link = getByRole("link", { name: label });
    expect(link).toHaveAttribute("href", "/play/selected-player");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    rerender(menu());
    expect(queryByRole("link", { name: label })).toBeNull();
  });
  it("keeps Spied-on standalone beside related blockers, with original and acquired actions at one level", () => {
    const action = (id: string, effect: "spied_on" | "host" | "cursed", label: string, sourceId: string) => ({ id, label, category: "Effects",
      control: { id, category: "effect" as const, effect, sourceId }, onSelect: vi.fn() });
    const { getByRole, queryByRole } = render(<LanguageContext.Provider value="en"><PlayerStatusPopover open actions={[
      action("spy", "spied_on", "Spied-on – Spy", "spy"), action("sleep", "host", "Host – Sleepwalker", "original"),
      action("copy", "host", "Host – Sleepwalker · Dog", "dog"), action("curse", "cursed", "Curse – Mother", "mother"),
    ]}><button>Player</button></PlayerStatusPopover></LanguageContext.Provider>);
    expect(getByRole("button", { name: "Spied-on – Spy" })).not.toHaveAttribute("aria-expanded");
    expect(queryByRole("button", { name: "Effects" })).toBeNull();
    fireEvent.click(getByRole("button", { name: "Power blockers" }));
    for (const name of ["Host – Sleepwalker", "Host – Sleepwalker · Dog", "Curse – Mother"]) expect(getByRole("button", { name })).toBeVisible();
    expect(queryByRole("button", { name: "Host" })).toBeNull();
  });
  it("replaces a manual objective in its existing submenu and restores its apply control after correction", () => {
    const apply = vi.fn(), revert = vi.fn();
    const renderMenu = (corrected: boolean) => <LanguageContext.Provider value="en"><PlayerStatusPopover open onSetAlignment={apply}
      alignmentOptions={[{ objective: "e02" }, { objective: "v01" }]}
      actions={corrected ? [{ id: "revert:objective", slotId: "objective:e02:", category: "Objective", label: "Legacy label",
        correctionId: "objective", control: { id: "objective:e02:", category: "objective", objective: { role: "e02" } }, onSelect: revert }] : []}>
      <button type="button">Player</button></PlayerStatusPopover></LanguageContext.Provider>;
    const { getByRole, queryByRole, rerender } = render(renderMenu(false));
    fireEvent.click(getByRole("button", { name: "Objective" }));
    expect(getByRole("button", { name: "Turn Evil" })).toBeVisible();
    rerender(renderMenu(true));
    expect(queryByRole("button", { name: "Turn Evil" })).toBeNull();
    fireEvent.click(getByRole("button", { name: "Revert Turn Evil" })); expect(revert).toHaveBeenCalledOnce();
    rerender(renderMenu(false)); expect(getByRole("button", { name: "Turn Evil" })).toBeVisible();
    expect(apply).not.toHaveBeenCalled();
  });
  it("uses a direct action for one source and an expandable category for several, restoring focus on submenu Escape", async () => {
    const apply = vi.fn();
    const { getByRole, queryByRole } = render(<LanguageContext.Provider value="en"><PlayerStatusPopover open actions={[
      { id: "permanent", category: "Perma-Kill", label: "Perma-Kill · Manual", onSelect: apply },
      { id: "witch", control: { id: "witch", category: "poison" }, category: "Poison", label: "Poison · Witch · Alice", onSelect: apply },
      { id: "vintner", control: { id: "vintner", category: "poison" }, category: "Poison", label: "Poison · Vintner · Bob", onSelect: apply },
    ]}><button type="button">Player</button></PlayerStatusPopover></LanguageContext.Provider>);
    expect(getByRole("button", { name: "Perma-Kill · Manual" })).not.toHaveAttribute("aria-expanded");
    const category = getByRole("button", { name: "Poison" });
    expect(category).toHaveAttribute("aria-expanded", "false");
    expect(queryByRole("button", { name: "Poison · Witch · Alice" })).toBeNull();
    fireEvent.click(category); expect(category).toHaveAttribute("aria-expanded", "true");
    const witch = getByRole("button", { name: "Poison · Witch · Alice" });
    witch.focus(); fireEvent.keyDown(witch, { key: "ArrowLeft" });
    await waitFor(() => expect(category).toHaveFocus());
    expect(category).toHaveAttribute("aria-expanded", "false");
    expect(getByRole("dialog", { name: "GM actions" })).toBeInTheDocument();
    expect(apply).not.toHaveBeenCalled();
  });
  it.each(["en", "pt", "fr"] as const)("identifies two %s Solo sources by name and selects only the matching instance", language => {
    const onSetAlignment = vi.fn();
    const { getByRole, queryByRole } = render(<LanguageContext.Provider value={language}>
      <PlayerStatusPopover actions={[]} open
        alignmentOptions={[{ objective: "s02", playerId: "one", playerName: "Alice" }, { objective: "s02", playerId: "two", playerName: "Bob" }]}
        alignmentOverride="s02" alignmentSupportTarget="one" onSetAlignment={onSetAlignment}>
        <button type="button">Player</button>
      </PlayerStatusPopover>
    </LanguageContext.Provider>);
    fireEvent.click(getByRole("button", { name: t("contextObjective", language) }));
    const prefix = `${t("turnSolo", language)} · ${getRoleLabel("s02", language)} · `;
    expect(getByRole("button", { name: prefix + "Alice" })).toHaveAttribute("aria-pressed", "true");
    const other = getByRole("button", { name: prefix + "Bob" });
    expect(other).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(other); expect(onSetAlignment).toHaveBeenCalledWith("s02", "two");
    expect(queryByRole("button", { name: /s02/ })).toBeNull();
  });

  it.each(["en", "pt", "fr"] as const)("offers translated alignment actions and Solo reset in %s", async language => {
    const onSetAlignment = vi.fn();
    const { getByRole, queryByRole } = render(<LanguageContext.Provider value={language}>
      <PlayerStatusPopover actions={[]} open
        alignmentOptions={[{ objective: "e02" }, { objective: "v01" }, { objective: "s01" }]} alignmentOverride="s01" onSetAlignment={onSetAlignment}>
        <button type="button">Player</button>
      </PlayerStatusPopover>
    </LanguageContext.Provider>);
    fireEvent.click(getByRole("button", { name: t("contextObjective", language) }));
    fireEvent.click(await waitFor(() => getByRole("button", { name: t("turnEvil", language) })));
    expect(onSetAlignment).toHaveBeenLastCalledWith("e02", undefined);
    fireEvent.click(getByRole("button", { name: t("turnVillager", language) }));
    expect(onSetAlignment).toHaveBeenLastCalledWith("v01", undefined);
    const solo = getByRole("button", { name: `${t("turnSolo", language)} \u00b7 ${getRoleLabel("s01", language)}` });
    expect(solo).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(solo);
    expect(onSetAlignment).toHaveBeenLastCalledWith("s01", undefined);
    expect(queryByRole("button", { name: `${t("turnSolo", language)} \u00b7 ${getRoleLabel("s02", language)}` })).toBeNull();
    fireEvent.click(getByRole("button", { name: t("removeAlignmentChange", language) }));
    expect(onSetAlignment).toHaveBeenLastCalledWith(null);
  });
  it("does not preselect the first status action when opened", async () => {
    const Harness = () => {
      const [open, setOpen] = useState(false);
      return <PlayerStatusPopover
        actions={[{ id: "poison:witch", category: "Envenenar", label: "Envenenar", onSelect: vi.fn() }]}
        open={open}
        onOpenChange={setOpen}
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
    const { getByRole, queryByRole } = render(<PlayerStatusPopover actions={[{ id: "exile", category: "Tribunal", label: "Exilar", onSelect: onSetExiled }]}>
      <button type="button">Traveller</button></PlayerStatusPopover>);

    fireEvent.click(getByRole("button", { name: "Traveller" }));
    const exile = await waitFor(() => getByRole("button", { name: "Exilar" }));
    expect(queryByRole("button", { name: "Executar" })).toBeNull();
    fireEvent.click(exile);
    expect(onSetExiled).toHaveBeenCalledOnce();
  });

  it("places Execute and Exile on their own popover line separate from Kill", () => {
    const { getByRole, queryByRole } = render(<LanguageContext.Provider value="en">
      <PlayerStatusPopover open actions={[
        { id: "manual-kill", control: { id: "manual-kill", category: "kill" }, category: "Kill", label: "Kill – Manual", onSelect: vi.fn() },
        { id: "manual-permanent", control: { id: "manual-permanent", category: "permanent" }, category: "Perma-Kill", label: "Perma-Kill – Manual", onSelect: vi.fn() },
        { id: "execute", control: { id: "execute", category: "tribunal" }, category: "Tribunal", label: "Execute – Manual", onSelect: vi.fn() },
      ]}><button type="button">Player</button></PlayerStatusPopover>
    </LanguageContext.Provider>);
    expect(getByRole("button", { name: "Kill" })).toHaveAttribute("aria-expanded", "false");
    expect(getByRole("button", { name: "Execute – Manual" })).not.toHaveAttribute("aria-expanded");
    expect(queryByRole("button", { name: "Kill – Manual" })).toBeNull();
  });
});

it("retains source-specific corrections for prevented actions and distinguishes deliberate Override", async () => {
  const onRevert = vi.fn(), onManualOverride = vi.fn();
  const { getByRole } = render(<LanguageContext.Provider value="en"><PlayerStatusPopover open actions={[{ id: "override", control: { id: "override", category: "kill" }, category: "Kill", label: "Manual Override (ignore protection)", onSelect: onManualOverride },
      { id: "revert:attack", control: { id: "attack", category: "kill" }, category: "Kill", label: "Revert Hunter ? prevented", correctionId: "attack", disabled: false, onSelect: onRevert }]}>
    <button type="button">Player</button></PlayerStatusPopover></LanguageContext.Provider>);
  fireEvent.click(getByRole("button", { name: "Kill" }));
  fireEvent.click(await waitFor(() => getByRole("button", { name: "Revert Hunter ? prevented" })));
  expect(onRevert).toHaveBeenCalledOnce();
  fireEvent.click(getByRole("button", { name: "Manual Override (ignore protection)" }));
  expect(onManualOverride).toHaveBeenCalledOnce();
});
