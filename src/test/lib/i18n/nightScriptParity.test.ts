import { describe, expect, it } from "vitest";
import { getScripts, SUPPORTED_LANGUAGES } from "@/lib/i18n";
import type { ScriptLine } from "@/lib/nightScript";
import { localizeNightScripts } from "@/lib/nightScript";
import { getNarratorScriptText } from "@/lib/narratorScript";
import { parseScriptText } from "@/lib/scriptText";
import { RULEBOOK_NIGHT_SCRIPT, type RulebookNightPhase, type RulebookNightScriptLine } from "@/lib/i18n/rulebookContent";

const PHASES = ["firstNight", "secondNight", "normalNight"] as const satisfies readonly RulebookNightPhase[];
const ANALOG_DICE_ROLLS = new Set(["first-general.2", "normal-general"]);
// Fraud is a reminder inside the existing ally introduction; Fraud never wakes.
// Butler is a reminder annotated onto the second qualifying Villager call in the app.
const ANALOG_REMINDERS = new Set(["second-v31", "normal-v33", "normal-v18", "normal-v07.1", "normal-v07.2"]);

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
  it.each(SUPPORTED_LANGUAGES.map(({ code }) => code))("marks character names throughout the printed %s script", language => {
    for (const phase of PHASES) for (const line of RULEBOOK_NIGHT_SCRIPT[phase]) {
      if (line.refs.every(ref => ref === "general")) continue;
      expect(parseScriptText(line.text[language]).segments.some(segment => segment.isRole), line.id).toBe(true);
    }
  });
  it("shares ordinary wording and name markup while retaining digital differences", () => {
    for (const { code } of SUPPORTED_LANGUAGES) {
      const defaults = localizeNightScripts(code);
      const shepherd = defaults.firstNight.find(line => line.id === "first-v30")!;
      expect(shepherd.text).toBe(getNarratorScriptText("first-v30", code));
      expect(getScripts(code).firstNight.find(line => line.id === shepherd.id)?.text).toBe(shepherd.text);
      expect(parseScriptText(shepherd.text).segments.some(segment => segment.isRole)).toBe(true);
    }
    expect(getScripts("en").firstNight.find(line => line.id === "first-a04")?.text)
      .not.toBe(getNarratorScriptText("first-a04", "en"));
    expect(getScripts("en").firstNight.find(line => line.id === "first-a04")?.text)
      .toBe(getNarratorScriptText("first-a04", "en", "digital"));
  });
  it.each(SUPPORTED_LANGUAGES.map(({ code }) => code))("renders the corresponding rulebook steps in %s", (language) => {
    for (const phase of PHASES) {
      const analog = sharedRulebookSteps(phase);
      const digital = getScripts(language)[phase];
      expect(digital.map((line) => line.id), phase).toEqual(analog.map((line) => line.id));
      for (const line of digital) {
        expect(line.text.trim(), line.id).not.toBe("");
        expect(line.text, line.id).toBe(getNarratorScriptText(line.id, language, "digital"));
      }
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
