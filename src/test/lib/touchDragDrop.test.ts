import { describe, expect, it, vi } from "vitest";
import { scrollBehaviourDragImageTranslateOverride } from "mobile-drag-drop/scroll-behaviour";
import { blockDragSourceContextMenu, blockImplicitImageDrag, findExplicitDraggableTarget, findDragDropTarget, scrollTouchDragImage } from "@/lib/touchDragDrop";

vi.mock("mobile-drag-drop/scroll-behaviour", () => ({ scrollBehaviourDragImageTranslateOverride: vi.fn() }));

describe("touch drag-and-drop", () => {
  it("keeps hit coordinates under the held finger while root scrolling moves only the drag image", () => {
    const image = document.createElement("div"); image.className = "dnd-poly-drag-image"; document.body.append(image);
    vi.spyOn(window, "scrollY", "get").mockReturnValue(600);
    vi.mocked(scrollBehaviourDragImageTranslateOverride).mockImplementationOnce((_event, _point, _target, translate) => {
      vi.spyOn(window, "scrollY", "get").mockReturnValue(400);
      translate(0, -200);
    });
    const translate = vi.fn();
    scrollTouchDragImage(new TouchEvent("touchmove"), { x: 100, y: 8 }, document.body, translate);
    expect(translate).toHaveBeenCalledExactlyOnceWith(0, 0);
    expect(image.style.top).toBe("-200px");
    expect(document.documentElement.style.overflowY).toBe("");
    image.remove(); vi.restoreAllMocks();
  });
  it("returns a safe drop target when the held pointer leaves the viewport", () => {
    Object.defineProperty(document, "elementFromPoint", { configurable: true, value: vi.fn(() => null) });
    expect(findDragDropTarget(10, -20)).toBe(document.body);
    Reflect.deleteProperty(document, "elementFromPoint");
  });
  it("does not treat the browser's default draggable image as a game drag source", () => {
    const container = document.createElement("div");
    const image = document.createElement("img");
    container.append(image);

    expect(image.draggable).toBe(true);
    expect(findExplicitDraggableTarget({ target: image })).toBeUndefined();
  });

  it("uses the nearest explicitly draggable game element", () => {
    const dragSource = document.createElement("div");
    dragSource.draggable = true;
    const image = document.createElement("img");
    dragSource.append(image);

    expect(findExplicitDraggableTarget({ target: image })).toBe(dragSource);
  });

  it("blocks native mouse dragging for a standalone image", () => {
    const image = document.createElement("img");
    const preventDefault = vi.fn();

    blockImplicitImageDrag({ target: image, preventDefault } as unknown as DragEvent);

    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it("keeps image gestures available to an explicitly draggable parent", () => {
    const dragSource = document.createElement("div");
    dragSource.draggable = true;
    const image = document.createElement("img");
    dragSource.append(image);
    const preventDefault = vi.fn();

    blockImplicitImageDrag({ target: image, preventDefault } as unknown as DragEvent);

    expect(preventDefault).not.toHaveBeenCalled();
  });

  it("suppresses the long-press menu only on an enabled drag source", () => {
    const dragSource = document.createElement("div");
    dragSource.draggable = true;
    const image = document.createElement("img");
    dragSource.append(image);
    const preventDefault = vi.fn();

    blockDragSourceContextMenu({ target: image, preventDefault } as unknown as MouseEvent);
    expect(preventDefault).toHaveBeenCalledOnce();

    preventDefault.mockClear();
    blockDragSourceContextMenu({ target: document.createElement("img"), preventDefault } as unknown as MouseEvent);
    expect(preventDefault).not.toHaveBeenCalled();
  });
});
