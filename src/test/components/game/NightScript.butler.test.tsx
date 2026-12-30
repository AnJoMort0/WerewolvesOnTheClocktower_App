import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NightScript } from "@/components/game/NightScript";
import { createDogWolfState } from "@/lib/dogWolf";
import { getTranslation, LanguageContext } from "@/lib/i18n";
import { NORMAL_NIGHT_STEPS } from "@/lib/nightScript";
import { PHONE_MODE } from "@/lib/phoneActionModes";

const baseProps = {
  permanentlyDead: new Set<string>(),
  poisonedPlayerId: null,
  illusionPlayerId: null,
  nightNumber: 2,
  onEndNight: vi.fn(),
  shamanCharges: 0,
  onShamanChargeToggle: vi.fn(),
  lastNightDeadPlayerIds: [],
  foxDisabled: false,
  onFoxDisabledToggle: vi.fn(),
};

describe("NightScript Butler presentation and poison matrix", () => {
  it.each(["en", "pt", "fr"] as const)("appends localized Master accompaniment on the Master line only with no Butler line in %s", (lang) => {
    const roles = { butler: "v33" as const, raven: "v03" as const, swan: "v28" as const };
    const players = [
      { id: "butler", name: "Butler", seat_position: 0 },
      { id: "raven", name: "Raven", seat_position: 1 },
      { id: "swan", name: "Swan", seat_position: 2 },
    ];
    const { container } = render(
      <LanguageContext.Provider value={lang}>
        <NightScript
          {...baseProps}
          activeRoles={new Set(Object.values(roles))}
          roleAssignments={roles}
          players={players}
          butlerMasterPlayerId="swan"
          butlerMasterLineKey="2:normal:20"
          butlerPoisoned={false}
        />
      </LanguageContext.Provider>,
    );
    const phrase = getTranslation(lang).ui.nightScript.butlerMasterAssist.replace(/[{}]/g, "");
    const lines = [...container.querySelectorAll("[data-script-line]")];
    const masterLines = container.querySelectorAll("[data-butler-master='true']");
    expect(masterLines).toHaveLength(1);
    expect(masterLines[0].textContent).toContain(phrase);
    expect(lines.filter((el) => el.textContent?.includes(phrase))).toHaveLength(1);
    expect(lines.some((el) => el.textContent?.includes(getTranslation(lang).roleLabels.v33) && !el.hasAttribute("data-butler-master"))).toBe(false);
    expect(container.querySelector(`[data-phone-mode="${PHONE_MODE.WEREWOLF_HUNT}"]`)).toBeNull();
  });

  it("applies Butler poison state instead of Master genuine poison on Priest and keeps Dog paired line unannotated", () => {
    const roles = { butler: "v33" as const, raven: "v03" as const, priest: "v25" as const, dog: "a02" as const };
    const players = [
      { id: "butler", name: "Butler", seat_position: 0 },
      { id: "raven", name: "Raven", seat_position: 1 },
      { id: "priest", name: "Priest", seat_position: 2 },
      { id: "dog", name: "Dog", seat_position: 3 },
    ];
    const dogWolfStates = { dog: { ...createDogWolfState("priest"), ownerSelectedNight: 1 } };

    const priestIndex = NORMAL_NIGHT_STEPS.findIndex((s) => s.requires?.length === 1 && s.requires[0] === "v25");
    const priestLineKey = `3:normal:${priestIndex}`;

    // Healthy Butler + genuinely poisoned Priest -> Priest acts HEALTHY (phone button visible, no poison tint!)
    const { container, rerender } = render(
      <LanguageContext.Provider value="en">
        <NightScript
          {...baseProps}
          nightNumber={3}
          activeRoles={new Set(Object.values(roles))}
          roleAssignments={roles}
          abilityRoleAssignments={{ butler: "v33", raven: "v03", priest: "v25", dog: "v25" }}
          players={players}
          dogWolfPlayerIds={["dog"]}
          dogWolfStates={dogWolfStates}
          poisonedPlayerIds={new Set(["priest"])}
          onPhoneToggle={vi.fn()}
          butlerMasterPlayerId="priest"
          butlerMasterLineKey={priestLineKey}
          butlerPoisoned={false}
        />
      </LanguageContext.Provider>,
    );
    const masterLine = container.querySelector("[data-butler-master='true']");
    expect(masterLine).not.toBeNull();
    expect(masterLine?.hasAttribute("data-script-poisoned")).toBe(false);
    expect(masterLine?.querySelector(`[data-phone-mode="${PHONE_MODE.PRIEST_CONFESSION}"]`)).not.toBeNull();
    expect(container.querySelectorAll("[data-butler-master='true']")).toHaveLength(1);

    // Poisoned Butler + healthy Priest -> Priest acts POISONED (poison tint + asleep text + no phone button!)
    rerender(
      <LanguageContext.Provider value="en">
        <NightScript
          {...baseProps}
          nightNumber={3}
          activeRoles={new Set(Object.values(roles))}
          roleAssignments={roles}
          abilityRoleAssignments={{ butler: "v33", raven: "v03", priest: "v25", dog: "v25" }}
          players={players}
          dogWolfPlayerIds={["dog"]}
          dogWolfStates={dogWolfStates}
          poisonedPlayerIds={new Set(["butler"])}
          onPhoneToggle={vi.fn()}
          butlerMasterPlayerId="priest"
          butlerMasterLineKey={priestLineKey}
          butlerPoisoned={true}
        />
      </LanguageContext.Provider>,
    );
    const poisonedMasterLine = container.querySelector("[data-butler-master='true']");
    expect(poisonedMasterLine).not.toBeNull();
    expect(poisonedMasterLine?.hasAttribute("data-script-poisoned")).toBe(true);
    expect(poisonedMasterLine?.querySelector(`[data-phone-mode="${PHONE_MODE.PRIEST_CONFESSION}"]`)).toBeNull();
    expect(poisonedMasterLine?.textContent).toContain("does not wake up");
  });
});
