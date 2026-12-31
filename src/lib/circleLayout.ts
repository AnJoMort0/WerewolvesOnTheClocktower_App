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

/** Presentation geometry only. Seat identities and neighbour order never change. */
export function circleLayout(slots: number, compact: boolean, availableWidth?: number, seatSize?: { width: number; height: number }, minCenterDiameter = 0) {
  const scale = compact ? 0.65 : 1;
  // Tighter spacing for fewer players; smoothly relax as seat count grows.
  const gap = seatSize ? Math.min(8, Math.max(2, Math.round((slots - 4) * 0.5))) : 8;
  const base = Math.min(185, 36 + slots * 8);
  const aspect = 1.2 + Math.min(0.45, Math.max(0, slots - 8) * 0.04);
  const naturalX = Math.min(340, base * aspect) * scale;
  const edgeSpace = seatSize ? Math.max(72, seatSize.width + 8) : 128;
  const maxWidth = availableWidth ?? Infinity;
  const safeCenterDiameter = availableWidth !== undefined
    ? Math.min(minCenterDiameter, Math.max(0, availableWidth - edgeSpace - (seatSize?.width ?? 88) - 12))
    : minCenterDiameter;
  const minCenterX = safeCenterDiameter > 0 ? (safeCenterDiameter + (seatSize?.width ?? 88) + 12) / 2 : 0;
  const minCenterY = safeCenterDiameter > 0 ? (safeCenterDiameter + (seatSize?.height ?? 92) + 12) / 2 : 0;
  const maxRadiusX = Math.max(1, (maxWidth - edgeSpace) / 2);
  const baseRadiusY = Math.max(Math.min(185, base * 0.78) * scale, minCenterY);

  let radiusX = Math.min(maxRadiusX, Math.max(naturalX, minCenterX));
  let width = Math.min(maxWidth, Math.ceil(radiusX * 2 + edgeSpace));

  const seatSpacing = seatSize ? Math.ceil(Math.hypot(seatSize.width, seatSize.height)) + gap : 88;
  const arcRadiusY = Math.max(baseRadiusY, slots * seatSpacing / 4);

  const requiredUniformRadiusY = (rx: number) => {
    if (!seatSize || slots <= 1) return baseRadiusY;
    let reqY = baseRadiusY;
    for (let i = 0; i < slots; i++) {
      const a = seatAngle(i, slots);
      for (let j = i + 1; j < slots; j++) {
        const b = seatAngle(j, slots);
        if (rx * Math.abs(Math.cos(a) - Math.cos(b)) >= seatSize.width + gap) continue;
        const dy = Math.abs(Math.sin(a) - Math.sin(b));
        if (dy <= 0.001) return Infinity;
        reqY = Math.max(reqY, (seatSize.height + gap) / dy);
      }
    }
    return reqY;
  };

  let narrow = false;
  let radiusY = baseRadiusY;

  if (seatSize && slots > 2) {
    const compactStartX = radiusX;
    const candidates: number[] = [compactStartX, maxRadiusX];
    const chordMin = ((seatSize.width + gap) / (2 * Math.sin(Math.PI / slots))) + 0.5;
    if (chordMin > compactStartX && chordMin < maxRadiusX) candidates.push(chordMin);
    for (let i = 0; i < slots; i++) {
      const a = seatAngle(i, slots);
      for (let j = i + 1; j < slots; j++) {
        const b = seatAngle(j, slots);
        const dx = Math.abs(Math.cos(a) - Math.cos(b));
        if (dx <= 0.001) continue;
        const threshold = ((seatSize.width + gap) / dx) + 0.5;
        if (threshold > compactStartX && threshold < maxRadiusX) candidates.push(threshold);
      }
    }
    const sorted = [...new Set(candidates.map((value) => Math.round(value * 100) / 100))].sort((a, b) => a - b);
    let bestRx = compactStartX;
    let bestRy = Infinity;
    let minFiniteRy = Infinity;
    const evaluated = sorted.map((rx) => {
      const ry = requiredUniformRadiusY(rx);
      if (ry < minFiniteRy) minFiniteRy = ry;
      return { rx, ry };
    });
    const fitBase = evaluated.find(({ ry }) => ry <= baseRadiusY);
    if (fitBase) {
      bestRx = fitBase.rx;
      bestRy = fitBase.ry;
    } else if (Number.isFinite(minFiniteRy)) {
      const best = evaluated.find(({ ry }) => ry <= minFiniteRy + 1);
      if (best) {
        bestRx = best.rx;
        bestRy = best.ry;
      }
    }
    if (bestRy === Infinity || bestRy > arcRadiusY) {
      narrow = true;
      radiusX = maxRadiusX;
      width = Math.min(maxWidth, Math.ceil(radiusX * 2 + edgeSpace));
      radiusY = arcRadiusY;
    } else {
      radiusX = bestRx;
      width = Math.min(maxWidth, Math.ceil(radiusX * 2 + edgeSpace));
      radiusY = bestRy;
    }
  } else if (width < 600 && radiusX < naturalX) {
    narrow = true;
    radiusY = arcRadiusY;
  }

  let angle = narrow ? ellipseSeatAngles(slots, radiusX, radiusY) : (seat: number) => seatAngle(seat, slots);
  const computeOffsetX = (currentAngle: (seat: number) => number) => (seat: number) => {
    const x = radiusX * Math.cos(currentAngle(seat));
    // Mirrored seats at the same height need half a label each. Keep the
    // Narrator and any directly opposite seat centred.
    if (seatSize && narrow && seat !== 0 && seat !== slots / 2) {
      const minimum = Math.min(radiusX, (seatSize.width + Math.max(4, gap)) / 2);
      return Math.sign(x) * Math.max(minimum, Math.abs(x));
    }
    return x;
  };

  if (seatSize && narrow) {
    for (let pass = 0; pass < 3; pass++) {
      const ox = computeOffsetX(angle);
      let scaleY = 1;
      for (let i = 0; i < slots; i++) {
        const ai = angle(i), xi = ox(i), yi = radiusY * Math.sin(ai);
        for (let j = i + 1; j < slots; j++) {
          const aj = angle(j), xj = ox(j), yj = radiusY * Math.sin(aj);
          if (Math.abs(xi - xj) < seatSize.width && Math.abs(yi - yj) < seatSize.height) {
            const dy = Math.abs(yi - yj);
            if (dy > 0.001) scaleY = Math.max(scaleY, (seatSize.height + gap) / dy);
            else scaleY = Math.max(scaleY, 1.15);
          }
        }
      }
      if (scaleY <= 1.001) break;
      radiusY = Math.ceil(radiusY * scaleY);
      angle = ellipseSeatAngles(slots, radiusX, radiusY);
    }
  }

  if (safeCenterDiameter > 0 && seatSize && slots > 2) {
    const requiredClearRadius = safeCenterDiameter / 2 + 8;
    for (let pass = 0; pass < 3; pass++) {
      const ox = computeOffsetX(angle);
      let needScaleX = 1;
      let needScaleY = 1;
      for (let i = 0; i < slots; i++) {
        const cx = Math.abs(ox(i));
        const cy = Math.abs(radiusY * Math.sin(angle(i)));
        const dx = Math.max(0, cx - seatSize.width / 2);
        const dy = Math.max(0, cy - seatSize.height / 2);
        if (Math.max(dx, dy) >= requiredClearRadius) continue;
        if (cx > 0.001 && radiusX < maxRadiusX) {
          const sx = (requiredClearRadius + seatSize.width / 2) / cx;
          if (dx >= dy) needScaleX = Math.max(needScaleX, sx);
        }
        if (cy > 0.001) {
          const sy = (requiredClearRadius + seatSize.height / 2) / cy;
          needScaleY = Math.max(needScaleY, sy);
        }
      }
      if (needScaleX <= 1.001 && needScaleY <= 1.001) break;
      if (needScaleX > 1.001 && radiusX < maxRadiusX) {
        const nextRadiusX = Math.min(maxRadiusX, Math.ceil(radiusX * needScaleX));
        const appliedX = nextRadiusX / radiusX;
        radiusX = nextRadiusX;
        width = Math.min(maxWidth, Math.ceil(radiusX * 2 + edgeSpace));
        // Only fall back to vertical expansion if horizontal room wasn't enough.
        if (appliedX >= needScaleX - 0.001) needScaleY = 1;
      }
      if (needScaleY > 1.001) {
        radiusY = Math.ceil(radiusY * needScaleY);
      }
      if (narrow) angle = ellipseSeatAngles(slots, radiusX, radiusY);
    }
  }

  const offsetX = computeOffsetX(angle);
  return {
    width,
    height: Math.ceil(radiusY * 2 + (seatSize ? seatSize.height + 16 : 128)),
    radiusX,
    radiusY,
    angle,
    offsetX,
  };
}
