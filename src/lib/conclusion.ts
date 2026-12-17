import type { WinKind } from "@/lib/i18n";
import type { AutomaticWinKind } from "@/lib/victory";

export const WIN_GROUPS: AutomaticWinKind[] = ["village", "werewolves", "lovers", "whiteWolf", "secretLover"];
export const WIN_KINDS: WinKind[] = [...WIN_GROUPS, "tie"];

export type Conclusion = {
  kind: WinKind;
  tieWinnerGroups: AutomaticWinKind[];
  outcome?: "victory" | "defeat";
};

/** Only objective labels are public. A phone can also receive its own resolved outcome. */
export function conclusion(kind: unknown, groups: unknown): Conclusion | null {
  const known = WIN_KINDS.find(value => value === kind);
  if (!known) return null;
  const tieWinnerGroups = known === "tie" && Array.isArray(groups)
    ? WIN_GROUPS.filter(group => groups.includes(group)) : [];
  return { kind: known, tieWinnerGroups };
}

export function personalConclusion(value: unknown, playerId: string) {
  if (!value || typeof value !== "object" || !("kind" in value)) return null;
  const result = conclusion(value.kind, "tieWinnerGroups" in value ? value.tieWinnerGroups : null);
  if (!result || !("perPlayer" in value) || !value.perPlayer || typeof value.perPlayer !== "object") return null;
  const outcome = (value.perPlayer as Record<string, unknown>)[playerId];
  if (outcome !== "victory" && outcome !== "defeat") return null;
  return { result: { ...result, outcome } satisfies Conclusion, gameLog: "gameLog" in value ? value.gameLog : null };
}
