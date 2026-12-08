import { useCallback, useEffect, useId, useRef, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useSpring, useTransform, useVelocity } from "framer-motion";
import { getTranslation, type Language } from "@/lib/i18n";
import "./GameModeSelector.css";

type GameMode = "beginner" | "normal" | "advanced";
const MODES: readonly GameMode[] = ["beginner", "normal", "advanced"];
const STEP = 48;
const clamp = (position: number) => Math.max(0, Math.min(2 * STEP, position));
const motionPreference = "(prefers-reduced-motion: reduce)";
const reducedMotionSnapshot = () => window.matchMedia(motionPreference).matches;
const staticMotionSnapshot = () => true;
function subscribeMotionPreference(onChange: () => void) {
  const query = window.matchMedia(motionPreference);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

interface GameModeSelectorProps {
  value: GameMode;
  onChange: (mode: GameMode) => void;
  language: Language;
  beginnerLocked?: boolean;
}

/** Only completed selections reach the GM state; all drag/spring frames stay in Motion values. */
export function GameModeSelector({ value, onChange, language, beginnerLocked = false }: GameModeSelectorProps) {
  const id = useId();
  const ui = getTranslation(language).ui;
  const selected = MODES.indexOf(value);
  const labels = [ui.beginnerMode, ui.normalMode, ui.advancedCharacters];
  const reducedMotion = useSyncExternalStore(subscribeMotionPreference, reducedMotionSnapshot, staticMotionSnapshot);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const handle = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ pointerId: number; startY: number; origin: number } | null>(null);
  const destination = useRef(selected * STEP);
  const y = useMotionValue(selected * STEP);
  const velocity = useVelocity(y);
  const shape = useSpring(1, { stiffness: 500, damping: 24, mass: 0.45 });
  const scaleX = useTransform(shape, stretch => 1 / stretch);
  const highlightY = useSpring(y, { stiffness: 650, damping: 34, mass: 0.65 });
  const highlightScale = useTransform(shape, stretch => 1 + (stretch - 1) * 0.12);
  const unavailable = (mode: GameMode) => beginnerLocked && (mode === "beginner" || value === "beginner");
  const locked = MODES.every(unavailable);

  useMotionValueEvent(velocity, "change", currentVelocity => {
    if (reducedMotion) return;
    const speed = Math.abs(currentVelocity);
    const arriving = !drag.current && Math.abs(destination.current - y.get()) < 15;
    // Stretch in flight, compress on impact, then let the shape spring wobble back.
    shape.set(speed < 60 ? 1 : arriving
      ? 1 - Math.min(0.22, speed / 1900)
      : 1 + Math.min(0.4, speed / 1300));
  });

  const settle = useCallback((index: number) => {
    destination.current = index * STEP;
    if (reducedMotion) {
      y.jump(destination.current);
      highlightY.jump(destination.current);
      shape.jump(1);
      return;
    }
    // Motion starts from the current position/velocity, including interrupted springs.
    animate(y, destination.current, { type: "spring", stiffness: 260, damping: 23, mass: 0.9,
      restDelta: 0.05, restSpeed: 0.5 });
  }, [reducedMotion, y, highlightY, shape]);

  const cancelDrag = useCallback(() => {
    const current = drag.current;
    drag.current = null;
    if (current && handle.current?.hasPointerCapture(current.pointerId)) handle.current.releasePointerCapture(current.pointerId);
    settle(selected);
  }, [selected, settle]);

  useEffect(() => {
    cancelDrag(); // Also reconcile recovery/external changes and live reduced-motion changes.
  }, [cancelDrag, beginnerLocked]);

  useEffect(() => {
    const onBlur = () => { if (drag.current) cancelDrag(); };
    const onVisibility = () => { if (document.hidden) onBlur(); };
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      y.stop();
    };
  }, [cancelDrag, y]);

  function choose(index: number) {
    if (unavailable(MODES[index])) return;
    if (MODES[index] === value) settle(index);
    else onChange(MODES[index]);
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || !event.isPrimary || locked || drag.current) return;
    event.preventDefault();
    inputs.current[selected]?.focus({ preventScroll: true });
    y.stop();
    drag.current = { pointerId: event.pointerId, startY: event.clientY, origin: y.get() };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const position = current.origin + event.clientY - current.startY;
    // Small elastic resistance at the two ends, without permitting an invalid setting.
    y.set(Math.max(-10, Math.min(2 * STEP + 10, clamp(position) + (position - clamp(position)) * 0.15)));
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    moveDrag(event);
    drag.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
    // Snap to the nearest enabled position, including when Beginner Mode is locked.
    const position = clamp(y.get());
    const index = MODES.reduce((nearest, mode, candidate) => unavailable(mode) ? nearest
      : Math.abs(candidate * STEP - position) < Math.abs(nearest * STEP - position) ? candidate : nearest, selected);
    choose(index);
    inputs.current[index]?.focus({ preventScroll: true });
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key === "Escape" && drag.current) {
      event.preventDefault();
      cancelDrag();
    }
  }

  return (
    <fieldset className="game-mode-selector min-w-0 rounded-xl border border-border bg-card/70 p-3" onKeyDown={handleKey}>
      <legend className="sr-only">{ui.gameMode}</legend>
      <div aria-hidden="true" className="mb-2 font-display text-xs tracking-widest uppercase text-muted-foreground">{ui.gameMode}</div>
      <div className="game-mode-options relative isolate" data-mode={value}>
        <div aria-hidden="true" className="game-mode-track" />
        <motion.div aria-hidden="true" className="game-mode-highlight" style={{ y: reducedMotion ? y : highlightY, scaleY: reducedMotion ? 1 : highlightScale }} />
        {MODES.map((mode, index) => (
          <label key={mode} className="game-mode-option relative flex items-center rounded-xl pr-3 font-display text-xs sm:text-sm" data-disabled={unavailable(mode)}>
            <input ref={node => { inputs.current[index] = node; }} type="radio" name={id} value={mode} data-game-mode={mode}
              className="peer sr-only" checked={value === mode} disabled={unavailable(mode)} onChange={() => choose(index)} />
            <span aria-hidden="true" className="game-mode-position" />
            <span className="game-mode-label">{labels[index]}</span>
            <span aria-hidden="true" className="game-mode-focus pointer-events-none absolute inset-0 rounded-xl" />
          </label>
        ))}
        <motion.button ref={handle} type="button" tabIndex={-1} disabled={locked}
          aria-label={`${ui.gameMode}: ${labels[selected]}. ${ui.gameModeDragHint}`}
          className="game-mode-handle absolute left-0 top-0 z-10 flex items-center justify-center"
          style={{ y }} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={finishDrag}
          onPointerCancel={cancelDrag} onLostPointerCapture={() => { if (drag.current) cancelDrag(); }}
          onKeyDown={event => {
            const direction = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1
              : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 0;
            if (!direction) return;
            event.preventDefault();
            for (let step = 1; step <= 3; step++) {
              const index = (selected + direction * step + 3) % 3;
              if (!unavailable(MODES[index])) { choose(index); inputs.current[index]?.focus(); break; }
            }
          }}>
          <motion.span aria-hidden="true" className="game-mode-ball block rounded-full" style={{ scaleY: reducedMotion ? 1 : shape, scaleX: reducedMotion ? 1 : scaleX }} />
        </motion.button>
      </div>
    </fieldset>
  );
}
