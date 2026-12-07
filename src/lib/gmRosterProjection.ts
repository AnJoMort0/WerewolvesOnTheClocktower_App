import { encodeActorCharacter, getEffectiveRoleAssignments } from "@/lib/actor";
import { getDogActorCopiedRoleForDisplay } from "@/lib/dogWolf";
import { encodeDrunkardCharacter } from "@/lib/drunkard";
import type { GMGameState } from "@/lib/gmGameState";
import { encodePlayerCharacterMetadata, type ObjectiveEffectId } from "@/lib/playerCharacter";
import { isProphecyRetentionActive } from "@/lib/prophecy";
import { isWerewolfRole, type RoleId } from "@/lib/roles";
import { resolveObjectives, objectiveRole } from "./objectives";
import { conversionDisablesPower } from "@/lib/returnActions";
import { powerRoles } from "@/lib/powerUsage";

type Player = {
  id: string;
  name?: string;
  seat_position: number | null;
  is_traveller: boolean;
  traveller_alignment: "villager" | "evil" | null;
};

/** Compute the phone projection from the same state being committed. */
export function projectGMCharacters(game: GMGameState, roster: readonly Player[]): Record<string, string> {
  const { roleAssignments, actorCopiedRole, drunkardReplacementRole, dogWolfStates,
    mimeCornerRole, mimeCopiedRole, collectorCopies, prophecyDeadAtNight,
    playerEffects, alignmentOverrides, advancedEnabled, nightNumber, gameCyclePhase, dayPhase } = game;
  const entries = Object.entries(roleAssignments);
  const ownerOf = (role: RoleId) => entries.find(([, current]) => current === role)?.[0];
  const actorId = ownerOf("a04");
  const mimeId = ownerOf("a03");
  const drunkardId = ownerOf("a01");
  const phase = gameCyclePhase === "day" ? dayPhase : gameCyclePhase;
  const retained = new Set(Object.entries(prophecyDeadAtNight)
    .filter(([, night]) => isProphecyRetentionActive(night + 1, { phase, number: nightNumber }))
    .map(([id]) => id));
  const effective = getEffectiveRoleAssignments(roleAssignments, actorCopiedRole, drunkardReplacementRole);
  const abilities = powerRoles(game, retained);
  const objectives = resolveObjectives(game, roster);
  const knownWolves = roster.filter(player => player.seat_position !== null &&
    ((abilities[player.id] && isWerewolfRole(abilities[player.id])) || playerEffects[player.id]?.has("werewolf_turned")))
    .map(player => player.id);
  const rosterById = new Map(roster.map(player => [player.id, player]));

  return Object.fromEntries(entries.filter(([id]) => rosterById.has(id)).map(([id, role]) => {
    const dog = dogWolfStates[id];
    const ownerId = dog?.ownerPlayerId;
    const dogPower = abilities[id] && abilities[id] !== "a02" ? abilities[id] : null;
    const ownerRole = ownerId ? dogPower ?? effective[ownerId] : dog && dogPower;
    const objective = objectives[id];
    // The replaced Lover is explicitly not told about Secret Lover's substitution.
    const concealed = game.relationships.concealedLovers.find(c => c.playerId === id && !playerEffects[id]?.has("lover")
      && !game.objectiveActions.some(a => a.targetId === id && !a.reverted && !c.objectiveActionIds.includes(a.id)));
    const privateObjective = concealed ? { ref: { kind: "lovers" as const }, supporter: false } : objective;
    const effects: ObjectiveEffectId[] = privateObjective.ref.kind === "village" ? ["villager_aligned"]
      : privateObjective.ref.kind === "werewolves" ? ["evil_being"] : [];
    const identity = id === actorId ? encodeActorCharacter(actorCopiedRole, drunkardReplacementRole)
      : id === drunkardId && drunkardReplacementRole ? encodeDrunkardCharacter(drunkardReplacementRole) : role;
    return [id, encodePlayerCharacterMetadata(identity, {
      advancedEnabled,
      cupidCoupleNames: abilities[id] === "s01" || game.relationships.cupidSupport.some(s => s.source.playerId === id)
        ? (concealed?.members ?? Object.keys(playerEffects).filter(pid => playerEffects[pid].has("lover"))).map(pid => rosterById.get(pid)?.name ?? "") : undefined,
      powersDisabled: conversionDisablesPower(game, id, abilities[id]),
      ownerRole: (id === mimeId ? mimeCornerRole : null) ?? ownerRole ?? null,
      ownerPlayerId: ownerId,
      objectiveRole: objectiveRole(privateObjective),
      effectiveObjective: privateObjective,
      objectiveSourceName: "playerId" in privateObjective.ref ? rosterById.get(privateObjective.ref.playerId)?.name : undefined,
      objectiveEffects: effects,
      knownWerewolfPlayerIds: alignmentOverrides[id] === "e02" || (!alignmentOverrides[id] && rosterById.get(id)?.traveller_alignment === "evil") ? knownWolves : undefined,
      mimeCopiedRole: id === mimeId ? mimeCopiedRole : null,
      boneCollectorCopiedRole: collectorCopies[id]?.role ?? null,
      dogActorCopiedRole: getDogActorCopiedRoleForDisplay(dog, actorId ?? null, actorCopiedRole, drunkardReplacementRole),
      prophecyRetainedUntilNight: prophecyDeadAtNight[id] === undefined ? null : prophecyDeadAtNight[id] + 1,
    })];
  }));
}
