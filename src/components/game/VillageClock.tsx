import type { CSSProperties } from "react";
import { BellRing, Hourglass, Pause } from "lucide-react";
import { useT } from "@/lib/i18n";
import { formatTimerCountdown, type TimerProjection } from "@/lib/timerState";
import "./VillageClock.css";

/** The rim counts down the final minute. No duration or local clock is needed. */
export function VillageClock({ timer, embedded = false }: { timer: TimerProjection; embedded?: boolean }) {
  const t = useT();
  const Status = timer.timerDone ? BellRing : timer.isRunning ? Hourglass : Pause;
  return (
    <div className={`village-clock font-display${embedded ? " village-clock--embedded" : ""}`} data-urgency={timer.timeLeft <= 30 ? "urgent" : undefined}>
      <div className="village-clock__face" role="timer"
        style={{ "--minute": `${Math.min(60, timer.timeLeft) * 6}deg` } as CSSProperties}>
        <Status className="village-clock__status" aria-hidden />
        <span>{formatTimerCountdown(timer.timeLeft)}</span>
        <span className="village-clock__hour" aria-hidden>XII</span>
        {!timer.isRunning && !timer.timerDone && <span className="sr-only">{t("timerPaused")}</span>}
      </div>
      {timer.timerDone && <p>{t(timer.phase === "day" ? "dayTimerEnded" : "tribunalTimerEnded")}</p>}
    </div>
  );
}
