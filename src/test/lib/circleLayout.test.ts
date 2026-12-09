import { describe, expect, it } from "vitest";
import { circleLayout, ellipseSeatAngles, seatAngle } from "@/lib/circleLayout";

describe("responsive circle geometry", () => {
  it("retains desktop dimensions and starts at the Narrator, progressing left", () => {
    const layout = circleLayout(8, true, 1200);
    expect(layout.width).toBeCloseTo(597.6);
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
