import { describe, expect, it } from "vitest";
import { createGMGameState, encodeGMCheckpoint } from "@/lib/gmGameState";
import { gmEffectGlows } from "@/lib/gmEffectGlows";
import { powerRoles } from "@/lib/powerUsage";
import { createDogWolfState } from "@/lib/dogWolf";
import { EMPTY_POWER_STATE } from "@/lib/powerState";
import { retainedPowerPlayers } from "@/lib/gmPlayerActionSync";
import { hasGhostDoubleVote, tribunalEligibility } from "@/lib/tribunal";

describe("GM effect glow projection", () => {
  it("keeps red-X active, suppresses ordinary permanent death, and restores retained powers and return without deleting effects", () => {
    const s = createGMGameState(); s.roleAssignments = { a: "a04" }; s.actorCopiedRole = "v03";
    s.playerEffects.a = new Set(["cursed", "immunity_full"]);
    const poisoned = new Set(["a"]), illusion = new Set(["a"]);
    const glows = () => gmEffectGlows(s, powerRoles(s, retainedPowerPlayers(s)), poisoned, illusion, undefined, retainedPowerPlayers(s)).a;
    s.playerStatuses.a = "dead-this-night";
    expect(glows()).toEqual(["poison", "illusion", "blocker", "full"]);
    s.permanentlyDead.add("a"); s.playerStatuses.a = "dead";
    const before = encodeGMCheckpoint(s);
    expect(glows()).toEqual([]); expect(encodeGMCheckpoint(s)).toEqual(before);
    s.prophecyDeadAtNight.a = 2; s.nightNumber = 3;
    expect(glows()).toEqual(["poison", "illusion", "blocker", "full"]);
    s.gameCyclePhase = "day"; expect(glows()).toEqual([]);
    s.permanentlyDead.delete("a"); s.playerStatuses.a = "alive";
    expect(glows()).toEqual(["poison", "illusion", "blocker", "full"]);
    expect(s.playerEffects.a).toEqual(new Set(["cursed", "immunity_full"]));
  });

  it("uses actual original/copied Ghost-vote and Medium participation eligibility as presentation inputs", () => {
    const s = createGMGameState(); s.gameCyclePhase = "day"; s.dayPhase = "tribunal";
    s.roleAssignments = { ankou: "m04", actor: "a04", ordinary: "v01", medium: "t10" }; s.actorCopiedRole = "m04";
    s.permanentlyDead = new Set(["ankou", "actor", "ordinary"]); s.killSources = { ankou: "executado", actor: "executado" };
    s.playerEffects.ordinary = new Set(["immunity_full"]);
    const roles = powerRoles(s);
    const voters = new Set(Object.keys(roles).filter(id => hasGhostDoubleVote(s, id, roles[id])));
    expect([...voters]).toEqual(["ankou", "actor"]);
    expect(gmEffectGlows(s, roles, voters, new Set(), undefined, voters).actor).toEqual(["poison"]);
    expect(gmEffectGlows(s, roles, voters, new Set()).actor).toEqual([]);
    const roster = Object.keys(roles).map((id, seat_position) => ({ id, seat_position }));
    const participants = tribunalEligibility(s, roster).participants;
    expect(participants.has("ordinary")).toBe(true);
    expect(gmEffectGlows(s, roles, new Set(), new Set(), undefined, participants).ordinary).toEqual(["full"]);
  });
  it("deduplicates simultaneous conditions in a stable visual order without changing saved effects", () => {
    const s = createGMGameState(); s.roleAssignments = { a: "v01" };
    s.playerEffects.a = new Set(["host", "cursed", "burned", "immunity_full", "immunity_onetime", "immunity_cupid", "lover", "evil_being"]);
    const before = encodeGMCheckpoint(s);
    expect(gmEffectGlows(s, powerRoles(s), new Set(["a"]), new Set(["a"])).a).toEqual(["poison", "illusion", "blocker", "full"]);
    expect(encodeGMCheckpoint(s)).toEqual(before);
    s.playerEffects.a = new Set(["evil_being", "lover"]);
    expect(gmEffectGlows(s, powerRoles(s), new Set(), new Set()).a).toEqual([]);
  });

  it("uses applicable continuing protection before one-time protection and keeps unknown attack scopes distinct", () => {
    const s = createGMGameState(); s.roleAssignments = { a: "v01" };
    s.playerEffects.a = new Set(["immunity_onetime", "immunity_werewolf", "immunity_execution"]);
    const glows = (kind?: Parameters<typeof gmEffectGlows>[4]) => gmEffectGlows(s, powerRoles(s), new Set(), new Set(), kind).a;
    expect(glows("group-hunt")).toEqual(["werewolf"]);
    expect(glows("execution")).toEqual(["execution"]);
    expect(glows("individual")).toEqual(["full"]);
    expect(glows()).toEqual(["full", "execution", "werewolf"]);
    expect(glows("override")).toEqual([]);
    s.playerEffects.a.add("immunity_cupid"); expect(glows()).toEqual(["cupid"]);
    s.playerEffects.a.add("immunity_full"); expect(glows()).toEqual(["full"]);
    expect(s.playerEffects.a.has("immunity_onetime")).toBe(true);
  });

  it("respects intrinsic protection scope, poison, coal and Hunter's permanent death", () => {
    const s = createGMGameState(); s.roleAssignments = { hood: "v08b", hunter: "v08", witch: "e02" };
    s.playerEffects.hood = new Set(["immunity_onetime"]);
    const glows = (poisoned = new Set<string>(), kind?: Parameters<typeof gmEffectGlows>[4]) => gmEffectGlows(s, powerRoles(s), poisoned, new Set(), kind);
    expect(glows().hood).toEqual(["full", "werewolf"]);
    s.playerStatuses.hunter = "dead-this-night"; expect(glows(new Set(), "group-hunt").hood).toEqual(["werewolf"]);
    expect(glows(new Set(["hood"]), "group-hunt").hood).toEqual(["poison", "full"]);
    s.permanentlyDead.add("hunter"); expect(glows(new Set(), "group-hunt").hood).toEqual(["full"]);
    expect(glows(new Set(["witch"]), "individual").witch).toEqual(["poison", "full"]);
    expect(glows(new Set(["witch"]), "execution").witch).toEqual(["poison"]);
    s.playerEffects.witch = new Set(["coal"]);
    expect(glows(new Set(["witch"])).witch).toEqual(["poison", "blocker"]);
  });

  it.each(["Actor", "Dog", "Mime", "Collector"])("derives the acquired intrinsic power for %s rather than the printed card", variant => {
    const s = createGMGameState();
    const role = variant === "Actor" ? "a04" : variant === "Dog" ? "a02" : variant === "Mime" ? "a03" : "t05";
    s.roleAssignments = { a: role };
    if (variant === "Actor") s.actorCopiedRole = "e02";
    if (variant === "Dog") s.dogWolfStates.a = { ...createDogWolfState(), independentRole: "e02" };
    if (variant === "Mime") s.mimeMechanicalRole = "e02";
    if (variant === "Collector") s.collectorCopies.a = { id: "copy", role: "e02", playerId: "dead", expiresAfterNight: 3, powerState: { ...EMPTY_POWER_STATE } };
    expect(gmEffectGlows(s, powerRoles(s), new Set(["a"]), new Set(), "individual").a).toEqual(["poison", "full"]);
  });
});
