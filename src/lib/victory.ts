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

/** Only supporters of this exact objective may coexist with its required survivors. */
function soloSucceeds(ref: ObjectiveRef, players: Evaluated[]): boolean {
  const alive = players.filter(p => p.alive);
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
  if (kind === "village" || kind === "werewolves") return ref.kind === kind;
  if (ref.kind === kind) return (player.objective.supporter || player.alive) && soloSucceeds(ref, players);
  // Before replacement, the one remaining partner is still tagged as a Lover.
  return kind === "secretLover" && player.alive && !player.objective.supporter && player.effects.has("lover")
    && players.some(p => p.objective.ref.kind === "secretLover" && soloSucceeds(p.objective.ref, players));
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
  const evaluated = evaluate(players), alive = evaluated.filter(p => p.alive);
  if (!alive.length) return null; // The existing GM Tie flow remains authoritative.
  for (const kind of ["secretLover", "lovers", "whiteWolf"] as const) {
    if (alive.some(p => p.objective.ref.kind === kind && soloSucceeds(p.objective.ref, evaluated))) return kind;
  }
  if (alive.some(p => p.objective.ref.kind !== "village" && p.objective.ref.kind !== "werewolves")) return null;
  if (alive.every(p => p.objective.ref.kind === "werewolves")) return "werewolves";
  if (!alive.some(p => p.objective.ref.kind === "werewolves" && (isWerewolfRole(p.characterRole ?? p.role) || p.effects.has("werewolf_turned")))) return "village";
  return null;
}

export function getVictoryStateSignature(players: VictoryPlayer[], phaseKey: string): string {
  return JSON.stringify([phaseKey, evaluate(players).sort((a, b) => a.id.localeCompare(b.id)).map(p =>
    [p.id, p.role, p.characterRole ?? null, p.alive, objectiveKey(p.objective.ref), p.objective.supporter,
      ["lover", "werewolf_turned"].filter(e => p.effects.has(e as "lover" | "werewolf_turned"))])]);
}
