import { createRoot } from "react-dom/client";
import "./index.css";
import { polyfill } from "mobile-drag-drop";
import "mobile-drag-drop/default.css";
import { getLanConfig, prepareLanStorage } from "@/lib/lanMode";
import { ApplicationBoundary, StartupFailure } from "@/components/ApplicationBoundary";
import { blockDragSourceContextMenu, blockImplicitImageDrag, findExplicitDraggableTarget, findDragDropTarget, scrollTouchDragImage } from "@/lib/touchDragDrop";
import { installPointerDragDrop } from "@/lib/pointerDragDrop";

// Use the same explicit drag sources on touch and mouse. A short hold keeps
// ordinary taps responsive and lets a vertical swipe scroll before drag starts.
polyfill({
  // Touch-enabled desktop browsers can advertise native DnD yet still hand a
  // long press on card artwork to the context menu instead of the game drag.
  forceApply: true,
  holdToDrag: 250,
  dragImageCenterOnTouch: true,
  dragImageTranslateOverride: scrollTouchDragImage,
  elementFromPoint: findDragDropTarget,
  tryFindDraggableTarget: findExplicitDraggableTarget,
});
document.addEventListener("dragstart", blockImplicitImageDrag, true);
document.addEventListener("contextmenu", blockDragSourceContextMenu, true);
const removePointerDragDrop = installPointerDragDrop();
if (import.meta.hot) import.meta.hot.dispose(removePointerDragDrop);

async function mount() {
  const container = document.getElementById("root");
  if (!container) throw new Error("The application mount point is missing.");
  const root = createRoot(container);
  if (getLanConfig() && "serviceWorker" in navigator) {
    // A previous hosted preview on this origin may have left a worker that caches streams.
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      const removed = await Promise.all(registrations.map((registration) => registration.unregister()));
      if (removed.some(Boolean) && navigator.serviceWorker.controller) { window.location.reload(); return; }
    } catch {
      console.warn("Could not check or remove a previous service worker for this LAN session.");
    }
  }
  try {
    const [, { default: App }] = await Promise.all([prepareLanStorage(), import("./App.tsx")]);
    root.render(<ApplicationBoundary><App /></ApplicationBoundary>);
  } catch (error) {
    const missingConfiguration = error instanceof Error
      && error.message === "Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY.";
    console.error(missingConfiguration ? error.message : "Could not initialize the game application.");
    root.render(<StartupFailure />);
  }
}
void mount();

if ("serviceWorker" in navigator && import.meta.env.PROD && !getLanConfig()) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("Failed to register service worker.", error);
    });
  });
}
