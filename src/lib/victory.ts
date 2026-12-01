import { isWerewolfRole, type RoleId } from "@/lib/roles";
import type { WinKind } from "@/lib/i18n";
import { normalizeStatusEffectSet, type StatusEffect } from "@/lib/effects";
import { hasEvilObjective } from "@/lib/gameRules";
import { isSoloObjective } from "@/lib/alignment";

export type AutomaticWinKind = Exclude<WinKind, "tie">;

export type VictoryPlayer = {
  id: string;
  role: RoleId;
  characterRole?: RoleId;
  soloMustBeLast?: boolean;
  soloObjectiveOverride?: boolean;
  alive: boolean;
  effects?: Iterable<string>;
};

type EvaluatedPlayer = Omit<VictoryPlayer, "effects"> & { effects: ReadonlySet<StatusEffect> };

const evaluateEffects = (player: VictoryPlayer): EvaluatedPlayer => ({
  ...player,
  effects: normalizeStatusEffectSet(player.effects),
});

const isEvil = (player: EvaluatedPlayer) => !(player.soloObjectiveOverride && isSoloObjective(player.role))
  && hasEvilObjective(player.role, player.effects);

const isWerewolf = (player: EvaluatedPlayer) =>
  isWerewolfRole(player.characterRole ?? player.role) || player.effects.has("werewolf_turned");

const isLover = (player: EvaluatedPlayer) => player.effects.has("lover");

function winsGroup(
  player: EvaluatedPlayer,
  kind: AutomaticWinKind,
  players: readonly VictoryPlayer[],
): boolean {
  if (kind === "village") {
    return !isEvil(player)
      && player.role !== "s01"
      && player.role !== "s02"
      && player.role !== "as01b"
      && !isLover(player);
  }
  if (kind === "werewolves") return isEvil(player);
  if (kind === "lovers") return player.role === "s01" || isLover(player);
  if (kind === "whiteWolf") return player.role === "s02";
  if (kind === "secretLover") {
    const secretLoverExists = players.some((candidate) => candidate.role === "as01b");
    return player.role === "as01b" || (secretLoverExists && player.alive && isLover(player));
  }
  return false;
}

export function playerWinsVictoryGroup(
  player: VictoryPlayer,
  kind: AutomaticWinKind,
  players: VictoryPlayer[] = [player],
): boolean {
  return winsGroup(evaluateEffects(player), kind, players);
}

export function playerWinsAnyVictoryGroup(
  player: VictoryPlayer,
  kinds: Iterable<AutomaticWinKind>,
  players: VictoryPlayer[] = [player],
): boolean {
  const evaluated = evaluateEffects(player);
  for (const kind of kinds) {
    if (winsGroup(evaluated, kind, players)) return true;
  }
  return false;
}

export function detectAutomaticVictory(players: VictoryPlayer[]): AutomaticWinKind | null {
  const alive = players.filter((player) => player.alive).map(evaluateEffects);
  if (alive.length === 0) return null;

  const secretLovers = alive.filter((player) => player.role === "as01b");
  const nonSecretLovers = alive.filter((player) => player.role !== "as01b");
  if (secretLovers.length > 0 && nonSecretLovers.length === 1 && isLover(nonSecretLovers[0])) {
    return "secretLover";
  }

  const aliveLovers = alive.filter(isLover);
  const loversOnly = aliveLovers.length >= 2
    && alive.every((player) => isLover(player) || player.role === "s01")
    && !aliveLovers.some((player) => player.role === "as01b");
  if (loversOnly) return "lovers";

  // Living lovers keep pursuing their own endgame, blocking all faction wins.
  if (aliveLovers.length > 0) return null;

  if (alive.every(player => player.role === "s02") && (!alive.some(player => player.soloMustBeLast) || alive.length === 1)) return "whiteWolf";

  // The White Werewolf must be eliminated before the werewolf faction can win.
  if (alive.some((player) => player.role === "s02")) return null;

  if (alive.every(isEvil)) return "werewolves";
  if (!alive.some(player => isWerewolf(player) && isEvil(player))) return "village";

  return null;
}

export function getVictoryStateSignature(players: VictoryPlayer[], phaseKey: string): string {
  const playerState = [...players]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((player) => {
      const effects = normalizeStatusEffectSet(player.effects);
      const relevantEffects: StatusEffect[] = ["villager_aligned", "evil_being", "lover", "werewolf_turned"];
      const relevantEffectLabels = relevantEffects
        .filter((effect) => effects.has(effect))
        .join(",");
      return `${player.id}:${player.role}:${player.alive ? "1" : "0"}:${relevantEffectLabels}${player.soloObjectiveOverride ? ":solo" : ""}`;
    })
    .join("|");
  return `${phaseKey}|${playerState}`;
}
