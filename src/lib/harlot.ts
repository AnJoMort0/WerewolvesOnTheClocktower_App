import type { EffectiveObjective } from "./objectives";
import { objectiveKey } from "./objectives";

export function hasSameAlignment(first: { effectiveObjective?: EffectiveObjective }, second: { effectiveObjective?: EffectiveObjective }): boolean {
  return !!first.effectiveObjective && !!second.effectiveObjective
    && objectiveKey(first.effectiveObjective.ref) === objectiveKey(second.effectiveObjective.ref);
}
