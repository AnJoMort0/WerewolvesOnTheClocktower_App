/** Extend the existing Teste naming and first-available-seat convention. */
export function nextTestPlayers(players: ReadonlyArray<{ name: string; seat_position: number | null }>) {
  const names = new Set(players.map(player => player.name.toLowerCase()));
  const seats = new Set(players.flatMap(player => player.seat_position === null ? [] : [player.seat_position]));
  const additions: Array<{ name: string; seat_position: number }> = [];
  let number = 1;
  let seat = 0;
  while (additions.length < 8) {
    const name = `Teste${number++}`;
    if (names.has(name.toLowerCase())) continue;
    while (seats.has(seat)) seat++;
    additions.push({ name, seat_position: seat++ });
  }
  return additions;
}
