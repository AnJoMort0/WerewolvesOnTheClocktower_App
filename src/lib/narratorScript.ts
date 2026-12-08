import { RULEBOOK_NIGHT_SCRIPT, type RulebookNightPhase, type RulebookNightScriptLine } from "@/lib/i18n/rulebookContent";
import type { Language } from "@/lib/i18n";

export type NarratorScriptId = typeof RULEBOOK_NIGHT_SCRIPT[RulebookNightPhase][number]["id"];
const SCRIPT_LINES = Object.fromEntries(Object.values(RULEBOOK_NIGHT_SCRIPT).flatMap(lines =>
  lines.map(line => [line.id, line]))) as Record<NarratorScriptId, RulebookNightScriptLine>;

/** Analog wording is also the digital default; digital differences remain explicit. */
export function getNarratorScriptText(id: NarratorScriptId, language: Language, variant: "analog" | "digital" = "analog"): string {
  const line = SCRIPT_LINES[id];
  return (variant === "digital" ? line.digitalText?.[language] : undefined) ?? line.text[language];
}
