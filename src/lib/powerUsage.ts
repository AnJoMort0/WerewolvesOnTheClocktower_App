import { getEffectiveRoleAssignments } from "@/lib/actor";
import { EMPTY_POWER_STATE, CHARGE_CAPACITIES, powerUseFields, type ChargeField, type PowerState } from "@/lib/powerState";
import { getDogWolfAbilityRoleAssignments } from "@/lib/dogWolf";
import type { GMGameState } from "@/lib/gmGameState";
import type { RoleId } from "@/lib/roles";
import { createRandomId } from "@/lib/randomId";

/** Adapt existing original and independent stores; do not allocate a second counter. */
export function readPowerState(state: GMGameState, id: string): PowerState {
  return state.dogWolfStates[id]?.powerState ?? state.collectorCopies[id]?.powerState
    ?? (state.roleAssignments[id] === "a04" ? state.actorPowerState : state.roleAssignments[id] === "a03" ? state.mimePowerState
      : state.roleAssignments[id] === "a01" ? state.drunkardPowerState : state);
}

export function writePowerState(state: GMGameState, id: string, patch: Partial<PowerState>): GMGameState {
  if (state.dogWolfStates[id]) return { ...state, dogWolfStates: { ...state.dogWolfStates, [id]: { ...state.dogWolfStates[id], powerState: { ...state.dogWolfStates[id].powerState, ...patch } } } };
  if (state.collectorCopies[id]) return { ...state, collectorCopies: { ...state.collectorCopies, [id]: { ...state.collectorCopies[id], powerState: { ...state.collectorCopies[id].powerState, ...patch } } } };
  const role = state.roleAssignments[id];
  const field = role === "a04" ? "actorPowerState" : role === "a03" ? "mimePowerState" : role === "a01" ? "drunkardPowerState" : null;
  return field ? { ...state, [field]: { ...state[field], ...patch } } : { ...state, ...patch };
}

type PowerRoleState = Pick<GMGameState, "roleAssignments" | "actorCopiedRole" | "drunkardReplacementRole" | "collectorCopies" | "dogWolfStates" | "permanentlyDead" | "mimeMechanicalRole">;
export function powerRoles(state: PowerRoleState, retainedGhosts: Iterable<string> = []): Record<string, RoleId> {
  const roles = { ...getEffectiveRoleAssignments(state.roleAssignments, state.actorCopiedRole, state.drunkardReplacementRole) };
  for (const [id, copy] of Object.entries(state.collectorCopies)) roles[id] = copy.role;
  const abilities = getDogWolfAbilityRoleAssignments(roles, state.dogWolfStates, state.permanentlyDead, retainedGhosts);
  for (const [id, role] of Object.entries(state.roleAssignments)) if (role === "a03" && state.mimeMechanicalRole) abilities[id] = state.mimeMechanicalRole;
  return abilities;
}

export function spentPowerUses(state: GMGameState, id: string, role: RoleId): Partial<PowerState> {
  const power = readPowerState(state, id);
  return Object.fromEntries(powerUseFields(role).map(field => [field, power[field]]));
}

export function restoreSpentPowerUses(state: GMGameState, id: string, spent: Partial<PowerState>): GMGameState {
  const power = readPowerState(state, id);
  const patch = Object.fromEntries(Object.entries(spent).map(([key, old]) => {
    const current = power[key as keyof PowerState];
    return [key, typeof old === "number" && typeof current === "number" ? Math.min(CHARGE_CAPACITIES[key as ChargeField], current + old)
      : typeof old === "boolean" && typeof current === "boolean" ? current || old : current];
  }));
  return writePowerState(state, id, patch);
}

/** New allocation only for a legitimate return, conversion, or fresh role exchange. */
export function resetPowerUses(state: GMGameState, id: string, role = powerRoles(state)[id]): GMGameState {
  const patch = Object.fromEntries((role ? powerUseFields(role) : []).map(field => [field, EMPTY_POWER_STATE[field]]));
  let next = writePowerState(state, id, patch);
  const usedTravellerPowerIds = new Set(next.usedTravellerPowerIds), colossusUsedPlayerIds = new Set(next.colossusUsedPlayerIds);
  usedTravellerPowerIds.delete(id); colossusUsedPlayerIds.delete(id);
  next = { ...next, usedTravellerPowerIds, colossusUsedPlayerIds,
    travellerUses: { ...next.travellerUses, [id]: 0 }, bureaucratUsesByPlayer: { ...next.bureaucratUsesByPlayer, [id]: 0 },
    powerAllocationIds: { ...next.powerAllocationIds, [id]: createRandomId() } };
  if (next.roleAssignments[id] === "a04") next = { ...next, actorIdolUses: 0 };
  if (next.dogWolfStates[id]) next = { ...next, dogWolfStates: { ...next.dogWolfStates,
    [id]: { ...next.dogWolfStates[id], actorIdolUses: 0 } } };
  return next;
}

/** A real character change ends the player's former copied-power allocation. */
export function changeCharacter(state: GMGameState, id: string, role: RoleId): GMGameState {
  const oldRole = state.roleAssignments[id];
  const dogWolfStates = { ...state.dogWolfStates }, collectorCopies = { ...state.collectorCopies };
  delete dogWolfStates[id]; delete collectorCopies[id];
  return resetPowerUses({ ...state, dogWolfStates, collectorCopies,
    roleAssignments: { ...state.roleAssignments, [id]: role },
    ...(oldRole === "a04" || role === "a04" ? { actorCopiedRole: null, actorCopyNoticeNight: null, actorPowerState: { ...EMPTY_POWER_STATE } } : {}),
    ...(oldRole === "a03" || role === "a03" ? { mimeCopiedRole: null, mimeMechanicalRole: null, mimeCornerRole: null, mimePowerState: { ...EMPTY_POWER_STATE } } : {}),
  }, id, role);
}
