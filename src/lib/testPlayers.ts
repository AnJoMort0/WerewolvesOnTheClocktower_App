import { createRandomId } from "./randomId";

/** A durable ID namespace identifies generated players independently of names.
 * Ordinary joined/manual players retain their ordinary random UUIDs.
 */
export function isTestPlayer(player: { id: string }): boolean {
  return /^7e57c0de-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(player.id);
}

/** Extend the existing Teste naming and first-available-seat convention. */
export function nextTestPlayers(players: ReadonlyArray<{ name: string; seat_position: number | null }>) {
  const names = new Set(players.map(player => player.name.toLowerCase()));
  const seats = new Set(players.flatMap(player => player.seat_position === null ? [] : [player.seat_position]));
  const additions: Array<{ id: string; name: string; seat_position: number }> = [];
  let number = 1;
  let seat = 0;
  while (additions.length < 8) {
    const name = `Teste${number++}`;
    if (names.has(name.toLowerCase())) continue;
    while (seats.has(seat)) seat++;
    const random = createRandomId();
    const variant = ((parseInt(random[16], 16) & 3) | 8).toString(16);
    additions.push({ id: `7e57c0de-${random.slice(8, 12)}-4${random.slice(13, 16)}-${variant}${random.slice(17, 20)}-${random.slice(20)}`, name, seat_position: seat++ });
  }
  return additions;
}
