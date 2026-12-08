import { useCallback, useEffect, useRef, useState } from "react";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";

const HOLD_MS = 1800;

/** A local disclosure gesture. Gameplay sessions continue independently of this control. */
export function HoldToRevealButton({ label, onReveal }: { label: string; onReveal: () => void }) {
  const [holding, setHolding] = useState(false);
  const fill = useRef<HTMLSpanElement>(null);
  const frame = useRef<number | null>(null);
  const gesture = useRef<{ pointerId: number; x: number; y: number } | { key: string } | null>(null);

  const cancel = useCallback(() => {
    gesture.current = null;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    if (fill.current) fill.current.style.transform = "scaleX(0)";
    setHolding(false);
  }, []);

  const start = () => {
    const started = performance.now();
    let previous = started;
    setHolding(true);
    const tick = (now: number) => {
      // Never finish a hold after a suspended/blocked browser resumes.
      if (!gesture.current || now - previous > 250 || document.visibilityState === "hidden") {
        cancel();
        return;
      }
      previous = now;
      const progress = Math.min((now - started) / HOLD_MS, 1);
      if (fill.current) fill.current.style.transform = `scaleX(${progress})`;
      if (progress === 1) {
        cancel();
        onReveal();
      } else frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    const visibility = () => { if (document.visibilityState === "hidden") cancel(); };
    // Capture also catches another finger, scrolling an ancestor, and releases outside the button.
    document.addEventListener("pointerdown", cancel, true);
    document.addEventListener("pointerup", cancel, true);
    document.addEventListener("pointercancel", cancel, true);
    document.addEventListener("scroll", cancel, true);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", cancel);
    window.addEventListener("resize", cancel);
    window.addEventListener("wheel", cancel, { passive: true });
    return () => {
      cancel();
      document.removeEventListener("pointerdown", cancel, true);
      document.removeEventListener("pointerup", cancel, true);
      document.removeEventListener("pointercancel", cancel, true);
      document.removeEventListener("scroll", cancel, true);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("resize", cancel);
      window.removeEventListener("wheel", cancel);
    };
  }, [cancel]);

  return <Button type="button" variant="secondary" data-hold-reveal data-holding={holding}
    className={`relative h-auto min-h-11 w-full touch-manipulation select-none overflow-hidden whitespace-normal py-3 font-display tracking-wider transition-transform motion-reduce:transition-none ${holding ? "motion-safe:scale-[1.03]" : ""}`}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      gesture.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      start();
    }}
    onPointerMove={event => {
      const active = gesture.current;
      if (active && "pointerId" in active && (active.pointerId !== event.pointerId
        || Math.hypot(event.clientX - active.x, event.clientY - active.y) > 10)) cancel();
    }}
    onPointerLeave={cancel} onLostPointerCapture={cancel} onBlur={cancel}
    onContextMenu={event => event.preventDefault()}
    onKeyDown={event => {
      if (event.key !== " " && event.key !== "Enter") { cancel(); return; }
      event.preventDefault();
      if (event.repeat || gesture.current) return;
      gesture.current = { key: event.key };
      start();
    }}
    onKeyUp={cancel}
    onClick={event => event.preventDefault()}>
    <span ref={fill} aria-hidden="true" className="pointer-events-none absolute inset-0 origin-left bg-primary/25" style={{ transform: "scaleX(0)" }} />
    <span className="relative flex items-center justify-center gap-2"><Eye aria-hidden="true" className="h-4 w-4 shrink-0" />{label}</span>
  </Button>;
}
