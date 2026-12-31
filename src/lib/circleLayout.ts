/** Zero-based seats start nearest the Narrator, then travel left, over the top and right. */
export function seatAngle(seat: number, slots: number) {
  const fraction = ((seat / Math.max(slots, 1)) % 1 + 1) % 1;
  return Math.PI / 2 + fraction * 2 * Math.PI;
}

/** Equal arc spacing, including fractional seats for insertion targets on narrow ellipses. */
export function ellipseSeatAngles(slots: number, radiusX: number, radiusY: number) {
  const arc = [0];
  for (let i = 1; i <= 360; i++) {
    const a = seatAngle(i - 1, 360);
    const b = seatAngle(i, 360);
    arc.push(arc[i - 1]! + Math.hypot(radiusX * (Math.cos(b) - Math.cos(a)), radiusY * (Math.sin(b) - Math.sin(a))));
  }
  return (seat: number) => {
    const fraction = ((seat / Math.max(slots, 1)) % 1 + 1) % 1;
    const distance = fraction * arc[360]!;
    const end = Math.max(1, arc.findIndex(value => value >= distance));
    return Math.PI / 2 + (end - 1 + (distance - arc[end - 1]!) / (arc[end]! - arc[end - 1]!)) * Math.PI / 180;
  };
}

/** Anisotropic p=4 superellipse sampler packed by seat-box-normalized arc length. */
function buildPancakeCurve(slots: number, rx: number, ry: number, weightX: number, weightY: number, clampMinX: number) {
  const N = 360;
  const xs = new Float64Array(N + 1);
  const ys = new Float64Array(N + 1);
  const arc = new Float64Array(N + 1);
  for (let i = 0; i <= N; i++) {
    const t = Math.PI / 2 + (i / N) * 2 * Math.PI;
    const c = Math.cos(t), s = Math.sin(t);
    const x = rx * Math.sign(c) * Math.sqrt(Math.abs(c));
    const y = ry * Math.sign(s) * Math.sqrt(Math.abs(s));
    xs[i] = x;
    ys[i] = y;
    if (i > 0) {
      arc[i] = arc[i - 1]! + Math.hypot((x - xs[i - 1]!) / weightX, (y - ys[i - 1]!) / weightY);
    }
  }
  const totalArc = arc[N]!;
  const sample = (seat: number) => {
    const frac = ((seat / Math.max(slots, 1)) % 1 + 1) % 1;
    const dist = frac * totalArc;
    let lo = 0, hi = N;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (arc[mid]! < dist) lo = mid;
      else hi = mid;
    }
    const seg = arc[hi]! - arc[lo]!;
    const u = seg > 0 ? (dist - arc[lo]!) / seg : 0;
    return {
      x: xs[lo]! + u * (xs[hi]! - xs[lo]!),
      y: ys[lo]! + u * (ys[hi]! - ys[lo]!),
      leftHalf: frac <= 0.5,
    };
  };
  const angle = (seat: number) => {
    if (seat === 0) return Math.PI / 2;
    const { y, leftHalf } = sample(seat);
    const s = Math.max(-1, Math.min(1, ry > 0 ? y / ry : 1));
    return leftHalf ? Math.PI - Math.asin(s) : 2 * Math.PI + Math.asin(s);
  };
  const offsetX = (seat: number) => {
    const { x } = sample(seat);
    // Mirrored integer seats at the same height need half a label each. Keep
    // the Narrator, directly opposite seat, and fractional insertion midpoints un-clamped.
    if (clampMinX > 0 && Number.isInteger(seat) && seat !== 0 && seat !== slots / 2) {
      const clamped = Math.min(rx, clampMinX);
      return Math.sign(x) * Math.max(clamped, Math.abs(x));
    }
    return x;
  };
  return { angle, offsetX };
}

/** Presentation geometry only. Seat identities and neighbour order never change. */
export function circleLayout(slots: number, compact: boolean, availableWidth?: number, seatSize?: { width: number; height: number }, minCenterDiameter = 0) {
  const scale = compact ? 0.65 : 1;
  // Tighter spacing for fewer players; smoothly relax as seat count grows.
  const gap = seatSize
    ? (compact ? 2 : Math.min(8, Math.max(2, Math.round((slots - 4) * 0.5))))
    : 8;
  const base = Math.min(185, 36 + slots * 8);
  const aspect = 1.2 + Math.min(0.45, Math.max(0, slots - 8) * 0.04);
  const naturalX = Math.min(340, base * aspect) * scale;
  const edgeSpace = seatSize ? Math.max(72, seatSize.width + 8) : 128;
  const maxWidth = availableWidth ?? Infinity;
  const safeCenterDiameter = availableWidth !== undefined
    ? Math.min(minCenterDiameter, Math.max(0, availableWidth - edgeSpace - (seatSize?.width ?? 88) - 12))
    : minCenterDiameter;
  const minCenterX = safeCenterDiameter > 0 ? (safeCenterDiameter + (seatSize?.width ?? 88) + 16) / 2 : 0;
  const minCenterY = safeCenterDiameter > 0 ? (safeCenterDiameter + (seatSize?.height ?? 92) + 32) / 2 : 0;
  const maxRadiusX = Math.max(1, (maxWidth - edgeSpace) / 2);

  if (!seatSize) {
    const baseRadiusY = Math.max(Math.min(185, base * 0.78) * scale, minCenterY);
    const radiusX = Math.min(maxRadiusX, Math.max(naturalX, minCenterX));
    const width = Math.min(maxWidth, Math.ceil(radiusX * 2 + edgeSpace));
    const narrow = width < 600 && radiusX < naturalX;
    const radiusY = narrow ? Math.max(baseRadiusY, slots * 88 / 4) : baseRadiusY;
    const angle = narrow ? ellipseSeatAngles(slots, radiusX, radiusY) : (seat: number) => seatAngle(seat, slots);
    return {
      width,
      height: Math.ceil(radiusY * 2 + 128),
      radiusX,
      radiusY,
      angle,
      offsetX: (seat: number) => radiusX * Math.cos(angle(seat)),
    };
  }

  const reqW = seatSize.width + gap;
  const reqH = seatSize.height + gap;
  const centerClearRadius = safeCenterDiameter > 0 ? safeCenterDiameter / 2 + 8 : 0;
  const centerPad = compact ? 16 : 20 + Math.min(28, Math.max(0, slots - 6) * 3);
  const minRy = Math.max(Math.ceil(seatSize.height / 2 + centerPad), Math.ceil(minCenterY));
  const clampMinX = (seatSize.width + Math.max(4, gap)) / 2;

  const isValid = (rx: number, ry: number) => {
    if (slots <= 1) return true;
    const { angle, offsetX } = buildPancakeCurve(slots, rx, ry, reqW, reqH, clampMinX);
    const xs = new Float64Array(slots);
    const ys = new Float64Array(slots);
    for (let i = 0; i < slots; i++) {
      const x = offsetX(i);
      const y = ry * Math.sin(angle(i));
      xs[i] = x;
      ys[i] = y;
      if (centerClearRadius > 0) {
        const dx = Math.max(0, Math.abs(x) - seatSize.width / 2);
        const dy = Math.max(0, Math.abs(y) - seatSize.height / 2);
        if (Math.max(dx, dy) < centerClearRadius) return false;
      }
    }
    for (let i = 0; i < slots; i++) {
      for (let j = i + 1; j < slots; j++) {
        if (Math.abs(xs[i]! - xs[j]!) < reqW && Math.abs(ys[i]! - ys[j]!) < reqH) return false;
      }
    }
    return true;
  };

  const maxUsefulRx = Math.max(minCenterX, Math.ceil((slots * reqW) / 2) + seatSize.width);
  const searchMaxRx = Math.min(maxRadiusX, maxUsefulRx);
  const minRx = Math.min(searchMaxRx, Math.max(clampMinX, minCenterX, 1));

  // Scan upward from minRy in small steps so brief corner-transition dips never skip a shorter pancake.
  const findMinRy = (rx: number) => {
    if (isValid(rx, minRy)) return minRy;
    const step = Math.max(6, Math.round(reqH / 12));
    const maxRy = Math.max(minRy + 16, Math.ceil(slots * reqH));
    let ry = minRy + step;
    while (ry < maxRy && !isValid(rx, ry)) ry += step;
    let lo = Math.max(minRy, ry - step), hi = ry;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (isValid(rx, mid)) hi = mid;
      else lo = mid;
    }
    return hi;
  };

  const radiusY = findMinRy(searchMaxRx);
  let radiusX = searchMaxRx;
  // Only shrink width when the flattest pancake height is already achieved.
  if (radiusY === minRy && minRx < searchMaxRx) {
    let lo = minRx, hi = searchMaxRx;
    while (hi - lo > 4) {
      const mid = Math.round((lo + hi) / 2);
      if (isValid(mid, radiusY)) hi = mid;
      else lo = mid;
    }
    radiusX = hi;
  }

  const width = Math.min(maxWidth, Math.ceil(radiusX * 2 + edgeSpace));
  const { angle, offsetX } = buildPancakeCurve(slots, radiusX, radiusY, reqW, reqH, clampMinX);
  return {
    width,
    height: Math.ceil(radiusY * 2 + seatSize.height + 16),
    radiusX,
    radiusY,
    angle,
    offsetX,
  };
}
