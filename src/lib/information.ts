import type { GMGameState } from "./gmGameState";
import { countAdjacentEvilPairs, getGuaranteedWrongCount, getLivingSeatGroup } from "./gameRules";
import { isRoleId, type RoleId } from "./roles";
import { effectSource, currentApplications, activeEffectTarget, isSupportedEffect } from "./sourceEffects";
import { createRandomId } from "./randomId";
import { powerDeathSupport } from "./deathLifecycle";
import type { AttackObservation } from "./attackResolution";
import { drunkardMechanicPlayers } from "./drunkard";
import { activeButlerPlayerIds } from "./butler";
import { activeDisguise, hasDisguiserInGame } from "./disguiser";

export type InformationDisguiseCondition = { id: string; targetPlayerId: string; roleId: RoleId };
export type InformationConditions = { receiverId: string; poisoned: boolean; inverted: boolean; poisonIds: string[];
  illusionIds: Record<string, string[]>; butlerIds?: string[]; disguise?: InformationDisguiseCondition | null };

/** Only poison and illusion facts of this resolved answer, not a saved room. */
export function captureInformationConditions(state: GMGameState, receiverId: string, poisoned: boolean, illusions: ReadonlySet<string>): InformationConditions {
  const apps = currentApplications(state), illusionIds: Record<string, string[]> = {};
  for (const id of illusions) illusionIds[id] = apps.filter(a => a.effect === "illusion" && activeEffectTarget(state, a) === id).map(a => a.id);
  const butlerIds = state.gameCyclePhase === "night" && state.butlerNight.night === state.nightNumber
    && state.butlerNight.masterPlayerId === receiverId
    ? activeButlerPlayerIds(state)
    : [];
  const governing = new Set(butlerIds.length ? butlerIds : [receiverId]);
  const disguise = activeDisguise(state);
  return { receiverId, poisoned, inverted: drunkardMechanicPlayers(state).has(receiverId),
    poisonIds: Object.entries(state.poisonTargetsBySource).filter(([, id]) => governing.has(id)).map(([id]) => id),
    illusionIds,
    ...(butlerIds.length ? { butlerIds } : {}),
    ...(hasDisguiserInGame(state) ? { disguise: disguise ? { id: disguise.id, targetPlayerId: disguise.targetPlayerId, roleId: disguise.roleId } : null } : {}) };
}

/** Expiry keeps the resolved facts; corrections and new selections update their sources. */
export function reconcileInformationConditions(before: GMGameState, after: GMGameState, saved: InformationConditions): InformationConditions {
  let poisonIds = [...saved.poisonIds];
  const illusionIds = Object.fromEntries(Object.entries(saved.illusionIds).map(([id, ids]) => [id, [...ids]]));
  const remove = (id: string) => {
    poisonIds = poisonIds.filter(source => source !== id);
    for (const target of Object.keys(illusionIds)) illusionIds[target] = illusionIds[target].filter(source => source !== id);
  };
  for (const app of after.sourceEffects.applications) {
    if (app.effect !== "illusion") continue;
    if (!isSupportedEffect(after, app)) { remove(app.id); continue; }
    if (app.ended || before.sourceEffects.applications.some(old => old.id === app.id)) continue;
    for (const old of before.sourceEffects.applications) if (old.effect === "illusion" && old.source.powerId === app.source.powerId) remove(old.id);
    const target = activeEffectTarget(after, app);
    illusionIds[target] = [...(illusionIds[target] ?? []), app.id];
  }
  const afterButlerIds = after.gameCyclePhase === "night" && after.butlerNight.night === after.nightNumber
    && after.butlerNight.masterPlayerId === saved.receiverId
    ? activeButlerPlayerIds(after)
    : [];
  const beforeDisguise = activeDisguise(before);
  const afterDisguise = activeDisguise(after);
  let nextDisguise = saved.disguise;
  if (saved.disguise !== undefined || hasDisguiserInGame(after)) {
    const savedStillInStack = !!saved.disguise && after.disguiser.stack.some(e => e.id === saved.disguise!.id);
    if (saved.disguise && saved.disguise.id === beforeDisguise?.id && afterDisguise?.id !== beforeDisguise?.id) {
      const isNewGroupHuntPush = !!afterDisguise && afterDisguise.attackId !== null
        && !before.disguiser.stack.some(e => e.id === afterDisguise.id) && savedStillInStack;
      if (!isNewGroupHuntPush) {
        nextDisguise = afterDisguise ? { id: afterDisguise.id, targetPlayerId: afterDisguise.targetPlayerId, roleId: afterDisguise.roleId } : null;
      }
    } else if (beforeDisguise?.id !== afterDisguise?.id) {
      const isNewGroupHuntPush = !!afterDisguise && afterDisguise.attackId !== null
        && !before.disguiser.stack.some(e => e.id === afterDisguise.id) && (!saved.disguise || savedStillInStack);
      if (!isNewGroupHuntPush) {
        nextDisguise = afterDisguise ? { id: afterDisguise.id, targetPlayerId: afterDisguise.targetPlayerId, roleId: afterDisguise.roleId } : null;
      }
    } else if (saved.disguise && !savedStillInStack && afterDisguise?.id !== saved.disguise.id) {
      // Saved disguise was explicitly cleared or reverted.
      nextDisguise = afterDisguise ? { id: afterDisguise.id, targetPlayerId: afterDisguise.targetPlayerId, roleId: afterDisguise.roleId } : null;
    }
  }
  const disguiseField = nextDisguise !== undefined ? { disguise: nextDisguise } : {};
  const savedButlerKey = (saved.butlerIds ?? []).join(",");
  const afterButlerKey = afterButlerIds.join(",");
  const governing = new Set(afterButlerIds.length ? afterButlerIds : [saved.receiverId]);
  if (savedButlerKey !== afterButlerKey) {
    const nextPoisonIds = [...new Set(Object.entries(after.poisonTargetsBySource).filter(([, id]) => governing.has(id)).map(([id]) => id))];
    const { butlerIds: _prevButlerIds, ...rest } = saved;
    return { ...rest, ...disguiseField, poisonIds: nextPoisonIds, illusionIds,
      ...(afterButlerIds.length ? { butlerIds: afterButlerIds } : {}),
      poisoned: saved.inverted ? nextPoisonIds.length === 0 : nextPoisonIds.length > 0 };
  }
  for (const app of after.sourceEffects.applications) {
    if (app.effect !== "poison") continue;
    if (!isSupportedEffect(after, app)) { remove(app.id); continue; }
    if (app.ended || before.sourceEffects.applications.some(old => old.id === app.id)) continue;
    // A fresh source selection replaces only that power's earlier selection.
    for (const old of before.sourceEffects.applications) if (old.effect === "poison" && old.source.powerId === app.source.powerId) remove(old.id);
    const target = activeEffectTarget(after, app);
    if (governing.has(target)) poisonIds.push(app.id);
  }
  for (const transfer of after.sourceEffects.transfers) {
    const old = before.sourceEffects.transfers.find(t => t.id === transfer.id);
    if (old?.reverted === transfer.reverted || !old && transfer.reverted) continue;
    const from = transfer.reverted ? transfer.to : transfer.from, to = transfer.reverted ? transfer.from : transfer.to;
    if (governing.has(from)) poisonIds = poisonIds.filter(id => !transfer.applicationIds.includes(id));
    if (governing.has(to)) poisonIds.push(...transfer.applicationIds.filter(id => after.sourceEffects.applications.some(a => a.id === id && !a.reverted)));
  }
  poisonIds = [...new Set(poisonIds)];
  const changed = JSON.stringify(poisonIds) !== JSON.stringify(saved.poisonIds);
  return { ...saved, ...disguiseField, poisonIds, illusionIds, poisoned: changed ? saved.inverted ? poisonIds.length === 0 : poisonIds.length > 0 : saved.poisoned };
}

export function isInformationConditions(value: unknown): value is InformationConditions {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const id = (x: unknown): x is string => typeof x === "string" && x.length > 0 && x.length <= 300;
  const ids = (x: unknown) => Array.isArray(x) && x.length <= 200 && x.every(id);
  return id(v.receiverId) && typeof v.poisoned === "boolean" && typeof v.inverted === "boolean" && ids(v.poisonIds)
    && (v.butlerIds === undefined || ids(v.butlerIds))
    && (v.disguise === undefined || v.disguise === null || (
      typeof v.disguise === "object" && !Array.isArray(v.disguise)
      && id((v.disguise as Record<string, unknown>).id)
      && id((v.disguise as Record<string, unknown>).targetPlayerId)
      && isRoleId((v.disguise as Record<string, unknown>).roleId)
    ))
    && !!v.illusionIds && typeof v.illusionIds === "object" && !Array.isArray(v.illusionIds) && Object.keys(v.illusionIds).length <= 200
    && Object.entries(v.illusionIds).every(([key, entries]) => id(key) && ids(entries));
}

export type InformationCard = { roleId: RoleId; name?: string; cornerRoleId?: RoleId; checkboxes?: boolean[]; answer?: "soldier" | "suicide" | "werewolves" | "manual" | "execution" | "unknown" };
export type EyeRole = "e04" | "v01" | "v21" | "m02" | "v23" | "f02" | "a03";
export type InformationResult = {
  id: string; cycleId: string; powerId: string; receiverId: string; role: EyeRole; actingRole: RoleId;
  revision: number; visible: boolean; cards: InformationCard[]; targetIds: string[];
  requiredDeathIds: string[];
  observations?: AttackObservation[];
  inputs: string;
  actionIds?: string[];
  allocationId?: string | null;
  lineKeys?: string[];
  conditions: InformationConditions;
};
export type InformationView = Pick<InformationResult, "id" | "role" | "revision" | "visible" | "cards">;

export function findInformation(state: GMGameState, receiverId: string, role: EyeRole) {
  const powerId = `${effectSource(state, receiverId, role).powerId}:${state.powerAllocationIds[receiverId] ?? "initial"}`;
  return state.informationResults.find(r => r.cycleId === state.gameplay.cycle.id && r.receiverId === receiverId && r.role === role && r.powerId === powerId);
}

/** Resolution and related mechanics run inside the caller's checkpoint command. */
export function saveInformation(state: GMGameState, receiverId: string, role: EyeRole, resolve: () => Pick<InformationResult, "cards" | "targetIds" | "observations" | "inputs" | "actionIds" | "allocationId" | "conditions">, reconcile = false): GMGameState {
  const previous = findInformation(state, receiverId, role);
  const result: InformationResult = previous && !reconcile ? { ...previous, visible: true } : {
    id: previous?.id ?? createRandomId(), cycleId: state.gameplay.cycle.id,
    powerId: `${effectSource(state, receiverId, role).powerId}:${state.powerAllocationIds[receiverId] ?? "initial"}`, receiverId, role,
    revision: (previous?.revision ?? 0) + 1, visible: true, actingRole: previous?.actingRole ?? state.roleAssignments[receiverId], ...resolve(),
    requiredDeathIds: previous?.requiredDeathIds ?? powerDeathSupport(state, receiverId),
  };
  return { ...state, informationResults: [...state.informationResults.filter(r => r.cycleId === state.gameplay.cycle.id && r.id !== result.id), result] };
}

export function resolveIdentity(actual: RoleId, illusion: boolean, poisoned: boolean, candidates: readonly RoleId[], random = Math.random, disguised?: RoleId | null): RoleId {
  if (illusion) return "a06";
  if (!poisoned) return disguised ?? actual;
  const unique = [...new Set(candidates)];
  const preferred = unique.filter(role => role !== actual && role !== disguised);
  const wrong = preferred.length ? preferred : unique.filter(role => role !== actual);
  if (!wrong.length) throw new Error("No permitted false information is available.");
  return wrong[Math.floor(random() * wrong.length)];
}

export type ObservationPlayer = { id: string; seat_position: number | null; dead: boolean; evil: boolean; illusion: boolean; poisoned: boolean; alert: boolean };
export type ObservationAnswer = { kind: "confused" } | { kind: "signal"; value: boolean } | { kind: "count"; value: number } | { kind: "distances"; values: number[] };

/** Originals and every copy use the receiver's condition and the same domain. */
export function resolveObservation(role: RoleId, receiverId: string, poisoned: boolean, players: readonly ObservationPlayer[]): ObservationAnswer | null {
  const living = players.filter(p => !p.dead && p.seat_position !== null).sort((a, b) => a.seat_position! - b.seat_position!);
  const group = getLivingSeatGroup(players, receiverId, p => p.dead && p.id !== receiverId);
  const neighbors = players.filter(p => !p.dead && group.includes(p.id) && p.id !== receiverId);
  if (role === "v02" || role === "v05") {
    const targets = role === "v02" ? neighbors : players.filter(p => !p.dead && group.includes(p.id));
    if (targets.some(p => p.illusion)) return { kind: "confused" };
    const actual = targets.some(p => role === "v02" ? p.evil : p.alert);
    return { kind: "signal", value: poisoned ? !actual : actual };
  }
  if (role === "v03" || role === "v28") {
    if (living.some(p => p.illusion && p.evil)) return { kind: "confused" };
    const actual = role === "v03" ? living.filter(p => p.evil).length
      : countAdjacentEvilPairs(living.map(p => p.id), new Set(living.filter(p => p.evil).map(p => p.id)));
    return { kind: "count", value: poisoned ? getGuaranteedWrongCount(actual) : actual };
  }
  if (role === "v20") {
    const seated = players.filter(p => p.seat_position !== null && (!p.dead || p.id === receiverId)).sort((a, b) => a.seat_position! - b.seat_position!);
    const index = seated.findIndex(p => p.id === receiverId);
    if (index < 0) return null;
    const visible = new Map<string, number>();
    if (!seated[index].dead) visible.set(receiverId, 0);
    for (const direction of [-1, 1]) {
      for (let distance = 1; distance <= Math.floor(seated.length / 2); distance++) {
        const target = seated[(index + direction * distance + seated.length) % seated.length];
        visible.set(target.id, distance);
      }
    }
    const actual = [...visible].filter(([id]) => living.some(p => p.id === id && p.poisoned)).map(([, distance]) => distance).sort((a, b) => a - b);
    // Omit a real poison or invent a poison at a living seat.
    const values = !poisoned ? actual : actual.length ? actual.slice(1)
      : visible.size ? [Math.min(...visible.values())] : [];
    return { kind: "distances", values };
  }
  return null;
}

export function isInformationResults(value: unknown): value is InformationResult[] {
  const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 300;
  const inputs = (v: unknown, role: unknown): boolean => {
    if (typeof v !== "string" || v.length > 100000) return false;
    if (role === "a03") return v === "acquired";
    try { return Array.isArray(JSON.parse(v)); } catch { return false; }
  };
  return Array.isArray(value) && value.length <= 500 && new Set(value.map(r => object(r) ? r.id : null)).size === value.length && value.every(r => object(r)
    && [r.id, r.cycleId, r.powerId, r.receiverId].every(id) && ["e04", "v01", "v21", "m02", "v23", "f02", "a03"].includes(String(r.role))
    && isRoleId(r.actingRole) && Number.isSafeInteger(r.revision) && Number(r.revision) > 0 && typeof r.visible === "boolean"
    && inputs(r.inputs, r.role)
    && (isInformationConditions(r.conditions) && r.conditions.receiverId === r.receiverId)
    && (r.actionIds === undefined || Array.isArray(r.actionIds) && r.actionIds.length <= 200 && r.actionIds.every(id))
    && (r.lineKeys === undefined || Array.isArray(r.lineKeys) && r.lineKeys.length <= 200 && r.lineKeys.every(id))
    && (r.allocationId === undefined || r.allocationId === null || id(r.allocationId))
    && (r.observations === undefined || Array.isArray(r.observations) && r.observations.every(o => object(o) && o.playerId === r.receiverId && o.effect === "clothes_charred"))
    && Array.isArray(r.targetIds) && r.targetIds.every(id) && Array.isArray(r.requiredDeathIds) && r.requiredDeathIds.every(id) && Array.isArray(r.cards) && r.cards.length <= 200
    && r.cards.every(c => object(c) && isRoleId(c.roleId) && (c.name === undefined || typeof c.name === "string" && c.name.length <= 200)
      && (c.cornerRoleId === undefined || isRoleId(c.cornerRoleId)) && (c.checkboxes === undefined || Array.isArray(c.checkboxes) && c.checkboxes.length <= 10 && c.checkboxes.every(b => typeof b === "boolean"))
      && (c.answer === undefined || ["soldier", "suicide", "werewolves", "manual", "execution", "unknown"].includes(String(c.answer)))));
}

/** Validate the small recipient projection without accepting mechanics provenance. */
export function isInformationViews(value: unknown): value is InformationView[] {
  if (!Array.isArray(value)) return false;
  return isInformationResults(value.map(r => r && typeof r === "object" ? { ...r,
    actingRole: "v01", cycleId: "projection", powerId: "projection", receiverId: "projection", targetIds: [], requiredDeathIds: [],
    inputs: "role" in r && r.role === "a03" ? "acquired" : "[]", conditions: { receiverId: "projection", poisoned: false, inverted: false, poisonIds: [], illusionIds: {} } } : r));
}
