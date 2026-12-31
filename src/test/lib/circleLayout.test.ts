import { describe, expect, it } from "vitest";
import { circleLayout, ellipseSeatAngles, seatAngle } from "@/lib/circleLayout";

describe("responsive circle geometry", () => {
  it("reserves measured GM condition/control height and preserves desktop spacing where it fits", () => {
    const ordinary = circleLayout(16, false, 358);
    const size = { width: 80, height: 160 };
    const expanded = circleLayout(16, false, 358, size);
    expect(expanded.height).toBeGreaterThan(ordinary.height);
    expect(expanded.width).toBe(ordinary.width);
    expect(expanded.radiusX).toBeGreaterThan(ordinary.radiusX);
    expect(circleLayout(8, false, 1400, size)).toEqual(expect.objectContaining({ height: circleLayout(8, false, 1400).height }));
    expect(circleLayout(16, false, 1400, size).height).toBeGreaterThan(circleLayout(16, false, 1400).height);
    const wide = circleLayout(16, false, 1400, size);
    const narrower = circleLayout(16, false, 1100, size);
    expect(wide.width).toBe(1400);
    expect(wide.radiusX).toBeGreaterThan(narrower.radiusX);
    expect(wide.height).toBeLessThanOrEqual(narrower.height);
  });

  it("keeps opposing GM blocks apart at the ends of a dense phone oval, including scrollbar space", () => {
    const size = { width: 80, height: 144 };
    const layout = circleLayout(20, false, 272, size);
    const points = Array.from({ length: 20 }, (_, seat) => ({ x: layout.radiusX * Math.cos(layout.angle(seat)), y: layout.radiusY * Math.sin(layout.angle(seat)) }));
    points.forEach((a, i) => points.slice(i + 1).forEach(b => {
      expect(Math.abs(a.x - b.x) >= size.width || Math.abs(a.y - b.y) >= size.height).toBe(true);
    }));
  });
  it.each([9, 15, 24, 25])("keeps measured public labels separate at %i seats", slots => {
    for (const width of [264, 351, 600, 744, 820, 1416]) {
      const size = { width: slots <= 16 && width >= 600 ? 132 : 96, height: 138 };
      const layout = circleLayout(slots, false, width, size);
      const points = Array.from({ length: slots }, (_, i) => ({
        x: layout.offsetX(i), y: layout.radiusY * Math.sin(layout.angle(i)),
      }));
      expect(layout.height).toBeLessThan(3000);
      points.forEach((a, i) => points.slice(i + 1).forEach(b => {
        expect(Math.abs(a.x - b.x) >= size.width || Math.abs(a.y - b.y) >= size.height,
          JSON.stringify({ width, a, b })).toBe(true);
      }));
    }
  });

  it("avoids vertical cliff explosions across 24-seat desktop widths", () => {
    const size = { width: 96, height: 138 };
    for (let width = 700; width <= 1500; width += 10) {
      const layout = circleLayout(24, false, width, size);
      expect(layout.height, `width=${width}`).toBeLessThan(2400);
      const points = Array.from({ length: 24 }, (_, i) => ({
        x: layout.offsetX(i), y: layout.radiusY * Math.sin(layout.angle(i)),
      }));
      points.forEach((a, i) => points.slice(i + 1).forEach(b => {
        expect(Math.abs(a.x - b.x) >= size.width || Math.abs(a.y - b.y) >= size.height,
          JSON.stringify({ width, a, b })).toBe(true);
      }));
    }
  });

  it("retains compact desktop dimensions and starts at the Narrator, progressing left", () => {
    const layout = circleLayout(8, true, 1200);
    expect(layout.width).toBeCloseTo(431.72);
    expect(layout.angle(0)).toBeCloseTo(Math.PI / 2);
    expect(layout.angle(2)).toBeCloseTo(Math.PI);
  });

  it.each([3, 4, 7, 8, 24, 32])("keeps %i seat identities in the same circular order on every shape", slots => {
    for (const angle of [circleLayout(slots, false, 288).angle, circleLayout(slots, true, 1400).angle,
      ellipseSeatAngles(slots, 115, 400), (seat: number) => seatAngle(seat, slots)]) {
      expect(angle(0)).toBeCloseTo(Math.PI / 2);
      expect(Math.cos(angle(1))).toBeLessThan(0);
      expect(Math.cos(angle(slots - 1))).toBeGreaterThan(0);
      for (let seat = 0; seat < slots - 1; seat++) {
        expect(angle(seat + 0.5)).toBeGreaterThan(angle(seat));
        expect(angle(seat + 0.5)).toBeLessThan(angle(seat + 1));
      }
      expect(angle(slots - 0.5)).toBeGreaterThan(angle(slots - 1));
      expect(angle(slots)).toBeCloseTo(angle(0));
    }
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
