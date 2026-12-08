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
  const arc = [0];
  for (let i = 1; i <= 360; i++) {
    const a = (i - 1) * Math.PI / 180 - Math.PI / 2;
    const b = i * Math.PI / 180 - Math.PI / 2;
    arc.push(arc[i - 1]! + Math.hypot(radiusX * (Math.cos(b) - Math.cos(a)), radiusY * (Math.sin(b) - Math.sin(a))));
  }
  const angle = (seat: number) => {
    const fraction = ((seat / Math.max(slots, 1)) % 1 + 1) % 1;
    if (!narrow) return fraction * 2 * Math.PI - Math.PI / 2;
    const distance = fraction * arc[360]!;
    const end = Math.max(1, arc.findIndex(value => value >= distance));
    return (end - 1 + (distance - arc[end - 1]!) / (arc[end]! - arc[end - 1]!)) * Math.PI / 180 - Math.PI / 2;
  };
  return { width, height: radiusY * 2 + 160, radiusX, radiusY, angle };
}
