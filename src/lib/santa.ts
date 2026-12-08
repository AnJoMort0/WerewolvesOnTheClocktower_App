import { CHARGE_POWERS } from "@/lib/powerState";
import type { GMGameState } from "./gmGameState";
import type { SantaReveal } from "./characterInformation";
import { applySourceEffect, effectSource } from "./sourceEffects";
import { readPowerState, writePowerState } from "./powerUsage";

/** Resolve inside the ordinary phone/drag command; no recipient notification. */
export function scheduleSantaGift(state: GMGameState, sourceId: string, reveal: SantaReveal): GMGameState {
  const power = readPowerState(state, sourceId);
  const mime = state.roleAssignments[sourceId] === "a03";
  if (state.gameCyclePhase !== "night" || state.playerEffects[sourceId]?.has("coal") || state.nightNumber === 1 || !mime && power.santaCoalCharges >= CHARGE_POWERS.x01.max || state.permanentlyDead.has(reveal.targetPlayerId)) return state;
  const source = effectSource(state, sourceId, "x01");
  if (state.sourceEffects.applications.some(a => !a.reverted && a.source.powerId === source.powerId && a.cycleId === state.gameplay.cycle.id)) return state;
  let next = applySourceEffect(state, { source, targetId: reveal.targetPlayerId,
    effect: reveal.effect, activatesAtDawn: state.nightNumber,
    expires: { boundary: "turn", night: state.nightNumber + 1, role: "x01" } });
  if (reveal.effect === "coal" && !mime) next = writePowerState(next, sourceId, { santaCoalCharges: power.santaCoalCharges + 1 });
  return next;
}
