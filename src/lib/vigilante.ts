import { replayAttacks } from "./attackResolution";
import type { GMGameState } from "./gmGameState";
import { PHONE_MODE } from "./phoneActionModes";

/** Saves/prevention withdraw pending deaths; legitimate return retains a real death.
 * The ledger is reset at night start, while finalized history keeps its cycle/phase.
 */
export function hasCurrentNightDeath(state: GMGameState): boolean {
  return state.gameplay.deaths.records.some(death => death.cycleId === state.gameplay.cycle.id
    && death.phase === "night" && death.finalized && !death.revoked)
    || state.gameCyclePhase === "night" && replayAttacks(state.gameplay.attacks).successful.length > 0;
}

export function vigilanteCompleted(state: GMGameState, sourceId?: string): boolean {
  return Object.values(state.phoneSessions).some(session => session.mode === PHONE_MODE.VIGILANTE_ASSASSINATION
    && session.completed && (!sourceId || session.sourcePlayerId === sourceId))
    || state.gameplay.attacks.events.some(event => event.kind === "attack" && !event.reverted
      && event.source.mechanicalRole === "v32" && (!sourceId || event.source.playerId === sourceId));
}

/** The current dynamic script supplies order; Mime retains its own earlier turn. */
export function vigilanteTurnReady(state: GMGameState, lines: readonly {
  key: string; requires: readonly string[]; phoneMode?: string | null; sourcePlayerId?: string | null; participantIds: string[];
}[], sourceId: string): boolean {
  const current = lines.filter(line => line.key.startsWith(`${state.nightNumber}:`));
  const turn = current.findIndex(line => line.requires.includes("v32")
    && (line.sourcePlayerId === sourceId || line.participantIds.includes(sourceId)));
  return turn >= 0 && current.slice(0, turn).every(line => (!line.requires.length && !line.phoneMode) || state.completedScriptLineKeys.has(line.key));
}

export function vigilanteEligible(state: GMGameState): boolean {
  return state.gameCyclePhase === "night" && state.nightNumber > 1 && !hasCurrentNightDeath(state);
}

/** Same shortage convention as the poisoned Gunslinger/Paranoid: no alternative,
 * no victim. Sample once before the ordinary attack, never reroll for immunity.
 */
export function resolveVigilanteTarget(players: readonly {
  id: string; seat_position: number | null; dead: boolean;
}[], sourceId: string, selectedId: string, poisoned: boolean, random = Math.random): string | null {
  const eligible = players.filter(player => !player.dead && player.seat_position !== null);
  if (!eligible.some(player => player.id === selectedId)) return null;
  if (!poisoned) return selectedId;
  const alternatives = eligible.filter(player => player.id !== selectedId && player.id !== sourceId);
  return alternatives.length ? alternatives[Math.floor(random() * alternatives.length)].id : null;
}
