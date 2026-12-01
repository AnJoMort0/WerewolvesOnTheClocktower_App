import { encodeActorCharacter, getEffectiveRoleAssignments } from "@/lib/actor";
import { getDogActorCopiedRoleForDisplay, getDogWolfAbilityRoleAssignments, getDogWolfObjectiveRoleAssignments } from "@/lib/dogWolf";
import { encodeDrunkardCharacter } from "@/lib/drunkard";
import type { GMGameState } from "@/lib/gmGameState";
import { encodePlayerCharacterMetadata, OBJECTIVE_EFFECT_IDS, type ObjectiveEffectId } from "@/lib/playerCharacter";
import { isProphecyRetentionActive } from "@/lib/prophecy";
import { EVIL_ROLES, isWerewolfRole, type RoleId } from "@/lib/roles";
import { isSoloObjective, projectAlignmentEffects } from "@/lib/alignment";

type Player = {
  id: string;
  seat_position: number | null;
  is_traveller: boolean;
  traveller_alignment: "villager" | "evil" | null;
};

/** Compute the phone projection from the same state being committed. */
export function projectGMCharacters(game: GMGameState, roster: readonly Player[]): Record<string, string> {
  const { roleAssignments, actorCopiedRole, drunkardReplacementRole, dogWolfStates, permanentlyDead,
    mimeMechanicalRole, mimeCornerRole, mimeCopiedRole, boneCollectorCopiedRole, prophecyDeadAtNight,
    playerEffects, alignmentOverrides, advancedEnabled, nightNumber, gameCyclePhase, dayPhase } = game;
  const entries = Object.entries(roleAssignments);
  const ownerOf = (role: RoleId) => entries.find(([, current]) => current === role)?.[0];
  const actorId = ownerOf("a04");
  const mimeId = ownerOf("a03");
  const drunkardId = ownerOf("a01");
  const boneCollectorId = ownerOf("t05");
  const phase = gameCyclePhase === "day" ? dayPhase : gameCyclePhase;
  const retained = new Set(Object.entries(prophecyDeadAtNight)
    .filter(([, night]) => isProphecyRetentionActive(night + 1, { phase, number: nightNumber }))
    .map(([id]) => id));
  const effective = getEffectiveRoleAssignments(roleAssignments, actorCopiedRole, drunkardReplacementRole);
  const sources = { ...effective };
  if (boneCollectorId && boneCollectorCopiedRole) sources[boneCollectorId] = boneCollectorCopiedRole;
  const abilities = getDogWolfAbilityRoleAssignments(sources, dogWolfStates, permanentlyDead, retained);
  if (mimeId && mimeMechanicalRole) abilities[mimeId] = mimeMechanicalRole;
  const objectiveSources = { ...effective };
  if (drunkardId) objectiveSources[drunkardId] = "a01";
  if (actorId && actorCopiedRole === "a01") objectiveSources[actorId] = "a01";
  if (mimeId) objectiveSources[mimeId] = "a03";
  if (boneCollectorId) objectiveSources[boneCollectorId] = "t05";
  const objectives = { ...getDogWolfObjectiveRoleAssignments({ ...objectiveSources, ...alignmentOverrides }, dogWolfStates), ...alignmentOverrides };
  const knownWolves = roster.filter(player => player.seat_position !== null &&
    ((abilities[player.id] && isWerewolfRole(abilities[player.id])) || playerEffects[player.id]?.has("werewolf_turned")))
    .map(player => player.id);
  const rosterById = new Map(roster.map(player => [player.id, player]));

  return Object.fromEntries(entries.filter(([id]) => rosterById.has(id)).map(([id, role]) => {
    const player = rosterById.get(id);
    const travellerIsEvil = !!(player?.is_traveller && player.traveller_alignment === "evil");
    const dog = dogWolfStates[id];
    const ownerId = dog?.ownerPlayerId;
    const alignmentOverride = alignmentOverrides[id] ?? (ownerId && !dog?.objectiveRoleOverride ? alignmentOverrides[ownerId] : undefined);
    const dogPower = abilities[id] && abilities[id] !== "a02" ? abilities[id] : null;
    const ownerRole = ownerId ? dogPower ?? effective[ownerId] : dog && dogPower;
    const objective = objectives[id] ?? null;
    const effects = new Set<ObjectiveEffectId>(OBJECTIVE_EFFECT_IDS.filter(effect => playerEffects[id]?.has(effect)));
    if (ownerId && !dog?.objectiveRoleOverride) {
      for (const effect of OBJECTIVE_EFFECT_IDS) if (playerEffects[ownerId]?.has(effect)) effects.add(effect);
      if (objectives[ownerId] && EVIL_ROLES.includes(objectives[ownerId])) effects.add("evil_being");
    }
    if (!alignmentOverrides[id] && travellerIsEvil) effects.add("evil_being");
    const identity = id === actorId ? encodeActorCharacter(actorCopiedRole, drunkardReplacementRole)
      : id === drunkardId && drunkardReplacementRole ? encodeDrunkardCharacter(drunkardReplacementRole) : role;
    return [id, encodePlayerCharacterMetadata(identity, {
      advancedEnabled,
      ownerRole: (id === mimeId ? mimeCornerRole : null) ?? ownerRole ?? null,
      ownerPlayerId: ownerId,
      objectiveRole: alignmentOverrides[id] || ownerId || isSoloObjective(objective) ? objective : null,
      objectiveEffects: [...projectAlignmentEffects(effects, alignmentOverride)].filter((effect): effect is ObjectiveEffectId => OBJECTIVE_EFFECT_IDS.some(id => id === effect)),
      knownWerewolfPlayerIds: alignmentOverrides[id] === "e02" || (!alignmentOverrides[id] && travellerIsEvil) ? knownWolves : undefined,
      mimeCopiedRole: id === mimeId ? mimeCopiedRole : null,
      boneCollectorCopiedRole: id === boneCollectorId ? boneCollectorCopiedRole : null,
      dogActorCopiedRole: getDogActorCopiedRoleForDisplay(dog, actorId ?? null, actorCopiedRole, drunkardReplacementRole),
      prophecyRetainedUntilNight: prophecyDeadAtNight[id] === undefined ? null : prophecyDeadAtNight[id] + 1,
    })];
  }));
}
