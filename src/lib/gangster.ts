/** Seating/consent is physical. Resolve the poisoned shot to the other seated
 * neighbour, preserving the GM's selected target separately from the victim. */
export function resolveGangsterTarget(players: readonly { id: string; seat_position: number | null }[], actorId: string,
  selectedId: string, poisoned: boolean): string | null {
  const seated = players.filter(p => p.seat_position !== null).sort((a, b) => a.seat_position! - b.seat_position!);
  const index = seated.findIndex(p => p.id === actorId);
  if (index < 0 || seated.length < 3) return null;
  const neighbours = [seated[(index + seated.length - 1) % seated.length].id, seated[(index + 1) % seated.length].id];
  if (!neighbours.includes(selectedId)) return null;
  return poisoned ? neighbours.find(id => id !== selectedId) ?? null : selectedId;
}
