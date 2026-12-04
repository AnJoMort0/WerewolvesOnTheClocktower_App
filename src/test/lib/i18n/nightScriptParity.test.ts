import { describe, expect, it } from "vitest";
import { getScripts, SUPPORTED_LANGUAGES } from "@/lib/i18n";
import type { ScriptLine } from "@/lib/nightScript";
import { RULEBOOK_NIGHT_SCRIPT, type RulebookNightPhase, type RulebookNightScriptLine } from "@/lib/rulebookContent";

const PHASES = ["firstNight", "secondNight", "normalNight"] as const satisfies readonly RulebookNightPhase[];
const ANALOG_DICE_ROLLS = new Set(["first-general.2", "normal-general"]);
const ANALOG_REMINDERS = new Set(["normal-v18", "normal-v07.1", "normal-v07.2"]);

function sharedRulebookSteps(phase: RulebookNightPhase): readonly RulebookNightScriptLine[] {
  return RULEBOOK_NIGHT_SCRIPT[phase].filter((line) => (
    !ANALOG_DICE_ROLLS.has(line.id) && !ANALOG_REMINDERS.has(line.id)
  ));
}

function appRoleSignature(lines: readonly ScriptLine[]) {
  return lines.map((line) => line.conditionKey === "soldierDied"
    ? "v09"
    // The Cub triggers the analog reminder; the surviving pack performs the app action.
    : line.conditionKey === "cubSecondHunt" ? "m08"
    : line.requires?.join(",") ?? "general");
}

describe("night script parity", () => {
  it("preserves existing checklist positions around removed first-night and betrayal steps", () => {
    expect(getScripts("en").firstNight.find(line => line.id === "first-s01")?.checkpointIndex).toBe(3);
    const normal = getScripts("en").normalNight;
    const secret = normal.find(line => line.id === "normal-as01b")!;
    expect(normal.find(line => line.id === "normal-v17")?.checkpointIndex).toBe(secret.checkpointIndex! + 2);
  });
  it.each(SUPPORTED_LANGUAGES.map(({ code }) => code))("renders the corresponding rulebook steps in %s", (language) => {
    for (const phase of PHASES) {
      const analog = sharedRulebookSteps(phase);
      const digital = getScripts(language)[phase];
      expect(digital.map((line) => line.id), phase).toEqual(analog.map((line) => line.id));
      for (const line of digital) expect(line.text.trim(), line.id).not.toBe("");
    }
  });

  it("wakes the corresponding roles for shared night steps", () => {
    for (const phase of PHASES) {
      const analog = sharedRulebookSteps(phase);
      const roles = analog.map((line) => line.refs.includes("v08")
        ? "v08"
        : line.refs.filter((ref) => ref !== "general").join(",") || "general");
      expect(appRoleSignature(getScripts("en")[phase]), phase).toEqual(roles);
    }
  });

  it("keeps the d12 roll in the analog rulebook only", () => {
    for (const language of ["pt", "fr", "en"] as const) {
      expect(Object.values(getScripts(language)).flat().some((line) => /d12/i.test(line.text))).toBe(false);
    }
  });
});
