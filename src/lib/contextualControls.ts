import type { GMGameState } from "./gmGameState";
import type { ContextIntent } from "./contextualActions";
import { isRoleId, type RoleId } from "./roles";
import { effectSource, type EffectKind } from "./sourceEffects";
import type { AlignmentObjective } from "./alignment";
import type { EyeRole } from "./information";
import type { PhoneMode } from "./phoneActionModes";

/** Presentation identity only; receipts and the existing command handlers own correction. */
export type ContextControl = Pick<ContextIntent, "id" | "sourceId" | "role" | "effect" | "override"> & {
  category: ContextIntent["category"] | "tribunal" | "objective"; targetId?: string; selectedTargetId?: string;
  powerId?: string; allocationId?: string | null;
  actingRole?: RoleId;
  pending?: boolean;
  presentation?: { kind: "information"; role: EyeRole } | { kind: "phone"; mode: PhoneMode } | { kind: "poison-transfer" };
  objective?: { role: AlignmentObjective | null; supportedPlayerId?: string };
};

export function correctionControl(state: GMGameState, id: string): ContextControl | null {
  const control = describeCorrection(state, id);
  if (!control) return null;
  if (control.presentation) return control;
  const targeted = [...state.gameplay.attacks.events, ...state.selectionActions, ...state.relationships.actions, ...state.objectiveActions,
    ...state.returnActions, ...state.sourceEffects.applications].find(a => a.id === id);
  return { ...control, actingRole: targeted && "source" in targeted ? targeted.source?.actingRole : undefined,
    targetId: targeted && "targetId" in targeted ? targeted.targetId ?? undefined : undefined,
    selectedTargetId: targeted && "selectedTargetId" in targeted ? targeted.selectedTargetId : undefined,
    powerId: targeted && "source" in targeted ? targeted.source?.powerId : undefined,
    allocationId: targeted && "allocationId" in targeted ? targeted.allocationId
      : targeted && "costs" in targeted ? targeted.costs.find(c => "allocationId" in c)?.allocationId : undefined };
}

function describeCorrection(state: GMGameState, id: string): ContextControl | null {
  const information = state.informationResults.find(r => r.id === id);
  if (information) return { id: `revert:${id}`, category: "effect", sourceId: information.receiverId, role: information.role,
    actingRole: information.actingRole, powerId: information.powerId, allocationId: information.allocationId,
    presentation: { kind: "information", role: information.role } };
  const session = Object.values(state.phoneSessions).find(s => s.id === id);
  const gift = session?.santaReveal && state.sourceEffects.applications.find(a => session.actionIds?.includes(a.id) && a.source.mechanicalRole === "x01" && !a.reverted);
  if (session) return { id: `revert:${id}`, category: "effect", sourceId: session.sourcePlayerId ?? undefined,
    ...(gift ? { effect: gift.effect, role: "x01" as const, pending: !!gift.activatesAtDawn } : {}),
    actingRole: session.actingRole, powerId: session.powerId, allocationId: session.allocationId,
    presentation: { kind: "phone", mode: session.mode } };
  const transfer = state.sourceEffects.transfers.find(t => t.id === id);
  if (transfer) return { id: `revert:${id}`, category: "effect", sourceId: transfer.source.playerId ?? undefined,
    role: "v12", actingRole: transfer.source.actingRole, powerId: transfer.source.powerId,
    presentation: { kind: "poison-transfer" } };
  const drag = (role: string, sourceId: string | null, category: ContextControl["category"], action = `role-${role}`, effect?: EffectKind): ContextControl => ({
    id: `drag:${action}:${sourceId ?? "manual"}`, category, sourceId: sourceId ?? undefined,
    role: isRoleId(role) ? role : undefined, effect,
  });
  const attack = state.gameplay.attacks.events.find(a => a.id === id);
  if (attack && attack.kind !== "protection") {
    if (attack.kind === "save") return drag(attack.source.mechanicalRole, attack.source.playerId, "resurrect", attack.source.mechanicalRole === "e03" ? "shaman" : undefined);
    if (attack.attackKind === "execution") return { id: "execute", category: "tribunal" };
    if (attack.source.label === "s01-suicide") return { id: "s01-suicide", category: "kill" };
    if (attack.source.kind === "manual") {
      const permanent = attack.attackKind === "permanent";
      return { id: `${permanent ? "manual-permanent" : "manual-kill"}${attack.bypassProtection ? ":override" : "::manual"}`,
        category: permanent ? "permanent" : "kill", override: attack.bypassProtection };
    }
    if (attack.source.kind === "pack") return drag("e01", null, "kill", "kill");
    return drag(attack.source.mechanicalRole, attack.source.playerId, "kill", attack.source.mechanicalRole === "soldier" ? "role-soldier-kill" : undefined);
  }
  const selection = state.selectionActions.find(a => a.id === id);
  // Presentation must survive log retention and later loss of the selected power.
  const selectionEffect = selection?.source.mechanicalRole === "a02" ? "owner"
    : selection?.source.mechanicalRole === "a04" ? "idol"
    : selection?.source.mechanicalRole === "m05" ? "enemy"
    : selection?.source.mechanicalRole === "l02" ? "adoptive_dad" : undefined;
  if (selection) return drag(selection.source.mechanicalRole, selection.source.playerId,
    selection.source.mechanicalRole === "t09" ? "resurrect" : ["a04", "t05"].includes(selection.source.mechanicalRole) ? "copy" : "relationship", undefined, selectionEffect);
  const relationship = state.relationships.actions.find(a => a.id === id);
  if (relationship?.source) return drag(relationship.source.mechanicalRole, relationship.source.playerId, "relationship", undefined, "lover");
  const objective = state.objectiveActions.find(a => a.id === id);
  if (objective?.source && objective.source.mechanicalRole !== "t08") {
    const effect = objective.after.role === "e02" ? "evil_being" : "villager_aligned";
    return { id: `alignment:${effect}:${objective.source.playerId}`, sourceId: objective.source.playerId ?? undefined,
      role: isRoleId(objective.source.mechanicalRole) ? objective.source.mechanicalRole : undefined, category: "relationship", effect };
  }
  if (objective?.source) return drag(objective.source.mechanicalRole, objective.source.playerId, "relationship");
  if (objective) return { id: `objective:${objective.after.role ?? "reset"}${objective.after.role ? `:${objective.after.supportedPlayerId ?? ""}` : ""}`,
    category: "objective", objective: objective.after };
  const returned = state.returnActions.find(a => a.id === id);
  if (returned) return { ...drag(returned.source.mechanicalRole, returned.source.playerId, returned.kind === "angel" ? "resurrect" : "effect", undefined, returned.kind === "angel" ? undefined : "werewolf_turned"), pending: returned.kind === "angel" && !returned.completed };
  const effect = state.sourceEffects.applications.find(a => a.id === id);
  if (effect) {
    const role = effect.source.mechanicalRole;
    const category = effect.effect === "poison" ? "poison" : effect.effect.startsWith("immunity_") || effect.effect === "devil_advocate_execution" ? "protection"
      : ["lover", "enemy", "enemy_dog", "owner", "adoptive_dad", "adoptive_dad_dog"].includes(effect.effect) ? "relationship"
      : ["idol", "idol_dog", "dug_up", "dug_up_dog", "dug_up_mime"].includes(effect.effect) ? "copy" : "effect";
    const operation = role === "s01" && effect.effect === "immunity_cupid" ? "cupid-protect"
      : role === "m01" && effect.effect === "immunity_full" ? "wolf-protect"
      : role === "m05" && effect.effect === "immunity_onetime" ? "enemy-protect" : null;
    if (operation) return { id: `${operation}:${effect.effect}:${effect.source.playerId}`, category, sourceId: effect.source.playerId ?? undefined,
      role: isRoleId(role) ? role : undefined, effect: effect.effect };
    return { ...drag(role, effect.source.playerId, category, effect.effect === "poison" && role === "e02" ? "poison"
      : effect.effect === "illusion" ? "illusion" : undefined, effect.effect), pending: !!effect.activatesAtDawn };
  }
  return null;
}

const CONTEXT_CATEGORY_ORDER = ["kill", "permanent", "tribunal", "poison", "protection", "relationship", "effect", "copy", "resurrect", "objective"] as const;

/** Visible groups describe mechanics, never the internal effect implementation. */
export function contextGroup(control: ContextControl): "kill" | "tribunal" | "poison" | "protection" | "relationship" | "blockers" | "clothing" | "votes" | "spider" | "copy" | "resurrect" | "objective" | null {
  const effect = control.effect?.replace(/_(dog|mime)$/, "");
  if (control.category === "tribunal") return "tribunal";
  if (["kill", "permanent"].includes(control.category) || effect === "tetanus") return "kill";
  if (effect === "poison" || control.category === "poison") return "poison";
  if (effect?.startsWith("immunity_") || effect?.startsWith("devil_advocate_") || control.category === "protection") return "protection";
  // The existing Host effect carries the Asleep artwork and wake blocker.
  if (["cursed", "burned", "host", "coal"].includes(effect ?? "")) return "blockers";
  if (effect === "will_resurrect") return "resurrect";
  if (effect?.startsWith("clothes_") || control.role === "v25") return "clothing";
  if (effect?.startsWith("vote_")) return "votes";
  if (["webbed", "caught"].includes(effect ?? "") || control.role === "v23") return "spider";
  if (["lover", "enemy", "owner", "idol", "adoptive_dad"].includes(effect ?? "")) return "relationship";
  if (control.category === "objective" || control.id.startsWith("alignment:") || ["evil_being", "villager_aligned"].includes(effect ?? "")) return "objective";
  if (control.category === "relationship" || control.category === "copy" || control.category === "resurrect") return control.category;
  return null;
}

/** Replace an apply slot, retaining every independently identified receipt. */
export function placeContextSlots<T extends { id: string; slotId?: string; control?: ContextControl; correctionId?: string }>(entries: T[]): T[] {
  const occupied = new Set(entries.flatMap(a => a.correctionId && a.slotId ? [a.slotId] : []));
  const order = (a: T) => a.control && !a.control.presentation ? CONTEXT_CATEGORY_ORDER.indexOf(a.control.category) : CONTEXT_CATEGORY_ORDER.length;
  return entries.filter(a => a.correctionId || !a.slotId || !occupied.has(a.slotId)).sort((a, b) =>
    order(a) - order(b) || (a.slotId ?? a.id).localeCompare(b.slotId ?? b.id));
}

export function contextControlLabel(control: ContextControl, options: {
  action: string; manual: string; override: string; roleName: (role: RoleId) => string;
  sourceName: (id: string) => string | undefined; duplicateRoles: ReadonlySet<string>; soldier?: string;
}): string {
  if (control.id === "s01-suicide") return options.action;
  const key = contextCharacterKey(control);
  const role = control.actingRole ?? control.role;
  const character = key === "soldier" && options.soldier ? options.soldier
    : control.override ? options.override : role ? options.roleName(role) : options.manual;
  return `${options.action}${control.pending ? " - " : " – "}${character}${key && control.sourceId && options.duplicateRoles.has(key)
    ? ` · ${options.sourceName(control.sourceId) ?? character}` : ""}`;
}

/** A granted Soldier attack is distinct from the Captain's assignment action. */
export const contextCharacterKey = (control: ContextControl): string | undefined =>
  control.id.startsWith("drag:role-soldier-kill:") ? "soldier" : control.actingRole ?? control.role;

export const contextSlotId = (control: ContextControl): string => {
  if (control.presentation) return control.id;
  const effect = control.effect === "devil_advocate_execution" ? "immunity_execution" : control.effect?.replace(/_(dog|mime)$/, "");
  if (control.category === "objective") return control.id;
  return `${control.category}:${control.id}:${control.category === "poison" ? "" : effect ?? ""}`;
};

export function correctionSlotId(state: GMGameState, control: ContextControl, targetId: string): string {
  if (control.presentation) return contextSlotId(control);
  const otherTarget = control.targetId && control.targetId !== targetId && control.selectedTargetId !== targetId;
  const currentSource = control.sourceId && control.role && state.roleAssignments[control.sourceId]
    ? effectSource(state, control.sourceId, control.role) : null;
  const earlierPower = control.sourceId && control.role && (control.powerId !== undefined && currentSource?.powerId !== control.powerId
    || control.allocationId !== undefined && control.allocationId !== (state.powerAllocationIds[control.sourceId] ?? null));
  return `${contextSlotId(control)}${otherTarget ? `:target:${control.targetId}` : ""}${earlierPower ? `:power:${control.powerId}:${control.allocationId}` : ""}`;
}
