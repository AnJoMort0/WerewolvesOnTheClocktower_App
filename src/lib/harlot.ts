import type { RoleId } from "./roles";
import { isSoloObjective, type AlignmentObjective } from "./alignment";

export type HarlotAlignmentPlayer = { id: string; objectiveRole: RoleId; evil: boolean };

export function resolveHarlotChange(source: HarlotAlignmentPlayer, target: HarlotAlignmentPlayer, poisoned: boolean) {
  const recipient = poisoned ? source : target;
  const reference = poisoned ? target : source;
  const objective: AlignmentObjective = isSoloObjective(reference.objectiveRole)
    ? reference.objectiveRole : reference.evil ? "e02" : "v01";
  return { playerId: recipient.id, objective };
}

export function hasSameAlignment(first: HarlotAlignmentPlayer, second: HarlotAlignmentPlayer): boolean {
  if (isSoloObjective(first.objectiveRole) || isSoloObjective(second.objectiveRole)) return first.objectiveRole === second.objectiveRole;
  return first.evil === second.evil;
}
