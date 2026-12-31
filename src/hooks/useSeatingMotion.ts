import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";

/** Animate retained players from their previous coordinates, even after React moves a node. */
export function useSeatingMotion(container: RefObject<HTMLElement>, dragging: boolean, layoutKey?: number) {
  const positions = useRef(new Map<string, { x: number; y: number }>());
  const animations = useRef(new Map<string, Animation>());
  const previousLayoutKey = useRef(layoutKey);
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
    const layoutChanged = previousLayoutKey.current !== layoutKey;
    previousLayoutKey.current = layoutKey;
    const next = new Map<string, { x: number; y: number }>();
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Read resolved coordinates and in-flight offsets before changing animations.
    // Responsive seats author left as calc(...), which parseFloat cannot resolve.
    const updates = Array.from(container.current?.querySelectorAll<HTMLElement>("[data-seated-player]") ?? []).map(node => {
      const id = node.dataset.seatedPlayer!;
      const style = getComputedStyle(node);
      const position = { x: parseFloat(style.left), y: parseFloat(style.top) };
      if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) return null;
      next.set(id, position);
      const previous = positions.current.get(id);
      const moved = previous && (previous.x !== position.x || previous.y !== position.y);
      const running = moved && animations.current.get(id)?.playState === "running";
      const offset = running ? style.translate.split(" ").map(parseFloat) : [];
      return { id, node, moved, dx: previous ? previous.x - position.x + (Number.isFinite(offset[0]) ? offset[0] : 0) : 0,
        dy: previous ? previous.y - position.y + (Number.isFinite(offset[1]) ? offset[1] : 0) : 0 };
    });
    positions.current = next;
    animations.current.forEach((animation, id) => {
      if (!next.has(id)) { animation.cancel(); animations.current.delete(id); }
    });
    if (dragging || reduceMotion || layoutChanged) { cancel(); return; }
    updates.forEach(update => {
      if (!update) return;
      const { id, node, moved, dx, dy } = update;
      if (!moved || !node.animate) return;
      animations.current.get(id)?.cancel();
      if (!Number.isFinite(dx) || !Number.isFinite(dy) || (!dx && !dy)) return;
      animations.current.set(id, node.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], {
        duration: 200, easing: "cubic-bezier(0, 0, 0.2, 1)",
      }));
    });
  });

  return cancel;
}
