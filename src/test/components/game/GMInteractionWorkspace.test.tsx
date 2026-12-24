import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { GMInteractionWorkspace } from "@/components/game/GMInteractionWorkspace";
import { GMPhoneActionModal } from "@/components/game/GMPhoneActionModal";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import type { PhoneSession, PhoneView } from "@/lib/phoneActions";
import { getTranslation, LanguageContext } from "@/lib/i18n";

beforeEach(() => sessionStorage.clear());

it("keeps selections, minimization and closure independent across panels and refresh", () => {
  const sendOwner = vi.fn(), sendDog = vi.fn(), closeOwner = vi.fn(), closeDog = vi.fn();
  const panel = (source: string, onSend: typeof sendOwner, onClose: typeof closeOwner) => {
    const session: PhoneSession = { id: source, lineKey: source, mode: PHONE_MODE.EVIL_WITCH_POISON,
      sourcePlayerId: source, participantIds: [source], votes: {}, sequences: {}, visible: true };
    const view: PhoneView = { ...session, players: ["First", "Second"].map((name, seat_position) => ({ id: name, name, seat_position,
      selectable: true, dead: false, redX: false, marker: null })) };
    return { id: source, label: source, actorLabel: source, content: <GMPhoneActionModal session={session} view={view} language="en"
      onSend={onSend} onClose={onClose} onResolveHunt={vi.fn()} onResolveColossus={vi.fn()} onResolvePriest={vi.fn()} /> };
  };
  const items = [panel("Owner", sendOwner, closeOwner), panel("Dog", sendDog, closeDog)];
  const content = (panels = items) => <LanguageContext.Provider value="en"><GMInteractionWorkspace items={panels} language="en" /></LanguageContext.Provider>;
  const { unmount } = render(content());
  const minimize = getTranslation("en").ui.actions.minimize;
  const owner = () => screen.getByRole("region", { name: "Poison · Owner" });
  const dog = () => screen.getByRole("region", { name: "Poison · Dog" });
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  fireEvent.click(within(owner()).getByRole("button", { name: "First" }));
  fireEvent.click(within(dog()).getByRole("button", { name: "Second" }));
  fireEvent.click(within(owner()).getByRole("button", { name: minimize }));
  expect(screen.queryByRole("region", { name: "Poison · Owner" })).toBeNull();
  expect(within(dog()).getByRole("button", { name: "Second" })).toHaveAttribute("aria-pressed", "true");
  expect(sendOwner).not.toHaveBeenCalled(); expect(closeDog).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /Reopen.*Owner/i }));
  expect(within(owner()).getByRole("button", { name: "First" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(within(dog()).getByRole("button", { name: minimize }));
  unmount();
  const refreshed = render(content());
  expect(within(owner()).getByRole("button", { name: "First" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByRole("region", { name: "Poison · Dog" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Reopen.*Dog/i }));
  expect(within(dog()).getByRole("button", { name: "Second" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(within(dog()).getByRole("button", { name: "Confirm" }));
  expect(sendDog).toHaveBeenCalledExactlyOnceWith("confirm", "Second");
  expect(sendOwner).not.toHaveBeenCalled();
  refreshed.rerender(content([items[0]]));
  expect(screen.queryByRole("region", { name: "Poison · Dog" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Reopen.*Dog/i })).toBeNull();
  fireEvent.click(within(owner()).getByRole("button", { name: "Close" }));
  expect(closeOwner).toHaveBeenCalledOnce(); expect(closeDog).not.toHaveBeenCalled();
});
