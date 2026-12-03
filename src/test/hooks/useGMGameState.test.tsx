import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyAttack, syncAttackProtection } from "@/lib/attackState";
import { useGMGameState } from "@/hooks/useGMGameState";
import { finishParanoidAction, planParanoidAction } from "@/lib/gameplayActions";
import { finalizeDeaths, returnFromDeath } from "@/lib/deathLifecycle";
import { queueAngelReturn, resolveAngelReturns } from "@/lib/returnActions";
import { decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { changeObjective } from "@/lib/objectiveActions";
import { resolveObjectives } from "@/lib/objectives";
import { toggleLover, protectCouple, reconcileRelationships, revertRelationship, replaceLover } from "@/lib/relationships";
import { projectGMCharacters } from "@/lib/gmRosterProjection";
import { parsePlayerCharacterMetadata } from "@/lib/playerCharacter";
import { sealSelection, revertSelection } from "@/lib/selectionActions";
import { createDogWolfState } from "@/lib/dogWolf";

it("closes selection reversions at next night without losing the chosen owner", () => {
  const { result } = renderHook(useGMGameState);
  const { getState, replaceState, setters } = result.current;
  act(() => {
    setters.roleAssignments({ dog: "a02", witch: "e02" });
    const before = getState();
    replaceState(sealSelection(before, { ...before, dogWolfStates: { dog: createDogWolfState("witch") } }, "role-a02", "dog", "witch", () => null));
  });
  const id = getState().selectionActions[0].id;
  act(() => setters.nightNumber(2));
  expect(getState().selectionActions).toEqual([]);
  expect(getState().dogWolfStates.dog.ownerPlayerId).toBe("witch");
  expect(revertSelection(getState(), id)).toBe(getState());
  expect(decodeGMCheckpoint(encodeGMCheckpoint(getState()))).not.toBeNull();
});

it.each([false, true])("retains Secret Lover concealment or later GM disclosure=%s across the next night", disclosed => {
  const { result } = renderHook(useGMGameState);
  const { getState, replaceState, setters } = result.current;
  act(() => {
    setters.roleAssignments({ cupid: "s01", a: "v02", b: "v03", secret: "as01b" });
    const paired = toggleLover(toggleLover(getState(), "a", "cupid"), "b", "cupid");
    let changed = replaceLover(paired, "secret", "a", false);
    if (disclosed) changed = changeObjective(changed, "b", "v01");
    replaceState(changed);
    setters.nightNumber(2);
  });
  const game = decodeGMCheckpoint(encodeGMCheckpoint(getState()))!;
  const roster = Object.keys(game.roleAssignments).map((id, seat_position) => ({ id, name: id, seat_position, is_traveller: false, traveller_alignment: null }));
  expect(parsePlayerCharacterMetadata(projectGMCharacters(game, roster).b).effectiveObjective?.ref.kind).toBe(disclosed ? "village" : "lovers");
  expect(resolveObjectives(game).b.ref.kind).toBe("village");
});

it("closes relationship corrections at next night while retaining the pair and valid protection provenance", () => {
  const { result } = renderHook(useGMGameState);
  const { getState, replaceState, setters } = result.current;
  act(() => {
    setters.roleAssignments({ cupid: "s01", a: "v02", b: "v03" });
    const paired = reconcileRelationships(toggleLover(toggleLover(getState(), "a", "cupid"), "b", "cupid"));
    replaceState(protectCouple(paired, "cupid", false));
  });
  const actionId = getState().relationships.actions[0].id;
  expect(getState().sourceEffects.applications[0].relationshipActionIds).toHaveLength(2);
  act(() => setters.nightNumber(2));
  expect(getState().relationships.actions).toEqual([]);
  expect(getState().playerEffects.a.has("lover")).toBe(true);
  expect(resolveObjectives(getState()).cupid).toEqual({ ref: { kind: "lovers" }, supporter: true });
  expect(revertRelationship(getState(), actionId)).toBe(getState());
  expect(decodeGMCheckpoint(encodeGMCheckpoint(getState()))).not.toBeNull();
});

it("closes current-cycle objective correction without losing durable supported identity", () => {
  const { result } = renderHook(useGMGameState);
  const { getState, replaceState, setters } = result.current;
  act(() => {
    setters.roleAssignments({ white: "s02", harlot: "t08" });
    replaceState(changeObjective(getState(), "harlot", "s02", "white"));
  });
  expect(getState().objectiveActions).toHaveLength(1);
  act(() => setters.nightNumber(2));
  expect(getState().objectiveActions).toEqual([]);
  expect(resolveObjectives(getState()).harlot).toEqual({ ref: { kind: "whiteWolf", playerId: "white" }, supporter: true });
  expect(decodeGMCheckpoint(encodeGMCheckpoint(getState()))).not.toBeNull();
});

it("keeps a planned resurrection, charge and notification out of the live state until committed", () => {
  const { result } = renderHook(useGMGameState);
  const notice = vi.fn();
  const { setters, planChanges, getState, replaceState, stagePlayers, afterCommit } = result.current;
  const previous = getState();

  const plan = planChanges(() => {
    setters.travellerUses(uses => ({ ...uses, archangel: 1 }));
    setters.playerStatuses(statuses => ({ ...statuses, ghost: "alive" }));
    stagePlayers([{ id: "ghost", is_alive: true }]);
    stagePlayers([{ id: "ghost", character: "v18" }]);
    afterCommit(notice);
    expect(getState().travellerUses.archangel).toBe(1);
  });

  expect(getState()).toBe(previous);
  expect(notice).not.toHaveBeenCalled();
  expect(plan.players).toEqual([{ id: "ghost", is_alive: true, character: "v18" }]);

  act(() => {
    replaceState(plan.state);
    plan.effects.forEach(effect => effect());
  });
  expect(result.current.state.playerStatuses.ghost).toBe("alive");
  expect(result.current.state.travellerUses.archangel).toBe(1);
  expect(notice).toHaveBeenCalledOnce();
});

it("keeps the cycle across day/Tribunal and advances it atomically at next night; revival changes life identity only", () => {
  const { result } = renderHook(useGMGameState);
  const { setters, getState, replaceState } = result.current;
  act(() => {
    setters.roleAssignments({ paranoid: "v10" });
    const state = getState();
    replaceState(finishParanoidAction(state, planParanoidAction(state, {
      actorId: "paranoid", targetId: "target", poisoned: false, randomTargetIds: [],
    })!, []));
  });
  const cycle = getState().gameplay.cycle.id;
  const power = getState().gameplay.powerInstances.paranoid;
  act(() => { setters.gameCyclePhase("day"); setters.dayPhase("tribunal"); });
  expect(getState().gameplay.cycle.id).toBe(cycle);
  act(() => { setters.permanentlyDead(new Set(["paranoid"])); setters.permanentlyDead(new Set()); });
  const revived = getState().gameplay.powerInstances.paranoid;
  expect(revived.acquisitionId).toBe(power.acquisitionId);
  expect(revived.lifeId).not.toBe(power.lifeId);
  expect(getState().gameplay.actions[0].power).toEqual(power);
  expect(getState().paranoidCharges).toBe(1); // Raw metadata setters do not constitute a legitimate resurrection.
  act(() => setters.nightNumber(2));
  expect(getState().gameplay.cycle.id).not.toBe(cycle);
  expect(getState().gameplay.actions).toEqual([]);
});

it("freezes settled attack contributions so a legitimate revival cannot reapply an old red X", () => {
  const { result } = renderHook(useGMGameState);
  const { getState, replaceState } = result.current;
  act(() => {
    replaceState(applyAttack(getState(), { attackKind: "manual", source: { kind: "manual", playerId: null,
      powerId: "manual", label: "manual", mechanicalRole: "manual" }, targetId: "victim", selectedTargetId: "victim",
      blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] }).state);
    replaceState(finalizeDeaths(getState(), ["victim"]));
    replaceState(returnFromDeath(getState(), "victim"));
    replaceState(syncAttackProtection(getState()));
  });
  expect(getState().playerStatuses.victim).toBe("alive");
});

it("commits the queued boundary return with one allocation and compacts its completed receipt safely", () => {
  const { result } = renderHook(useGMGameState);
  const { getState, replaceState, setters, planChanges } = result.current;
  act(() => {
    setters.roleAssignments({ angel: "v18", target: "v13" }); setters.judgeCharges(2);
    let state = applyAttack(getState(), { attackKind: "manual", source: { kind: "manual", playerId: null, powerId: "manual", mechanicalRole: "manual", label: "manual" },
      targetId: "target", selectedTargetId: "target", blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [] }).state;
    state = finalizeDeaths(state, ["target"]);
    replaceState(queueAngelReturn({ ...state, gameCyclePhase: "day" }, { actorId: "angel", targetId: "target", selectedTargetId: "target", stained: true }));
  });
  const transaction = planChanges(() => {
    replaceState(resolveAngelReturns(getState(), 2)); setters.nightNumber(2); setters.gameCyclePhase("night");
  });
  expect(getState().permanentlyDead.has("target")).toBe(true); expect(getState().judgeCharges).toBe(2);
  expect(transaction.state.judgeCharges).toBe(0); expect(decodeGMCheckpoint(encodeGMCheckpoint(transaction.state))).not.toBeNull();
  act(() => { replaceState(transaction.state); setters.nightNumber(3); });
  expect(getState().returnActions).toEqual([]); expect(decodeGMCheckpoint(encodeGMCheckpoint(getState()))).not.toBeNull();
});
