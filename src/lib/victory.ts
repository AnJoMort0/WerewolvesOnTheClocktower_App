import { EVIL_ROLES, WEREWOLF_ROLES, type RoleId } from "@/lib/roles";
import type { WinKind } from "@/lib/i18n";
import { normalizeStatusEffectSet, type StatusEffect } from "@/lib/effects";

export type AutomaticWinKind = Exclude<WinKind, "tie">;

export type VictoryPlayer = {
  id: string;
  role: RoleId;
  characterRole?: RoleId;
  soloMustBeLast?: boolean;
  alive: boolean;
  effects?: Iterable<string>;
};

const hasEffect = (player: VictoryPlayer, effect: StatusEffect) =>
  player.effects ? normalizeStatusEffectSet(player.effects).has(effect) : false;

const isEvil = (player: VictoryPlayer) => !hasEffect(player, "villager_aligned") && (
  EVIL_ROLES.includes(player.role)
  || WEREWOLF_ROLES.includes(player.role)
  || hasEffect(player, "evil_being")
  || hasEffect(player, "werewolf_turned"));

const isWerewolf = (player: VictoryPlayer) =>
  WEREWOLF_ROLES.includes(player.characterRole ?? player.role) || hasEffect(player, "werewolf_turned");

const isLover = (player: VictoryPlayer) => hasEffect(player, "lover");

export function playerWinsVictoryGroup(
  player: VictoryPlayer,
  kind: AutomaticWinKind,
  players: VictoryPlayer[] = [player],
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

export function playerWinsAnyVictoryGroup(
  player: VictoryPlayer,
  kinds: Iterable<AutomaticWinKind>,
  players: VictoryPlayer[] = [player],
): boolean {
  for (const kind of kinds) {
    if (playerWinsVictoryGroup(player, kind, players)) return true;
  }
  return false;
}

export function detectAutomaticVictory(players: VictoryPlayer[]): AutomaticWinKind | null {
  const alive = players.filter((player) => player.alive);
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
      const relevantEffects: StatusEffect[] = ["villager_aligned", "evil_being", "lover", "werewolf_turned"];
      const relevantEffectLabels = relevantEffects
        .filter((effect) => hasEffect(player, effect))
        .join(",");
      return `${player.id}:${player.role}:${player.alive ? "1" : "0"}:${relevantEffectLabels}`;
    })
    .join("|");
  return `${phaseKey}|${playerState}`;
}
