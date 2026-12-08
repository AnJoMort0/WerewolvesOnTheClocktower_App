import { CHARGE_POWERS } from "@/lib/powerState";
import { isRoleId } from "./roles";
import type { GMGameState } from "./gmGameState";
import type { AttackSource } from "./attackResolution";
import { effectSource, applySourceEffect, revertSourceEffect } from "./sourceEffects";
import { powerRoles, readPowerState, writePowerState } from "./powerUsage";
import { powerDeathSupport } from "./deathLifecycle";
import { createRandomId } from "./randomId";
import { MAX_GAME_LOG_EVENTS, type GameLogPlayerSnapshot } from "./gameLog";

type RelationshipAction = { id: string; cycleId: string; source: AttackSource | null;
  before: string[]; added: string[]; removed: string[]; requiredActionIds: string[]; requiredDeathIds: string[]; reverted: boolean };
type CupidSupport = { source: AttackSource; requiredDeathIds: string[] };
export type Relationships = { actions: RelationshipAction[]; cupidSupport: CupidSupport[]; corrections: string[];
  concealedLovers: { playerId: string; actionId: string; members: string[]; objectiveActionIds: string[] }[] };
export const createRelationships = (): Relationships => ({ actions: [], cupidSupport: [], corrections: [], concealedLovers: [] });
export const loverIds = (game: Pick<GMGameState, "playerEffects">): string[] => Object.keys(game.playerEffects).filter(id => game.playerEffects[id].has("lover"));

function writeMembers(game: GMGameState, members: string[]): GMGameState {
  return { ...game, playerEffects: Object.fromEntries(Object.entries(game.playerEffects).map(([id, flags]) => {
    const next = new Set(flags);
    if (members.includes(id)) next.add("lover"); else next.delete("lover");
    return [id, next];
  }).concat(members.filter(id => !game.playerEffects[id]).map(id => [id, new Set(["lover"])]))) };
}

function changeMembers(game: GMGameState, added: string[], removed: string[], source: AttackSource | null, dependent = false): GMGameState {
  const before = loverIds(game);
  const next = [...before.filter(id => !removed.includes(id)), ...added.filter(id => !before.includes(id))];
  if (next.length > 2 || next.length === before.length && next.every(id => before.includes(id))) return game;
  const action: RelationshipAction = { id: createRandomId(), cycleId: game.gameplay.cycle.id, source, before, added, removed,
    requiredActionIds: dependent ? game.relationships.actions.filter(a => !a.reverted && a.cycleId === game.gameplay.cycle.id).map(a => a.id) : [],
    requiredDeathIds: source?.playerId ? powerDeathSupport(game, source.playerId) : [], reverted: false };
  const concealedLovers = dependent && source?.mechanicalRole === "as01b"
    ? [...game.relationships.concealedLovers.filter(c => !removed.includes(c.playerId)), ...removed.map(playerId => ({ playerId, actionId: action.id, members: before,
      objectiveActionIds: game.objectiveActions.filter(a => a.targetId === playerId && !a.reverted).map(a => a.id) }))]
    : game.relationships.concealedLovers;
  return writeMembers({ ...game, relationships: { ...game.relationships, concealedLovers, actions: [...game.relationships.actions, action] } }, next);
}

/** Contextual corrections edit the sole pair; copied Cupid never creates another. */
export function toggleLover(game: GMGameState, targetId: string, sourceId?: string): GMGameState {
  if (!game.roleAssignments[targetId]) return game;
  if (sourceId && (powerRoles(game)[sourceId] !== "s01" || game.roleAssignments[sourceId] !== "s01")) return game;
  const present = loverIds(game).includes(targetId);
  return changeMembers(game, present ? [] : [targetId], present ? [targetId] : [], sourceId ? effectSource(game, sourceId, "s01") : null);
}

export function replaceLover(game: GMGameState, sourceId: string, partnerId: string, poisoned: boolean): GMGameState {
  const members = loverIds(game);
  if (poisoned || powerRoles(game)[sourceId] !== "as01b" || members.length !== 2 || members.includes(sourceId)
    || !members.includes(partnerId) || game.playerEffects[partnerId]?.has("immunity_cupid")
    || game.permanentlyDead.has(sourceId) || game.permanentlyDead.has(partnerId)) return game;
  return changeMembers(game, [sourceId], members.filter(id => id !== partnerId), effectSource(game, sourceId, "as01b"), true);
}

/** A legitimate loss of copied access retains support; an erroneous acquisition does not. */
export function reconcileRelationships(game: GMGameState): GMGameState {
  const revoked = (ids: string[]) => ids.some(id => game.gameplay.deaths.records.some(d => d.id === id && d.revoked));
  const actions: RelationshipAction[] = [];
  for (const a of game.relationships.actions) actions.push({ ...a, reverted: a.reverted || revoked(a.requiredDeathIds)
    || a.requiredActionIds.some(id => actions.some(prior => prior.id === id && prior.reverted)) });
  const current = actions.filter(a => a.cycleId === game.gameplay.cycle.id);
  const corrections: string[] = [];
  let next = game;
  if (current.length) {
    let members = current[0].before;
    for (const a of current) if (!a.reverted) {
      const resolved = [...members.filter(id => !a.removed.includes(id)), ...a.added.filter(id => !members.includes(id))];
      if (resolved.length > 2 || a.requiredActionIds.some(id => corrections.includes(id))) corrections.push(a.id);
      else members = resolved;
    }
    next = writeMembers(game, members);
  }
  const cupidSupport = game.relationships.cupidSupport.filter(s => !revoked(s.requiredDeathIds));
  for (const [id, role] of Object.entries(powerRoles(next))) if (role === "s01") {
    const source = effectSource(next, id, role);
    const requiredDeathIds = powerDeathSupport(next, id);
    if (!revoked(requiredDeathIds) && !cupidSupport.some(s => s.source.playerId === id)) cupidSupport.push({ source, requiredDeathIds });
  }
  const concealedLovers = game.relationships.concealedLovers.filter(c => !actions.some(a => a.id === c.actionId && (a.reverted || corrections.includes(a.id))));
  next = { ...next, relationships: { actions, cupidSupport, corrections, concealedLovers }, gameLogEvents: next.gameLogEvents.filter(l => !actions.some(a => (a.reverted || corrections.includes(a.id)) && a.id === l.actionId)) };
  for (const a of next.sourceEffects.applications) if (!a.reverted && a.relationshipActionIds?.some(id => corrections.includes(id) || actions.some(r => r.id === id && r.reverted))) next = revertSourceEffect(next, a.id);
  return next;
}

export function revertRelationship(game: GMGameState, id: string): GMGameState {
  if (!game.relationships.actions.some(a => a.id === id && !a.reverted && a.cycleId === game.gameplay.cycle.id)) return game;
  return reconcileRelationships({ ...game, relationships: { ...game.relationships,
    actions: game.relationships.actions.map(a => a.id === id ? { ...a, reverted: true } : a) } });
}

/** One source spends one arrow; both members receive that same source's grant. */
export function protectCouple(game: GMGameState, sourceId: string, poisoned: boolean): GMGameState {
  const members = loverIds(game), power = readPowerState(game, sourceId);
  const mime = game.roleAssignments[sourceId] === "a03";
  if (poisoned || powerRoles(game)[sourceId] !== "s01" || game.permanentlyDead.has(sourceId)
    || members.length !== 2 || !mime && power.cupidCharges >= CHARGE_POWERS.s01.max || game.gameCyclePhase !== "night") return game;
  const actionId = createRandomId(), source = effectSource(game, sourceId, "s01");
  let next = mime ? game : writePowerState(game, sourceId, { cupidCharges: power.cupidCharges + 1 });
  const relationshipActionIds = game.relationships.actions.filter(a => !a.reverted && a.added.some(id => members.includes(id))).map(a => a.id);
  for (const targetId of members) next = applySourceEffect(next, { source, targetId, effect: "immunity_cupid", actionId, relationshipActionIds });
  return next;
}

export function sealRelationships(before: GMGameState, game: GMGameState, snapshot: (id: string) => GameLogPlayerSnapshot | null): GMGameState {
  const logs = game.relationships.actions.filter(a => !a.reverted && !before.relationships.actions.some(old => old.id === a.id)).flatMap(a =>
    [...a.added, ...a.removed].map(id => ({ id: createRandomId(), actionId: a.id, createdAt: Date.now(),
      phase: game.gameCyclePhase === "day" ? game.dayPhase : game.gameCyclePhase, phaseNumber: game.nightNumber,
      action: a.added.includes(id) ? "effect_add" as const : "role_action" as const, effect: "lover" as const,
      actor: a.source?.playerId ? snapshot(a.source.playerId) : null, actorRole: a.source?.mechanicalRole === "as01b" ? "as01b" as const : "s01" as const, target: snapshot(id) })));
  return { ...game, gameLogEvents: [...game.gameLogEvents, ...logs].slice(-MAX_GAME_LOG_EVENTS) };
}

export function isRelationships(v: unknown): v is Relationships {
  const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
  const id = (x: unknown): x is string => typeof x === "string" && x.length > 0 && x.length <= 200;
  const ids = (x: unknown): x is string[] => Array.isArray(x) && x.every(id) && new Set(x).size === x.length;
  const source = (s: unknown) => object(s) && s.kind === "player" && id(s.playerId) && id(s.powerId) && id(s.label)
    && (s.mechanicalRole === "s01" || s.mechanicalRole === "as01b")
    && (s.actingRole === undefined || isRoleId(s.actingRole));
  if (!object(v) || !Array.isArray(v.actions) || !Array.isArray(v.cupidSupport) || !ids(v.corrections) || !Array.isArray(v.concealedLovers)
    || !v.concealedLovers.every(c => object(c) && id(c.playerId) && id(c.actionId) && ids(c.members) && c.members.length === 2 && c.members.includes(c.playerId) && ids(c.objectiveActionIds))) return false;
  const seen = new Set<string>();
  for (const a of v.actions) {
    if (!object(a) || !id(a.id) || seen.has(a.id) || !id(a.cycleId) || typeof a.reverted !== "boolean"
      || a.source !== null && !source(a.source) || !ids(a.before) || a.before.length > 2
      || !ids(a.added) || !ids(a.removed) || a.added.length > 2 || a.removed.length > 2
      || !ids(a.requiredDeathIds) || !ids(a.requiredActionIds) || a.requiredActionIds.some(id => !seen.has(id))) return false;
    seen.add(a.id);
  }
  return v.corrections.every(id => seen.has(id)) && v.cupidSupport.every(s => object(s) && source(s.source) && object(s.source) && s.source.mechanicalRole === "s01" && ids(s.requiredDeathIds));
}
