import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SkinPackSelectButton } from "@/components/game/SkinPackSelector";
import { SkinPackContext } from "@/lib/skinPackContext";
import { getTranslation, type Language } from "@/lib/i18n";

afterEach(() => vi.useRealTimers());

it("keeps ordinary selectors quiet and shows a notice only in an explicit context", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-08T12:00:00Z"));
  sessionStorage.clear();
  const page = (showSeasonalNotice: boolean) => <MemoryRouter>
    <SkinPackContext.Provider value={{ skinPackId: "seasonal", setSkinPackId: vi.fn(), isDeviceChoiceSaved: true }}>
      <SkinPackSelectButton language="en" showSeasonalNotice={showSeasonalNotice} />
    </SkinPackContext.Provider>
  </MemoryRouter>;
  const { rerender } = render(page(false));
  const copy = getTranslation("en").ui.skinPacks.notice;
  expect(screen.queryByText(copy.body)).not.toBeInTheDocument();
  rerender(page(true));
  expect(screen.getByText(copy.body)).toBeVisible();
  rerender(page(false));
  expect(screen.queryByText(copy.body)).not.toBeInTheDocument();
});

it("follows the active page language rather than an older device preference, retaining dismissal", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-08T12:00:00Z"));
  sessionStorage.clear(); localStorage.setItem("preferred_language", "pt");
  const page = (language: Language) => <MemoryRouter initialEntries={["/play/notice"]}>
    <SkinPackContext.Provider value={{ skinPackId: "seasonal", setSkinPackId: vi.fn(), isDeviceChoiceSaved: true }}>
      <SkinPackSelectButton language={language} showSeasonalNotice />
    </SkinPackContext.Provider>
  </MemoryRouter>;
  const { rerender } = render(page("en"));
  for (const language of ["en", "fr", "pt"] as const) {
    rerender(page(language));
    expect(screen.getByText(getTranslation(language).ui.skinPacks.notice.body)).toBeInTheDocument();
  }
  fireEvent.click(screen.getByRole("button", { name: getTranslation("pt").ui.skinPacks.notice.dismiss }));
  rerender(page("en"));
  expect(screen.queryByText(getTranslation("en").ui.skinPacks.notice.body)).toBeNull();
});
