import { getEffectiveRoleAssignments } from "./actor";
import { canColossusRetaliate, placeColossusLines } from "./colossus";
import { getDogWolfPlayerIds } from "./dogWolf";
import type { StatusEffect } from "./effects";
import { hasOtherLivingWerewolf, type WhiteWolfPlayerState } from "./gameRules";
import type { GMGameState } from "./gmGameState";
import { getTranslation, type Language } from "./i18n";
import { jesterTargetPools } from "./jester";
import { NORMAL_NIGHT_STEPS } from "./nightScript";
import { resolveObjectives, type ObjectiveRosterPlayer } from "./objectives";
import { PHONE_MODE } from "./phoneActionModes";
import { CHARGE_POWERS, EMPTY_POWER_STATE, type PowerState } from "./powerState";
import { powerRoles } from "./powerUsage";
import { isProphecyRetentionActive } from "./prophecy";
import { conversionDisablesPower } from "./returnActions";
import { ROLES, isRoleId, type RoleId } from "./roles";
import { enemyDiedSinceLastNight, sourceHasHistory } from "./sourceEffects";
import { replayAttacks } from "./attackResolution";
import { vigilanteCompleted, vigilanteEligible } from "./vigilante";

export type ButlerQualifyingCall = {
  key: string;
  ownerId: string;
  order: number;
};

export type ButlerNightState = {
  night: number | null;
  masterPlayerId: string | null;
  masterLineKey: string | null;
  completedCalls: ButlerQualifyingCall[];
};

export type ButlerRosterPlayer = ObjectiveRosterPlayer & {
  seat_position: number | null;
  is_traveller?: boolean | null;
  traveller_state?: string | null;
};

export type ButlerAssistance = {
  active: boolean;
  masterPlayerId: string | null;
  masterLineKey: string | null;
  butlerIds: string[];
  butlerPoisoned: boolean;
  qualifyingCalls: ButlerQualifyingCall[];
};

const BLOCKING_EFFECTS: readonly StatusEffect[] = ["coal", "burned", "cursed", "host"];

export function createButlerNightState(): ButlerNightState {
  return { night: null, masterPlayerId: null, masterLineKey: null, completedCalls: [] };
}

export function isButlerNightState(value: unknown): value is ButlerNightState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  const id = (x: unknown): x is string => typeof x === "string" && x.length > 0 && x.length <= 300;
  const validNight = v.night === null || (typeof v.night === "number" && Number.isSafeInteger(v.night) && v.night >= 2);
  const validMaster = v.masterPlayerId === null || id(v.masterPlayerId);
  const validKey = v.masterLineKey === null || id(v.masterLineKey);
  if (!validNight || !validMaster || !validKey) return false;
  if (!Array.isArray(v.completedCalls) || v.completedCalls.length > 200) return false;
  const seen = new Set<string>();
  return v.completedCalls.every((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
    const e = entry as Record<string, unknown>;
    if (!id(e.key) || !id(e.ownerId) || seen.has(e.key)) return false;
    if (typeof e.order !== "number" || !Number.isSafeInteger(e.order) || e.order < 0 || e.order > 500) return false;
    seen.add(e.key);
    return true;
  });
}

function getProphecyGhostPlayerIds(state: GMGameState): Set<string> {
  const ids = new Set<string>();
  const phase = state.gameCyclePhase === "day" ? state.dayPhase : state.gameCyclePhase;
  for (const [playerId, deathNight] of Object.entries(state.prophecyDeadAtNight)) {
    if (isProphecyRetentionActive(deathNight + 1, { phase, number: state.nightNumber })) ids.add(playerId);
  }
  return ids;
}

function getProphecyScriptGhostIds(state: GMGameState): Set<string> {
  const ids = new Set<string>();
  for (const [playerId, deathNight] of Object.entries(state.prophecyDeadAtNight)) {
    if (state.nightNumber === deathNight + 1) ids.add(playerId);
  }
  return ids;
}

function isBlocked(state: GMGameState, playerId: string): boolean {
  const effects = state.playerEffects[playerId];
  return !!effects && BLOCKING_EFFECTS.some((effect) => effects.has(effect));
}

function isTravellerPlayer(
  ownerId: string,
  baseRole: RoleId | undefined,
  rosterById: Map<string, ButlerRosterPlayer>,
): boolean {
  const player = rosterById.get(ownerId);
  if (player?.is_traveller === true || player?.traveller_state != null || player?.traveller_alignment != null) {
    return true;
  }
  return !!baseRole && isRoleId(baseRole) && ROLES[baseRole].category === "t";
}

function getIndependentPowerStates(
  state: GMGameState,
  dogWolfPlayerIds: readonly string[],
): Record<string, PowerState> {
  const states: Record<string, PowerState> = {};
  const actorPlayerId = Object.entries(state.roleAssignments).find(([, role]) => role === "a04")?.[0] ?? null;
  const drunkardPlayerId = Object.entries(state.roleAssignments).find(([, role]) => role === "a01")?.[0] ?? null;
  const mimePlayerId = Object.entries(state.roleAssignments).find(([, role]) => role === "a03")?.[0] ?? null;
  for (const [id, role] of Object.entries(state.roleAssignments)) {
    if (role === "x01" || role === "v30") {
      states[id] = { ...EMPTY_POWER_STATE, santaCoalCharges: state.santaCoalCharges, shepherdCharges: state.shepherdCharges };
    }
  }
  if (actorPlayerId && state.actorCopiedRole && state.actorCopiedRole !== "a02") {
    states[actorPlayerId] = state.actorPowerState;
  }
  if (mimePlayerId && state.mimeMechanicalRole) {
    states[mimePlayerId] = state.mimePowerState;
  }
  for (const [id, copy] of Object.entries(state.collectorCopies)) {
    states[id] = copy.powerState;
  }
  if (drunkardPlayerId && state.drunkardReplacementRole) {
    states[drunkardPlayerId] = state.drunkardPowerState;
  }
  for (const dogPlayerId of dogWolfPlayerIds) {
    const dogState = state.dogWolfStates[dogPlayerId];
    if (dogState) states[dogPlayerId] = dogState.powerState;
  }
  return states;
}

/** Living (including red-X) or Prophecy-retained active Butler players from Night 2 onward. */
export function activeButlerPlayerIds(state: GMGameState): string[] {
  if (state.gameCyclePhase !== "night" || state.nightNumber < 2) return [];
  const prophecyPowerIds = getProphecyGhostPlayerIds(state);
  const abilities = powerRoles(state, prophecyPowerIds);
  return Object.entries(abilities)
    .filter(([id, role]) => (
      role === "v33"
      && (!state.permanentlyDead.has(id) && state.playerStatuses[id] !== "dead" || prophecyPowerIds.has(id))
      && !isBlocked(state, id)
      && !conversionDisablesPower(state, id, role)
    ))
    .map(([id]) => id)
    .sort();
}

type NormalNightCandidate = {
  key: string;
  step: (typeof NORMAL_NIGHT_STEPS)[number];
  progressOrder: number | null;
  ownerId: string | null;
  actorLine?: boolean;
  dogWolfLine?: boolean;
  dogWolfStandalone?: boolean;
  mimeLine?: boolean;
  drunkardLine?: boolean;
  actorNotice?: boolean;
};

/**
 * Determine tonight's Butler assistance strictly from the authoritative checkpoint
 * and roster. Normal night calls only (ignores Night 1 and secondNight setup lines),
 * ignores all Travellers, counts shared/paired lines once under the primary owner,
 * and keeps completed qualifying calls anchored across mid-night charge exhaustion.
 */
export function resolveButlerAssistance(
  state: GMGameState,
  players: readonly ButlerRosterPlayer[] = [],
): ButlerAssistance {
  const butlerIds = activeButlerPlayerIds(state);
  if (butlerIds.length === 0) {
    return {
      active: false,
      masterPlayerId: null,
      masterLineKey: null,
      butlerIds: [],
      butlerPoisoned: false,
      qualifyingCalls: [],
    };
  }

  const poisoned = new Set(Object.values(state.poisonTargetsBySource));
  const butlerSet = new Set(butlerIds);
  const butlerPoisoned = butlerIds.some((id) => poisoned.has(id));
  const rosterById = new Map(players.map((p) => [p.id, p]));
  const rosterList: ButlerRosterPlayer[] = players.length > 0
    ? [...players]
    : Object.keys(state.roleAssignments).map((id) => ({ id, seat_position: 0 }));

  const prophecyPowerIds = getProphecyGhostPlayerIds(state);
  const prophecyGhostIds = getProphecyScriptGhostIds(state);
  const abilities = powerRoles(state, prophecyPowerIds);
  const effectiveRoleAssignments = getEffectiveRoleAssignments(
    state.roleAssignments,
    state.actorCopiedRole,
    state.drunkardReplacementRole,
  );
  const objectives = resolveObjectives(state, rosterList);

  const actorPlayerId = Object.entries(state.roleAssignments).find(([, role]) => role === "a04")?.[0] ?? null;
  const drunkardPlayerId = Object.entries(state.roleAssignments).find(([, role]) => role === "a01")?.[0] ?? null;
  const mimePlayerId = Object.entries(state.roleAssignments).find(([, role]) => role === "a03")?.[0] ?? null;
  const baseRoleAssignments = state.roleAssignments;
  const effectiveActorCopiedRole = state.actorCopiedRole;
  const drunkardReplacementRole = drunkardPlayerId
    ? effectiveRoleAssignments[drunkardPlayerId] ?? null
    : effectiveActorCopiedRole === "a01" && actorPlayerId
      ? effectiveRoleAssignments[actorPlayerId] ?? null
      : null;
  const drunkardMechanicPlayerIds = new Set<string>();
  if (drunkardPlayerId) drunkardMechanicPlayerIds.add(drunkardPlayerId);
  if (effectiveActorCopiedRole === "a01" && actorPlayerId) drunkardMechanicPlayerIds.add(actorPlayerId);

  const dogWolfPlayerIds = getDogWolfPlayerIds(baseRoleAssignments, actorPlayerId, effectiveActorCopiedRole);
  for (const [id, copy] of Object.entries(state.collectorCopies)) {
    if (copy.role === "a02" && !dogWolfPlayerIds.includes(id)) dogWolfPlayerIds.push(id);
  }
  const independentPowerStates = getIndependentPowerStates(state, dogWolfPlayerIds);

  const powerlessIds = new Set<string>(
    Object.keys(abilities).filter((id) => conversionDisablesPower(state, id, abilities[id])),
  );
  for (const [id, role] of Object.entries(abilities)) {
    if (role === "v26" && (independentPowerStates[id]?.monkeyDisabled ?? state.monkeyDisabled)
      || state.playerEffects[id]?.has("coal")) {
      powerlessIds.add(id);
    }
  }
  // Keep this night's resolved monkey line eligible for reopening/counting consistency.
  for (const session of Object.values(state.phoneSessions)) {
    if (session.mode === PHONE_MODE.MONKEY_TAMER_REVEAL && session.sourcePlayerId && session.monkeyReveal) {
      powerlessIds.delete(session.sourcePlayerId);
    }
  }

  const effectivelyDead = new Set<string>(state.permanentlyDead);
  powerlessIds.forEach((id) => effectivelyDead.add(id));

  const getRolePlayerId = (role: RoleId): string | undefined => (
    Object.entries(abilities).find(([id, r]) => r === role && !state.permanentlyDead.has(id))?.[0]
    ?? Object.entries(effectiveRoleAssignments).find(([id, r]) => r === role && !state.permanentlyDead.has(id))?.[0]
  );

  // Condition keys mirror GMRoom.tsx exactly.
  const attacks = replayAttacks(state.gameplay.attacks);
  const seerVictims = new Set(attacks.successful.filter((a) => a.attackKind === "group-hunt").map((a) => a.targetId));
  const colossusAttackedPlayerIds = attacks.successful
    .filter((a) => a.attackKind === "group-hunt" && abilities[a.targetId] === "v27" && !state.permanentlyDead.has(a.targetId))
    .map((a) => a.targetId);

  const spiderWebbedDiedSourcePlayerIds = (() => {
    const deadWebbed = Object.entries(state.playerEffects)
      .filter(([pid, effects]) => (effects.has("webbed") || effects.has("webbed_dog")) && state.permanentlyDead.has(pid))
      .map(([pid]) => pid);
    if (deadWebbed.length === 0) return [];
    const sourcedTargets = new Set(
      Object.values(state.sourcedEffectTargets)
        .map((targets) => targets.webbed ?? targets.webbed_dog)
        .filter((target): target is string => !!target),
    );
    const hasLegacyUnsourced = deadWebbed.some((pid) => !sourcedTargets.has(pid));
    return Object.entries(abilities).flatMap(([sourceId, role]) => {
      if (role !== "v23" || state.permanentlyDead.has(sourceId)) return [];
      const targetId = state.sourcedEffectTargets[sourceId]?.webbed ?? state.sourcedEffectTargets[sourceId]?.webbed_dog;
      if (targetId) return state.permanentlyDead.has(targetId) ? [sourceId] : [];
      return hasLegacyUnsourced && baseRoleAssignments[sourceId] === "v23" ? [sourceId] : [];
    });
  })();

  const deathTriggeredSourcePlayerIds: Record<string, string[]> = {
    jesterExecuted: [
      ...new Set([
        ...Object.keys(jesterTargetPools(state, rosterList)),
        ...Object.values(state.phoneSessions).flatMap((s) => (
          s.mode === PHONE_MODE.JESTER_ASSASSINATION && s.completed && s.sourcePlayerId ? [s.sourcePlayerId] : []
        )),
      ]),
    ],
    colossusAttacked: colossusAttackedPlayerIds.filter((id) => canColossusRetaliate({
      abilityRole: abilities[id],
      redX: state.playerStatuses[id] === "dead-this-night",
      dead: state.permanentlyDead.has(id) || state.playerStatuses[id] === "dead",
      powerless: powerlessIds.has(id),
      attackedByWerewolves: true,
      used: state.colossusUsedPlayerIds.has(id),
      host: !!state.playerEffects[id]?.has("host"),
      burned: !!state.playerEffects[id]?.has("burned"),
    })),
    hunterDied: state.lastNightDeadPlayerIds.filter((playerId) => (
      baseRoleAssignments[playerId] === "v08"
      || abilities[playerId] === "v08"
      || (playerId === actorPlayerId && effectiveActorCopiedRole === "v08")
    )),
    soldierDied: state.lastNightDeadPlayerIds.filter((playerId) => state.playerEffects[playerId]?.has("soldier")),
    spiderWebbedDied: spiderWebbedDiedSourcePlayerIds,
  };

  const hunterId = getRolePlayerId("v08");
  const redHoodId = Object.entries(abilities).find(([, r]) => r === "v08b")?.[0];
  const whiteWolfId = Object.entries(abilities).find(([, role]) => role === "s02")?.[0];
  const whiteWolfPlayers: WhiteWolfPlayerState[] = rosterList.map((player) => ({
    id: player.id,
    role: abilities[player.id],
    alive: !state.permanentlyDead.has(player.id) && state.playerStatuses[player.id] !== "dead",
    werewolfTurned: !!state.playerEffects[player.id]?.has("werewolf_turned"),
  }));
  const hasAliveLover = Object.entries(state.playerEffects).some(([playerId, effects]) => (
    effects.has("lover")
    && !state.permanentlyDead.has(playerId)
    && state.playerStatuses[playerId] !== "dead"
    && state.playerStatuses[playerId] !== "dead-this-night"
  ));
  const inGamePlayerIds = rosterList.filter((p) => p.seat_position !== null).map((p) => p.id);

  const conditionKeys: Record<string, boolean> = {
    jesterExecuted: deathTriggeredSourcePlayerIds.jesterExecuted.length > 0,
    vigilanteCanAct: vigilanteEligible(state),
    vigilanteEligible: vigilanteEligible(state) || vigilanteCompleted(state),
    hunterDied: deathTriggeredSourcePlayerIds.hunterDied.length > 0,
    colossusAttacked: deathTriggeredSourcePlayerIds.colossusAttacked.length > 0,
    redHoodExecuted: !!(redHoodId && state.killSources[redHoodId] === "executado"
      && state.lastNightDeadPlayerIds.includes(redHoodId) && hunterId && !state.permanentlyDead.has(hunterId)),
    soldierDied: deathTriggeredSourcePlayerIds.soldierDied.length > 0,
    whitewolfNight: state.nightNumber % 3 === 0,
    whitewolfSolo: !!whiteWolfId && !hasOtherLivingWerewolf(whiteWolfPlayers, whiteWolfId),
    cubSecondHunt: state.cubSecondHunt && !state.astronomerBlocksWerewolvesTonight,
    astronomerBlocksWerewolvesTonight: state.astronomerBlocksWerewolvesTonight,
    enemyDied: enemyDiedSinceLastNight(state),
    hasRedXPlayers: Object.values(state.playerStatuses).some((s) => s === "dead-this-night"),
    graveRobberHasTargets: Object.entries(state.playerStatuses).some(
      ([pid, s]) => s === "dead-this-night" && effectiveRoleAssignments[pid] !== "a05",
    ),
    houseMaidVisible: poisoned.size > 0,
    poisonedCharacterPresent: poisoned.size > 0,
    pyromaniacVisible: Object.values(state.playerEffects).some((e) => e.has("acquitted")),
    cupidHasCharges: hasAliveLover && (
      state.mimeMechanicalRole === "s01"
      || state.cupidCharges < CHARGE_POWERS.s01.max
      || Object.entries(independentPowerStates).some(([pid, ps]) => abilities[pid] === "s01" && ps.cupidCharges < CHARGE_POWERS.s01.max)
    ),
    bigBadWolfHasCharges: state.mimeMechanicalRole === "m01"
      || state.bigBadWolfCharges < CHARGE_POWERS.m01.max
      || Object.entries(independentPowerStates).some(([pid, ps]) => abilities[pid] === "m01" && ps.bigBadWolfCharges < CHARGE_POWERS.m01.max),
    vampireWolfHasCharges: seerVictims.size > 0 && (
      state.mimeMechanicalRole === "m03"
      || !state.vampireWolfUsed
      || Object.entries(independentPowerStates).some(([pid, ps]) => abilities[pid] === "m03" && !ps.vampireWolfUsed)
    ),
    werewolfSeerHasCharges: seerVictims.size > 0 || state.informationResults.some((r) => r.role === "m02"),
    spiderWebbedDied: spiderWebbedDiedSourcePlayerIds.length > 0,
    spiderHasCaught: Object.values(state.playerEffects).some((e) => e.has("caught") || e.has("caught_dog")),
    spyHasUnseen: state.informationResults.some((r) => r.role === "f02")
      || Object.entries(abilities).some(([source, role]) => (
        role === "f02" && inGamePlayerIds.some((pid) => (
          pid !== source
          && !state.permanentlyDead.has(pid)
          && !isTravellerPlayer(pid, baseRoleAssignments[pid], rosterById)
          && !sourceHasHistory(state, source, pid, ["spied_on"])
        ))
      )),
  };

  const shouldShowFortuneTellerLine = state.lastNightDeadPlayerIds.length > 0;
  const isLineRelevant = (step: (typeof NORMAL_NIGHT_STEPS)[number], assignments: Record<string, RoleId>): boolean => {
    if (!step.requires) return true;
    if (["jesterExecuted", "hunterDied", "soldierDied", "redHoodExecuted", "colossusAttacked"].includes(step.conditionKey ?? "")) {
      return true;
    }
    return step.requires.some((r) => {
      const holders = Object.entries(assignments).filter(([, role]) => role === r);
      return holders.length > 0 && holders.some(([pid]) => !effectivelyDead.has(pid) || prophecyGhostIds.has(pid));
    });
  };
  const filterStep = (step: (typeof NORMAL_NIGHT_STEPS)[number], sourcePlayerId?: string, sourceRole?: RoleId): boolean => {
    const assignments = sourcePlayerId && sourceRole
      ? { ...effectiveRoleAssignments, [sourcePlayerId]: sourceRole }
      : effectiveRoleAssignments;
    const powerState = sourcePlayerId ? independentPowerStates[sourcePlayerId] : undefined;
    const limitedRole = step.requires?.length === 1 ? step.requires[0] : null;
    if (limitedRole === "x01" || limitedRole === "v30") {
      const id = sourcePlayerId ?? Object.entries(abilities).find(([pid, role]) => role === limitedRole && !effectivelyDead.has(pid))?.[0];
      const ps = id ? independentPowerStates[id] : undefined;
      if (ps && (limitedRole === "x01" ? ps.santaCoalCharges >= CHARGE_POWERS.x01.max : ps.shepherdCharges >= CHARGE_POWERS.v30.max)) {
        return false;
      }
    }
    if (!isLineRelevant(step, assignments)) return false;
    if (step.conditionKey && !conditionKeys[step.conditionKey]) return false;
    if (step.requires?.length === 1 && step.requires[0] === "e03" && (powerState?.shamanCharges ?? state.shamanCharges) >= 2) return false;
    if (step.requires?.length === 1 && step.requires[0] === "e04" && !shouldShowFortuneTellerLine) return false;
    if (step.requires?.length === 1 && step.requires[0] === "v04" && state.foxDisabled) {
      const copiedFoxAvailable = sourceRole === "v04" && !powerState?.foxDisabled;
      const nestedActorFoxAvailable = effectiveActorCopiedRole === "a01" && drunkardReplacementRole === "v04" && !state.actorPowerState.foxDisabled;
      if (!copiedFoxAvailable && !nestedActorFoxAvailable) return false;
    }
    return true;
  };

  const candidates: NormalNightCandidate[] = [];
  const mimeMechanicalRole = state.mimeMechanicalRole;
  const shouldShowMimeCopiedStep = (step: (typeof NORMAL_NIGHT_STEPS)[number]): boolean => {
    if (step.conditionKey && !conditionKeys[step.conditionKey]) return false;
    if (step.requires?.length === 1 && step.requires[0] === "e04" && !shouldShowFortuneTellerLine) return false;
    return true;
  };
  const getMimeCopiedStep = (): { step: (typeof NORMAL_NIGHT_STEPS)[number]; index: number } | null => {
    if (!mimeMechanicalRole || mimeMechanicalRole === "v27") return null;
    const isSharedWolf = (step: (typeof NORMAL_NIGHT_STEPS)[number]) => (step.requires?.length ?? 0) > 1 && !!step.requires?.includes("e01") && !!step.requires?.includes("m01");
    if (mimeMechanicalRole === "e01") {
      const index = NORMAL_NIGHT_STEPS.findIndex(isSharedWolf);
      return index >= 0 ? { step: NORMAL_NIGHT_STEPS[index], index } : null;
    }
    if (mimeMechanicalRole === "v08") {
      const index = NORMAL_NIGHT_STEPS.findIndex((s) => s.requires?.length === 1 && s.requires[0] === "v08" && s.conditionKey === "hunterDied");
      return index >= 0 ? { step: NORMAL_NIGHT_STEPS[index], index } : null;
    }
    const index = NORMAL_NIGHT_STEPS.findIndex((s) => (
      s.requires?.includes(mimeMechanicalRole)
      && !isSharedWolf(s)
      && !(mimeMechanicalRole === "v23" && s.conditionKey === "spiderWebbedDied")
      && shouldShowMimeCopiedStep(s)
    ));
    if (index >= 0) return { step: NORMAL_NIGHT_STEPS[index], index };
    if (mimeMechanicalRole === "v10" || mimeMechanicalRole === "v18") {
      return { step: { id: `mime-${mimeMechanicalRole}`, requires: [mimeMechanicalRole] }, index: NORMAL_NIGHT_STEPS.findIndex((s) => s.requires?.length === 1 && s.requires[0] === "a03") };
    }
    return null;
  };

  NORMAL_NIGHT_STEPS.forEach((step, index) => {
    const deathSourceIds = step.conditionKey ? deathTriggeredSourcePlayerIds[step.conditionKey] ?? [] : [];
    const isDeathOwned = step.conditionKey === "jesterExecuted" || step.conditionKey === "hunterDied" || step.conditionKey === "soldierDied";
    if (step.conditionKey === "colossusAttacked" || step.conditionKey === "spiderWebbedDied") {
      if (!filterStep(step)) return;
      for (const sourceId of deathSourceIds) {
        candidates.push({
          key: `${state.nightNumber}:normal:${index}:death:${sourceId}`,
          step,
          progressOrder: index,
          ownerId: sourceId,
          actorLine: sourceId === actorPlayerId,
          mimeLine: sourceId === mimePlayerId,
          drunkardLine: drunkardMechanicPlayerIds.has(sourceId),
          dogWolfLine: dogWolfPlayerIds.includes(sourceId),
        });
      }
      return;
    }
    if (isDeathOwned && filterStep(step) && deathSourceIds.length > 0) {
      for (const sourceId of deathSourceIds) {
        candidates.push({
          key: `${state.nightNumber}:normal:${index}:death:${sourceId}`,
          step,
          progressOrder: index,
          ownerId: sourceId,
          actorLine: step.conditionKey === "hunterDied" && sourceId === actorPlayerId && effectiveActorCopiedRole === "v08",
          dogWolfLine: dogWolfPlayerIds.includes(sourceId),
        });
      }
      return;
    }

    const isCopiedRoleLine = !!effectiveActorCopiedRole && !!actorPlayerId && !!step.requires?.includes(effectiveActorCopiedRole);
    const actorCanPerform = !!actorPlayerId
      && (!state.permanentlyDead.has(actorPlayerId) || prophecyGhostIds.has(actorPlayerId))
      && !(step.requires?.includes("v26") && effectivelyDead.has(actorPlayerId));
    const isSharedCopiedRoleLine = isCopiedRoleLine && actorCanPerform && (step.requires?.length ?? 0) > 1;
    const originalRolePlayerId = effectiveActorCopiedRole
      ? Object.entries(baseRoleAssignments).find(([pid, role]) => (
        pid !== actorPlayerId && role === effectiveActorCopiedRole && (!effectivelyDead.has(pid) || prophecyGhostIds.has(pid))
      ))?.[0]
      : undefined;
    const hasOriginalRolePlayer = !!originalRolePlayerId;
    const isDrunkardRoleLine = !!drunkardReplacementRole
      && drunkardMechanicPlayerIds.size > 0
      && !!step.requires?.includes(drunkardReplacementRole);
    const activeDrunkardIds = [...drunkardMechanicPlayerIds]
      .filter((pid) => !state.permanentlyDead.has(pid) || prophecyGhostIds.has(pid))
      .filter((pid) => !dogWolfPlayerIds.includes(pid))
      .filter((pid) => !(pid === actorPlayerId && drunkardReplacementRole === "v04" && state.actorPowerState.foxDisabled));
    const hasOriginalDrunkardRolePlayer = !!drunkardReplacementRole && Object.entries(baseRoleAssignments)
      .some(([pid, role]) => !drunkardMechanicPlayerIds.has(pid) && role === drunkardReplacementRole && (!effectivelyDead.has(pid) || prophecyGhostIds.has(pid)));
    const actorAllowsStandard = !isCopiedRoleLine || hasOriginalRolePlayer || isSharedCopiedRoleLine;
    const drunkardAllowsStandard = !isDrunkardRoleLine || hasOriginalDrunkardRolePlayer;

    const isActiveMimeReveal = !!mimeMechanicalRole && !!mimePlayerId && step.requires?.length === 1 && step.requires[0] === "a03";
    const mimeCanPerform = !!mimePlayerId
      && (!state.permanentlyDead.has(mimePlayerId) || prophecyGhostIds.has(mimePlayerId))
      && !(mimeMechanicalRole === "v26" && effectivelyDead.has(mimePlayerId));
    if (isActiveMimeReveal && mimeCanPerform) {
      const copied = getMimeCopiedStep();
      if (copied) {
        candidates.push({
          key: `${state.nightNumber}:normal:${index}:mime`,
          step: copied.step,
          progressOrder: index,
          ownerId: mimePlayerId,
          mimeLine: true,
        });
      }
    }

    const isGamblerLine = step.requires?.length === 1 && step.requires[0] === "t02";
    if (isGamblerLine && filterStep(step)) {
      Object.entries(baseRoleAssignments)
        .filter(([, role]) => role === "t02")
        .filter(([pid]) => !effectivelyDead.has(pid) || prophecyGhostIds.has(pid))
        .forEach(([sourceId]) => {
          candidates.push({
            key: `${state.nightNumber}:normal:${index}:gambler:${sourceId}`,
            step,
            progressOrder: index,
            ownerId: sourceId,
          });
        });
    }

    if (!isGamblerLine && !isActiveMimeReveal && filterStep(step) && actorAllowsStandard && drunkardAllowsStandard) {
      const standardSourceId = step.requires?.length === 1
        ? Object.entries(effectiveRoleAssignments).find(([, role]) => role === step.requires?.[0])?.[0]
        : step.conditionKey === "redHoodExecuted"
          ? hunterId
          : undefined;
      const sourceHasCaught = step.conditionKey !== "spiderHasCaught"
        || !standardSourceId
        || (state.spiderCaughtBySource[standardSourceId]?.length ?? 0) > 0;
      if (sourceHasCaught) {
        const ownerId = isCopiedRoleLine && step.requires?.length === 1
          ? (originalRolePlayerId ?? null)
          : (standardSourceId ?? null);
        candidates.push({
          key: `${state.nightNumber}:normal:${step.conditionKey === "cubSecondHunt" ? "cubSecondHunt" : index}`,
          step,
          progressOrder: index,
          ownerId,
        });
      }
    }

    if (isCopiedRoleLine && !isSharedCopiedRoleLine && actorCanPerform && actorPlayerId) {
      const conditionMatches = (!step.conditionKey || !!conditionKeys[step.conditionKey])
        && (step.conditionKey !== "spiderHasCaught" || (state.spiderCaughtBySource[actorPlayerId]?.length ?? 0) > 0);
      const actorHasCharges = !(step.requires?.length === 1 && (
        step.requires[0] === "e03" && state.actorPowerState.shamanCharges >= CHARGE_POWERS.e03.max
        || step.requires[0] === "x01" && state.actorPowerState.santaCoalCharges >= CHARGE_POWERS.x01.max
        || step.requires[0] === "v30" && state.actorPowerState.shepherdCharges >= CHARGE_POWERS.v30.max
      ));
      const actorFoxEnabled = !(step.requires?.length === 1 && step.requires[0] === "v04" && state.actorPowerState.foxDisabled);
      const actorFTVisible = !(step.requires?.length === 1 && step.requires[0] === "e04" && !shouldShowFortuneTellerLine);
      if (conditionMatches && actorHasCharges && actorFoxEnabled && actorFTVisible) {
        candidates.push({
          key: `${state.nightNumber}:normal:${index}:actor`,
          step,
          progressOrder: index,
          ownerId: actorPlayerId,
          actorLine: true,
        });
      }
    }

    if (isDrunkardRoleLine && activeDrunkardIds.length > 0 && filterStep(step)) {
      for (const sourceId of activeDrunkardIds) {
        candidates.push({
          key: `${state.nightNumber}:normal:${index}:drunkard:${sourceId}`,
          step,
          progressOrder: index,
          ownerId: sourceId,
          actorLine: sourceId === actorPlayerId && effectiveActorCopiedRole === "a01",
          drunkardLine: true,
        });
      }
    }

    for (const dogId of dogWolfPlayerIds) {
      if (state.permanentlyDead.has(dogId) && !prophecyGhostIds.has(dogId)) continue;
      const dogState = state.dogWolfStates[dogId];
      const ownerPlayerId = dogState?.ownerPlayerId;
      if (!ownerPlayerId || dogState.ownerSelectedNight === state.nightNumber) continue;
      if (state.permanentlyDead.has(ownerPlayerId) && !dogState.actorModeActive) continue;
      const abilityRole = abilities[dogId];
      if (!abilityRole || !step.requires?.includes(abilityRole)) continue;
      if (abilityRole === "v26" && effectivelyDead.has(dogId)) continue;
      if (step.conditionKey === "enemyDied" && abilityRole === "m05") {
        if (!(dogState.enemyPlayerIds ?? []).some((pid) => state.permanentlyDead.has(pid))) continue;
      } else if (step.conditionKey && !conditionKeys[step.conditionKey]) {
        continue;
      }
      if (step.conditionKey === "spiderHasCaught" && (state.spiderCaughtBySource[dogId]?.length ?? 0) === 0) continue;
      const ps = independentPowerStates[dogId];
      if (abilityRole === "e03" && (ps?.shamanCharges ?? 0) >= CHARGE_POWERS.e03.max) continue;
      if (abilityRole === "x01" && (ps?.santaCoalCharges ?? 0) >= CHARGE_POWERS.x01.max) continue;
      if (abilityRole === "v30" && (ps?.shepherdCharges ?? 0) >= CHARGE_POWERS.v30.max) continue;
      if (abilityRole === "v04" && ps?.foxDisabled) continue;
      candidates.push({
        key: `${state.nightNumber}:normal:${index}:dog:${dogId}`,
        step,
        progressOrder: index,
        ownerId: dogId,
        dogWolfLine: true,
        dogWolfStandalone: !!dogState.actorModeActive || abilityRole === "m05",
      });
    }
  });

  // Bone Collector copied calls.
  for (const [collectorId, copy] of Object.entries(state.collectorCopies)) {
    if (state.permanentlyDead.has(collectorId) || state.playerEffects[collectorId]?.has("cursed")) continue;
    const copiedRole = abilities[collectorId] ?? copy.role;
    if (copiedRole === "v27") continue;
    NORMAL_NIGHT_STEPS.forEach((step, index) => {
      if (
        step.requires?.includes(copiedRole)
        && !(step.requires.length === 1 && step.requires[0] === "a03")
        && step.conditionKey !== "spiderWebbedDied"
        && filterStep(step, collectorId, copiedRole)
      ) {
        candidates.push({
          key: `${state.nightNumber}:normal:bone-collector:${collectorId}:${copiedRole}:${index}`,
          step,
          progressOrder: index,
          ownerId: collectorId,
        });
      }
    });
  }

  // Match NightScript ordering: Vigilante eligibility, Colossus placement, final Vigilante.
  const eligible = candidates.filter((item) => (
    item.step.conditionKey !== "vigilanteEligible"
    || conditionKeys.vigilanteCanAct !== false
    || state.completedScriptLineKeys.has(item.key)
  ));
  const placed = placeColossusLines(
    eligible,
    (item) => item.step.conditionKey === "colossusAttacked",
    (item) => item.step.phoneMode === PHONE_MODE.WEREWOLF_HUNT && !item.mimeLine,
    state.colossusNightSeed,
    (item) => item.ownerId ?? item.key,
    { getOrder: (item) => item.progressOrder, lastOrder: NORMAL_NIGHT_STEPS.length - 2 },
  );
  const isFinalVigilante = (item: NormalNightCandidate) => (
    item.step.phoneMode === PHONE_MODE.VIGILANTE_ASSASSINATION && item.progressOrder !== null && !item.mimeLine
  );
  const ordered = [...placed.filter((item) => !isFinalVigilante(item)), ...placed.filter(isFinalVigilante)];

  // Resolve paired Dog/owner sharing so Dog + owner count as 1 under the primary owner only.
  const isPairedDogLine = (item: NormalNightCandidate): boolean => {
    if (!item.dogWolfLine || item.dogWolfStandalone || !item.ownerId) return false;
    const owner = state.dogWolfStates[item.ownerId]?.ownerPlayerId;
    if (!owner) return false;
    return ordered.some((orig) => (
      !orig.dogWolfLine && orig.step === item.step && orig.ownerId === owner
    ));
  };

  const isCallCompleted = (key: string): boolean => (
    state.completedScriptLineKeys.has(key)
    || (state.completedScriptLineActors[key]?.length ?? 0) > 0
    || Object.values(state.phoneSessions).some((session) => session.lineKey === key && session.completed && !session.ignored)
  );

  const isQualifyingOwner = (ownerId: string | null): ownerId is string => {
    if (!ownerId) return false;
    if (butlerSet.has(ownerId) || abilities[ownerId] === "v33") return false;
    if (isTravellerPlayer(ownerId, baseRoleAssignments[ownerId], rosterById)) return false;
    if (objectives[ownerId]?.ref.kind !== "village") return false;
    return true;
  };

  const persistedCompleted = state.butlerNight.night === state.nightNumber
    ? state.butlerNight.completedCalls.filter((call) => isCallCompleted(call.key) && isQualifyingOwner(call.ownerId))
    : [];
  const persistedByKey = new Map(persistedCompleted.map((call) => [call.key, call]));

  // Merge active ordered lines with any persisted completed calls that exhausted mid-night.
  const seenKeys = new Set<string>();
  const combined: Array<{ call: ButlerQualifyingCall; live: boolean; order: number; rank: number; role: RoleId | undefined }> = [];
  ordered.forEach((item, rank) => {
    if (item.actorNotice || isPairedDogLine(item)) return;
    const ownerId = item.ownerId;
    if (!isQualifyingOwner(ownerId)) return;
    if (isBlocked(state, ownerId) || powerlessIds.has(ownerId)) return;
    if (seenKeys.has(item.key)) return;
    seenKeys.add(item.key);
    const order = item.progressOrder ?? NORMAL_NIGHT_STEPS.length;
    combined.push({
      call: { key: item.key, ownerId, order },
      live: true,
      order,
      rank,
      role: abilities[ownerId],
    });
  });

  persistedCompleted.forEach((call, idx) => {
    if (seenKeys.has(call.key)) return;
    seenKeys.add(call.key);
    combined.push({
      call,
      live: false,
      order: call.order,
      rank: ordered.length + idx,
      role: abilities[call.ownerId],
    });
  });

  combined.sort((a, b) => a.order - b.order || a.rank - b.rank);

  const qualifyingCalls: ButlerQualifyingCall[] = [];
  for (const entry of combined) {
    const alreadyDone = persistedByKey.has(entry.call.key) || isCallCompleted(entry.call.key);
    // Avoid poison-cycle circularity: genuinely poisoned Priest/Grave Robber cannot be Call #1
    // (unless already completed), while still remaining eligible as Call #2 so Healthy Butler
    // can restore them and Poisoned Butler keeps them poisoned without oscillation.
    if (
      entry.live
      && !alreadyDone
      && qualifyingCalls.length === 0
      && (entry.role === "v25" || entry.role === "a05")
      && poisoned.has(entry.call.ownerId)
    ) {
      continue;
    }
    qualifyingCalls.push(entry.call);
  }

  const master = qualifyingCalls[1] ?? null;
  return {
    active: true,
    masterPlayerId: master?.ownerId ?? null,
    masterLineKey: master?.key ?? null,
    butlerIds,
    butlerPoisoned,
    qualifyingCalls,
  };
}

function sameButlerState(a: ButlerNightState, b: ButlerNightState): boolean {
  if (a.night !== b.night || a.masterPlayerId !== b.masterPlayerId || a.masterLineKey !== b.masterLineKey) return false;
  if (a.completedCalls.length !== b.completedCalls.length) return false;
  return a.completedCalls.every((entry, idx) => {
    const other = b.completedCalls[idx];
    return entry.key === other.key && entry.ownerId === other.ownerId && entry.order === other.order;
  });
}

/**
 * Reconcile persisted Butler night tracking inside a GM command so completed qualifying
 * calls survive mid-night exhaustion while reverted or phase-ended nights clear cleanly.
 */
export function reconcileButlerNight(
  _before: GMGameState,
  state: GMGameState,
  players: readonly ButlerRosterPlayer[] = [],
): GMGameState {
  if (state.gameCyclePhase !== "night" || state.nightNumber < 2) {
    const empty = createButlerNightState();
    return sameButlerState(state.butlerNight, empty) ? state : { ...state, butlerNight: empty };
  }
  const assistance = resolveButlerAssistance(state, players);
  if (!assistance.active) {
    const empty = createButlerNightState();
    return sameButlerState(state.butlerNight, empty) ? state : { ...state, butlerNight: empty };
  }
  const completedCalls = assistance.qualifyingCalls.filter((call) => (
    state.completedScriptLineKeys.has(call.key)
    || (state.completedScriptLineActors[call.key]?.length ?? 0) > 0
    || Object.values(state.phoneSessions).some((session) => session.lineKey === call.key && session.completed && !session.ignored)
  ));
  const next: ButlerNightState = {
    night: state.nightNumber,
    masterPlayerId: assistance.masterPlayerId,
    masterLineKey: assistance.masterLineKey,
    completedCalls,
  };
  return sameButlerState(state.butlerNight, next) ? state : { ...state, butlerNight: next };
}

/**
 * Resolve effective acting-poisoned state with Butler override on the current Master.
 * Never mutates genuine poison badges or sources; Drunkard inversion applies on top of
 * the Butler-effective poison state.
 */
export function isPlayerActingPoisonedWithButler(
  playerId: string | null | undefined,
  drunkardPlayerIds: string | Iterable<string> | null | undefined,
  poisonedPlayerIds: string | Iterable<string> | null | undefined,
  butler?: Pick<ButlerAssistance, "active" | "masterPlayerId" | "butlerPoisoned"> | null,
): boolean {
  if (!playerId) return false;
  const usesDrunkard = typeof drunkardPlayerIds === "string"
    ? playerId === drunkardPlayerIds
    : !!drunkardPlayerIds && new Set(drunkardPlayerIds).has(playerId);
  const genuinePoison = typeof poisonedPlayerIds === "string"
    ? playerId === poisonedPlayerIds
    : !!poisonedPlayerIds && new Set(poisonedPlayerIds).has(playerId);
  const effectivePoison = butler?.active && butler.masterPlayerId === playerId
    ? butler.butlerPoisoned
    : genuinePoison;
  return usesDrunkard ? !effectivePoison : effectivePoison;
}

/** Append localized Butler accompaniment phrasing, preserving ~~strikethrough~~ wrappers. */
export function appendButlerMasterPhrase(text: string, lang: Language): string {
  const phrase = getTranslation(lang).ui.nightScript.butlerMasterAssist;
  const struck = text.startsWith("~~") && text.endsWith("~~");
  const core = (struck ? text.slice(2, -2) : text).trimEnd();
  const punctuated = /[.!?:)]$/.test(core) ? core : `${core}.`;
  const combined = `${punctuated} ${phrase}`;
  return struck ? `~~${combined}~~` : combined;
}
