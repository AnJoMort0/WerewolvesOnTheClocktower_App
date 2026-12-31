import { isAbilityGhost, type TravellerState } from "./travellers";
import { CHARGE_POWERS } from "@/lib/powerState";
import { broadAlignment, resolveSantaReveal, resolveShepherdReveal, type SantaReveal, type ShepherdReveal } from "./characterInformation";
import { EVIL_ROLES, ROLES, WEREWOLF_ROLES, isCopyableRole, isRoleId, type RoleId } from "@/lib/roles";
import type { ScriptLine } from "@/lib/nightScript";
import { isColossusTarget } from "@/lib/colossus";
import { PHONE_MODE, type PhoneMode } from "@/lib/phoneActionModes";
import { clothingNumbers, wrongClothingNumbers, type ClothingEffect } from "@/lib/washerwoman";
import { ROLE_DRAG_ACTIONS } from "@/lib/roleActions";
import { getLivingSeatGroup } from "@/lib/gameRules";
import { hasSameAlignment } from "@/lib/harlot";
import { isInformationConditions, type InformationConditions } from "./information";

const ROLE_ACTION_PHONE_MODES = {
  [PHONE_MODE.SANTA_DELIVER]: { roleId: "x01", dragAction: "role-x01" },
  [PHONE_MODE.SHEPHERD_COMPARE]: { roleId: "v30", dragAction: "role-v30", canIgnore: true },
  [PHONE_MODE.HARLOT_CONVERT]: { roleId: "t08", dragAction: "role-t08", canIgnore: true },
  [PHONE_MODE.WEREWOLF_SEER_SAVE]: { roleId: "m02", dragAction: "seer-save", canIgnore: true },
  [PHONE_MODE.VAMPIRE_WEREWOLF_TURN]: { roleId: "m03", dragAction: "role-m03", canIgnore: true },
  [PHONE_MODE.HUNTER_ASSASSINATION]: { roleId: "v08", dragAction: ROLE_DRAG_ACTIONS.v08 },
  [PHONE_MODE.SOLDIER_ASSASSINATION]: { roleId: "v09", dragAction: "role-soldier-kill" },
  [PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION]: { roleId: "s02", dragAction: ROLE_DRAG_ACTIONS.s02 },
  [PHONE_MODE.JESTER_ASSASSINATION]: { roleId: "m09", dragAction: ROLE_DRAG_ACTIONS.m09 },
  [PHONE_MODE.VIGILANTE_ASSASSINATION]: { roleId: "v32", dragAction: ROLE_DRAG_ACTIONS.v32, canIgnore: true },
  [PHONE_MODE.CAPTAIN_APPOINT_SOLDIER]: { roleId: "v09", dragAction: ROLE_DRAG_ACTIONS.v09 },
  [PHONE_MODE.VILLAGE_ELDER_ASSIGN_VOTES]: { roleId: "v11", dragAction: ROLE_DRAG_ACTIONS.v11 },
  [PHONE_MODE.SAVIOUR_PROTECT]: { roleId: "v17", dragAction: ROLE_DRAG_ACTIONS.v17 },
  [PHONE_MODE.PROPHET_MARK]: { roleId: "v19", dragAction: ROLE_DRAG_ACTIONS.v19 },
  [PHONE_MODE.VINTNER_POISON]: { roleId: "v24", dragAction: ROLE_DRAG_ACTIONS.v24, canIgnore: true },
  [PHONE_MODE.PYROMANIAC_BURN]: { roleId: "v15", dragAction: ROLE_DRAG_ACTIONS.v15, canIgnore: true },
  [PHONE_MODE.EVIL_CUPID_PAIR]: { roleId: "m05", dragAction: ROLE_DRAG_ACTIONS.m05 },
  [PHONE_MODE.EVIL_CUPID_REPLACE]: { roleId: "m05", dragAction: ROLE_DRAG_ACTIONS.m05 },
  [PHONE_MODE.CUPID_PAIR]: { roleId: "s01", dragAction: "role-s01" },
  [PHONE_MODE.THIEF_REVOKE_VOTE]: { roleId: "f01", dragAction: ROLE_DRAG_ACTIONS.f01 },
  [PHONE_MODE.WOLF_DOG_CHOOSE_OWNER]: { roleId: "a02", dragAction: ROLE_DRAG_ACTIONS.a02 },
  [PHONE_MODE.ACTOR_CHOOSE_IDOL]: { roleId: "a04", dragAction: ROLE_DRAG_ACTIONS.a04 },
  [PHONE_MODE.ACTOR_CHANGE_IDOL]: { roleId: "a04", dragAction: ROLE_DRAG_ACTIONS.a04, canIgnore: true },
  [PHONE_MODE.GRAVE_ROBBER_SWAP]: { roleId: "a05", dragAction: ROLE_DRAG_ACTIONS.a05, canIgnore: true },
  [PHONE_MODE.ILLUSIONIST_HIDE]: { roleId: "m11", dragAction: "illusion" },
  [PHONE_MODE.SECRET_LOVER_CHECK]: { roleId: "as01b", dragAction: "role-as01b" },
  [PHONE_MODE.WILD_CHILD_CHOOSE_PARENT]: { roleId: "l02", dragAction: ROLE_DRAG_ACTIONS.l02 },
  [PHONE_MODE.DEVOUT_SERVANT_SAVE]: { roleId: "l06", dragAction: ROLE_DRAG_ACTIONS.l06, canIgnore: true },
  [PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE]: { roleId: "m07", dragAction: ROLE_DRAG_ACTIONS.m07 },
  [PHONE_MODE.DEVIL_ADVOCATE_PROTECT]: { roleId: "t04", dragAction: ROLE_DRAG_ACTIONS.t04 },
} as const satisfies Partial<Record<PhoneMode, { roleId: RoleId; dragAction: string; canIgnore?: boolean }>>;
export type RoleActionPhoneMode = keyof typeof ROLE_ACTION_PHONE_MODES;
export function isRoleActionPhoneMode(mode: string): mode is RoleActionPhoneMode {
  return Object.prototype.hasOwnProperty.call(ROLE_ACTION_PHONE_MODES, mode);
}
export function getRoleActionPhoneConfig(mode: RoleActionPhoneMode) {
  return ROLE_ACTION_PHONE_MODES[mode];
}
export function canIgnoreRoleActionPhoneMode(mode: RoleActionPhoneMode): boolean {
  return "canIgnore" in ROLE_ACTION_PHONE_MODES[mode] && ROLE_ACTION_PHONE_MODES[mode].canIgnore === true;
}

const PHONE_MODES_THAT_CANNOT_TARGET_SELF = new Set<PhoneMode>([
  PHONE_MODE.SHEPHERD_COMPARE,
  PHONE_MODE.WOLF_DOG_CHOOSE_OWNER,
  PHONE_MODE.ACTOR_CHOOSE_IDOL,
  PHONE_MODE.SECRET_LOVER_CHECK,
  PHONE_MODE.WILD_CHILD_CHOOSE_PARENT,
  PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE,
]);

export type MonkeyReveal = { targetPlayerId: string; roleId: RoleId; evil: boolean };
export type FoxReveal = {
  targetPlayerId: string;
  playerIds: string[];
  result: "evil" | "clear" | "confused";
  foxRanAway: boolean;
};
export type GypsyReveal = {
  targetPlayerId: string;
  playerIds: string[];
  poisoned: boolean;
};
export type InvestigatorReveal = { targetPlayerId: string; playerIds: string[]; count: number; confused?: boolean };
export type WasherwomanReveal = { targetPlayerId: string; numbers: number[]; confused?: boolean };
type PriestReveal = { targetPlayerId: string; roleId: RoleId };
type GamblerReveal = { playerIds: string[]; roleId: RoleId; correct: boolean };
export function shouldExhaustMonkeyPower(reveal: MonkeyReveal, nightNumber: number): boolean {
  return nightNumber > 1 && reveal.evil;
}
export type PhonePlayer = {
  id: string;
  name: string;
  travellerAlignment?: "evil" | "villager" | null;
  seat_position: number | null;
  dead: boolean;
  redX: boolean;
  huntVictim?: boolean;
  seerVictim?: boolean;
  travellerState?: TravellerState | null;
  abilityRole?: RoleId;
  objectiveRole?: RoleId;
  effectiveObjective?: import("./objectives").EffectiveObjective;
  werewolfTurned: boolean;
  villagerAligned?: boolean;
  evil: boolean;
  mime: boolean;
  canWake: boolean;
  powerless: boolean;
  displayRole?: RoleId;
  /** Internal only — never copied into PhoneView. Set when a Dog-Wolf is paired with a living owner (not in standalone Actor mode). */
  dogOwnerPlayerId?: string | null;
  /** Internal only — never copied into PhoneView. Set when Disguiser Werewolf passive disguise is active. */
  disguisedRole?: RoleId;
  disguisedTargetPlayerId?: string;
  actingPoisoned?: boolean;
  illusion?: boolean;
  santaCoalCharges?: number;
  shepherdCharges?: number;
  foxDisabled?: boolean;
  monkeyDisabled?: boolean;
  colossusReady?: boolean;
  actedTonight?: boolean;
  clothing?: ClothingEffect[];
  host?: boolean;
  soldier?: boolean;
  lover?: boolean;
  identityProtected?: boolean;
  enemy?: boolean;
  enemySourceIds?: string[];
  poisoned?: boolean;
  acquitted?: boolean;
  acquittedSourceIds?: string[];
};
export type PhoneWorld = { players: PhonePlayer[]; packBlocked: boolean; packHuntTargets?: string[]; nightNumber?: number; vigilanteReadyPlayerIds?: string[]; jesterTargetsBySource?: Record<string, string[]>; jesterExecutionIdsBySource?: Record<string, string> };
export type PhoneSession = {
  actingRole?: RoleId;
  conditions?: InformationConditions;
  informationInputs?: string;
  cycleId?: string;
  actionIds?: string[];
  logIds?: string[];
  lineKeys?: string[];
  allocationId?: string | null;
  powerId?: string;
  resultRevision?: number;
  requiredDeathIds?: string[];
  id: string;
  lineKey: string;
  excludedHuntTargets?: string[];
  eligibleTargetPlayerIds?: string[];
  jesterExecutionId?: string;
  allyPlayerIds?: string[];
  mode: PhoneMode;
  sourcePlayerId: string | null;
  progressOrder?: number | null;
  groupId?: string;
  groupOrder?: number;
  participantIds: string[];
  votes: Record<string, string>;
  sequences: Record<string, number>;
  visible?: boolean;
  santaReveal?: SantaReveal;
  shepherdReveal?: ShepherdReveal;
  monkeyReveal?: MonkeyReveal;
  foxReveal?: FoxReveal;
  gypsyReveal?: GypsyReveal;
  investigatorReveal?: InvestigatorReveal;
  washerwomanReveal?: WasherwomanReveal;
  priestReveal?: PriestReveal;
  gamblerReveal?: GamblerReveal;
  error?: "noSafeCard";
  pendingTargetPlayerId?: string;
  pendingTargetPlayerIds?: string[];
  minTargetCount?: number;
  targetCount?: number;
  approvalResult?: "accepted" | "denied";
  whiteWolfSolo?: boolean;
  alignmentChanged?: boolean;
  completed?: boolean;
  ignored?: boolean;
  /** Private GM receipt; never included in the phone projection. */
  resolvedTargetPlayerIds?: string[];
};
export type PhoneCommand = {
  id: string;
  sessionId: string;
  sequence: number;
  type: "select" | "confirm" | "guess" | "ignore" | "close" | "reopen";
  targetPlayerId?: string;
  targetPlayerIds?: string[];
  targetRoleId?: RoleId;
};

export function hasPhoneInformation(session: PhoneSession): boolean {
  return !!(session.santaReveal || session.shepherdReveal || session.monkeyReveal || session.foxReveal || session.gypsyReveal || session.investigatorReveal
    || session.washerwomanReveal || session.priestReveal || session.gamblerReveal);
}
export type PhoneAction = {
  action: "kill" | PhoneMode;
  targetPlayerId: string;
  targetPlayerIds?: string[];
  sourcePlayerId: string | null;
  santaReveal?: SantaReveal;
  shepherdReveal?: ShepherdReveal;
  monkeyReveal?: MonkeyReveal;
  foxReveal?: FoxReveal;
  gypsyReveal?: GypsyReveal;
  investigatorReveal?: InvestigatorReveal;
  washerwomanReveal?: WasherwomanReveal;
  gamblerReveal?: GamblerReveal;
};

/** One scheduled session resolves once. Payload size must not grow its identity. */
export function phoneCompletionKey(session: PhoneSession): string {
  return `${session.id}:${session.mode}`;
}
export type PhoneView = Pick<PhoneSession, "id" | "mode" | "votes" | "participantIds"> & {
  alignmentChanged?: boolean;
  sourcePlayerId?: string | null;
  visible?: boolean;
  santaReveal?: SantaReveal;
  shepherdReveal?: ShepherdReveal;
  monkeyReveal?: MonkeyReveal;
  foxReveal?: FoxReveal;
  gypsyReveal?: GypsyReveal;
  investigatorReveal?: InvestigatorReveal;
  washerwomanReveal?: WasherwomanReveal;
  priestReveal?: PriestReveal;
  gamblerReveal?: GamblerReveal;
  hasAdvancedRolesInGame?: boolean;
  hasLameRolesInGame?: boolean;
  error?: "noSafeCard";
  pendingTargetPlayerId?: string;
  pendingTargetPlayerIds?: string[];
  minTargetCount?: number;
  targetCount?: number;
  approvalResult?: "accepted" | "denied";
  completed?: boolean;
  ignored?: boolean;
  players: Array<Pick<PhonePlayer, "id" | "name" | "seat_position"> & {
    selectable: boolean;
    redX: boolean;
    dead: boolean;
    marker: "werewolf" | "evil" | null;
  }>;
};

/** Application checkpoint boundary; storage servers never enumerate these modes. */
export function isSavedPhoneSessions(value: unknown): value is Record<string, PhoneSession> {
  const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 300;
  const ids = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 200 && v.every(id);
  const integer = (v: unknown) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
  return object(value) && Object.keys(value).length <= 200 && Object.values(value).every(s => {
    if (object(s) && s.mode === PHONE_MODE.JESTER_ASSASSINATION && (!id(s.jesterExecutionId) || !ids(s.eligibleTargetPlayerIds))) return false;
    if (!object(s) || !id(s.id) || !id(s.lineKey) || !Object.values(PHONE_MODE).some(m => m === s.mode)
      || !(s.sourcePlayerId === null || id(s.sourcePlayerId)) || !ids(s.participantIds)
      || s.jesterExecutionId !== undefined && !id(s.jesterExecutionId)
      || !object(s.votes) || !Object.values(s.votes).every(id) || !object(s.sequences) || !Object.values(s.sequences).every(integer)
      || ["visible", "completed", "ignored", "whiteWolfSolo", "alignmentChanged"].some(k => s[k] !== undefined && typeof s[k] !== "boolean")
      || ["eligibleTargetPlayerIds", "allyPlayerIds", "pendingTargetPlayerIds", "resolvedTargetPlayerIds", "excludedHuntTargets", "requiredDeathIds", "actionIds", "logIds", "lineKeys"].some(k => s[k] !== undefined && !ids(s[k]))
      || s.actingRole !== undefined && !isRoleId(s.actingRole)
      || s.cycleId !== undefined && !id(s.cycleId)
      || s.powerId !== undefined && !id(s.powerId)
      || s.allocationId !== undefined && s.allocationId !== null && !id(s.allocationId)
      || s.informationInputs !== undefined && (typeof s.informationInputs !== "string" || s.informationInputs.length > 100000)
      || s.conditions !== undefined && (!isInformationConditions(s.conditions) || s.conditions.receiverId !== s.sourcePlayerId)
      || s.pendingTargetPlayerId !== undefined && !id(s.pendingTargetPlayerId)
      || s.progressOrder !== undefined && s.progressOrder !== null && !integer(s.progressOrder)
      || (s.groupId === undefined) !== (s.groupOrder === undefined)
      || s.groupId !== undefined && (!id(s.groupId) || !integer(s.groupOrder) || Number(s.groupOrder) >= 200)
      || ["minTargetCount", "targetCount", "resultRevision"].some(k => s[k] !== undefined && !integer(s[k]))
      || s.error !== undefined && s.error !== "noSafeCard"
      || s.approvalResult !== undefined && s.approvalResult !== "accepted" && s.approvalResult !== "denied") return false;
    if (s.santaReveal !== undefined) {
      const r = s.santaReveal;
      if (!object(r) || !id(r.targetPlayerId) || !["coal", "immunity_full"].includes(String(r.effect)) || !s.conditions || typeof s.informationInputs !== "string") return false;
    }
    if (s.shepherdReveal !== undefined) {
      const r = s.shepherdReveal;
      if (!object(r) || !ids(r.playerIds) || r.playerIds.length !== 2 || r.playerIds[0] === r.playerIds[1]
        || typeof r.sameAlignment !== "boolean" || r.confused !== undefined && typeof r.confused !== "boolean"
        || !s.conditions || typeof s.informationInputs !== "string") return false;
    }
    for (const key of ["monkeyReveal", "foxReveal", "gypsyReveal", "investigatorReveal", "washerwomanReveal", "priestReveal", "gamblerReveal"]) {
      const r = s[key];
      if (r === undefined) continue;
      if (!object(r) || (key !== "gamblerReveal" && !id(r.targetPlayerId))
        || typeof s.informationInputs !== "string" || !isInformationConditions(s.conditions)) return false;
      if (["foxReveal", "gypsyReveal", "investigatorReveal", "gamblerReveal"].includes(key) && !ids(r.playerIds)) return false;
      if (["monkeyReveal", "priestReveal", "gamblerReveal"].includes(key) && !isRoleId(r.roleId)) return false;
      if (key === "monkeyReveal" && typeof r.evil !== "boolean"
        || key === "foxReveal" && (!["evil", "clear", "confused"].includes(String(r.result)) || typeof r.foxRanAway !== "boolean")
        || key === "gypsyReveal" && typeof r.poisoned !== "boolean"
        || key === "investigatorReveal" && (!integer(r.count) || Number(r.count) > 3 || r.confused !== undefined && typeof r.confused !== "boolean")
        || key === "washerwomanReveal" && (!Array.isArray(r.numbers) || r.numbers.some(n => !integer(n) || Number(n) < 1 || Number(n) > 4) || r.confused !== undefined && typeof r.confused !== "boolean")
        || key === "gamblerReveal" && typeof r.correct !== "boolean") return false;
    }
    return true;
  });
}

export function getScriptPhoneMode(line: ScriptLine): PhoneMode | null {
  return line.phoneMode ?? null;
}

function looksLikeWerewolf(player: PhonePlayer) {
  return !player.mime && !(player.abilityRole === "v06" && player.actingPoisoned) && (player.werewolfTurned
    || (!!player.abilityRole && WEREWOLF_ROLES.includes(player.abilityRole))
    || (!!player.objectiveRole && (!player.abilityRole || ROLES[player.abilityRole].category !== "t") && WEREWOLF_ROLES.includes(player.objectiveRole))
    || player.abilityRole === "v06");
}

/** A skipped modal still completes its script line, but its owner did not act. */
export function getCompletedPhoneActionParticipants(session: PhoneSession): string[] {
  if (session.ignored) return [];
  return session.mode === PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE
    ? session.participantIds.filter((playerId) => playerId === session.sourcePlayerId)
    : session.participantIds;
}

export function getPhoneTargetCount(mode: PhoneMode, sourcePlayerId: string | null, world: PhoneWorld): number {
  if (mode === PHONE_MODE.SHEPHERD_COMPARE || mode === PHONE_MODE.CUPID_PAIR || mode === PHONE_MODE.EVIL_CUPID_PAIR) return 2;
  if (mode === PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION
    && world.players.some((player) => player.id === sourcePlayerId && player.actingPoisoned)) return 2;
  return 1;
}

export function getPhoneMinimumTargetCount(mode: PhoneMode): number {
  // Poison lets the White Werewolf kill one additional Werewolf; the second
  // victim remains optional and may not exist late in the game.
  return mode === PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION ? 1
    : mode === PHONE_MODE.SHEPHERD_COMPARE || mode === PHONE_MODE.CUPID_PAIR || mode === PHONE_MODE.EVIL_CUPID_PAIR ? 2 : 1;
}

export function isWhiteWolfSolo(sourcePlayerId: string | null, world: PhoneWorld): boolean {
  return !!sourcePlayerId && !world.players.some((player) => player.id !== sourcePlayerId
    && !player.dead && looksLikeWerewolf(player));
}

/** Freeze the second-night list at opening. A non-waking ally can still be shown. */
export function isRevealedAlly(player: PhonePlayer): boolean {
  if (player.dead) return false;
  if (player.abilityRole === "v31") return true;
  return player.effectiveObjective
    ? player.effectiveObjective.ref.kind === "werewolves"
    : countsAsEvilBeing(player);
}

function countsAsEvilBeing(player: PhonePlayer) {
  const objectiveRole = player.objectiveRole ?? player.abilityRole;
  return !player.villagerAligned && (player.evil || player.werewolfTurned || (!!objectiveRole && EVIL_ROLES.includes(objectiveRole)));
}

export function resolveMonkeyReveal(sourcePlayerId: string, targetPlayerId: string, world: PhoneWorld): MonkeyReveal | null {
    const source = world.players.find(p => p.id === sourcePlayerId);
    const target = world.players.find(p => p.id === targetPlayerId);
    if (!source || !target) return null;
    const targetRole = target.displayRole ?? target.abilityRole!;
    const effectiveShown = target.disguisedRole ?? targetRole;
    let shownPlayer = !target.illusion && target.disguisedRole && target.disguisedTargetPlayerId
      ? (world.players.find(p => p.id === target.disguisedTargetPlayerId) ?? target)
      : target;
    let roleId: RoleId = target.illusion ? "m11" : effectiveShown;
    if (source.actingPoisoned && !target.illusion) {
      // Owner decision: any current character, alive or dead; exclude truth (and active disguise).
      const preferred = world.players.filter(p => {
        const candidate = p.displayRole ?? p.abilityRole;
        return !!candidate && candidate !== targetRole && candidate !== effectiveShown;
      });
      const candidates = preferred.length ? preferred : world.players.filter(p => {
        const candidate = p.displayRole ?? p.abilityRole;
        return !!candidate && candidate !== targetRole;
      });
      if (candidates.length === 0) return null;
      const alternative = candidates[Math.floor(Math.random() * candidates.length)];
      roleId = (alternative.displayRole ?? alternative.abilityRole)!;
      shownPlayer = alternative;
    }
    return {
      targetPlayerId: target.id,
      roleId,
      evil: EVIL_ROLES.includes(roleId) || (roleId === "a02" && countsAsEvilBeing(shownPlayer)),
    };
}

export function resolveFoxReveal(sourcePlayerId: string, targetPlayerId: string, world: PhoneWorld): FoxReveal | null {
  const source = world.players.find((player) => player.id === sourcePlayerId);
  const playerIds = getLivingSeatGroup(world.players, targetPlayerId, player => player.dead);
  if (!source || playerIds.length === 0) return null;
  const targets = playerIds.map((id) => world.players.find((player) => player.id === id)).filter((player): player is PhonePlayer => !!player);
  const confused = targets.some((player) => player.illusion);
  const actualEvil = targets.some(countsAsEvilBeing);
  const shownEvil = source.actingPoisoned ? !actualEvil : actualEvil;
  return {
    targetPlayerId,
    playerIds,
    result: confused ? "confused" : shownEvil ? "evil" : "clear",
    foxRanAway: !confused && !source.actingPoisoned && (world.nightNumber ?? 1) > 1 && !actualEvil,
  };
}

export function resolveGypsyReveal(targetPlayerId: string, world: PhoneWorld): {
  reveal: GypsyReveal;
  poisonedPlayerId: string | null;
} | null {
  const playerIds = getLivingSeatGroup(world.players, targetPlayerId, player => player.dead);
  if (playerIds.length === 0) return null;
  const poisonedPlayerId = playerIds.find((id) => world.players.some((player) => player.id === id && player.poisoned)) ?? null;
  return {
    reveal: { targetPlayerId, playerIds, poisoned: !!poisonedPlayerId },
    poisonedPlayerId,
  };
}

export function resolveInvestigatorReveal(sourcePlayerId: string, targetPlayerId: string, world: PhoneWorld): InvestigatorReveal | null {
  const source = world.players.find((player) => player.id === sourcePlayerId);
  const playerIds = getLivingSeatGroup(world.players, targetPlayerId, player => player.dead);
  if (!source || playerIds.length !== 3) return null;
  const actual = playerIds.filter((id) => world.players.some((player) => player.id === id && player.actedTonight)).length;
  const confused = playerIds.some(id => world.players.some(p => p.id === id && p.illusion));
  const alternatives = [0, 1, 2, 3].filter((count) => count !== actual);
  const count = source.actingPoisoned ? alternatives[Math.floor(Math.random() * alternatives.length)] : actual;
  return { targetPlayerId, playerIds, count: confused ? 0 : count, ...(confused ? { confused: true } : {}) };
}

export function resolveWasherwomanReveal(sourcePlayerId: string, targetPlayerId: string, world: PhoneWorld): WasherwomanReveal | null {
  const source = world.players.find((player) => player.id === sourcePlayerId);
  const target = world.players.find((player) => player.id === targetPlayerId);
  if (!source || !target || target.dead) return null;
  if (target.illusion) return { targetPlayerId, numbers: [], confused: true };
  const actual = clothingNumbers(target.clothing ?? []);
  return { targetPlayerId, numbers: source.actingPoisoned ? wrongClothingNumbers(actual) : actual };
}

export function getPhoneParticipants(mode: PhoneMode, sourcePlayerId: string | null, world: PhoneWorld): string[] {
  if (mode === PHONE_MODE.JESTER_ASSASSINATION && (!sourcePlayerId || !world.jesterTargetsBySource?.[sourcePlayerId]?.length)) return [];
  if (mode === PHONE_MODE.VIGILANTE_ASSASSINATION && (!sourcePlayerId || !world.vigilanteReadyPlayerIds?.includes(sourcePlayerId))) return [];
  if (mode === PHONE_MODE.SANTA_DELIVER && world.nightNumber === 1) return [];
  if (mode === PHONE_MODE.GAMBLER_GUESS && world.nightNumber === 1) return [];
  if (sourcePlayerId) {
    const player = world.players.find((p) => p.id === sourcePlayerId);
    if (!player || player.powerless) return [];
    if (mode === PHONE_MODE.SECRET_LOVER_CHECK && player.lover) return [];
    if (!player.mime && (mode === PHONE_MODE.SANTA_DELIVER && (player.santaCoalCharges ?? 0) >= CHARGE_POWERS.x01.max || mode === PHONE_MODE.SHEPHERD_COMPARE && (player.shepherdCharges ?? 0) >= CHARGE_POWERS.v30.max)) return [];
    if (isRoleActionPhoneMode(mode)) {
      const config = getRoleActionPhoneConfig(mode);
      const deathAction = mode === PHONE_MODE.HUNTER_ASSASSINATION || mode === PHONE_MODE.SOLDIER_ASSASSINATION || mode === PHONE_MODE.JESTER_ASSASSINATION;
      if (!deathAction && !player.canWake) return [];
      if (mode === PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE && player.actingPoisoned) return [];
      if (mode === PHONE_MODE.GRAVE_ROBBER_SWAP && player.actingPoisoned) return [];
      const matches = mode === PHONE_MODE.SOLDIER_ASSASSINATION ? !!player.soldier : player.abilityRole === config.roleId;
      return matches ? [sourcePlayerId] : [];
    }
    if (!player.canWake) return [];
    const matches = mode === PHONE_MODE.EVIL_WITCH_POISON ? player.abilityRole === "e02"
      : mode === PHONE_MODE.SHAMAN_SAVE ? player.abilityRole === "e03"
      : mode === PHONE_MODE.MONKEY_TAMER_REVEAL ? player.abilityRole === "v26" && !player.monkeyDisabled
      : mode === PHONE_MODE.FOX_TAMER_CHECK ? player.abilityRole === "v04" && !player.foxDisabled
      : mode === PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK ? player.abilityRole === "v29"
      : mode === PHONE_MODE.WASHERWOMAN_CHECK ? player.abilityRole === "a07"
      : mode === PHONE_MODE.GYPSY_POISON_CHECK ? player.abilityRole === "v12"
      : mode === PHONE_MODE.SPIDER_TAMER_WEB ? player.abilityRole === "v23"
      : mode === PHONE_MODE.PRIEST_CONFESSION ? player.abilityRole === "v25" && !player.actingPoisoned
      : mode === PHONE_MODE.GAMBLER_GUESS ? player.abilityRole === "t02" && !player.actingPoisoned
      : mode === PHONE_MODE.SLEEPWALKER_VISIT ? player.abilityRole === "v16"
      : mode === PHONE_MODE.COLOSSUS_RETALIATION ? player.abilityRole === "v27" && !!player.colossusReady
      : mode === PHONE_MODE.WEREWOLF_HUNT && !!player.abilityRole && WEREWOLF_ROLES.includes(player.abilityRole);
    if (!matches) return [];
    if (mode === PHONE_MODE.PRIEST_CONFESSION) {
      const pairedDogs = world.players.filter((other) => (
        other.id !== sourcePlayerId
        && other.dogOwnerPlayerId === sourcePlayerId
        && other.abilityRole === "v25"
        && !other.actingPoisoned
        && other.canWake
        && !other.powerless
      )).map((other) => other.id);
      return [sourcePlayerId, ...pairedDogs];
    }
    return [sourcePlayerId];
  }
  if (mode !== PHONE_MODE.WEREWOLF_HUNT && mode !== PHONE_MODE.WEREWOLF_ALLIES) return [];
  if (mode === PHONE_MODE.WEREWOLF_HUNT && world.packBlocked) return [];
  const pack = world.players.filter((p) => p.canWake && looksLikeWerewolf(p));
  const hasWolf = pack.some((p) => (!!p.abilityRole && WEREWOLF_ROLES.includes(p.abilityRole)) || p.werewolfTurned || (!!p.objectiveRole && WEREWOLF_ROLES.includes(p.objectiveRole)));
  return hasWolf ? pack.map((p) => p.id) : [];
}

export function isPhoneTarget(session: PhoneSession, player: PhonePlayer): boolean {
  if (player.dead && !isAbilityGhost(player.dead, player.travellerState)) return false;
  if (session.completed || session.excludedHuntTargets?.includes(player.id)) return false;
  if (session.mode === PHONE_MODE.JESTER_ASSASSINATION) return !player.dead && !!session.eligibleTargetPlayerIds?.includes(player.id);
  if (isRoleActionPhoneMode(session.mode)) {
    if (session.approvalResult) return false;
    if ([PHONE_MODE.WOLF_DOG_CHOOSE_OWNER, PHONE_MODE.ACTOR_CHOOSE_IDOL, PHONE_MODE.ACTOR_CHANGE_IDOL].some(mode => mode === session.mode)
      && (!isCopyableRole(player.displayRole ?? player.abilityRole) || !isCopyableRole(player.abilityRole))) return false;
    if (session.mode === PHONE_MODE.HARLOT_CONVERT) return !player.dead && !player.redX && player.id !== session.sourcePlayerId;
    if (session.mode === PHONE_MODE.WEREWOLF_SEER_SAVE) return !!player.seerVictim && !player.dead;
    if (session.mode === PHONE_MODE.VAMPIRE_WEREWOLF_TURN) return !!player.huntVictim && player.redX && !player.dead;
    if (session.mode === PHONE_MODE.GRAVE_ROBBER_SWAP || session.mode === PHONE_MODE.DEVOUT_SERVANT_SAVE) {
      return player.redX && player.id !== session.sourcePlayerId;
    }
    if (session.mode === PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION) {
      return player.id !== session.sourcePlayerId && !player.dead
        && (!!session.whiteWolfSolo || looksLikeWerewolf(player));
    }
    if (session.mode === PHONE_MODE.EVIL_CUPID_REPLACE
      && (player.enemy || !!session.sourcePlayerId && player.enemySourceIds?.includes(session.sourcePlayerId))) return false;
    if (session.mode === PHONE_MODE.PYROMANIAC_BURN) {
      const sourceIds = player.acquittedSourceIds ?? [];
      return !!player.acquitted && !player.dead
        && (sourceIds.length === 0 || !!session.sourcePlayerId && sourceIds.includes(session.sourcePlayerId));
    }
    if (session.mode === PHONE_MODE.SHEPHERD_COMPARE) return player.id !== session.sourcePlayerId;
    if (player.dead) return false;
    if (PHONE_MODES_THAT_CANNOT_TARGET_SELF.has(session.mode) && player.id === session.sourcePlayerId) return false;
    return true;
  }
  // Ordinary target selection considers living players; false-card pools have
  // their own explicit dead-or-alive domain.
  if (session.mode === PHONE_MODE.MONKEY_TAMER_REVEAL) return !player.dead && !session.monkeyReveal && !!(player.displayRole ?? player.abilityRole);
  if (session.mode === PHONE_MODE.FOX_TAMER_CHECK) return !session.foxReveal && !player.dead;
  if (session.mode === PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK) return !session.investigatorReveal && !player.dead;
  if (session.mode === PHONE_MODE.WASHERWOMAN_CHECK) return !session.washerwomanReveal && !player.dead;
  if (session.mode === PHONE_MODE.GYPSY_POISON_CHECK) return !session.gypsyReveal && !player.dead;
  if (session.mode === PHONE_MODE.GAMBLER_GUESS) return !player.dead && !session.gamblerReveal && !!(player.displayRole ?? player.abilityRole);
  if (session.mode === PHONE_MODE.COLOSSUS_RETALIATION) return isColossusTarget(player);
  // Priest explicitly accepts living players and Ghosts in the rulebook.
  if (session.mode === PHONE_MODE.PRIEST_CONFESSION) {
    return !session.participantIds.includes(player.id) && player.id !== session.sourcePlayerId;
  }
  if (session.mode === PHONE_MODE.WEREWOLF_ALLIES || player.dead) return false;
  if (session.mode === PHONE_MODE.SHAMAN_SAVE) return player.redX;
  // The Witch can target herself, and pending victims may still be poisoned before dawn.
  if (session.mode === PHONE_MODE.EVIL_WITCH_POISON) return true;
  // Match the GM's unrestricted kill targeting; do not disclose other pending night kills.
  return true;
}

export function reconcilePhoneSession(saved: PhoneSession | null, world: PhoneWorld): PhoneSession | null {
  if (!saved) return null;
  if (saved.mode === PHONE_MODE.JESTER_ASSASSINATION && !saved.completed
    && saved.jesterExecutionId !== world.jesterExecutionIdsBySource?.[saved.sourcePlayerId ?? ""]) return null;
  const eligible = world.jesterTargetsBySource?.[saved.sourcePlayerId ?? ""] ?? [];
  const session = saved.mode === PHONE_MODE.JESTER_ASSASSINATION && !saved.completed && eligible.join() !== saved.eligibleTargetPlayerIds?.join()
    ? { ...saved, eligibleTargetPlayerIds: eligible } : saved;
  if (session.mode === PHONE_MODE.GAMBLER_GUESS && world.nightNumber === 1) return null;
  if (session.santaReveal || session.shepherdReveal) return session;
  // Keep a resolved card available even after its source loses powers or dies.
  if (session.mode === PHONE_MODE.MONKEY_TAMER_REVEAL && session.monkeyReveal) {
    return world.players.some((p) => p.id === session.sourcePlayerId && p.abilityRole === "v26") ? session : null;
  }
  if (session.mode === PHONE_MODE.FOX_TAMER_CHECK && session.foxReveal) {
    return world.players.some((p) => p.id === session.sourcePlayerId && p.abilityRole === "v04") ? session : null;
  }
  if (session.mode === PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK && session.investigatorReveal) {
    return world.players.some((p) => p.id === session.sourcePlayerId && p.abilityRole === "v29") ? session : null;
  }
  if (session.mode === PHONE_MODE.WASHERWOMAN_CHECK && session.washerwomanReveal) {
    return world.players.some((p) => p.id === session.sourcePlayerId && p.abilityRole === "a07") ? session : null;
  }
  if (session.mode === PHONE_MODE.GYPSY_POISON_CHECK && session.gypsyReveal) {
    return world.players.some((p) => p.id === session.sourcePlayerId && p.abilityRole === "v12") ? session : null;
  }
  if (session.mode === PHONE_MODE.GAMBLER_GUESS && session.gamblerReveal) {
    return world.players.some((p) => p.id === session.sourcePlayerId && p.abilityRole === "t02") ? session : null;
  }
  if (session.mode === PHONE_MODE.PRIEST_CONFESSION && session.priestReveal) {
    return session.participantIds.some((id) => world.players.some((p) => p.id === id && p.abilityRole === "v25")) ? session : null;
  }
  if (session.mode === PHONE_MODE.SECRET_LOVER_CHECK && session.approvalResult) {
    return world.players.some((p) => p.id === session.sourcePlayerId && p.abilityRole === "as01b") ? session : null;
  }
  if (session.mode === PHONE_MODE.SLEEPWALKER_VISIT && session.pendingTargetPlayerId) {
    return world.players.some((p) => p.id === session.sourcePlayerId && p.abilityRole === "v16") ? session : null;
  }
  // Completed actions remain visible until the GM closes them, even when the
  // action itself changed a target or exhausted its source's power.
  if (session.completed) return session;
  const participantIds = getPhoneParticipants(session.mode, session.sourcePlayerId, world);
  if (participantIds.length === 0) return null;
  if (session.pendingTargetPlayerId && !world.players.some((p) => p.id === session.pendingTargetPlayerId && isPhoneTarget(session, p))) {
    return { ...session, pendingTargetPlayerId: undefined };
  }
  if (session.pendingTargetPlayerIds?.some((targetId) => !world.players.some((p) => p.id === targetId && isPhoneTarget(session, p)))) {
    return { ...session, pendingTargetPlayerIds: undefined };
  }
  if (participantIds.join() !== session.participantIds.join()) {
    return { ...session, participantIds, votes: {} };
  }
  const votes = Object.fromEntries(Object.entries(session.votes).filter(([, targetId]) => (
    world.players.some((p) => p.id === targetId && isPhoneTarget(session, p))
  )));
  return Object.keys(votes).length === Object.keys(session.votes).length ? session : { ...session, votes };
}

export function getHuntConsensus(session: PhoneSession | null): string | null {
  if (!session || session.mode !== PHONE_MODE.WEREWOLF_HUNT || session.participantIds.length === 0) return null;
  const firstVote = session.votes[session.participantIds[0]];
  return firstVote && session.participantIds.every((id) => session.votes[id] === firstVote) ? firstVote : null;
}

export function getPriestConsensus(session: PhoneSession | null): string | null {
  if (!session || session.mode !== PHONE_MODE.PRIEST_CONFESSION || session.participantIds.length < 2) return null;
  const firstVote = session.votes[session.participantIds[0]];
  return firstVote && session.participantIds.every((id) => session.votes[id] === firstVote) ? firstVote : null;
}

export function applyPhoneCommand(session: PhoneSession | null, actorId: string, command: PhoneCommand, world: PhoneWorld): {
  session: PhoneSession | null;
  action?: PhoneAction;
  completedSession?: PhoneSession;
} {
  session = reconcilePhoneSession(session, world);
  if (!session || command.sessionId !== session.id || !session.participantIds.includes(actorId)
    || !Number.isFinite(command.sequence) || command.sequence <= (session.sequences[actorId] ?? 0)) return { session };
  // Scheduled action visibility belongs to the GM's script authorization.
  // Player commands cannot authorize or close a scheduled action.
  if (command.type === "close" || command.type === "reopen" || session.visible === false) return { session };
  const next = { ...session, sequences: { ...session.sequences, [actorId]: command.sequence } };
  if (session.completed) return { session: next };
  if (command.type === "ignore" && (session.mode === PHONE_MODE.SHAMAN_SAVE
    || session.mode === PHONE_MODE.GAMBLER_GUESS && !session.pendingTargetPlayerIds?.length
    || isRoleActionPhoneMode(session.mode) && canIgnoreRoleActionPhoneMode(session.mode))) {
    const completed = { ...next, completed: true, ignored: true };
    return { session: completed, completedSession: completed };
  }
  if (session.mode === PHONE_MODE.GAMBLER_GUESS) {
    if (command.type === "confirm" && !session.pendingTargetPlayerIds?.length) {
      const playerIds = [...new Set(command.targetPlayerIds ?? [])];
      if (playerIds.length === 0 || !playerIds.every((id) => world.players.some((player) => (
        player.id === id && isPhoneTarget(session!, player)
      )))) return { session: next };
      return { session: { ...next, pendingTargetPlayerId: playerIds[0], pendingTargetPlayerIds: playerIds } };
    }
    if (command.type === "guess" && session.pendingTargetPlayerIds?.length && command.targetRoleId
      && ROLES[command.targetRoleId]) {
      const correct = session.pendingTargetPlayerIds.some((id) => {
        const player = world.players.find((candidate) => candidate.id === id);
        // An Illusion (or Disguiser Werewolf passive disguise) replaces the hidden character's identity for information powers.
        const roleId = player?.illusion ? "m11" : player?.disguisedRole ?? player?.displayRole ?? player?.abilityRole;
        return roleId === command.targetRoleId;
      });
      const gamblerReveal: GamblerReveal = {
        playerIds: session.pendingTargetPlayerIds,
        roleId: command.targetRoleId,
        correct,
      };
      const completed = { ...next, visible: true, gamblerReveal, completed: true };
      return {
        session: completed,
        completedSession: completed,
        action: {
          action: PHONE_MODE.GAMBLER_GUESS,
          targetPlayerId: session.pendingTargetPlayerIds[0],
          targetPlayerIds: session.pendingTargetPlayerIds,
          sourcePlayerId: actorId,
          gamblerReveal,
        },
      };
    }
    return { session: next };
  }
  if (isRoleActionPhoneMode(session.mode) && command.type === "confirm") {
    const targetIds = [...new Set(command.targetPlayerIds?.length ? command.targetPlayerIds : command.targetPlayerId ? [command.targetPlayerId] : [])];
    const maximum = session.targetCount ?? 1;
    const minimum = session.minTargetCount ?? maximum;
    const valid = targetIds.length >= minimum && targetIds.length <= maximum && targetIds.every((targetId) => (
      world.players.some((player) => player.id === targetId && isPhoneTarget(session!, player))
    ));
    if (!valid) return { session: next };
    if (session.mode === PHONE_MODE.SANTA_DELIVER || session.mode === PHONE_MODE.SHEPHERD_COMPARE) {
      const santaReveal = session.mode === PHONE_MODE.SANTA_DELIVER ? resolveSantaReveal(actorId, targetIds[0], world) : undefined;
      const shepherdReveal = session.mode === PHONE_MODE.SHEPHERD_COMPARE ? resolveShepherdReveal(actorId, targetIds, world) : undefined;
      if (session.mode === PHONE_MODE.SANTA_DELIVER && !santaReveal || session.mode === PHONE_MODE.SHEPHERD_COMPARE && !shepherdReveal) return { session: next };
      const result = { ...(santaReveal ? { santaReveal } : {}), ...(shepherdReveal ? { shepherdReveal } : {}) };
      const completed = { ...next, ...result, completed: true, pendingTargetPlayerId: targetIds[0], pendingTargetPlayerIds: targetIds };
      return { session: completed, completedSession: completed,
        action: { action: session.mode, sourcePlayerId: actorId, targetPlayerId: targetIds[0], targetPlayerIds: targetIds, ...result } };
    }
    if (session.mode === PHONE_MODE.SECRET_LOVER_CHECK) {
      const chosen = world.players.find((player) => player.id === targetIds[0])!;
      const accepted = !!chosen.lover && !chosen.identityProtected;
      const resolved = {
        ...next,
        pendingTargetPlayerId: chosen.id,
        pendingTargetPlayerIds: [chosen.id],
        approvalResult: accepted ? "accepted" as const : "denied" as const,
      };
      return {
        session: resolved,
        completedSession: resolved,
        ...(accepted ? { action: { action: session.mode, targetPlayerId: chosen.id, targetPlayerIds: [chosen.id], sourcePlayerId: actorId } as PhoneAction } : {}),
      };
    }
    const actor = world.players.find(player => player.id === actorId);
    const target = world.players.find(player => player.id === targetIds[0]);
    const completed = {
      ...next,
      ...(session.mode === PHONE_MODE.HARLOT_CONVERT ? { alignmentChanged:
        actor && target ? !hasSameAlignment(
          actor, target,
        ) : false } : {}),
      pendingTargetPlayerId: targetIds[0],
      pendingTargetPlayerIds: targetIds,
      participantIds: session.mode === PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE
        ? [...new Set([...next.participantIds, targetIds[0]])]
        : next.participantIds,
      completed: true,
    };
    return {
      session: completed,
      completedSession: completed,
      action: { action: session.mode, targetPlayerId: targetIds[0], targetPlayerIds: targetIds, sourcePlayerId: actorId },
    };
  }
  const target = world.players.find((p) => p.id === command.targetPlayerId);
  if (!target || !isPhoneTarget(session, target)) return { session: next };
  if (session.mode === PHONE_MODE.COLOSSUS_RETALIATION && command.type === "confirm" && !session.pendingTargetPlayerId) {
    // Player confirmation only proposes a victim. The GM is the kill authority.
    return { session: { ...next, pendingTargetPlayerId: target.id } };
  }
  if (session.mode === PHONE_MODE.MONKEY_TAMER_REVEAL && command.type === "confirm") {
    const monkeyReveal = resolveMonkeyReveal(actorId, target.id, world);
    if (!monkeyReveal) return { session: { ...next, error: "noSafeCard" } };
    const revealed = { ...next, visible: true, error: undefined, monkeyReveal };
    return { session: revealed, completedSession: revealed,
      action: { action: PHONE_MODE.MONKEY_TAMER_REVEAL, targetPlayerId: target.id, sourcePlayerId: actorId, monkeyReveal } };
  }
  if (session.mode === PHONE_MODE.FOX_TAMER_CHECK && command.type === "confirm") {
    const foxReveal = resolveFoxReveal(actorId, target.id, world);
    if (!foxReveal) return { session: next };
    const revealed = { ...next, visible: true, foxReveal };
    return { session: revealed, completedSession: revealed,
      action: { action: PHONE_MODE.FOX_TAMER_CHECK, targetPlayerId: target.id, sourcePlayerId: actorId, foxReveal } };
  }
  if (session.mode === PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK && command.type === "confirm") {
    const investigatorReveal = resolveInvestigatorReveal(actorId, target.id, world);
    if (!investigatorReveal) return { session: next };
    const revealed = { ...next, visible: true, investigatorReveal };
    return { session: revealed, completedSession: revealed,
      action: { action: PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK, targetPlayerId: target.id, sourcePlayerId: actorId, investigatorReveal } };
  }
  if (session.mode === PHONE_MODE.WASHERWOMAN_CHECK && command.type === "confirm") {
    const washerwomanReveal = resolveWasherwomanReveal(actorId, target.id, world);
    if (!washerwomanReveal) return { session: next };
    const revealed = { ...next, visible: true, washerwomanReveal };
    return { session: revealed, completedSession: revealed,
      action: { action: PHONE_MODE.WASHERWOMAN_CHECK, targetPlayerId: target.id, sourcePlayerId: actorId, washerwomanReveal } };
  }
  if (session.mode === PHONE_MODE.GYPSY_POISON_CHECK && command.type === "confirm") {
    const result = resolveGypsyReveal(target.id, world);
    if (!result) return { session: next };
    const revealed = { ...next, visible: true, gypsyReveal: result.reveal };
    return {
      session: revealed,
      completedSession: revealed,
      ...(result.poisonedPlayerId ? {
        action: {
          action: PHONE_MODE.GYPSY_POISON_CHECK,
          targetPlayerId: result.poisonedPlayerId,
          sourcePlayerId: actorId,
          gypsyReveal: result.reveal,
        } as PhoneAction,
      } : {}),
    };
  }
  if (session.mode === PHONE_MODE.WEREWOLF_HUNT && command.type === "select") {
    return { session: { ...next, votes: { ...session.votes, [actorId]: target.id } } };
  }
  if (session.mode === PHONE_MODE.PRIEST_CONFESSION && session.participantIds.length > 1 && command.type === "select" && !session.pendingTargetPlayerId) {
    return { session: { ...next, votes: { ...session.votes, [actorId]: target.id } } };
  }
  if (session.mode === PHONE_MODE.PRIEST_CONFESSION && command.type === "confirm" && !session.pendingTargetPlayerId) {
    return { session: { ...next, pendingTargetPlayerId: target.id } };
  }
  if ((session.mode === PHONE_MODE.SPIDER_TAMER_WEB && command.type === "confirm"
    || session.mode === PHONE_MODE.SLEEPWALKER_VISIT && command.type === "confirm")
    && !session.pendingTargetPlayerId) {
    const selected = { ...next, pendingTargetPlayerId: target.id, completed: true };
    return { session: selected, completedSession: selected,
      action: { action: session.mode, targetPlayerId: target.id, sourcePlayerId: actorId } };
  }
  if ((session.mode === PHONE_MODE.EVIL_WITCH_POISON || session.mode === PHONE_MODE.SHAMAN_SAVE) && command.type === "confirm") {
    const completed = { ...next, pendingTargetPlayerId: target.id, completed: true };
    return { session: completed, completedSession: completed, action: { action: session.mode, targetPlayerId: target.id, sourcePlayerId: actorId } };
  }
  return { session: next };
}

export function getPhoneView(session: PhoneSession | null, viewerId: string, world: PhoneWorld, audience: "player" | "gm" = "player"): PhoneView | null {
  if (!session?.participantIds.includes(viewerId)) return null;
  const viewerIsMime = world.players.some((p) => p.id === viewerId && p.mime);
  return {
    id: session.id,
    mode: session.mode,
    sourcePlayerId: session.sourcePlayerId,
    participantIds: session.participantIds,
    votes: session.votes,
    pendingTargetPlayerId: session.pendingTargetPlayerId,
    pendingTargetPlayerIds: session.pendingTargetPlayerIds,
    minTargetCount: session.minTargetCount,
    targetCount: session.targetCount,
    approvalResult: session.approvalResult,
    ...(audience === "gm" ? { santaReveal: session.santaReveal } : {}),
    shepherdReveal: session.shepherdReveal,
    alignmentChanged: session.alignmentChanged,
    completed: session.completed,
    ignored: session.ignored,
    ...((session.mode === PHONE_MODE.MONKEY_TAMER_REVEAL || session.mode === PHONE_MODE.FOX_TAMER_CHECK
      || session.mode === PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK
      || session.mode === PHONE_MODE.WASHERWOMAN_CHECK
      || session.mode === PHONE_MODE.GYPSY_POISON_CHECK || session.mode === PHONE_MODE.GAMBLER_GUESS) ? {
      visible: session.visible !== false,
      ...(session.mode === PHONE_MODE.MONKEY_TAMER_REVEAL
        ? { monkeyReveal: session.monkeyReveal, error: session.error }
        : session.mode === PHONE_MODE.FOX_TAMER_CHECK
        ? { foxReveal: session.foxReveal }
        : session.mode === PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK
        ? { investigatorReveal: session.investigatorReveal }
        : session.mode === PHONE_MODE.WASHERWOMAN_CHECK
        ? { washerwomanReveal: session.washerwomanReveal }
        : session.mode === PHONE_MODE.GYPSY_POISON_CHECK
        ? { gypsyReveal: session.gypsyReveal }
        : { gamblerReveal: session.gamblerReveal }),
    } : {}),
    ...(session.mode === PHONE_MODE.PRIEST_CONFESSION ? { priestReveal: session.priestReveal } : {}),
    ...(session.mode === PHONE_MODE.GAMBLER_GUESS ? {
      hasAdvancedRolesInGame: world.players.some((player) => (
        [player.displayRole, player.abilityRole, player.objectiveRole]
          .some((roleId) => roleId && ROLES[roleId].category === "a")
      )),
      hasLameRolesInGame: world.players.some((player) => (
        [player.displayRole, player.abilityRole, player.objectiveRole]
          .some((roleId) => roleId && ROLES[roleId].category === "l")
      )),
    } : {}),
    players: world.players.map((p) => ({
      id: p.id,
      name: p.name,
      seat_position: p.seat_position,
      selectable: (session.mode !== PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK || world.players.filter((player) => !player.dead).length >= 3)
        && isPhoneTarget(session, p),
      // Only Shaman's night action reveals pending deaths.
      redX: (session.mode === PHONE_MODE.SHAMAN_SAVE || session.mode === PHONE_MODE.GRAVE_ROBBER_SWAP
        || session.mode === PHONE_MODE.DEVOUT_SERVANT_SAVE) && p.redX,
      dead: p.dead,
      marker: (session.mode === PHONE_MODE.WEREWOLF_HUNT || session.mode === PHONE_MODE.WEREWOLF_ALLIES && !p.dead
        || session.mode === PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION) && !viewerIsMime && looksLikeWerewolf(p)
        ? "werewolf"
        : session.mode === PHONE_MODE.WEREWOLF_ALLIES && !p.dead && (session.allyPlayerIds ? session.allyPlayerIds.includes(p.id) : isRevealedAlly(p))
        ? "evil" : null,
    })),
  };
}

/** Reconcile only changed answer inputs. The caller commits this with the correction. */
export function reconcilePhoneInformation(session: PhoneSession, world: PhoneWorld): PhoneSession | null {
  const inputs = phoneInformationInputs(session, world);
  if (inputs === null || session.informationInputs === inputs) return session;
  if (session.informationInputs === undefined) throw new Error("The resolved phone information is missing its inputs.");
  const source = session.sourcePlayerId;
  if (!source) return null;
  let updated: PhoneSession | null = null;
  if (session.santaReveal) {
    const santaReveal = resolveSantaReveal(source, session.santaReveal.targetPlayerId, world);
    if (santaReveal) updated = { ...session, santaReveal };
  } else if (session.shepherdReveal) {
    const shepherdReveal = resolveShepherdReveal(source, session.shepherdReveal.playerIds, world);
    if (shepherdReveal) updated = { ...session, shepherdReveal };
  } else if (session.monkeyReveal) {
    const monkeyReveal = resolveMonkeyReveal(source, session.monkeyReveal.targetPlayerId, world);
    if (monkeyReveal) updated = { ...session, monkeyReveal };
  } else if (session.foxReveal) {
    const foxReveal = resolveFoxReveal(source, session.foxReveal.targetPlayerId, world);
    if (foxReveal) updated = { ...session, foxReveal };
  } else if (session.investigatorReveal) {
    const investigatorReveal = resolveInvestigatorReveal(source, session.investigatorReveal.targetPlayerId, world);
    if (investigatorReveal) updated = { ...session, investigatorReveal };
  } else if (session.washerwomanReveal) {
    const washerwomanReveal = resolveWasherwomanReveal(source, session.washerwomanReveal.targetPlayerId,
      { ...world, players: world.players.map(p => p.id === session.washerwomanReveal!.targetPlayerId ? { ...p, dead: false } : p) });
    if (washerwomanReveal) updated = { ...session, washerwomanReveal };
  } else if (session.gypsyReveal) {
    const result = resolveGypsyReveal(session.gypsyReveal.targetPlayerId, world);
    if (result) updated = { ...session, gypsyReveal: result.reveal };
  } else if (session.priestReveal) {
    const target = world.players.find(p => p.id === session.priestReveal!.targetPlayerId);
    const roleId = target?.illusion ? "m11" : target?.disguisedRole ?? target?.displayRole ?? target?.abilityRole;
    if (roleId) updated = { ...session, priestReveal: { ...session.priestReveal, roleId } };
  } else if (session.gamblerReveal) {
    const reveal = session.gamblerReveal;
    const correct = reveal.playerIds.some(id => {
      const target = world.players.find(p => p.id === id);
      return (target?.illusion ? "m11" : target?.disguisedRole ?? target?.displayRole ?? target?.abilityRole) === reveal.roleId;
    });
    updated = { ...session, gamblerReveal: { ...reveal, correct } };
  }
  return updated ? { ...updated, informationInputs: inputs, resultRevision: (session.resultRevision ?? 1) + 1 } : null;
}

/** Small result-specific descriptions, excluding completion/use and visibility. */
export function phoneInformationInputs(session: PhoneSession, world: PhoneWorld): string | null {
  const source = world.players.find(p => p.id === session.sourcePlayerId);
  if (session.santaReveal || session.shepherdReveal) {
    const ids = session.shepherdReveal?.playerIds ?? [session.santaReveal!.targetPlayerId];
    const targets = ids.map(id => world.players.find(p => p.id === id));
    if (session.shepherdReveal && targets.some(p => p?.illusion)) return JSON.stringify([ids, "confused"]);
    return JSON.stringify([targets.some(p => p?.illusion) ? null : source?.actingPoisoned, targets.map(p => p ? [p.id, broadAlignment(p), !!p.illusion] : null)]);
  }
  const targetId = session.monkeyReveal?.targetPlayerId ?? session.foxReveal?.targetPlayerId
    ?? session.investigatorReveal?.targetPlayerId ?? session.washerwomanReveal?.targetPlayerId
    ?? session.gypsyReveal?.targetPlayerId ?? session.priestReveal?.targetPlayerId;
  const target = world.players.find(p => p.id === targetId);
  const identity = (p: PhonePlayer) => [p.id, p.illusion ? "m11" : p.disguisedRole ?? p.displayRole ?? p.abilityRole];
  if (session.monkeyReveal && target) {
    const shown = target.disguisedRole ?? target.displayRole ?? target.abilityRole;
    const shownPlayer = !target.illusion && target.disguisedRole && target.disguisedTargetPlayerId
      ? (world.players.find(p => p.id === target.disguisedTargetPlayerId) ?? target)
      : target;
    return JSON.stringify([identity(target), target.illusion ? null : [source?.actingPoisoned, shown === "a02" ? countsAsEvilBeing(shownPlayer) : null]]);
  }
  if (session.priestReveal && target) return JSON.stringify(identity(target));
  if (session.gamblerReveal) return JSON.stringify(session.gamblerReveal.playerIds.map(id => world.players.find(p => p.id === id)).map(p => p ? identity(p) : null));
  if (session.washerwomanReveal && target) return JSON.stringify(target.illusion ? "illusion" : [target.clothing, source?.actingPoisoned]);
  if (session.foxReveal || session.investigatorReveal || session.gypsyReveal) {
    const ids = getLivingSeatGroup(world.players, targetId!, p => p.dead);
    if (!session.gypsyReveal && ids.some(id => world.players.find(p => p.id === id)?.illusion)) return JSON.stringify([ids, "confused"]);
    return JSON.stringify([session.gypsyReveal ? null : source?.actingPoisoned, ids.map(id => {
      const p = world.players.find(p => p.id === id)!;
      return session.gypsyReveal ? [id, p.poisoned] : [id, p.illusion, session.foxReveal ? countsAsEvilBeing(p) : p.actedTonight];
    })]);
  }
  return null;
}
