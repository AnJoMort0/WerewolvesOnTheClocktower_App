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
export function circleLayout(slots: number, compact: boolean, availableWidth?: number, seatSize?: { width: number; height: number }) {
  const scale = compact ? 0.65 : 1;
  const base = Math.min(260, 80 + slots * 12);
  const naturalX = Math.min(520, base * 2) * scale;
  const edgeSpace = seatSize ? Math.max(96, seatSize.width + 16) : 140;
  const maxWidth = availableWidth ?? Infinity;
  let width = Math.min(naturalX * 2 + edgeSpace, maxWidth);
  let radiusX = Math.max(1, (width - edgeSpace) / 2);
  const baseRadiusY = Math.min(280, base * 0.95) * scale;
  // When measured seats would stretch vertically or narrow-stack at naturalX,
  // fill available horizontal space first before increasing radiusY.
  if (seatSize && slots > 2 && availableWidth !== undefined && availableWidth > width) {
    const chordTooTight = 2 * radiusX * Math.sin(Math.PI / slots) < seatSize.width + 12;
    let forcesVerticalStretch = false;
    if (!chordTooTight) {
      for (let seat = 0; seat < slots; seat++) {
        const a = seatAngle(seat, slots), b = seatAngle(seat + 1, slots);
        if (radiusX * Math.abs(Math.cos(a) - Math.cos(b)) >= seatSize.width + 12) continue;
        const dy = Math.abs(Math.sin(a) - Math.sin(b));
        if (dy > 0.001 && (seatSize.height + 12) / dy > baseRadiusY) {
          forcesVerticalStretch = true;
          break;
        }
      }
    }
    if (chordTooTight || forcesVerticalStretch) {
      width = availableWidth;
      radiusX = Math.max(1, (width - edgeSpace) / 2);
    }
  }
  // If the top pair is too close horizontally, increasing height alone cannot
  // separate them. Use arc spacing before the vertical scale becomes excessive.
  const narrow = (width < 600 && radiusX < naturalX)
    || (!!seatSize && slots > 2 && 2 * radiusX * Math.sin(Math.PI / slots) < seatSize.width + 12);
  const seatSpacing = seatSize ? Math.ceil(Math.hypot(seatSize.width, seatSize.height)) + 12 : 100;
  let radiusY = Math.max(baseRadiusY, narrow ? slots * seatSpacing / 4 : 0);
  if (!narrow && seatSize) {
    for (let seat = 0; seat < slots; seat++) {
      const a = seatAngle(seat, slots), b = seatAngle(seat + 1, slots);
      if (radiusX * Math.abs(Math.cos(a) - Math.cos(b)) >= seatSize.width + 12) continue;
      const dy = Math.abs(Math.sin(a) - Math.sin(b));
      if (dy > 0.001) radiusY = Math.max(radiusY, (seatSize.height + 12) / dy);
    }
  }
  // Equal arc spacing on tall, narrow ellipses keeps the seats at their ends apart.
  const angle = narrow ? ellipseSeatAngles(slots, radiusX, radiusY) : (seat: number) => seatAngle(seat, slots);
  const offsetX = (seat: number) => {
    const x = radiusX * Math.cos(angle(seat));
    // Mirrored seats at the same height need half a label each. Keep the
    // Narrator and any directly opposite seat centred.
    if (seatSize && narrow && seat !== 0 && seat !== slots / 2) {
      const minimum = Math.min(radiusX, (seatSize.width + 8) / 2);
      return Math.sign(x) * Math.max(minimum, Math.abs(x));
    }
    return x;
  };
  return { width, height: radiusY * 2 + Math.max(160, seatSize?.height ?? 0), radiusX, radiusY, angle, offsetX };
}
