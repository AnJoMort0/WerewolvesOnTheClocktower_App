import { EMPTY_ACTOR_POWER_STATE, type ActorPowerState } from "@/lib/actor";
import { isCopyableRole, type RoleId } from "@/lib/roles";

export type CollectorCopy = { id: string; role: RoleId; playerId: string; expiresAfterNight: number; powerState: ActorPowerState };
export function isCollectorCopies(v: unknown): v is Record<string, CollectorCopy> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  return Object.entries(v).every(([id, c]) => id.length > 0 && !["__proto__", "prototype", "constructor"].includes(id)
    && c && typeof c === "object" && typeof c.id === "string" && c.id.length > 0 && isCopyableRole(c.role)
    && typeof c.playerId === "string" && c.playerId.length > 0 && Number.isSafeInteger(c.expiresAfterNight) && c.expiresAfterNight > 0
    && c.powerState && typeof c.powerState === "object" && Object.entries(EMPTY_ACTOR_POWER_STATE).every(([field, sample]) =>
      typeof sample === "number" ? Number.isSafeInteger(c.powerState[field]) && c.powerState[field] >= 0
        : typeof sample === "boolean" ? typeof c.powerState[field] === "boolean" : c.powerState[field] === null || typeof c.powerState[field] === "string"));
}
