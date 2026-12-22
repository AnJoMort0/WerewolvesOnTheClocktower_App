import { applyPlayerAlignment, type AlignmentObjective } from "./alignment";
import type { GMGameState } from "./gmGameState";
import { createRandomId } from "./randomId";
import { resolveObjectives, objectiveRole } from "./objectives";
import { effectSource, revertSourceEffect } from "./sourceEffects";
import type { AttackSource } from "./attackResolution";
import type { StatusEffect } from "./effects";
import { MAX_GAME_LOG_EVENTS, type GameLogPlayerSnapshot } from "./gameLog";
import { powerRoles } from "./powerUsage";
import { powerDeathSupport } from "./deathLifecycle";
import { isRoleId, type RoleId } from "./roles";

type Selection = { role: AlignmentObjective | null; supportedPlayerId?: string; factionEffects: StatusEffect[] };
export type ObjectiveAction = { id: string; cycleId: string; source: AttackSource | null; targetId: string; selectedTargetId: string;
  before: Selection; after: Selection; reverted: boolean; allocationId: string | null; usedBefore: boolean; effectIds: string[]; requiredDeathIds: string[] };
const selection = (game: GMGameState, id: string): Selection => ({ role: game.alignmentOverrides[id] ?? null,
  ...(game.objectiveSupportTargets[id] ? { supportedPlayerId: game.objectiveSupportTargets[id] } : {}),
  factionEffects: [...(game.playerEffects[id] ?? [])].filter(e => e === "evil_being" || e === "villager_aligned") });
const applySelection = (game: GMGameState, id: string, value: Selection) => {
  const next = applyPlayerAlignment(game, id, value.role, value.supportedPlayerId);
  const effects = new Set(next.playerEffects[id]);
  effects.delete("evil_being"); effects.delete("villager_aligned");
  value.factionEffects.forEach(e => effects.add(e));
  return { ...next, playerEffects: { ...next.playerEffects, [id]: effects } };
};

/** All objective controls and Harlot inputs run inside the existing checkpoint command. */
export function changeObjective(game: GMGameState, targetId: string, role: AlignmentObjective | null, supportedPlayerId?: string,
  actorId?: string, selectedTargetId = targetId, actorRole: RoleId = "t08"): GMGameState {
  const next = applyPlayerAlignment(game, targetId, role, supportedPlayerId);
  if (next === game) return game;
  const action: ObjectiveAction = { id: createRandomId(), cycleId: game.gameplay.cycle.id,
    source: actorId ? effectSource(game, actorId, actorRole) : null, targetId, selectedTargetId,
    before: selection(game, targetId), after: selection(next, targetId), reverted: false,
    allocationId: actorId ? game.powerAllocationIds[actorId] ?? null : null, usedBefore: !!actorId && game.usedTravellerPowerIds.has(actorId), effectIds: [],
    requiredDeathIds: actorId ? powerDeathSupport(game, actorId) : [] };
  const used = new Set(next.usedTravellerPowerIds);
  if (actorId && actorRole === "t08") used.add(actorId);
  return { ...next, usedTravellerPowerIds: used, objectiveActions: [...next.objectiveActions.filter(a => a.cycleId === game.gameplay.cycle.id), action] };
}

export function applyHarlotObjective(game: GMGameState, actorId: string, selectedTargetId: string, poisoned: boolean,
  roster: Parameters<typeof resolveObjectives>[1] = []): GMGameState {
  if (powerRoles(game)[actorId] !== "t08" || game.usedTravellerPowerIds.has(actorId) || [actorId, selectedTargetId].some(id =>
    !game.roleAssignments[id] || game.permanentlyDead.has(id) || game.playerStatuses[id] === "dead-this-night")) return game;
  const recipient = poisoned ? actorId : selectedTargetId, reference = poisoned ? selectedTargetId : actorId;
  const objective = resolveObjectives(game, roster)[reference];
  // Preserve Harlot's established non-Evil fallback for an unchosen faction.
  return changeObjective(game, recipient, objectiveRole(objective) ?? "v01",
    "playerId" in objective.ref ? objective.ref.playerId : undefined, actorId, selectedTargetId);
}

/** Replay only this player's current-cycle objective choices; unrelated later changes survive. */
export function revertObjectiveAction(game: GMGameState, actionId: string): GMGameState {
  const action = game.objectiveActions.find(a => a.id === actionId);
  if (!action || action.reverted || action.cycleId !== game.gameplay.cycle.id) return game;
  const actions = game.objectiveActions.map(a => a.id === actionId ? { ...a, reverted: true } : a);
  const targetActions = actions.filter(a => a.cycleId === action.cycleId && a.targetId === action.targetId);
  const active = targetActions.filter(a => !a.reverted);
  const last = active[active.length - 1];
  let next = applySelection(game, action.targetId, last?.after ?? targetActions[0].before);
  for (const effectId of action.effectIds) next = revertSourceEffect(next, effectId);
  const actorId = action.source?.playerId, used = new Set(next.usedTravellerPowerIds);
  if (actorId && action.source?.mechanicalRole === "t08" && !action.usedBefore && (next.powerAllocationIds[actorId] ?? null) === action.allocationId
    && !actions.some(a => a.id !== actionId && !a.reverted && a.source?.playerId === actorId && a.allocationId === action.allocationId)) used.delete(actorId);
  next = { ...next, objectiveActions: actions, usedTravellerPowerIds: used,
    gameLogEvents: next.gameLogEvents.filter(l => l.actionId !== action.id) };
  return next;
}

export function sealObjectiveActions(before: GMGameState, next: GMGameState, snapshot: (id: string) => GameLogPlayerSnapshot | null,
  label: (role: AlignmentObjective) => string): GMGameState {
  const added = next.objectiveActions.filter(a => !before.objectiveActions.some(old => old.id === a.id));
  const effects = next.sourceEffects.applications.filter(a => !before.sourceEffects.applications.some(old => old.id === a.id));
  const logs = added.map(a => ({ id: createRandomId(), actionId: a.id, createdAt: Date.now(),
    phase: next.gameCyclePhase === "night" ? "night" as const : next.dayPhase, phaseNumber: next.nightNumber,
    action: "role_action" as const, actorRole: a.source && isRoleId(a.source.mechanicalRole) ? a.source.mechanicalRole : null, actor: a.source?.playerId ? snapshot(a.source.playerId) : null,
    effect: a.after.role === "e02" ? "evil_being" as const : a.after.role === "v01" ? "villager_aligned" as const : undefined,
    target: snapshot(a.targetId), detail: a.after.role && a.after.role !== "e02" && a.after.role !== "v01" ? [label(a.after.role),
      a.after.supportedPlayerId ? snapshot(a.after.supportedPlayerId)?.name : null].filter(Boolean).join(" · ") : undefined }));
  if (!added.length) return next;
  const owner = added[0];
  const effectIds = new Set(effects.map(e => e.id));
  const oldActionIds = new Set(effects.map(e => e.actionId));
  return { ...next, objectiveActions: next.objectiveActions.map(a => a.id === owner.id ? { ...a, effectIds: [...effectIds] } : a),
    sourceEffects: { ...next.sourceEffects, applications: next.sourceEffects.applications.map(a => effectIds.has(a.id) ? { ...a, actionId: owner.id } : a) },
    gameLogEvents: [...next.gameLogEvents.map(l => l.actionId && oldActionIds.has(l.actionId) ? { ...l, actionId: owner.id } : l), ...logs].slice(-MAX_GAME_LOG_EVENTS) };
}

export function reconcileObjectiveActions(game: GMGameState): GMGameState {
  let next = game;
  for (const action of game.objectiveActions) {
    if (!action.reverted && action.cycleId === game.gameplay.cycle.id
      && action.requiredDeathIds.some(id => game.gameplay.deaths.records.some(d => d.id === id && d.revoked))) {
      next = revertObjectiveAction(next, action.id);
    }
  }
  return next;
}

export function isObjectiveActions(value: unknown): value is ObjectiveAction[] {
  const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 200;
  const selectionValid = (v: unknown) => record(v) && (v.role === null || ["v01", "e02", "s01", "s02", "as01b"].includes(String(v.role)))
    && (v.supportedPlayerId === undefined || id(v.supportedPlayerId))
    && ((v.role === "s02" || v.role === "as01b") === (v.supportedPlayerId !== undefined))
    && Array.isArray(v.factionEffects) && v.factionEffects.every(e => e === "evil_being" || e === "villager_aligned");
  if (!Array.isArray(value)) return false;
  const seen = new Set<string>();
  return value.every(a => {
    if (!record(a) || !id(a.id) || seen.has(a.id) || !id(a.cycleId) || !id(a.targetId) || !id(a.selectedTargetId)
      || typeof a.reverted !== "boolean" || typeof a.usedBefore !== "boolean" || a.allocationId !== null && !id(a.allocationId)
      || !Array.isArray(a.effectIds) || !a.effectIds.every(id)
      || !Array.isArray(a.requiredDeathIds) || !a.requiredDeathIds.every(id)
      || !selectionValid(a.before) || !selectionValid(a.after)
      || a.source !== null && (!record(a.source) || a.source.kind !== "player" || !id(a.source.playerId) || !id(a.source.powerId)
        || !["t08", "f01", "f02", "l03"].includes(String(a.source.mechanicalRole)) || !id(a.source.label)
        || a.source.actingRole !== undefined && !isRoleId(a.source.actingRole))) return false;
    seen.add(a.id); return true;
  });
}
