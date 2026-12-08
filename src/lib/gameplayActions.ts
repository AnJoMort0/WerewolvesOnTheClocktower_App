import { CHARGE_POWERS } from "@/lib/powerState";
import { createRandomId } from "@/lib/randomId";
import type { GMGameState } from "@/lib/gmGameState";
import { MAX_GAME_LOG_EVENTS, type GameLogEvent } from "@/lib/gameLog";
import { createAttackLedger, isAttackLedger } from "@/lib/attackResolution";
import { createDeathLedger, isDeathLedger } from "@/lib/deathLedger";

/** Original Paranoid receipts use this allocation; acquired powers retain their dedicated stores. */
type OriginalPowerInstance = {
  id: string;
  playerId: string;
  roleId: "v10";
  provenance: "original";
  acquisitionId: string;
  lifeId: string;
};

/** A receipt of a resolved operation, not another writable attack/death store. */
export type GameplayAction = {
  id: string;
  cycleId: string;
  order: number;
  kind: "paranoid-assassination";
  power: OriginalPowerInstance;
  requestId: string | null;
  selectedTargetIds: string[];
  resolvedTargetIds: string[];
  randomChoices: string[];
  use: { field: "paranoidCharges"; before: number; after: number };
  dependencyIds: string[];
  logIds: string[];
  result: { id: string; revision: 1; outcome: "successful" | "prevented" };
};

export function createGameplayState(nightNumber = 1) {
  return {
    cycle: { id: createRandomId(), nightNumber },
    nextOrder: 1,
    powerInstances: {} as Record<string, OriginalPowerInstance>,
    actions: [] as GameplayAction[],
    attacks: createAttackLedger(),
    deaths: createDeathLedger(),
    completedPhoneActionIds: [] as string[],
  };
}

export type GameplayState = ReturnType<typeof createGameplayState>;

/** Night -> day -> Tribunal is one cycle. Logs have a separate retention policy. */
export function startGameplayCycle(state: GameplayState, nightNumber: number): GameplayState {
  if (state.cycle.nightNumber === nightNumber) return state;
  return { ...state, cycle: { id: createRandomId(), nightNumber }, nextOrder: 1, actions: [], attacks: createAttackLedger(),
    // Older deaths/triggers are compact provenance, never historical rollback.
    deaths: { ...state.deaths, consequences: [], corrections: [] }, completedPhoneActionIds: [] };
}

export function reconcileOriginalPowerInstances(before: GMGameState, after: GMGameState): GameplayState {
  const powerInstances = { ...after.gameplay.powerInstances };
  let changed = false;
  for (const [playerId, power] of Object.entries(powerInstances)) {
    if (after.roleAssignments[playerId] !== power.roleId) {
      delete powerInstances[playerId];
      changed = true;
    } else if (before.permanentlyDead.has(playerId) && !after.permanentlyDead.has(playerId)) {
      powerInstances[playerId] = { ...power, id: createRandomId(), lifeId: createRandomId() };
      changed = true;
    }
  }
  return changed ? { ...after.gameplay, powerInstances } : after.gameplay;
}

function readOriginalParanoidUses(state: GMGameState, playerId: string): number {
  if (state.roleAssignments[playerId] !== "v10") throw new Error("The original Paranoid power is unavailable.");
  return state.paranoidCharges;
}

export function planParanoidAction(state: GMGameState, input: {
  actorId: string;
  targetId: string;
  poisoned: boolean;
  randomTargetIds: string[];
  requestId?: string;
}, random = Math.random): GameplayAction | null {
  if (input.requestId && state.gameplay.actions.some(action => action.requestId === input.requestId)) return null;
  const uses = readOriginalParanoidUses(state, input.actorId);
  if (uses >= CHARGE_POWERS.v10.max) return null;
  const candidates = [...new Set(input.randomTargetIds)].filter(id => id !== input.actorId && id !== input.targetId);
  const resolvedId = input.poisoned ? candidates[Math.floor(random() * candidates.length)] : input.targetId;
  if (!resolvedId) return null;
  const power: OriginalPowerInstance = state.gameplay.powerInstances[input.actorId] ?? {
    id: createRandomId(), playerId: input.actorId, roleId: "v10", provenance: "original",
    acquisitionId: createRandomId(), lifeId: createRandomId(),
  };
  return {
    id: createRandomId(), cycleId: state.gameplay.cycle.id, order: state.gameplay.nextOrder,
    kind: "paranoid-assassination", power, requestId: input.requestId ?? null,
    selectedTargetIds: [input.targetId], resolvedTargetIds: [resolvedId],
    randomChoices: input.poisoned ? [resolvedId] : [],
    use: { field: "paranoidCharges", before: uses, after: uses + 1 }, dependencyIds: [], logIds: [],
    result: { id: createRandomId(), revision: 1, outcome: "prevented" },
  };
}

/** Called inside the existing staged command, after the shared status operation. */
export function finishParanoidAction(state: GMGameState, action: GameplayAction, logs: GameLogEvent[]): GMGameState {
  if (state.gameplay.actions.some(existing => existing.id === action.id
    || (action.requestId !== null && existing.requestId === action.requestId))) return state;
  if (action.cycleId !== state.gameplay.cycle.id || action.order !== state.gameplay.nextOrder
    || state.paranoidCharges !== action.use.before) throw new Error("The Paranoid plan is stale.");
  return {
    ...state,
    paranoidCharges: action.use.after,
    gameplay: {
      ...state.gameplay, nextOrder: action.order + 1,
      powerInstances: { ...state.gameplay.powerInstances, [action.power.playerId]: action.power },
      actions: [...state.gameplay.actions, { ...action, logIds: logs.map(event => event.id) }],
    },
    gameLogEvents: [...state.gameLogEvents, ...logs].slice(-MAX_GAME_LOG_EVENTS),
  };
}

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const identity = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 200;
const ids = (value: unknown): value is string[] => Array.isArray(value) && value.every(identity);
const positive = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value > 0;
const power = (value: unknown): value is OriginalPowerInstance => record(value)
  && identity(value.id) && identity(value.playerId) && value.roleId === "v10" && value.provenance === "original"
  && identity(value.acquisitionId) && identity(value.lifeId);

export function isGameplayState(value: unknown, nightNumber: unknown): value is GameplayState {
  if (!record(value) || !record(value.cycle) || !identity(value.cycle.id)
    || !positive(value.cycle.nightNumber) || value.cycle.nightNumber !== nightNumber || !positive(value.nextOrder)
    || !record(value.powerInstances) || !Object.entries(value.powerInstances).every(([id, ref]) => power(ref) && id === ref.playerId)
    || !Array.isArray(value.actions) || !isAttackLedger(value.attacks) || !isDeathLedger(value.deaths, value.attacks, value.cycle.id)
    || !ids(value.completedPhoneActionIds) || new Set(value.completedPhoneActionIds).size !== value.completedPhoneActionIds.length) return false;
  const actionIds = new Set<string>(), requestIds = new Set<string>(), resultIds = new Set<string>();
  let previousOrder = 0;
  for (const action of value.actions) {
    if (!record(action) || !identity(action.id) || actionIds.has(action.id) || action.kind !== "paranoid-assassination"
      || action.cycleId !== value.cycle.id || !positive(action.order) || action.order <= previousOrder || action.order >= value.nextOrder
      || !power(action.power) || (action.requestId !== null && (!identity(action.requestId) || requestIds.has(action.requestId)))
      || !ids(action.selectedTargetIds) || action.selectedTargetIds.length !== 1
      || !ids(action.resolvedTargetIds) || action.resolvedTargetIds.length !== 1
      || !ids(action.randomChoices) || action.randomChoices.length > 1
      || (action.randomChoices.length === 1 && action.randomChoices[0] !== action.resolvedTargetIds[0])
      || !record(action.use) || action.use.field !== "paranoidCharges"
      || (typeof action.use.before !== "number" || !Number.isInteger(action.use.before) || action.use.before < 0 || action.use.before >= CHARGE_POWERS.v10.max) || action.use.after !== action.use.before + 1
      || !ids(action.dependencyIds) || action.dependencyIds.some(id => !actionIds.has(id))
      || !ids(action.logIds) || !record(action.result) || !identity(action.result.id) || resultIds.has(action.result.id)
      || action.result.revision !== 1 || !["successful", "prevented"].includes(String(action.result.outcome))) return false;
    actionIds.add(action.id);
    resultIds.add(action.result.id);
    if (action.requestId !== null) requestIds.add(action.requestId as string);
    previousOrder = action.order;
  }
  return true;
}
