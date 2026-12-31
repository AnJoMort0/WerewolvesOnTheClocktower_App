import { PHONE_MODE } from "@/lib/phoneActionModes";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NightScript } from "@/components/game/NightScript";
import { getRoleLabel, getTranslation, LanguageContext } from "@/lib/i18n";
import { EMPTY_POWER_STATE } from "@/lib/powerState";
import { createDogWolfState } from "@/lib/dogWolf";
import { getScriptOrderIndex, localizeNightScripts } from "@/lib/nightScript";

const baseProps = {
  activeRoles: new Set(["e02" as const]),
  permanentlyDead: new Set<string>(),
  poisonedPlayerId: null,
  illusionPlayerId: null,
  roleAssignments: { witch: "e02" as const },
  nightNumber: 2,
  onEndNight: vi.fn(),
  shamanCharges: 0,
  onShamanChargeToggle: vi.fn(),
  lastNightDeadPlayerIds: [],
  players: [{ id: "witch", name: "Witch", seat_position: 0 }],
  foxDisabled: false,
  onFoxDisabledToggle: vi.fn(),
};

const phoneModeSelector = (mode: string) => `[data-phone-mode="${mode}"]`;

it.each(["en", "pt", "fr"] as const)("keeps Secret Lover's successful nightly call without an action in %s", language => {
  const onScriptLinesChange = vi.fn();
  const props = { ...baseProps, activeRoles: new Set(["as01b" as const]), roleAssignments: { source: "as01b" as const },
    players: [{ id: "source", name: "Source", seat_position: 0 }], onPhoneToggle: vi.fn(), onScriptLinesChange };
  const content = (success: boolean, nightNumber = 2) => <LanguageContext.Provider value={language}><NightScript {...props} nightNumber={nightNumber}
    playerEffects={{ source: new Set(success ? ["lover" as const] : []) }} /></LanguageContext.Provider>;
  const { container, rerender, unmount } = render(content(false));
  expect(container.querySelector(phoneModeSelector(PHONE_MODE.SECRET_LOVER_CHECK))).not.toBeNull();
  rerender(content(true, 3));
  const normalLine = getTranslation(language).scripts.normalNight.find(l => l.requires?.length === 1 && l.requires[0] === "as01b")!.text.replace(/[{}]/g, "");
  const call = getTranslation(language).scriptDynamic.secretLoverCallOnly.replace(/[{}]/g, "");
  expect(container.textContent).toContain(normalLine);
  expect(container.textContent).toContain(call);
  expect(container.querySelector(phoneModeSelector(PHONE_MODE.SECRET_LOVER_CHECK))).toBeNull();
  expect(onScriptLinesChange.mock.lastCall?.[0].find((line: { requires: string[] }) => line.requires.includes("as01b")).countsAsAction).toBe(false);
  expect(container.querySelector('[data-line-checkbox]')).not.toBeNull();
  unmount();
  const recovered = render(content(true, 4));
  expect(recovered.container.textContent).toContain(normalLine);
  expect(recovered.container.textContent).toContain(call);
  expect(recovered.container.querySelector(phoneModeSelector(PHONE_MODE.SECRET_LOVER_CHECK))).toBeNull();
});

it.each(["en", "pt", "fr"] as const)("formats and crosses out a completed poisoned Group Hunt in %s", language => {
  const completed = vi.fn();
  const props = { ...baseProps, activeRoles: new Set(["e01" as const, "m01" as const]),
    roleAssignments: { wolf: "e01" as const, bad: "m01" as const }, poisonedPlayerIds: new Set(["bad"]),
    players: [{ id: "wolf", name: "Wolf", seat_position: 0 }, { id: "bad", name: "Bad", seat_position: 1 }], onLineCompletedChange: completed };
  const content = (keys = new Set<string>()) => <LanguageContext.Provider value={language}><NightScript {...props} completedLineKeys={keys} /></LanguageContext.Provider>;
  const { container, rerender } = render(content());
  const copy = getTranslation(language).scriptDynamic.werewolvesAttackFails;
  const line = () => [...container.querySelectorAll('[data-script-line]')].find(element => element.textContent?.includes(copy.replace(/[{}]/g, "")))!;
  expect(line().textContent).not.toMatch(/[{}]/);
  expect(copy.startsWith("(")).toBe(false);
  expect([...line().querySelectorAll('.text-blue-400')].some(element => element.textContent === copy.match(/\{([^}]+)\}/)?.[1])).toBe(true);
  fireEvent.click(line().querySelector('[data-line-checkbox]')!);
  const key = completed.mock.calls[0][0];
  rerender(content(new Set([key])));
  expect(line().querySelector('.line-through')).not.toBeNull();
  rerender(content());
  expect(line().querySelector('.line-through')).toBeNull();
});

it.each(["en", "pt", "fr"] as const)("keeps the poison background visible with a concurrent curse in %s", language => {
  const { container } = render(<LanguageContext.Provider value={language}><NightScript {...baseProps}
    poisonedPlayerId="witch" poisonedPlayerIds={new Set(["witch"])} playerEffects={{ witch: new Set(["cursed"]) }} />
  </LanguageContext.Provider>);
  const poisoned = container.querySelector("[data-script-poisoned]");
  expect(poisoned).toHaveClass("gm-script-poisoned");
  expect(poisoned).not.toHaveClass("bg-fuchsia-950/35");
  expect(container.querySelector("[data-effect-glow]")).toBeNull();
});

it.each(["x01", "v30"] as const)("leaves %s's use correction inside its owning command", role => {
  const update = vi.fn(), complete = vi.fn();
  const props = { ...baseProps, roleAssignments: { source: role }, activeRoles: new Set([role]),
    players: [{ id: "source", name: "Source", seat_position: 0 }], independentPowerStates: { source: { ...EMPTY_POWER_STATE, santaCoalCharges: 1, shepherdCharges: 1 } },
    onIndependentPowerStateChange: update, onLineCompletedChange: complete };
  const { getAllByRole } = render(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
  const mark = getAllByRole("checkbox", { name: "Power used · Source · 1" })[0];
  expect(mark.closest('[data-script-uses]')).not.toBeNull();
  expect(mark).toHaveClass('border-blue-400');
  fireEvent.click(mark);
  expect(complete).not.toHaveBeenCalled();
  expect(update).toHaveBeenCalledWith("source", expect.objectContaining(role === "x01" ? { santaCoalCharges: 0 } : { shepherdCharges: 0 }));
});

it("offers two independent Cub hunts and routes a copied Seer reveal to the Mime", () => {
  const reveal = vi.fn();
  const props = { ...baseProps, activeRoles: new Set(["e01" as const, "a03" as const, "m02" as const]),
    roleAssignments: { wolf: "e01" as const, mime: "a03" as const, seer: "m02" as const },
    players: ["wolf", "mime", "seer"].map((id, seat_position) => ({ id, name: id, seat_position })),
    conditionKeys: { cubSecondHunt: true, werewolfSeerHasCharges: true },
    mimeMechanicalRole: "m02" as const, mimePlayerId: "mime", onWerewolfSeerReveal: reveal, onPhoneToggle: vi.fn() };
  const { container, getAllByLabelText } = render(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
  expect(container.querySelectorAll(phoneModeSelector(PHONE_MODE.WEREWOLF_HUNT))).toHaveLength(2);
  getAllByLabelText(getTranslation("en").ui.revealVampireWolfTitle).forEach(button => fireEvent.click(button));
  expect(reveal).toHaveBeenCalledWith("mime");
  expect(reveal).toHaveBeenCalledWith("seer");
});

describe("Swan Tamer night information", () => {
  it("counts living evil neighbors, treats the (Were)wolf Tamer as hidden, and lies when poisoned", () => {
    const props = { ...baseProps, activeRoles: new Set(["v28" as const, "e01" as const, "m06" as const]),
      roleAssignments: { swan: "v28" as const, wolfA: "e01" as const, wolfB: "e01" as const, hidden: "m06" as const, villager: "v01" as const },
      players: ["swan", "wolfA", "wolfB", "hidden", "villager"].map((id, seat_position) => ({ id, name: id, seat_position })) };
    const { container, rerender } = render(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
    expect(container.textContent).toMatch(/Swan Tamer.*Village: 1/);

    rerender(<LanguageContext.Provider value="en"><NightScript {...props} poisonedPlayerIds={new Set(["swan"])} /></LanguageContext.Provider>);
    expect(container.textContent).toMatch(/Swan Tamer.*Village: 0/);

    rerender(<LanguageContext.Provider value="en"><NightScript {...props} permanentlyDead={new Set(["hidden", "villager"])} /></LanguageContext.Provider>);
    expect(container.textContent).toMatch(/Swan Tamer.*Village: 1/);
  });

  it("gives independent Swan results to Mime, Actor, and Dog copies", () => {
    const props = { ...baseProps, nightNumber: 3,
      activeRoles: new Set(["v28" as const, "a03" as const, "a04" as const, "a02" as const, "e01" as const]),
      roleAssignments: { swan: "v28" as const, actor: "v28" as const, mime: "a03" as const, dog: "v28" as const, wolfA: "e01" as const, wolfB: "e01" as const },
      baseRoleAssignments: { swan: "v28" as const, actor: "a04" as const, mime: "a03" as const, dog: "a02" as const, wolfA: "e01" as const, wolfB: "e01" as const },
      abilityRoleAssignments: { swan: "v28" as const, actor: "v28" as const, mime: "v28" as const, dog: "v28" as const, wolfA: "e01" as const, wolfB: "e01" as const },
      actorPlayerId: "actor", actorCopiedRole: "v28" as const, actorCopyNoticeNight: 1,
      mimePlayerId: "mime", mimeMechanicalRole: "v28" as const,
      dogWolfPlayerIds: ["dog"], dogWolfStates: { dog: createDogWolfState("swan") },
      players: ["swan", "actor", "mime", "dog", "wolfA", "wolfB"].map((id, seat_position) => ({ id, name: id, seat_position })),
      poisonedPlayerIds: new Set(["mime"]) };
    const { container, rerender } = render(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
    expect(container.textContent?.match(/Village: 1/g)).toHaveLength(3);
    expect(container.textContent?.match(/Village: 0/g)).toHaveLength(1);

    rerender(<LanguageContext.Provider value="en"><NightScript {...props} illusionPlayerIds={new Set(["swan"])} /></LanguageContext.Provider>);
    expect(container.textContent?.match(/Village: 1/g)).toHaveLength(3);
    expect(container.textContent?.match(/Village: 0/g)).toHaveLength(1);

    rerender(<LanguageContext.Provider value="en"><NightScript {...props} illusionPlayerIds={new Set(["wolfA"])} /></LanguageContext.Provider>);
    expect(container.textContent?.match(/Confused/g)).toHaveLength(4);
    expect(container.textContent).not.toMatch(/Village: [01]/);

    rerender(<LanguageContext.Provider value="en"><NightScript {...props} illusionPlayerIds={new Set(["wolfA"])} permanentlyDead={new Set(["wolfA"])} /></LanguageContext.Provider>);
    expect(container.textContent).not.toContain("Confused");
    expect(container.textContent?.match(/Village: 0/g)).toHaveLength(3);
    expect(container.textContent?.match(/Village: 1/g)).toHaveLength(1);
  });
});

describe("NightScript phone controls", () => {
  it("uses the current script position for a copied Collector line", () => {
    const onScriptLinesChange = vi.fn();
    const index = getScriptOrderIndex("e03");
    render(<NightScript {...baseProps} nightNumber={3} activeRoles={new Set(["t05"])}
      roleAssignments={{ collector: "e03" }} baseRoleAssignments={{ collector: "t05" }} abilityRoleAssignments={{ collector: "e03" }}
      players={[{ id: "collector", name: "Collector", seat_position: 0 }]}
      collectorCopies={{ collector: { id: "copy", role: "e03", playerId: "shaman", expiresAfterNight: 3, powerState: { ...EMPTY_POWER_STATE } } }}
      conditionKeys={{ hasRedXPlayers: true }} onScriptLinesChange={onScriptLinesChange} />);
    expect(onScriptLinesChange).toHaveBeenLastCalledWith(expect.arrayContaining([
      expect.objectContaining({ key: `3:normal:bone-collector:collector:e03:${index}`, progressOrder: index }),
    ]));
  });
  it("does not wake or offer a Gambler action on the first night", () => {
    const { container } = render(<LanguageContext.Provider value="en"><NightScript {...baseProps} nightNumber={1}
      activeRoles={new Set(["t02"])} roleAssignments={{ gambler: "t02" }}
      players={[{ id: "gambler", name: "Gambler", seat_position: 0 }]} /></LanguageContext.Provider>);
    expect(container.querySelector(phoneModeSelector(PHONE_MODE.GAMBLER_GUESS))).not.toBeInTheDocument();
    expect(container.textContent).not.toContain("Gambler wakes");
  });
  it("opens the Gambler guess and crosses out a poisoned Gambler without offering the action", () => {
    const onPhoneToggle = vi.fn();
    const props = { ...baseProps,
      activeRoles: new Set(["t02" as const]),
      roleAssignments: { gambler: "t02" as const },
      baseRoleAssignments: { gambler: "t02" as const },
      abilityRoleAssignments: { gambler: "t02" as const },
      players: [{ id: "gambler", name: "Gambler", seat_position: 0 }], onPhoneToggle };
    const { container, rerender } = render(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
    const action = container.querySelector<HTMLButtonElement>(phoneModeSelector(PHONE_MODE.GAMBLER_GUESS));
    expect(action).toBeInTheDocument();
    expect(action?.querySelector("img")?.getAttribute("src")).toContain("inspect.webp");
    expect(action?.closest("[data-script-line]")?.querySelector("span.line-through")).toBeNull();
    fireEvent.click(action!);
    expect(onPhoneToggle).toHaveBeenCalledWith(PHONE_MODE.GAMBLER_GUESS, expect.any(String), "gambler", expect.any(Number));

    rerender(<LanguageContext.Provider value="en"><NightScript
      {...props} poisonedPlayerIds={new Set(["gambler"])}
    /></LanguageContext.Provider>);
    expect(container.querySelector(phoneModeSelector(PHONE_MODE.GAMBLER_GUESS))).not.toBeInTheDocument();
    expect(container.querySelector("span.line-through")).toBeInTheDocument();
  });

  it("gives duplicate Gamblers independent action buttons", () => {
    const onPhoneToggle = vi.fn();
    const { container } = render(<LanguageContext.Provider value="en"><NightScript
      {...baseProps}
      activeRoles={new Set(["t02"])}
      roleAssignments={{ first: "t02", second: "t02" }}
      baseRoleAssignments={{ first: "t02", second: "t02" }}
      abilityRoleAssignments={{ first: "t02", second: "t02" }}
      players={[{ id: "first", name: "First", seat_position: 0 }, { id: "second", name: "Second", seat_position: 1 }]}
      onPhoneToggle={onPhoneToggle}
    /></LanguageContext.Provider>);
    const actions = container.querySelectorAll<HTMLButtonElement>(phoneModeSelector(PHONE_MODE.GAMBLER_GUESS));
    expect(actions).toHaveLength(2);
    fireEvent.click(actions[1]);
    expect(onPhoneToggle).toHaveBeenCalledWith(PHONE_MODE.GAMBLER_GUESS, expect.any(String), "second", expect.any(Number));
  });

  it("opens Sleepwalker and Priest actions, but not a poisoned Priest action", () => {
    const onPhoneToggle = vi.fn();
    const props = { ...baseProps, nightNumber: 3,
      activeRoles: new Set(["v16" as const, "v25" as const]),
      roleAssignments: { sleepwalker: "v16" as const, priest: "v25" as const },
      abilityRoleAssignments: { sleepwalker: "v16" as const, priest: "v25" as const },
      players: [{ id: "sleepwalker", name: "Sleepwalker", seat_position: 0 }, { id: "priest", name: "Priest", seat_position: 1 }],
      onPhoneToggle };
    const { container, rerender } = render(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
    const visit = container.querySelector<HTMLButtonElement>(phoneModeSelector(PHONE_MODE.SLEEPWALKER_VISIT))!;
    const confession = container.querySelector<HTMLButtonElement>(phoneModeSelector(PHONE_MODE.PRIEST_CONFESSION))!;
    expect(visit.querySelector("img")?.getAttribute("src")).toContain("asleep.webp");
    expect(confession.querySelector("img")?.getAttribute("src")).toContain("inspect.webp");
    fireEvent.click(visit);
    fireEvent.click(confession);
    expect(onPhoneToggle).toHaveBeenCalledWith(PHONE_MODE.SLEEPWALKER_VISIT, expect.any(String), "sleepwalker", expect.any(Number));
    expect(onPhoneToggle).toHaveBeenCalledWith(PHONE_MODE.PRIEST_CONFESSION, expect.any(String), "priest", expect.any(Number));

    rerender(<LanguageContext.Provider value="en"><NightScript {...props}
      poisonedPlayerId="priest" poisonedPlayerIds={new Set(["priest"])} /></LanguageContext.Provider>);
    expect(container.querySelector(phoneModeSelector(PHONE_MODE.PRIEST_CONFESSION))).not.toBeInTheDocument();
    expect(container.querySelector(phoneModeSelector(PHONE_MODE.SLEEPWALKER_VISIT))).toBeInTheDocument();
  });

  it("opens the first Spider web and only the copied Spider whose own web needs replacement", () => {
    const onPhoneToggle = vi.fn();
    const firstProps = { ...baseProps, nightNumber: 1, activeRoles: new Set(["v23" as const]),
      roleAssignments: { spider: "v23" as const }, abilityRoleAssignments: { spider: "v23" as const },
      players: [{ id: "spider", name: "Spider", seat_position: 0 }], onPhoneToggle };
    const { container, rerender } = render(<LanguageContext.Provider value="en"><NightScript {...firstProps} /></LanguageContext.Provider>);
    const firstControl = container.querySelector<HTMLButtonElement>(phoneModeSelector(PHONE_MODE.SPIDER_TAMER_WEB))!;
    expect(firstControl.querySelector("img")?.getAttribute("src")).toContain("webbed.webp");
    fireEvent.click(firstControl);
    expect(onPhoneToggle).toHaveBeenLastCalledWith(PHONE_MODE.SPIDER_TAMER_WEB, expect.any(String), "spider", null);

    const copiedProps = { ...baseProps, nightNumber: 3,
      activeRoles: new Set(["v23" as const, "a03" as const, "a04" as const, "a02" as const]),
      roleAssignments: { spider: "v23" as const, actor: "v23" as const, mime: "a03" as const, dog: "v23" as const },
      baseRoleAssignments: { spider: "v23" as const, actor: "a04" as const, mime: "a03" as const, dog: "a02" as const },
      abilityRoleAssignments: { spider: "v23" as const, actor: "v23" as const, mime: "v23" as const, dog: "v23" as const },
      actorPlayerId: "actor", actorCopiedRole: "v23" as const, actorCopyNoticeNight: 1,
      mimePlayerId: "mime", mimeMechanicalRole: "v23" as const,
      dogWolfPlayerIds: ["dog"], dogWolfStates: { dog: createDogWolfState("spider") },
      players: ["spider", "actor", "mime", "dog"].map((id, seat_position) => ({ id, name: id, seat_position })),
      conditionKeys: { spiderWebbedDied: true }, deathTriggeredSourcePlayerIds: { spiderWebbedDied: ["mime"] }, onPhoneToggle };
    rerender(<LanguageContext.Provider value="en"><NightScript {...copiedProps} /></LanguageContext.Provider>);
    const replacementControls = Array.from(container.querySelectorAll<HTMLButtonElement>(phoneModeSelector(PHONE_MODE.SPIDER_TAMER_WEB)));
    expect(replacementControls).toHaveLength(1);
    fireEvent.click(replacementControls[0]);
    expect(onPhoneToggle).toHaveBeenLastCalledWith(PHONE_MODE.SPIDER_TAMER_WEB, expect.any(String), "mime", expect.any(Number));
  });

  it("opens the Mother's curse action and visibly calls a cursed Mother without letting her act", () => {
    const onPhoneToggle = vi.fn();
    const props = { ...baseProps, nightNumber: 1,
      activeRoles: new Set(["m07" as const]),
      roleAssignments: { mother: "m07" as const },
      baseRoleAssignments: { mother: "m07" as const },
      abilityRoleAssignments: { mother: "m07" as const },
      players: [{ id: "mother", name: "Mother", seat_position: 0 }],
      onPhoneToggle, onMotherCurseChangeToggle: vi.fn(),
      motherCurseActionSourcePlayerIds: new Set(["mother"]) };
    const { container, rerender } = render(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
    const curse = container.querySelector<HTMLButtonElement>(phoneModeSelector(PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE));
    expect(curse).toBeInTheDocument();
    expect(curse?.querySelector("img")?.getAttribute("src")).toContain("cursed.webp");
    const draggableLine = curse?.closest<HTMLElement>('[draggable="true"]');
    const dataTransfer = { setData: vi.fn(), effectAllowed: "" };
    fireEvent.dragStart(draggableLine!, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith("action", "role-m07");
    expect(dataTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", "mother");
    fireEvent.click(curse!);
    expect(onPhoneToggle).toHaveBeenCalledWith(PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE, expect.any(String), "mother", null);

    rerender(<LanguageContext.Provider value="en"><NightScript {...props}
      playerEffects={{ mother: new Set(["cursed"]) }}
    /></LanguageContext.Provider>);
    expect(container.querySelector(phoneModeSelector(PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE))).not.toBeInTheDocument();
    expect(container.querySelector('[draggable="true"]')).toBeNull();
    expect(container.querySelector('img[alt="Cursed"]')).toBeInTheDocument();
    expect(container.textContent).toContain("Mother of Werewolves");
    expect(container.textContent).not.toContain(getTranslation("en").ui.powerUsed);
  });

  it("calls every Mother but only offers the action to an eligible copy", () => {
    const onPhoneToggle = vi.fn();
    const { container } = render(<LanguageContext.Provider value="en"><NightScript
      {...baseProps}
      nightNumber={3}
      activeRoles={new Set(["m07", "a03"])}
      roleAssignments={{ mother: "m07", mime: "a03" }}
      baseRoleAssignments={{ mother: "m07", mime: "a03" }}
      abilityRoleAssignments={{ mother: "m07", mime: "m07" }}
      players={[{ id: "mother", name: "Mother", seat_position: 0 }, { id: "mime", name: "Mime", seat_position: 1 }]}
      mimePlayerId="mime"
      mimeMechanicalRole="m07"
      motherCurseActionSourcePlayerIds={new Set(["mime"])}
      onPhoneToggle={onPhoneToggle}
    /></LanguageContext.Provider>);

    const controls = container.querySelectorAll<HTMLButtonElement>(phoneModeSelector(PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE));
    expect(controls).toHaveLength(1);
    expect(controls[0].closest('[draggable="true"]')).not.toBeNull();
    fireEvent.click(controls[0]);
    expect(onPhoneToggle).toHaveBeenCalledWith(PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE, expect.any(String), "mime", expect.any(Number));
  });

  it("only renders Colossus retaliation sources attacked by Werewolves", () => {
    const onPhoneToggle = vi.fn(), onLineCompletedChange = vi.fn();
    const props = { ...baseProps, nightNumber: 3, colossusNightSeed: 0.29,
      activeRoles: new Set(["e01" as const, "v27" as const, "a04" as const, "a03" as const, "a02" as const]),
      roleAssignments: { wolf: "e01" as const, colossus: "v27" as const, actor: "v27" as const, mime: "a03" as const, dog: "v27" as const },
      baseRoleAssignments: { wolf: "e01" as const, colossus: "v27" as const, actor: "a04" as const, mime: "a03" as const, dog: "a02" as const },
      abilityRoleAssignments: { wolf: "e01" as const, colossus: "v27" as const, actor: "v27" as const, mime: "v27" as const, dog: "v27" as const },
      actorPlayerId: "actor", actorCopiedRole: "v27" as const, mimePlayerId: "mime", mimeMechanicalRole: "v27" as const,
      dogWolfPlayerIds: ["dog"], dogWolfStates: { dog: createDogWolfState("colossus") },
      players: ["wolf", "colossus", "actor", "mime", "dog"].map((id, seat_position) => ({ id, name: id, seat_position })),
      onPhoneToggle, onLineCompletedChange };
    const { container, rerender } = render(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
    expect(container.querySelectorAll(phoneModeSelector(PHONE_MODE.COLOSSUS_RETALIATION))).toHaveLength(0);
    rerender(<LanguageContext.Provider value="en"><NightScript {...props}
      conditionKeys={{ colossusAttacked: true }} deathTriggeredSourcePlayerIds={{ colossusAttacked: ["actor", "mime", "dog"] }} /></LanguageContext.Provider>);
    const controls = Array.from(container.querySelectorAll<HTMLButtonElement>(phoneModeSelector(PHONE_MODE.COLOSSUS_RETALIATION)));
    expect(controls).toHaveLength(3);
    controls.forEach((control) => fireEvent.click(control));
    expect(onPhoneToggle.mock.calls.map(([, , id]) => id)).toEqual(expect.arrayContaining(["actor", "mime", "dog"]));
    expect(onLineCompletedChange).not.toHaveBeenCalled();
    const hunt = container.querySelector(phoneModeSelector(PHONE_MODE.WEREWOLF_HUNT))!;
    controls.forEach((control) => {
      expect(hunt.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      const dataTransfer = { setData: vi.fn(), effectAllowed: "" };
      fireEvent.dragStart(control.closest('[draggable="true"]')!, { dataTransfer });
      expect(dataTransfer.setData).toHaveBeenCalledWith("action", "role-v27");
      expect(dataTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", expect.stringMatching(/actor|mime|dog/));
    });
    expect(container.textContent).not.toContain("Killed by the Actor");
  });

  it("captures the actors on completed lines and includes the Puppeteer in a pack turn", () => {
    const onLineCompletedChange = vi.fn(), onScriptLinesChange = vi.fn();
    const { container } = render(<LanguageContext.Provider value="en"><NightScript {...baseProps} nightNumber={3}
      activeRoles={new Set(["e01", "v06", "e02"])} roleAssignments={{ wolf: "e01", puppet: "v06", witch: "e02" }}
      players={[{ id: "wolf", name: "Wolf", seat_position: 0 }, { id: "puppet", name: "Puppet", seat_position: 1 }, { id: "witch", name: "Witch", seat_position: 2 }]}
      poisonedPlayerIds={new Set(["puppet"])} onPhoneToggle={vi.fn()} onLineCompletedChange={onLineCompletedChange} onScriptLinesChange={onScriptLinesChange} /></LanguageContext.Provider>);
    const hunt = container.querySelector(phoneModeSelector(PHONE_MODE.WEREWOLF_HUNT))!.closest('[draggable="true"]')!;
    fireEvent.click(hunt.querySelector('[data-line-checkbox]')!);
    expect(onLineCompletedChange).toHaveBeenCalledWith(expect.stringContaining("3:normal:"), true, expect.any(Number), ["wolf"]);
    expect(onScriptLinesChange).toHaveBeenLastCalledWith(expect.arrayContaining([
      expect.objectContaining({ requires: ["e02"], participantIds: ["witch"], countsAsAction: true }),
      expect.objectContaining({ requires: expect.arrayContaining(["e01"]), participantIds: ["wolf"], countsAsAction: true }),
    ]));
  });

  it("records a Shaman action only when a use checkbox is checked", () => {
    const onLineCompletedChange = vi.fn(), onPowerUseChange = vi.fn();
    const props = { ...baseProps, nightNumber: 3, conditionKeys: { hasRedXPlayers: true }, activeRoles: new Set(["e03" as const]), roleAssignments: { shaman: "e03" as const },
      players: [{ id: "shaman", name: "Shaman", seat_position: 0 }], onLineCompletedChange, onPowerUseChange };
    const { container, rerender } = render(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
    const line = container.querySelector('[data-line-checkbox]')!.closest('[draggable]')!;
    fireEvent.click(line.querySelector('[data-line-checkbox]')!);
    expect(onLineCompletedChange).toHaveBeenCalledWith(expect.any(String), true, expect.any(Number), ["shaman"]);
    expect(onPowerUseChange).not.toHaveBeenCalled();

    onLineCompletedChange.mockClear();
    fireEvent.click(line.querySelector('button[role="checkbox"]:not([data-line-checkbox])')!);
    expect(onPowerUseChange).toHaveBeenCalledWith("e03", "shaman", true, 0);

    onPowerUseChange.mockClear();
    rerender(<LanguageContext.Provider value="en"><NightScript {...props} shamanCharges={1} /></LanguageContext.Provider>);
    fireEvent.click(container.querySelector('button[role="checkbox"]:not([data-line-checkbox])')!);
    expect(onPowerUseChange).toHaveBeenCalledWith("e03", "shaman", false, 0);
  });

  it("routes disguise checkboxes only through their source-owned protection operation", () => {
    const onLineCompletedChange = vi.fn(), onPowerUseChange = vi.fn();
    const props = { ...baseProps, nightNumber: 3, activeRoles: new Set(["m01" as const]),
      roleAssignments: { wolf: "m01" as const }, players: [{ id: "wolf", name: "Wolf", seat_position: 0 }],
      conditionKeys: { bigBadWolfHasCharges: true }, onLineCompletedChange, onPowerUseChange, onBigBadWolfChargeToggle: vi.fn() };
    const { container, rerender } = render(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
    const line = [...container.querySelectorAll('[data-line-checkbox]')].map((box) => box.closest('[draggable]')!)
      .find((item) => item.textContent?.includes("disguise"))!;
    fireEvent.click(line.querySelector('[data-line-checkbox]')!);
    expect(onPowerUseChange).not.toHaveBeenCalled();

    onLineCompletedChange.mockClear();
    fireEvent.click(line.querySelector('button[role="checkbox"]:not([data-line-checkbox])')!);
    expect(onPowerUseChange).not.toHaveBeenCalled();
    expect(props.onBigBadWolfChargeToggle).toHaveBeenLastCalledWith(0);
    expect(onLineCompletedChange).not.toHaveBeenCalled();

    onPowerUseChange.mockClear();
    rerender(<LanguageContext.Provider value="en"><NightScript {...props} bigBadWolfCharges={1} /></LanguageContext.Provider>);
    const usedLine = [...container.querySelectorAll('[data-line-checkbox]')].map((box) => box.closest('[draggable]')!)
      .find((item) => item.textContent?.includes("disguise"))!;
    fireEvent.click(usedLine.querySelector('button[role="checkbox"]:not([data-line-checkbox])')!);
    expect(onPowerUseChange).not.toHaveBeenCalled();
    expect(props.onBigBadWolfChargeToggle).toHaveBeenCalledTimes(2);
  });

  it("marks Investigator selection as an action but Swan information as passive", () => {
    const onScriptLinesChange = vi.fn();
    render(<LanguageContext.Provider value="en"><NightScript {...baseProps} nightNumber={3}
      activeRoles={new Set(["v29", "v28"])} roleAssignments={{ investigator: "v29", swan: "v28" }}
      players={[{ id: "investigator", name: "Investigator", seat_position: 0 }, { id: "swan", name: "Swan", seat_position: 1 }]}
      onScriptLinesChange={onScriptLinesChange} /></LanguageContext.Provider>);
    expect(onScriptLinesChange).toHaveBeenLastCalledWith(expect.arrayContaining([
      expect.objectContaining({ requires: ["v29"], countsAsAction: true }),
      expect.objectContaining({ requires: ["v28"], countsAsAction: false }),
    ]));
  });

  it("allows dragging the Monkey script line with its real source", () => {
    const { container } = render(<NightScript {...baseProps} activeRoles={new Set(["v26"])}
      roleAssignments={{ monkey: "v26" }} players={[{ id: "monkey", name: "Monkey", seat_position: 0 }]} />);
    const line = container.querySelector('[draggable="true"]')!;
    const dataTransfer = { setData: vi.fn(), effectAllowed: "" };
    fireEvent.dragStart(line, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith("action", "role-v26");
    expect(dataTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", "monkey");
  });

  it("records only the Actor for a separate copied action line", () => {
    const onScriptLinesChange = vi.fn();
    render(<NightScript {...baseProps} activeRoles={new Set(["v26", "a04"])}
      roleAssignments={{ monkey: "v26", actor: "v26" }} baseRoleAssignments={{ monkey: "v26", actor: "a04" }}
      actorPlayerId="actor" actorCopiedRole="v26" actorCopyNoticeNight={1}
      players={[{ id: "monkey", name: "Monkey", seat_position: 0 }, { id: "actor", name: "Actor", seat_position: 1 }]}
      onScriptLinesChange={onScriptLinesChange} />);
    expect(onScriptLinesChange).toHaveBeenLastCalledWith(expect.arrayContaining([
      expect.objectContaining({ key: expect.stringContaining(":actor"), participantIds: ["actor"] }),
      expect.objectContaining({ sourcePlayerId: "monkey", participantIds: ["monkey"] }),
    ]));
  });
  it("provides the Monkey exhaustion checkbox only after the first night", () => {
    const onMonkeyDisabledToggle = vi.fn();
    const props = { ...baseProps, activeRoles: new Set(["v26" as const]), roleAssignments: { monkey: "v26" as const },
      players: [{ id: "monkey", name: "Monkey", seat_position: 0 }], monkeyDisabled: false, onMonkeyDisabledToggle };
    const { getByRole, queryByRole, rerender } = render(<NightScript {...props} nightNumber={1} />);
    expect(queryByRole("checkbox", { name: "Poder esgotado" })).toBeNull();
    expect(getByRole("button", { name: getRoleLabel("v26", "pt") })).toBeInTheDocument();
    rerender(<NightScript {...props} nightNumber={2} />);
    const checkbox = getByRole("checkbox", { name: "Poder esgotado" });
    expect(checkbox).not.toBeChecked();
    expect(checkbox).toHaveClass("border-blue-400");
    fireEvent.click(checkbox);
    expect(onMonkeyDisabledToggle).toHaveBeenCalledOnce();
  });

  it("keeps copied Monkey exhaustion independent and restores manually enabled actions", () => {
    const onMonkeyDisabledToggle = vi.fn(), onActorPowerStateChange = vi.fn();
    const props = { ...baseProps, activeRoles: new Set(["v26" as const, "a04" as const]),
      roleAssignments: { monkey: "v26" as const, actor: "v26" as const },
      baseRoleAssignments: { monkey: "v26" as const, actor: "a04" as const },
      actorPlayerId: "actor", actorCopiedRole: "v26" as const, actorCopyNoticeNight: 1,
      players: [{ id: "monkey", name: "Monkey", seat_position: 0 }, { id: "actor", name: "Actor", seat_position: 1 }],
      monkeyDisabled: true, onMonkeyDisabledToggle, onActorPowerStateChange };
    const { getByRole, queryAllByRole, rerender } = render(<NightScript {...props}
      powerlessPlayerIds={new Set(["monkey"])} actorPowerState={EMPTY_POWER_STATE} />);
    expect(queryAllByRole("button", { name: getRoleLabel("v26", "pt") })).toHaveLength(1);
    fireEvent.click(getByRole("checkbox", { name: "Poder esgotado" }));
    expect(onActorPowerStateChange).toHaveBeenCalledWith(expect.objectContaining({ monkeyDisabled: true }));
    expect(onMonkeyDisabledToggle).not.toHaveBeenCalled();
    rerender(<NightScript {...props} powerlessPlayerIds={new Set(["monkey", "actor"])}
      actorPowerState={{ ...EMPTY_POWER_STATE, monkeyDisabled: true }} />);
    expect(queryAllByRole("button", { name: getRoleLabel("v26", "pt") })).toHaveLength(0);
    rerender(<NightScript {...props} monkeyDisabled={false} powerlessPlayerIds={new Set()}
      actorPowerState={EMPTY_POWER_STATE} />);
    expect(queryAllByRole("button", { name: getRoleLabel("v26", "pt") })).toHaveLength(2);
  });

  it("opens the Monkey's private selection using a phone, including Actor copies", () => {
    const onPhoneToggle = vi.fn();
    const { container, getAllByRole } = render(<NightScript {...baseProps}
      activeRoles={new Set(["v26", "a04"])}
      roleAssignments={{ monkey: "v26", actor: "v26" }} baseRoleAssignments={{ monkey: "v26", actor: "a04" }}
      abilityRoleAssignments={{ monkey: "v26", actor: "v26" }} actorPlayerId="actor" actorCopiedRole="v26" actorCopyNoticeNight={1}
      players={[{ id: "monkey", name: "Monkey", seat_position: 0 }, { id: "actor", name: "Actor", seat_position: 1 }]}
      onPhoneToggle={onPhoneToggle} />);
    const eyes = getAllByRole("button", { name: getRoleLabel("v26", "pt") });
    expect(eyes).toHaveLength(2);
    eyes.forEach((eye) => { expect(eye.querySelector("img")?.getAttribute("src")).toContain("inspect.webp"); fireEvent.click(eye); });
    expect(onPhoneToggle).toHaveBeenCalledWith(PHONE_MODE.MONKEY_TAMER_REVEAL, expect.any(String), "monkey", expect.any(Number));
    expect(onPhoneToggle).toHaveBeenCalledWith(PHONE_MODE.MONKEY_TAMER_REVEAL, expect.any(String), "actor", expect.any(Number));
    expect(container.querySelector(phoneModeSelector(PHONE_MODE.MONKEY_TAMER_REVEAL))).not.toBeInTheDocument();
  });
  it("opens Witch and allies modes without marking either line completed", () => {
    const onPhoneToggle = vi.fn();
    const onLineCompletedChange = vi.fn();
    const { container } = render(<NightScript {...baseProps} onPhoneToggle={onPhoneToggle} onLineCompletedChange={onLineCompletedChange} />);
    const phoneButtons = container.querySelectorAll("button[data-phone-control]");
    phoneButtons.forEach((button) => {
      expect(button).toHaveClass("h-6", "w-6");
      expect(button.closest("[data-script-actions]")).toBeInTheDocument();
      fireEvent.click(button);
    });
    expect(container.querySelector(`${phoneModeSelector(PHONE_MODE.WEREWOLF_ALLIES)} img`)?.getAttribute("src")).toContain("evil_being.webp");
    expect(container.querySelector(`${phoneModeSelector(PHONE_MODE.EVIL_WITCH_POISON)} img`)?.getAttribute("src")).toContain("poisoned.webp");
    expect(onPhoneToggle).toHaveBeenCalledWith(PHONE_MODE.WEREWOLF_ALLIES, expect.any(String), null, null);
    expect(onPhoneToggle).toHaveBeenCalledWith(PHONE_MODE.EVIL_WITCH_POISON, expect.any(String), "witch", expect.anything());
    expect(onLineCompletedChange).not.toHaveBeenCalled();
  });

  it("gives a copied Witch line its own phone source for Actor, Dog, Drunkard, and Mime", () => {
    const onPhoneToggle = vi.fn();
    const { container } = render(<NightScript {...baseProps}
      activeRoles={new Set(["e02", "a01", "a02", "a03", "a04"])}
      roleAssignments={{ witch: "e02", actor: "e02", drunkard: "e02", dog: "a02", mime: "a03" }}
      baseRoleAssignments={{ witch: "e02", actor: "a04", drunkard: "a01", dog: "a02", mime: "a03" }}
      abilityRoleAssignments={{ witch: "e02", actor: "e02", drunkard: "e02", dog: "e02", mime: "e02" }}
      players={["witch", "actor", "drunkard", "dog", "mime"].map((id, index) => ({ id, name: id, seat_position: index }))}
      actorPlayerId="actor" actorCopiedRole="e02" actorCopyNoticeNight={1}
      dogWolfPlayerIds={["dog"]} dogWolfStates={{ dog: createDogWolfState("witch") }}
      mimePlayerId="mime" mimeMechanicalRole="e02"
      onPhoneToggle={onPhoneToggle}
    />);
    container.querySelectorAll("button[data-phone-control]").forEach((button) => fireEvent.click(button));
    for (const id of ["witch", "actor", "drunkard", "dog", "mime"]) {
      expect(onPhoneToggle).toHaveBeenCalledWith(PHONE_MODE.EVIL_WITCH_POISON, expect.any(String), id, expect.anything());
    }
  });

  it("gives the Mime a Shaman phone action even when the original Shaman has used both charges", () => {
    const onPhoneToggle = vi.fn();
    const { container } = render(<NightScript {...baseProps}
      activeRoles={new Set(["e03", "a03"])} roleAssignments={{ shaman: "e03", mime: "a03" }}
      players={[{ id: "shaman", name: "Shaman", seat_position: 0 }, { id: "mime", name: "Mime", seat_position: 1 }]}
      shamanCharges={2} mimePlayerId="mime" mimeMechanicalRole="e03"
      conditionKeys={{ hasRedXPlayers: true }} onPhoneToggle={onPhoneToggle}
    />);
    container.querySelectorAll("button[data-phone-control]").forEach((button) => fireEvent.click(button));
    expect(container.querySelector(`${phoneModeSelector(PHONE_MODE.SHAMAN_SAVE)} img`)?.getAttribute("src")).toContain("ghost_resurrect.webp");
    expect(onPhoneToggle).toHaveBeenCalledWith(PHONE_MODE.SHAMAN_SAVE, expect.any(String), "mime", expect.anything());
    expect(onPhoneToggle).not.toHaveBeenCalledWith(PHONE_MODE.SHAMAN_SAVE, expect.any(String), "shaman", expect.anything());
  });

  it("uses the assassinate artwork icon for the pack hunt action", () => {
    const { container } = render(<NightScript {...baseProps}
      activeRoles={new Set(["e01"])}
      roleAssignments={{ wolf: "e01" }}
      players={[{ id: "wolf", name: "Wolf", seat_position: 0 }]}
      onPhoneToggle={vi.fn()}
    />);

    expect(container.querySelector(`${phoneModeSelector(PHONE_MODE.WEREWOLF_HUNT)} img`)?.getAttribute("src")).toContain("assassinate.webp");
  });

  it("uses the soldier artwork icon for the Captain", () => {
    const { container } = render(<NightScript {...baseProps}
      activeRoles={new Set(["v09"])}
      roleAssignments={{ captain: "v09" }}
      players={[{ id: "captain", name: "Captain", seat_position: 0 }]}
      onPhoneToggle={vi.fn()}
    />);

    const control = container.querySelector(phoneModeSelector(PHONE_MODE.CAPTAIN_APPOINT_SOLDIER));
    expect(control?.querySelector("img")?.getAttribute("src")).toContain("soldier.webp");
    expect(control?.querySelector(".lucide-rotate-ccw")).not.toBeInTheDocument();
  });
});

describe("NightScript progress", () => {
  it("does not replay a historical auto-complete event after remounting", async () => {
    const onLineCompletedChange = vi.fn();
    const { rerender } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          autoCompleteRole="e02"
          autoCompleteVersion={4}
          onLineCompletedChange={onLineCompletedChange}
        />
      </LanguageContext.Provider>,
    );

    expect(onLineCompletedChange).not.toHaveBeenCalled();

    rerender(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          autoCompleteRole="e02"
          autoCompleteVersion={5}
          onLineCompletedChange={onLineCompletedChange}
        />
      </LanguageContext.Provider>,
    );

    await waitFor(() => expect(onLineCompletedChange).toHaveBeenCalledTimes(1));
  });

  it("completes both owner and Dog lines when they perform one shared action", async () => {
    const onLineCompletedChange = vi.fn();
    const props = {
      ...baseProps,
      activeRoles: new Set(["e02" as const, "a02" as const]),
      roleAssignments: { owner: "e02" as const, dog: "a02" as const },
      baseRoleAssignments: { owner: "e02" as const, dog: "a02" as const },
      abilityRoleAssignments: { owner: "e02" as const, dog: "e02" as const },
      dogWolfPlayerIds: ["dog"],
      dogWolfStates: { dog: createDogWolfState("owner") },
      players: [
        { id: "owner", name: "Owner", seat_position: 0 },
        { id: "dog", name: "Dog", seat_position: 1 },
      ],
      autoCompleteRole: "e02" as const,
      autoCompleteSourcePlayerIds: ["owner", "dog"],
      onLineCompletedChange,
    };
    const { rerender } = render(
      <LanguageContext.Provider value="pt">
        <NightScript {...props} autoCompleteVersion={1} />
      </LanguageContext.Provider>,
    );

    rerender(
      <LanguageContext.Provider value="pt">
        <NightScript {...props} autoCompleteVersion={2} />
      </LanguageContext.Provider>,
    );

    await waitFor(() => expect(onLineCompletedChange).toHaveBeenCalledTimes(2));
    expect(onLineCompletedChange.mock.calls.map(([key]) => key)).toEqual(expect.arrayContaining([
      expect.stringContaining(":normal:"),
      expect.stringContaining(":dog:dog"),
    ]));
  });
});

describe("NightScript conditional behavior", () => {
  it("uses the visible Alert status for the Bunny Tamer's neighbors", () => {
    const props = { ...baseProps,
      activeRoles: new Set(["v05" as const, "v01" as const]),
      roleAssignments: { tamer: "v05" as const, left: "v01" as const, right: "v01" as const },
      players: ["tamer", "left", "right"].map((id, seat_position) => ({ id, name: id, seat_position })),
      playerEffects: { left: new Set(["alert"]) },
    };
    const { container, rerender } = render(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
    expect(container.textContent).toContain("The Bunny Tamer heard the frightened Bunnies tonight.");
    rerender(<LanguageContext.Provider value="en"><NightScript {...props} playerEffects={{}} /></LanguageContext.Provider>);
    expect(container.textContent).toContain("The Bunny Tamer heard nothing tonight.");
  });

  it("shares the Dog's Boy accusation with the living original Boy", () => {
    const props = { ...baseProps,
      activeRoles: new Set(["v22" as const, "a02" as const, "e01" as const]),
      roleAssignments: { boy: "v22" as const, dog: "a02" as const, wolf: "e01" as const },
      abilityRoleAssignments: { boy: "v22" as const, dog: "v22" as const, wolf: "e01" as const },
      objectiveRoleAssignments: { boy: "v22" as const, dog: "a02" as const, wolf: "e01" as const },
      dogWolfPlayerIds: ["dog"], dogWolfStates: { dog: createDogWolfState("boy") },
      players: ["boy", "dog", "wolf"].map((id, seat_position) => ({ id, name: id, seat_position })),
      playerEffects: { wolf: new Set(["accused_next_dog"]) },
    };
    const { container } = render(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
    expect(container.textContent?.match(/wolf: YES/g)).toHaveLength(2);
  });
  it("shows an eye action on the Mime script line", () => {
    const onMimeReveal = vi.fn();
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["a03" as const])}
          roleAssignments={{ mime: "a03" as const }}
          players={[{ id: "mime", name: "Mime", seat_position: 0 }]}
          onMimeReveal={onMimeReveal}
        />
      </LanguageContext.Provider>,
    );

    for (const button of Array.from(container.querySelectorAll("button"))) {
      fireEvent.click(button);
    }

    expect(onMimeReveal).toHaveBeenCalledWith("mime");
  });

  it("replaces the Mime reveal line with the copied role line after a copy is active", () => {
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["a03" as const, "e02" as const, "v25" as const, "e03" as const])}
          roleAssignments={{ mime: "a03" as const, witch: "e02" as const, priest: "v25" as const, shaman: "e03" as const }}
          players={[
            { id: "mime", name: "Mime", seat_position: 0 },
            { id: "witch", name: "Witch", seat_position: 1 },
            { id: "priest", name: "Priest", seat_position: 2 },
            { id: "shaman", name: "Shaman", seat_position: 3 },
          ]}
          permanentlyDead={new Set(["witch"])}
          mimePlayerId="mime"
          mimeMechanicalRole="e02"
          conditionKeys={{ hasRedXPlayers: true }}
        />
      </LanguageContext.Provider>,
    );

    const text = container.textContent ?? "";
    const priestIndex = text.indexOf("O Padre acorda");
    const mimeCopyIndex = text.indexOf("(A Bruxa Malvada acorda");
    const shamanIndex = text.indexOf("O Chaman acorda");
    expect(text).not.toContain("O Mimo acorda");
    expect(mimeCopyIndex).toBeGreaterThan(priestIndex);
    expect(mimeCopyIndex).toBeLessThan(shamanIndex);
    expect(container.querySelector('img[alt="Mimo"]')).toBeTruthy();
  });

  it("keeps the Mime copied line available without changing the Mime's real role", () => {
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["a03" as const, "e02" as const])}
          roleAssignments={{ mime: "a03" as const, witch: "e02" as const }}
          players={[
            { id: "mime", name: "Mime", seat_position: 0 },
            { id: "witch", name: "Witch", seat_position: 1 },
          ]}
          permanentlyDead={new Set(["witch"])}
          mimePlayerId="mime"
          mimeMechanicalRole="e02"
        />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).not.toContain("O Mimo acorda");
    expect(container.textContent).toContain("(A Bruxa Malvada acorda");
  });

  it("creates a draggable copied Mime line for Paranoid even though Paranoid has no normal script line", () => {
    const dataTransfer = { setData: vi.fn(), effectAllowed: "" };
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["a03" as const, "v10" as const])}
          roleAssignments={{ mime: "a03" as const, paranoid: "v10" as const }}
          players={[
            { id: "mime", name: "Mime", seat_position: 0 },
            { id: "paranoid", name: "Paranoid", seat_position: 1 },
            { id: "target", name: "Target", seat_position: 2 },
          ]}
          mimePlayerId="mime"
          mimeMechanicalRole="v10"
        />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).not.toContain("O Mimo acorda");
    expect(container.textContent).toContain("(O Paranoico acorda");
    expect(container.querySelector('img[alt="Mimo"]')).toBeTruthy();

    const draggableLine = Array.from(container.querySelectorAll('[draggable="true"]'))
      .find((element) => element.textContent?.includes("Paranoico")) as HTMLElement;
    expect(draggableLine).toBeTruthy();
    fireEvent.dragStart(draggableLine, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith("action", "role-v10");
    expect(dataTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", "mime");
  });

  it("creates a draggable copied Mime line for Angel even though Angel has no GM script line", () => {
    const dataTransfer = { setData: vi.fn(), effectAllowed: "" };
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["a03" as const, "v18" as const])}
          roleAssignments={{ mime: "a03" as const, angel: "v18" as const, ghost: "v02" as const }}
          players={[
            { id: "mime", name: "Mime", seat_position: 0 },
            { id: "angel", name: "Angel", seat_position: 1 },
            { id: "ghost", name: "Ghost", seat_position: 2 },
          ]}
          permanentlyDead={new Set(["ghost"])}
          mimePlayerId="mime"
          mimeMechanicalRole="v18"
        />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).not.toContain("O Mimo acorda");
    expect(container.textContent).toContain("(O Anjo acorda");
    expect(container.querySelector('img[alt="Mimo"]')).toBeTruthy();

    const draggableLine = Array.from(container.querySelectorAll('[draggable="true"]'))
      .find((element) => element.textContent?.includes("Anjo")) as HTMLElement;
    expect(draggableLine).toBeTruthy();
    fireEvent.dragStart(draggableLine, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith("action", "role-v18");
    expect(dataTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", "mime");
  });

  it("lets a Mime copying a base Werewolf drag-kill even when the pack is blocked", () => {
    const dataTransfer = { setData: vi.fn(), effectAllowed: "" };
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["a03" as const, "e01" as const])}
          roleAssignments={{ mime: "a03" as const, wolf: "e01" as const }}
          players={[
            { id: "mime", name: "Mime", seat_position: 0 },
            { id: "wolf", name: "Wolf", seat_position: 1 },
          ]}
          mimePlayerId="mime"
          mimeMechanicalRole="e01"
          conditionKeys={{ astronomerBlocksWerewolvesTonight: true }}
        />
      </LanguageContext.Provider>,
    );

    const draggableLine = Array.from(container.querySelectorAll<HTMLElement>('[draggable="true"]'))
      .find((line) => line.querySelector('img[alt="Mimo"]'))!;
    expect(draggableLine).toBeTruthy();
    fireEvent.dragStart(draggableLine, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith("action", "kill");
    expect(dataTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", "mime");
  });

  it("renders a distinct intoxicated Drunkard line that keeps the Drunkard as its source", () => {
    const dataTransfer = { setData: vi.fn(), effectAllowed: "" };
    const props = {
      ...baseProps,
      activeRoles: new Set(["v16" as const]),
      roleAssignments: { drunkard: "v16" as const },
      baseRoleAssignments: { drunkard: "a01" as const },
      players: [{ id: "drunkard", name: "Drunkard", seat_position: 0 }],
    };
    const { container, rerender } = render(
      <LanguageContext.Provider value="pt">
        <NightScript {...props} />
      </LanguageContext.Provider>,
    );

    const line = container.querySelector('[draggable="true"]') as HTMLElement;
    expect(line).toBeTruthy();
    expect(line.querySelector('img[alt="Bêbado"]')).toBeTruthy();
    expect(line.firstElementChild?.className).toContain("gm-script-poisoned");
    fireEvent.dragStart(line, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", "drunkard");

    rerender(
      <LanguageContext.Provider value="pt">
        <NightScript {...props} poisonedPlayerId="drunkard" />
      </LanguageContext.Provider>,
    );
    expect(container.querySelector('[draggable="true"]')?.firstElementChild?.className).not.toContain("gm-script-poisoned");
  });

  it("inverts Bear Tamer information for the Drunkard and restores truth when poisoned", () => {
    const props = {
      ...baseProps,
      activeRoles: new Set(["v02" as const, "l01" as const]),
      roleAssignments: { drunkard: "v02" as const, left: "l01" as const, right: "l01" as const },
      baseRoleAssignments: { drunkard: "a01" as const, left: "l01" as const, right: "l01" as const },
      players: [
        { id: "drunkard", name: "Drunkard", seat_position: 0 },
        { id: "left", name: "Left", seat_position: 1 },
        { id: "right", name: "Right", seat_position: 2 },
      ],
    };
    const { container, rerender } = render(
      <LanguageContext.Provider value="pt">
        <NightScript {...props} />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).toContain("O Urso rosna.");
    expect(container.textContent).not.toContain("O Urso não rosna.");

    rerender(
      <LanguageContext.Provider value="pt">
        <NightScript {...props} poisonedPlayerId="drunkard" />
      </LanguageContext.Provider>,
    );
    expect(container.textContent).toContain("O Urso não rosna.");
  });

  it("confuses the Raven only for living Evil illusions and the Bunnies when their tamer is the Illusion", () => {
    const common = {
      ...baseProps,
      players: [
        { id: "tamer", name: "Tamer", seat_position: 0 },
        { id: "villager", name: "Villager", seat_position: 1 },
        { id: "other", name: "Other", seat_position: 2 },
      ],
      illusionPlayerIds: new Set(["villager"]),
    };
    const { container, rerender } = render(
      <LanguageContext.Provider value="en">
        <NightScript {...common} activeRoles={new Set(["v03", "v01"])}
          roleAssignments={{ tamer: "v03", villager: "v01", other: "v01" }} />
      </LanguageContext.Provider>,
    );
    expect(container.textContent).not.toContain("The Raven is confused.");
    expect(container.textContent).not.toContain("or the Raven is confused");
    rerender(<LanguageContext.Provider value="en"><NightScript {...common} activeRoles={new Set(["v03", "e01"])}
      roleAssignments={{ tamer: "v03", villager: "e01", other: "v01" }} poisonedPlayerIds={new Set(["tamer"])} /></LanguageContext.Provider>);
    expect(container.textContent).toContain("The Raven is confused.");

    rerender(
      <LanguageContext.Provider value="en">
        <NightScript {...common} activeRoles={new Set(["v05", "v01"])}
          roleAssignments={{ tamer: "v05", villager: "v01", other: "v01" }}
          illusionPlayerIds={new Set(["tamer"])} />
      </LanguageContext.Provider>,
    );
    expect(container.textContent).toContain("The Bunnies were confused tonight.");
  });

  it("shows the v12 line only while a poisoned character exists", () => {
    const props = {
      ...baseProps,
      activeRoles: new Set(["v12" as const]),
      roleAssignments: { gypsy: "v12" as const },
      players: [{ id: "gypsy", name: "Gypsy", seat_position: 0 }],
    };
    const { container, rerender } = render(
      <LanguageContext.Provider value="pt">
        <NightScript {...props} conditionKeys={{ poisonedCharacterPresent: false }} />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).not.toContain("indica 3 vizinhos");

    rerender(
      <LanguageContext.Provider value="pt">
        <NightScript {...props} conditionKeys={{ poisonedCharacterPresent: true }} />
      </LanguageContext.Provider>,
    );
    expect(container.textContent).toContain("indica 3 vizinhos");
  });

  it("writes the Boy's YES, NO, and ILLUSION answers into the script line and reverses ordinary answers when poisoned", () => {
    const props = {
      ...baseProps,
      activeRoles: new Set(["v22" as const, "e01" as const, "v01" as const]),
      roleAssignments: { boy: "v22" as const, wolf: "e01" as const, villager: "v01" as const, illusion: "v01" as const },
      abilityRoleAssignments: { boy: "v22" as const, wolf: "e01" as const, villager: "v01" as const, illusion: "v01" as const },
      objectiveRoleAssignments: { boy: "v22" as const, wolf: "e01" as const, villager: "v01" as const, illusion: "v01" as const },
      players: [
        { id: "boy", name: "Boy", seat_position: 0 },
        { id: "wolf", name: "Wolf", seat_position: 1 },
        { id: "villager", name: "Villager", seat_position: 2 },
        { id: "illusion", name: "Hidden", seat_position: 3 },
        { id: "historical", name: "Old target", seat_position: 4 },
      ],
      playerEffects: {
        wolf: new Set(["accused_next"]), villager: new Set(["accused_next"]), illusion: new Set(["accused_next"]),
        historical: new Set(["accused"]),
      },
      illusionPlayerIds: new Set(["illusion"]),
    };
    const { container, rerender } = render(
      <LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>,
    );
    expect(container.textContent).toContain("Wolf: YES, Villager: NO, Hidden: NO");
    expect(container.textContent).not.toContain("Old target:");

    rerender(<LanguageContext.Provider value="en"><NightScript {...props}
      poisonedPlayerId="boy" poisonedPlayerIds={new Set(["boy"])} /></LanguageContext.Provider>);
    expect(container.textContent).toContain("Wolf: NO, Villager: YES, Hidden: NO");
  });

  it("shows (Were)wolf Tamer (m06) and non-wolf-disguised Disguiser (m10) as innocent to the Boy", () => {
    const props = {
      ...baseProps,
      activeRoles: new Set(["v22" as const, "m06" as const, "m10" as const, "v01" as const]),
      roleAssignments: { boy: "v22" as const, tamer: "m06" as const, disg: "m10" as const, vill: "v01" as const },
      abilityRoleAssignments: { boy: "v22" as const, tamer: "m06" as const, disg: "m10" as const, vill: "v01" as const },
      objectiveRoleAssignments: { boy: "v22" as const, tamer: "m06" as const, disg: "m10" as const, vill: "v01" as const },
      players: [
        { id: "boy", name: "Boy", seat_position: 0 },
        { id: "tamer", name: "Tamer", seat_position: 1 },
        { id: "disg", name: "Disg", seat_position: 2 },
        { id: "vill", name: "Vill", seat_position: 3 },
      ],
      playerEffects: { tamer: new Set(["accused_next"]), disg: new Set(["accused_next"]) },
    };
    const { container, rerender } = render(
      <LanguageContext.Provider value="en"><NightScript {...props} disguisedRolesByPlayer={{ disg: "v01" }} /></LanguageContext.Provider>,
    );
    expect(container.textContent).toContain("Tamer: NO, Disg: NO");

    // Poisoned Boy reverses both wrong/disguised innocent reads to YES.
    rerender(<LanguageContext.Provider value="en"><NightScript {...props} disguisedRolesByPlayer={{ disg: "v01" }}
      poisonedPlayerId="boy" poisonedPlayerIds={new Set(["boy"])} /></LanguageContext.Provider>);
    expect(container.textContent).toContain("Tamer: YES, Disg: YES");

    // Werewolf disguise or undisguised m10 shows YES to healthy Boy; Illusion overrides m06 to innocent NO.
    rerender(<LanguageContext.Provider value="en"><NightScript {...props} disguisedRolesByPlayer={{ disg: "e01" }}
      illusionPlayerId="tamer" illusionPlayerIds={new Set(["tamer"])} /></LanguageContext.Provider>);
    expect(container.textContent).toContain("Tamer: NO, Disg: YES");

    rerender(<LanguageContext.Provider value="en"><NightScript {...props} /></LanguageContext.Provider>);
    expect(container.textContent).toContain("Tamer: NO, Disg: YES");
  });

  it("makes only Cupid's first-night line draggable", () => {
    const cupidProps = {
      ...baseProps,
      activeRoles: new Set(["s01" as const]),
      roleAssignments: { cupid: "s01" as const },
      players: [{ id: "cupid", name: "Cupid", seat_position: 0 }],
      conditionKeys: { cupidHasCharges: true },
    };
    const { container, rerender } = render(
      <LanguageContext.Provider value="pt">
        <NightScript {...cupidProps} nightNumber={1} />
      </LanguageContext.Provider>,
    );

    const draggableText = () => Array.from(container.querySelectorAll('[draggable="true"]'))
      .map((element) => element.textContent || "");
    expect(draggableText().some((text) => text.includes("escolhe dois jogadores"))).toBe(true);

    rerender(
      <LanguageContext.Provider value="pt">
        <NightScript {...cupidProps} nightNumber={2} />
      </LanguageContext.Provider>,
    );
    expect(container.textContent).toContain("decide com o polegar");
    expect(draggableText().some((text) => text.includes("decide com o polegar"))).toBe(false);
  });

  it("changes the White Werewolf instruction when no other werewolf remains", () => {
    const whiteWolfProps = {
      ...baseProps,
      activeRoles: new Set(["s02" as const]),
      roleAssignments: { white: "s02" as const },
      players: [{ id: "white", name: "White Wolf", seat_position: 0 }],
      nightNumber: 3,
    };
    const { container, rerender } = render(
      <LanguageContext.Provider value="pt">
        <NightScript {...whiteWolfProps} conditionKeys={{ whitewolfNight: true, whitewolfSolo: true }} />
      </LanguageContext.Provider>,
    );
    expect(container.textContent).toContain("escolhe mais um jogador");

    rerender(
      <LanguageContext.Provider value="pt">
        <NightScript {...whiteWolfProps} conditionKeys={{ whitewolfNight: true, whitewolfSolo: false }} />
      </LanguageContext.Provider>,
    );
    expect(container.textContent).toContain("escolhe um Lobisomem vivo para assassinar");
  });
});

describe("NightScript Actor copy", () => {
  it("lets Actor inherit the hidden Drunkard replacement and poison inversion", () => {
    const dataTransfer = { setData: vi.fn(), effectAllowed: "" };
    const props = {
      ...baseProps,
      activeRoles: new Set(["v16" as const]),
      roleAssignments: { actor: "v16" as const, drunkard: "v16" as const },
      baseRoleAssignments: { actor: "a04" as const, drunkard: "a01" as const },
      permanentlyDead: new Set(["drunkard"]),
      players: [
        { id: "actor", name: "Actor", seat_position: 0 },
        { id: "drunkard", name: "Drunkard", seat_position: 1 },
      ],
      actorPlayerId: "actor",
      actorCopiedRole: "a01" as const,
    };
    const { container, rerender } = render(
      <LanguageContext.Provider value="pt">
        <NightScript {...props} />
      </LanguageContext.Provider>,
    );

    const line = container.querySelector('[draggable="true"]') as HTMLElement;
    expect(line.textContent).toContain("Ator");
    expect(line.textContent).not.toContain("Sonâmbulo");
    expect(line.querySelector('img[alt="Bêbado"]')).toBeTruthy();
    expect(line.firstElementChild?.className).toContain("gm-script-poisoned");
    fireEvent.dragStart(line, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", "actor");

    rerender(
      <LanguageContext.Provider value="pt">
        <NightScript {...props} poisonedPlayerId="actor" />
      </LanguageContext.Provider>,
    );
    expect(container.querySelector('[draggable="true"]')?.firstElementChild?.className).not.toContain("gm-script-poisoned");
  });

  it("uses Actor's fresh Fox state when the copied Drunkard was the Fox Tamer", () => {
    const onActorPowerStateChange = vi.fn();
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["v04"])}
          roleAssignments={{ actor: "v04", drunkard: "v04" }}
          baseRoleAssignments={{ actor: "a04", drunkard: "a01" }}
          permanentlyDead={new Set(["drunkard"])}
          players={[
            { id: "actor", name: "Actor", seat_position: 0 },
            { id: "drunkard", name: "Drunkard", seat_position: 1 },
          ]}
          actorPlayerId="actor"
          actorCopiedRole="a01"
          actorPowerState={{ ...EMPTY_POWER_STATE, foxDisabled: false }}
          onActorPowerStateChange={onActorPowerStateChange}
          foxDisabled
        />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).toContain("Ator");
    expect(container.textContent).not.toContain("Domador da Raposa");
    const foxCheckbox = Array.from(container.querySelectorAll('button[role="checkbox"]'))
      .find((checkbox) => !checkbox.hasAttribute("data-line-checkbox"));
    expect(foxCheckbox).toHaveAccessibleName(getTranslation("pt").ui.powerExhausted);
    expect(foxCheckbox).toHaveAttribute("title", getTranslation("pt").ui.powerExhausted);
    expect(container.textContent).not.toContain(getTranslation("pt").ui.powerExhausted);
    fireEvent.click(foxCheckbox!);
    expect(onActorPowerStateChange).toHaveBeenCalledWith(expect.objectContaining({ foxDisabled: true }));
  });

  it("shows Actor in place of a copied role and keeps a separate line when that role is also in play", () => {
    const actorProps = {
      ...baseProps,
      activeRoles: new Set(["e02" as const]),
      roleAssignments: { actor: "e02" as const, witch: "e02" as const },
      baseRoleAssignments: { actor: "a04" as const, witch: "e02" as const },
      players: [
        { id: "actor", name: "Actor", seat_position: 0 },
        { id: "witch", name: "Witch", seat_position: 1 },
      ],
      actorPlayerId: "actor",
      actorCopiedRole: "e02" as const,
    };
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript {...actorProps} />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).toContain("Bruxa Malvada");
    expect(container.textContent).toContain("Ator");
  });

  it("adds Actor to the shared werewolf wake-up line", () => {
    const actorProps = {
      ...baseProps,
      activeRoles: new Set(["e01" as const, "m01" as const]),
      roleAssignments: { wolf: "e01" as const, actor: "m01" as const },
      baseRoleAssignments: { wolf: "e01" as const, actor: "a04" as const },
      players: [
        { id: "wolf", name: "Wolf", seat_position: 0 },
        { id: "actor", name: "Actor", seat_position: 1 },
      ],
      actorPlayerId: "actor",
      actorCopiedRole: "m01" as const,
      conditionKeys: { bigBadWolfHasCharges: true },
    };
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript {...actorProps} />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).toContain("Lobisomens (+ Ator)");
  });

  it("does not keep a second script line for the dead Idol", () => {
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["e02"])}
          roleAssignments={{ actor: "e02", idol: "e02" }}
          baseRoleAssignments={{ actor: "a04", idol: "e02" }}
          permanentlyDead={new Set(["idol"])}
          players={[
            { id: "actor", name: "Actor", seat_position: 0 },
            { id: "idol", name: "Idol", seat_position: 1 },
          ]}
          actorPlayerId="actor"
          actorCopiedRole="e02"
        />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).toContain("Ator");
    expect(container.textContent).not.toContain("Bruxa Malvada");
  });

  it("keeps the prophetic Idol as the owner of their final role action", () => {
    const idolTransfer = { setData: vi.fn(), effectAllowed: "" };
    const actorTransfer = { setData: vi.fn(), effectAllowed: "" };
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          nightNumber={4}
          activeRoles={new Set(["e02"])}
          roleAssignments={{ actor: "e02", idol: "e02" }}
          baseRoleAssignments={{ actor: "a04", idol: "e02" }}
          permanentlyDead={new Set(["idol"])}
          players={[
            { id: "actor", name: "Actor", seat_position: 0 },
            { id: "idol", name: "Idol", seat_position: 1 },
          ]}
          actorPlayerId="actor"
          actorCopiedRole="e02"
          prophecyGhostPlayerIds={new Set(["idol"])}
        />
      </LanguageContext.Provider>,
    );

    const lines = Array.from(container.querySelectorAll('[draggable="true"]'));
    const idolLine = lines.find((line) => line.textContent?.includes("Bruxa Malvada"));
    const actorLine = lines.find((line) => line.textContent?.includes("Ator"));
    fireEvent.dragStart(idolLine!, { dataTransfer: idolTransfer });
    fireEvent.dragStart(actorLine!, { dataTransfer: actorTransfer });

    expect(idolTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", "idol");
    expect(actorTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", "actor");
  });

  it("keeps the dead Hunter as owner of the pending ghost kill and separately calls Actor for the card change", () => {
    const dataTransfer = { setData: vi.fn(), effectAllowed: "" };
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["v08"])}
          roleAssignments={{ actor: "v08", hunter: "v08" }}
          baseRoleAssignments={{ actor: "a04", hunter: "v08" }}
          permanentlyDead={new Set(["hunter"])}
          lastNightDeadPlayerIds={["hunter"]}
          players={[
            { id: "actor", name: "Actor", seat_position: 0 },
            { id: "hunter", name: "Hunter", seat_position: 1 },
          ]}
          actorPlayerId="actor"
          actorCopiedRole="v08"
          actorCopyNoticeNight={2}
          conditionKeys={{ hunterDied: true }}
          deathTriggeredSourcePlayerIds={{ hunterDied: ["hunter"] }}
        />
      </LanguageContext.Provider>,
    );

    const ghostLine = Array.from(container.querySelectorAll('[draggable="true"]'))
      .find((element) => element.textContent?.includes("Fantasma"));
    expect(ghostLine?.textContent).toContain("Caçador");
    expect(container.textContent).toContain("papel ao qual irá responder");
    fireEvent.dragStart(ghostLine!, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", "hunter");
  });

  it("keeps Actor's copied Hunter ghost action after Actor dies", () => {
    const onScriptLinesChange = vi.fn();
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["v08"])}
          roleAssignments={{ actor: "v08", hunter: "v08" }}
          baseRoleAssignments={{ actor: "a04", hunter: "v08" }}
          permanentlyDead={new Set(["actor", "hunter"])}
          lastNightDeadPlayerIds={["actor"]}
          players={[
            { id: "actor", name: "Actor", seat_position: 0 },
            { id: "hunter", name: "Hunter", seat_position: 1 },
          ]}
          actorPlayerId="actor"
          actorCopiedRole="v08"
          conditionKeys={{ hunterDied: true }}
          deathTriggeredSourcePlayerIds={{ hunterDied: ["actor"] }}
          onScriptLinesChange={onScriptLinesChange}
        />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).toContain("Fantasma do Ator");
    expect(onScriptLinesChange).toHaveBeenLastCalledWith(expect.arrayContaining([
      expect.objectContaining({ participantIds: ["actor"], countsAsAction: true }),
    ]));
  });

  it("calls a dead Actor as the copied role on the prophecy night", () => {
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          nightNumber={4}
          roleAssignments={{ actor: "e02", idol: "v03" }}
          baseRoleAssignments={{ actor: "a04", idol: "v03" }}
          permanentlyDead={new Set(["actor", "idol"])}
          players={[
            { id: "actor", name: "Actor", seat_position: 0 },
            { id: "idol", name: "Idol", seat_position: 1 },
          ]}
          actorPlayerId="actor"
          actorCopiedRole="e02"
          prophecyGhostPlayerIds={new Set(["actor"])}
        />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).toContain("Ator");
    expect(container.textContent).not.toContain("Bruxa Malvada");
  });

  it("tracks the dead Soldier as owner of the analogous ghost kill", () => {
    const dataTransfer = { setData: vi.fn(), effectAllowed: "" };
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          conditionKeys={{ soldierDied: true }}
          deathTriggeredSourcePlayerIds={{ soldierDied: ["soldier"] }}
        />
      </LanguageContext.Provider>,
    );
    const ghostLine = Array.from(container.querySelectorAll('[draggable="true"]'))
      .find((element) => element.textContent?.includes("Soldado"));
    fireEvent.dragStart(ghostLine!, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", "soldier");
  });
});

describe("NightScript Bone Collector copy", () => {
  it("opens an eligible Night 2 Vigilante without requiring earlier script checkboxes", () => {
    const toggle = vi.fn();
    const { container } = render(<LanguageContext.Provider value="en"><NightScript {...baseProps}
      activeRoles={new Set(["e02", "v32"])} roleAssignments={{ witch: "e02", vigilante: "v32" }}
      players={[{ id: "witch", name: "Witch", seat_position: 0 }, { id: "vigilante", name: "Vigilante", seat_position: 1 }]}
      conditionKeys={{ vigilanteEligible: true, vigilanteCanAct: true }} onPhoneToggle={toggle} /></LanguageContext.Provider>);
    const button = container.querySelector<HTMLButtonElement>('[data-phone-mode="vigilante-assassination"]')!;
    expect(button).not.toBeDisabled();
    expect(button.querySelector("img")?.getAttribute("src")).toContain("assassinate.webp");
    fireEvent.click(button);
    expect(toggle).toHaveBeenCalledWith(PHONE_MODE.VIGILANTE_ASSASSINATION, expect.any(String), "vigilante", expect.any(Number));
  });

  it("preserves only completed Vigilante calls after a copied source produces a death", () => {
    const changed = vi.fn();
    const props = { ...baseProps, roleAssignments: { source: "v32" as const, mime: "a03" as const },
      baseRoleAssignments: { source: "v32" as const, mime: "a03" as const }, abilityRoleAssignments: { source: "v32" as const, mime: "v32" as const },
      players: [{ id: "source", name: "Vigilante", seat_position: 0 }, { id: "mime", name: "Mime", seat_position: 1 }],
      mimeMechanicalRole: "v32" as const, mimePlayerId: "mime", onScriptLinesChange: changed, onPhoneToggle: vi.fn() };
    const content = (canAct: boolean, completedLineKeys = new Set<string>()) => <LanguageContext.Provider value="en">
      <NightScript {...props} completedLineKeys={completedLineKeys} conditionKeys={{ vigilanteEligible: true, vigilanteCanAct: canAct }} />
    </LanguageContext.Provider>;
    const { container, rerender } = render(content(true));
    const lines = changed.mock.lastCall![0] as Array<{ key: string; sourcePlayerId?: string }>;
    const mimeKey = lines.find(line => line.sourcePlayerId === "mime")!.key;
    expect(container.querySelectorAll(phoneModeSelector(PHONE_MODE.VIGILANTE_ASSASSINATION))).toHaveLength(2);
    rerender(content(false, new Set([mimeKey])));
    expect(container.querySelectorAll(phoneModeSelector(PHONE_MODE.VIGILANTE_ASSASSINATION))).toHaveLength(1);
    expect(changed.mock.lastCall![0].some((line: { sourcePlayerId?: string }) => line.sourcePlayerId === "source")).toBe(false);
    expect(container.querySelector('[data-line-checkbox][aria-checked=true]')).not.toBeNull();
  });

  it("keeps ordinary Vigilante calls after separate Collector actions and preserves the Mime position", () => {
    const onScriptLinesChange = vi.fn();
    render(<LanguageContext.Provider value="en"><NightScript {...baseProps}
      roleAssignments={{ source: "v32", collector: "t05", mime: "a03", wolf: "e01" }}
      baseRoleAssignments={{ source: "v32", collector: "t05", mime: "a03", wolf: "e01" }}
      abilityRoleAssignments={{ source: "v32", collector: "v11", mime: "v32", wolf: "e01" }}
      players={[{ id: "source", name: "Vigilante", seat_position: 0 }, { id: "collector", name: "Collector", seat_position: 1 },
        { id: "mime", name: "Mime", seat_position: 2 }, { id: "wolf", name: "Wolf", seat_position: 3 }]}
      collectorCopies={{ collector: { id: "copy", role: "v11", playerId: "elder", expiresAfterNight: 3, powerState: { ...EMPTY_POWER_STATE } } }}
      mimeMechanicalRole="v32" mimePlayerId="mime" conditionKeys={{ vigilanteEligible: true }} onScriptLinesChange={onScriptLinesChange} />
    </LanguageContext.Provider>);
    const lines = onScriptLinesChange.mock.lastCall![0] as Array<{ sourcePlayerId?: string; requires: string[] }>;
    const original = lines.findIndex(line => line.requires.includes("v32") && line.sourcePlayerId === "source");
    const collector = lines.findIndex(line => line.sourcePlayerId === "collector");
    const mime = lines.findIndex(line => line.sourcePlayerId === "mime");
    expect(original).toBe(lines.length - 1);
    expect(collector).toBeGreaterThan(mime);
    expect(collector).toBeLessThan(original);
  });

  it("renders separate copied lines for repeated Collectors without sharing source identity", () => {
    const { container } = render(<LanguageContext.Provider value="en"><NightScript {...baseProps}
      nightNumber={3} roleAssignments={{ c1: "t05", c2: "t05" }} baseRoleAssignments={{ c1: "t05", c2: "t05" }}
      abilityRoleAssignments={{ c1: "e03", c2: "e03" }} conditionKeys={{ hasRedXPlayers: true }}
      players={[{ id: "c1", name: "First Collector", seat_position: 0 }, { id: "c2", name: "Second Collector", seat_position: 1 }]}
      collectorCopies={{ c1: { id: "first", role: "e03", playerId: "dead1", expiresAfterNight: 3, powerState: { ...EMPTY_POWER_STATE } },
        c2: { id: "second", role: "e03", playerId: "dead2", expiresAfterNight: 3, powerState: { ...EMPTY_POWER_STATE, shamanCharges: 1 } } }}
      independentPowerStates={{ c1: { ...EMPTY_POWER_STATE }, c2: { ...EMPTY_POWER_STATE, shamanCharges: 1 } }}
      onPhoneToggle={vi.fn()} /></LanguageContext.Provider>);
    expect(container.querySelectorAll(phoneModeSelector(PHONE_MODE.SHAMAN_SAVE))).toHaveLength(2);
    const seen: string[] = [];
    for (const line of container.querySelectorAll('[draggable="true"]')) fireEvent.dragStart(line, { dataTransfer: {
      setData: (key: string, value: string) => { if (key === "sourcePlayerId") seen.push(value); }, effectAllowed: "",
    } });
    expect(seen).toContain("c1"); expect(seen).toContain("c2");
  });

  it("shows a copied Shaman's conditional save line with independent charges", () => {
    const onIndependentPowerStateChange = vi.fn();
    const { container } = render(
      <LanguageContext.Provider value="en">
        <NightScript
          {...baseProps}
          nightNumber={3}
          roleAssignments={{ collector: "t05" }}
          baseRoleAssignments={{ collector: "t05" }}
          abilityRoleAssignments={{ collector: "e03" }}
          conditionKeys={{ hasRedXPlayers: true }}
          players={[{ id: "collector", name: "Collector", seat_position: 0 }]}
          collectorCopies={{ collector: { id: "copy", role: "e03", playerId: "dead", expiresAfterNight: 3, powerState: { ...EMPTY_POWER_STATE } } }}
          independentPowerStates={{ collector: { ...EMPTY_POWER_STATE } }}
          onIndependentPowerStateChange={onIndependentPowerStateChange}
          onPhoneToggle={vi.fn()}
        />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).toContain("Collector wakes up and is shown the victims");
    const action = container.querySelector<HTMLButtonElement>(phoneModeSelector(PHONE_MODE.SHAMAN_SAVE));
    expect(action).toBeInTheDocument();
    const chargeCheckbox = Array.from(container.querySelectorAll<HTMLInputElement>("button[role=checkbox]"))
      .find((checkbox) => !checkbox.hasAttribute("data-line-checkbox"));
    fireEvent.click(chargeCheckbox!);
    expect(onIndependentPowerStateChange).toHaveBeenCalledWith("collector", {
      ...EMPTY_POWER_STATE,
      shamanCharges: 1,
    });
  });

  it("adds a Fortune Teller reveal action sourced to the Bone Collector", () => {
    const onFortuneTellerReveal = vi.fn();
    const { container } = render(
      <LanguageContext.Provider value="en">
        <NightScript
          {...baseProps}
          nightNumber={3}
          roleAssignments={{ collector: "t05" }}
          baseRoleAssignments={{ collector: "t05", dead: "e02" }}
          abilityRoleAssignments={{ collector: "e04", dead: "e02" }}
          permanentlyDead={new Set(["dead"])}
          lastNightDeadPlayerIds={["dead"]}
          players={[{ id: "collector", name: "Collector", seat_position: 0 }, { id: "dead", name: "Dead", seat_position: 1 }]}
          collectorCopies={{ collector: { id: "copy", role: "e04", playerId: "dead", expiresAfterNight: 3, powerState: { ...EMPTY_POWER_STATE } } }}
          onFortuneTellerReveal={onFortuneTellerReveal}
        />
      </LanguageContext.Provider>,
    );

    const revealButton = container.querySelector<HTMLButtonElement>('button[data-information-control]') ?? null;
    expect(revealButton).toBeInTheDocument();
    fireEvent.click(revealButton!);
    expect(onFortuneTellerReveal).toHaveBeenCalledWith("collector");
  });
});

describe("NightScript Dog-Wolf copy", () => {
  it("keeps an intervening Actor in the same mechanical and visible script order", () => {
    const lines = vi.fn(), toggle = vi.fn();
    const { container } = render(<LanguageContext.Provider value="en"><NightScript {...baseProps}
      activeRoles={new Set(["a05", "a02", "a04"])} roleAssignments={{ owner: "a05", dog: "a02", actor: "a05", victim: "v02" }}
      baseRoleAssignments={{ owner: "a05", dog: "a02", actor: "a04", victim: "v02" }}
      abilityRoleAssignments={{ owner: "a05", dog: "a05", actor: "a05", victim: "v02" }}
      actorPlayerId="actor" actorCopiedRole="a05" dogWolfPlayerIds={["dog"]} dogWolfStates={{ dog: createDogWolfState("owner") }}
      conditionKeys={{ graveRobberHasTargets: true }} players={["owner", "actor", "dog", "victim"].map((id, seat_position) => ({ id, name: id, seat_position }))}
      onPhoneToggle={toggle} onScriptLinesChange={lines} /></LanguageContext.Provider>);
    const robbers = lines.mock.lastCall![0].filter((line: { requires: string[] }) => line.requires.includes("a05"));
    const buttons = container.querySelectorAll('[data-phone-mode="grave-robber-swap"]');
    buttons.forEach(button => fireEvent.click(button));
    expect(toggle.mock.calls.map(call => call[1])).toEqual(robbers.map((line: { key: string }) => line.key));
    expect(robbers.filter((line: { groupKey?: string }) => line.groupKey)).toHaveLength(2);
    expect(buttons).toHaveLength(3);
  });

  it.each(["en", "pt", "fr"] as const)("groups the two source-owned lines without merging controls or poison in %s", language => {
    const toggle = vi.fn(), lines = vi.fn();
    const witchIndex = localizeNightScripts(language).normalNight.findIndex(line => line.phoneMode === PHONE_MODE.EVIL_WITCH_POISON);
    const { container } = render(<LanguageContext.Provider value={language}><NightScript {...baseProps}
      activeRoles={new Set(["e02", "a02"])} roleAssignments={{ owner: "e02", dog: "a02" }}
      baseRoleAssignments={{ owner: "e02", dog: "a02" }} abilityRoleAssignments={{ owner: "e02", dog: "e02" }}
      dogWolfPlayerIds={["dog"]} dogWolfStates={{ dog: createDogWolfState("owner") }}
      poisonedPlayerIds={new Set(["dog"])} players={["owner", "dog"].map((id, seat_position) => ({ id, name: id, seat_position }))}
      activePhoneLineKeys={new Set([`2:normal:${witchIndex}`, `2:normal:${witchIndex}:dog:dog`])}
      onPhoneToggle={toggle} onScriptLinesChange={lines} /></LanguageContext.Provider>);
    const group = container.querySelector("[data-script-group]")!;
    expect(group.querySelectorAll("[data-script-line]")).toHaveLength(2);
    expect(group.querySelectorAll("[data-script-poisoned]")).toHaveLength(1);
    expect(group.querySelectorAll("[data-line-checkbox]")).toHaveLength(2);
    const phones = group.querySelectorAll("[data-phone-control]");
    expect(phones).toHaveLength(2);
    for (const phone of phones) { expect(phone.querySelector("img")?.getAttribute("src")).toContain("poisoned.webp"); expect(phone).toHaveAttribute("aria-pressed", "true"); fireEvent.click(phone); }
    expect(toggle.mock.calls.map(call => call[2])).toEqual(["owner", "dog"]);
    const metadata = lines.mock.lastCall![0].filter((line: { groupKey?: string }) => line.groupKey);
    expect(metadata).toHaveLength(2);
    expect(metadata[0].groupKey).toBe(metadata[1].groupKey);
    expect(metadata.map((line: { sourcePlayerId: string }) => line.sourcePlayerId)).toEqual(["owner", "dog"]);
    expect(metadata.every((line: { phoneMode: string }) => line.phoneMode === PHONE_MODE.EVIL_WITCH_POISON)).toBe(true);
  });

  it("groups Monkey Tamer (v26) and paired Dog Wolf with independent modal phoneMode metadata", () => {
    const lines = vi.fn();
    const { container } = render(
      <LanguageContext.Provider value="en">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["v26", "a02"])}
          roleAssignments={{ owner: "v26", dog: "a02" }}
          baseRoleAssignments={{ owner: "v26", dog: "a02" }}
          abilityRoleAssignments={{ owner: "v26", dog: "v26" }}
          dogWolfPlayerIds={["dog"]}
          dogWolfStates={{ dog: createDogWolfState("owner") }}
          players={["owner", "dog"].map((id, seat_position) => ({ id, name: id, seat_position }))}
          onPhoneToggle={vi.fn()}
          onScriptLinesChange={lines}
        />
      </LanguageContext.Provider>,
    );
    const group = container.querySelector("[data-script-group]")!;
    expect(group.querySelectorAll("[data-script-line]")).toHaveLength(2);
    const metadata = lines.mock.lastCall![0].filter((line: { groupKey?: string }) => line.groupKey);
    expect(metadata).toHaveLength(2);
    expect(metadata[0].groupKey).toBe(metadata[1].groupKey);
    expect(metadata.map((line: { sourcePlayerId: string }) => line.sourcePlayerId)).toEqual(["owner", "dog"]);
    expect(metadata.every((line: { phoneMode: string }) => line.phoneMode === PHONE_MODE.MONKEY_TAMER_REVEAL)).toBe(true);
  });

  it("adds a parenthesized Dog line beneath the owner's line with an independent drag source", () => {
    const transfers = [
      { setData: vi.fn(), effectAllowed: "" },
      { setData: vi.fn(), effectAllowed: "" },
    ];
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["e02", "a02"])}
          roleAssignments={{ owner: "e02", dog: "a02" }}
          baseRoleAssignments={{ owner: "e02", dog: "a02" }}
          abilityRoleAssignments={{ owner: "e02", dog: "e02" }}
          dogWolfPlayerIds={["dog"]}
          dogWolfStates={{ dog: createDogWolfState("owner") }}
          players={[
            { id: "owner", name: "Owner", seat_position: 0 },
            { id: "dog", name: "Dog", seat_position: 1 },
          ]}
        />
      </LanguageContext.Provider>,
    );

    const draggableLines = Array.from(container.querySelectorAll('[draggable="true"]')) as HTMLElement[];
    expect(draggableLines).toHaveLength(2);
    expect(draggableLines[1].textContent).toContain("(O Cão");
    expect(draggableLines[1].querySelector('img[alt="Cão-Lobo"]')).toBeNull();
    draggableLines.forEach((line, index) => fireEvent.dragStart(line, { dataTransfer: transfers[index] }));
    expect(transfers[0].setData).toHaveBeenCalledWith("sourcePlayerId", "owner");
    expect(transfers[1].setData).toHaveBeenCalledWith("sourcePlayerId", "dog");
  });

  it("keeps owner and Dog poison states independent", () => {
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["e02", "a02"])}
          roleAssignments={{ owner: "e02", dog: "a02" }}
          abilityRoleAssignments={{ owner: "e02", dog: "e02" }}
          dogWolfPlayerIds={["dog"]}
          dogWolfStates={{ dog: createDogWolfState("owner") }}
          poisonedPlayerIds={new Set(["dog"])}
          players={[
            { id: "owner", name: "Owner", seat_position: 0 },
            { id: "dog", name: "Dog", seat_position: 1 },
          ]}
        />
      </LanguageContext.Provider>,
    );

    const draggableLines = Array.from(container.querySelectorAll('[draggable="true"]')) as HTMLElement[];
    expect(draggableLines[0].firstElementChild?.className).not.toContain("gm-script-poisoned");
    expect(draggableLines[1].firstElementChild?.className).toContain("gm-script-poisoned");
  });

  it("shows the Dog-Wolf choice line when the copied Dog-Wolf had no owner", () => {
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["a02"])}
          roleAssignments={{ actor: "a02", dog: "a02" }}
          baseRoleAssignments={{ actor: "a04", dog: "a02" }}
          dogWolfPlayerIds={["dog", "actor"]}
          dogWolfStates={{ dog: createDogWolfState(), actor: createDogWolfState() }}
          permanentlyDead={new Set(["dog"])}
          actorPlayerId="actor"
          actorCopiedRole="a02"
          nightNumber={4}
          players={[
            { id: "actor", name: "Actor", seat_position: 0 },
            { id: "dog", name: "Dog", seat_position: 1 },
            { id: "owner", name: "Owner", seat_position: 2 },
          ]}
        />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).toContain("Cão-Lobo acorda");
  });

  it("shows each Spider eye only for players caught in that source's own web", () => {
    const onSpiderReveal = vi.fn();
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["v23", "a02"])}
          roleAssignments={{ owner: "v23", dog: "a02" }}
          abilityRoleAssignments={{ owner: "v23", dog: "v23" }}
          dogWolfPlayerIds={["dog"]}
          dogWolfStates={{ dog: createDogWolfState("owner") }}
          conditionKeys={{ spiderHasCaught: true }}
          spiderCaughtBySource={{ dog: ["visitor"] }}
          onSpiderReveal={onSpiderReveal}
          players={[
            { id: "owner", name: "Owner", seat_position: 0 },
            { id: "dog", name: "Dog", seat_position: 1 },
            { id: "visitor", name: "Visitor", seat_position: 2 },
          ]}
        />
      </LanguageContext.Provider>,
    );

    const eyeButtons = Array.from(container.querySelectorAll("button[data-information-control]"))
      .filter((button) => button.querySelector("img")?.getAttribute("src")?.includes("inspect.webp"));
    expect(eyeButtons).toHaveLength(1);
    fireEvent.click(eyeButtons[0]);
    expect(onSpiderReveal).toHaveBeenCalledWith("dog");
  });

  it("does not let Dog-as-Cupid create a second pair of Lovers", () => {
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          nightNumber={1}
          activeRoles={new Set(["s01", "a02"])}
          roleAssignments={{ owner: "s01", dog: "a02" }}
          baseRoleAssignments={{ owner: "s01", dog: "a02" }}
          abilityRoleAssignments={{ owner: "s01", dog: "s01" }}
          dogWolfPlayerIds={["dog"]}
          dogWolfStates={{ dog: createDogWolfState("owner") }}
          players={[
            { id: "owner", name: "Owner", seat_position: 0 },
            { id: "dog", name: "Dog", seat_position: 1 },
          ]}
        />
      </LanguageContext.Provider>,
    );

    expect(container.querySelectorAll('[draggable="true"]')).toHaveLength(1);
    expect(container.textContent).toContain("C\u00e3o");
  });

  it("keeps Dog-as-Evil-Cupid standalone until two living enemies are selected", () => {
    const state = createDogWolfState("owner");
    state.enemyPlayerIds = ["enemy-one"];
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["m05", "a02"])}
          roleAssignments={{ owner: "m05", dog: "a02", "enemy-one": "v02" }}
          baseRoleAssignments={{ owner: "m05", dog: "a02", "enemy-one": "v02" }}
          abilityRoleAssignments={{ owner: "m05", dog: "m05", "enemy-one": "v02" }}
          dogWolfPlayerIds={["dog"]}
          dogWolfStates={{ dog: state }}
          players={[
            { id: "owner", name: "Owner", seat_position: 0 },
            { id: "dog", name: "Dog", seat_position: 1 },
            { id: "enemy-one", name: "Enemy", seat_position: 2 },
          ]}
        />
      </LanguageContext.Provider>,
    );

    const dogLine = Array.from(container.querySelectorAll('[draggable="true"]'))
      .find((line) => line.textContent?.includes("C\u00e3o"));
    expect(dogLine).toBeTruthy();
    expect(dogLine?.textContent?.trim().startsWith("(")).toBe(false);
  });

  it("replaces every repeated owner-role name in a Dog line", () => {
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          nightNumber={1}
          activeRoles={new Set(["v23", "a02"])}
          roleAssignments={{ owner: "v23", dog: "a02" }}
          baseRoleAssignments={{ owner: "v23", dog: "a02" }}
          abilityRoleAssignments={{ owner: "v23", dog: "v23" }}
          dogWolfPlayerIds={["dog"]}
          dogWolfStates={{ dog: createDogWolfState("owner") }}
          players={[
            { id: "owner", name: "Owner", seat_position: 0 },
            { id: "dog", name: "Dog", seat_position: 1 },
          ]}
        />
      </LanguageContext.Provider>,
    );

    const dogLine = Array.from(container.querySelectorAll('[draggable="true"]'))
      .find((line) => line.textContent?.trim().startsWith("(O C\u00e3o"));
    expect(dogLine?.textContent?.match(/C\u00e3o/g)).toHaveLength(2);
    expect(dogLine?.textContent).not.toContain("Domador da Aranha");
  });

  it("gives Dog-as-Actor a discreet Narrator prompt before its first Idol", () => {
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["a04", "a02"])}
          roleAssignments={{ owner: "a04", dog: "a02" }}
          baseRoleAssignments={{ owner: "a04", dog: "a02" }}
          abilityRoleAssignments={{ owner: "a04", dog: "a04" }}
          dogWolfPlayerIds={["dog"]}
          dogWolfStates={{ dog: createDogWolfState("owner") }}
          players={[
            { id: "owner", name: "Owner", seat_position: 0 },
            { id: "dog", name: "Dog", seat_position: 1 },
          ]}
        />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).toContain("Narrador");
    expect(container.textContent).toContain("precisa de escolher um \u00cddolo");
  });

  it("waits until the night after owner selection before prompting Dog-as-Actor", () => {
    const state = createDogWolfState("owner");
    state.ownerSelectedNight = 2;
    const props = {
      ...baseProps,
      activeRoles: new Set(["a04" as const, "a02" as const]),
      roleAssignments: { owner: "a04" as const, dog: "a02" as const },
      baseRoleAssignments: { owner: "a04" as const, dog: "a02" as const },
      abilityRoleAssignments: { owner: "a04" as const, dog: "a04" as const },
      dogWolfPlayerIds: ["dog"],
      dogWolfStates: { dog: state },
      players: [
        { id: "owner", name: "Owner", seat_position: 0 },
        { id: "dog", name: "Dog", seat_position: 1 },
      ],
    };
    const { container, rerender } = render(
      <LanguageContext.Provider value="pt">
        <NightScript {...props} nightNumber={2} />
      </LanguageContext.Provider>,
    );

    expect(container.textContent).not.toContain("precisa de escolher um \u00cddolo");

    rerender(
      <LanguageContext.Provider value="pt">
        <NightScript {...props} nightNumber={3} />
      </LanguageContext.Provider>,
    );
    expect(container.textContent).toContain("precisa de escolher um \u00cddolo");
  });

  it("keeps the Werewolf hunt draggable and explains that a poisoned attack fails", () => {
    const { container } = render(
      <LanguageContext.Provider value="pt">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["e01", "m01"])}
          roleAssignments={{ wolf: "e01", badWolf: "m01" }}
          abilityRoleAssignments={{ wolf: "e01", badWolf: "m01" }}
          poisonedPlayerIds={new Set(["badWolf"])}
          players={[
            { id: "wolf", name: "Wolf", seat_position: 0 },
            { id: "badWolf", name: "Bad Wolf", seat_position: 1 },
          ]}
        />
      </LanguageContext.Provider>,
    );

    const draggableWerewolfLine = Array.from(container.querySelectorAll('[draggable="true"]'))
      .find((line) => line.textContent?.includes("continuam a acordar e a caçar"));
    expect(draggableWerewolfLine).toBeDefined();
    expect(draggableWerewolfLine).toHaveTextContent("o ataque não pode assassinar");
  });

  it("shows Boy (v22) innocent NO for an Illusion target even when poisoned and wolf", () => {
    const { container } = render(
      <LanguageContext.Provider value="en">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["v22", "e01"])}
          roleAssignments={{ boy: "v22", wolf: "e01" }}
          abilityRoleAssignments={{ boy: "v22", wolf: "e01" }}
          poisonedPlayerIds={new Set(["boy"])}
          illusionPlayerIds={new Set(["wolf"])}
          playerEffects={{ wolf: new Set(["accused_next"]) }}
          players={[
            { id: "boy", name: "Boy", seat_position: 0 },
            { id: "wolf", name: "Wolf", seat_position: 1 },
          ]}
        />
      </LanguageContext.Provider>,
    );
    expect(container.textContent).toContain("Wolf: NO");
    expect(container.textContent).not.toContain("ILLUSION");
  });

  it("suppresses poisoned Spider Tamer (v23) caught wake-up line when 0 eligible wrong perceivable roles exist", () => {
    const { container } = render(
      <LanguageContext.Provider value="en">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["v23", "e02", "v02"])}
          roleAssignments={{ spider: "v23", witch: "e02", bear: "v02" }}
          abilityRoleAssignments={{ spider: "v23", witch: "e02", bear: "v02" }}
          poisonedPlayerIds={new Set(["spider"])}
          spiderCaughtBySource={{ spider: ["witch"] }}
          playerEffects={{ witch: new Set(["caught"]) }}
          conditionKeys={{ spiderHasCaught: true }}
          players={[
            { id: "spider", name: "Spider", seat_position: 0 },
            { id: "witch", name: "Witch", seat_position: 1 },
            { id: "bear", name: "Bear", seat_position: 2 },
          ]}
        />
      </LanguageContext.Provider>,
    );
    expect(container.querySelector('[data-script-condition="spiderHasCaught"]')).toBeNull();
    expect(container.textContent).not.toContain("Spider Tamer");
  });

  it("shares Boy (v22) accused_next between a living Owner and paired Dog", () => {
    const { container } = render(
      <LanguageContext.Provider value="en">
        <NightScript
          {...baseProps}
          activeRoles={new Set(["v22", "a02", "e01"])}
          roleAssignments={{ boy: "v22", dog: "a02", wolf: "e01" }}
          abilityRoleAssignments={{ boy: "v22", dog: "v22", wolf: "e01" }}
          dogWolfPlayerIds={["dog"]}
          dogWolfStates={{ dog: createDogWolfState("boy") }}
          playerEffects={{ wolf: new Set(["accused_next"]) }}
          players={[
            { id: "boy", name: "Boy", seat_position: 0 },
            { id: "dog", name: "Dog", seat_position: 1 },
            { id: "wolf", name: "Wolf", seat_position: 2 },
          ]}
        />
      </LanguageContext.Provider>,
    );
    const matches = container.textContent?.match(/Wolf: YES/g) ?? [];
    expect(matches).toHaveLength(2);
  });
});
