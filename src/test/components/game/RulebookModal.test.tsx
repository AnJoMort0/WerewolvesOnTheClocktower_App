import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RulebookModal } from "@/components/game/RulebookModal";
import { SkinPackProvider } from "@/components/game/SkinPackProvider";
import { resolveRulebookRoleImage } from "@/lib/skinPacks";

describe("RulebookModal", () => {
  it("opens an in-game Traveller card, then returns to the restricted First Time Game list", async () => {
    HTMLElement.prototype.scrollTo = vi.fn();
    render(<MemoryRouter><SkinPackProvider><RulebookModal open onOpenChange={vi.fn()} language="en" roleId="t02" beginnerMode /></SkinPackProvider></MemoryRouter>);
    expect(document.querySelector('article#t02')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /view all characters/i })[0]);
    await waitFor(() => expect(document.querySelector('article#e01')).toBeInTheDocument());
    expect(document.querySelector('article#t02')).not.toBeInTheDocument();
    expect(document.querySelector('article#v28')).not.toBeInTheDocument();
  });
  beforeEach(() => vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }));
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  function renderWitch() {
    HTMLElement.prototype.scrollTo = vi.fn();
    const onOpenChange = vi.fn();
    render(<MemoryRouter><SkinPackProvider><RulebookModal open onOpenChange={onOpenChange} language="en" roleId="e02" /></SkinPackProvider></MemoryRouter>);
    return onOpenChange;
  }

  async function expandLore() {
    const details = await waitFor(() => {
      const element = document.querySelector<HTMLDetailsElement>('details[data-character-lore="e02"]');
      expect(element).toBeInTheDocument();
      return element!;
    });
    details.open = true;
    fireEvent(details, new Event("toggle"));
    return details;
  }

  it("updates generated rulebook skin previews inside the modal", async () => {
    HTMLElement.prototype.scrollTo = vi.fn();

    render(
      <MemoryRouter initialEntries={["/play/test-room"]}>
        <SkinPackProvider>
          <RulebookModal open onOpenChange={vi.fn()} language="pt" />
        </SkinPackProvider>
      </MemoryRouter>,
    );

    const select = await waitFor(() => {
      const element = document.querySelector<HTMLButtonElement>('[data-rulebook-skin-select="a02"] [role="combobox"]');
      expect(element).toBeInTheDocument();
      return element!;
    });
    HTMLElement.prototype.scrollIntoView = vi.fn();
    fireEvent.keyDown(select, { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "Aldeia Velha · Flexível: solo" }));

    await waitFor(() => {
      const image = document.querySelector<HTMLImageElement>('img[data-rulebook-role-image="a02"]');
      expect(image?.getAttribute("src")).toBe(resolveRulebookRoleImage("a02", "default", "dynamic:thiercelieux:solo").src);
      expect(document.querySelector('img[data-rulebook-index-image="a02"]')?.getAttribute("src")).toBe(image?.getAttribute("src"));
    });
    expect(select).toHaveTextContent("Aldeia Velha · Flexível: solo");
    expect(localStorage.getItem("preferred_skin_pack")).not.toBe("thiercelieux");
  });

  it("opens lore notes on phone taps and dismisses them without closing the rulebook", async () => {
    const onOpenChange = renderWitch();
    const details = await expandLore();
    const sentence = details.querySelector<HTMLButtonElement>("button[data-lore-explanation]")!;
    fireEvent.mouseOver(sentence);
    expect(screen.queryByRole("dialog", { name: "Behind the story" })).not.toBeInTheDocument();

    fireEvent.click(sentence);
    expect(await screen.findByRole("dialog", { name: "Behind the story" })).toHaveTextContent("poisoning the Little Girl made her die instantly");
    expect(sentence).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Behind the story" })).not.toBeInTheDocument());
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.click(sentence);
    expect(await screen.findByRole("dialog", { name: "Behind the story" })).toBeInTheDocument();
    fireEvent.click(sentence);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Behind the story" })).not.toBeInTheDocument());
    expect(sentence).toHaveAttribute("aria-expanded", "false");
  });

  it("supports desktop hover and closes the bubble when the story collapses", async () => {
    const originalMatchMedia = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({ ...originalMatchMedia(query), matches: true }));
    renderWitch();
    const details = await expandLore();
    const sentence = details.querySelector<HTMLButtonElement>("button[data-lore-explanation]")!;
    fireEvent.mouseOver(sentence);
    expect(await screen.findByRole("dialog", { name: "Behind the story" })).toBeInTheDocument();
    fireEvent.mouseOut(sentence, { relatedTarget: document.body });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Behind the story" })).not.toBeInTheDocument());

    fireEvent.mouseOver(sentence);
    expect(await screen.findByRole("dialog", { name: "Behind the story" })).toBeInTheDocument();
    details.open = false;
    fireEvent(details, new Event("toggle"));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Behind the story" })).not.toBeInTheDocument());
  });

  it("keeps expanded stories open while switching card artwork", async () => {
    renderWitch();
    await expandLore();
    const select = document.querySelector<HTMLButtonElement>('[data-rulebook-skin-select="e02"] [role="combobox"]')!;
    HTMLElement.prototype.scrollIntoView = vi.fn();
    fireEvent.keyDown(select, { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "Miller's Hollow" }));
    await waitFor(() => expect(document.querySelector<HTMLDetailsElement>('details[data-character-lore="e02"]')?.open).toBe(true));
  });

  it("closes the rulebook directly from its close button", () => {
    const onOpenChange = renderWitch();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("adapts full modal list to eightToElevenMode while still showing an explicitly opened single card", () => {
    HTMLElement.prototype.scrollTo = vi.fn();
    render(<MemoryRouter><SkinPackProvider><RulebookModal open onOpenChange={vi.fn()} language="en" roleId="s01" eightToElevenMode /></SkinPackProvider></MemoryRouter>);
    expect(document.querySelector("article#s01")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View all characters" }));
    expect(document.querySelector("article#a04")).toBeInTheDocument();
    expect(document.querySelector("article#e02")).toBeInTheDocument();
    expect(document.querySelector("article#s01")).not.toBeInTheDocument();
    expect(document.querySelector("article#m11")).not.toBeInTheDocument();
  });
});
