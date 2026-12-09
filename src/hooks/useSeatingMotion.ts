import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";

/** Animate retained players from their previous coordinates, even after React moves a node. */
export function useSeatingMotion(container: RefObject<HTMLElement>, dragging: boolean) {
  const positions = useRef(new Map<string, { x: number; y: number }>());
  const animations = useRef(new Map<string, Animation>());
  const cancel = useCallback(() => {
    animations.current.forEach(animation => animation.cancel());
    animations.current.clear();
  }, []);

  useEffect(() => {
    const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const changed = () => { if (preference?.matches) cancel(); };
    preference?.addEventListener("change", changed);
    return () => { preference?.removeEventListener("change", changed); cancel(); };
  }, [cancel]);

  useLayoutEffect(() => {
    const next = new Map<string, { x: number; y: number }>();
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Read all in-flight offsets before changing animations. Ordinary updates only
    // read authored coordinates, with no per-player layout measurements.
    const updates = Array.from(container.current?.querySelectorAll<HTMLElement>("[data-seated-player]") ?? []).map(node => {
      const id = node.dataset.seatedPlayer!;
      const position = { x: parseFloat(node.style.left), y: parseFloat(node.style.top) };
      next.set(id, position);
      const previous = positions.current.get(id);
      const moved = previous && (previous.x !== position.x || previous.y !== position.y);
      const running = moved && animations.current.get(id)?.playState === "running";
      const offset = running ? getComputedStyle(node).translate.split(" ").map(parseFloat) : [];
      return { id, node, moved, dx: previous ? previous.x - position.x + (offset[0] || 0) : 0,
        dy: previous ? previous.y - position.y + (offset[1] || 0) : 0 };
    });
    positions.current = next;
    animations.current.forEach((animation, id) => {
      if (!next.has(id)) { animation.cancel(); animations.current.delete(id); }
    });
    if (dragging || reduceMotion) { cancel(); return; }
    updates.forEach(({ id, node, moved, dx, dy }) => {
      if (!moved || !node.animate) return;
      animations.current.get(id)?.cancel();
      if (!dx && !dy) return;
      animations.current.set(id, node.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], {
        duration: 200, easing: "cubic-bezier(0, 0, 0.2, 1)",
      }));
    });
  });

  return cancel;
}
