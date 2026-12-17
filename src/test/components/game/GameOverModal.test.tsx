import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { GameOverModal } from "@/components/game/GameOverModal";
import { conclusion, personalConclusion, WIN_KINDS } from "@/lib/conclusion";
import { getGameOver, getWinLabel, LanguageContext, SUPPORTED_LANGUAGES } from "@/lib/i18n";

afterEach(cleanup);

it.each(SUPPORTED_LANGUAGES.map(({ code }) => code))("separates personal results and public objectives in %s", lang => {
  const close = vi.fn();
  for (const kind of WIN_KINDS) {
    const data = { kind, perPlayer: { Ava: "victory", Bob: "defeat" }, tieWinnerGroups: ["village", "werewolves"] };
    for (const player of [null, "Ava", "Bob"] as const) {
      const result = player ? personalConclusion(data, player)?.result : conclusion(kind, data.tieWinnerGroups);
      const { unmount } = render(<LanguageContext.Provider value={lang}>
        <GameOverModal result={result ?? null} onDismiss={close} />
      </LanguageContext.Provider>);
      const heading = player ? getGameOver(player === "Ava" ? "victory" : "defeat", lang) : getWinLabel(kind, lang);
      const dialog = screen.getByRole("dialog", { name: heading });
      expect(dialog).toHaveTextContent(getWinLabel(kind, lang));
      expect(dialog.textContent).not.toMatch(/Ava|Bob/);
      expect(screen.queryAllByRole("listitem")).toHaveLength(kind === "tie" ? 2 : 0);
      unmount();
    }
  }
  expect(close).not.toHaveBeenCalled();
});

it("retains an empty Tie until dismissal and ignores invalid groups and missing outcomes", () => {
  expect(personalConclusion({ kind: "tie", perPlayer: { other: "victory" } }, "me")).toBeNull();
  expect(conclusion("unknown", [])).toBeNull();
  const onDismiss = vi.fn();
  render(<GameOverModal result={conclusion("tie", ["tie", "private name"])} onDismiss={onDismiss} />);
  expect(screen.queryByRole("list")).toBeNull();
  fireEvent.click(screen.getByRole("button"));
  expect(onDismiss).toHaveBeenCalledOnce();
});
