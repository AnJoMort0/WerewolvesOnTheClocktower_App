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

const PUBLIC_TRIBUNAL_ASSASSINATION_ROLES = new Set(["t03", "t07"]);

type ClassifiedAnnouncement = { notice: Notice; autoPublish: boolean };

function classifyAnnouncements(state: GMGameState, players: readonly { id: string; name: string }[]): ClassifiedAnnouncement[] {
  if (state.gameCyclePhase === "night") return [];
  const cycle = state.nightNumber;
  const outcomes = replayAttacks(state.gameplay.attacks).outcomes;
  const tribunal = state.gameCyclePhase === "tribunal" || state.dayPhase === "tribunal";
  const choices: ClassifiedAnnouncement[] = [];
  for (const death of state.gameplay.deaths.records) {
    if (death.nightNumber !== cycle || death.revoked || death.exile) continue;
    const name = players.find(p => p.id === death.playerId)?.name;
    if (!name) continue;
    const successfulAttacks = state.gameplay.attacks.events.filter(
      (a): a is Extract<typeof a, { kind: "attack" }> => a.kind === "attack"
        && death.attackIds.includes(a.id) && outcomes[a.id] === "successful",
    );
    const execution = successfulAttacks.some(a => a.attackKind === "execution");
    const tribunalPublicAssassination = tribunal && death.phase === "tribunal"
      && successfulAttacks.some(a => PUBLIC_TRIBUNAL_ASSASSINATION_ROLES.has(a.source.mechanicalRole));
    // The public Tribunal call can include an identified Paranoid/Doomsayer victim before
    // settlement. Never surface a pending private night or daytime attack.
    const pendingTribunalManualChoice = tribunal && death.phase === "tribunal" && state.dayKilledPlayerIds.includes(death.playerId);
    if (!death.finalized && !tribunalPublicAssassination && !pendingTribunalManualChoice) continue;
    const kind = execution ? "execution" : death.phase === "night" ? "dawn" : death.phase === "tribunal" ? "tribunal-death" : "death";
    // Direct manual Perma-Kill during Tribunal has only a "permanent" attack and stays manual-publish.
    const hasPriorOrRoleAttack = successfulAttacks.some(a => a.attackKind !== "permanent");
    const autoPublish = kind === "dawn" || kind === "execution" || kind === "death"
      || (kind === "tribunal-death" && (tribunalPublicAssassination || (death.finalized && hasPriorOrRoleAttack)));
    choices.push({ notice: { id: death.id, cycle, kind, name }, autoPublish });
  }
  if (tribunal) {
    const abilities = powerRoles(state);
    const poisoned = new Set(Object.values(state.poisonTargetsBySource));
    if (hasPoisonedLivingPower(abilities, "v31", poisoned, state.permanentlyDead)) {
      choices.push({ notice: { id: cycle + ":fraud", cycle, kind: "fraud", name: null }, autoPublish: false });
    }
    if (hasPoisonedSecretLover(abilities, poisoned, state.permanentlyDead)) {
      choices.push({ notice: { id: cycle + ":secret-lover", cycle, kind: "secret-lover", name: null }, autoPublish: false });
    }
  }
  return choices;
}

// The GM can change publication independently of the Tribunal checklist.
export function announcementChoices(state: GMGameState, players: readonly { id: string; name: string }[]): Notice[] {
  return classifyAnnouncements(state, players).map(item => item.notice);
}

/** Publish only on the transition into eligibility. A GM retraction remains
 * withdrawn on subsequent commands, including after checkpoint recovery. */
export function reconcileChronicle(state: GMGameState, players: readonly { id: string; name: string }[], before: GMGameState) {
  if (state.gameCyclePhase === "night") return state;
  const current = classifyAnnouncements(state, players);
  const previous = classifyAnnouncements(before, players);
  const chronicle = state.chronicle.filter(entry => entry.cycle !== state.nightNumber
    || entry.kind === "arrival" || entry.kind === "departure"
    || current.some(({ notice }) => notice.id === entry.id && notice.kind === entry.kind));
  const removed = chronicle.length !== state.chronicle.length;
  for (const { notice, autoPublish } of current) {
    if (!autoPublish) continue;
    if (previous.some(item => item.autoPublish && item.notice.id === notice.id && item.notice.kind === notice.kind)
      || chronicle.some(entry => entry.id === notice.id)) continue;
    chronicle.push(notice);
  }
  return removed || chronicle.length !== state.chronicle.length ? { ...state, chronicle } : state;
}
