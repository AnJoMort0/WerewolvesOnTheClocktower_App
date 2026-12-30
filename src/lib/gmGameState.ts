import { isChronicle, type Notice } from "./chronicle";
import { isSelectionActions, type SelectionAction } from "./selectionActions";
import { isCollectorCopies, type CollectorCopy } from "@/lib/collector";
import { EMPTY_POWER_STATE, isPowerState } from "@/lib/powerState";
import type { DogWolfStates } from "@/lib/dogWolf";
import { normalizeStatusEffect, type PlayerStatus, type StatusEffect } from "@/lib/effects";
import { TRAVELLER_ROLES, hasSpyInformationPool, isCopyableRole, isRoleId, type RoleId } from "@/lib/roles";
import { normalizeGameLogEvents, type GameLogEvent } from "@/lib/gameLog";
import type { AutomaticWinKind } from "@/lib/victory";
import type { Json } from "@/integrations/supabase/types";
import { createSourceEffects, isSourceEffects } from "@/lib/sourceEffects";
import { createGameplayState, isGameplayState } from "@/lib/gameplayActions";
import { isReturnActions, type ReturnAction } from "@/lib/returnActions";
import { isObjectiveActions, type ObjectiveAction } from "@/lib/objectiveActions";
import type { AlignmentObjective } from "@/lib/alignment";
import { createRelationships, isRelationships } from "./relationships";
import { isInformationResults, type InformationResult, type InformationConditions } from "./information";
import { isSavedPhoneSessions, type PhoneSession } from "./phoneActions";
import { isClothingCleanings, type ClothingCleaning } from "./observations";
import { isJesterExecutions, type JesterExecution } from "./jester";
import { createButlerNightState, isButlerNightState, type ButlerNightState } from "./butler";
import { createDisguiserState, isDisguiserState, type DisguiserState } from "./disguiser";

export function createGMGameState() {
  return {
    ...EMPTY_POWER_STATE,
    gameplay: createGameplayState(),
    selectionActions: [] as SelectionAction[],
    relationships: createRelationships(),
    sourceEffects: createSourceEffects(),
    informationResults: [] as InformationResult[],
    phoneSessions: {} as Record<string, PhoneSession>,
    clothingCleanings: [] as ClothingCleaning[],
    jesterExecutions: [] as JesterExecution[],
    butlerNight: createButlerNightState() as ButlerNightState,
    disguiser: createDisguiserState() as DisguiserState,
    powerAllocationIds: ({}) as Record<string, string>,
    returnActions: ([]) as ReturnAction[],
    roleAssignments: ({}) as Record<string, RoleId>,
    displayRoles: null as Record<string, RoleId> | null,
    rolesAssigned: false,
    preferredRoles: [] as RoleId[],
    pendingChanges: false,
    advancedEnabled: false,
    beginnerMode: false,
    beginnerPlayerIds: new Set<string>(),
    pendingTravellerRoles: {} as Record<string, RoleId>,
    nightNumber: 1,
    playerStatuses: ({}) as Record<string, PlayerStatus>,
    permanentlyDead: new Set<string>(),
    poisonTargetsBySource: ({}) as Record<string, string>,
    illusionTargetsBySource: ({}) as Record<string, string>,
    lastNightDeadPlayerIds: ([]) as string[],
    nightTargetedPlayerIds: new Set<string>(),
    rustedKnightLinkedDeath: (null) as string | null,
    tetanusSourcePlayerIds: ({}) as Record<string, string>,
    gameCyclePhase: ("night") as "night" | "day" | "tribunal",
    dayPhase: ("day") as "day" | "tribunal",
    killSources: ({}) as Record<string, string>,
    savedLoverSuicideIds: ([]) as string[],
    killSourcePlayerIds: ({}) as Record<string, string>,
    witchDeathNight: (null) as number | null,
    playerEffects: ({}) as Record<string, Set<StatusEffect>>,
    clothesPersistentCharredPlayerIds: new Set<string>(),
    clothesBaselineKey: "",
    dayKilledPlayerIds: ([]) as string[],
    paranoidKillName: (null) as string | null,
    prophecyDeadAtNight: ({}) as Record<string, number>,
    packHuntTargets: ([]) as string[],
    alignmentOverrides: ({}) as Record<string, AlignmentObjective>,
    objectiveSupportTargets: ({}) as Record<string, string>,
    objectiveActions: ([]) as ObjectiveAction[],
    travellerUses: ({}) as Record<string, number>,
    cubSecondHunt: false,
    astronomerBlocksWerewolvesTonight: false,
    declinedAutomaticVictory: (null) as { kind: AutomaticWinKind; signature: string } | null,
    completedScriptLineKeys: new Set<string>(),
    completedScriptLineActors: ({}) as Record<string, string[]>,
    usedNightPowerKeys: new Set<string>(),
    trackedActedTonightPlayerIds: new Set<string>(),
    trackedAlertPlayerIds: new Set<string>(),
    colossusUsedPlayerIds: new Set<string>(),
    colossusNightSeed: Math.random(),
    usedTravellerPowerIds: new Set<string>(),
    bureaucratUsesByPlayer: ({}) as Record<string, number>,
    werewolfDeathFlags: ({}) as Record<string, boolean>,
    scriptActionLineKeys: new Set<string>(),
    chronicle: [] as Notice[],
    gameLogEvents: ([]) as GameLogEvent[],
    actorIdolUses: 0,
    actorCopiedRole: (null) as RoleId | null,
    actorCopyNoticeNight: (null) as number | null,
    actorPowerState: { ...EMPTY_POWER_STATE },
    mimeCopiedRole: (null) as RoleId | null,
    mimeMechanicalRole: (null) as RoleId | null,
    mimeCornerRole: (null) as RoleId | null,
    mimePowerState: { ...EMPTY_POWER_STATE },
    collectorCopies: ({}) as Record<string, CollectorCopy>,
    drunkardReplacementRole: (null) as RoleId | null,
    drunkardPowerState: { ...EMPTY_POWER_STATE },
    dogWolfStates: ({}) as DogWolfStates,
    sourcedEffectTargets: ({}) as Record<string, Partial<Record<StatusEffect, string>>>,
    spiderCaughtBySource: ({}) as Record<string, string[]>,
  };
}

export type GMGameState = ReturnType<typeof createGMGameState>;

const GM_CHECKPOINT_VERSION = 22;
const SET_FIELDS = [
  "beginnerPlayerIds",
  "permanentlyDead", "nightTargetedPlayerIds", "clothesPersistentCharredPlayerIds", "completedScriptLineKeys",
  "usedNightPowerKeys", "trackedActedTonightPlayerIds", "trackedAlertPlayerIds", "colossusUsedPlayerIds",
  "usedTravellerPowerIds", "scriptActionLineKeys",
] as const satisfies readonly (keyof GMGameState)[];

type SetField = typeof SET_FIELDS[number];
type SerializedState = Omit<GMGameState, SetField | "playerEffects">
  & Record<SetField, string[]> & { playerEffects: Record<string, StatusEffect[]> };

export function encodeGMCheckpoint(state: GMGameState): Json {
  const serialized: SerializedState = {
    ...state,
    beginnerPlayerIds: [...state.beginnerPlayerIds],
    permanentlyDead: [...state.permanentlyDead],
    nightTargetedPlayerIds: [...state.nightTargetedPlayerIds],
    clothesPersistentCharredPlayerIds: [...state.clothesPersistentCharredPlayerIds],
    completedScriptLineKeys: [...state.completedScriptLineKeys],
    usedNightPowerKeys: [...state.usedNightPowerKeys],
    trackedActedTonightPlayerIds: [...state.trackedActedTonightPlayerIds],
    trackedAlertPlayerIds: [...state.trackedAlertPlayerIds],
    colossusUsedPlayerIds: [...state.colossusUsedPlayerIds],
    usedTravellerPowerIds: [...state.usedTravellerPowerIds],
    scriptActionLineKeys: [...state.scriptActionLineKeys],
    playerEffects: Object.fromEntries(Object.entries(state.playerEffects).map(([id, effects]) => [id, [...effects]])),
  };
  return { version: GM_CHECKPOINT_VERSION, state: serialized };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === "string");

/** New games only: every field is required in the current version. */
export function decodeGMCheckpoint(checkpoint: unknown): GMGameState | null {
  if (!isRecord(checkpoint) || checkpoint.version !== GM_CHECKPOINT_VERSION || !isRecord(checkpoint.state)) return null;
  const wire = checkpoint.state;
  if (!isJesterExecutions(wire.jesterExecutions)) return null;
  if (!isButlerNightState(wire.butlerNight)) return null;
  if (!isDisguiserState(wire.disguiser)) return null;
  const jesterExecutions = wire.jesterExecutions;
  const butlerNight = wire.butlerNight;
  const disguiser = wire.disguiser;
  if (wire.displayRoles !== null && (!isRecord(wire.displayRoles) || Object.values(wire.displayRoles).some(role => !isRoleId(role)))) return null;
  if (!isPowerState(wire)) return null;
  if (!isInformationResults(wire.informationResults) || !isSavedPhoneSessions(wire.phoneSessions) || !isClothingCleanings(wire.clothingCleanings)) return null;
  if (!isRecord(wire.pendingTravellerRoles) || Object.values(wire.pendingTravellerRoles).some(role => !isRoleId(role) || !TRAVELLER_ROLES.includes(role))) return null;
  if (!isChronicle(wire.chronicle) || !isRelationships(wire.relationships)) return null;
  const relationships = wire.relationships;
  if (!isObjectiveActions(wire.objectiveActions) || !isRecord(wire.objectiveSupportTargets)
    || !isRecord(wire.alignmentOverrides) || !isRecord(wire.roleAssignments)) return null;
  const supportTargets = wire.objectiveSupportTargets, overrides = wire.alignmentOverrides, assignments = wire.roleAssignments;
  if (Object.entries(supportTargets).some(([id, target]) => typeof target !== "string" || !target.length || target.length > 200
    || !assignments[id] || !assignments[target] || !["s02", "as01b"].includes(String(overrides[id])))
    || Object.entries(overrides).some(([id, role]) => !assignments[id] || !["v01", "e02", "s01", "s02", "as01b"].includes(String(role))
      || (role === "s02" || role === "as01b") && !supportTargets[id])) return null;
  if (!isReturnActions(wire.returnActions) || !isRecord(wire.powerAllocationIds)
    || Object.values(wire.powerAllocationIds).some(id => typeof id !== "string" || !id.length)) return null;
  if (!isSelectionActions(wire.selectionActions)) return null;
  if (![wire.actorPowerState, wire.mimePowerState, wire.drunkardPowerState].every(isPowerState)) return null;
  if (!isCollectorCopies(wire.collectorCopies) || !isSourceEffects(wire.sourceEffects) || !isGameplayState(wire.gameplay, wire.nightNumber)) return null;
  const defaults = createGMGameState();
  for (const [key, sample] of Object.entries(defaults)) {
    const value = wire[key];
    if (value === undefined) return null;
    if (sample instanceof Set) {
      if (!isStringList(value)) return null;
      continue;
    }
    if (Array.isArray(sample) && !Array.isArray(value)) return null;
    if (isRecord(sample) && !isRecord(value)) return null;
    if (sample !== null && typeof sample !== "object" && typeof value !== typeof sample) return null;
    if (typeof sample === "number" && !Number.isFinite(value)) return null;
  }
  if (!Array.isArray(wire.preferredRoles) || !wire.preferredRoles.every(isRoleId)) return null;
  if (!isRecord(wire.roleAssignments) || Object.values(wire.roleAssignments).some(role => !isRoleId(role))
    || !isRecord(wire.alignmentOverrides) || Object.values(wire.alignmentOverrides).some(role => !isRoleId(role))
    || !isRecord(wire.playerStatuses) || Object.values(wire.playerStatuses).some(status =>
      status !== "alive" && status !== "dead" && status !== "dead-this-night" && status !== "poisoned")
    || !isRecord(wire.playerEffects) || Object.values(wire.playerEffects).some(effects =>
      !isStringList(effects) || effects.some(effect => normalizeStatusEffect(effect) !== effect))
    || !["night", "day", "tribunal"].some(phase => phase === wire.gameCyclePhase)
    || (wire.dayPhase !== "day" && wire.dayPhase !== "tribunal")
    || typeof wire.nightNumber !== "number" || !Number.isSafeInteger(wire.nightNumber) || wire.nightNumber < 1
    || [wire.actorCopiedRole, wire.mimeCopiedRole, wire.mimeMechanicalRole, wire.mimeCornerRole,
      wire.drunkardReplacementRole].some(role => role !== null && !isCopyableRole(role))
    || !isRecord(wire.dogWolfStates) || Object.values(wire.dogWolfStates).some(dog => !isRecord(dog)
      || !isPowerState(dog.powerState)
      || [dog.independentRole, dog.actorCopiedRole].some(role => role !== null && !isCopyableRole(role)))
    || Object.values(wire.playerEffects).filter(effects => Array.isArray(effects) && effects.includes("lover")).length > 2) return null;


  const gameplay = wire.gameplay;
  const savedEffects = wire.sourceEffects;
  if (!hasSpyInformationPool(Object.values(assignments) as RoleId[])) return null;
  if (wire.selectionActions.some(a => a.cycleId !== gameplay.cycle.id || a.targetId !== null && !assignments[a.targetId]
    || !a.source.playerId || !assignments[a.source.playerId]
    || a.revivedDeathIds.some(id => !gameplay.deaths.records.some(d => d.id === id))
    || a.consequenceIds.some(id => !gameplay.deaths.consequences.some(c => c.id === id))
    || a.endedEffectIds.some(id => !savedEffects.applications.some(e => e.id === id)))) return null;
  if (butlerNight.masterPlayerId !== null && !assignments[butlerNight.masterPlayerId]) return null;
  if (butlerNight.completedCalls.some(call => !assignments[call.ownerId])) return null;
  if (disguiser.stack.some(entry => !assignments[entry.targetPlayerId]
    || entry.attackId !== null && !gameplay.attacks.events.some(e => e.id === entry.attackId && e.kind === "attack" && e.attackKind === "group-hunt"))) return null;
  const validConditions = (conditions: InformationConditions | undefined) => !conditions || !!assignments[conditions.receiverId]
    && (conditions.butlerIds === undefined || conditions.butlerIds.every(id => !!assignments[id]))
    && (conditions.disguise === undefined || conditions.disguise === null || !!assignments[conditions.disguise.targetPlayerId])
    && conditions.poisonIds.every(id => savedEffects.applications.some(a => a.id === id && a.effect === "poison"))
    && Object.entries(conditions.illusionIds).every(([playerId, ids]) => !!assignments[playerId] && ids.every(id => savedEffects.applications.some(a => a.id === id && a.effect === "illusion")));
  if (wire.informationResults.some(r => r.cycleId !== gameplay.cycle.id || !assignments[r.receiverId] || !validConditions(r.conditions)
    || r.targetIds.some(id => !assignments[id]) || r.requiredDeathIds.some(id => !gameplay.deaths.records.some(d => d.id === id)))
    || Object.values(wire.phoneSessions).some(s => !validConditions(s.conditions) || s.sourcePlayerId !== null && !assignments[s.sourcePlayerId]
      || s.participantIds.some(id => !assignments[id]) || s.resolvedTargetPlayerIds?.some(id => !assignments[id])
      || s.eligibleTargetPlayerIds?.some(id => !assignments[id])
      || s.jesterExecutionId !== undefined && !jesterExecutions.some(e => e.deathId === s.jesterExecutionId && e.playerId === s.sourcePlayerId)
      || s.requiredDeathIds?.some(id => !gameplay.deaths.records.some(d => d.id === id)))) return null;
  if (wire.relationships.actions.some(a => [...a.before, ...a.added, ...a.removed].some(id => !assignments[id])
    || a.source?.playerId && !assignments[a.source.playerId]
    || a.requiredDeathIds.some(id => !gameplay.deaths.records.some(d => d.id === id)))
    || relationships.concealedLovers.some(c => [c.playerId, ...c.members].some(id => !assignments[id]))
    || wire.relationships.cupidSupport.some(s => !assignments[s.source.playerId ?? ""]
      || s.requiredDeathIds.some(id => !gameplay.deaths.records.some(d => d.id === id)))
    || gameplay.attacks.events.some(e => e.kind === "attack" && e.relationshipActionIds?.some(id => !relationships.actions.some(a => a.id === id)))) return null;
  const applications = wire.sourceEffects.applications;
  if (wire.jesterExecutions.some(e => !assignments[e.playerId]
    || !gameplay.deaths.records.some(d => d.id === e.deathId && d.playerId === e.playerId && d.ability === "m09" && e.night === d.nightNumber + 1)
    || (e.resolution ? [...e.resolution.markedPlayerIds, e.resolution.selectedId, ...(e.resolution.actualId ? [e.resolution.actualId] : [])] : []).some(id => !assignments[id]))) return null;
  const appIds = new Set(applications.map(a => a.id));
  if (wire.objectiveActions.some(a => !assignments[a.targetId] || !assignments[a.selectedTargetId]
    || a.source?.playerId && !assignments[a.source.playerId]
    || a.requiredDeathIds.some(id => !gameplay.deaths.records.some(d => d.id === id))
    || [a.before, a.after].some(s => s.supportedPlayerId && !assignments[s.supportedPlayerId])
    || a.effectIds.some(id => !applications.some(effect => effect.id === id && effect.actionId === a.id)))) return null;
  if (wire.returnActions.some(a => a.effectIds.some(id => !appIds.has(id))
    || a.requiredDeathIds.some(id => !gameplay.deaths.records.some(d => d.id === id))
    || a.kind === "angel" && !gameplay.deaths.records.some(d => d.id === a.deathId && d.playerId === a.targetId)
    || a.kind === "conversion" && a.cycleId === gameplay.cycle.id && a.saveIds.some(id => !gameplay.attacks.events.some(e => e.id === id && e.kind === "save")))) return null;
  if (applications.some(a => a.requiredDeathIds.some(id => !gameplay.deaths.records.some(d => d.id === id))
    || a.endedByDeathId !== undefined && !gameplay.deaths.records.some(d => d.id === a.endedByDeathId
      && d.playerId === (a.effect === "cursed" && a.source.mechanicalRole === "m07" ? a.source.playerId : a.targetId)))
    || applications.some(a => a.relationshipActionIds?.some(id => !relationships.actions.some(r => r.id === id)))
    || gameplay.attacks.events.some(e => e.kind === "protection" && e.effectApplications?.some(id => !appIds.has(id)))) return null;

  const serialized = wire as SerializedState;
  const sets = Object.fromEntries(SET_FIELDS.map(key => [key, new Set(serialized[key])])) as Pick<GMGameState, SetField>;
  return { ...serialized, ...sets, gameLogEvents: normalizeGameLogEvents(serialized.gameLogEvents),
    playerEffects: Object.fromEntries(Object.entries(serialized.playerEffects).map(([id, effects]) => [id, new Set(effects)])),
  };
}
