import { describe, expect, it } from "vitest";
import { beginnerEligible } from "@/lib/beginnerPlayers";
import {
  appendButlerMasterPhrase,
  createButlerNightState,
  isPlayerActingPoisonedWithButler,
  reconcileButlerNight,
  resolveButlerAssistance,
  type ButlerRosterPlayer,
} from "@/lib/butler";
import { resolveSantaReveal, resolveShepherdReveal } from "@/lib/characterInformation";
import { createDogWolfState } from "@/lib/dogWolf";
import { startGameplayCycle } from "@/lib/gameplayActions";
import { gmDisplayEffects } from "@/lib/gmEffectPresentation";
import { gmLogSnapshot } from "@/lib/gmLogSnapshot";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint, type GMGameState } from "@/lib/gmGameState";
import { getRoleLabel, getTranslation } from "@/lib/i18n";
import { RULEBOOK_CHARACTERS, RULEBOOK_NIGHT_SCRIPT } from "@/lib/i18n/rulebookContent";
import { captureInformationConditions, reconcileInformationConditions, resolveObservation } from "@/lib/information";
import { resolveEyeInformation } from "@/lib/informationResolution";
import { informationWorld, reconcileCurrentInformation } from "@/lib/informationWorld";
import { localizeNightScripts } from "@/lib/nightScript";
import { resolveObjectives } from "@/lib/objectives";
import { resolveFoxReveal, resolveMonkeyReveal, resolveWasherwomanReveal, type PhoneWorld } from "@/lib/phoneActions";
import { powerRoles } from "@/lib/powerUsage";
import { ROLE_DISPLAY_ORDER } from "@/lib/rolePresentation";
import {
  BEGINNER_ROLE_SET,
  MIME_COPY_ROLES,
  NO_UNCONDITIONAL_SCRIPT_ROLES,
  ROLES,
  type RoleId,
} from "@/lib/roles";
import { getRulebookHtml } from "@/lib/rulebook";
import { getRulebookSkinOptions, resolveRoleImage, resolveRulebookRoleImage } from "@/lib/skinPacks";
import { applySourceEffect, effectSource, projectSourceEffects } from "@/lib/sourceEffects";

function makePlayers(roles: Record<string, RoleId>, overrides: Record<string, Partial<ButlerRosterPlayer>> = {}): ButlerRosterPlayer[] {
  return Object.keys(roles).map((id, idx) => ({
    id,
    seat_position: idx,
    is_traveller: ROLES[roles[id]].category === "t",
    traveller_alignment: ROLES[roles[id]].category === "t" ? "villager" : null,
    traveller_state: ROLES[roles[id]].category === "t" ? "placed" : null,
    ...overrides[id],
  }));
}

function makeState(roles: Record<string, RoleId>, nightNumber = 2): GMGameState {
  const s = createGMGameState();
  s.rolesAssigned = true;
  s.roleAssignments = { ...roles };
  s.nightNumber = nightNumber;
  s.gameCyclePhase = "night";
  s.gameplay = startGameplayCycle(s.gameplay, nightNumber);
  return s;
}

function poisonPlayer(state: GMGameState, sourceId: string, targetId: string): GMGameState {
  return applySourceEffect(state, {
    source: effectSource(state, sourceId, state.roleAssignments[sourceId] ?? "e02"),
    targetId,
    effect: "poison",
  });
}

function illusionPlayer(state: GMGameState, sourceId: string, targetId: string): GMGameState {
  return applySourceEffect(state, {
    source: effectSource(state, sourceId, state.roleAssignments[sourceId] ?? "m11"),
    targetId,
    effect: "illusion",
  });
}

function makePhoneWorld(state: GMGameState, players: readonly ButlerRosterPlayer[]): PhoneWorld {
  return informationWorld(state, {
    packBlocked: false,
    nightNumber: state.nightNumber,
    players: players.map((p) => ({
      id: p.id,
      name: p.id,
      seat_position: p.seat_position,
      travellerAlignment: p.traveller_alignment ?? null,
      travellerState: (p.traveller_state as "placed" | null) ?? null,
      dead: state.permanentlyDead.has(p.id),
      redX: state.playerStatuses[p.id] === "dead-this-night",
      werewolfTurned: !!state.playerEffects[p.id]?.has("werewolf_turned"),
      evil: false,
      mime: state.roleAssignments[p.id] === "a03",
      canWake: !state.permanentlyDead.has(p.id),
      powerless: false,
    })),
  });
}

describe("Butler registration, rulebook, skins, and analog script", () => {
  it("registers v33 as a non-beginner, non-mime Villager placed immediately before v20", () => {
    expect(ROLES.v33.category).toBe("v");
    expect(BEGINNER_ROLE_SET.has("v33")).toBe(false);
    expect(beginnerEligible("v33")).toBe(false);
    expect(MIME_COPY_ROLES).not.toContain("v33");
    expect(NO_UNCONDITIONAL_SCRIPT_ROLES).toContain("v33");
    expect(ROLE_DISPLAY_ORDER.indexOf("v33")).toBe(ROLE_DISPLAY_ORDER.indexOf("v20") - 1);
  });

  it("publishes concise EN/PT-PT/FR copy, origin, lore, analog line at index 0, and no digital script line", () => {
    expect(RULEBOOK_NIGHT_SCRIPT.normalNight[0].id).toBe("normal-v33");
    expect(RULEBOOK_NIGHT_SCRIPT.normalNight[0].refs).toEqual(["v33"]);

    for (const lang of ["en", "pt", "fr"] as const) {
      expect(getRoleLabel("v33", lang)).toBe({ en: "Butler", pt: "Mordomo", fr: "Majordome" }[lang]);
      expect(localizeNightScripts(lang).firstNight.some((line) => line.requires?.includes("v33"))).toBe(false);
      expect(localizeNightScripts(lang).secondNight.some((line) => line.requires?.includes("v33"))).toBe(false);
      expect(localizeNightScripts(lang).normalNight.some((line) => line.requires?.includes("v33"))).toBe(false);

      const html = getRulebookHtml(lang, "v33");
      const esc = (text: string) => text.replace(/'/g, "&#39;");
      expect(html).toContain(esc(RULEBOOK_CHARACTERS.v33.mainDescription[lang][0]));
      expect(html).toContain(esc(RULEBOOK_CHARACTERS.v33.details[0].description[lang]));
      expect(html).toContain(esc(RULEBOOK_CHARACTERS.v33.lore![0].text[lang]!));
      expect(html).toContain({ en: "Original character", pt: "Personagem original", fr: "Personnage original" }[lang]);
      expect(getRulebookSkinOptions("v33", lang).map((opt) => opt.value)).toEqual(
        expect.arrayContaining(["device", "default", "thiercelieux", "seasonal:carnival"]),
      );
      expect(resolveRoleImage("v33", { skinPackId: "thiercelieux", seasonalEnabled: false }).source).toBe("skinpack");
      expect(resolveRulebookRoleImage("v33", "default", "seasonal:carnival").source).toBe("seasonal");
    }
  });
});

describe("Butler night eligibility, counting, shared lines, and persistence", () => {
  it("is inactive on Night 1 and during Day/Tribunal", () => {
    const roles: Record<string, RoleId> = { butler: "v33", raven: "v03", swan: "v28", bear: "v02" };
    const players = makePlayers(roles);
    const n1 = makeState(roles, 1);
    expect(resolveButlerAssistance(n1, players)).toMatchObject({ active: false, masterPlayerId: null });

    const day = { ...makeState(roles, 2), gameCyclePhase: "day" as const };
    expect(resolveButlerAssistance(day, players)).toMatchObject({ active: false, masterPlayerId: null });
  });

  it("ignores secondNight setup lines and ALL Travellers, assigning the 2nd normalNight Village call", () => {
    const roles: Record<string, RoleId> = {
      butler: "v33",
      gambler: "t02",
      harlot: "t08",
      advocate: "t04",
      wildChild: "l02",
      thief: "f01",
      spy: "f02",
      raven: "v03",
      swan: "v28",
      bear: "v02",
    };
    const players = makePlayers(roles);
    const state = makeState(roles, 2);
    // Mark spy villager-aligned (f02 comes before v03 in normalNight!) and thief evil-being.
    state.playerEffects = { spy: new Set(["villager_aligned"]), thief: new Set(["evil_being"]) };
    const result = resolveButlerAssistance(state, players);
    expect(result.active).toBe(true);
    // Order in normalNight: spy (f02, village) -> #1, raven (v03, village) -> #2 (Master!)
    expect(result.qualifyingCalls.slice(0, 2).map((c) => c.ownerId)).toEqual(["spy", "raven"]);
    expect(result.masterPlayerId).toBe("raven");
    expect(result.masterLineKey).toContain(":normal:");
    // Ensure Travellers (t02, t08, t04) were ignored
    expect(result.qualifyingCalls.some((c) => ["gambler", "harlot", "advocate"].includes(c.ownerId))).toBe(false);
    // Ensure Evil Thief and unaligned Wild Child were ignored
    expect(result.qualifyingCalls.some((c) => ["thief", "wildChild"].includes(c.ownerId))).toBe(false);
  });

  it("counts eligible Villager Ghosts (Hunter/Soldier/Prophecy) and excludes Butler self-calls and blocked players", () => {
    const roles: Record<string, RoleId> = {
      butler: "v33",
      hunter: "v08",
      raven: "v03",
      swan: "v28",
      bear: "v02",
    };
    const players = makePlayers(roles);
    const state = makeState(roles, 2);
    state.permanentlyDead.add("hunter");
    state.lastNightDeadPlayerIds = ["hunter"];
    state.playerEffects = { raven: new Set(["burned"]) };
    const result = resolveButlerAssistance(state, players);
    // Hunter ghost death-line (#1), raven is burned (excluded), swan (#2 -> Master!)
    expect(result.qualifyingCalls.slice(0, 2).map((c) => c.ownerId)).toEqual(["hunter", "swan"]);
    expect(result.masterPlayerId).toBe("swan");

    // Prophecy ghost retains eligibility
    const prophecyRoles: Record<string, RoleId> = { butler: "v33", raven: "v03", swan: "v28" };
    const prophecyState = makeState(prophecyRoles, 2);
    prophecyState.permanentlyDead.add("raven");
    prophecyState.prophecyDeadAtNight = { raven: 1 };
    expect(resolveButlerAssistance(prophecyState, makePlayers(prophecyRoles)).masterPlayerId).toBe("swan");
  });

  it("counts Dog + Owner shared lines once under the primary owner only", () => {
    const roles: Record<string, RoleId> = { butler: "v33", dog: "a02", raven: "v03", swan: "v28", bear: "v02" };
    const players = makePlayers(roles);
    const state = makeState(roles, 3);
    state.dogWolfStates = { dog: { ...createDogWolfState("raven"), ownerSelectedNight: 2 } };
    const result = resolveButlerAssistance(state, players);
    // Shared Raven + Dog counts as 1 (owner = raven), Swan is #2 (Master!)
    expect(result.qualifyingCalls.map((c) => c.ownerId)).toEqual(["raven", "swan", "bear"]);
    expect(result.masterPlayerId).toBe("swan");

    // If Dog's owner is Evil (turned werewolf), Dog follows owner -> neither counts
    state.playerEffects = { raven: new Set(["werewolf_turned"]) };
    const evilResult = resolveButlerAssistance(state, players);
    expect(evilResult.qualifyingCalls.map((c) => c.ownerId)).toEqual(["swan", "bear"]);
    expect(evilResult.masterPlayerId).toBe("bear");
  });

  it("preserves completed call slots when a qualifying role exhausts mid-night and round-trips checkpoint v21", () => {
    const roles: Record<string, RoleId> = { butler: "v33", fox: "v04", raven: "v03", swan: "v28" };
    const players = makePlayers(roles);
    const state = makeState(roles, 2);
    const initial = resolveButlerAssistance(state, players);
    // normalNight order: raven (v03) -> #1, swan (v28) -> #2, fox (v04) -> #3
    expect(initial.qualifyingCalls.map((c) => c.ownerId)).toEqual(["raven", "swan", "fox"]);

    // Swap so Fox is #1 and Shepherd is #2 (exhausting charges)
    const roles2: Record<string, RoleId> = { butler: "v33", shepherd: "v30", fox: "v04", bear: "v02" };
    const players2 = makePlayers(roles2);
    let s2 = makeState(roles2, 2);
    const init2 = resolveButlerAssistance(s2, players2);
    // Order: shepherd (v30) -> #1, fox (v04) -> #2 (Master), bear (v02) -> #3
    expect(init2.qualifyingCalls.map((c) => c.ownerId)).toEqual(["shepherd", "fox", "bear"]);
    expect(init2.masterPlayerId).toBe("fox");

    // Mark Shepherd completed and exhaust Shepherd's 2 charges
    const shepherdKey = init2.qualifyingCalls[0].key;
    s2.completedScriptLineKeys = new Set([shepherdKey]);
    s2 = reconcileButlerNight(s2, s2, players2);
    s2.shepherdCharges = 2;
    const afterExhaust = resolveButlerAssistance(s2, players2);
    // Shepherd stays in slot #1 so Fox remains Master (no shift to Bear!)
    expect(afterExhaust.qualifyingCalls.map((c) => c.ownerId)).toEqual(["shepherd", "fox", "bear"]);
    expect(afterExhaust.masterPlayerId).toBe("fox");

    // Checkpoint v22 encode/decode preserves butlerNight and rejects invalid masterPlayerId
    const encoded = encodeGMCheckpoint(s2) as { version: number; state: Record<string, unknown> };
    expect(encoded.version).toBe(23);
    const decoded = decodeGMCheckpoint(encoded);
    expect(decoded?.butlerNight).toEqual(s2.butlerNight);
    expect(decodeGMCheckpoint({
      version: 23,
      state: { ...encoded.state, butlerNight: { ...s2.butlerNight, masterPlayerId: "ghost-id" } },
    })).toBeNull();

    // Unchecking Shepherd removes the persisted completed slot cleanly
    s2.completedScriptLineKeys = new Set();
    s2 = reconcileButlerNight(s2, s2, players2);
    expect(s2.butlerNight.completedCalls).toHaveLength(0);
    expect(s2.butlerNight.masterPlayerId).toBe("bear");
    expect(createButlerNightState()).toEqual({ night: null, masterPlayerId: null, masterLineKey: null, completedCalls: [] });
  });

  it("handles Housemaid dynamically appearing after poison without circularity on Priest", () => {
    const roles: Record<string, RoleId> = { butler: "v33", witch: "e02", housemaid: "v20", raven: "v03", swan: "v28" };
    const players = makePlayers(roles);
    let state = makeState(roles, 2);
    // No poison yet -> Housemaid line hidden -> raven (#1), swan (#2 Master)
    expect(resolveButlerAssistance(state, players).masterPlayerId).toBe("swan");
    // Evil Witch poisons swan -> Housemaid becomes visible (#1), raven (#2 Master!)
    state = poisonPlayer(state, "witch", "swan");
    const withPoison = resolveButlerAssistance(state, players);
    expect(withPoison.masterPlayerId).toBe("raven");
    expect(withPoison.butlerPoisoned).toBe(false);

    // Genuinely poisoned Priest is NOT skipped when it is candidate Call #2
    const priestRoles: Record<string, RoleId> = { butler: "v33", witch: "e02", raven: "v03", priest: "v25" };
    let priestState = makeState(priestRoles, 2);
    priestState = poisonPlayer(priestState, "witch", "priest");
    const priestResult = resolveButlerAssistance(priestState, makePlayers(priestRoles));
    expect(priestResult.masterPlayerId).toBe("priest");
    // Healthy Butler + Poisoned Priest -> acts healthy (false)!
    expect(isPlayerActingPoisonedWithButler("priest", new Set(), new Set(["priest"]), priestResult)).toBe(false);
    // Genuine poison stays untouched
    expect(Object.values(priestState.poisonTargetsBySource)).toContain("priest");
  });
});

describe("Butler poison, Drunkard, illusion matrix, and private GM projection", () => {
  it("satisfies every cell of the Butler poison + Drunkard matrix without mutating genuine poison", () => {
    expect(isPlayerActingPoisonedWithButler("m", new Set(), new Set(), { active: true, masterPlayerId: "m", butlerPoisoned: false })).toBe(false);
    expect(isPlayerActingPoisonedWithButler("m", new Set(), new Set(["m"]), { active: true, masterPlayerId: "m", butlerPoisoned: false })).toBe(false);
    expect(isPlayerActingPoisonedWithButler("m", new Set(), new Set(), { active: true, masterPlayerId: "m", butlerPoisoned: true })).toBe(true);
    expect(isPlayerActingPoisonedWithButler("m", new Set(), new Set(["m"]), { active: true, masterPlayerId: "m", butlerPoisoned: true })).toBe(true);
    // Drunkard Master
    expect(isPlayerActingPoisonedWithButler("m", new Set(["m"]), new Set(), { active: true, masterPlayerId: "m", butlerPoisoned: false })).toBe(true);
    expect(isPlayerActingPoisonedWithButler("m", new Set(["m"]), new Set(["m"]), { active: true, masterPlayerId: "m", butlerPoisoned: false })).toBe(true);
    expect(isPlayerActingPoisonedWithButler("m", new Set(["m"]), new Set(), { active: true, masterPlayerId: "m", butlerPoisoned: true })).toBe(false);
    expect(isPlayerActingPoisonedWithButler("m", new Set(["m"]), new Set(["m"]), { active: true, masterPlayerId: "m", butlerPoisoned: true })).toBe(false);
  });

  it("ensures illusion always wins over poison across all information resolvers", () => {
    const roles: Record<string, RoleId> = {
      butler: "v33", witch: "e02", ill: "m11", raven: "v03", bear: "v02",
      fox: "v04", monkey: "v26", washer: "a07", santa: "x01", shep: "v30", wolf: "e01",
    };
    const players = makePlayers(roles);
    let state = makeState(roles, 2);
    state = poisonPlayer(state, "witch", "butler");
    state = illusionPlayer(state, "ill", "wolf");
    const world = makePhoneWorld(state, players);
    const poisoned = true;

    // Observation (Bear/Raven)
    const obsPlayers = world.players.map((p) => ({
      id: p.id, seat_position: p.seat_position, dead: p.dead,
      evil: p.id === "wolf", illusion: p.id === "wolf", poisoned: false, alert: false,
    }));
    expect(resolveObservation("v03", "raven", poisoned, obsPlayers)).toEqual({ kind: "confused" });

    // Fox / Monkey / Washerwoman / Santa / Shepherd
    const fox = resolveFoxReveal("fox", "wolf", world);
    expect(fox?.result).toBe("confused");
    const monkey = resolveMonkeyReveal("monkey", "wolf", world);
    expect(monkey?.roleId).toBe("m11");
    const washer = resolveWasherwomanReveal("washer", "wolf", world);
    expect(washer?.confused).toBe(true);
    const santa = resolveSantaReveal("santa", "wolf", world);
    expect(santa?.effect).toBe("coal"); // illusioned -> appears evil -> naughty -> coal, even when poisoned!
    const shep = resolveShepherdReveal("shep", ["wolf", "fox"], world);
    expect(shep?.sameAlignment).toBe(false); // wolf illusioned as evil vs fox villager, even when poisoned!
  });

  it("reconciles information conditions from Butler rather than genuine Master poison", () => {
    const roles: Record<string, RoleId> = { butler: "v33", witch: "e02", raven: "v03", spyRole: "v21", target: "v10" };
    const players = makePlayers(roles);
    let state = makeState(roles, 2);
    state = poisonPlayer(state, "witch", "spyRole"); // genuine poison on Master
    state = reconcileButlerNight(state, state, players);
    expect(state.butlerNight.masterPlayerId).toBe("spyRole");

    // Capture conditions while Healthy Butler shields poisoned Lamplighter
    const cond = captureInformationConditions(state, "spyRole", false, new Set());
    expect(cond.butlerIds).toEqual(["butler"]);
    expect(cond.poisonIds).toEqual([]);

    // Adding another poison on Master keeps conditions healthy
    const before = state;
    const afterMasterPoison = poisonPlayer(state, "witch", "spyRole");
    expect(reconcileInformationConditions(before, afterMasterPoison, cond).poisoned).toBe(false);

    // Poisoning Butler flips conditions to poisoned
    const afterButlerPoison = poisonPlayer(state, "witch", "butler");
    expect(reconcileInformationConditions(before, afterButlerPoison, cond).poisoned).toBe(true);

    // Eye information reconciles using Butler's poison state
    const eyeState = resolveEyeInformation(state, "spyRole", "v21", {
      players: players.map((p) => ({ id: p.id, name: p.id, seat_position: p.seat_position })),
      abilities: powerRoles(state),
      illusions: new Set(),
      poisoned: false,
      conditions: cond,
    });
    expect(eyeState.informationResults.find((r) => r.role === "v21")?.conditions.butlerIds).toEqual(["butler"]);
    const eyeAfterButlerPoison = poisonPlayer(eyeState, "witch", "butler");
    const reconciled = reconcileCurrentInformation(
      eyeState,
      projectSourceEffects(eyeAfterButlerPoison),
      makePhoneWorld(eyeAfterButlerPoison, players),
    );
    expect(reconciled.informationResults.find((r) => r.role === "v21")?.conditions.poisoned).toBe(true);
  });

  it("formats EN/PT-PT/FR script phrasing preserving strikethrough and keeps Master private to GM display", () => {
    for (const lang of ["en", "pt", "fr"] as const) {
      const phrase = getTranslation(lang).ui.nightScript.butlerMasterAssist;
      expect(appendButlerMasterPhrase("The {Bear} growls.", lang)).toBe(`The {Bear} growls. ${phrase}`);
      expect(appendButlerMasterPhrase("~~(The {Priest} does not wake up.)~~", lang)).toBe(
        `~~(The {Priest} does not wake up.) ${phrase}~~`,
      );
      expect(appendButlerMasterPhrase("Count: 2", lang)).toBe(`Count: 2. ${phrase}`);
    }

    const roles: Record<string, RoleId> = { butler: "v33", raven: "v03", swan: "v28" };
    const state = makeState(roles, 2);
    const gmShown = gmDisplayEffects(state, powerRoles(state), resolveObjectives(state), new Set(), [], "ordinary", ["swan"]);
    expect(gmShown.swan.has("master")).toBe(true);
    expect(gmShown.raven.has("master")).toBe(false);

    // Game log snapshots never leak Master projection
    const logSnap = gmLogSnapshot(state, { id: "swan", name: "Swan" });
    expect(logSnap.effects).not.toContain("master");
  });

  it("keeps villager-aligned Spy qualifying when the only unseen non-Traveller target is a Ghost", () => {
    const roles: Record<string, RoleId> = { butler: "v33", spy: "f02", ghost: "v02", traveller: "t02" };
    const players = makePlayers(roles);
    let state = makeState(roles, 2);
    state.playerEffects = { spy: new Set(["villager_aligned"]) };
    state.permanentlyDead = new Set(["ghost"]);
    // Mark butler as already spied on so only the Ghost remains unseen.
    state = applySourceEffect(state, { source: effectSource(state, "spy", "f02"), targetId: "butler", effect: "spied_on" });

    expect(resolveButlerAssistance(state, players).qualifyingCalls.map((c) => c.ownerId)).toContain("spy");

    state = applySourceEffect(state, { source: effectSource(state, "spy", "f02"), targetId: "ghost", effect: "spied_on" });
    expect(resolveButlerAssistance(state, players).qualifyingCalls.map((c) => c.ownerId)).not.toContain("spy");
  });
});
