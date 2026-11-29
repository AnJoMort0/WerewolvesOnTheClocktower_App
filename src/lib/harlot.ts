import type { RoleId } from "./roles";

export type HarlotAlignmentPlayer = { id: string; objectiveRole: RoleId; evil: boolean };

export function resolveHarlotChange(source: HarlotAlignmentPlayer, target: HarlotAlignmentPlayer, poisoned: boolean) {
  const recipient = poisoned ? source : target;
  const reference = poisoned ? target : source;
  const objective: RoleId = poisoned && ["s01", "s02", "as01b"].includes(reference.objectiveRole)
    ? reference.objectiveRole : reference.evil ? "e02" : "v01";
  return { playerId: recipient.id, objective };
}
