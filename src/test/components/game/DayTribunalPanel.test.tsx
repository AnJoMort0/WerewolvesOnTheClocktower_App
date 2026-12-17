import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DayTribunalPanel } from "@/components/game/DayTribunalPanel";
import { LanguageContext } from "@/lib/i18n";
import type { TimerProjection } from "@/lib/timerState";

const timer: TimerProjection = {
  phase: "day", phaseNumber: 2, revision: 3, timeLeft: 90, remainingMs: 90000,
  isRunning: true, timerDone: false,
};
const commonProps = {
  nightNumber: 2,
  alivePlayers: 8,
  onStartNight: vi.fn(),
  onStartTribunal: vi.fn(),
  onTimerAction: vi.fn(),
  dayDefaultSeconds: 300,
  tribunalDefaultSeconds: 180,
};

it("keeps Tribunal checks on the same announcement after corrections, localization and cycle changes", () => {
  const change = vi.fn();
  const panel = (night: number, lines: { id: string; text: string }[]) => (
    <DayTribunalPanel {...commonProps} gamePhase="tribunal" timer={null} nightNumber={night}
      tribunalLines={lines} completedLineKeys={new Set(["2:tribunal:fraud"])} onLineCompletedChange={change} />
  );
  const fraud = { id: "fraud", text: "There is a Fraud in the village." };
  const vote = { id: "double-vote:p", text: "Pat votes twice." };
  const { rerender, getAllByRole, getByRole } = render(panel(2, [fraud, vote]));
  expect(getAllByRole("checkbox")[0]).toBeChecked();
  rerender(panel(2, [vote]));
  expect(getByRole("checkbox")).not.toBeChecked();
  rerender(panel(2, [vote, { ...fraud, text: "Há um Vigarista na aldeia." }]));
  fireEvent.click(getAllByRole("checkbox")[1]);
  expect(change).toHaveBeenCalledWith("2:tribunal:fraud", false);
  rerender(panel(3, [fraud]));
  expect(getByRole("checkbox")).not.toBeChecked();
});

describe("DayTribunalPanel timer controls", () => {
  it("keeps the Traveller exile threshold", () => {
    const { getByText } = render(<LanguageContext.Provider value="en">
      <DayTribunalPanel {...commonProps} gamePhase="tribunal" timer={null} travellerCount={1} totalPlayers={9} />
    </LanguageContext.Provider>);
    expect(getByText(/5 votes are needed to exile a Traveller/)).toBeInTheDocument();
  });

  it("renders projected ticks without publishing transitions", () => {
    const onTimerAction = vi.fn();
    const { getByText, rerender } = render(<LanguageContext.Provider value="en">
      <DayTribunalPanel {...commonProps} gamePhase="day" timer={timer} onTimerAction={onTimerAction} />
    </LanguageContext.Provider>);
    expect(getByText("01:30")).toBeInTheDocument();
    rerender(<LanguageContext.Provider value="en">
      <DayTribunalPanel {...commonProps} gamePhase="day" timer={{ ...timer, timeLeft: 89 }} onTimerAction={onTimerAction} />
    </LanguageContext.Provider>);
    expect(getByText("01:29")).toBeInTheDocument();
    expect(onTimerAction).not.toHaveBeenCalled();
  });

  it("sends one pause request from the control", () => {
    const onTimerAction = vi.fn();
    const { getAllByRole } = render(<LanguageContext.Provider value="en">
      <DayTribunalPanel {...commonProps} gamePhase="day" timer={timer} onTimerAction={onTimerAction} />
    </LanguageContext.Provider>);
    fireEvent.click(getAllByRole("button")[0]);
    expect(onTimerAction).toHaveBeenCalledOnce();
    expect(onTimerAction).toHaveBeenCalledWith("pause");
  });
});
