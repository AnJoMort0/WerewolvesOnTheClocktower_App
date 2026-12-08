import { describe, expect, it } from "vitest";
import { circleLayout } from "@/lib/circleLayout";

describe("responsive circle geometry", () => {
  it("retains desktop dimensions and clockwise seat order from the top", () => {
    const layout = circleLayout(8, true, 1200);
    expect(layout.width).toBeCloseTo(597.6);
    expect(layout.angle(0)).toBeCloseTo(-Math.PI / 2);
    expect(layout.angle(2)).toBeCloseTo(0);
  });

  it.each([8, 9, 24])("fits %i seats into a phone while keeping neighbouring targets apart", slots => {
    const layout = circleLayout(slots, false, 288);
    expect(layout.width).toBe(288);
    const points = Array.from({ length: slots }, (_, i) => ({
      x: layout.width / 2 + layout.radiusX * Math.cos(layout.angle(i)),
      y: layout.height / 2 + layout.radiusY * Math.sin(layout.angle(i)),
    }));
    points.forEach((point, i) => {
      expect(point.x).toBeGreaterThanOrEqual(70);
      expect(point.x).toBeLessThanOrEqual(218);
      const next = points[(i + 1) % slots]!;
      expect(Math.hypot(next.x - point.x, next.y - point.y)).toBeGreaterThan(65);
    });
  });
});
