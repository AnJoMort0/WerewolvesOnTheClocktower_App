import { isPowerState, type PowerState } from "@/lib/powerState";
import { isCopyableRole, type RoleId } from "@/lib/roles";

export type CollectorCopy = { id: string; role: RoleId; playerId: string; expiresAfterNight: number; powerState: PowerState };
export function isCollectorCopies(v: unknown): v is Record<string, CollectorCopy> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  return Object.entries(v).every(([id, c]) => id.length > 0 && !["__proto__", "prototype", "constructor"].includes(id)
    && c && typeof c === "object" && typeof c.id === "string" && c.id.length > 0 && isCopyableRole(c.role)
    && typeof c.playerId === "string" && c.playerId.length > 0 && Number.isSafeInteger(c.expiresAfterNight) && c.expiresAfterNight > 0
    && isPowerState(c.powerState));
}
