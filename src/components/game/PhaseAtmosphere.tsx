import type { ReactNode } from "react";
import type { TimerPhaseState } from "@/lib/timerState";
import { publicAtmosphere, type Notice } from "@/lib/chronicle";
import { cn } from "@/lib/utils";

/** Presentation only: callers supply their existing public phase projection. */
export function PhaseAtmosphere({ phase, cycle, entries = [], emphasis = "character", className, children }: {
  phase: TimerPhaseState["phase"] | null | undefined;
  cycle?: number;
  entries?: readonly Notice[];
  emphasis?: "character" | "public";
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("phase-atmosphere", className)} data-phase={phase ?? undefined} data-atmosphere={emphasis}
    data-public-mood={publicAtmosphere(entries, phase, cycle)}>
    <div className="phase-atmosphere__sky" aria-hidden="true">
      <span data-phase-layer="night" />
      <span data-phase-layer="day" />
      <span data-phase-layer="tribunal" />
    </div>
    {children}
  </div>;
}
