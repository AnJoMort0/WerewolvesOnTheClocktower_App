import type { ReactNode } from "react";
import type { TimerPhaseState } from "@/lib/timerState";
import { cn } from "@/lib/utils";

/** Presentation only: callers supply their existing public phase projection. */
export function PhaseAtmosphere({ phase, emphasis = "character", className, children }: {
  phase: TimerPhaseState["phase"] | null | undefined;
  emphasis?: "character" | "public";
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("phase-atmosphere", className)} data-phase={phase ?? undefined} data-atmosphere={emphasis}>
    <div className="phase-atmosphere__sky" aria-hidden="true">
      <span data-phase-layer="night" />
      <span data-phase-layer="day" />
      <span data-phase-layer="tribunal" />
    </div>
    {children}
  </div>;
}
