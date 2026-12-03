import type { GMGameState } from "./gmGameState";
import { countAdjacentEvilPairs, getGuaranteedWrongCount, getLivingSeatGroup } from "./gameRules";
import { isRoleId, type RoleId } from "./roles";
import { effectSource } from "./sourceEffects";
import { createRandomId } from "./randomId";
import { powerDeathSupport } from "./deathLifecycle";
import type { AttackObservation } from "./attackResolution";

export type InformationCard = { roleId: RoleId; name?: string; cornerRoleId?: RoleId; checkboxes?: boolean[]; answer?: "soldier" | "suicide" | "werewolves" | "manual" | "execution" | "unknown" };
export type EyeRole = "e04" | "v01" | "v21" | "m02" | "v23" | "f02" | "a03";
export type InformationResult = {
  id: string; cycleId: string; powerId: string; receiverId: string; role: EyeRole;
  revision: number; visible: boolean; cards: InformationCard[]; targetIds: string[];
  requiredDeathIds: string[];
  observations?: AttackObservation[];
};
export type InformationView = Pick<InformationResult, "id" | "role" | "revision" | "visible" | "cards">;

export function findInformation(state: GMGameState, receiverId: string, role: EyeRole) {
  const powerId = `${effectSource(state, receiverId, role).powerId}:${state.powerAllocationIds[receiverId] ?? "initial"}`;
  return state.informationResults.find(r => r.cycleId === state.gameplay.cycle.id && r.receiverId === receiverId && r.role === role && r.powerId === powerId);
}

/** Resolution and related mechanics run inside the caller's checkpoint command. */
export function saveInformation(state: GMGameState, receiverId: string, role: EyeRole, resolve: () => Pick<InformationResult, "cards" | "targetIds" | "observations">, replace = false): GMGameState {
  const previous = findInformation(state, receiverId, role);
  const result: InformationResult = previous && !replace ? { ...previous, visible: true } : {
    id: previous?.id ?? createRandomId(), cycleId: state.gameplay.cycle.id,
    powerId: `${effectSource(state, receiverId, role).powerId}:${state.powerAllocationIds[receiverId] ?? "initial"}`, receiverId, role,
    revision: (previous?.revision ?? 0) + 1, visible: true, ...resolve(),
    requiredDeathIds: previous?.requiredDeathIds ?? powerDeathSupport(state, receiverId),
    ...(previous?.observations ? { observations: previous.observations } : {}),
  };
  return { ...state, informationResults: [...state.informationResults.filter(r => r.cycleId === state.gameplay.cycle.id && r.id !== result.id), result] };
}

export function resolveIdentity(actual: RoleId, illusion: boolean, poisoned: boolean, candidates: readonly RoleId[], random = Math.random): RoleId {
  if (illusion) return "a06";
  if (!poisoned) return actual;
  const wrong = [...new Set(candidates)].filter(role => role !== actual);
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
  return Array.isArray(value) && value.length <= 500 && new Set(value.map(r => object(r) ? r.id : null)).size === value.length && value.every(r => object(r)
    && [r.id, r.cycleId, r.powerId, r.receiverId].every(id) && ["e04", "v01", "v21", "m02", "v23", "f02", "a03"].includes(String(r.role))
    && Number.isSafeInteger(r.revision) && Number(r.revision) > 0 && typeof r.visible === "boolean"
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
    cycleId: "projection", powerId: "projection", receiverId: "projection", targetIds: [], requiredDeathIds: [] } : r));
}
