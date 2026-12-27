import { isAbilityGhost, type TravellerState } from "./travellers";
import type { GMGameState } from "./gmGameState";
import type { CheckpointCommand } from "./gmCheckpointClient";
import { getPlayerActionRole, getPowerUseChanges, type PlayerActionState } from "./playerActions";
import { powerRoles, readPowerState } from "./powerUsage";
import { isProphecyRetentionActive } from "./prophecy";
import type { RoleId } from "./roles";

export function retainedPowerPlayers(state: GMGameState): Set<string> {
  return new Set(Object.entries(state.prophecyDeadAtNight).filter(([, night]) => isProphecyRetentionActive(night + 1,
    { phase: state.gameCyclePhase === "night" ? "night" : state.dayPhase, number: state.nightNumber })).map(([id]) => id));
}

/** The same source/allocation uses drive GM controls and durable phone eligibility. */
export function playerActionUses(state: GMGameState): Partial<Record<RoleId, Record<string, number>>> {
  const result: Partial<Record<RoleId, Record<string, number>>> = { v10: {}, v18: {}, v23: {}, t09: {}, t11: {} };
  const abilities = powerRoles(state, retainedPowerPlayers(state));
  const deadWebs = Object.entries(state.playerEffects).filter(([id, effects]) => state.permanentlyDead.has(id) && (effects.has("webbed") || effects.has("webbed_dog"))).map(([id]) => id);
  const sourced = new Set(Object.values(state.sourcedEffectTargets).flatMap(targets => [targets.webbed, targets.webbed_dog]).filter(Boolean));
  for (const [id, role] of Object.entries(abilities)) {
    const uses = result[role]; if (!uses) continue;
    const power = readPowerState(state, id);
    const mime = state.roleAssignments[id] === "a03" && state.mimeMechanicalRole === role;
    const web = state.sourcedEffectTargets[id]?.webbed ?? state.sourcedEffectTargets[id]?.webbed_dog;
    const freeWeb = !state.permanentlyDead.has(id) && (web ? state.permanentlyDead.has(web) : state.roleAssignments[id] === "v23" && deadWebs.some(target => !sourced.has(target)));
    uses[id] = mime ? 0 : role === "v10" ? power.paranoidCharges : role === "v18" ? power.angelCharges
      : role === "v23" ? freeWeb ? 0 : Number(power.spiderDayChangeUsed) : state.travellerUses[id] ?? 0;
  }
  return result;
}

export function planPlayerActionSync(state: GMGameState, queue: PlayerActionState, roster: readonly { id: string; traveller_state: TravellerState | null }[] = []): CheckpointCommand["actionSync"] | undefined {
  const ghosts = retainedPowerPlayers(state), roles = powerRoles(state, ghosts);
  const removeRequestIds = queue.requests.filter(request => {
    if (roles[request.actorPlayerId] !== getPlayerActionRole(request.kind) || state.permanentlyDead.has(request.actorPlayerId) && !ghosts.has(request.actorPlayerId)) return true;
    const targetDead = state.permanentlyDead.has(request.targetPlayerId) || state.playerStatuses[request.targetPlayerId] === "dead" || state.playerStatuses[request.targetPlayerId] === "dead-this-night";
    return request.kind === "v18-resurrect" ? !isAbilityGhost(state.permanentlyDead.has(request.targetPlayerId), roster.find(p => p.id === request.targetPlayerId)?.traveller_state)
      : request.kind === "v10-assassinate" || request.kind === "v23-web" ? targetDead : false;
  }).map(r => r.id);
  const powerUses = getPowerUseChanges(queue.powerUses, playerActionUses(state));
  return removeRequestIds.length || Object.keys(powerUses).length ? { removeRequestIds, powerUses } : undefined;
}
