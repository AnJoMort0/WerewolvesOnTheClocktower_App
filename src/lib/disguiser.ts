import type { GMGameState } from "./gmGameState";
import { powerRoles } from "./powerUsage";
import { createRandomId } from "./randomId";
import { isDetectableWerewolfRole, isRoleId, type RoleId } from "./roles";

/** Snapshot of the latest group-hunt target (or GM manual override) that Disguiser Werewolf shows as. */
export type DisguiseEntry = {
  id: string;
  targetPlayerId: string;
  roleId: RoleId;
  /** Non-null when created automatically by a current-cycle Werewolf group-hunt attack. */
  attackId: string | null;
};

export type DisguiserState = {
  stack: DisguiseEntry[];
  handledAttackIds: string[];
};

export function createDisguiserState(): DisguiserState {
  return { stack: [], handledAttackIds: [] };
}

export function isDisguiserState(value: unknown): value is DisguiserState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 300;
  if (!Array.isArray(record.stack) || record.stack.length > 200) return false;
  if (!Array.isArray(record.handledAttackIds) || record.handledAttackIds.length > 200 || !record.handledAttackIds.every(id)) return false;
  const seen = new Set<string>();
  return record.stack.every(entry => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
    const e = entry as Record<string, unknown>;
    if (!id(e.id) || seen.has(e.id) || !id(e.targetPlayerId) || !isRoleId(e.roleId)) return false;
    if (e.attackId !== null && !id(e.attackId)) return false;
    seen.add(e.id);
    return true;
  });
}

export function hasDisguiserInGame(state: Pick<GMGameState, "roleAssignments" | "actorCopiedRole" | "drunkardReplacementRole" | "collectorCopies" | "dogWolfStates" | "permanentlyDead" | "mimeMechanicalRole">): boolean {
  return Object.values(state.roleAssignments).includes("m10")
    || Object.values(powerRoles(state)).includes("m10");
}

export function activeDisguise(state: Pick<GMGameState, "disguiser">): DisguiseEntry | null {
  const stack = state.disguiser.stack;
  return stack.length ? stack[stack.length - 1] : null;
}

export function activeDisguiseTargetId(state: GMGameState): string | null {
  return hasDisguiserInGame(state) ? activeDisguise(state)?.targetPlayerId ?? null : null;
}

/**
 * Returns the disguised role card when `playerId` holds or copies `m10`,
 * an active disguise exists, and the player is not blocked by Coal or Burn.
 * Poison on `m10` does NOT suppress the disguise.
 */
export function disguisedCardForPlayer(
  state: GMGameState,
  playerId: string,
  actualRole: RoleId | undefined = state.roleAssignments[playerId],
  abilities: Readonly<Record<string, RoleId>> = powerRoles(state),
  overrideDisguise?: { roleId: RoleId } | null,
): RoleId | null {
  if (overrideDisguise === null) return null;
  const disguise = overrideDisguise ?? activeDisguise(state);
  if (!disguise) return null;
  if (actualRole !== "m10" && abilities[playerId] !== "m10") return null;
  const effects = state.playerEffects[playerId];
  if (effects?.has("coal") || effects?.has("burned")) return null;
  return disguise.roleId;
}

/** Keep the Disguise stack synchronized with unblocked, non-reverted group-hunt attacks. */
export function reconcileDisguiser(state: GMGameState): GMGameState {
  if (!hasDisguiserInGame(state)) {
    if (state.disguiser.stack.length === 0 && state.disguiser.handledAttackIds.length === 0) return state;
    return { ...state, disguiser: createDisguiserState() };
  }
  const activeGroupAttacks = new Set(
    state.gameplay.attacks.events
      .filter(e => e.kind === "attack" && e.attackKind === "group-hunt" && !e.reverted && !e.blocked)
      .map(e => e.id),
  );
  const prunedStack = state.disguiser.stack.filter(entry =>
    !!state.roleAssignments[entry.targetPlayerId]
    && (entry.attackId === null || activeGroupAttacks.has(entry.attackId)),
  );
  let stack = prunedStack;
  let handledAttackIds = state.disguiser.handledAttackIds;
  let changed = prunedStack.length !== state.disguiser.stack.length;

  for (const event of state.gameplay.attacks.events) {
    if (event.kind !== "attack" || event.attackKind !== "group-hunt" || event.reverted || event.blocked) continue;
    if (handledAttackIds.includes(event.id)) continue;
    const roleId = state.roleAssignments[event.targetId];
    if (!roleId) continue;
    if (!changed) stack = [...stack];
    if (handledAttackIds === state.disguiser.handledAttackIds) handledAttackIds = [...handledAttackIds];
    stack.push({ id: createRandomId(), targetPlayerId: event.targetId, roleId, attackId: event.id });
    handledAttackIds.push(event.id);
    changed = true;
  }

  return changed ? { ...state, disguiser: { stack, handledAttackIds } } : state;
}

/** Clear active disguise on Grave Robber role swap, ignoring already-handled current-cycle hunts until the next hunt. */
export function clearDisguiseForRoleChange(state: GMGameState): GMGameState {
  const currentHuntIds = state.gameplay.attacks.events
    .filter(e => e.kind === "attack" && e.attackKind === "group-hunt")
    .map(e => e.id);
  const handledAttackIds = [...new Set([...state.disguiser.handledAttackIds, ...currentHuntIds])];
  return { ...state, disguiser: { stack: [], handledAttackIds } };
}

/** Manual GM popover override. Preserves already-handled current-cycle hunt IDs so they do not re-apply. */
export function setDisguiseTarget(state: GMGameState, targetPlayerId: string, enabled: boolean): GMGameState {
  if (!hasDisguiserInGame(state) || !state.roleAssignments[targetPlayerId]) {
    throw new Error("Disguise is unavailable.");
  }
  const currentHuntIds = state.gameplay.attacks.events
    .filter(e => e.kind === "attack" && e.attackKind === "group-hunt")
    .map(e => e.id);
  const handledAttackIds = [...new Set([...state.disguiser.handledAttackIds, ...currentHuntIds])];
  const stack: DisguiseEntry[] = enabled
    ? [{ id: createRandomId(), targetPlayerId, roleId: state.roleAssignments[targetPlayerId], attackId: null }]
    : [];
  return { ...state, disguiser: { stack, handledAttackIds } };
}

export function appearsAsWerewolfToBoy(options: {
  abilityRole?: RoleId;
  objectiveRole?: RoleId;
  werewolfTurned?: boolean;
  disguisedRole?: RoleId | null;
}): boolean {
  const { abilityRole, objectiveRole, werewolfTurned = false, disguisedRole = null } = options;
  if (disguisedRole) return isDetectableWerewolfRole(disguisedRole);
  return werewolfTurned
    || (!!abilityRole && isDetectableWerewolfRole(abilityRole))
    || (abilityRole !== "t08" && !!objectiveRole && isDetectableWerewolfRole(objectiveRole));
}

/**
 * When a player webbed by `spiderId` is targeted by the Werewolves' group hunt
 * and a living player holding/copying `m10` has an active unblocked disguise,
 * Spider Tamer sees the disguise instead of the caught group-hunt Werewolf card.
 */
export function spiderGroupHuntDisguisedCard(
  state: GMGameState,
  spiderId: string,
  caughtId: string,
  abilities: Readonly<Record<string, RoleId>> = powerRoles(state),
  overrideDisguise?: { roleId: RoleId } | null,
): RoleId | null {
  const isGroupHuntWolf = state.roleAssignments[caughtId] === "e01"
    || abilities[caughtId] === "e01"
    || abilities[caughtId] === "m06"
    || abilities[caughtId] === "m08"
    || abilities[caughtId] === "m10"
    || !!state.playerEffects[caughtId]?.has("werewolf_turned");
  if (!isGroupHuntWolf) return null;

  const sourcedWebs = state.sourceEffects.applications
    .filter(a => a.source.playerId === spiderId && (a.effect === "webbed" || a.effect === "webbed_dog") && !a.ended && !a.reverted)
    .map(a => a.targetId);
  const webbedTargetIds = sourcedWebs.length > 0
    ? sourcedWebs
    : Object.entries(state.playerEffects)
      .filter(([, effects]) => effects.has("webbed") || effects.has("webbed_dog"))
      .map(([id]) => id);
  if (webbedTargetIds.length === 0) return null;

  const groupHuntHitWebbed = state.gameplay.attacks.events.some(e =>
    e.kind === "attack" && e.attackKind === "group-hunt" && !e.reverted && webbedTargetIds.includes(e.targetId),
  );
  if (!groupHuntHitWebbed) return null;

  for (const playerId of Object.keys(state.roleAssignments)) {
    if (state.permanentlyDead.has(playerId)) continue;
    const disguised = disguisedCardForPlayer(state, playerId, state.roleAssignments[playerId], abilities, overrideDisguise);
    if (disguised) return disguised;
  }
  return null;
}

/** Compact across the night boundary; current-cycle attack IDs reset with the cycle. */
export function compactDisguiserForNextNight(disguiser: DisguiserState): DisguiserState {
  const top = disguiser.stack.length ? disguiser.stack[disguiser.stack.length - 1] : null;
  return {
    stack: top ? [{ ...top, attackId: null }] : [],
    handledAttackIds: [],
  };
}
