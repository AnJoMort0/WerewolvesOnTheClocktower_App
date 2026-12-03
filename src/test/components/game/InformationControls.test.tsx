import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LanguageContext } from "@/lib/i18n";
import { WasherwomanRevealModal } from "@/components/game/WasherwomanRevealModal";
import { TravellerAssignmentCard } from "@/components/game/TravellerControls";
import { PlayerStatusPopover } from "@/components/game/PlayerStatusPopover";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import type { PhoneView } from "@/lib/phoneActions";
import type { TravellerAlignment } from "@/lib/travellers";

it("shows Washerwoman confusion with the illusion icon and no clothing disclosure", () => {
  const session: PhoneView = { id: "result", mode: PHONE_MODE.WASHERWOMAN_CHECK, participantIds: ["washer"], votes: {},
    washerwomanReveal: { targetPlayerId: "target", numbers: [], confused: true },
    players: [{ id: "target", name: "Target", seat_position: 0, dead: false, redX: false, selectable: false, marker: null }] };
  render(<WasherwomanRevealModal session={session} language="en" onConfirm={vi.fn()} />);
  const result = screen.getByRole("status");
  expect(result).toHaveTextContent("Confused information");
  expect(result.querySelector("img")?.getAttribute("src")).toContain("illusion");
  expect(result).not.toHaveTextContent("Bloodied"); expect(result).not.toHaveTextContent("Charred");
});

it("lets the GM choose a Traveller's initial alignment and prevents confirmation or changes while saving", () => {
  const changed = vi.fn(), confirmed = vi.fn();
  function Setup({ pending = false }: { pending?: boolean }) {
    const [alignment, setAlignment] = useState<TravellerAlignment>("evil");
    return <LanguageContext.Provider value="en"><TravellerAssignmentCard player={{ id: "late", name: "Late player", traveller_role: "t04", traveller_alignment: alignment }}
      roleId="t04" alignment={alignment} language="en" pending={pending} onRoleChange={vi.fn()} onConfirm={confirmed}
      onAlignmentChange={value => { changed(value); setAlignment(value); }} /></LanguageContext.Provider>;
  }
  const { rerender } = render(<Setup />);
  expect(screen.getByRole("button", { name: "Evil Being" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Villager" }));
  expect(changed).toHaveBeenCalledExactlyOnceWith("villager");
  expect(screen.getByRole("button", { name: "Villager" })).toHaveAttribute("aria-pressed", "true");
  rerender(<Setup pending />);
  fireEvent.click(screen.getByRole("button", { name: "Evil Being" })); fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  expect(confirmed).not.toHaveBeenCalled(); expect(changed).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("combobox")).toBeDisabled();
});

it("offers exile through every shield and never execution for a Traveller", () => {
  const execute = vi.fn(), exile = vi.fn();
  render(<LanguageContext.Provider value="en"><PlayerStatusPopover status="alive" open isTraveller
    activeEffects={new Set(["immunity_full", "immunity_cupid", "immunity_onetime", "immunity_execution", "immunity_werewolf"])}
    onSetPoisoned={vi.fn()} onSetDead={vi.fn()} onSetAlive={vi.fn()} onSetExecuted={execute} onSetExiled={exile}>
    <button type="button">Traveller</button>
  </PlayerStatusPopover></LanguageContext.Provider>);
  expect(screen.queryByRole("button", { name: "Execute" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Exile" }));
  expect(exile).toHaveBeenCalledOnce(); expect(execute).not.toHaveBeenCalled();
});
