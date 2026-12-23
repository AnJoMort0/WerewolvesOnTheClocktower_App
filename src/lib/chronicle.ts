import type { TimerPhaseState } from "./timerState";
import type { GMGameState } from "./gmGameState";
import { replayAttacks } from "./attackResolution";
import { hasPoisonedLivingPower, hasPoisonedSecretLover } from "./gameRules";
import { powerRoles } from "./powerUsage";

const kinds = ["dawn", "death", "tribunal-death", "execution", "arrival", "departure", "fraud", "secret-lover"] as const;
export type Notice = {
  id: string;
  cycle: number;
  kind: typeof kinds[number];
  name: string | null;
};

export function isChronicle(value: unknown): value is Notice[] {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Object.keys(entry).length !== 4
      || typeof entry.id !== "string" || !entry.id || ids.has(entry.id)
      || !Number.isSafeInteger(entry.cycle) || entry.cycle < 1 || !kinds.includes(entry.kind)
      || (entry.kind === "fraud" || entry.kind === "secret-lover" ? entry.name !== null
        : typeof entry.name !== "string" || !entry.name.trim())) return false;
    ids.add(entry.id);
  }
  return true;
}

/** Use the whole published cycle, even when older headlines leave the board. */
export function publicAtmosphere(entries: readonly Notice[], phase?: TimerPhaseState["phase"] | null, cycle?: number) {
  if (!cycle || (phase !== "day" && phase !== "tribunal")) return undefined;
  let count = 0;
  for (const entry of entries) {
    if (entry.cycle !== cycle) continue;
    if (phase === "day" ? entry.kind === "dawn" || entry.kind === "death" : entry.kind === "execution" || entry.kind === "tribunal-death") {
      if (++count === 3) return "severe";
    }
  }
  if (count === 2) return "heavy";
  if (count === 1) return "somber";
  return phase === "day" ? "clear" : undefined;
}

export function recentNotices(entries: readonly Notice[], cycle: number) {
  return entries.filter(entry => entry.cycle === cycle || entry.cycle === cycle - 1).slice(-8).reverse();
}

// The GM can change publication independently of the Tribunal checklist.
export function announcementChoices(state: GMGameState, players: readonly { id: string; name: string }[]): Notice[] {
  if (state.gameCyclePhase === "night") return [];
  const cycle = state.nightNumber;
  const outcomes = replayAttacks(state.gameplay.attacks).outcomes;
  const choices: Notice[] = [];
  for (const death of state.gameplay.deaths.records) {
    if (death.nightNumber !== cycle || death.revoked || death.exile) continue;
    const name = players.find(p => p.id === death.playerId)?.name;
    if (!name) continue;
    const execution = state.gameplay.attacks.events.some(a => a.kind === "attack" && a.attackKind === "execution"
      && death.attackIds.includes(a.id) && outcomes[a.id] === "successful");
    const tribunal = state.gameCyclePhase === "tribunal" || state.dayPhase === "tribunal";
    // The public Tribunal call can include an identified Paranoid victim before
    // settlement. Never surface a pending private night or daytime attack.
    if (!death.finalized && !(tribunal && death.phase === "tribunal" && state.dayKilledPlayerIds.includes(death.playerId))) continue;
    const kind = execution ? "execution" : death.phase === "night" ? "dawn" : death.phase === "tribunal" ? "tribunal-death" : "death";
    choices.push({ id: death.id, cycle, kind, name });
  }
  if (state.dayPhase === "tribunal" || state.gameCyclePhase === "tribunal") {
    const abilities = powerRoles(state);
    const poisoned = new Set(Object.values(state.poisonTargetsBySource));
    if (hasPoisonedLivingPower(abilities, "v31", poisoned, state.permanentlyDead)) {
      choices.push({ id: cycle + ":fraud", cycle, kind: "fraud", name: null });
    }
    if (hasPoisonedSecretLover(abilities, poisoned, state.permanentlyDead)) {
      choices.push({ id: cycle + ":secret-lover", cycle, kind: "secret-lover", name: null });
    }
  }
  return choices;
}

/** Publish only on the transition into eligibility. A GM retraction remains
 * withdrawn on subsequent commands, including after checkpoint recovery. */
export function reconcileChronicle(state: GMGameState, players: readonly { id: string; name: string }[], before: GMGameState) {
  if (state.gameCyclePhase === "night") return state;
  const choices = announcementChoices(state, players);
  const previous = announcementChoices(before, players);
  const chronicle = state.chronicle.filter(entry => entry.cycle !== state.nightNumber
    || entry.kind === "arrival" || entry.kind === "departure"
    || choices.some(choice => choice.id === entry.id && choice.kind === entry.kind));
  const removed = chronicle.length !== state.chronicle.length;
  for (const choice of choices) {
    if (choice.kind !== "dawn" && choice.kind !== "execution" && choice.kind !== "death") continue;
    if (previous.some(entry => entry.id === choice.id && entry.kind === choice.kind)
      || chronicle.some(entry => entry.id === choice.id)) continue;
    chronicle.push(choice);
  }
  return removed || chronicle.length !== state.chronicle.length ? { ...state, chronicle } : state;
}
