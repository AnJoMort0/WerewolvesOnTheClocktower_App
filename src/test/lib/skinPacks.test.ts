import { describe, expect, it } from "vitest";
import { ROLES } from "@/lib/roles";
import {
  getActiveSeasonalEvents,
  getActiveSeasonalRoleIds,
  getDefaultSkinPackForPath,
  getRulebookSkinOptions,
  getSkinPackLabel,
  resolveRulebookRoleImage,
  resolveRoleImage,
} from "@/lib/skinPacks";

describe("skin packs", () => {
  it("lets a seasonal Actor override pack-specific flexible artwork and supports Solo objectives", () => {
    const options = { skinPackId: "thiercelieux" as const, date: new Date(2026, 9, 31), flexible: { objectiveRoleId: "e02" as const } };
    expect(resolveRoleImage("a04", options).source).toBe("seasonal");
    expect(resolveRoleImage("a04", { ...options, seasonalEnabled: false }).src).toContain("thiercelieux/dynamic_flexibles/a04_evil");
    expect(resolveRoleImage("a04", { ...options, seasonalEnabled: false, flexibleEnabled: false }).src).toContain("a04_thiercelieux");
    expect(resolveRoleImage("a04", { ...options, seasonalEnabled: false, flexible: { objectiveRoleId: "s02" } }).src).toContain("a04_thiercelieux");
    expect(resolveRoleImage("a04", { ...options, skinPackId: "default", seasonalEnabled: false, flexible: { objectiveRoleId: "s02" } }).src).toContain("dynamic_flexibles/a04_solo");
    // Harlot's supported Solo variant has no art yet: retain the pack's base.
    expect(resolveRoleImage("t08", { ...options, seasonalEnabled: false, flexible: { objectiveRoleId: "s02" } }).source).toBe("skinpack");
  });
  it.each([2026, 2027, 2028])("uses inclusive Valentine boundaries in %s, alongside other seasons", year => {
    for (const [day, active] of [[6, false], [7, true], [21, true], [22, false]] as const) {
      const date = new Date(year, 1, day, 23, 59);
      expect(getActiveSeasonalEvents(date).includes("valentines")).toBe(active);
      for (const skinPackId of ["default", "thiercelieux"] as const) {
        expect(resolveRoleImage("v28", { skinPackId, date }).variant === "valentines").toBe(active);
        expect(resolveRoleImage("v28", { skinPackId, date, seasonalEnabled: false }).source).not.toBe("seasonal");
      }
    }
    expect(getActiveSeasonalEvents(new Date(2026, 1, 18))).toEqual(expect.arrayContaining(["valentines", "lent", "carnival"]));
  });

  it.each(["default", "thiercelieux"] as const)("resolves %s toggles independently per character", skinPackId => {
    for (const seasonalEnabled of [true, false]) for (const flexibleEnabled of [true, false]) {
      const options = { skinPackId, seasonalEnabled, flexibleEnabled, date: new Date(2026, 9, 31) };
      expect(resolveRoleImage("e04", options).source).toBe(seasonalEnabled ? "seasonal" : skinPackId === "default" ? "default" : "skinpack");
      const resolved = resolveRoleImage("a02", { ...options, flexible: { objectiveRoleId: "s02" } });
      expect(resolved.source).toBe(flexibleEnabled ? "dynamic" : skinPackId === "default" ? "default" : "skinpack");
      if (flexibleEnabled) expect(resolved.src).toContain(skinPackId === "thiercelieux" ? "thiercelieux/dynamic_flexibles/a02_solo" : "skin_packs/dynamic_flexibles/a02_solo");
      expect(resolveRoleImage("e01", options).src).toBe(ROLES.e01.image);
    }
  });

  it("automatically discovers all existing Miller's Hollow Traveller alignments without leaking them publicly", () => {
    for (const roleId of ["t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08", "t09", "t10"] as const) {
      for (const evil of [false, true]) {
        expect(resolveRoleImage(roleId, { skinPackId: "thiercelieux", seasonalEnabled: false,
          flexible: { effects: evil ? ["evil_being"] : [] } }).src).toContain(`thiercelieux/dynamic_flexibles/${roleId}_${evil ? "evil" : "good"}`);
      }
      expect(resolveRoleImage(roleId, { skinPackId: "thiercelieux", seasonalEnabled: false }).source).not.toBe("dynamic");
    }
  });
  it("prefers only currently active seasonal cards when the seasonal pack is selected", () => {
    const christmas = new Date(2026, 11, 25);
    expect(getActiveSeasonalRoleIds("default", christmas).sort()).toEqual(["l01", "l04", "v18", "v24", "v25"]);
    expect(getActiveSeasonalRoleIds("default", christmas, false)).toEqual([]);
    expect(getActiveSeasonalRoleIds("thiercelieux", christmas, false)).toEqual([]);
    expect(getActiveSeasonalRoleIds("default", new Date(2026, 6, 17))).toEqual([]);
    expect(getActiveSeasonalRoleIds("default", new Date(2026, 4, 4))).toContain("v07");
    expect(getActiveSeasonalRoleIds("default", new Date(2026, 4, 5))).not.toContain("v07");
  });
  it("uses the Priest's liturgical colours with feast-day priority", () => {
    for (const [date, variant] of [
      [new Date(2026, 11, 10), "advent"],
      [new Date(2026, 11, 13), "gaudete"],
      [new Date(2026, 11, 14), "advent"],
      [new Date(2026, 2, 15), "laetare"],
      [new Date(2026, 2, 16), "lent"],
      [new Date(2026, 11, 25), "christmas"],
      [new Date(2026, 1, 18), "lent"],
      [new Date(2026, 2, 29), "passion"],
      [new Date(2026, 3, 3), "passion"],
      [new Date(2026, 3, 5), "easter"],
      [new Date(2026, 4, 24), "pentecost"],
    ] as const) {
      expect(resolveRoleImage("v25", { skinPackId: "default", date }).variant).toBe(variant);
    }
  });
  it("uses route defaults for fresh devices", () => {
    expect(getDefaultSkinPackForPath("/gm/abc")).toBe("default");
    expect(getDefaultSkinPackForPath("/host/abc")).toBe("default");
    expect(getDefaultSkinPackForPath("/play/player-1")).toBe("default");
    expect(getDefaultSkinPackForPath("/rulebook")).toBe("default");
  });

  it("translates skinpack labels", () => {
    expect(getSkinPackLabel("default", "pt")).toBe("Padrão");
    expect(getSkinPackLabel("thiercelieux", "pt")).toBe("Aldeia Velha");
  });

  it("detects seasonal windows with expected overlap priority", () => {
    expect(getActiveSeasonalEvents(new Date(2026, 9, 31))).toContain("halloween");
    expect(getActiveSeasonalEvents(new Date(2026, 11, 25))).toEqual(["new_years", "christmas"]);
    expect(getActiveSeasonalEvents(new Date(2026, 0, 7))).toEqual(["new_years"]);
    expect(getActiveSeasonalEvents(new Date(2026, 6, 17))).toEqual([]);
    expect(getActiveSeasonalEvents(new Date(2026, 4, 4))).toContain("mayforth");
    expect(getActiveSeasonalEvents(new Date(2026, 4, 3))).not.toContain("mayforth");
  });

  it("resolves skinpack images with default fallback", () => {
    expect(resolveRoleImage("v26", { skinPackId: "thiercelieux" }).src).not.toBe(ROLES.v26.image);
    expect(resolveRoleImage("e04", { skinPackId: "thiercelieux" }).src).not.toBe(ROLES.e04.image);
    expect(resolveRoleImage("e01", { skinPackId: "thiercelieux" }).src).toBe(ROLES.e01.image);
  });

  it("only uses dynamic flexible skins when objective context is provided", () => {
    expect(resolveRoleImage("f01", { skinPackId: "default" }).src).toBe(ROLES.f01.image);
    expect(resolveRoleImage("f01", {
      skinPackId: "default",
      flexible: { objectiveRoleId: "e02", effects: [] },
    }).source).toBe("dynamic");
    expect(resolveRoleImage("a02", {
      skinPackId: "default",
      flexible: { objectiveRoleId: "s02", effects: [] },
    }).variant).toBe("solo");
  });

  it.each(["t01", "t02", "t03", "t06"] as const)("keeps %s neutral publicly and resolves its private Traveller alignment", (roleId) => {
    expect(resolveRoleImage(roleId, { skinPackId: "default" })).toEqual({
      src: ROLES[roleId].image,
      source: "default",
    });
    expect(resolveRoleImage(roleId, {
      skinPackId: "default",
      flexible: { effects: [] },
    })).toMatchObject({ source: "dynamic", variant: "good" });
    expect(resolveRoleImage(roleId, {
      skinPackId: "default",
      flexible: { effects: ["evil_being"] },
    })).toMatchObject({ source: "dynamic", variant: "evil" });
  });

  it.each(["a02", "f01", "f02"] as const)("keeps %s neutral before its side is chosen", (roleId) => {
    for (const objectiveRoleId of [null, roleId]) {
      expect(resolveRoleImage(roleId, { flexible: { objectiveRoleId, nightNumber: 1 } })).toEqual({
        src: ROLES[roleId].image, source: "default",
      });
    }
    expect(resolveRoleImage(roleId, { flexible: { effects: ["evil_being"], nightNumber: 1 } }).variant).toBe("evil");
    expect(resolveRoleImage(roleId, { flexible: { objectiveRoleId: "v01", nightNumber: 2 } }).variant).toBe("good");
  });

  it("keeps an ownerless Dog neutral on later nights and resolves an owner's known side", () => {
    expect(resolveRoleImage("a02", { flexible: { objectiveRoleId: "a02", nightNumber: 3 } }).source).toBe("default");
    expect(resolveRoleImage("a02", { flexible: { objectiveRoleId: "f02", nightNumber: 1 } }).source).toBe("default");
    expect(resolveRoleImage("a02", { flexible: { objectiveRoleId: "f02", nightNumber: 2 } }).source).toBe("default");
    expect(resolveRoleImage("a02", { flexible: { objectiveRoleId: "e01" } }).variant).toBe("evil");
    expect(resolveRoleImage("a02", { flexible: { objectiveRoleId: "s02" } }).variant).toBe("solo");
  });

  it.each(["f01", "f02"] as const)("shows %s's chosen side from the second night", (roleId) => {
    expect(resolveRoleImage(roleId, { flexible: { nightNumber: 2 } }).source).toBe("default");
    expect(resolveRoleImage(roleId, { flexible: { nightNumber: 2, effects: ["villager_aligned"] } }).variant).toBe("good");
    expect(resolveRoleImage(roleId, { flexible: { nightNumber: 2, effects: ["evil_being"] } }).variant).toBe("evil");
  });

  it("offers both packs' actual variants and distinct base artwork independently of preferences", () => {
    const options = getRulebookSkinOptions("a02", "pt");
    expect(options.map(option => option.value)).toEqual([
      "device", "default", "thiercelieux",
      "dynamic:default:good", "dynamic:default:evil", "dynamic:default:solo",
      "dynamic:thiercelieux:good", "dynamic:thiercelieux:evil", "dynamic:thiercelieux:solo",
    ]);
    expect(new Set(options.map(option => option.label)).size).toBe(options.length);
    for (const option of options.filter(option => option.value !== "device")) {
      const defaultPack = resolveRulebookRoleImage("a02", "default", option.value, { seasonalEnabled: false, flexibleEnabled: false });
      const hollowPack = resolveRulebookRoleImage("a02", "thiercelieux", option.value, { seasonalEnabled: true, flexibleEnabled: true });
      expect(defaultPack.src).toBe(hollowPack.src);
      if (option.value.startsWith("dynamic:thiercelieux:")) expect(defaultPack.src).toContain("thiercelieux/dynamic_flexibles/");
      if (option.value.startsWith("dynamic:default:")) expect(defaultPack.src).not.toContain("thiercelieux/");
    }
    expect(getRulebookSkinOptions("a04", "en").map(option => option.value)).toContain("seasonal:halloween");
    expect(getRulebookSkinOptions("a04", "en").map(option => option.value)).toContain("dynamic:default:solo");
    expect(getRulebookSkinOptions("a04", "en").map(option => option.value)).not.toContain("dynamic:thiercelieux:solo");
  });

  it("keeps the device preview distinct from the explicitly selected base pack", () => {
    expect(getRulebookSkinOptions("a02", "pt")[0]).toEqual({ value: "device", label: "Skin atual" });
    expect(resolveRulebookRoleImage("a02", "thiercelieux", "default").src).toBe(ROLES.a02.image);
    expect(resolveRulebookRoleImage("a02", "default", "thiercelieux").src).toContain("a02_thiercelieux");
    expect(resolveRulebookRoleImage("a02", "thiercelieux", "device").src).toContain("a02_thiercelieux");
  });
});
