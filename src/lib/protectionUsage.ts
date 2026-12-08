import { CHARGE_POWERS } from "@/lib/powerState";
import type { GMGameState } from "./gmGameState";
import { powerRoles, readPowerState, writePowerState } from "./powerUsage";
import { applySourceEffect, effectSource, revertSourceEffect } from "./sourceEffects";
import { protectCouple } from "./relationships";

/** Shared script/circle/list/context operation; sealing and persistence belong to the GM command. */
export function spendProtectionUse(state: GMGameState, id: string, role: "s01" | "m01", poisoned: boolean): GMGameState {
  if (role === "s01") return protectCouple(state, id, poisoned);
  if (powerRoles(state)[id] !== role || state.permanentlyDead.has(id) || state.gameCyclePhase !== "night") return state;
  const mime = state.roleAssignments[id] === "a03", power = readPowerState(state, id);
  if (!mime && power.bigBadWolfCharges >= CHARGE_POWERS.m01.max) return state;
  const next = mime ? state : writePowerState(state, id, { bigBadWolfCharges: power.bigBadWolfCharges + 1 });
  return applySourceEffect(next, { source: effectSource(next, id, role), targetId: id, effect: "immunity_full" });
}

/** Unticking corrects only this allocation's most recent current-cycle grants. Older uses remain counters. */
export function toggleProtectionUse(state: GMGameState, id: string, role: "s01" | "m01", index: number, poisoned: boolean): GMGameState {
  if (!Number.isInteger(index) || index < 0 || index >= CHARGE_POWERS[role].max || powerRoles(state)[id] !== role) return state;
  const field = CHARGE_POWERS[role].field;
  const count = readPowerState(state, id)[field];
  if (count <= index) return spendProtectionUse(state, id, role, poisoned);
  const desired = count - 1;
  const source = effectSource(state, id, role);
  const grant = [...state.sourceEffects.applications].reverse().find(a => !a.reverted && a.cycleId === state.gameplay.cycle.id
    && a.source.playerId === id && a.source.powerId === source.powerId && a.source.mechanicalRole === role
    && a.allocationId === (state.powerAllocationIds[id] ?? null) && a.costs.some(c => c.field === field));
  const next = grant ? revertSourceEffect(state, grant.id) : state;
  return writePowerState(next, id, { [field]: desired });
}
