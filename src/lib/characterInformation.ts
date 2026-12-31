import type { PhonePlayer, PhoneWorld } from "./phoneActions";
import { EVIL_ROLES } from "./roles";

export type BroadAlignment = "villager" | "evil" | "solo" | "neutral";

/** Information reads the effective objective, independently of the power being used. */
export function broadAlignment(player: PhonePlayer): BroadAlignment {
  if (player.illusion) return "evil";
  const kind = player.effectiveObjective?.ref.kind;
  if ((player.abilityRole === "m06" || player.displayRole === "m06")
    && (!kind || kind === "werewolves") && !player.werewolfTurned) {
    return "villager";
  }
  if (kind) return kind === "village" ? "villager" : kind === "werewolves" ? "evil"
    : kind === "neutral" ? "neutral" : "solo";
  const role = player.objectiveRole ?? player.abilityRole;
  if (role && ["s01", "s02", "as01b"].includes(role)) return "solo";
  if (!player.villagerAligned && (player.evil || player.werewolfTurned || !!role && EVIL_ROLES.includes(role))) return "evil";
  return role === "f01" || role === "f02" || role === "a02" ? "neutral" : "villager";
}

export type SantaReveal = { targetPlayerId: string; effect: "coal" | "immunity_full" };
export function resolveSantaReveal(sourceId: string, targetId: string, world: PhoneWorld): SantaReveal | null {
  const source = world.players.find(p => p.id === sourceId), target = world.players.find(p => p.id === targetId);
  if (!source || !target) return null;
  const alignment = broadAlignment(target);
  const naughty = alignment === "evil" || alignment === "solo";
  const coal = source.actingPoisoned && !target.illusion ? !naughty : naughty;
  return { targetPlayerId: targetId, effect: coal ? "coal" : "immunity_full" };
}

export type ShepherdReveal = { playerIds: [string, string]; sameAlignment: boolean; confused?: boolean };
export function resolveShepherdReveal(sourceId: string, ids: readonly string[], world: PhoneWorld): ShepherdReveal | null {
  const source = world.players.find(p => p.id === sourceId);
  const targets = ids.map(id => world.players.find(p => p.id === id));
  if (!source || ids.length !== 2 || ids[0] === ids[1] || ids.includes(sourceId) || targets.some(p => !p)) return null;
  const [first, second] = targets as [PhonePlayer, PhonePlayer];
  if (first.illusion || second.illusion) {
    return { playerIds: [ids[0], ids[1]], sameAlignment: false, confused: true };
  }
  const same = broadAlignment(first) === broadAlignment(second);
  return { playerIds: [ids[0], ids[1]], sameAlignment: source.actingPoisoned ? !same : same };
}
