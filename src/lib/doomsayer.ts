import type { GMGameState } from "./gmGameState";

/** Random assassination uses living, seated players, including pending deaths.
 * The source is eligible only when no other player is available. Sample without
 * replacement before resolving either attack; prevention never rerolls a victim.
 */
export function chooseDoomsayerTargets(
  players: readonly { id: string; seat_position: number | null; dead: boolean; host?: boolean }[],
  sourceId: string,
  poisoned: boolean,
  random = Math.random,
): string[] {
  const eligible = players.filter(player => !player.dead && player.seat_position !== null);
  const others = eligible.filter(player => player.id !== sourceId);
  const pool = [...new Set((others.length ? others : eligible.filter(player => player.id === sourceId)).map(player => player.id))];
  const targets: string[] = [];
  while (pool.length && targets.length < (poisoned ? 2 : 1)) {
    targets.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  }
  return targets;
}

/** Called once inside the staged GM command; its attacks persist the sampled IDs. */
export function planDoomsayerActivation(state: GMGameState, players: readonly {
  id: string; seat_position: number | null; traveller_state?: string | null;
}[], sourceId: string, poisoned: boolean, random = Math.random) {
  const uses = state.travellerUses[sourceId] ?? 0;
  const source = players.find(player => player.id === sourceId);
  if (state.roleAssignments[sourceId] !== "t11" || !source || source.traveller_state === "exiled"
    || state.permanentlyDead.has(sourceId) || state.playerStatuses[sourceId] === "dead-this-night"
    || !Number.isSafeInteger(uses) || uses < 0 || uses >= 2) return null;
  const targets = chooseDoomsayerTargets(players.map(player => ({ ...player,
    dead: state.permanentlyDead.has(player.id) || state.playerStatuses[player.id] === "dead",
  })), sourceId, poisoned, random);
  return targets.length ? { targets, uses: uses + 1 } : null;
}
