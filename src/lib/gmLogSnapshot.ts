import type { GMGameState } from "./gmGameState";
import type { GameLogPlayerSnapshot } from "./gameLog";
import { gmDisplayEffects } from "./gmEffectPresentation";
import { visibleEffectIcons } from "./effectPresentation";
import { powerRoles } from "./powerUsage";
import { resolveObjectives, type ObjectiveRosterPlayer } from "./objectives";
import { isProphecyRetentionActive } from "./prophecy";

/** Capture the GM projection now; historical snapshots never consult the later roster. */
export function gmLogSnapshot(state: GMGameState, player: { id: string; name: string },
  roster: readonly ObjectiveRosterPlayer[] = []): GameLogPlayerSnapshot {
  const id = player.id, poisoned = new Set(Object.values(state.poisonTargetsBySource));
  const phase = { phase: state.gameCyclePhase === "day" ? state.dayPhase : state.gameCyclePhase, number: state.nightNumber };
  const retained = Object.entries(state.prophecyDeadAtNight).filter(([, night]) => isProphecyRetentionActive(night + 1, phase)).map(([id]) => id);
  const shown = gmDisplayEffects(state, powerRoles(state, retained), resolveObjectives(state, roster), poisoned);
  return { id, name: player.name, role: state.roleAssignments[id] ?? null,
    status: state.playerStatuses[id] ?? (state.permanentlyDead.has(id) ? "dead" : "alive"),
    permanentlyDead: state.permanentlyDead.has(id), poisoned: poisoned.has(id),
    illusion: Object.values(state.illusionTargetsBySource).includes(id),
    effects: visibleEffectIcons(state.roleAssignments[id], shown[id] ?? new Set()) };
}
