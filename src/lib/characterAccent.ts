import { EVIL_ROLES, WEREWOLF_ROLES, type RoleId } from "@/lib/roles";
import type { StatusEffect } from "@/lib/effects";
import { isSoloObjective } from "@/lib/alignment";

export type CharacterAffiliation = "villager" | "evil" | "independent" | "unknown";

export const CHARACTER_ACCENT: Record<CharacterAffiliation, { border: string; text: string }> = {
  villager: { border: "border-green-500/80", text: "text-green-400" },
  evil: { border: "border-rose-500/90", text: "text-rose-400" },
  independent: { border: "border-amber-400/75", text: "text-amber-400" },
  unknown: { border: "border-border/70", text: "text-foreground" },
};

/** GM-only visual alignment. Keep this out of public player circles and reveals. */
export function getCharacterAffiliation(
  baseRoleId: RoleId | null | undefined,
  objectiveRoleId: RoleId | null | undefined,
  effects: ReadonlySet<StatusEffect>,
  _nightNumber: number,
  alignmentOverride?: RoleId,
): CharacterAffiliation {
  if (isSoloObjective(alignmentOverride)) return "independent";
  if (effects.has("villager_aligned")) return "villager";
  if (!baseRoleId) return "unknown";
  const objective = objectiveRoleId ?? baseRoleId;
  if (effects.has("evil_being") || effects.has("werewolf_turned")
    || EVIL_ROLES.includes(objective) || WEREWOLF_ROLES.includes(objective)) return "evil";
  if (baseRoleId === "s01" || baseRoleId === "as01b") return "independent";
  if (baseRoleId === "a02" && objective === "a02") return "independent";
  if ((baseRoleId === "f01" || baseRoleId === "f02" || objective === "f01" || objective === "f02") && !alignmentOverride) return "independent";
  return "villager";
}
