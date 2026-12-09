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
export function circleLayout(slots: number, compact: boolean, availableWidth?: number) {
  const scale = compact ? 0.65 : 1;
  const base = Math.min(260, 80 + slots * 12);
  const naturalX = Math.min(520, base * 2) * scale;
  const width = Math.min(naturalX * 2 + 140, availableWidth ?? Infinity);
  const radiusX = Math.max(1, (width - 140) / 2);
  const narrow = width < 600 && radiusX < naturalX;
  const radiusY = Math.max(Math.min(280, base * 0.95) * scale, narrow ? slots * 100 / 4 : 0);
  // Equal arc spacing on tall, narrow ellipses keeps the seats at their ends apart.
  const angle = narrow ? ellipseSeatAngles(slots, radiusX, radiusY) : (seat: number) => seatAngle(seat, slots);
  return { width, height: radiusY * 2 + 160, radiusX, radiusY, angle };
}
