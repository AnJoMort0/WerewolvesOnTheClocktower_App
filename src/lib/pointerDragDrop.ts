import { findExplicitDraggableTarget } from "./touchDragDrop";

/** Native desktop DnD suppresses wheel/trackpad scrolling. Keep the existing
 * DragEvent contract while the pointer owns the gesture; touch retains its hold polyfill. */
export function installPointerDragDrop(): () => void {
  let pending: { source: HTMLElement; id: number; x: number; y: number } | null = null;
  let active: { source: HTMLElement; data: DataTransfer; image: HTMLElement; target: Element | null } | null = null;
  let x = 0, y = 0, frame = 0, suppressClick = false;
  const emit = (target: Element, type: string) => target.dispatchEvent(new DragEvent(type, {
    bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: active?.data,
  }));
  const locate = () => {
    if (!active) return;
    const target = document.elementFromPoint(x, y);
    if (target !== active.target) {
      if (active.target) emit(active.target, "dragleave");
      active.target = target;
      if (target) emit(target, "dragenter");
    }
    if (target) emit(target, "dragover");
  };
  const tick = () => {
    if (!active) return;
    if (!active.source.isConnected) { finish(false); return; }
    active.image.style.transform = `translate(${x + 12}px, ${y + 12}px)`;
    const edge = 48;
    const delta = y < edge ? -Math.ceil((edge - y) / 5) : y > innerHeight - edge ? Math.ceil((y - innerHeight + edge) / 5) : 0;
    if (delta) window.scrollBy(0, delta);
    locate();
    frame = requestAnimationFrame(tick);
  };
  const finish = (drop: boolean) => {
    pending = null;
    if (!active) return;
    cancelAnimationFrame(frame);
    locate();
    if (drop && active.target && !emit(active.target, "dragover")) emit(active.target, "drop");
    if (active.target) emit(active.target, "dragleave");
    emit(active.source, "dragend");
    active.image.remove(); active = null;
    // The pointer release may synthesize a click on the source/target.
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
  };
  const down = (event: PointerEvent) => {
    if (event.pointerType === "touch" || event.button !== 0) return;
    const source = findExplicitDraggableTarget(event);
    if (!source) return;
    const control = event.target instanceof Element ? event.target.closest("button,input,select,textarea,a,[role=checkbox]") : null;
    // Seat buttons are also drag handles; nested script/usage controls are ordinary controls.
    if (control && control !== source && !control.hasAttribute("data-drag-handle")) return;
    pending = { source, id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const move = (event: PointerEvent) => {
    if (!pending || pending.id !== event.pointerId) return;
    x = event.clientX; y = event.clientY;
    if (!pending.source.isConnected) { finish(false); return; }
    if (!active) {
      if (Math.hypot(x - pending.x, y - pending.y) < 7) return;
      const image = pending.source.cloneNode(true) as HTMLElement;
      image.removeAttribute("id"); image.querySelectorAll("[id]").forEach(e => e.removeAttribute("id"));
      image.setAttribute("aria-hidden", "true"); image.setAttribute("inert", "");
      image.classList.add("pointer-drag-image");
      image.style.width = `${Math.min(pending.source.getBoundingClientRect().width, 320)}px`;
      active = { source: pending.source, data: new DataTransfer(), image, target: null };
      if (!emit(active.source, "dragstart")) { active = null; pending = null; return; }
      document.body.append(image);
      window.getSelection()?.removeAllRanges();
      frame = requestAnimationFrame(tick);
    }
    event.preventDefault();
    locate();
  };
  const up = (event: PointerEvent) => { if (pending?.id === event.pointerId) { x = event.clientX; y = event.clientY; finish(true); } };
  const cancel = () => finish(false);
  const visibility = () => { if (document.hidden) cancel(); };
  const key = (event: KeyboardEvent) => { if (event.key === "Escape" && active) { event.preventDefault(); cancel(); } };
  const native = (event: DragEvent) => { if (event.isTrusted && pending) event.preventDefault(); };
  const click = (event: MouseEvent) => { if (suppressClick) { event.preventDefault(); event.stopImmediatePropagation(); } };
  document.addEventListener("pointerdown", down);
  document.addEventListener("pointermove", move, { passive: false });
  document.addEventListener("pointerup", up);
  document.addEventListener("pointercancel", cancel);
  document.addEventListener("keydown", key);
  document.addEventListener("dragstart", native, true);
  document.addEventListener("click", click, true);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("blur", cancel);
  return () => {
    cancel();
    document.removeEventListener("pointerdown", down);
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerup", up);
    document.removeEventListener("pointercancel", cancel);
    document.removeEventListener("keydown", key);
    document.removeEventListener("dragstart", native, true);
    document.removeEventListener("click", click, true);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("blur", cancel);
  };
}
