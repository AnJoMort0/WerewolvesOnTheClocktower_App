import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { VillageClock } from "@/components/game/VillageClock";
import { LanguageContext } from "@/lib/i18n";

afterEach(cleanup);

it("draws only the projected final minute and follows pauses, corrections and expiry", () => {
  const clock = (timeLeft: number, paused = false) => (
    <LanguageContext.Provider value="en">
      <VillageClock timer={{ phase: "tribunal", phaseNumber: 1, revision: 1, timeLeft,
        remainingMs: timeLeft * 1000, isRunning: !paused && timeLeft > 0, timerDone: timeLeft === 0 }} />
    </LanguageContext.Provider>
  );
  const { rerender } = render(clock(180));
  const face = screen.getByRole("timer");
  expect(face).toHaveTextContent("03:00");
  expect(face.style.getPropertyValue("--minute")).toBe("360deg");
  rerender(clock(30, true));
  expect(face).toHaveTextContent("Paused");
  expect(face.style.getPropertyValue("--minute")).toBe("180deg");
  expect(face.parentElement).toHaveAttribute("data-urgency", "urgent");
  rerender(clock(0));
  expect(face).toHaveTextContent("00:00");
  expect(screen.getByText("Tribunal time is over!")).toBeVisible();
  rerender(clock(90));
  expect(face).toHaveTextContent("01:30");
  expect(face.parentElement).not.toHaveAttribute("data-urgency");
  expect(screen.queryByText("Tribunal time is over!")).toBeNull();
});
