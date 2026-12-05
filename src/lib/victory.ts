import { isWerewolfRole, type RoleId } from "./roles";
import type { WinKind } from "./i18n";
import { normalizeStatusEffectSet } from "./effects";
import { resolveObjectives, objectiveKey, type EffectiveObjective, type ObjectiveRef } from "./objectives";

export type AutomaticWinKind = Exclude<WinKind, "tie">;
export type VictoryPlayer = { id: string; role: RoleId; characterRole?: RoleId; alive: boolean; effects?: Iterable<string>;
  objective?: EffectiveObjective };

function evaluate(players: VictoryPlayer[]) {
  const effects = Object.fromEntries(players.map(p => [p.id, normalizeStatusEffectSet(p.effects)]));
  const objectives = resolveObjectives({ roleAssignments: Object.fromEntries(players.map(p => [p.id, p.role])),
    actorCopiedRole: null, drunkardReplacementRole: null, playerEffects: effects, alignmentOverrides: {}, objectiveSupportTargets: {}, dogWolfStates: {} });
  return players.map(p => ({ ...p, effects: effects[p.id], objective: p.objective ?? objectives[p.id] }));
}
type Evaluated = ReturnType<typeof evaluate>[number];
const same = (p: Evaluated, ref: ObjectiveRef) => objectiveKey(p.objective.ref) === objectiveKey(ref);

/** Fulfillment is separate from existence and from which fulfilled objective takes priority. */
function objectiveFulfilled(ref: ObjectiveRef, players: Evaluated[]): boolean {
  const alive = players.filter(p => p.alive);
  if (!alive.length) return false; // The existing GM Tie flow remains authoritative.
  if (ref.kind === "village") return !alive.some(p => p.objective.ref.kind === "werewolves"
    && (isWerewolfRole(p.characterRole ?? p.role) || p.effects.has("werewolf_turned")));
  if (ref.kind === "werewolves") return alive.every(p => p.objective.ref.kind === "werewolves");
  // Only supporters of this exact Solo objective may coexist with its required survivors.
  const members = alive.filter(p => same(p, ref) && !p.objective.supporter);
  if (ref.kind === "whiteWolf") return members.length === 1 && members[0].id === ref.playerId
    && alive.every(p => same(p, ref));
  if (ref.kind === "lovers") return members.length === 2 && members.every(p => p.effects.has("lover") && p.role !== "as01b")
    && alive.every(p => same(p, ref));
  if (ref.kind === "secretLover") {
    const secret = alive.find(p => p.id === ref.playerId && same(p, ref) && !p.objective.supporter);
    const partners = alive.filter(p => p.id !== ref.playerId && !p.objective.supporter && p.effects.has("lover")
      && (same(p, ref) || p.objective.ref.kind === "lovers"));
    return !!secret && partners.length === 1 && alive.every(p => p.id === secret.id || p.id === partners[0].id || p.objective.supporter && same(p, ref));
  }
  return false;
}

function wins(player: Evaluated, kind: AutomaticWinKind, players: Evaluated[]): boolean {
  const ref = player.objective.ref;
  // The GM may explicitly choose a faction, including multiple groups in a Tie.
  // Solo membership still requires its particular survivors, never merely its existence.
  if (kind === "village" || kind === "werewolves") return ref.kind === kind;
  if (ref.kind === kind) return (player.objective.supporter || player.alive) && objectiveFulfilled(ref, players);
  // Before replacement, the one remaining partner is still tagged as a Lover.
  return kind === "secretLover" && player.alive && !player.objective.supporter && player.effects.has("lover")
    && players.some(p => p.objective.ref.kind === "secretLover" && objectiveFulfilled(p.objective.ref, players));
}

export function playerWinsVictoryGroup(player: VictoryPlayer, kind: AutomaticWinKind, players: VictoryPlayer[] = [player]): boolean {
  const evaluated = evaluate(players.some(p => p.id === player.id) ? players : [...players, player]);
  return wins(evaluated.find(p => p.id === player.id)!, kind, evaluated);
}
export function playerWinsAnyVictoryGroup(player: VictoryPlayer, kinds: Iterable<AutomaticWinKind>, players: VictoryPlayer[] = [player]): boolean {
  const evaluated = evaluate(players.some(p => p.id === player.id) ? players : [...players, player]);
  return [...kinds].some(kind => wins(evaluated.find(p => p.id === player.id)!, kind, evaluated));
}

export function detectAutomaticVictory(players: VictoryPlayer[]): AutomaticWinKind | null {
  const evaluated = evaluate(players);
  // Dead faction members and optional supporters retain their objective. Do not
  // invent an absent faction or let an unfulfilled objective veto another one.
  const existing = new Map(evaluated.map(p => [objectiveKey(p.objective.ref), p.objective.ref]));
  const fulfilled = [...existing.values()].filter(ref => objectiveFulfilled(ref, evaluated));
  for (const kind of ["secretLover", "lovers", "whiteWolf", "werewolves", "village"] as const) {
    if (fulfilled.some(ref => ref.kind === kind)) return kind;
  }
  return null;
}

export function getVictoryStateSignature(players: VictoryPlayer[], phaseKey: string): string {
  return JSON.stringify([phaseKey, evaluate(players).sort((a, b) => a.id.localeCompare(b.id)).map(p =>
    [p.id, p.role, p.characterRole ?? null, p.alive, objectiveKey(p.objective.ref), p.objective.supporter,
      ["lover", "werewolf_turned"].filter(e => p.effects.has(e as "lover" | "werewolf_turned"))])]);
}
