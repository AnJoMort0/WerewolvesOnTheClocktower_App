import type { AttackKind, AttackShield } from "@/lib/attackResolution";
import type { RoleId } from "@/lib/roles";

export function hasIntrinsicProtection(kind: AttackKind, targetRole: RoleId | undefined, poisoned: boolean,
  roles: Record<string, RoleId>, permanentlyDead: ReadonlySet<string>): boolean {
  if (targetRole === "e02" && poisoned && kind !== "execution") return true;
  return kind === "group-hunt" && targetRole === "v08b" && !poisoned
    && Object.entries(roles).some(([id, role]) => role === "v08" && !permanentlyDead.has(id));
}

/** Applicability is mechanical, never inferred from the source's public card. */
export function chooseAttackProtection(shields: ReadonlySet<string>, kind: AttackKind): AttackShield | null {
  if (kind === "override") return null;
  if (shields.has("immunity_full")) return "immunity_full";
  if (shields.has("immunity_cupid")) return "immunity_cupid";
  if (kind === "group-hunt" && shields.has("immunity_werewolf")) return "immunity_werewolf";
  if (kind === "execution" && shields.has("immunity_execution")) return "immunity_execution";
  return shields.has("immunity_onetime") ? "immunity_onetime" : null;
}
