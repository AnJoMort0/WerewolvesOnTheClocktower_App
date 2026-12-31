import { describe, expect, it } from "vitest";
import { circleLayout, ellipseSeatAngles, seatAngle } from "@/lib/circleLayout";

describe("responsive circle geometry", () => {
  it("reserves measured GM condition/control height and stays compact for fewer seats", () => {
    const ordinary = circleLayout(16, false, 358);
    const size = { width: 80, height: 160 };
    const expanded = circleLayout(16, false, 358, size);
    expect(expanded.height).toBeGreaterThan(ordinary.height);
    expect(expanded.width).toBe(ordinary.width);
    expect(expanded.radiusX).toBeGreaterThan(ordinary.radiusX);

    const small = circleLayout(8, false, 1400, size);
    const medium = circleLayout(12, false, 1400, size);
    const large = circleLayout(16, false, 1400, size);
    expect(small.width).toBeLessThan(medium.width);
    expect(small.width).toBeLessThan(900);
    expect(small.height).toBeLessThan(medium.height);
    expect(large.height).toBeGreaterThan(circleLayout(16, false, 1400).height);

    const wide = circleLayout(16, false, 1400, size);
    const narrower = circleLayout(16, false, 1100, size);
    expect(wide.height).toBeLessThanOrEqual(narrower.height);
  });

  it("reserves center diameter for the embedded timer without overlapping seats", () => {
    const size = { width: 96, height: 100 };
    const withoutTimer = circleLayout(8, false, 1400, size, 0);
    const withTimer = circleLayout(9, false, 1400, size, 168);
    const innerX = withTimer.radiusX * 2 - size.width;
    const innerY = withTimer.radiusY * 2 - size.height;
    expect(innerX).toBeGreaterThanOrEqual(168);
    expect(innerY).toBeGreaterThanOrEqual(168);
    for (let i = 0; i < 9; i++) {
      const cx = Math.abs(withTimer.offsetX(i));
      const cy = Math.abs(withTimer.radiusY * Math.sin(withTimer.angle(i)));
      const dx = Math.max(0, cx - size.width / 2);
      const dy = Math.max(0, cy - size.height / 2);
      expect(Math.max(dx, dy)).toBeGreaterThanOrEqual(168 / 2 + 7);
    }
    expect(withTimer.height).toBeGreaterThanOrEqual(withoutTimer.height);
  });

  it("keeps opposing GM blocks apart at the ends of a dense phone oval, including scrollbar space", () => {
    const size = { width: 80, height: 144 };
    const layout = circleLayout(20, false, 272, size);
    const points = Array.from({ length: 20 }, (_, seat) => ({ x: layout.offsetX(seat), y: layout.radiusY * Math.sin(layout.angle(seat)) }));
    points.forEach((a, i) => points.slice(i + 1).forEach(b => {
      expect(Math.abs(a.x - b.x) >= size.width || Math.abs(a.y - b.y) >= size.height).toBe(true);
    }));
  });
  it.each([7, 8, 9, 12, 15, 20, 24, 25])("keeps measured public labels separate at %i seats", slots => {
    for (const width of [264, 351, 600, 744, 820, 1416, 1920]) {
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
    expect(layout.width).toBeLessThan(320);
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
      expect(point.x).toBeGreaterThanOrEqual(64);
      expect(point.x).toBeLessThanOrEqual(224);
      const next = points[(i + 1) % slots]!;
      expect(Math.hypot(next.x - point.x, next.y - point.y)).toBeGreaterThan(65);
    });
  });

  it("uses horizontal pancake geometry to keep medium desktop GM circles short without overlap", () => {
    for (const seatSize of [{ width: 80, height: 112 }, { width: 80, height: 144 }]) {
      for (const slots of [16, 20]) {
        for (const width of [768, 900, 1024, 1200]) {
          const layout = circleLayout(slots, false, width, seatSize);
          expect(layout.width).toBeLessThanOrEqual(width);
          const points = Array.from({ length: slots }, (_, i) => ({
            x: layout.offsetX(i), y: layout.radiusY * Math.sin(layout.angle(i)),
          }));
          points.forEach((a, i) => points.slice(i + 1).forEach(b => {
            expect(Math.abs(a.x - b.x) >= seatSize.width || Math.abs(a.y - b.y) >= seatSize.height,
              JSON.stringify({ seatSize, slots, width, a, b })).toBe(true);
          }));
        }
      }
    }
    const wide16 = circleLayout(16, false, 1024, { width: 80, height: 112 });
    expect(wide16.height).toBeLessThanOrEqual(420);
    expect(wide16.width).toBeGreaterThanOrEqual(900);
    const medium16 = circleLayout(16, false, 768, { width: 80, height: 112 });
    expect(medium16.height).toBeLessThanOrEqual(500);
    expect(medium16.width).toBe(768);
  });

  it("keeps compact measured circles (lobby and Traveller reveal) non-overlapping and midpoints bounded", () => {
    const size = { width: 68, height: 64 };
    for (const slots of [8, 12, 16, 20, 24]) {
      for (const width of [326, 620]) {
        const layout = circleLayout(slots, true, width, size);
        expect(layout.width).toBeLessThanOrEqual(width);
        const points = Array.from({ length: slots }, (_, i) => ({
          x: layout.offsetX(i), y: layout.radiusY * Math.sin(layout.angle(i)),
        }));
        points.forEach((a, i) => points.slice(i + 1).forEach(b => {
          expect(Math.abs(a.x - b.x) >= size.width || Math.abs(a.y - b.y) >= size.height,
            JSON.stringify({ slots, width, a, b })).toBe(true);
        }));
        for (let i = 0; i < slots; i++) {
          const midX = layout.offsetX(i + 0.5);
          expect(Math.abs(midX)).toBeLessThanOrEqual(layout.radiusX + 0.001);
        }
      }
    }
  });
});
