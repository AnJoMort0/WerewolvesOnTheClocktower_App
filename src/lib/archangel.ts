import type { RoleId } from "./roles";

export function chooseArchangelGhost(
  ghosts: readonly { id: string; role: RoleId }[],
  guessedRole: RoleId,
  poisoned: boolean,
  random = Math.random,
): string | null {
  const candidates = poisoned ? ghosts : ghosts.filter(ghost => ghost.role === guessedRole);
  return candidates.length ? candidates[Math.floor(random() * candidates.length)].id : null;
}
