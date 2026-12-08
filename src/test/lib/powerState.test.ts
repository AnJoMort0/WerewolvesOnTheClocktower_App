import { describe, expect, it } from "vitest";
import { CHARGE_POWERS, EMPTY_POWER_STATE } from "@/lib/powerState";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { createDogWolfState } from "@/lib/dogWolf";
import { readPowerState, resetPowerUses, restoreSpentPowerUses, writePowerState } from "@/lib/powerUsage";
import { changedPowerUse } from "@/lib/scriptActionTracking";
import type { RoleId } from "@/lib/roles";

describe("ordinary power allocations", () => {
  it.each(Object.entries(CHARGE_POWERS))("keeps %s independent through reset, correction and recovery", (role, { field, max }) => {
    let state = createGMGameState();
    state.roleAssignments = { original: role as RoleId, actor: "a04", mime: "a03", drunkard: "a01", dog: "a02", collector: "t05" };
    state.actorCopiedRole = role as RoleId;
    state.dogWolfStates.dog = { ...createDogWolfState("original"), independentRole: role as RoleId };
    state.collectorCopies.collector = { id: "copy", role: role as RoleId, playerId: "original", expiresAfterNight: 2, powerState: { ...EMPTY_POWER_STATE } };
    const owners = Object.keys(state.roleAssignments);
    for (const id of owners) {
      expect(readPowerState(state, id)[field]).toBe(0);
      state = writePowerState(state, id, { [field]: max });
    }
    expect(decodeGMCheckpoint(encodeGMCheckpoint(state))).not.toBeNull();
    const allocation = state.powerAllocationIds.dog;
    state = resetPowerUses(state, "dog", role as RoleId);
    expect(state.powerAllocationIds.dog).not.toBe(allocation);
    expect(readPowerState(state, "dog")[field]).toBe(0);
    for (const id of owners.filter(id => id !== "dog")) expect(readPowerState(state, id)[field]).toBe(max);
    state = restoreSpentPowerUses(state, "dog", { [field]: max + 1 });
    expect(readPowerState(state, "dog")[field]).toBe(max);
    expect(changedPowerUse(EMPTY_POWER_STATE, readPowerState(state, "dog"))).toEqual({ used: true, indexes: Array.from({ length: max }, (_, i) => i) });
    const invalid = writePowerState(state, "dog", { [field]: max + 1 });
    expect(decodeGMCheckpoint(encodeGMCheckpoint(invalid))).toBeNull();
    expect(decodeGMCheckpoint(encodeGMCheckpoint(writePowerState(state, "original", { [field]: max + 1 })))).toBeNull();
  });
});
