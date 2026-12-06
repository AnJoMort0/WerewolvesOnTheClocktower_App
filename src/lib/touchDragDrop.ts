import type { DragImageTranslateOverrideFn } from "mobile-drag-drop";
import { scrollBehaviourDragImageTranslateOverride } from "mobile-drag-drop/scroll-behaviour";

/**
 * Find only drag sources that the game explicitly enables.
 * Images are draggable by default in browsers, which made role artwork behave
 * like a game action on touch screens. Checking the HTML attribute rather than
 * the DOM `draggable` property excludes that browser default while retaining
 * every drag source shared with the mouse interface.
 */
export function findExplicitDraggableTarget(event: Pick<TouchEvent, "target">): HTMLElement | undefined {
  // holdToDrag invokes this after touchstart dispatch. composedPath() is empty
  // by then, while target still identifies the touched image/card.
  const target = event.target;
  return target instanceof Element
    ? (target.closest('[draggable="true"]') as HTMLElement | null) ?? undefined
    : undefined;
}

/** Stop the browser from starting its own image drag outside a game action. */
export function blockImplicitImageDrag(event: DragEvent): void {
  const target = event.target;
  if (target instanceof HTMLImageElement && !target.closest('[draggable="true"]')) {
    event.preventDefault();
  }
}

/** A long press on a game drag source must not open the browser's image menu. */
export function blockDragSourceContextMenu(event: MouseEvent): void {
  const target = event.target;
  if (target instanceof Element && target.closest('[draggable="true"]')) {
    event.preventDefault();
  }
}
/** The library couples page-image translation to viewport hit coordinates.
 * Root scrolling must move only the image: the held finger stays at the same client point. */
export const scrollTouchDragImage: DragImageTranslateOverrideFn = (event, coordinates, hovered, translate) => {
  const startX = window.scrollX, startY = window.scrollY;
  const image = document.querySelector<HTMLElement>(".dnd-poly-drag-image");
  if (image) { image.style.left = "0px"; image.style.top = "0px"; }
  const root = document.documentElement, overflow = root.style.overflowY;
  // Discover the ordinary document scroll root without changing modal scroll locking.
  // The library retains the element reference; this inline style is restored synchronously.
  if (event && !document.querySelector("[data-modal-backdrop]")) root.style.overflowY = "auto";
  try {
    scrollBehaviourDragImageTranslateOverride(event, coordinates, event ? hovered ?? document.body : hovered, () => {
      translate(0, 0);
      if (image?.isConnected) {
        image.style.left = `${window.scrollX - startX}px`;
        image.style.top = `${window.scrollY - startY}px`;
      }
    });
  } finally { root.style.overflowY = overflow; }
};

/** The polyfill requires an Element, including when a finger leaves the viewport. */
export const findDragDropTarget = (x: number, y: number): Element => document.elementFromPoint(x, y) ?? document.body;
