import { BeginnerToggle } from "@/components/game/BeginnerToggle";
import { matchBeginnerSeats } from "@/lib/beginnerPlayers";
import { announcementChoices, publicAtmosphere, reconcileChronicle } from "@/lib/chronicle";
import { ChronicleControls } from "@/components/game/VillageChronicle";
import { setRoomDisplayRoles } from "@/lib/roomDisplay";
import { generateRoomCode, isRoomClosed, resetDestination, ROOM_CLOSURE, successorRoom } from "@/lib/roomClosure";
import { PreferredRoles } from "@/components/game/PreferredRoles";
import { GameOverModal } from "@/components/game/GameOverModal";
import { conclusion } from "@/lib/conclusion";
import { CHARGE_POWERS } from "@/lib/powerState";
import { tribunalEligibility, mediumTribunalInstruction, hasGhostDoubleVote } from "@/lib/tribunal";
import { RULEBOOK_TRIBUNAL_ANNOUNCEMENTS } from "@/lib/i18n/rulebookContent";
import { hasPoisonedLivingPower } from "@/lib/gameRules";
import { LimitedPowerUses, PowerUseCheckbox } from "@/components/game/LimitedPowerUses";
import { scheduleSantaGift } from "@/lib/santa";
import { correctionControl, correctionSlotId, contextCharacterKey, contextControlLabel, contextSlotId, placeContextSlots, type ContextControl } from "@/lib/contextualControls";
import { convertPoisonedSisters, poisonedSisterIds } from "@/lib/sisterConversion";
import { sealSelection, revertSelection } from "@/lib/selectionActions";
import { phoneInformationLogDetail, presentInformationCard, reconcilePhoneInformationLogs } from "@/lib/informationPresentation";
import { cleanClothes, toggleClothing, observedActors, isObservationEffect } from "@/lib/observations";
import cleanClothesIcon from "@/assets/display/icons/clothes_clean.webp";
import { gmEffectLabel, gmDisplayEffects } from "@/lib/gmEffectPresentation";
import { gmLogSnapshot } from "@/lib/gmLogSnapshot";
import { contextActionPresentation } from "@/lib/actionPresentation";
import { spendProtectionUse, toggleProtectionUse } from "@/lib/protectionUsage";
import { findInformation, type EyeRole } from "@/lib/information";
import { getMimeCopyCandidates as resolveMimeCopyCandidates, hasSharedSpyHistory, sealInformationActions, revertEyeInformation, resolveEyeInformation } from "@/lib/informationResolution";
import { activeEffectTarget, applySourceEffect, currentApplications, endSourceEffect, projectSourceEffects, removeSourceEffect, expireSourceEffects, transferPoison, revertSourceEffect, sourceHasHistory, enemyDiedSinceLastNight, effectSource, sealSourceEffects } from "@/lib/sourceEffects";
import { toggleLover, replaceLover, protectCouple, reconcileRelationships, revertRelationship, sealRelationships } from "@/lib/relationships";
import { pendingAngelTargetIds, queueAngelReturn, resolveAngelReturns, convertVampireTarget, conversionFor, conversionDisablesPower, setConversionRetention, revertReturnAction, reconcileReturnActions, sealReturnActions } from "@/lib/returnActions";
import { readPowerState, powerRoles } from "@/lib/powerUsage";
import { resolveObjectives, objectiveRole } from "@/lib/objectives";
import { changeObjective, applyHarlotObjective, revertObjectiveAction, sealObjectiveActions, reconcileObjectiveActions } from "@/lib/objectiveActions";
import { getAlignmentOptions, type AlignmentObjective } from "@/lib/alignment";
import { chooseArchangelGhost } from "@/lib/archangel";
import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { broadcastNotification } from "@/lib/realtimeBroadcast";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { QRCodeSVG } from "qrcode.react";
import { motion, AnimatePresence } from "framer-motion";
import { PlayerCircle } from "@/components/game/PlayerCircle";
import { AddPlayerForm } from "@/components/game/AddPlayerForm";
import { GameModeSelector } from "@/components/game/GameModeSelector";
import { RoleSelector } from "@/components/game/RoleSelector";
import { CHARACTER_ACCENT, getCharacterAffiliation } from "@/lib/characterAccent";
import { NightScript } from "@/components/game/NightScript";
import { DayTribunalPanel, type DayTribunalPanelHandle, type TribunalLine } from "@/components/game/DayTribunalPanel";
import { contextualIntents } from "@/lib/contextualActions";
import { PopoverTrigger } from "@/components/ui/popover";
import { PlayerStatusPopover, type ContextAction } from "@/components/game/PlayerStatusPopover";
import { RevealModal } from "@/components/game/RevealModal";
import { RulebookModal } from "@/components/game/RulebookModal";
import { GameLogModal } from "@/components/game/GameLogModal";
import { GMPhoneInteraction } from "@/components/game/GMPhoneInteraction";
import { GMInteractionWorkspace } from "@/components/game/GMInteractionWorkspace";
import { GMPlayerActionModal, type GMPlayerActionModalMode } from "@/components/game/GMPlayerActionModal";
import { useGMPlayerActionMirrors } from "@/hooks/usePlayerActionMirrors";
import { GMPlayerActionApprovalPanel } from "@/components/game/GMPlayerActionApprovalPanel";
import { TravellerAlignmentModal } from "@/components/game/TravellerAlignmentModal";
import {
  TravellerAssignmentCard,
  TravellerInviteModal,
  TravellerPlacementToken,
  TravellerRequestPanel,
} from "@/components/game/TravellerControls";
import { GMControls } from "@/components/game/GMControls";
import { Bell, Copy, Check, Users, Send, AlertTriangle, X, Minus, Play, Pause, Settings, RotateCcw, Eye, EyeOff, Crosshair } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { generateRoster, ESSENTIAL_ROLES, EVIL_ROLES, ROLES, TRAVELLER_ROLES, WEREWOLF_ROLES, WEB_IMMUNE_ROLES, getExpectedWerewolfCount, hasSpyInformationPool, isCopyableRole, isEightToElevenPlayerCount, isRoleId, type RoleId } from "@/lib/roles";
import { LanguageContext, coerceLanguage, getEffectLabel, getRoleLabel, getTranslation, t, getToast, getValidation, format, type Language, type WinKind } from "@/lib/i18n";
import { getActiveSeasonalRoleIds, resolveRoleImage } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import { getScriptOrderIndex } from "@/lib/nightScript";
import { useGMGameState } from "@/hooks/useGMGameState";
import { useGMCheckpoint } from "@/hooks/useGMCheckpoint";
import { createGMGameState, type GMGameState } from "@/lib/gmGameState";
import { finishParanoidAction, planParanoidAction } from "@/lib/gameplayActions";
import { projectGMCharacters } from "@/lib/gmRosterProjection";
import type { CheckpointCommand, CheckpointPlayerPatch, readGMAuthority } from "@/lib/gmCheckpointClient";
import { buildJoinUrl, getDefaultJoinBaseUrl, normalizeJoinBaseUrl } from "@/lib/joinUrl";
import { getLanConfig } from "@/lib/lanMode";
import { createRandomId } from "@/lib/randomId";
import { copyText } from "@/lib/clipboard";
import { OpaqueModalBackdropContext } from "@/lib/modalBackdrop";
import { GameModal } from "@/components/game/GameModal";
import { GameModalMinimizeContext } from "@/lib/gameModalMinimize";
import {
  canWhiteWolfTarget,
  hasOtherLivingWerewolf,
  hasPoisonedPackMember,
  hasPoisonedSecretLover,
  type WhiteWolfPlayerState,
} from "@/lib/gameRules";
import { detectAutomaticVictory, getVictoryStateSignature, playerWinsAnyVictoryGroup, type AutomaticWinKind, type VictoryPlayer } from "@/lib/victory";
import { WinConfirmModal, WinPickerModal } from "@/components/game/WinConfirmModal";
import { MAX_GAME_LOG_EVENTS, type GameLogEvent, type GameLogPhase, type GameLogPlayerSnapshot, type GameLogSnapshot } from "@/lib/gameLog";
import { normalizeStatusEffectSet, type PlayerStatus, type StatusEffect } from "@/lib/effects";
import { gmEffectGlows } from "@/lib/gmEffectGlows";
import { GMEffectGlow } from "@/components/game/GMEffectGlow";
import { PlayerEffectIcons } from "@/components/game/PlayerEffectIcons";
import { WASHERWOMAN_CLOTHES, type ClothingEffect } from "@/lib/washerwoman";
import { resolveGangsterTarget } from "@/lib/gangster";
import { hasIntrinsicProtection } from "@/lib/immunity";
import { planDoomsayerActivation } from "@/lib/doomsayer";
import { canMarkJesterVotes, clearJesterVotes, setJesterVote, jesterTargetPools, jesterTargets, pendingJesterExecution, planJesterAssassination } from "@/lib/jester";
import { activeDisguiseTargetId, disguisedCardForPlayer, hasDisguiserInGame, reconcileDisguiser, setDisguiseTarget } from "@/lib/disguiser";
import { resolveVigilanteTarget, vigilanteCompleted, vigilanteEligible } from "@/lib/vigilante";
import { applyAttack, syncAttackProtection, saveAttacks, sealAttackCommand, revertAttackEvent, paranoidVictimIds, seerTargets, makeAttackObservations } from "@/lib/attackState";
import { replayAttacks, type AttackKind, type AttackSource } from "@/lib/attackResolution";
import { brotherRescueTargets, currentDeath, identifyDeaths, finalizeDeaths, returnFromDeath, exilePlayer, reconcileDeaths, reconcileLovers,
  resolveKnightTriggers, resolveTetanus, linkDeathConsequence, powerDeathSupport, sealDeathCommand, inheritActorAfterDeath, collectDeadPower, settleGraveExchanges } from "@/lib/deathLifecycle";
import { useGMPhoneActions } from "@/hooks/usePhoneActions";
import { useGameRuntime } from "@/hooks/useGameRuntime";
import { formatGameRuntime } from "@/lib/gameRuntime";
import { getCompletedPhoneActionParticipants, getPhoneParticipants, getRoleActionPhoneConfig, isRoleActionPhoneMode, phoneCompletionKey, shouldExhaustMonkeyPower, type PhoneAction, type PhoneSession, type PhoneWorld } from "@/lib/phoneActions";
import { playerActionUses, planPlayerActionSync } from "@/lib/gmPlayerActionSync";
import { reconcileCurrentInformation } from "@/lib/informationWorld";
import { setLimitedInformationUses, sealPhoneActions, reconcileActionSessions, revertPhoneAction } from "@/lib/phoneActionCorrection";
import { changedPowerUse, nightPowerUseKey } from "@/lib/scriptActionTracking";
import { PHONE_MODE, type PhoneMode } from "@/lib/phoneActionModes";
import { getPhoneActionTitle } from "@/lib/phoneActionPresentation";
import { isProphecyRetentionActive } from "@/lib/prophecy";
import { canColossusRetaliate, isColossusTarget, resolveColossusTarget } from "@/lib/colossus";
import { getActorIdolUsesAfterSelection, getEffectiveRoleAssignments, parsePlayerCharacter,  } from "@/lib/actor";
import { EMPTY_POWER_STATE, type PowerState } from "@/lib/powerState";
import {
  drunkardMechanicPlayers,
  keepDrunkardReplacement,
  pickDrunkardReplacement,
} from "@/lib/drunkard";
import {
  createButlerNightState,
  isPlayerActingPoisonedWithButler,
  reconcileButlerNight,
  resolveButlerAssistance,
} from "@/lib/butler";
import {
  advanceDogWolfStateForNight,
  createDogWolfState,
  getDogWolfPlayerIds,
  type DogWolfStates,
} from "@/lib/dogWolf";
import {
  encodePlayerCharacterMetadata,
  parsePlayerCharacterMetadata,
  type ObjectiveEffectId,
} from "@/lib/playerCharacter";
import {
  normalizePlayerActionState,
  createPlayerActionRequest,
  getPlayerActionNoticeKey,
  getPlayerActionRole,
  type PlayerActionRequest,
  type PlayerActionState,
} from "@/lib/playerActions";
import { submitRoomPlayerAction } from "@/lib/playerActionClient";
import { getDuplicateUniqueRoles } from "@/lib/roleValidation";
import villagerIcon from "@/assets/display/icons/villager.webp";
import { useDevelopmentMode } from "@/hooks/useDevelopmentMode";
import { DevelopmentTools } from "@/components/game/DevelopmentTools";
import { isTestPlayer, nextTestPlayers } from "@/lib/testPlayers";
import { ROLE_DRAG_ACTIONS as SHARED_ROLE_DRAG_ACTIONS } from "@/lib/roleActions";
import { isAbilityGhost, beginnerTraveller, desiredPublicTravellerRole, pickTravellerAlignment, pickTravellerRole, type TravellerAlignment, type TravellerState } from "@/lib/travellers";
import { acceptTimerRevision, formatTimerCountdown, parseTimerState, type TimerState } from "@/lib/timerState";
import { useProjectedRoomTimer } from "@/hooks/useProjectedRoomTimer";
import { transitionWithRecovery } from "@/lib/timerTransitionClient";

const JOIN_BASE_URL_STORAGE_KEY = "wotct_join_base_url";
const GM_ADVANCED_STORAGE_PREFIX = "wotct_gm_advanced_";
const ROLE_DRAG_ACTIONS: Partial<Record<RoleId, string>> = {
  ...SHARED_ROLE_DRAG_ACTIONS,
  s01: "role-s01",
};

function getIndependentActionUses(powerState: PowerState | undefined, role: RoleId): number | undefined {
  if (!powerState) return undefined;
  if (role === "v10") return powerState.paranoidCharges;
  if (role === "v18") return powerState.angelCharges;
  if (role === "v23") return powerState.spiderDayChangeUsed ? 1 : 0;
  if (role === "m07") return powerState.motherCurseChangeUsed ? 1 : 0;
  return undefined;
}

type Player = {
  id: string;
  name: string;
  seat_position: number | null;
  character: string | null;
  is_alive: boolean;
  is_ready?: boolean;
  last_seen_at?: string;
  is_traveller: boolean;
  traveller_state: TravellerState | null;
  traveller_role: string | null;
  traveller_alignment: TravellerAlignment | null;
};

function isPoisonedDayActionTarget(player: Player, role: "v10" | "v18", actorId: string, targetId: string, permanentlyDead: ReadonlySet<string>) {
  return player.traveller_state !== "exiled" && player.seat_position !== null && player.id !== actorId && player.id !== targetId
    && permanentlyDead.has(player.id) === (role === "v18");
}

type Room = {
  checkpoint_revision?: number;
  id: string;
  code: string;
  status: string;
  language?: Language;
  player_action_state?: PlayerActionState | null;
  phase_state?: { phase: "night" | "day" | "tribunal"; number: number; beginnerMode?: boolean } | null;
  timer_state?: TimerState | null;
  timer_defaults?: TimerDefaults | null;
  game_over_state?: unknown;
};

type TimerDefaults = {
  day: number;
  tribunal: number;
};

const FALLBACK_TIMER_DEFAULTS: TimerDefaults = { day: 300, tribunal: 180 };

function normalizeTimerDefaults(value: unknown): TimerDefaults {
  if (!value || typeof value !== "object") return FALLBACK_TIMER_DEFAULTS;
  const partial = value as Partial<TimerDefaults>;
  const day = typeof partial.day === "number" && partial.day > 0 ? partial.day : FALLBACK_TIMER_DEFAULTS.day;
  const tribunal = typeof partial.tribunal === "number" && partial.tribunal > 0 ? partial.tribunal : FALLBACK_TIMER_DEFAULTS.tribunal;
  return { day, tribunal };
}

function serializeEffects(effects: Record<string, Set<StatusEffect>>): Record<string, StatusEffect[]> {
  return Object.fromEntries(Object.entries(effects).map(([playerId, set]) => [playerId, Array.from(normalizeStatusEffectSet(set))]));
}

const POISON_DRAG_ROLE: RoleId = "e02";
const KILL_DRAG_ROLE: RoleId = "e01";
const SHAMAN_ROLE: RoleId = "e03";
const ILLUSION_DRAG_ROLE: RoleId = "m11";
const EFFECT_SOURCE_ROLES: Partial<Record<StatusEffect, RoleId>> = {
  soldier: "v09",
  vote_against: "v11",
  vote_double: "v11",
  acquitted: "v15",
  host: "v16",
  immunity_full: "v17",
  prophecy: "v19",
  idol: "a04",
  owner: "a02",
  accused: "v22",
  accused_next: "v22",
  accused_dog: "v22",
  accused_next_dog: "v22",
  werewolf_turned: "m03",
  enemy: "m05",
  immunity_onetime: "m05",
  lover: "s01",
  immunity_cupid: "s01",
  evil_being: "f02",
  vote_revoked: "f01",
  adoptive_dad: "l02",
  burned: "v15",
  immunity_werewolf: "v08b",
  tetanus: "v07",
  webbed: "v23",
  webbed_dog: "v23",
  cursed: "m07",
  caught: "v23",
  caught_dog: "v23",
  spied_on: "f02",
  immunity_execution: "t04",
  devil_advocate_execution: "t04",
  devil_advocate_used: "t04",
  devil_advocate_used_dog: "t04",
  dug_up: "a05",
  idol_dog: "a02",
  adoptive_dad_dog: "a02",
  enemy_dog: "a02",
  dug_up_dog: "a02",
  dug_up_mime: "a03",
};

const SOURCE_SCOPED_EFFECTS = new Set<StatusEffect>([
  "enemy",
  "spied_on",
  "accused",
  "accused_next",
  "accused_dog",
  "accused_next_dog",
  "devil_advocate_used",
  "devil_advocate_used_dog",
  "soldier",
  "vote_against",
  "vote_double",
  "acquitted",
  "host",
  "immunity_full",
  "prophecy",
  "vote_revoked",
  "adoptive_dad",
  "burned",
  "webbed",
  "webbed_dog",
  "cursed",
  "dug_up",
  "adoptive_dad_dog",
  "dug_up_dog",
  "dug_up_mime",
  "immunity_execution",
  "devil_advocate_execution",
]);

function GMRoom() {
  const { roomId } = useParams<{ roomId: string }>();
  return <GMRoomSession key={roomId} roomId={roomId} />;
}

function GMRoomSession({ roomId }: { roomId?: string }) {
  const navigate = useNavigate();
  const development = useDevelopmentMode();
  const [inspectObservations, setInspectObservations] = useState(false);
  const addingTestPlayers = useRef(false);
  const [testPlayersPending, setTestPlayersPending] = useState(false);
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const [room, setRoom] = useState<Room | null>(null);
  const [roomLoadError, setRoomLoadError] = useState<"missing" | "connection" | null>(null);
  const [roomLoadAttempt, setRoomLoadAttempt] = useState(0);
  const { state: gmGameState, setters: gmSet, getState, replaceState, planChanges, planning, stagePlayers, afterCommit } = useGMGameState();
  const {
    roleAssignments,
    rolesAssigned,
    pendingChanges,
    advancedEnabled,
    beginnerMode,
    nightNumber,
    playerStatuses,
    permanentlyDead,
    poisonTargetsBySource,
    illusionTargetsBySource,
    shamanCharges,
    lastNightDeadPlayerIds,
    foxDisabled,
    gameCyclePhase,
    dayPhase,
    killSources,
    killSourcePlayerIds,
    playerEffects,
    clothesPersistentCharredPlayerIds,
    clothesBaselineKey,
    paranoidCharges,
    angelCharges,
    bigBadWolfCharges,
    cupidCharges,
    vampireWolfUsed,
    prophecyDeadAtNight,
    judgeCharges,
    accuserCharges,
    spiderDayChangeUsed,
    motherCurseChangeUsed,
    packHuntTargets,
    alignmentOverrides,
    travellerUses,
    cubSecondHunt,
    astronomerBlocksWerewolvesTonight,
    monkeyDisabled,
    declinedAutomaticVictory,
    completedScriptLineKeys,
    usedNightPowerKeys,
    colossusUsedPlayerIds,
    colossusNightSeed,
    usedTravellerPowerIds,
    gameLogEvents,
    actorIdolUses,
    actorCopiedRole,
    actorCopyNoticeNight,
    actorPowerState,
    mimeCopiedRole,
    mimeMechanicalRole,
    mimePowerState,
    collectorCopies,
    drunkardReplacementRole,
    drunkardPowerState,
    dogWolfStates,
    sourcedEffectTargets,
    spiderCaughtBySource,
  } = gmGameState;
  const {
    roleAssignments: setRoleAssignments,
    rolesAssigned: setRolesAssigned,
    pendingChanges: setPendingChanges,
    advancedEnabled: setAdvancedEnabled,
    beginnerMode: setBeginnerMode,
    nightNumber: setNightNumber,
    shamanCharges: setShamanCharges,
    lastNightDeadPlayerIds: setLastNightDeadPlayerIds,
    foxDisabled: setFoxDisabled,
    nightTargetedPlayerIds: setNightTargetedPlayerIds,
    gameCyclePhase: setGameCyclePhase,
    dayPhase: setDayPhase,
    savedLoverSuicideIds: setSavedLoverSuicideIds,
    playerEffects: setPlayerEffects,
    clothesPersistentCharredPlayerIds: setClothesPersistentCharredPlayerIds,
    clothesBaselineKey: setClothesBaselineKey,
    paranoidCharges: setParanoidCharges,
    angelCharges: setAngelCharges,
    vampireWolfUsed: setVampireWolfUsed,
    dayKilledPlayerIds: setDayKilledPlayerIds,
    prophecyDeadAtNight: setProphecyDeadAtNight,
    judgeCharges: setJudgeCharges,
    accuserCharges: setAccuserCharges,
    saviourLastTarget: setSaviourLastTarget,
    villageElderLastTarget: setVillageElderLastTarget,
    spiderDayChangeUsed: setSpiderDayChangeUsed,
    motherCurseChangeUsed: setMotherCurseChangeUsed,
    packHuntTargets: setPackHuntTargets,
    travellerUses: setTravellerUses,
    cubSecondHunt: setCubSecondHunt,
    astronomerBlocksWerewolvesTonight: setAstronomerBlocksWerewolvesTonight,
    monkeyDisabled: setMonkeyDisabled,
    declinedAutomaticVictory: setDeclinedAutomaticVictory,
    completedScriptLineKeys: setCompletedScriptLineKeys,
    completedScriptLineActors: setCompletedScriptLineActors,
    usedNightPowerKeys: setUsedNightPowerKeys,
    colossusUsedPlayerIds: setColossusUsedPlayerIds,
    colossusNightSeed: setColossusNightSeed,
    usedTravellerPowerIds: setUsedTravellerPowerIds,
    werewolfDeathFlags: setWerewolfDeathFlags,
    scriptActionLineKeys: setScriptActionLineKeys,
    gameLogEvents: setGameLogEvents,
    actorIdolUses: setActorIdolUses,
    actorCopiedRole: setActorCopiedRole,
    actorCopyNoticeNight: setActorCopyNoticeNight,
    actorPowerState: setActorPowerState,
    mimeCopiedRole: setMimeCopiedRole,
    mimeMechanicalRole: setMimeMechanicalRole,
    mimeCornerRole: setMimeCornerRole,
    mimePowerState: setMimePowerState,
    collectorCopies: setCollectorCopies,
    drunkardReplacementRole: setDrunkardReplacementRole,
    drunkardPowerState: setDrunkardPowerState,
    dogWolfStates: setDogWolfStates,
    spiderCaughtBySource: setSpiderCaughtBySource,
  } = gmSet;
  const [players, setPlayers] = useState<Player[]>([]);
  const [copied, setCopied] = useState(false);
  const [copiedJoinLink, setCopiedJoinLink] = useState(false);
  const [playerActionState, setPlayerActionState] = useState<PlayerActionState>(() => normalizePlayerActionState(null));
  const [resolvingPlayerAction, setResolvingPlayerAction] = useState(false);
  const playerActionResolutionsInFlight = useRef(new Set<string>());
  const mirroredSubmissionInFlight = useRef(false);
  const applyPlayerActionState = useCallback((value: unknown) => {
    const next = normalizePlayerActionState(value);
    setPlayerActionState((current) => value != null && (next.revision ?? 0) < (current.revision ?? 0) ? current : next);
  }, []);
  const [completedPlayerActionMirror, setCompletedPlayerActionMirror] = useState<GMPlayerActionModalMode | null>(null);
  const [resolvedPlayerActionNotice, setResolvedPlayerActionNotice] = useState<{
    request: PlayerActionRequest;
    accepted: boolean;
  } | null>(null);
  const gameOverWriteInFlight = useRef(false);
  const roleWriteInFlight = useRef(false);
  const roomLifecycleInFlight = useRef(false);
  const characterWritesInFlight = useRef(new Set<string>());
  const [joinBaseOverride, setJoinBaseOverride] = useState(() => {
    if (typeof window === "undefined") return "";
    return window.localStorage.getItem(JOIN_BASE_URL_STORAGE_KEY) ?? "";
  });


  // Night & status tracking

  const [listPopoverId, setListPopoverId] = useState<string | null>(null);


  // Game cycle

  // Kill tracking

  // FortuneTeller fake map

  // Poison auto-removal tracking

  // Status effects per player

  // Role charges

  // Executado tracking for day kills

  const [timerDefaults, setTimerDefaults] = useState<TimerDefaults>(FALLBACK_TIMER_DEFAULTS);

  // Paranoid kill announcement for tribunal

  // Reveal modals (Little Girl, Lamplighter, Werewolf Seer)
  const [qrPopupOpen, setQrPopupOpen] = useState(false);
  const [travellerInviteOpen, setTravellerInviteOpen] = useState(false);

  // Track when a prophecy-tagged player became perma-dead (for +1 night persistence).
  // Key: playerId. Value: nightNumber the player perma-died with prophecy status.
  // The player's role line still appears during nightNumber === storedNight + 1.

  // Track Judge/Accuser checkboxes (live action only)

  // Track last targets for Saviour / VillageElder da Aldeia (so retarget removes the previous effect)

  // Vampire victim "keeps power" toggle (default true once turned). Square checkbox.

  const [hideScreenMode, setHideScreenMode] = useState(false);
  const [minimizedGmActionId, setMinimizedGmActionId] = useState<string | null>(null);
  const [syncedTimerState, setSyncedTimerState] = useState<TimerState | null>(null);
  const syncedTimerRef = useRef<TimerState | null>(null);
  const durablePhaseRef = useRef<Room["phase_state"]>(null);
  const [roomTimerLoaded, setRoomTimerLoaded] = useState<string | null>(null);
  const [timerPending, setTimerPending] = useState(false);
  const [timerUncertain, setTimerUncertain] = useState(false);
  const timerTransitionBusy = useRef(false);
  const [hiddenTimerEditing, setHiddenTimerEditing] = useState(false);
  const [hiddenTimerMinutes, setHiddenTimerMinutes] = useState("0");
  const [hiddenTimerSeconds, setHiddenTimerSeconds] = useState("0");
  const dayPanelRef = useRef<DayTribunalPanelHandle>(null);
  const pendingDrunkardSetupLogRef = useRef<RoleId | null>(null);
  const pendingActorDogFallbackLogRef = useRef<string | null>(null);
  const suppressedRoleLogIdsRef = useRef<Set<string>>(new Set());
  const pendingRoleChangeSourcesRef = useRef<Map<string, { sourcePlayerId: string; sourceRole: RoleId }>>(new Map());
  const pendingGameActionLogSourcesRef = useRef<Map<string, string>>(new Map());
  const suppressedPoisonLogAddsRef = useRef<Set<string>>(new Set());
  const suppressedEffectLogAddsRef = useRef<Set<string>>(new Set());
  const suppressedStatusLogAddsRef = useRef<Set<string>>(new Set());
  const resolvedPlayerActionRequestIdsRef = useRef<Set<string>>(new Set());
  const gameLogDiffReadyRef = useRef(false);
  const previousGameLogStateRef = useRef<{
    playerStatuses: Record<string, PlayerStatus>;
    permanentlyDead: Set<string>;
    poisonedPlayerIds: Set<string>;
    illusionPlayerIds: Set<string>;
    playerEffects: Record<string, Set<StatusEffect>>;
    roleAssignments: Record<string, RoleId>;
    gameCyclePhase: "night" | "day" | "tribunal";
    dayPhase: "day" | "tribunal";
    nightNumber: number;
  } | null>(null);

  // Spider (v23) reveal modal

  // Spy (f02) reveal modal
  const broadcastPlayerSync = useCallback((playerIds?: string[]) => {
    if (!roomId) return;
    void broadcastNotification(`player-sync-${roomId}`, "sync", { playerIds });
  }, [roomId]);

  const projectPlayers = useCallback((next: GMGameState, changes: Partial<CheckpointCommand>) => {
    const patches = new Map((changes.players ?? []).map(patch => [patch.id, patch]));
    if ((changes.roomStatus ?? room?.status) === "playing" && next.rolesAssigned && !next.pendingChanges) {
      const roster = players.map(player => ({ ...player, ...patches.get(player.id) }));
      const characters = projectGMCharacters(next, roster);
      for (const player of roster) {
        const patch = patches.get(player.id);
        const character = characters[player.id];
        if (!character || (next.permanentlyDead.has(player.id) && next.prophecyDeadAtNight[player.id] === undefined
          && patch?.character === undefined)) continue;
        if (character !== player.character || patch?.character !== undefined) {
          patches.set(player.id, { ...patch, id: player.id, character });
        }
      }
    }
    return [...patches.values()];
  }, [players, room?.status]);
  const publishPlayers = useCallback((patches: CheckpointPlayerPatch[]) => {
    if (!patches.length) return;
    const byId = new Map(patches.map(patch => [patch.id, patch]));
    setPlayers(previous => previous.map(player => {
      const patch = byId.get(player.id);
      return patch ? { ...player, ...patch } : player;
    }));
    broadcastPlayerSync(patches.map(patch => patch.id));
  }, [broadcastPlayerSync]);
  const announceChronicle = useCallback((revision: number) => {
    if (roomId) void broadcastNotification(`player-sync-${roomId}`, "chronicle", { revision });
  }, [roomId]);
  const checkpointRecovery = useRef<(result: Awaited<ReturnType<typeof readGMAuthority>>) => void>(() => undefined);
  const { loaded: gmSnapshotLoaded, problem: checkpointProblem, busy: checkpointBusy,
    execute: executeCheckpoint, executing: checkpointExecuting, ready: checkpointReady,
    recover: recoverCheckpoint, observeRevision: observeCheckpointRevision, getRevision: getCheckpointRevision,
    authorityVersion: checkpointAuthorityVersion } = useGMCheckpoint(roomId, room?.status, gmGameState, getState, replaceState, projectPlayers, publishPlayers, announceChronicle,
      result => checkpointRecovery.current(result), () => toast.info(getTranslation(coerceLanguage(room?.language)).ui.gmRoom.checkpointUpdated));

  const gameRuntime = useGameRuntime(roomId, room?.status, gmSnapshotLoaded);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { preferredRoles } = gmGameState;
  const [winPickerOpen, setWinPickerOpen] = useState(false);
  const [manualWinKind, setManualWinKind] = useState<WinKind | null>(null);
  const [tieWinnerGroups, setTieWinnerGroups] = useState<Set<AutomaticWinKind>>(new Set());
  const [automaticWinKind, setAutomaticWinKind] = useState<AutomaticWinKind | null>(null);

  const colossusUsedRef = useRef(colossusUsedPlayerIds);
  colossusUsedRef.current = colossusUsedPlayerIds;

  const seerActionRef = useRef<(targetId: string, sourceId: string) => void>(() => {});
  const santaDragRef = useRef<(sourceId: string, targetId: string) => void>(() => {});
  const monkeyDragRef = useRef<(sourcePlayerId: string, targetPlayerId: string) => void>(() => {});
  const scriptLinesRef = useRef<import("@/components/game/NightScript").ScriptActionLine[]>([]);
  // Rendered script metadata is a presentation input, never another saved eligibility catalogue.
  const [scriptActivity, setScriptActivity] = useState<{ night: number; playerIds: ReadonlySet<string>; keys: string }>({ night: 0, playerIds: new Set(), keys: "" });

  const completeScriptLineRef = useRef<(key: string, completed: boolean, progressOrder: number | null, ids: string[], acted?: boolean) => void>(() => {});
  const handleScriptLinesChange = useCallback((lines: import("@/components/game/NightScript").ScriptActionLine[]) => {
    scriptLinesRef.current = lines;
    const playerIds = new Set(lines.filter(line => line.countsAsAction).flatMap(line => line.participantIds));
    const keysSignature = JSON.stringify(lines.map(line => [line.key, line.sourcePlayerId, line.participantIds, line.requires, line.phoneMode]));
    setScriptActivity(previous => previous.night === nightNumber && previous.keys === keysSignature && previous.playerIds.size === playerIds.size
      && [...playerIds].every(id => previous.playerIds.has(id)) ? previous : { night: nightNumber, playerIds, keys: keysSignature });
    const keys = new Set(lines.filter((line) => line.countsAsAction).map((line) => line.key));
    setScriptActionLineKeys((previous) => [...keys].every((key) => previous.has(key)) ? previous : new Set([...previous, ...keys]));
  }, [nightNumber, setScriptActionLineKeys]);
  const [scriptAutoComplete, setScriptAutoComplete] = useState<{
    role: RoleId | null;
    sourcePlayerIds: string[];
    version: number;
  }>({ role: null, sourcePlayerIds: [], version: 0 });
  const [rulebookOpen, setRulebookOpen] = useState(false);
  const [rulebookRoleId, setRulebookRoleId] = useState<RoleId | null>(null);
  const [gameLogOpen, setGameLogOpen] = useState(false);


  const defaultJoinBaseUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return getLanConfig()?.joinBaseUrl || getDefaultJoinBaseUrl(window.location.origin, import.meta.env.VITE_PUBLIC_APP_URL);
  }, []);
  const joinBaseUrl = normalizeJoinBaseUrl(getLanConfig()?.joinBaseUrl || joinBaseOverride || defaultJoinBaseUrl);
  const joinUrl = room ? buildJoinUrl(room.code, joinBaseUrl) : "";
  const actorPlayerId = useMemo(
    () => Object.entries(roleAssignments).find(([, role]) => role === "a04")?.[0] ?? null,
    [roleAssignments],
  );
  const effectiveActorCopiedRole = actorCopiedRole;
  const drunkardPlayerId = useMemo(
    () => Object.entries(roleAssignments).find(([, role]) => role === "a01")?.[0] ?? null,
    [roleAssignments],
  );
  const mimePlayerId = useMemo(
    () => Object.entries(roleAssignments).find(([, role]) => role === "a03")?.[0] ?? null,
    [roleAssignments],
  );
  const actorIdolPlayerId = useMemo(
    () => Object.entries(playerEffects).find(([, effects]) => effects.has("idol"))?.[0] ?? null,
    [playerEffects],
  );
  const effectiveRoleAssignments = useMemo(
    () => getEffectiveRoleAssignments(roleAssignments, effectiveActorCopiedRole, drunkardReplacementRole),
    [drunkardReplacementRole, effectiveActorCopiedRole, roleAssignments],
  );
  const displayRoleAssignments = useMemo(() => {
    const assignments = { ...effectiveRoleAssignments };
    if (mimePlayerId && mimeCopiedRole) assignments[mimePlayerId] = mimeCopiedRole;
    for (const [id, copy] of Object.entries(collectorCopies)) assignments[id] = copy.role;
    return assignments;
  }, [collectorCopies, effectiveRoleAssignments, mimeCopiedRole, mimePlayerId]);
  const dogWolfPlayerIds = useMemo(
    () => {
      const playerIds = getDogWolfPlayerIds(roleAssignments, actorPlayerId, effectiveActorCopiedRole);
      for (const [id, copy] of Object.entries(collectorCopies)) if (copy.role === "a02" && !playerIds.includes(id)) playerIds.push(id);
      return playerIds;
    },
    [actorPlayerId, collectorCopies, effectiveActorCopiedRole, roleAssignments],
  );
  const activeDogWolfPlayerIds = useMemo(
    () => dogWolfPlayerIds.filter((playerId) => !permanentlyDead.has(playerId)),
    [dogWolfPlayerIds, permanentlyDead],
  );
  const abilityGhosts = useMemo(() => players.filter(p => isAbilityGhost(permanentlyDead.has(p.id), p.traveller_state)), [players, permanentlyDead]);
  const prophecyGhostPlayerIds = useMemo(() => {
    const playerIds = new Set<string>();
    for (const [playerId, deathNight] of Object.entries(prophecyDeadAtNight)) {
      if (nightNumber === deathNight + 1) playerIds.add(playerId);
    }
    return playerIds;
  }, [prophecyDeadAtNight, nightNumber]);
  const prophecyPowerPlayerIds = useMemo(() => {
    const playerIds = new Set<string>();
    const phase = gameCyclePhase === "day" ? dayPhase : gameCyclePhase;
    for (const [playerId, deathNight] of Object.entries(prophecyDeadAtNight)) {
      if (isProphecyRetentionActive(deathNight + 1, { phase, number: nightNumber })) playerIds.add(playerId);
    }
    return playerIds;
  }, [dayPhase, gameCyclePhase, nightNumber, prophecyDeadAtNight]);
  const abilityRoleAssignments = useMemo(() => powerRoles({ roleAssignments, actorCopiedRole: effectiveActorCopiedRole,
    drunkardReplacementRole, collectorCopies, dogWolfStates, permanentlyDead, mimeMechanicalRole }, prophecyPowerPlayerIds),
    [roleAssignments, effectiveActorCopiedRole, drunkardReplacementRole, collectorCopies, dogWolfStates, permanentlyDead, mimeMechanicalRole, prophecyPowerPlayerIds]);

  const effectiveObjectives = useMemo(() => resolveObjectives(gmGameState, players), [gmGameState, players]);
  const objectiveRoleAssignments = useMemo(() => Object.fromEntries(
    Object.entries(effectiveObjectives).map(([id, objective]) => [id, objectiveRole(objective) ?? effectiveRoleAssignments[id]]),
  ), [effectiveObjectives, effectiveRoleAssignments]);
  const resolvedVictoryPlayers = useMemo<VictoryPlayer[]>(() => players
    .filter(player => player.seat_position !== null && !!effectiveObjectives[player.id])
    .map(player => ({ id: player.id, role: objectiveRoleAssignments[player.id],
      characterRole: abilityRoleAssignments[player.id], objective: effectiveObjectives[player.id],
      alive: !permanentlyDead.has(player.id), effects: playerEffects[player.id] })),
  [players, effectiveObjectives, objectiveRoleAssignments, abilityRoleAssignments, permanentlyDead, playerEffects]);
  const poisonedPlayerIds = useMemo(
    () => new Set(Object.values(poisonTargetsBySource)),
    [poisonTargetsBySource],
  );
  const poisonedPlayerId = poisonedPlayerIds.values().next().value ?? null;
  const illusionPlayerIds = useMemo(
    () => new Set(Object.values(illusionTargetsBySource)),
    [illusionTargetsBySource],
  );
  const illusionPlayerId = illusionPlayerIds.values().next().value ?? null;
  const activeDeadGlowPlayerIds = useMemo(() => {
    const ids = new Set(prophecyPowerPlayerIds);
    if (gameCyclePhase === "night" && scriptActivity.night === nightNumber) {
      scriptActivity.playerIds.forEach(id => ids.add(id));
    }
    if (gameCyclePhase === "tribunal" || gameCyclePhase === "day" && dayPhase === "tribunal") {
      tribunalEligibility(gmGameState, players).participants.forEach(id => ids.add(id));
      for (const [id, role] of Object.entries(abilityRoleAssignments)) {
        if (hasGhostDoubleVote(gmGameState, id, role)) ids.add(id);
      }
    }
    return ids;
  }, [prophecyPowerPlayerIds, gameCyclePhase, dayPhase, scriptActivity, nightNumber, gmGameState, players, abilityRoleAssignments]);
  const playerEffectGlows = useMemo(() => gmEffectGlows(gmGameState, abilityRoleAssignments, poisonedPlayerIds, illusionPlayerIds, undefined, activeDeadGlowPlayerIds),
    [gmGameState, abilityRoleAssignments, poisonedPlayerIds, illusionPlayerIds, activeDeadGlowPlayerIds]);
  const isPlayerPoisoned = useCallback(
    (playerId: string | null | undefined) => !!playerId && poisonedPlayerIds.has(playerId),
    [poisonedPlayerIds],
  );
  const drunkardMechanicPlayerIds = useMemo(() => drunkardMechanicPlayers({ roleAssignments, actorCopiedRole: effectiveActorCopiedRole,
    mimeCopiedRole, mimeMechanicalRole, dogWolfStates }), [roleAssignments, effectiveActorCopiedRole, mimeCopiedRole, mimeMechanicalRole, dogWolfStates]);
  const butlerAssistance = useMemo(
    () => resolveButlerAssistance(gmGameState, players),
    [gmGameState, players],
  );
  const activeButlerMasterPlayerIds = useMemo(
    () => (butlerAssistance.active && butlerAssistance.masterPlayerId ? [butlerAssistance.masterPlayerId] : []),
    [butlerAssistance],
  );
  const isPlayerActingPoisoned = useCallback((playerId: string | null | undefined) => (
    isPlayerActingPoisonedWithButler(playerId, drunkardMechanicPlayerIds, poisonedPlayerIds, butlerAssistance)
  ), [butlerAssistance, drunkardMechanicPlayerIds, poisonedPlayerIds]);
  const actingPoisonedPlayerIds = useMemo(() => new Set(
    Object.keys(abilityRoleAssignments).filter((playerId) => isPlayerActingPoisoned(playerId)),
  ), [abilityRoleAssignments, isPlayerActingPoisoned]);
  const werewolfPackPoisoned = useMemo(() => hasPoisonedPackMember(abilityRoleAssignments, permanentlyDead,
    dogWolfPlayerIds, isPlayerActingPoisoned, playerEffects),
  [abilityRoleAssignments, dogWolfPlayerIds, isPlayerActingPoisoned, playerEffects, permanentlyDead]);

  const dogWolfOwnerRoles = useMemo(() => Object.fromEntries(
    dogWolfPlayerIds.flatMap((dogPlayerId) => {
      const ownerPlayerId = dogWolfStates[dogPlayerId]?.ownerPlayerId;
      const copiedPowerRole = abilityRoleAssignments[dogPlayerId];
      const displayedRole = copiedPowerRole && copiedPowerRole !== "a02"
        ? copiedPowerRole
        : ownerPlayerId ? effectiveRoleAssignments[ownerPlayerId] : null;
      return displayedRole ? [[dogPlayerId, displayedRole]] : [];
    }),
  ) as Record<string, RoleId>, [abilityRoleAssignments, dogWolfPlayerIds, dogWolfStates, effectiveRoleAssignments]);
  const independentPowerStates = useMemo(() => {
    const states: Record<string, PowerState> = {};
    for (const [id, role] of Object.entries(roleAssignments)) if (role === "x01" || role === "v30") states[id] = { ...EMPTY_POWER_STATE, santaCoalCharges: gmGameState.santaCoalCharges, shepherdCharges: gmGameState.shepherdCharges };
    if (actorPlayerId && effectiveActorCopiedRole && effectiveActorCopiedRole !== "a02") states[actorPlayerId] = actorPowerState;
    if (mimePlayerId && mimeMechanicalRole) states[mimePlayerId] = mimePowerState;
    for (const [id, copy] of Object.entries(collectorCopies)) states[id] = copy.powerState;
    if (drunkardPlayerId && drunkardReplacementRole) states[drunkardPlayerId] = drunkardPowerState;
    for (const dogPlayerId of dogWolfPlayerIds) {
      const dogState = dogWolfStates[dogPlayerId];
      if (dogState) states[dogPlayerId] = dogState.powerState;
    }
    return states;
  }, [roleAssignments, gmGameState.santaCoalCharges, gmGameState.shepherdCharges, actorPlayerId, actorPowerState, collectorCopies, dogWolfPlayerIds, dogWolfStates, drunkardPlayerId, drunkardPowerState, drunkardReplacementRole, effectiveActorCopiedRole, mimeMechanicalRole, mimePlayerId, mimePowerState]);

  const getStoredDogWolfFallbackState = useCallback((playerId: string) => {
    const player = players.find((candidate) => candidate.id === playerId);
    if (!player?.character) return null;
    const parsed = parsePlayerCharacter(player.character);
    const metadata = parsePlayerCharacterMetadata(player.character);
    if (!metadata.ownerPlayerId) return null;
    if (parsed.baseRole !== "a02" && parsed.actorCopiedRole !== "a02") return null;
    return createDogWolfState(metadata.ownerPlayerId);
  }, [players]);

  const spiderWebbedDiedSourcePlayerIds = useMemo(() => {
    const deadWebbedPlayerIds = Object.entries(playerEffects)
      .filter(([playerId, effects]) => (effects.has("webbed") || effects.has("webbed_dog")) && permanentlyDead.has(playerId))
      .map(([playerId]) => playerId);
    if (deadWebbedPlayerIds.length === 0) return [];
    const sourcedTargets = new Set(Object.values(sourcedEffectTargets)
      .map((targets) => targets.webbed ?? targets.webbed_dog)
      .filter((target): target is string => !!target));
    const hasLegacyUnsourcedTarget = deadWebbedPlayerIds.some((playerId) => !sourcedTargets.has(playerId));
    return Object.entries(abilityRoleAssignments).flatMap(([sourcePlayerId, role]) => {
      if (role !== "v23" || permanentlyDead.has(sourcePlayerId)) return [];
      const targetPlayerId = sourcedEffectTargets[sourcePlayerId]?.webbed ?? sourcedEffectTargets[sourcePlayerId]?.webbed_dog;
      if (targetPlayerId) return permanentlyDead.has(targetPlayerId) ? [sourcePlayerId] : [];
      return hasLegacyUnsourcedTarget && roleAssignments[sourcePlayerId] === "v23" ? [sourcePlayerId] : [];
    });
  }, [abilityRoleAssignments, permanentlyDead, playerEffects, roleAssignments, sourcedEffectTargets]);
  const spiderWebbedDied = spiderWebbedDiedSourcePlayerIds.length > 0;

  const motherCurseActionSourcePlayerIds = useMemo(() => {
    const sourcedCursedTargets = new Set(Object.values(sourcedEffectTargets)
      .map((targets) => targets.cursed)
      .filter((target): target is string => !!target));
    const hasLegacyUnsourcedCurse = Object.entries(playerEffects).some(([playerId, effects]) => (
      effects.has("cursed")
      && !sourcedCursedTargets.has(playerId)
      && !permanentlyDead.has(playerId)
      && playerStatuses[playerId] !== "dead"
    ));
    return Object.entries(abilityRoleAssignments).flatMap(([sourcePlayerId, role]) => {
      if (role !== "m07" || permanentlyDead.has(sourcePlayerId) || isPlayerActingPoisoned(sourcePlayerId)) return [];
      const targetPlayerId = sourcedEffectTargets[sourcePlayerId]?.cursed;
      const hasActiveTarget = !!targetPlayerId
        && !permanentlyDead.has(targetPlayerId)
        && playerStatuses[targetPlayerId] !== "dead"
        && !!playerEffects[targetPlayerId]?.has("cursed");
      const hasLegacyTarget = !targetPlayerId && hasLegacyUnsourcedCurse && roleAssignments[sourcePlayerId] === "m07";
      const changeUsed = independentPowerStates[sourcePlayerId]?.motherCurseChangeUsed
        ?? (roleAssignments[sourcePlayerId] === "m07" ? motherCurseChangeUsed : false);
      return ((!hasActiveTarget && !hasLegacyTarget) || !changeUsed) ? [sourcePlayerId] : [];
    });
  }, [abilityRoleAssignments, independentPowerStates, isPlayerActingPoisoned, motherCurseChangeUsed, permanentlyDead, playerEffects, playerStatuses, roleAssignments, sourcedEffectTargets]);

  const playerActionPowerUsesByRole = useMemo(() => playerActionUses(gmGameState), [gmGameState]);

  const pruneResolvedPlayerActionState = useCallback((state: PlayerActionState): PlayerActionState => {
    const removed = new Set(planPlayerActionSync(gmGameState, state, players)?.removeRequestIds ?? []);
    const requests = state.requests.filter(request => !removed.has(request.id) && !resolvedPlayerActionRequestIdsRef.current.has(request.id));
    return requests.length === state.requests.length ? state : { ...state, requests };
  }, [gmGameState, players]);


  useEffect(() => {
    if (!drunkardPlayerId) {
      if (drunkardReplacementRole) setDrunkardReplacementRole(null);
      setDrunkardPowerState({ ...EMPTY_POWER_STATE });
      return;
    }
    const otherRoles = Object.entries(roleAssignments)
      .filter(([playerId]) => playerId !== drunkardPlayerId)
      .map(([, role]) => role);
    if (keepDrunkardReplacement(drunkardReplacementRole, otherRoles, room?.status === "playing")) return;
    setDrunkardPowerState({ ...EMPTY_POWER_STATE });
    setDrunkardReplacementRole(pickDrunkardReplacement(otherRoles));
  }, [drunkardPlayerId, drunkardReplacementRole, roleAssignments, room?.status, setDrunkardPowerState, setDrunkardReplacementRole]);

  useEffect(() => {
    setDogWolfStates((previous) => {
      const validPlayerIds = new Set(dogWolfPlayerIds);
      const next: DogWolfStates = {};
      let changed = false;
      for (const playerId of validPlayerIds) {
        const prior = previous[playerId];
        const defaults = createDogWolfState(prior?.ownerPlayerId ?? null);
        next[playerId] = prior ? {
          ...defaults,
          ...prior,
          powerState: { ...defaults.powerState, ...prior.powerState },
          enemyPlayerIds: prior.enemyPlayerIds ?? [],
        } : defaults;
        if (!prior || Object.keys(defaults).some((key) => !(key in prior))) changed = true;
      }
      if (Object.keys(previous).some((playerId) => !validPlayerIds.has(playerId))) changed = true;
      return changed ? next : previous;
    });
  }, [dogWolfPlayerIds, setDogWolfStates]);

  useEffect(() => {
    const targetsByEffect: Record<"idol_dog" | "adoptive_dad_dog" | "enemy_dog", Set<string>> = {
      idol_dog: new Set(),
      adoptive_dad_dog: new Set(),
      enemy_dog: new Set(),
    };
    for (const state of Object.values(dogWolfStates)) {
      if (state.actorIdolPlayerId) targetsByEffect.idol_dog.add(state.actorIdolPlayerId);
      if (state.adoptiveDadPlayerId) targetsByEffect.adoptive_dad_dog.add(state.adoptiveDadPlayerId);
      for (const enemyPlayerId of state.enemyPlayerIds) {
        if (!permanentlyDead.has(enemyPlayerId)) targetsByEffect.enemy_dog.add(enemyPlayerId);
      }
    }
    setPlayerEffects((previous) => {
      const playerIds = new Set([
        ...Object.keys(previous),
        ...Object.values(targetsByEffect).flatMap((targets) => Array.from(targets)),
      ]);
      const next = { ...previous };
      let changed = false;
      for (const playerId of playerIds) {
        const current = previous[playerId] || new Set<StatusEffect>();
        const updated = new Set(current);
        for (const effect of Object.keys(targetsByEffect) as Array<keyof typeof targetsByEffect>) {
          if (targetsByEffect[effect].has(playerId)) updated.add(effect);
          else updated.delete(effect);
        }
        if (updated.size !== current.size || Array.from(updated).some((effect) => !current.has(effect))) {
          next[playerId] = updated;
          changed = true;
        }
      }
      return changed ? next : previous;
    });
  }, [dogWolfStates, permanentlyDead, setPlayerEffects]);
  // Derived states


  const duplicateRoles = useMemo(
    () => getDuplicateUniqueRoles(Object.values(roleAssignments)),
    [roleAssignments],
  );

  const validationWarnings = useMemo(() => {
    if (!rolesAssigned) return [];
    const lng: Language = (room?.language as Language) || "pt";
    const warnings: string[] = [];
    const assignedRoles = new Set(Object.values(effectiveRoleAssignments));

    for (const essential of ESSENTIAL_ROLES) {
      if (!assignedRoles.has(essential)) {
        warnings.push(format(getValidation("essentialMissing", lng), { label: getRoleLabel(essential, lng) }));
      }
    }

    const wwCount = Object.values(roleAssignments).filter((r) => WEREWOLF_ROLES.includes(r)).length;
    const seatedCount = players.filter((player) => !player.is_traveller && !!roleAssignments[player.id]).length;
    const expected = getExpectedWerewolfCount(seatedCount);
    if (wwCount < expected) {
      warnings.push(format(getValidation("fewWerewolves", lng), { n: wwCount, expected }));
    }

    if (assignedRoles.has("v08b") && !assignedRoles.has("v08")) {
      warnings.push(getValidation("littleRedNeedsHunter", lng));
    }
    if (assignedRoles.has("as01b") && !assignedRoles.has("s01")) {
      warnings.push(getValidation("secretLoverNeedsCupid", lng));
    }

    const irmasCount = Object.values(roleAssignments).filter((r) => r === "l03").length;
    if (assignedRoles.has("l03") && irmasCount !== 2) {
      warnings.push(format(getValidation("sistersCount", lng), { n: irmasCount }));
    }
    const irmaosCount = Object.values(roleAssignments).filter((r) => r === "l04").length;
    if (assignedRoles.has("l04") && irmaosCount !== 3) {
      warnings.push(format(getValidation("brothersCount", lng), { n: irmaosCount }));
    }

    const inimigosCount = Object.entries(playerEffects).filter(([, e]) => e.has("enemy")).length;
    if (inimigosCount > 2) {
      warnings.push(format(getValidation("tooManyEnemies", lng), { n: inimigosCount }));
    }

    const loverCount = Object.entries(playerEffects).filter(([, e]) => e.has("lover")).length;
    if (loverCount > 2) {
      warnings.push(format(getValidation("tooManyLovers", lng), { n: loverCount }));
    }

    return warnings;
  }, [effectiveRoleAssignments, roleAssignments, rolesAssigned, playerEffects, players, room?.language]);

  const activeRoles = useMemo(() => new Set(Object.values(effectiveRoleAssignments)), [effectiveRoleAssignments]);

  const activeDogOwnerPlayerIds = useMemo(() => new Set(
    activeDogWolfPlayerIds.flatMap((dogPlayerId) => {
      const state = dogWolfStates[dogPlayerId];
      const ownerPlayerId = state?.ownerPlayerId;
      return ownerPlayerId ? [ownerPlayerId] : [];
    }),
  ), [activeDogWolfPlayerIds, dogWolfStates]);

  const displayedPlayerEffects = useMemo(() => gmDisplayEffects(gmGameState, abilityRoleAssignments,
    effectiveObjectives, poisonedPlayerIds, activeDogOwnerPlayerIds, "ordinary", activeButlerMasterPlayerIds),
  [gmGameState, abilityRoleAssignments, effectiveObjectives, poisonedPlayerIds, activeDogOwnerPlayerIds, activeButlerMasterPlayerIds]);

  // Keep diagnostics out of commands, saved outcomes, logs and public projections.
  const showObservations = development.enabled && inspectObservations && room?.status === "playing";
  const indicatorEffects = useMemo(() => showObservations
    ? gmDisplayEffects(gmGameState, abilityRoleAssignments, effectiveObjectives, poisonedPlayerIds, activeDogOwnerPlayerIds, "diagnostic", activeButlerMasterPlayerIds)
    : displayedPlayerEffects,
  [showObservations, gmGameState, abilityRoleAssignments, effectiveObjectives, poisonedPlayerIds, activeDogOwnerPlayerIds, activeButlerMasterPlayerIds, displayedPlayerEffects]);

  const setDogWolfOwner = useCallback((dogPlayerId: string, ownerPlayerId: string | null) => {
    if (!dogWolfPlayerIds.includes(dogPlayerId)) return;
    if (ownerPlayerId && (
      ownerPlayerId === dogPlayerId
      || !isCopyableRole(roleAssignments[ownerPlayerId])
      || !isCopyableRole(abilityRoleAssignments[ownerPlayerId])
      || permanentlyDead.has(ownerPlayerId)
      || playerStatuses[ownerPlayerId] === "dead-this-night"
    )) return;
    const inheritedAdoptiveDadId = ownerPlayerId && effectiveRoleAssignments[ownerPlayerId] === "l02"
      ? Object.entries(playerEffects).find(([, effects]) => effects.has("adoptive_dad"))?.[0] ?? null
      : null;
    setDogWolfStates((previous) => {
      if (previous[dogPlayerId]?.ownerPlayerId === ownerPlayerId) return previous;
      if (ownerPlayerId) {
        if (inheritedAdoptiveDadId) {
          pendingGameActionLogSourcesRef.current.set(`effect:${inheritedAdoptiveDadId}:adoptive_dad_dog`, dogPlayerId);
        }
      }
      return { ...previous, [dogPlayerId]: {
        ...createDogWolfState(ownerPlayerId),
        ownerSelectedNight: ownerPlayerId ? nightNumber : null,
        adoptiveDadPlayerId: inheritedAdoptiveDadId,
      } };
    });
  }, [roleAssignments, abilityRoleAssignments, dogWolfPlayerIds, effectiveRoleAssignments, nightNumber, permanentlyDead, playerEffects, playerStatuses, setDogWolfStates]);

  const rolesConfirmed = rolesAssigned && room?.status === "playing";
  const alignmentOptions = useMemo(() => getAlignmentOptions([
    ...Object.values(effectiveRoleAssignments), ...Object.values(abilityRoleAssignments),
  ]).flatMap<{ objective: AlignmentObjective; playerId?: string; playerName?: string }>(objective => objective === "s02" || objective === "as01b"
    ? Object.entries(effectiveObjectives).filter(([id, value]) => value.ref.kind === (objective === "s02" ? "whiteWolf" : "secretLover")
      && "playerId" in value.ref && value.ref.playerId === id && !value.supporter)
      .map(([id]) => ({ objective, playerId: id, playerName: players.find(p => p.id === id)?.name }))
    : [{ objective }]), [abilityRoleAssignments, effectiveRoleAssignments, effectiveObjectives, players]);
  const objectiveCommandRef = useRef<(operation: () => void, intentId: string) => void>(() => undefined);
  const setPlayerAlignment = useCallback((playerId: string, objective: AlignmentObjective | null, supportedPlayerId?: string) => {
    const operation = () => replaceState(changeObjective(getState(), playerId, objective, supportedPlayerId));
    if (planning()) operation();
    else objectiveCommandRef.current(operation, `objective:${playerId}:${objective}:${supportedPlayerId ?? ""}`);
  }, [getState, replaceState, planning]);

  const washerwomanInGame = rolesConfirmed && Object.values(abilityRoleAssignments).includes("a07");
  const markClothes = useCallback((playerId: string, effects: readonly ClothingEffect[], persistentCharred = false) => {
    if (effects.length === 0 || permanentlyDead.has(playerId)) return;
    if (persistentCharred && effects.includes("clothes_charred")) {
      setClothesPersistentCharredPlayerIds((previous) => previous.has(playerId) ? previous : new Set(previous).add(playerId));
    }
    setPlayerEffects((previous) => {
      const current = previous[playerId] ?? new Set<StatusEffect>();
      const missing = effects.filter((effect) => !current.has(effect));
      if (missing.length === 0) return previous;
      const next = new Set(current);
      for (const effect of missing) {
        next.add(effect);
        suppressedEffectLogAddsRef.current.add(`${playerId}:${effect}`);
      }
      return { ...previous, [playerId]: next };
    });
  }, [permanentlyDead, setClothesPersistentCharredPlayerIds, setPlayerEffects]);
  useEffect(() => {
    if (!gmSnapshotLoaded || permanentlyDead.size === 0) return;
    setClothesPersistentCharredPlayerIds((previous) => {
      const next = new Set([...previous].filter((id) => !permanentlyDead.has(id)));
      return next.size === previous.size ? previous : next;
    });
    setPlayerEffects((previous) => {
      let changed = false;
      const next = { ...previous };
      for (const playerId of permanentlyDead) {
        const effects = previous[playerId];
        if (!effects || !WASHERWOMAN_CLOTHES.some((effect) => effects.has(effect))) continue;
        next[playerId] = new Set([...effects].filter((effect) => !WASHERWOMAN_CLOTHES.includes(effect as ClothingEffect)));
        changed = true;
      }
      return changed ? next : previous;
    });
  }, [gmSnapshotLoaded, permanentlyDead, setClothesPersistentCharredPlayerIds, setPlayerEffects]);
  const currentClothesBaselineKey = useMemo(() => players.map((player) => [
    player.id,
    roleAssignments[player.id] === "a01" ? "drunkard" : "",
  ].join(":")).join("|"), [players, roleAssignments]);
  useEffect(() => {
    if (!gmSnapshotLoaded || !washerwomanInGame || clothesBaselineKey === currentClothesBaselineKey) return;
    for (const player of players) {
      const playerId = player.id;
      if (roleAssignments[playerId] === "a01") markClothes(playerId, ["clothes_stained"]);
    }
    setClothesBaselineKey(currentClothesBaselineKey);
  }, [clothesBaselineKey, currentClothesBaselineKey, gmSnapshotLoaded, markClothes, players, roleAssignments, setClothesBaselineKey, washerwomanInGame]);
  const attackCommandRef = useRef<(operation: () => void, intentId?: string) => void>(() => undefined);
  const toggleEffect = useCallback((playerId: string, effect: StatusEffect, sourcePlayerId?: string | null) => {
    if (effect === "tetanus") return;
    if (!planning()) {
      attackCommandRef.current(() => toggleEffect(playerId, effect, sourcePlayerId), `effect:${playerId}:${effect}:${sourcePlayerId ?? "manual"}`);
      return;
    }
    if (effect === "immunity_full") {
      if (!sourcePlayerId && getState().playerEffects[playerId]?.has(effect)) { replaceState(removeSourceEffect(getState(), playerId, effect)); return; }
      const sourceId = sourcePlayerId ?? Object.entries(abilityRoleAssignments).find(([, role]) => role === "v17")?.[0];
      const role = sourceId ? abilityRoleAssignments[sourceId] : undefined;
      if (!sourceId || !role) return;
      replaceState(applySourceEffect(getState(), { source: effectSource(getState(), sourceId, role), targetId: playerId, effect }));
      return;
    }
    if ((effect === "evil_being" || effect === "villager_aligned") && getState().alignmentOverrides[playerId]) {
      setPlayerAlignment(playerId, getState().playerEffects[playerId]?.has(effect) ? null : effect === "evil_being" ? "e02" : "v01");
      return;
    }
    if (effect === "owner") {
      const dogPlayerId = activeDogWolfPlayerIds.find((candidateId) => (
        dogWolfStates[candidateId]?.ownerPlayerId === playerId
      )) ?? activeDogWolfPlayerIds.find((candidateId) => candidateId !== playerId);
      if (!dogPlayerId) return;
      setDogWolfOwner(
        dogPlayerId,
        dogWolfStates[dogPlayerId]?.ownerPlayerId === playerId ? null : playerId,
      );
      return;
    }
    if (effect === "lover") {
      replaceState(toggleLover(getState(), playerId, sourcePlayerId ?? undefined));
      return;
    }
    if (effect === "immunity_cupid") {
      if (sourcePlayerId) replaceState(protectCouple(getState(), sourcePlayerId, isPlayerActingPoisoned(sourcePlayerId)));
      return;
    }
    if (effect === "werewolf_turned" && (!sourcePlayerId || abilityRoleAssignments[sourcePlayerId] === "m03")) {
      const sourceId = sourcePlayerId ?? Object.entries(abilityRoleAssignments).find(([id, role]) => role === "m03" && !permanentlyDead.has(id) && !isPlayerActingPoisoned(id) && !readPowerState(getState(), id).vampireWolfUsed)?.[0];
      if (sourceId) replaceState(convertVampireTarget(getState(), sourceId, playerId));
      return;
    }
    if (getState().sourceEffects.applications.some(a => a.effect === effect && a.targetId === playerId && !a.ended && !a.reverted)) {
      replaceState(removeSourceEffect(getState(), playerId, effect));
      return;
    }
    if (SOURCE_SCOPED_EFFECTS.has(effect)) {
      const role = EFFECT_SOURCE_ROLES[effect];
      const sourceId = sourcePlayerId ?? Object.entries(abilityRoleAssignments).find(([, r]) => r === role)?.[0];
      if (!sourceId || !role) return;
      if ((role === "f01" || role === "v19") && isPlayerActingPoisoned(sourceId)) return;
      replaceState(applySourceEffect(getState(), { source: effectSource(getState(), sourceId, role), targetId: playerId, effect }));
      return;
    }
    setPlayerEffects((prev) => {
      const newEffects = { ...prev };
      const current = new Set(prev[playerId] || []);

      if (current.has(effect)) {
        current.delete(effect);
        newEffects[playerId] = current;
        if (effect === "idol" && effectiveActorCopiedRole && actorPlayerId) {
          setActorCopiedRole(null);
          setActorCopyNoticeNight(null);
          setActorPowerState({ ...EMPTY_POWER_STATE });
          setPlayers((playersState) => playersState.map((player) => player.id === actorPlayerId ? { ...player, character: "a04" } : player));
          void supabase.from("players").update({ character: "a04" }).eq("id", actorPlayerId).then(() => {
            if (!roomId) return;
            void broadcastNotification(`player-sync-${roomId}`, "sync", { playerIds: [actorPlayerId] });
          });
        }
        return newEffects;
      }

      // Singleton effects: remove from other players first
      const singletonEffects: StatusEffect[] = ["idol"];
      if (singletonEffects.includes(effect)) {
        for (const [pid, effs] of Object.entries(newEffects)) {
          if (pid !== playerId && effs.has(effect)) {
            const cleaned = new Set(effs);
            cleaned.delete(effect);
            newEffects[pid] = cleaned;
          }
        }
      }

      // Inimigo max 2
      if (effect === "enemy") {
        const existing = Object.entries(newEffects).filter(([pid, e]) => pid !== playerId && e.has("enemy"));
        if (existing.length >= 2) {
          toast.warning(getToast("warn2Enemies", (room?.language as Language) || "pt"));
          return prev;
        }
      }

      if (effect === "idol") {
        if (!actorPlayerId || !isCopyableRole(getState().roleAssignments[playerId]) || !isCopyableRole(abilityRoleAssignments[playerId]) || playerId === actorPlayerId || permanentlyDead.has(playerId) || actorIdolUses >= 2 || effectiveActorCopiedRole) {
          return prev;
        }
        setActorIdolUses((uses) => getActorIdolUsesAfterSelection(actorIdolPlayerId, playerId, uses));
      }

      current.add(effect);
      newEffects[playerId] = current;
      if (sourcePlayerId) {
        pendingGameActionLogSourcesRef.current.set(`effect:${playerId}:${effect}`, sourcePlayerId);
      }

      return newEffects;
    });
  }, [abilityRoleAssignments, getState, setPlayerAlignment, activeDogWolfPlayerIds, actorIdolPlayerId, actorIdolUses, actorPlayerId, dogWolfStates, effectiveActorCopiedRole, isPlayerActingPoisoned, permanentlyDead, room?.language, roomId, setActorCopiedRole, setActorCopyNoticeNight, setActorIdolUses, setActorPowerState, setDogWolfOwner, setPlayerEffects, planning, replaceState]);

  const stageProtectionUse = useCallback((playerId: string, role: "s01" | "m01", index: number) => {
    const before = getState();
    const next = toggleProtectionUse(before, playerId, role, index, isPlayerActingPoisoned(playerId));
    replaceState(next);
    if (next.sourceEffects.applications.length > before.sourceEffects.applications.length) {
      for (const line of scriptLinesRef.current.filter(line => line.requires.includes(role)
        && (line.sourcePlayerId ? line.sourcePlayerId === playerId : line.participantIds.includes(playerId)))) {
        completeScriptLineRef.current(line.key, true, line.progressOrder, line.participantIds, true);
      }
    }
  }, [getState, isPlayerActingPoisoned, replaceState]);

  const handleIndependentPowerStateChange = useCallback((playerId: string, next: PowerState) => {
    if (!planning()) {
      attackCommandRef.current(() => handleIndependentPowerStateChange(playerId, next), `power-use:${playerId}`);
      return;
    }
    const mechanical = powerRoles(getState())[playerId];
    if (mechanical === "x01" || mechanical === "v30") {
      replaceState(setLimitedInformationUses(getState(), playerId, mechanical, next[CHARGE_POWERS[mechanical].field]));
      return;
    }
    const storedDogFallbackState = getStoredDogWolfFallbackState(playerId);
    const current = dogWolfStates[playerId]?.powerState
      ?? storedDogFallbackState?.powerState
      ?? (playerId === mimePlayerId ? mimePowerState : null)
      ?? collectorCopies[playerId]?.powerState
      ?? (playerId === actorPlayerId ? actorPowerState : null)
      ?? (playerId === drunkardPlayerId ? drunkardPowerState : null);
    if (!current) return;
    const role = powerRoles(getState())[playerId];
    if (role === "s01" || role === "m01") {
      const field = role === "s01" ? "cupidCharges" : "bigBadWolfCharges";
      if (next[field] !== current[field]) {
        const index = next[field] < current[field] ? next[field] : next[field] - 1;
        stageProtectionUse(playerId, role, index);
        return;
      }
    }
    if (dogWolfStates[playerId]) {
      setDogWolfStates((previous) => ({
        ...previous,
        [playerId]: { ...previous[playerId], powerState: next },
      }));
    } else if (storedDogFallbackState) {
      setDogWolfStates((previous) => ({
        ...previous,
        [playerId]: { ...storedDogFallbackState, powerState: next },
      }));
    } else if (playerId === mimePlayerId) {
      setMimePowerState(next);
    } else if (collectorCopies[playerId]) {
      setCollectorCopies(previous => ({ ...previous, [playerId]: { ...previous[playerId], powerState: next } }));
    } else if (playerId === actorPlayerId) {
      setActorPowerState(next);
    } else if (playerId === drunkardPlayerId) {
      setDrunkardPowerState(next);
    }
  }, [replaceState, getState, stageProtectionUse, planning, actorPlayerId, actorPowerState, collectorCopies, dogWolfStates, drunkardPlayerId, drunkardPowerState, getStoredDogWolfFallbackState, mimePlayerId, mimePowerState, setActorPowerState, setCollectorCopies, setDogWolfStates, setDrunkardPowerState, setMimePowerState]);

  useEffect(() => {
    if (typeof window === "undefined" || !roomId) return;
    try { window.localStorage.setItem(`${GM_ADVANCED_STORAGE_PREFIX}${roomId}`, advancedEnabled ? "1" : "0"); }
    catch { console.warn("Could not save the Advanced Mode preference in this browser."); }
  }, [advancedEnabled, roomId]);

  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const hasAdvancedRole = Object.values(roleAssignments).some((role) => ROLES[role]?.category === "a");
    if (hasAdvancedRole) setAdvancedEnabled(true);
  }, [roleAssignments, setAdvancedEnabled]);

  useEffect(() => {
    if (!isRoomClosed(room?.game_over_state)) return;
    const successor = successorRoom(room?.game_over_state);
    navigate(successor ? "/gm/" + successor : "/", { replace: true });
  }, [room?.game_over_state, navigate]);

  const [dismissedConclusion, setDismissedConclusion] = useState<string | null>(null);
  const publicConclusion = useMemo(() => {
    if (room?.status !== "finished") return null;
    const event = [...gameLogEvents].reverse().find(entry => entry.action === "game_over");
    const result = conclusion(event?.winKind, event?.tieWinnerGroups);
    return event && result ? { id: event.id, ...result } : null;
  }, [room?.status, gameLogEvents]);

  // Keep public Traveller card in players.traveller_role synchronized after role changes or swaps.
  const travellerRoleSyncInFlight = useRef<Map<string, RoleId | null>>(new Map());
  useEffect(() => {
    if (!gmSnapshotLoaded || room?.status !== "playing" || pendingChanges || checkpointBusy) return;
    for (const player of players) {
      if (!player.is_traveller || (player.traveller_state !== "placed" && player.traveller_state !== "exiled")) continue;
      if (!(player.id in roleAssignments)) continue;
      const nextRole = desiredPublicTravellerRole(roleAssignments[player.id]);
      if (player.traveller_role === nextRole) {
        travellerRoleSyncInFlight.current.delete(player.id);
        continue;
      }
      if (travellerRoleSyncInFlight.current.has(player.id)
        && travellerRoleSyncInFlight.current.get(player.id) === nextRole) continue;
      travellerRoleSyncInFlight.current.set(player.id, nextRole);
      void Promise.resolve(
        supabase.from("players").update({ traveller_role: nextRole }).eq("id", player.id),
      ).then(({ error }) => {
        if (error) {
          travellerRoleSyncInFlight.current.delete(player.id);
          return;
        }
        setPlayers((prev) => prev.map((p) => (p.id === player.id ? { ...p, traveller_role: nextRole } : p)));
      }).catch(() => {
        travellerRoleSyncInFlight.current.delete(player.id);
      });
    }
  }, [gmSnapshotLoaded, room?.status, pendingChanges, checkpointBusy, players, roleAssignments]);

  // Traveller alignment lives in the database row, so restore its mechanical
  // effects after a GM reload. Travellers are always visible to the Spy.
  useEffect(() => {
    setPlayerEffects((previous) => {
      let changed = false;
      const next = { ...previous };
      for (const player of players) {
        if (!player.is_traveller || !player.character) continue;
        const effects = new Set(next[player.id] || []);
        if (!alignmentOverrides[player.id] && player.traveller_alignment === "evil" && !effects.has("evil_being")) {
          effects.add("evil_being");
          changed = true;
        }
        next[player.id] = effects;
      }
      return changed ? next : previous;
    });
  }, [abilityRoleAssignments, alignmentOverrides, players, setPlayerEffects]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const value = joinBaseOverride.trim();
    if (value) {
      window.localStorage.setItem(JOIN_BASE_URL_STORAGE_KEY, value);
    } else {
      window.localStorage.removeItem(JOIN_BASE_URL_STORAGE_KEY);
    }
  }, [joinBaseOverride]);

  const applyDurableTimer = useCallback((value: unknown) => {
    const parsed = parseTimerState(value);
    if (!parsed) return;
    syncedTimerRef.current = acceptTimerRevision(syncedTimerRef.current, parsed);
    setSyncedTimerState(syncedTimerRef.current);
  }, []);
  checkpointRecovery.current = result => {
    previousGameLogStateRef.current = null;
    gameLogDiffReadyRef.current = false;
    suppressedRoleLogIdsRef.current.clear();
    suppressedPoisonLogAddsRef.current.clear();
    suppressedEffectLogAddsRef.current.clear();
    suppressedStatusLogAddsRef.current.clear();
    pendingRoleChangeSourcesRef.current.clear();
    pendingGameActionLogSourcesRef.current.clear();
    const recovered = result.room as unknown as Room;
    durablePhaseRef.current = recovered.phase_state;
    applyDurableTimer(recovered.timer_state);
    applyPlayerActionState(recovered.player_action_state);
    setTimerDefaults(normalizeTimerDefaults(recovered.timer_defaults));
    setPlayers(result.players as Player[]);
    setRoom({ ...recovered, timer_state: syncedTimerRef.current });
    setRoomTimerLoaded(roomId ?? null);
  };

  const writeRoster = useCallback((patches: CheckpointPlayerPatch[]) => {
    if (!stagePlayers(patches)) throw new Error("A roster change needs a GM command.");
  }, [stagePlayers]);

  const attackTriggersRef = useRef<() => void>(() => undefined);
  const finalizeRoomDeathsRef = useRef<(ids: string[]) => void>(() => undefined);
  const reconcileInformationRef = useRef<(before: GMGameState, after: GMGameState) => GMGameState>((_before, after) => after);
  const runGameCommand = useCallback(async (operation: () => void,
    changes: Omit<CheckpointCommand, "id" | "expectedRevision" | "checkpoint" | "players"> = {}, intentId?: string) => {
    if ((checkpointExecuting.current || !checkpointReady.current)) return null;
    try {
      const result = await executeCheckpoint(() => planChanges(() => {
        const before = getState();
        operation();
        if (changes.roomStatus === "playing" || changes.roomStatus === "lobby") replaceState({ ...getState(), displayRoles: null });
        replaceState(convertPoisonedSisters(getState(), players));
        replaceState(reconcileDeaths(reconcileRelationships(projectSourceEffects(getState()))));
        attackTriggersRef.current();
        const snapshot = (id: string) => {
          const player = players.find(p => p.id === id);
          const state = getState();
          return player ? gmLogSnapshot(state, player, players) : null;
        };
        replaceState(reconcileButlerNight(before, getState(), players));
        replaceState(reconcileDisguiser(getState()));
        replaceState(reconcileInformationRef.current(before, reconcileActionSessions(getState())));
        replaceState(reconcileDeaths(reconcileRelationships(projectSourceEffects(getState()))));
        attackTriggersRef.current();
        replaceState(reconcileButlerNight(before, getState(), players));
        replaceState(reconcileDisguiser(getState()));
        const effects = sealRelationships(before, sealSourceEffects(before, reconcileObjectiveActions(reconcileReturnActions(getState())), snapshot), snapshot);
        const returns = sealObjectiveActions(before, sealReturnActions(before, effects, snapshot), snapshot,
          role => getRoleLabel(role, coerceLanguage(room?.language)));
        const sealed = sealDeathCommand(before, sealAttackCommand(before, returns, snapshot), snapshot,
          id => isRoleId(id) ? getRoleLabel(id, coerceLanguage(room?.language)) : id);
        const next = reconcileChronicle(reconcilePhoneInformationLogs(sealPhoneActions(before, sealInformationActions(before, sealed)),
          coerceLanguage(room?.language), id => players.find(player => player.id === id)?.name), players, before);
        changes.actionSync = planPlayerActionSync(next, playerActionState, players);
        replaceState(next);
        for (const conversion of next.sourceEffects.conversions ?? []) {
          if (!before.sourceEffects.conversions?.some(old => old.id === conversion.id && old.reverted === conversion.reverted)) {
            afterCommit(() => suppressedRoleLogIdsRef.current.add(conversion.playerId));
          }
        }
        const changedConsequences = next.gameplay.deaths.consequences.filter(c => !before.gameplay.deaths.consequences.some(old => old.id === c.id && old.reverted === c.reverted));
        for (const consequence of changedConsequences) for (const mutation of consequence.mutations) {
          if (mutation.field === "roleAssignments" && mutation.key) afterCommit(() => suppressedRoleLogIdsRef.current.add(mutation.key!));
          if (mutation.field === "playerEffects" && mutation.key) {
            for (const effect of next.playerEffects[mutation.key] ?? []) afterCommit(() => suppressedEffectLogAddsRef.current.add(`${mutation.key}:${effect}`));
          }
        }
        for (const action of next.objectiveActions) {
          if (before.objectiveActions.some(old => old.id === action.id && old.reverted === action.reverted)) continue;
          for (const effect of ["evil_being", "villager_aligned"] as const) {
            if (next.playerEffects[action.targetId]?.has(effect) && !before.playerEffects[action.targetId]?.has(effect)) {
              afterCommit(() => suppressedEffectLogAddsRef.current.add(`${action.targetId}:${effect}`));
            }
          }
        }
        for (const action of next.relationships.actions) if (!before.relationships.actions.some(a => a.id === action.id)) {
          for (const id of action.added) afterCommit(() => suppressedEffectLogAddsRef.current.add(`${id}:lover`));
        }
        writeRoster(players.flatMap(player => {
          const wasDead = before.permanentlyDead.has(player.id), isDead = next.permanentlyDead.has(player.id);
          const oldRole = before.roleAssignments[player.id], newRole = next.roleAssignments[player.id];
          return wasDead !== isDead || oldRole !== newRole ? [{ id: player.id, is_alive: !isDead, ...(newRole && oldRole !== newRole ? { character: newRole } : {}) }] : [];
        }));
        for (const event of next.gameplay.attacks.events) {
          if (event.kind !== "attack" || before.gameplay.attacks.events.some(old => old.id === event.id)) continue;
          for (const observation of event.observations) {
            if (observation.effect !== "targeted") afterCommit(() => suppressedEffectLogAddsRef.current.add(`${observation.playerId}:${observation.effect}`));
          }
        }
        for (const id of new Set([...Object.keys(before.playerStatuses), ...Object.keys(next.playerStatuses)])) {
          if (before.playerStatuses[id] !== next.playerStatuses[id]
            && (next.gameplay.attacks.events.some(e => e.kind !== "protection" && e.targetId === id)
              || next.gameplay.deaths.records.some(d => d.playerId === id && d.returned && !before.gameplay.deaths.records.some(old => old.id === d.id && old.returned)))) {
            afterCommit(() => suppressedStatusLogAddsRef.current.add(id));
          }
        }
      }), changes, intentId);
      if (!result) {
        toast.error(getToast("errRoomAction", coerceLanguage(room?.language)));
        return null;
      }
      const { phase, roomStatus, gameOver } = changes;
      if (phase) {
        const phaseState = { phase: phase.phase, number: phase.number, beginnerMode: phase.beginnerMode };
        durablePhaseRef.current = phaseState;
        applyDurableTimer(result.timerState);
        setRoom(current => current ? { ...current, phase_state: phaseState,
          timer_state: parseTimerState(result.timerState), ...(roomStatus && { status: roomStatus }) } : current);
      } else if (roomStatus) {
        setRoom(current => current ? { ...current, status: roomStatus,
          ...(gameOver !== undefined && { game_over_state: gameOver }) } : current);
      }
      if (result.playerActionState !== undefined) applyPlayerActionState(result.playerActionState);
      return result;
    } catch {
      toast.error(getToast("errRoomAction", coerceLanguage(room?.language)));
      return null;
    }
  }, [checkpointReady, checkpointExecuting, executeCheckpoint, planChanges, applyDurableTimer, applyPlayerActionState, room?.language, getState, replaceState, players, afterCommit, writeRoster, playerActionState]);
  useEffect(() => {
    if (!gmSnapshotLoaded || room?.status !== "playing" || (checkpointExecuting.current || !checkpointReady.current) || resolvingPlayerAction || roomLifecycleInFlight.current) return;
    if (!planPlayerActionSync(getState(), playerActionState, players)) return;
    void runGameCommand(() => undefined);
  }, [gmSnapshotLoaded, room?.status, checkpointReady, checkpointExecuting, resolvingPlayerAction, getState, playerActionState, players, gmGameState, runGameCommand]);
  attackCommandRef.current = (operation, intentId) => { void runGameCommand(operation, {}, intentId); };

  const phaseChange = (phase: "night" | "day" | "tribunal", number: number) => ({
    phase, number, beginnerMode, expectedTimerRevision: syncedTimerRef.current?.revision ?? 0,
  });

  const recoverTimer = useCallback(async (preserveLocalPhase = false) => {
    if (!roomId) return false;
    const { data, error } = await supabase.from("rooms")
      .select("status, phase_state, timer_state, timer_defaults, game_over_state").eq("id", roomId).single();
    if (error || !data) return false;
    const durable = data as unknown as Pick<Room, "status" | "phase_state" | "timer_state" | "timer_defaults" | "game_over_state">;
    if (isRoomClosed(durable.game_over_state)) { setRoom(current => current ? { ...current, game_over_state: durable.game_over_state } : current); return false; }
    const incoming = parseTimerState(durable.timer_state);
    if (incoming && syncedTimerRef.current && incoming.revision < syncedTimerRef.current.revision) return false;
    durablePhaseRef.current = durable.phase_state;
    if (durable.status === "lobby" && !incoming) {
      syncedTimerRef.current = null;
      setSyncedTimerState(null);
    }
    applyDurableTimer(durable.timer_state);
    setTimerDefaults(normalizeTimerDefaults(durable.timer_defaults));
    setRoom((current) => current ? { ...current, ...durable } : current);
    if (durable.status === "lobby" && durable.phase_state && !preserveLocalPhase) {
      setBeginnerMode(!!durable.phase_state.beginnerMode);
      setNightNumber(durable.phase_state.number);
      if (durable.phase_state.phase === "night") setGameCyclePhase("night");
      else {
        setGameCyclePhase("day");
        setDayPhase(durable.phase_state.phase);
      }
    }
    setRoomTimerLoaded(roomId);
    setTimerUncertain(false);
    return true;
  }, [roomId, applyDurableTimer, setBeginnerMode, setNightNumber, setGameCyclePhase, setDayPhase]);

  const runTimerTransition = useCallback(async (
    action: "set_phase" | "start" | "pause" | "reset" | "set_duration",
    phase: "night" | "day" | "tribunal",
    phaseNumber: number,
    duration?: number,
    mode?: boolean,
  ) => {
    if (!roomId || roomTimerLoaded !== roomId || timerUncertain || timerTransitionBusy.current || (checkpointExecuting.current || !checkpointReady.current)) return;
    timerTransitionBusy.current = true;
    setTimerPending(true);
    const send = async () => supabase.rpc("transition_room_timer", {
      p_room_id: roomId,
      p_action: action,
      p_expected_revision: syncedTimerRef.current?.revision ?? 0,
      p_mutation_id: createRandomId(),
      p_phase: phase,
      p_phase_number: phaseNumber,
      p_beginner_mode: action === "set_phase" ? mode : undefined,
      p_duration_seconds: duration,
    });
    const phaseMatches = () => durablePhaseRef.current?.phase === phase
      && durablePhaseRef.current.number === phaseNumber
      && (action !== "set_phase" || !!durablePhaseRef.current.beginnerMode === !!mode);
    let outcome = await transitionWithRecovery(send, () => recoverTimer(action === "set_phase"));
    if (action === "set_phase" && outcome.kind === "recovered" && !phaseMatches()) {
      // The first request did not commit. Retry once, based on the recovered revision.
      outcome = await transitionWithRecovery(send, () => recoverTimer(false));
    }
    if (outcome.kind === "applied") {
      const result = outcome.data as { timerState: unknown; phaseState?: Room["phase_state"]; timerDefaults?: TimerDefaults };
      if (result.phaseState) durablePhaseRef.current = result.phaseState;
      applyDurableTimer(result.timerState);
      if (result.timerDefaults) setTimerDefaults(normalizeTimerDefaults(result.timerDefaults));
      setRoom((current) => current ? {
        ...current, phase_state: result.phaseState ?? current.phase_state,
        timer_state: parseTimerState(result.timerState),
        timer_defaults: normalizeTimerDefaults(result.timerDefaults),
      } : current);
      if (action === "set_phase" && result.phaseState) {
        // A completed selector interaction may have superseded this in-flight phase write.
        // Keep that newer choice; the lobby effect will persist it after this request finishes.
        if (getState().beginnerMode === !!mode) setBeginnerMode(!!result.phaseState.beginnerMode);
        setNightNumber(result.phaseState.number);
        if (result.phaseState.phase === "night") setGameCyclePhase("night");
        else { setGameCyclePhase("day"); setDayPhase(result.phaseState.phase); }
      }
    } else {
      const reachedPhase = action === "set_phase" && outcome.kind === "recovered" && phaseMatches();
      const uncertain = action === "set_phase" ? !reachedPhase : outcome.kind === "uncertain";
      setTimerUncertain(uncertain);
      if (uncertain) toast.error(getToast("errRoomAction", (room?.language as Language) || "pt"));
    }
    timerTransitionBusy.current = false;
    setTimerPending(false);
  }, [roomId, roomTimerLoaded, timerUncertain, checkpointReady, checkpointExecuting, recoverTimer, applyDurableTimer, setBeginnerMode, setNightNumber, setGameCyclePhase, setDayPhase, room?.language, getState]);

  const effectiveTimerPhase = gameCyclePhase === "day" ? dayPhase : "night";
  const projectedTimer = useProjectedRoomTimer(syncedTimerState,
    { phase: effectiveTimerPhase, number: nightNumber }, true);
  const handleTimerAction = useCallback((action: "start" | "pause" | "reset" | "set_duration", duration?: number) => {
    if (effectiveTimerPhase === "night" || !projectedTimer || timerPending || timerUncertain) return;
    void runTimerTransition(action, effectiveTimerPhase, nightNumber, duration);
  }, [effectiveTimerPhase, projectedTimer, timerPending, timerUncertain, runTimerTransition, nightNumber]);

  useEffect(() => {
    if (!gmSnapshotLoaded || roomTimerLoaded !== roomId || room?.status !== "lobby" || timerPending || timerUncertain || (checkpointExecuting.current || !checkpointReady.current)) return;
    const durable = room?.phase_state;
    if (durable?.phase === effectiveTimerPhase && durable.number === nightNumber
      && !!durable.beginnerMode === beginnerMode && syncedTimerRef.current) return;
    void runTimerTransition("set_phase", effectiveTimerPhase, nightNumber, undefined, beginnerMode);
  }, [gmSnapshotLoaded, roomId, roomTimerLoaded, timerPending, timerUncertain, room?.status, room?.phase_state, effectiveTimerPhase, nightNumber, beginnerMode, runTimerTransition, checkpointReady, checkpointExecuting]);

  // Fetch room
  useEffect(() => {
    if (!roomId) return;
    let active = true;
    syncedTimerRef.current = null;
    setSyncedTimerState(null);
    setRoomTimerLoaded(null);
    const fetchRoom = async () => {
      const { data, error } = await supabase
        .from("rooms")
        .select("id, code, status, language, player_action_state, phase_state, timer_state, timer_defaults, game_over_state, checkpoint_revision")
        .eq("id", roomId)
        .maybeSingle();
      if (!active) return;
      if (error || !data) {
        setRoomLoadError(error ? "connection" : "missing");
        return;
      }
      if (data) {
        const fetchedRoom = data as unknown as Room;
        durablePhaseRef.current = fetchedRoom.phase_state;
        setRoom(fetchedRoom);
        applyPlayerActionState(fetchedRoom.player_action_state);
        setTimerDefaults(normalizeTimerDefaults(fetchedRoom.timer_defaults));
        applyDurableTimer(fetchedRoom.timer_state);
        if (fetchedRoom.status === "lobby" && fetchedRoom.phase_state) {
          setBeginnerMode(!!fetchedRoom.phase_state.beginnerMode);
          setNightNumber(fetchedRoom.phase_state.number);
          if (fetchedRoom.phase_state.phase === "night") {
            setGameCyclePhase("night");
          } else {
            setGameCyclePhase("day");
            setDayPhase(fetchedRoom.phase_state.phase);
          }
        }
        setRoomTimerLoaded(roomId);
      }
    };
    void fetchRoom().catch(() => { if (active) setRoomLoadError("connection"); });
    return () => { active = false; };
  }, [roomId, roomLoadAttempt, applyDurableTimer, applyPlayerActionState, setBeginnerMode, setNightNumber, setGameCyclePhase, setDayPhase]);

  useEffect(() => {
    if (!roomId) return;
    const recover = () => {
      if (document.visibilityState !== "hidden" && !timerTransitionBusy.current) void recoverTimer();
    };
    window.addEventListener("focus", recover);
    window.addEventListener("online", recover);
    document.addEventListener("visibilitychange", recover);
    return () => {
      window.removeEventListener("focus", recover);
      window.removeEventListener("online", recover);
      document.removeEventListener("visibilitychange", recover);
    };
  }, [roomId, recoverTimer]);

  useEffect(() => {
    if (!roomId) return;
    let active = true;
    const applyRoomUpdate = (nextRoom: Partial<Room>) => {
      if (!active) return;
      if (nextRoom.checkpoint_revision !== undefined) observeCheckpointRevision(nextRoom.checkpoint_revision);
      const incomingTimer = parseTimerState(nextRoom.timer_state);
      if (incomingTimer && syncedTimerRef.current && incomingTimer.revision < syncedTimerRef.current.revision) return;
      if ("player_action_state" in nextRoom) applyPlayerActionState(nextRoom.player_action_state);
      if ("timer_state" in nextRoom) applyDurableTimer(nextRoom.timer_state);
      if (nextRoom.phase_state) durablePhaseRef.current = nextRoom.phase_state;
      setRoom((current) => current ? {
        ...current,
        status: typeof nextRoom.status === "string" ? nextRoom.status : current.status,
        language: nextRoom.language ?? current.language,
        checkpoint_revision: Math.max(current.checkpoint_revision ?? 0, nextRoom.checkpoint_revision ?? 0),
        player_action_state: "player_action_state" in nextRoom ? nextRoom.player_action_state ?? null : current.player_action_state,
        phase_state: nextRoom.phase_state ?? current.phase_state,
        timer_defaults: nextRoom.timer_defaults ?? current.timer_defaults,
        ...("game_over_state" in nextRoom && { game_over_state: nextRoom.game_over_state }),
      } : current);
    };
    const channel = supabase
      .channel(`room-${roomId}-player-actions`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${roomId}` },
        (payload) => applyRoomUpdate(payload.new as Partial<Room>),
      )
      .on("system", {}, (event: { extension?: string; status?: string }) => {
        if (event.extension === "postgres_changes" && event.status === "ok") void recoverCheckpoint();
      }).subscribe((status) => {
        if (status === "SUBSCRIBED") void recoverCheckpoint();
        if (getLanConfig() && status === "SUBSCRIBED") {
          void supabase.from("rooms").select().eq("id", roomId).single().then(({ data }) => {
            if (data) applyRoomUpdate(data as unknown as Partial<Room>);
          });
        }
      });

    return () => { active = false; supabase.removeChannel(channel); };
  }, [applyPlayerActionState, roomId, applyDurableTimer, observeCheckpointRevision, recoverCheckpoint]);

  // Fetch & subscribe to players
  useEffect(() => {
    if (!roomId) return;
    let active = true;
    let fetching = false;
    let dirty = false;

    const fetchPlayers = async () => {
      if (fetching) { dirty = true; return; }
      fetching = true;
      try {
        do {
          dirty = false;
          const { data } = await supabase
            .from("players")
            .select("id, name, seat_position, character, is_alive, is_ready, last_seen_at, is_traveller, traveller_state, traveller_role, traveller_alignment")
            .eq("room_id", roomId)
            .order("created_at");
          if (data && active) setPlayers(data as Player[]);
        } while (dirty && active);
      } finally {
        fetching = false;
      }
    };
    fetchPlayers();

    const channel = supabase
      .channel(`room-${roomId}-players`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players", filter: `room_id=eq.${roomId}` },
        () => fetchPlayers()
      )
      // A hosted channel can join before its Postgres change feed is live.
      // Cover joins in that gap once, including after a reconnect.
      .on("system", {}, (event: { extension?: string; status?: string }) => {
        if (active && event.extension === "postgres_changes" && event.status === "ok") void fetchPlayers();
      })
      .subscribe((status) => { if (status === "SUBSCRIBED") void fetchPlayers(); });

    return () => { active = false; supabase.removeChannel(channel); };
  }, [roomId]);

  const copyCode = useCallback(async () => {
    if (room) {
      if (!await copyText(room.code)) {
        toast.error(getToast("errClipboard", coerceLanguage(room.language)));
        return;
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [room]);

  const copyJoinUrl = useCallback(async () => {
    if (!joinUrl) return;
    if (!await copyText(joinUrl)) {
      toast.error(getToast("errClipboard", coerceLanguage(room?.language)));
      return;
    }
    setCopiedJoinLink(true);
    toast.success(getToast("okJoinLinkCopied", (room?.language as Language) || "pt"));
    setTimeout(() => setCopiedJoinLink(false), 2000);
  }, [joinUrl, room?.language]);

  const cannotChangeRoomLifecycle = () => roomLifecycleInFlight.current || roleWriteInFlight.current
    || gameOverWriteInFlight.current || (checkpointExecuting.current || !checkpointReady.current)
    || characterWritesInFlight.current.size > 0 || playerActionResolutionsInFlight.current.size > 0
    || mirroredSubmissionInFlight.current;

  const resetRoom = async () => {
    if (!roomId || cannotChangeRoomLifecycle()) return;
    const lang = (room?.language as Language) || "pt";
    if (!window.confirm(t("resetRoomConfirm", lang))) return;
    roomLifecycleInFlight.current = true;
    try {
      // Stage only the retained settings. No end-of-game mechanics or log diff
      // may run against the clean state intended for the next room.
      const saved = await executeCheckpoint(() => ({
        state: { ...createGMGameState(), advancedEnabled, beginnerMode,
          beginnerPlayerIds: new Set(players.filter(p => getState().beginnerPlayerIds.has(p.id)).map(p => p.id)) },
        players: [], effects: [],
      }), { resetCode: generateRoomCode() });
      if (!saved?.commandId) { toast.error(getToast("errRoomAction", lang)); return; }
      navigate("/gm/" + resetDestination(saved.commandId), { replace: true });
      toast.success(getToast("okRoomReset", lang));
    } finally {
      roomLifecycleInFlight.current = false;
    }
  };

  const endRoom = async () => {
    if (!roomId || cannotChangeRoomLifecycle()) return;
    const lang = (room?.language as Language) || "pt";
    if (!window.confirm(t("endRoomConfirm", lang))) return;
    roomLifecycleInFlight.current = true;
    try {
      if (!await runGameCommand(() => undefined, { roomStatus: "finished", gameOver: ROOM_CLOSURE })) return;
    } finally {
      roomLifecycleInFlight.current = false;
    }
    navigate("/", { replace: true });
    toast.success(getToast("okRoomEnded", lang));
  };

  const cleanupOldRooms = async () => {
    const lang = (room?.language as Language) || "pt";
    if (!roomId || cannotChangeRoomLifecycle() || !window.confirm(t("cleanupConfirm", lang))) return;
    roomLifecycleInFlight.current = true;
    try {
      const { data, error } = await supabase.rpc("delete_expired_game_rooms", { p_room_id: roomId });
      const outcome = data?.[0];
      if (error || !outcome) {
        toast.error(getToast("errRoomAction", lang));
        return;
      }
      if (outcome.current_deleted) {
        navigate("/", { replace: true });
      }
      toast.success(format(getToast("okCleanupOldRooms", lang), { n: String(outcome.deleted_count) }));
    } finally {
      roomLifecycleInFlight.current = false;
    }
  };

  const getGameOverOutcome = useCallback((kind: WinKind, playerId: string): "victory" | "defeat" => {
    const allVictoryPlayers = resolvedVictoryPlayers;
    const victoryPlayer = allVictoryPlayers.find((player) => player.id === playerId);
    if (!victoryPlayer) return "defeat";
    const winnerGroups: AutomaticWinKind[] = kind === "tie" ? Array.from(tieWinnerGroups) : [kind];
    return playerWinsAnyVictoryGroup(victoryPlayer, winnerGroups, allVictoryPlayers)
      ? "victory"
      : "defeat";
  }, [resolvedVictoryPlayers, tieWinnerGroups]);

  const sendGameOver = async (kind: WinKind) => {
    if (!roomId || cannotChangeRoomLifecycle()) return;
    gameOverWriteInFlight.current = true;
    const perPlayer = Object.fromEntries(players.map((player) => [player.id, getGameOverOutcome(kind, player.id)]));
    const createdAt = Date.now();
    const gameOverEvent: GameLogEvent = {
      id: `${createdAt}-${Math.random().toString(36).slice(2, 9)}`,
      createdAt,
      phase: "game-over",
      phaseNumber: nightNumber,
      action: "game_over",
      winKind: kind,
      ...(kind === "tie" ? { tieWinnerGroups: Array.from(tieWinnerGroups) } : {}),
    };
    const finalizedEvents = [...gameLogEvents, gameOverEvent].slice(-MAX_GAME_LOG_EVENTS);
    const runtimeMs = gameRuntime.elapsedAt(gameOverEvent.createdAt);
    const gameLog: GameLogSnapshot = {
      runtimeMs,
      events: finalizedEvents,
      players: players.map(({ id, name, seat_position, character, is_alive }) => ({
        id,
        name,
        seat_position,
        character,
        is_alive,
      })),
      roleAssignments,
      playerStatuses,
      permanentlyDead: Array.from(permanentlyDead),
      playerEffects: serializeEffects(displayedPlayerEffects),
      poisonedPlayerId,
      poisonedPlayerIds: Array.from(poisonedPlayerIds),
      illusionPlayerId,
      illusionPlayerIds: Array.from(illusionPlayerIds),
    };
    const gameOverState = {
      kind,
      perPlayer,
      gameLog,
      finalRoles: { ...effectiveRoleAssignments, ...Object.fromEntries(players.flatMap(p =>
        p.is_traveller && isRoleId(p.traveller_role) ? [[p.id, p.traveller_role]] : [])) },
      ...(kind === "tie" ? { tieWinnerGroups: gameOverEvent.tieWinnerGroups } : {}),
    };
    try {
      if (!await runGameCommand(() => setGameLogEvents(finalizedEvents), { roomStatus: "finished", gameOver: gameOverState })) return;
      gameRuntime.transition("finished", createdAt);
      setManualWinKind(null);
      setAutomaticWinKind(null);
      setTieWinnerGroups(new Set());
      await broadcastNotification(`game-over-${roomId}`, "game-over", gameOverState);
    } finally {
      gameOverWriteInFlight.current = false;
    }
  };

  const updateSeatPosition = async (playerId: string, position: number | null) => {
    const player = players.find((candidate) => candidate.id === playerId);
    const placingTraveller = position !== null
      && player?.is_traveller
      && !!player.character
      && !!player.traveller_role
      && !!player.traveller_alignment
      && player.traveller_state !== "denied"
      && player.traveller_state !== "exiled";
    const update = placingTraveller
      ? { seat_position: position, traveller_state: "placed" }
      : { seat_position: position };
    const { error } = await supabase.from("players").update(update).eq("id", playerId);
    if (error) {
      toast.error(getToast("errRoomAction", (room?.language as Language) || "pt"));
      return;
    }
    setPlayers((current) => current.map((candidate) => candidate.id === playerId ? {
      ...candidate,
      seat_position: position,
      ...(placingTraveller ? { traveller_state: "placed" as const } : {}),
    } : candidate));
  };

  const seatPlayerInNextAvailablePosition = (playerId: string) => {
    if (rolesAssigned) return;
    const occupiedPositions = new Set(players
      .filter((player) => player.id !== playerId && player.seat_position !== null)
      .map((player) => player.seat_position));
    const nextPosition = Array.from({ length: players.length }, (_, index) => index)
      .find((position) => !occupiedPositions.has(position));
    if (nextPosition !== undefined) void updateSeatPosition(playerId, nextPosition);
  };

  const insertLobbyPlayerAfter = async (playerId: string, afterPosition: number) => {
    if (rolesAssigned) return;
    const draggedPlayer = players.find((player) => player.id === playerId);
    if (!draggedPlayer) return;
    const orderedPlayers = players
      .filter((player) => player.id !== playerId && player.seat_position !== null)
      .sort((left, right) => left.seat_position! - right.seat_position!);
    const insertIndex = orderedPlayers.filter((player) => player.seat_position! <= afterPosition).length;
    orderedPlayers.splice(insertIndex, 0, draggedPlayer);
    const positions = new Map(orderedPlayers.map((player, index) => [player.id, index]));

    setPlayers((current) => current.map((player) => positions.has(player.id)
      ? { ...player, seat_position: positions.get(player.id)! }
      : player));
    await Promise.all(orderedPlayers.map((player, index) => (
      supabase.from("players").update({ seat_position: index }).eq("id", player.id)
    )));
  };

  const travellerSetupRole = (player: Player) => player.traveller_state === "assigning"
    ? gmGameState.pendingTravellerRoles[player.id] ?? player.traveller_role : player.traveller_role;

  const acceptTraveller = async (playerId: string) => {
    const usedTravellerRoles = players
      .map(player => travellerSetupRole(player) as RoleId | null)
      .filter((roleId): roleId is RoleId => !!roleId && TRAVELLER_ROLES.includes(roleId));
    const travellerRole = pickTravellerRole(usedTravellerRoles);
    const travellerAlignment = pickTravellerAlignment();
    const { error } = await supabase.from("players").update({
      traveller_state: "assigning",
      traveller_role: travellerRole,
      traveller_alignment: travellerAlignment,
    }).eq("id", playerId);
    if (error) {
      toast.error(getToast("errRoomAction", (room?.language as Language) || "pt"));
      return;
    }
    setPlayers((current) => current.map((player) => player.id === playerId ? {
      ...player,
      traveller_state: "assigning",
      traveller_role: travellerRole,
      traveller_alignment: travellerAlignment,
    } : player));
  };

  const denyTraveller = async (playerId: string) => {
    setPlayers((current) => current.map((player) => player.id === playerId
      ? { ...player, traveller_state: "denied" }
      : player));
    await supabase.from("players").update({ traveller_state: "denied" }).eq("id", playerId);
  };

  const travellerSetupInFlight = useRef(new Set<string>());
  const [travellerSetupPending, setTravellerSetupPending] = useState<Set<string>>(new Set());
  const setTravellerSetupBusy = (playerId: string, busy: boolean) => {
    if (busy) travellerSetupInFlight.current.add(playerId); else travellerSetupInFlight.current.delete(playerId);
    setTravellerSetupPending(new Set(travellerSetupInFlight.current));
  };
  const stageTravellerRole = (id: string, role: RoleId) => {
    gmSet.pendingTravellerRoles(previous => ({ ...previous, [id]: role }));
  };

  const changeTravellerRole = async (playerId: string, role: RoleId) => {
    if (!TRAVELLER_ROLES.includes(role) || travellerSetupInFlight.current.has(playerId)
      || !players.some(p => p.id === playerId && p.traveller_state === "assigning" && !p.character)) return;
    if (!hasSpyInformationPool(Object.values({ ...roleAssignments, [playerId]: role }))) {
      toast.warning(getValidation("spyNeedsAbsentRole", coerceLanguage(room?.language))); return;
    }
    const saved = await executeCheckpoint(() => planChanges(() => stageTravellerRole(playerId, role)), {},
      "traveller-role:" + playerId + ":" + role);
    if (!saved) toast.error(getToast("errRoomAction", coerceLanguage(room?.language)));
  };

  const changeTravellerAlignment = async (playerId: string, alignment: TravellerAlignment) => {
    if (travellerSetupInFlight.current.has(playerId)
      || !players.some(p => p.id === playerId && p.traveller_state === "assigning" && !p.character)) return;
    setTravellerSetupBusy(playerId, true);
    try {
      const { data, error } = await supabase.from("players").update({ traveller_alignment: alignment })
        .eq("id", playerId).eq("traveller_state", "assigning").select("id").maybeSingle();
      if (error || !data) { toast.error(getToast("errRoomAction", coerceLanguage(room?.language))); return; }
      setPlayers(current => current.map(player => player.id === playerId ? { ...player, traveller_alignment: alignment } : player));
    } catch { toast.error(getToast("errRoomAction", coerceLanguage(room?.language))); }
    finally { setTravellerSetupBusy(playerId, false); }
  };

  const confirmTraveller = async (playerId: string) => {
    const traveller = players.find((player) => player.id === playerId);
    const roleId = traveller && travellerSetupRole(traveller);
    const alignment = traveller?.traveller_alignment;
    if (!traveller || traveller.traveller_state !== "assigning" || traveller.character || travellerSetupInFlight.current.has(playerId)
      || !isRoleId(roleId) || !TRAVELLER_ROLES.includes(roleId) || !alignment) return;
    if (!hasSpyInformationPool(Object.values({ ...roleAssignments, [playerId]: roleId }))) {
      toast.warning(getValidation("spyNeedsAbsentRole", coerceLanguage(room?.language))); return;
    }
    setTravellerSetupBusy(playerId, true);
    try {
      const knownWerewolfPlayerIds = alignment === "evil"
        ? players.filter((player) => player.seat_position !== null && (
          WEREWOLF_ROLES.includes(abilityRoleAssignments[player.id])
          || playerEffects[player.id]?.has("werewolf_turned")
        )).map((player) => player.id)
        : [];
      const objectiveEffects: ObjectiveEffectId[] = alignment === "evil" ? ["evil_being"] : [];
      const character = encodePlayerCharacterMetadata(roleId, { objectiveEffects, knownWerewolfPlayerIds });

      const { data, error } = await supabase.from("players").update({ character, traveller_role: roleId, traveller_state: "revealing" }).eq("id", playerId).eq("traveller_state", "assigning").select("id").maybeSingle();
      if (error || !data) {
        toast.error(getToast("errRoomAction", (room?.language as Language) || "pt"));
        return;
      }
      gmSet.pendingTravellerRoles(previous => { const next = { ...previous }; delete next[playerId]; return next; });
      setRoleAssignments((current) => ({ ...current, [playerId]: roleId }));
      setPlayerEffects((current) => {
        const effects = new Set(current[playerId] || []);
        if (alignment === "evil") effects.add("evil_being"); else effects.delete("evil_being");
        return { ...current, [playerId]: effects };
      });
      setPlayers((current) => current.map((player) => player.id === playerId ? {
        ...player,
        character,
        traveller_role: roleId,
        traveller_state: "revealing",
      } : player));
      broadcastPlayerSync([playerId]);
    } catch { toast.error(getToast("errRoomAction", coerceLanguage(room?.language))); }
    finally { setTravellerSetupBusy(playerId, false); }
  };

  const acknowledgeTravellerReveal = async (playerId: string) => {
    setPlayers((current) => current.map((player) => player.id === playerId
      ? { ...player, traveller_state: "ready" }
      : player));
    await supabase.from("players").update({ traveller_state: "ready" }).eq("id", playerId);
  };

  const insertTravellerAfter = async (playerId: string, afterPosition: number) => {
    // A Traveller can reach this point before a delayed realtime refresh has
    // delivered their acknowledgement. Her assigned card is enough to keep the
    // placement token recoverable; never strand an unseated Traveller because
    // the local state still says "revealing" or "assigning".
    const traveller = players.find((player) => (
      player.id === playerId
      && player.is_traveller
      && player.seat_position === null
      && !!player.character
      && !!player.traveller_role
      && !!player.traveller_alignment
      && player.traveller_state !== "denied"
      && player.traveller_state !== "exiled"
      && player.traveller_state !== "placed"
    ));
    if (!traveller) return;
    const insertPosition = afterPosition + 1;
    const shiftedPlayers = players
      .filter((player) => player.seat_position !== null && player.seat_position >= insertPosition)
      .sort((left, right) => right.seat_position! - left.seat_position!);
    await Promise.all(shiftedPlayers.map((player) => (
      supabase.from("players").update({ seat_position: player.seat_position! + 1 }).eq("id", player.id)
    )));
    const placement = await supabase.from("players").update({ seat_position: insertPosition, traveller_state: "placed" }).eq("id", playerId).select("id").maybeSingle();
    if (placement.error || !placement.data) {
      toast.error(getToast("errRoomAction", coerceLanguage(room?.language)));
      return;
    }
    setPlayers((current) => current.map((player) => {
      if (player.id === playerId) return { ...player, seat_position: insertPosition, traveller_state: "placed" };
      if (player.seat_position !== null && player.seat_position >= insertPosition) {
        return { ...player, seat_position: player.seat_position + 1 };
      }
      return player;
    }));
    broadcastPlayerSync();
  };

  // Placement is a durable, public roster transition. A reload between that
  // write and the checkpoint must recover the announcement exactly once.
  const attemptedArrival = useRef<string | null>(null);
  useEffect(() => {
    if (!gmSnapshotLoaded || room?.status !== "playing" || checkpointBusy || checkpointProblem) return;
    const traveller = players.find(p => p.is_traveller && p.traveller_state === "placed" && p.seat_position !== null
      && !gmGameState.chronicle.some(entry => entry.id === "arrival:" + p.id));
    if (!traveller) { attemptedArrival.current = null; return; }
    const id = "arrival:" + traveller.id;
    if (attemptedArrival.current === id) return;
    attemptedArrival.current = id;
    void executeCheckpoint(() => planChanges(() => {
      const state = getState();
      const role = state.roleAssignments[traveller.id] ?? (isRoleId(traveller.traveller_role) ? traveller.traveller_role : null);
      const joinEvent: GameLogEvent = {
        id, createdAt: Date.now(),
        phase: state.gameCyclePhase === "day" ? state.dayPhase : state.gameCyclePhase,
        phaseNumber: state.nightNumber, action: "traveller_join",
        target: { ...gmLogSnapshot(state, traveller, players), role },
        participants: [traveller.id],
      };
      gmSet.chronicle(entries => [...entries, { id, cycle: state.nightNumber, kind: "arrival", name: traveller.name }]);
      setGameLogEvents(previous => [...previous, joinEvent].slice(-MAX_GAME_LOG_EVENTS));
    })).then(saved => {
      if (!saved) toast.error(getToast("errRoomAction", coerceLanguage(room.language)));
    });
  }, [gmSnapshotLoaded, room?.status, room?.language, checkpointBusy, checkpointProblem, players,
    gmGameState.chronicle, executeCheckpoint, planChanges, getState, gmSet, setGameLogEvents]);

  const addManualPlayer = async (name: string) => {
    if (!roomId) return;
    const { error } = await supabase.from("players").insert({ name, room_id: roomId });
    if (error) toast.error(getToast("errAddPlayer", (room?.language as Language) || "pt"));
  };

  const removePlayer = async (playerId: string) => {
    const player = players.find(p => p.id === playerId);
    if (!player || !isTestPlayer(player) || !development.enabled || rolesAssigned || room?.status !== "lobby") return;
    const saved = await runGameCommand(() => {
      if (getState().rolesAssigned) throw new Error("The roster is already assigned.");
      gmSet.beginnerPlayerIds(previous => new Set([...previous].filter(id => id !== playerId)));
      afterCommit(() => setPlayers(previous => previous.filter(p => p.id !== playerId)));
    }, { removeTestPlayerId: playerId }, `remove-test-player:${playerId}`);
    if (saved) {
      toast.success(getToast("okPlayerRemoved", (room?.language as Language) || "pt"));
    }
  };

  const addTestPlayers = async () => {
    if (!roomId || !development.enabled || rolesAssigned || room?.status !== "lobby" || addingTestPlayers.current) return;
    addingTestPlayers.current = true;
    setTestPlayersPending(true);
    try {
      // Read persistence so a second addition cannot reuse stale names or seats.
      const { data: roster, error: readError } = await supabase.from("players").select("name, seat_position").eq("room_id", roomId);
      if (readError || !roster) throw new Error("Roster unavailable");
      const toAdd = nextTestPlayers(roster).map(player => ({ ...player, room_id: roomId }));
      const { error } = await supabase.from("players").insert(toAdd);
      if (error) throw error;
      toast.success(`8 ${t("devTestPlayersAdded", (room?.language as Language) || "pt")}`);
    } catch {
      toast.error(getToast("errAddPlayer", (room?.language as Language) || "pt"));
    } finally {
      addingTestPlayers.current = false;
      setTestPlayersPending(false);
    }
  };

  const existingPlayerNames = useMemo(() => players.map((p) => p.name), [players]);
  const testPlayerRemoval = (player: Player) => development.enabled && !rolesAssigned && room?.status === "lobby" && isTestPlayer(player) ? (
    <button type="button" aria-label={t("removePrefix", coerceLanguage(room.language)) + player.name}
      title={t("removePrefix", coerceLanguage(room.language)) + player.name}
      disabled={checkpointBusy || !!checkpointProblem} onClick={() => void removePlayer(player.id)}
      className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive">
      <Minus aria-hidden="true" className="h-4 w-4" />
    </button>
  ) : null;

  const seatedPlayersCount = useMemo(() => players.filter(p => p.seat_position !== null).length, [players]);

  const isPlayerConnected = useCallback((player: Player) => {
    if (!player.last_seen_at) return false;
    const lastSeen = Date.parse(player.last_seen_at);
    return Number.isFinite(lastSeen) && nowMs - lastSeen < 45000;
  }, [nowMs]);

  const beginnerControl = (player: Player, role?: RoleId) => {
    if (beginnerMode) return null;
    const active = gmGameState.beginnerPlayerIds.has(player.id);
    return <BeginnerToggle language={coerceLanguage(room?.language)} name={player.name} active={active}
      role={role} disabled={checkpointBusy || travellerSetupPending.has(player.id)}
      onToggle={async () => {
        let replacement: RoleId | null = null;
        if (!active && player.is_traveller && role) {
          const used = players.filter(p => p.id !== player.id && p.traveller_state !== "exiled"
            && p.traveller_state !== "denied").map(travellerSetupRole).filter(isRoleId);
          replacement = beginnerTraveller(role, used);
          if (!replacement) { toast.error(getTranslation(coerceLanguage(room?.language)).ui.beginnerPlayer.conflict); return; }
          if (replacement !== role && !hasSpyInformationPool(Object.values({ ...roleAssignments, [player.id]: replacement }))) {
            toast.warning(getValidation("spyNeedsAbsentRole", coerceLanguage(room?.language))); return;
          }
        }
        const saved = await executeCheckpoint(() => planChanges(() => {
          if (replacement && replacement !== role) stageTravellerRole(player.id, replacement);
          gmSet.beginnerPlayerIds(previous => {
            const ids = new Set(previous);
            if (active) ids.delete(player.id); else ids.add(player.id);
            return ids;
          });
        }), {}, "beginner:" + player.id);
        if (!saved) toast.error(getToast("errRoomAction", coerceLanguage(room?.language)));
      }} />;
  };

  const confirmRoom = async () => {
    if (room?.status !== "lobby" || checkpointBusy || cannotChangeRoomLifecycle()) return;
    if (rolesAssigned && !window.confirm(t("rerollConfirm", coerceLanguage(room.language)))) return;
    const unseated = players.filter((p) => p.seat_position === null);
    if (unseated.length > 0) {
      toast.error(getToast("errAllSeated", (room?.language as Language) || "pt"));
      return;
    }
    if (players.length < 8) {
      toast.error(getToast("errMinPlayers", (room?.language as Language) || "pt"));
      return;
    }

    const seatedPlayers = [...players].sort((a, b) => (a.seat_position ?? 0) - (b.seat_position ?? 0));
    const marked = beginnerMode ? new Set<string>() : gmGameState.beginnerPlayerIds;
    const ids = seatedPlayers.map(p => p.id);
    const roles = generateRoster(ids.length, advancedEnabled, preferredRoles,
      beginnerMode, new Date(), ids.filter(id => marked.has(id)).length, getActiveSeasonalRoleIds(skinPackId, new Date(), seasonalEnabled));
    const assignments = roles && matchBeginnerSeats(ids, marked, roles);
    if (!assignments) {
      toast.error(getTranslation(coerceLanguage(room?.language)).ui.beginnerPlayer.conflict);
      return;
    }
    const saved = await executeCheckpoint(() => planChanges(() => {
      if (rolesAssigned) {
        setDrunkardReplacementRole(null);
        gmSet.alignmentOverrides({});
      }
      setRoleAssignments(assignments);
      setRolesAssigned(true);
    }), {}, "draw-roster");
    if (!saved) {
      toast.error(getToast("errRoomAction", coerceLanguage(room.language)));
      return;
    }
    toast.success(getToast("okRolesAssigned", (room?.language as Language) || "pt"));
  };

  const changeRole = async (playerId: string, role: RoleId) => {
    const proposed = { ...roleAssignments, [playerId]: role };
    if (!hasSpyInformationPool(Object.values(proposed))) {
      toast.warning(getValidation("spyNeedsAbsentRole", coerceLanguage(room?.language))); return;
    }
    if (role === "v08b") {
      const hasHunter = Object.values(roleAssignments).some((r) => r === "v08");
      if (!hasHunter) toast.warning(getToast("warnHunterMissing", (room?.language as Language) || "pt"));
    }
    if (role === "as01b") {
      const hasCupid = Object.values(roleAssignments).some((r) => r === "s01");
      if (!hasCupid) toast.warning(getToast("warnSecretLoverMissing", (room?.language as Language) || "pt"));
    }
    const oldRole = roleAssignments[playerId];
    if (oldRole === "v08" && role !== "v08") {
      const hasRedHood = Object.entries(roleAssignments).some(([pid, r]) => r === "v08b" && pid !== playerId);
      if (hasRedHood) toast.warning(getToast("warnLittleRedWithoutHunter", (room?.language as Language) || "pt"));
    }
    if (oldRole === "s01" && role !== "s01") {
      const hasSecretLover = Object.entries(roleAssignments).some(([pid, r]) => r === "as01b" && pid !== playerId);
      if (hasSecretLover) toast.warning(getToast("warnSecretLoverWithoutCupid", (room?.language as Language) || "pt"));
    }
    const saved = await executeCheckpoint(() => planChanges(() => {
      if (oldRole === "a04" && role !== "a04") {
        setActorIdolUses(0);
        setActorCopiedRole(null);
        setActorCopyNoticeNight(null);
        setActorPowerState({ ...EMPTY_POWER_STATE });
        setPlayerEffects((prev) => Object.fromEntries(
          Object.entries(prev).map(([id, effects]) => {
            const next = new Set(effects);
            next.delete("idol");
            return [id, next];
          }),
        ));
      }
      if (oldRole === "a01" && role !== "a01") {
        setDrunkardReplacementRole(null);
        setDrunkardPowerState({ ...EMPTY_POWER_STATE });
      }
      if (oldRole === "a03" && role !== "a03") {
        setMimeCopiedRole(null);
        setMimeMechanicalRole(null);
        setMimeCornerRole(null);
        setMimePowerState({ ...EMPTY_POWER_STATE });
      }

      setRoleAssignments((prev) => ({ ...prev, [playerId]: role }));
      if (room?.status === "playing") setPendingChanges(true);
    }), {}, `assign-role:${playerId}:${role}`);
    if (!saved) toast.error(getToast("errRoomAction", coerceLanguage(room?.language)));
  };

  useEffect(() => {
    if (!gmSnapshotLoaded || !rolesAssigned || room?.status !== "playing" || checkpointBusy
      || poisonedSisterIds(gmGameState, players).length === 0) return;
    void runGameCommand(() => replaceState(convertPoisonedSisters(getState(), players)));
  }, [gmSnapshotLoaded, rolesAssigned, room?.status, checkpointBusy, gmGameState, players, runGameCommand, replaceState, getState]);


  const confirmPendingChanges = async () => {
    if (!hasSpyInformationPool(Object.values(roleAssignments))) { toast.warning(getValidation("spyNeedsAbsentRole", coerceLanguage(room?.language))); return; }
    if (!roomId || roleWriteInFlight.current || roomLifecycleInFlight.current || gameOverWriteInFlight.current) return;
    roleWriteInFlight.current = true;
    try {
      const committed = await runGameCommand(() => {

        setPendingChanges(false);
      });
      if (committed) {
        toast.success(getToast("okChangesSent", (room?.language as Language) || "pt"));
      }
    } finally {
      roleWriteInFlight.current = false;
    }
  };

  const sendRolesToPlayers = async () => {
    if (!hasSpyInformationPool(Object.values(roleAssignments))) { toast.warning(getValidation("spyNeedsAbsentRole", coerceLanguage(room?.language))); return; }
    if (!roomId || cannotChangeRoomLifecycle() || timerTransitionBusy.current) return;
    roleWriteInFlight.current = true;
    try {
      const result = await runGameCommand(() => {
        setPendingChanges(false);
        afterCommit(() => {
          if (drunkardPlayerId && drunkardReplacementRole) pendingDrunkardSetupLogRef.current = drunkardReplacementRole;
          gameRuntime.transition("playing");
        });
      }, { phase: phaseChange("night", nightNumber), roomStatus: "playing" });
      if (result) toast.success(getToast("okRolesSent", coerceLanguage(room?.language)));
    } finally {
      roleWriteInFlight.current = false;
    }
  };

  // Pending death, compatibility source labels and shield consumption are projections.
  const attackSource = useCallback((label: string, playerId?: string | null, mechanicalRole?: string): AttackSource => ({
    kind: label === "e01" && !playerId ? "pack" : playerId ? "player" : "manual",
    playerId: playerId ?? null, mechanicalRole: mechanicalRole ?? (playerId ? abilityRoleAssignments[playerId] : null) ?? label,
    actingRole: playerId ? getState().roleAssignments[playerId] : undefined,
    // The actual player and copied power remain distinct from its public card.
    powerId: playerId && isRoleId(mechanicalRole ?? abilityRoleAssignments[playerId]) ? effectSource(getState(), playerId, (mechanicalRole ?? abilityRoleAssignments[playerId]) as RoleId).powerId : playerId ? `${playerId}:${label}:${getState().gameplay.cycle.id}` : label,
    label,
  }), [abilityRoleAssignments, getState]);

  // Player status management
  const applyPlayerStatusChange = useCallback((playerId: string, newStatus: PlayerStatus, _source?: string, sourcePlayerId?: string | null, attackOptions: { id?: string; powerId?: string; kind?: AttackKind; blocked?: boolean; bypassProtection?: boolean; selectedTargetId?: string; mechanicalRole?: string; dependencyIds?: string[]; deathIds?: string[] } = {}): "successful" | "prevented" | undefined => {
    if (newStatus === "poisoned") {
      if (!sourcePlayerId) {
        return;
      }
      const role = abilityRoleAssignments[sourcePlayerId];
      if (role !== "e02" && role !== "v24") return;
      const observations = [{ playerId, effect: "targeted" as const },
        { playerId, effect: "clothes_stained" as const }, { playerId: sourcePlayerId, effect: "clothes_stained" as const },
        ...(role === "e02" ? [{ playerId, effect: "alert" as const }] : [])];
      replaceState(applySourceEffect(getState(), { source: effectSource(getState(), sourcePlayerId, role), targetId: playerId,
        effect: "poison", mime: roleAssignments[sourcePlayerId] === "a03", selectedTargetId: attackOptions.selectedTargetId ?? playerId, observations }));
      return;
    } else if (newStatus === "dead-this-night") {
      const state = getState();
      if (state.permanentlyDead.has(playerId)) return;
      const source = _source || "manual";
      const kind: AttackKind = attackOptions.kind ?? (source === "executado" ? "execution"
        : source.includes("suicide") || source === "l06" ? "suicide"
        : source === "e01" ? "group-hunt" : source === "v15" ? "fire" : source === "v07" ? "tetanus"
        : source === "override" ? "override" : source === "manual" ? "manual" : "individual");
      if (kind === "execution" && players.some(p => p.id === playerId && p.is_traveller)) return;
      const isWerewolfTargeting = kind === "group-hunt";
      const actualSource = attackSource(source, sourcePlayerId, attackOptions.mechanicalRole);
      if (attackOptions.powerId) actualSource.powerId = attackOptions.powerId;
      const intrinsicProtection = !state.playerEffects[playerId]?.has("coal") && hasIntrinsicProtection(kind, abilityRoleAssignments[playerId], isPlayerPoisoned(playerId), effectiveRoleAssignments, state.permanentlyDead);
      const supporterIds = isWerewolfTargeting ? Object.entries(abilityRoleAssignments).filter(([id, role]) => role === "v06"
        && !state.permanentlyDead.has(id) && !isPlayerActingPoisoned(id) && !["host", "burned", "cursed", "coal"].some(e => state.playerEffects[id]?.has(e as StatusEffect))).map(([id]) => id) : [];
      const actorIds = kind === "group-hunt" ? Object.entries(abilityRoleAssignments).filter(([id, role]) =>
        !state.permanentlyDead.has(id) && (WEREWOLF_ROLES.includes(role) || role === "v06" && !isPlayerActingPoisoned(id) || state.playerEffects[id]?.has("werewolf_turned"))
        && !["host", "burned", "cursed", "coal"].some(e => state.playerEffects[id]?.has(e as StatusEffect))).map(([id]) => id)
        : sourcePlayerId ? [sourcePlayerId] : [];
      const { state: resolved, attack } = applyAttack(state, { ...attackOptions, attackKind: kind, source: actualSource,
        targetId: playerId, selectedTargetId: attackOptions.selectedTargetId ?? playerId,
        blocked: attackOptions.blocked ?? false, intrinsicProtection, bypassProtection: attackOptions.bypassProtection ?? kind === "override",
        observations: makeAttackObservations(playerId, actualSource, kind, supporterIds, state.gameCyclePhase === "night" ? actorIds : [], attackOptions.blocked),
        requiredDeathIds: sourcePlayerId ? powerDeathSupport(state, sourcePlayerId) : [] });
      replaceState(resolved);
      const outcome = replayAttacks(resolved.gameplay.attacks).outcomes[attack.id];
      if (outcome !== "successful") {
        if (!attack.blocked) afterCommit(() => toast.info(format(getToast("warnImmune", coerceLanguage(room?.language)), {
          name: players.find(p => p.id === playerId)?.name ?? "",
        })));
        return "prevented" as const;
      }
      return "successful" as const;
    } else if (newStatus === "dead") {
      if (_source === "exile") {
        replaceState(exilePlayer(getState(), playerId));
        writeRoster([{ id: playerId, is_alive: false }]);
      } else {
        if (getState().permanentlyDead.has(playerId)) return;
        if (getState().playerStatuses[playerId] !== "dead-this-night" || attackOptions.kind === "permanent") {
          const outcome = applyPlayerStatusChange(playerId, "dead-this-night", "manual", null, { kind: "permanent", ...attackOptions });
          if (outcome !== "successful") return outcome;
        }
        attackTriggersRef.current();
        finalizeRoomDeathsRef.current([playerId]);
      }
    } else if (newStatus === "alive") {
      const state = getState();
      if (!state.permanentlyDead.has(playerId)) {
        replaceState(saveAttacks(state, playerId, attackSource(sourcePlayerId ? abilityRoleAssignments[sourcePlayerId] ?? "manual" : "manual", sourcePlayerId), false, true));
        return;
      }
      if (sourcePlayerId && (abilityRoleAssignments[sourcePlayerId] === "v18" || abilityRoleAssignments[sourcePlayerId] === "a05")) {
        markClothes(sourcePlayerId, ["clothes_stained"]);
      }
      const revivingExiledTraveller = players.some((player) => (
        player.id === playerId && player.is_traveller && player.traveller_state === "exiled"
      ));
      if (sourcePlayerId) pendingGameActionLogSourcesRef.current.set(`resurrect:${playerId}`, sourcePlayerId);
      replaceState(returnFromDeath(getState(), playerId));
      writeRoster([{ id: playerId, is_alive: true, ...(revivingExiledTraveller && { traveller_state: "placed" }) }]);


    }
  }, [roleAssignments, isPlayerPoisoned, abilityRoleAssignments, markClothes,
    isPlayerActingPoisoned, players, effectiveRoleAssignments, writeRoster, attackSource, getState, replaceState, afterCommit, room?.language]);

  const handlePlayerStatusChange = useCallback((...args: Parameters<typeof applyPlayerStatusChange>) => {
    if (planning()) return applyPlayerStatusChange(...args);
    else void runGameCommand(() => applyPlayerStatusChange(...args), {}, `status:${args[0]}:${args[1]}:${args[2] ?? "manual"}`);
  }, [planning, applyPlayerStatusChange, runGameCommand]);

  attackTriggersRef.current = () => {
    replaceState(syncAttackProtection(getState()));
    const state = getState();
    // Fire's attack and immunity consumption are resolved once in this command.
    for (const [id, effects] of Object.entries(state.playerEffects)) {
      const wolf = WEREWOLF_ROLES.includes(powerRoles(state)[id]) || effects.has("werewolf_turned");
      if (!wolf || !effects.has("burned") || state.permanentlyDead.has(id)) continue;
      if (state.gameplay.attacks.events.some(e => e.kind === "attack" && e.attackKind === "fire" && e.targetId === id)) continue;
      const sourceId = Object.entries(state.sourcedEffectTargets).find(([, targets]) => targets.burned === id)?.[0];
      const result = applyPlayerStatusChange(id, "dead-this-night", "v15", sourceId, { kind: "fire" });
      if (result === "prevented") setPlayerEffects(previous => {
        const cleaned = new Set(previous[id]); cleaned.delete("burned"); return { ...previous, [id]: cleaned };
      });
    }
    replaceState(identifyDeaths(getState(), abilityRoleAssignments, isPlayerActingPoisoned));
    replaceState(reconcileDeaths(getState()));
    replaceState(resolveKnightTriggers(getState(), players.map(player => ({ id: player.id, seat: player.seat_position,
      werewolf: WEREWOLF_ROLES.includes(abilityRoleAssignments[player.id]) || !!getState().playerEffects[player.id]?.has("werewolf_turned"),
      poisoned: isPlayerActingPoisoned(player.id) })), id => attackSource("v07", id, "v07"), Math.random, washerwomanInGame));
    replaceState(reconcileLovers(getState()));
    replaceState(identifyDeaths(getState(), abilityRoleAssignments, isPlayerActingPoisoned));

  };

  const [executionTargetId, setExecutionTargetId] = useState<string | null>(null);
  const [redHoodNomination, setRedHoodNomination] = useState(false);
  const executeWithContext = useCallback((playerId: string, nominatedAndVotedByRedHood = false) => {
    if (players.some(p => p.id === playerId && p.is_traveller)) return;
    const bypassProtection = abilityRoleAssignments[playerId] === "m01" && nominatedAndVotedByRedHood && Object.values(abilityRoleAssignments).includes("v08");
    void runGameCommand(() => {
      const outcome = applyPlayerStatusChange(playerId, "dead-this-night", "executado", null, { kind: "execution", bypassProtection });
      if (outcome === "successful") {
        setDayKilledPlayerIds(previous => [...new Set([...previous, playerId])]);
        attackTriggersRef.current();
        finalizeRoomDeathsRef.current([playerId]);
      }
      afterCommit(() => { setExecutionTargetId(null); setListPopoverId(null); });
    }, {}, `execution:${playerId}:${nominatedAndVotedByRedHood}`);
  }, [players, abilityRoleAssignments, runGameCommand, applyPlayerStatusChange, setDayKilledPlayerIds, afterCommit]);
  const handleExecute = useCallback((playerId: string) => {
    if (abilityRoleAssignments[playerId] === "m01" && Object.values(abilityRoleAssignments).includes("v08b")) {
      setRedHoodNomination(false); setExecutionTargetId(playerId);
    } else executeWithContext(playerId);
  }, [abilityRoleAssignments, executeWithContext]);

  objectiveCommandRef.current = (operation, intentId) => { void runGameCommand(operation, {}, intentId); };

  const revertCurrentAttack = useCallback((id: string) => {
    void runGameCommand(() => replaceState(reconcileDeaths(revertAttackEvent(getState(), id))), {}, `revert:${id}`);
  }, [getState, replaceState, runGameCommand]);
  const attackCorrections = useCallback((playerId: string) => {
    const state = getState();
    const ui = getTranslation(coerceLanguage(room?.language)).ui;
    const outcomes = replayAttacks(state.gameplay.attacks).outcomes;
    const ownedEffects = new Set([...state.returnActions, ...state.objectiveActions].flatMap(a => a.effectIds));
    const ownedSaves = new Set(state.returnActions.flatMap(a => a.kind === "conversion" ? a.saveIds : []));
    const corrections = [...state.informationResults.filter(r => r.cycleId === state.gameplay.cycle.id && r.receiverId === playerId).map(r => ({
      id: r.id, label: getRoleLabel(r.role, coerceLanguage(room?.language)), disabled: false,
      onRevert: () => { void runGameCommand(() => replaceState(revertEyeInformation(getState(), r.id)), {}, `revert-information:${r.id}`); },
    })), ...Object.values(state.phoneSessions).filter(s => s.cycleId === state.gameplay.cycle.id && s.sourcePlayerId === playerId).map(s => ({
      id: s.id, label: [players.find(p => p.id === s.sourcePlayerId)?.name, getPhoneActionTitle(s.mode, getTranslation(coerceLanguage(room?.language)))].filter(Boolean).join(" · "), disabled: false,
      onRevert: () => { void runGameCommand(() => replaceState(revertPhoneAction(getState(), s.id)), {}, `revert-phone:${s.id}`); },
    })), ...state.selectionActions.filter(a => !a.reverted && a.cycleId === state.gameplay.cycle.id && (a.targetId === playerId || a.source.playerId === playerId)).map((a, index) => ({
      id: a.id, label: [`#${index + 1}`, players.find(p => p.id === a.source.playerId)?.name,
        isRoleId(a.source.mechanicalRole) ? getRoleLabel(a.source.mechanicalRole, coerceLanguage(room?.language)) : "",
        players.find(p => p.id === a.targetId)?.name].filter(Boolean).join(" \u00b7 "), disabled: false,
      onRevert: () => { void runGameCommand(() => replaceState(revertSelection(getState(), a.id)), {}, `revert-selection:${a.id}`); },
    })), ...state.relationships.actions.filter(a => !a.reverted && a.cycleId === state.gameplay.cycle.id && [...a.added, ...a.removed].includes(playerId)).map(a => ({
      id: a.id, label: [a.source?.playerId ? players.find(p => p.id === a.source?.playerId)?.name : null,
        getRoleLabel(a.source?.mechanicalRole === "as01b" ? "as01b" : "s01", coerceLanguage(room?.language)),
        ...[...a.added, ...a.removed].map(id => players.find(p => p.id === id)?.name)].filter(Boolean).join(" · "), disabled: false,
      onRevert: () => { void runGameCommand(() => replaceState(reconcileDeaths(revertRelationship(getState(), a.id))), {}, `revert-relationship:${a.id}`); },
    })), ...state.objectiveActions.filter(a => a.cycleId === state.gameplay.cycle.id && !a.reverted && a.targetId === playerId).map((a, index) => ({
      id: a.id, label: [`#${index + 1}`, players.find(p => p.id === a.source?.playerId)?.name,
        a.source ? getRoleLabel("t08", coerceLanguage(room?.language)) : t("currentObjective", coerceLanguage(room?.language)).replace("{objective}", ""),
        a.after.role ? getRoleLabel(a.after.role, coerceLanguage(room?.language)) : t("removeAlignmentChange", coerceLanguage(room?.language)),
        players.find(p => p.id === a.after.supportedPlayerId)?.name].filter(Boolean).join(" \u00b7 "), disabled: false,
      onRevert: () => { void runGameCommand(() => replaceState(revertObjectiveAction(getState(), a.id)), {}, `revert-objective:${a.id}`); },
    })), ...state.returnActions.filter(a => a.cycleId === state.gameplay.cycle.id && !a.reverted && a.targetId === playerId).map(a => ({
      id: a.id, label: [players.find(p => p.id === a.source.playerId)?.name, getRoleLabel(a.kind === "angel" ? "v18" : "m03", coerceLanguage(room?.language)), a.kind === "angel" ? t("angelReturnQueued", coerceLanguage(room?.language)) : null].filter(Boolean).join(" \u00b7 "), disabled: false,
      onRevert: () => { void runGameCommand(() => replaceState(revertReturnAction(getState(), a.id)), {}, `revert-return:${a.id}`); },
    })), ...state.sourceEffects.applications.filter(a => !ownedEffects.has(a.id) && a.cycleId === state.gameplay.cycle.id && !a.reverted && (a.targetId === playerId || a.selectedTargetId === playerId || a.source.playerId === playerId || activeEffectTarget(state, a) === playerId) && state.sourceEffects.applications.find(first => first.actionId === a.actionId && (a.source.playerId === playerId || first.targetId === a.targetId)) === a).map((a, index) => ({
      id: a.id, label: [`#${index + 1}`, players.find(p => p.id === a.source.playerId)?.name, isRoleId(a.source.mechanicalRole) ? getRoleLabel(a.source.mechanicalRole, coerceLanguage(room?.language)) : "", a.effect === "poison" ? ui.actionPoison : a.effect === "illusion" ? ui.actionIllusion : getEffectLabel(a.effect, coerceLanguage(room?.language))].filter(Boolean).join(" \u00b7 "), disabled: false,
      onRevert: () => { void runGameCommand(() => replaceState(reconcileDeaths(revertSourceEffect(getState(), a.id))), {}, `revert-effect:${a.id}`); },
    })), ...state.sourceEffects.transfers.filter(t => t.cycleId === state.gameplay.cycle.id && !t.reverted && (t.from === playerId || t.to === playerId)).map(t => ({ id: t.id, label: getRoleLabel("v12", coerceLanguage(room?.language)), disabled: false, onRevert: () => { void runGameCommand(() => replaceState(revertSourceEffect(getState(), t.id)), {}, `revert-transfer:${t.id}`); } })), ...state.gameplay.attacks.events.flatMap((event, index) => {
      if (event.kind === "protection" || ownedSaves.has(event.id) || (event.targetId !== playerId && (event.kind !== "attack" || event.selectedTargetId !== playerId)) || event.reverted) return [];
      const role = event.source.mechanicalRole;
      const powerLabel = event.kind === "save" ? ui.attackSave : event.attackKind === "permanent" ? ui.contextPermaKill
        : event.source.kind === "manual" && event.bypassProtection ? ui.manualOverride
        : event.attackKind === "manual" ? ui.contextManual : event.attackKind === "group-hunt" ? t("littleGirlWerewolves", coerceLanguage(room?.language))
        : event.attackKind === "suicide" ? t("littleGirlSuicide", coerceLanguage(room?.language))
        : role === "soldier" ? t("littleGirlSoldier", coerceLanguage(room?.language)) : isRoleId(role) ? getRoleLabel(role, coerceLanguage(room?.language)) : ui.actionKill;
      const actorName = players.find(p => p.id === event.source.playerId)?.name;
      return [{ id: event.id, label: [`#${index + 1}`, actorName, powerLabel,
        event.kind === "attack" ? ui.attackOutcomes[outcomes[event.id]] : undefined].filter(Boolean).join(" · "),
        disabled: false, onRevert: () => revertCurrentAttack(event.id) }];
    })];
    return corrections.map(correction => ({ ...correction, control: correctionControl(state, correction.id) ?? undefined }));
  }, [getState, players, room?.language, revertCurrentAttack, runGameCommand, replaceState]);

  const handleExile = useCallback((playerId: string) => {
    const traveller = players.find(player => player.id === playerId && player.is_traveller);
    if (!traveller) return;
    void runGameCommand(() => {
      applyPlayerStatusChange(playerId, "dead", "exile");
      const state = getState();
      const role = state.roleAssignments[traveller.id] ?? (isRoleId(traveller.traveller_role) ? traveller.traveller_role : null);
      const exileEvent: GameLogEvent = {
        id: createRandomId(),
        createdAt: Date.now(),
        phase: state.gameCyclePhase === "day" ? state.dayPhase : state.gameCyclePhase,
        phaseNumber: state.nightNumber,
        action: "exile",
        target: { ...gmLogSnapshot(state, traveller, players), role },
        participants: [traveller.id],
      };
      gmSet.chronicle(entries => [...entries, { id: createRandomId(), cycle: state.nightNumber, kind: "departure", name: traveller.name }]);
      setGameLogEvents(previous => [...previous, exileEvent].slice(-MAX_GAME_LOG_EVENTS));
      writeRoster([{ id: playerId, traveller_state: "exiled" }]);
      afterCommit(() => {
        toast.info(format(getTranslation(coerceLanguage(room?.language)).ui.travellers.infoExiled, { name: traveller.name }));
        setListPopoverId(null);
      });
    });
  }, [applyPlayerStatusChange, players, room?.language, runGameCommand, writeRoster, afterCommit, gmSet, getState, setGameLogEvents]);

  const handleSetIllusion = useCallback((playerId: string, sourcePlayerId?: string | null) => {
    const operation = () => replaceState(sourcePlayerId
      ? applySourceEffect(getState(), { source: effectSource(getState(), sourcePlayerId, "m11"), targetId: playerId, effect: "illusion" })
      : removeSourceEffect(getState(), playerId, "illusion"));
    if (planning()) operation(); else void runGameCommand(operation, {}, `illusion:${sourcePlayerId}:${playerId}`);
  }, [getState, planning, replaceState, runGameCommand]);

  const handleShamanChargeToggle = (index: number) => {
    // Shaman can always tick/untick the checkbox to track usage manually,
    // even while poisoned. Only the drag-drop resurrect is gated by poison.
    if (shamanCharges > index) {
      setShamanCharges(index);
    } else {
      setShamanCharges(index + 1);
    }
  };

  const handleShamanDrop = useCallback((targetPlayerId: string, sourcePlayerId?: string | null) => {
    if (sourcePlayerId && isPlayerActingPoisoned(sourcePlayerId)) {
      toast.warning(getToast("warnShamanPoisoned", (room?.language as Language) || "pt"));
      return;
    }
    const independentPowerState = sourcePlayerId
      ? independentPowerStates[sourcePlayerId] ?? getStoredDogWolfFallbackState(sourcePlayerId)?.powerState
      : undefined;
    const sourceIsMimeShaman = !!sourcePlayerId && sourcePlayerId === mimePlayerId && mimeMechanicalRole === "e03";
    const charges = independentPowerState?.shamanCharges ?? shamanCharges;
    if (!sourceIsMimeShaman && charges >= 2) {
      toast.warning(getToast("warnShamanUsedAll", (room?.language as Language) || "pt"));
      return;
    }
    const status = playerStatuses[targetPlayerId];
    if (status === "dead-this-night" && replayAttacks(getState().gameplay.attacks).successful.some(a => a.targetId === targetPlayerId && a.attackKind !== "tetanus")) {
      handlePlayerStatusChange(targetPlayerId, "alive", undefined, sourcePlayerId);
      if (sourceIsMimeShaman) {
        // The Mime can copy fully spent limited-use powers; do not consume uses.
      } else if (sourcePlayerId && independentPowerState) {
        handleIndependentPowerStateChange(sourcePlayerId, {
          ...independentPowerState,
          shamanCharges: Math.min(independentPowerState.shamanCharges + 1, CHARGE_POWERS.e03.max),
        });
      } else {
        setShamanCharges((c) => Math.min(c + 1, CHARGE_POWERS.e03.max));
      }
      toast.success(getToast("okShamanResurrected", (room?.language as Language) || "pt"));
    } else {
      toast.error(getToast("errShamanDragOnlyDead", (room?.language as Language) || "pt"));
    }
  }, [isPlayerActingPoisoned, independentPowerStates, getStoredDogWolfFallbackState, mimePlayerId, mimeMechanicalRole, shamanCharges, playerStatuses, room?.language, handlePlayerStatusChange, handleIndependentPowerStateChange, setShamanCharges, getState]);

  const applyGraveExchanges = (newlyDead: string[]) => {
    const order = scriptLinesRef.current.filter(line => line.requires.includes("a05"))
      .flatMap(line => line.sourcePlayerId ? [line.sourcePlayerId] : line.participantIds);
    replaceState(settleGraveExchanges(getState(), newlyDead, order, isPlayerActingPoisoned));
  };

  finalizeRoomDeathsRef.current = (ids) => {
    const before = getState();
    replaceState(finalizeDeaths(before, ids, abilityRoleAssignments));
    const newlyDead = ids.filter(id => getState().permanentlyDead.has(id) && !before.permanentlyDead.has(id));
    writeRoster(newlyDead.map(id => ({ id, is_alive: false })));
    setLastNightDeadPlayerIds(previous => [...new Set([...previous, ...newlyDead])]);
    if (newlyDead.some(id => abilityRoleAssignments[id] === "m08" && !getState().playerEffects[id]?.has("coal"))) setCubSecondHunt(true);
    if (newlyDead.some(id => abilityRoleAssignments[id] === "l05" && !getState().playerEffects[id]?.has("coal") && !isPlayerActingPoisoned(id))) setAstronomerBlocksWerewolvesTonight(true);
    for (const id of newlyDead) {
      const prior = getState();
      if (prior.playerEffects[id]?.has("prophecy")) setProphecyDeadAtNight(previous => ({ ...previous, [id]: nightNumber }));
      setPlayerEffects(previous => { const effects = new Set(previous[id]); effects.delete("enemy"); return { ...previous, [id]: effects }; });
      const death = currentDeath(getState(), id);
      if (death) replaceState(linkDeathConsequence(prior, getState(), [death.id], "death-effect"));
    }
    applyGraveExchanges(newlyDead);
  };

  const endNight = () => {
    if (!roomId || gameCyclePhase !== "night" || cannotChangeRoomLifecycle() || timerTransitionBusy.current) return;
    void runGameCommand(settleEndOfNight, { phase: phaseChange("day", nightNumber) });
  };

  const settleEndOfNight = () => {
    const state = getState();
    if (Object.values(jesterTargetPools(state, players)).some(ids => ids.length)) {
      throw new Error("Complete the Jester action before dawn.");
    }
    if (vigilanteEligible(state) && scriptLinesRef.current.some(line => line.requires.includes("v32") && line.participantIds.length > 0
      && line.key.startsWith(`${state.nightNumber}:`) && !state.completedScriptLineKeys.has(line.key))) {
      throw new Error("Complete or decline the Vigilante action before dawn.");
    }
    // Advancing to Dawn crosses skipped script boundaries, even with no Santa line.
    replaceState(expireSourceEffects(getState(), "turn", nightNumber, ["x01"]));
    attackTriggersRef.current();
    const lang = coerceLanguage(room?.language);
    const newStatuses = { ...getState().playerStatuses };
    const brothersSaved: string[] = [];
    const burnedWolves: string[] = [];

    for (const pid of brotherRescueTargets(getState(), isPlayerPoisoned, abilityRoleAssignments)) {
      replaceState(saveAttacks(getState(), pid, attackSource("l04")));
      newStatuses[pid] = "alive";
      brothersSaved.push(pid);
    }

    // Delayed Tetanus resolves and finalizes at Tribunal entry.

    const currentDeadThisNight = Object.entries(newStatuses)
      .filter(([, status]) => status === "dead-this-night")
      .map(([pid]) => pid);

    // Preserve dusk's prior trigger window; dawn opens a new observation window.
    setCubSecondHunt(false);
    setAstronomerBlocksWerewolvesTonight(false);
    setLastNightDeadPlayerIds([]);
    finalizeRoomDeathsRef.current(currentDeadThisNight);
    const newPermanentlyDead = getState().permanentlyDead;

    // Resolve temporary night markers on day start (Terminar Noite).
    const newEffects = { ...getState().playerEffects };
    for (const [pid, effects] of Object.entries(newEffects)) {
      const cleaned = new Set(effects);
      cleaned.delete("acquitted");
      // 'caught' is a per-night marker — clear at night end
      cleaned.delete("caught");
      cleaned.delete("caught_dog");
      cleaned.delete("alert");
      newEffects[pid] = cleaned;
    }
    afterCommit(phone.close);
    setSaviourLastTarget(null);
    setActorPowerState(state => ({ ...state, saviourLastTarget: null }));
    setDogWolfStates(previous => Object.fromEntries(Object.entries(previous).map(([playerId, state]) => [
      playerId,
      { ...state, powerState: { ...state.powerState, saviourLastTarget: null } },
    ])));
    for (const [key, ids] of [["infoBrothersSaved", brothersSaved], ["infoBornFireWolf", burnedWolves]] as const) {
      for (const id of ids) {
        const player = players.find(candidate => candidate.id === id);
        if (player) afterCommit(() => toast.info(format(getToast(key, lang), { name: player.name })));
      }
    }


    // Temporary Grave Robber markers end at dawn; source effects own protection expiry.
    for (const [pid, effects] of Object.entries(newEffects)) {
      if (effects.has("dug_up") || effects.has("dug_up_dog") || effects.has("dug_up_mime")) {
        const cleaned = new Set(effects);
        cleaned.delete("dug_up");
        cleaned.delete("dug_up_dog");
        cleaned.delete("dug_up_mime");
        newEffects[pid] = cleaned;
      }
    }

    for (const [id, effects] of Object.entries(newEffects)) {
      const cleaned = new Set(effects);
      for (const clothingEffect of WASHERWOMAN_CLOTHES) cleaned.delete(clothingEffect);
      if (clothesPersistentCharredPlayerIds.has(id)) {
        cleaned.add("clothes_charred");
      }
      if (roleAssignments[id] === "a01") cleaned.add("clothes_stained");
      newEffects[id] = cleaned;
    }
    setPlayerEffects(newEffects);
    setClothesBaselineKey("");
    setSpiderCaughtBySource({});

    replaceState(expireSourceEffects(getState(), "dawn", nightNumber));

    setSavedLoverSuicideIds([]);
    setNightTargetedPlayerIds(new Set());

    setMimeCopiedRole(null);
    setMimeMechanicalRole(null);
    setMimeCornerRole(null);
    setMimePowerState({ ...EMPTY_POWER_STATE });


    // Check Criança Selvagem → Pai Adotivo died
    const criancaId = Object.entries(effectiveRoleAssignments).find(([, r]) => r === "l02")?.[0];
    if (criancaId && !newPermanentlyDead.has(criancaId)) {
      const paiAdotivoId = Object.entries(newEffects).find(([, e]) => e.has("adoptive_dad"))?.[0];
      if (paiAdotivoId && newPermanentlyDead.has(paiAdotivoId)) {
        const beforeTransformation = getState();
        // Transform Wild Child into Werewolf
        if (criancaId === actorPlayerId) {
          setActorCopiedRole("e01");
        } else {
          setRoleAssignments((prev) => ({ ...prev, [criancaId]: "e01" }));
          writeRoster([{ id: criancaId, character: "e01" }]);
        }

        const death = currentDeath(getState(), paiAdotivoId);
        if (death) replaceState(linkDeathConsequence(beforeTransformation, getState(), [death.id], "inheritance"));
        afterCommit(() => toast.info(getToast("infoAdoptiveDadDied", (room?.language as Language) || "pt")));
      }
    }

    if (nightNumber >= 2) {
      const unownedDogPlayerIds = dogWolfPlayerIds.filter((dogPlayerId) => (
        !newPermanentlyDead.has(dogPlayerId)
        && !dogWolfStates[dogPlayerId]?.ownerPlayerId
      ));
      for (const dogPlayerId of unownedDogPlayerIds) {
        if (dogPlayerId === actorPlayerId && effectiveActorCopiedRole === "a02") {
          afterCommit(() => { pendingActorDogFallbackLogRef.current = dogPlayerId; });
          setActorCopiedRole("e01");
          setActorCopyNoticeNight(null);
        } else if (roleAssignments[dogPlayerId] === "a02") {
          afterCommit(() => pendingRoleChangeSourcesRef.current.set(dogPlayerId, {
            sourcePlayerId: dogPlayerId,
            sourceRole: "a02",
          }));
          setRoleAssignments((previous) => ({ ...previous, [dogPlayerId]: "e01" }));

          writeRoster([{ id: dogPlayerId, character: "e01" }]);

        }
      }
    }

    afterCommit(() => toast.success(format(getToast("okNightEnded", (room?.language as Language) || "pt"), { n: nightNumber })));
    const expiredCollectors = new Set(Object.entries(getState().collectorCopies).filter(([, c]) => c.expiresAfterNight <= nightNumber).map(([id]) => id));
    setCollectorCopies(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => !expiredCollectors.has(id))));
    setDogWolfStates(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => !expiredCollectors.has(id))));
    setCompletedScriptLineKeys(new Set());
    setCompletedScriptLineActors({});
    setUsedNightPowerKeys(new Set());
    setScriptActionLineKeys(new Set());
    setColossusUsedPlayerIds(new Set());
    setColossusNightSeed(Math.random());
    setPackHuntTargets([]);
    setWerewolfDeathFlags({});
    afterCommit(() => setScriptAutoComplete({ role: null, sourcePlayerIds: [], version: 0 }));
    setGameCyclePhase("day");
    setDayPhase("day");
    replaceState(clearJesterVotes(projectSourceEffects({ ...getState(), butlerNight: createButlerNightState() })));
  };

  const startTribunal = () => {
    if (gameCyclePhase !== "day" || dayPhase !== "day" || cannotChangeRoomLifecycle() || timerTransitionBusy.current) return;
    void runGameCommand(() => {
      // Finalize day victims before resolving delayed attacks supported by their deaths.
      // Each pass may expose a dependent death (for example a Lover or another Knight).
      for (let pass = 0; pass <= players.length; pass++) {
        attackTriggersRef.current();
        const pending = Object.entries(getState().playerStatuses).filter(([, status]) => status === "dead-this-night").map(([id]) => id);
        finalizeRoomDeathsRef.current(pending);
        applyTribunalEffects();
        if (!Object.values(getState().playerStatuses).includes("dead-this-night")) break;
      }
      setDayPhase("tribunal");
    }, { phase: phaseChange("tribunal", nightNumber) });
  };

  const applyTribunalEffects = () => replaceState(resolveTetanus(getState()));

  const startNextNight = () => {
    if (!roomId || gameCyclePhase !== "day" || cannotChangeRoomLifecycle() || timerTransitionBusy.current) return;
    void runGameCommand(settleNextNight, { phase: phaseChange("night", nightNumber + 1) });
  };

  const settleNextNight = () => {
    attackTriggersRef.current();
    const newlyDead = Object.entries(getState().playerStatuses).filter(([, status]) => status === "dead-this-night").map(([id]) => id);
    finalizeRoomDeathsRef.current(newlyDead);
    replaceState(resolveAngelReturns(getState(), nightNumber + 1));
    const newPermanentlyDead = getState().permanentlyDead;
    afterCommit(phone.close);
    setSavedLoverSuicideIds([]);
    setDayKilledPlayerIds([]);

    if (actorPlayerId && actorIdolPlayerId) replaceState(inheritActorAfterDeath(getState(), actorPlayerId, actorIdolPlayerId, effectiveRoleAssignments));
    const beforeInheritance = getState();
    const dogStatesForNight = getState().dogWolfStates;
    const advancedDogStates = { ...dogStatesForNight };
    let dogStateChanged = dogStatesForNight !== dogWolfStates;
    for (const [dogPlayerId, state] of Object.entries(dogStatesForNight)) {
      if (getState().playerEffects[dogPlayerId]?.has("coal") || newPermanentlyDead.has(dogPlayerId)) continue;
      const advanced = advanceDogWolfStateForNight(
        state,
        roleAssignments,
        newPermanentlyDead,
        drunkardReplacementRole,
      );
      if (advanced === state) continue;
      advancedDogStates[dogPlayerId] = advanced;
      dogStateChanged = true;
    }
    if (dogStateChanged) setDogWolfStates(advancedDogStates);
    const inheritanceDeaths = [actorIdolPlayerId, ...Object.values(dogStatesForNight).map(dog => dog.actorIdolPlayerId)]
      .flatMap(id => { const death = id ? currentDeath(getState(), id) : null; return death ? [death.id] : []; });
    replaceState(linkDeathConsequence(beforeInheritance, getState(), [...new Set(inheritanceDeaths)], "inheritance"));

    replaceState(expireSourceEffects(getState(), "night", nightNumber + 1));
    setVillageElderLastTarget(null);

    setCompletedScriptLineKeys(new Set());
    setCompletedScriptLineActors({});
    setUsedNightPowerKeys(new Set());
    setScriptActionLineKeys(new Set());
    setColossusUsedPlayerIds(new Set());
    setColossusNightSeed(Math.random());
    setPackHuntTargets([]);
    setWerewolfDeathFlags({});
    afterCommit(() => setScriptAutoComplete({ role: null, sourcePlayerIds: [], version: 0 }));
    setGameCyclePhase("night");
    setNightNumber((n) => n + 1);
    setNightTargetedPlayerIds(new Set());

    setMimeCopiedRole(null);
    setMimeMechanicalRole(null);
    setMimeCornerRole(null);
    setMimePowerState({ ...EMPTY_POWER_STATE });

  };

  // Helper: pick a random player matching a predicate (excluding source if provided)
  const pickRandomPlayer = useCallback((predicate: (p: Player) => boolean, excludeId?: string): Player | null => {
    const candidates = players.filter((p) => p.id !== excludeId && p.seat_position !== null && predicate(p));
    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }, [players]);

  // Helper: get role player id by role
  const getRolePlayerId = useCallback((role: RoleId): string | null => {
    const rolePlayers = Object.entries(effectiveRoleAssignments).filter(([, assignedRole]) => assignedRole === role);
    return rolePlayers.find(([playerId]) => !permanentlyDead.has(playerId) && playerStatuses[playerId] !== "dead")?.[0]
      ?? rolePlayers[0]?.[0]
      ?? null;
  }, [effectiveRoleAssignments, permanentlyDead, playerStatuses]);

  const getSourceRole = useCallback((source: string | null | undefined): RoleId | null => {
    if (!source) return null;
    if (source === "s01-suicide") return "s01";
    if (source === "t02-suicide") return "t02";
    if (source === "soldier") return "v09";
    if (isRoleId(source)) return source;
    return null;
  }, []);

  const getPlayerLogSnapshot = useCallback((playerId: string): GameLogPlayerSnapshot | null => {
    const player = players.find((p) => p.id === playerId);
    if (!player) return null;
    return gmLogSnapshot(getState(), player, players);
  }, [getState, players]);

  const getActorSnapshotForRole = useCallback((role: RoleId | null | undefined) => {
    if (!role) return null;
    const playerId = role === "a04" ? actorPlayerId : getRolePlayerId(role);
    return playerId ? getPlayerLogSnapshot(playerId) : null;
  }, [actorPlayerId, getPlayerLogSnapshot, getRolePlayerId]);

  const recordGameEvent = useCallback((event: Omit<GameLogEvent, "id" | "createdAt" | "phase" | "phaseNumber"> & {
    phase?: GameLogPhase;
    phaseNumber?: number;
  }) => {
    const createdAt = Date.now();
    const effectivePhase: GameLogPhase = event.phase ?? (gameCyclePhase === "day" ? dayPhase : gameCyclePhase);
    const nextEvent: GameLogEvent = {
      id: `${createdAt}-${Math.random().toString(36).slice(2, 9)}`,
      createdAt,
      phase: effectivePhase,
      phaseNumber: event.phaseNumber ?? nightNumber,
      ...event,
    };
    setGameLogEvents((prev) => [...prev, nextEvent].slice(-MAX_GAME_LOG_EVENTS));
  }, [dayPhase, gameCyclePhase, nightNumber, setGameLogEvents]);

  const recordTravellerPowerEvent = useCallback((
    role: "t02" | "t03" | "t04" | "t05",
    actorPlayerId: string,
    targetPlayerIds: string[],
    detail: string,
  ) => {
    if (!players.some((player) => player.id === actorPlayerId && player.is_traveller)) return;
    const actor = getPlayerLogSnapshot(actorPlayerId);
    if (!actor) return;
    const targets = targetPlayerIds
      .map((playerId) => getPlayerLogSnapshot(playerId))
      .filter((snapshot): snapshot is GameLogPlayerSnapshot => !!snapshot);
    recordGameEvent({
      action: "traveller_power",
      actor,
      actorRole: role,
      target: targets[0] ?? null,
      secondaryTarget: targets[1] ?? null,
      participants: Array.from(new Set([actorPlayerId, ...targetPlayerIds])),
      detail,
    });
  }, [getPlayerLogSnapshot, players, recordGameEvent]);

  const getCoupledActionPlayerIds = useCallback((
    role: RoleId,
    sourcePlayerId?: string | null,
  ): string[] => {
    const sourceId = sourcePlayerId ?? getRolePlayerId(role);
    if (!sourceId) return [];
    const playerIds = new Set<string>([sourceId]);
    if (role === "e01") {
      for (const dogPlayerId of activeDogWolfPlayerIds) {
        if (WEREWOLF_ROLES.includes(abilityRoleAssignments[dogPlayerId])) playerIds.add(dogPlayerId);
      }
    }
    return Array.from(playerIds);
  }, [abilityRoleAssignments, activeDogWolfPlayerIds, getRolePlayerId]);

  const markScriptRoleAction = useCallback((
    role: RoleId,
    sourcePlayerId?: string | null,
    explicitPlayerIds?: string[],
  ) => {
    const sourcePlayerIds = explicitPlayerIds ?? getCoupledActionPlayerIds(role, sourcePlayerId);
    // Capture completed participants before a use is spent or a copied role changes
    // and removes its line from the next render.
    if (gameCyclePhase === "night") {
      scriptLinesRef.current.filter((line) => line.requires.includes(role)
        && (sourcePlayerIds.length === 0 || (line.sourcePlayerId ? sourcePlayerIds.includes(line.sourcePlayerId)
          : line.participantIds.some((id) => sourcePlayerIds.includes(id)))))
        .forEach((line) => completeScriptLineRef.current(line.key, true, line.progressOrder, line.participantIds, true));
    }
    afterCommit(() => setScriptAutoComplete((current) => ({ role, sourcePlayerIds, version: current.version + 1 })));
  }, [afterCommit, gameCyclePhase, getCoupledActionPlayerIds]);

  const recordSpiderCatch = useCallback((targetPlayerId: string, sourcePlayerId: string | null | undefined) => {
    if (!sourcePlayerId || sourcePlayerId === targetPlayerId) return;
    const state = getState();
    const sourceRole = abilityRoleAssignments[sourcePlayerId];
    if (sourceRole && WEB_IMMUNE_ROLES.includes(sourceRole)) return;
    const targetEffects = state.playerEffects[targetPlayerId];
    if (!targetEffects?.has("webbed") && !targetEffects?.has("webbed_dog")) return;
    const matchingSpiderIds = Object.entries(state.sourcedEffectTargets)
      .filter(([, targets]) => targets.webbed === targetPlayerId || targets.webbed_dog === targetPlayerId)
      .map(([spiderPlayerId]) => spiderPlayerId);
    const spiderPlayerIds = matchingSpiderIds.length > 0
      ? matchingSpiderIds
      : Object.entries(abilityRoleAssignments)
        .filter(([, role]) => role === "v23")
        .map(([spiderPlayerId]) => spiderPlayerId);
    for (const spiderId of spiderPlayerIds) replaceState(applySourceEffect(getState(), {
      source: effectSource(getState(), spiderId, "v23"), targetId: sourcePlayerId,
      effect: state.dogWolfStates[sourcePlayerId] ? "caught_dog" : "caught",
    }));
  }, [abilityRoleAssignments, getState, replaceState]);

  const setNightRoleUse = useCallback((role: RoleId, sourcePlayerId: string | null | undefined, used: boolean, useIndex = 0) => {
    const actorId = sourcePlayerId ?? getRolePlayerId(role);
    if (!actorId) return;
    if (used && (gameCyclePhase !== "night" || !scriptLinesRef.current.some((line) => (
      line.countsAsAction && line.requires.includes(role) && line.participantIds.includes(actorId)
    )))) return;
    const key = nightPowerUseKey(nightNumber, role, actorId, useIndex);
    setUsedNightPowerKeys((previous) => {
      if (previous.has(key) === used) return previous;
      const next = new Set(previous);
      if (used) next.add(key);
      else next.delete(key);
      return next;
    });
  }, [gameCyclePhase, getRolePlayerId, nightNumber, setUsedNightPowerKeys]);

  const toggleTravellerPowerUsed = useCallback((playerId: string) => {
    if (getState().playerEffects[playerId]?.has("coal") || abilityRoleAssignments[playerId] === "t01" && !tribunalEligibility(getState(), players).canUseParticipationPower(playerId)) return;
    setUsedTravellerPowerIds((previous) => {
      const next = new Set(previous);
      if (next.has(playerId)) next.delete(playerId);
      else next.add(playerId);
      return next;
    });
  }, [getState, players, abilityRoleAssignments, setUsedTravellerPowerIds]);

  useEffect(() => {
    const replacementRole = pendingDrunkardSetupLogRef.current;
    if (!replacementRole || !drunkardPlayerId || !gmSnapshotLoaded || room?.status !== "playing") return;
    const drunkardSnapshot = getPlayerLogSnapshot(drunkardPlayerId);
    if (!drunkardSnapshot) return;

    pendingDrunkardSetupLogRef.current = null;
    const language = room?.language ?? "pt";
    recordGameEvent({
      action: "role_change",
      phase: "setup",
      phaseNumber: 0,
      actor: drunkardSnapshot,
      actorRole: "a01",
      target: { ...drunkardSnapshot, role: replacementRole },
      detail: `${getRoleLabel("a01", language)} -> ${getRoleLabel(replacementRole, language)}`,
    });
  }, [drunkardPlayerId, getPlayerLogSnapshot, gmSnapshotLoaded, recordGameEvent, room?.language, room?.status]);

  useEffect(() => {
    const playerId = pendingActorDogFallbackLogRef.current;
    if (!playerId || effectiveActorCopiedRole !== "e01" || !gmSnapshotLoaded || room?.status !== "playing") return;
    const snapshot = getPlayerLogSnapshot(playerId);
    if (!snapshot) return;
    pendingActorDogFallbackLogRef.current = null;
    const language = room?.language ?? "pt";
    recordGameEvent({
      action: "role_change",
      actor: { ...snapshot, role: "a02" },
      actorRole: "a02",
      target: { ...snapshot, role: "e01" },
      detail: `${getRoleLabel("a02", language)} -> ${getRoleLabel("e01", language)}`,
    });
  }, [effectiveActorCopiedRole, getPlayerLogSnapshot, gmSnapshotLoaded, recordGameEvent, room?.language, room?.status]);

  useEffect(() => {
    const cloneEffects = (effects: Record<string, Set<StatusEffect>>) => (
      Object.fromEntries(Object.entries(effects).map(([playerId, values]) => [playerId, new Set(values)]))
    );
    const currentState = {
      playerStatuses: { ...playerStatuses },
      permanentlyDead: new Set(permanentlyDead),
      poisonedPlayerIds: new Set(poisonedPlayerIds),
      illusionPlayerIds: new Set(illusionPlayerIds),
      playerEffects: cloneEffects(playerEffects),
      roleAssignments: { ...roleAssignments },
      gameCyclePhase,
      dayPhase,
      nightNumber,
    };
    const shouldLog = gmSnapshotLoaded && room?.status === "playing" && rolesAssigned;
    if (!shouldLog) {
      previousGameLogStateRef.current = currentState;
      gameLogDiffReadyRef.current = false;
      suppressedPoisonLogAddsRef.current.clear();
      pendingGameActionLogSourcesRef.current.clear();
      return;
    }

    const previousState = previousGameLogStateRef.current;
    if (!gameLogDiffReadyRef.current || !previousState) {
      previousGameLogStateRef.current = currentState;
      gameLogDiffReadyRef.current = true;
      suppressedPoisonLogAddsRef.current.clear();
      suppressedEffectLogAddsRef.current.clear();
      // Recovery opens the existing section; it does not create another phase event.
      return;
    }

    const actorForRole = (role: RoleId | null | undefined) => getActorSnapshotForRole(role);
    const actorForTransition = (key: string, role: RoleId | null | undefined) => {
      const sourcePlayerId = pendingGameActionLogSourcesRef.current.get(key);
      pendingGameActionLogSourcesRef.current.delete(key);
      return sourcePlayerId ? getPlayerLogSnapshot(sourcePlayerId) : actorForRole(role);
    };
    const previousEffectivePhase: GameLogPhase = previousState.gameCyclePhase === "day" ? previousState.dayPhase : previousState.gameCyclePhase;
    const currentEffectivePhase: GameLogPhase = gameCyclePhase === "day" ? dayPhase : gameCyclePhase;
    const playerIds = new Set<string>([
      ...players.map((player) => player.id),
      ...Object.keys(previousState.playerStatuses),
      ...Object.keys(playerStatuses),
      ...Array.from(previousState.permanentlyDead),
      ...Array.from(permanentlyDead),
      ...Object.keys(previousState.playerEffects),
      ...Object.keys(playerEffects),
      ...Object.keys(previousState.roleAssignments),
      ...Object.keys(roleAssignments),
    ]);

    if (previousEffectivePhase !== currentEffectivePhase || previousState.nightNumber !== nightNumber) {
      // Structural marker for an empty/compact section in the log; it is not rendered as an event row.
      recordGameEvent({
        action: "phase",
        phase: currentEffectivePhase,
        phaseNumber: nightNumber,
      });
    }

    for (const playerId of playerIds) {
      const previousStatus = previousState.playerStatuses[playerId] ?? (previousState.permanentlyDead.has(playerId) ? "dead" : "alive");
      const currentStatus = playerStatuses[playerId] ?? (permanentlyDead.has(playerId) ? "dead" : "alive");

      if (previousStatus !== currentStatus && !suppressedStatusLogAddsRef.current.delete(playerId)) {
        if (currentStatus === "dead-this-night") {
          const source = killSources[playerId] ?? "manual";
          const sourceRole = source === "executado" || source === "manual" ? null : getSourceRole(source);
          const sourcePlayerId = killSourcePlayerIds[playerId];
          recordGameEvent({
            action: source === "executado" ? "execute" : "kill",
            actor: sourcePlayerId ? getPlayerLogSnapshot(sourcePlayerId) : actorForRole(sourceRole),
            actorRole: sourceRole,
            target: getPlayerLogSnapshot(playerId),
            source,
          });
        } else if (currentStatus === "alive" && (previousStatus === "dead" || previousStatus === "dead-this-night" || previousState.permanentlyDead.has(playerId))) {
          const pendingSourcePlayerId = pendingGameActionLogSourcesRef.current.get(`resurrect:${playerId}`);
          const sourceRole: RoleId | null = pendingSourcePlayerId
            ? abilityRoleAssignments[pendingSourcePlayerId] ?? null
            : previousState.permanentlyDead.has(playerId)
            ? "v18"
            : "e03";
          recordGameEvent({
            action: "resurrect",
            actor: actorForTransition(`resurrect:${playerId}`, sourceRole),
            actorRole: sourceRole,
            target: getPlayerLogSnapshot(playerId),
          });
        }
      }

      const previousEffects = previousState.playerEffects[playerId] || new Set<StatusEffect>();
      const currentEffects = playerEffects[playerId] || new Set<StatusEffect>();
      for (const effect of currentEffects) {
        if (isObservationEffect(effect) || previousEffects.has(effect) || gmGameState.sourceEffects.applications.some(a => a.targetId === playerId && a.effect === effect)) continue;
        const transitionKey = `effect:${playerId}:${effect}`;
        if (suppressedEffectLogAddsRef.current.delete(`${playerId}:${effect}`)) {
          pendingGameActionLogSourcesRef.current.delete(transitionKey);
          continue;
        }
        const sourceRole = EFFECT_SOURCE_ROLES[effect] ?? null;
        recordGameEvent({
          action: "effect_add",
          actor: actorForTransition(transitionKey, sourceRole),
          actorRole: sourceRole,
          target: getPlayerLogSnapshot(playerId),
          effect,
        });
      }
      const previousRole = previousState.roleAssignments[playerId];
      const currentRole = roleAssignments[playerId];
      if (previousRole && currentRole && previousRole !== currentRole && !suppressedRoleLogIdsRef.current.delete(playerId)) {
        const pendingSource = pendingRoleChangeSourcesRef.current.get(playerId);
        pendingRoleChangeSourcesRef.current.delete(playerId);
        const sourceRole = pendingSource?.sourceRole
          ?? (previousRole === "a05" || currentRole === "a05" ? "a05" : null);
        const sourceSnapshot = pendingSource
          ? getPlayerLogSnapshot(pendingSource.sourcePlayerId)
          : actorForRole(sourceRole);
        const language = room?.language ?? "pt";
        recordGameEvent({
          action: "role_change",
          actor: sourceSnapshot && pendingSource ? { ...sourceSnapshot, role: pendingSource.sourceRole } : sourceSnapshot,
          actorRole: sourceRole,
          target: getPlayerLogSnapshot(playerId),
          detail: `${getRoleLabel(previousRole, language)} -> ${getRoleLabel(currentRole, language)}`,
        });
      }
    }

    previousGameLogStateRef.current = currentState;
  }, [
    gmGameState.sourceEffects,
    gmSnapshotLoaded,
    room?.status,
    rolesAssigned,
    playerStatuses,
    permanentlyDead,
    poisonedPlayerIds,
    illusionPlayerIds,
    playerEffects,
    roleAssignments,
    abilityRoleAssignments,
    gameCyclePhase,
    dayPhase,
    nightNumber,
    killSources,
    killSourcePlayerIds,
    players,
    room?.language,
    getActorSnapshotForRole,
    getPlayerLogSnapshot,
    getSourceRole,
    recordGameEvent,
  ]);

  const clearEffectsFromDeadSources = useCallback((progressOrder: number) => {
    const passed = (Object.keys(ROLES) as RoleId[]).filter(role => getScriptOrderIndex(role) <= progressOrder);
    const operation = () => replaceState(expireSourceEffects(getState(), "turn", getState().nightNumber, passed));
    if (planning()) operation(); else attackCommandRef.current(operation, `expiry:${nightNumber}:${progressOrder}`);
  }, [getState, nightNumber, planning, replaceState]);

  const handleScriptLineCompleted = useCallback((key: string, completed: boolean, progressOrder: number | null = null, participantIds: string[] = [], acted = false) => {
    if (completed && !completedScriptLineKeys.has(key) && scriptLinesRef.current.find((line) => line.key === key)?.requires.includes("v28")) {
      const actorId = participantIds.find((id) => abilityRoleAssignments[id] === "v28") ?? participantIds[0];
      recordGameEvent({ action: "role_action", actor: actorId ? getPlayerLogSnapshot(actorId) : null,
        actorRole: "v28", detail: getTranslation((room?.language as Language) || "pt").ui.gameLog.swanCount });
    }
    setCompletedScriptLineKeys((prev) => {
      const next = new Set(prev);
      if (completed) next.add(key);
      else next.delete(key);
      return next;
    });
    if (completed && acted && participantIds.length > 0) {
      setCompletedScriptLineActors((prev) => ({ ...prev, [key]: [...new Set([...(prev[key] ?? []), ...participantIds])] }));
    }
    replaceState(reconcileButlerNight(getState(), getState(), players));
    if (completed && progressOrder !== null) {
      clearEffectsFromDeadSources(progressOrder);
      const nextOrder = scriptLinesRef.current.filter(line => line.progressOrder !== null && line.progressOrder > progressOrder)
        .reduce((order, line) => Math.min(order, line.progressOrder!), Infinity);
      if (progressOrder >= getScriptOrderIndex("x01") || nextOrder >= getScriptOrderIndex("x01")) {
        const expire = () => replaceState(expireSourceEffects(getState(), "turn", getState().nightNumber, ["x01"]));
        if (planning()) expire(); else attackCommandRef.current(expire, `santa-boundary:${nightNumber}`);
      }
    }
  }, [getState, nightNumber, planning, players, replaceState, abilityRoleAssignments, clearEffectsFromDeadSources, completedScriptLineKeys, getPlayerLogSnapshot, recordGameEvent, room?.language, setCompletedScriptLineActors, setCompletedScriptLineKeys]);
  completeScriptLineRef.current = handleScriptLineCompleted;

  const toggleProtection = useCallback((id: string | null, role: "s01" | "m01", idx: number) => {
    if (!id) return;
    void runGameCommand(() => stageProtectionUse(id, role, idx),
      {}, `protection-use:${id}:${role}:${idx}`);
  }, [stageProtectionUse, runGameCommand]);
  const handleBigBadWolfChargeToggle = (idx: number) => toggleProtection(getRolePlayerId("m01"), "m01", idx);
  const handleCupidChargeToggle = (idx: number) => toggleProtection(getRolePlayerId("s01"), "s01", idx);

  const handleActorPowerStateChange = useCallback((next: PowerState) => {
    if (!actorPlayerId) return;
    handleIndependentPowerStateChange(actorPlayerId, next);
  }, [actorPlayerId, handleIndependentPowerStateChange]);

  const handleScriptRolesVisible = useCallback((visibleRoles: RoleId[]) => {
    const visible = new Set(visibleRoles);
    const sources = Object.entries(abilityRoleAssignments).filter(([id, role]) => role === "f02" && !permanentlyDead.has(id));
    const additions = sources.flatMap(([source]) => Object.entries(abilityRoleAssignments).filter(([id, role]) => id !== drunkardPlayerId && (visible.has(role) || id === actorPlayerId && visible.has("a04"))
      && !hasSharedSpyHistory(getState(), source, id)).map(([target]) => ({ source, target })));
    if (!additions.length) return;
    void runGameCommand(() => {
      for (const { source, target } of additions) replaceState(applySourceEffect(getState(), { source: effectSource(getState(), source, "f02"), targetId: target, effect: "spied_on" }));
    }, {}, `spy-visible:${additions.map(a => `${a.source}:${a.target}`).join(",")}`);
  }, [abilityRoleAssignments, actorPlayerId, drunkardPlayerId, getState, permanentlyDead, replaceState, runGameCommand]);

  // Retention belongs to the converted target's acquired power, independently.
  const powerlessPlayerIds = useMemo(() => {
    const ids = new Set(Object.keys(abilityRoleAssignments).filter(id => conversionDisablesPower(gmGameState, id, abilityRoleAssignments[id])));
    for (const [id, role] of Object.entries(abilityRoleAssignments)) {
      if (role === "v26" && (independentPowerStates[id]?.monkeyDisabled ?? monkeyDisabled) || gmGameState.playerEffects[id]?.has("coal")) ids.add(id);
    }
    return ids;
  }, [gmGameState, abilityRoleAssignments, independentPowerStates, monkeyDisabled]);
  const toggleConversionRetention = useCallback((playerId: string) => {
    void runGameCommand(() => {
      const state = getState();
      replaceState(setConversionRetention(state, playerId, !conversionFor(state, playerId)?.keepsPower));
    }, {}, `conversion-retention:${playerId}`);
  }, [runGameCommand, getState, replaceState]);

  const applySourcedEffect = useCallback((sourcePlayerId: string | null | undefined, targetPlayerId: string, effect: StatusEffect, selectedTargetId = targetPlayerId) => {
    if (!sourcePlayerId) return;
    const role = abilityRoleAssignments[sourcePlayerId];
    if (!role) return;
    replaceState(applySourceEffect(getState(), { source: effectSource(getState(), sourcePlayerId, role), targetId: targetPlayerId, selectedTargetId, effect }));
  }, [abilityRoleAssignments, getState, replaceState]);

  // Handle drag-drop actions (both list and circle)
  const actedTonightPlayerIds = useMemo(() => observedActors(gmGameState), [gmGameState]);
  const colossusAttackedPlayerIds = useMemo(() => replayAttacks(gmGameState.gameplay.attacks).successful
    .filter(a => a.attackKind === "group-hunt" && abilityRoleAssignments[a.targetId] === "v27" && !permanentlyDead.has(a.targetId))
    .map(a => a.targetId), [gmGameState.gameplay.attacks, abilityRoleAssignments, permanentlyDead]);
  const colossusReadyPlayerIds = useMemo(() => new Set(players.filter((player) => (
    room?.status === "playing" && gameCyclePhase === "night" && canColossusRetaliate({
      abilityRole: abilityRoleAssignments[player.id], redX: playerStatuses[player.id] === "dead-this-night",
      dead: permanentlyDead.has(player.id) || playerStatuses[player.id] === "dead",
      powerless: powerlessPlayerIds.has(player.id), attackedByWerewolves: colossusAttackedPlayerIds.includes(player.id),
      used: colossusUsedPlayerIds.has(player.id), host: !!playerEffects[player.id]?.has("host"), burned: !!playerEffects[player.id]?.has("burned"),
    })
  )).map((player) => player.id)), [players, room?.status, gameCyclePhase, abilityRoleAssignments, playerStatuses, permanentlyDead, powerlessPlayerIds, colossusAttackedPlayerIds, colossusUsedPlayerIds, playerEffects]);

  const logCubHunt = useCallback((targetId: string) => {
    const state = getState();
    const attack = [...state.gameplay.attacks.events].reverse().find(e => e.kind === "attack" && e.attackKind === "group-hunt" && e.targetId === targetId);
    if (!attack) return;
    const deathIds = state.gameplay.deaths.records.filter(d => d.finalized && !d.revoked && d.ability === "m08" && state.lastNightDeadPlayerIds.includes(d.playerId)).map(d => d.id);
    replaceState({ ...state, gameplay: { ...state.gameplay, attacks: { ...state.gameplay.attacks,
      events: state.gameplay.attacks.events.map(e => e.id === attack.id ? { ...e, deathIds } : e) } } });
    recordGameEvent({ actionId: attack.id, action: "role_action", actorRole: "e01", target: getPlayerLogSnapshot(targetId),
      detail: getTranslation(coerceLanguage(room?.language)).ui.gameLog.cubSecondHunt });
  }, [getState, replaceState, getPlayerLogSnapshot, recordGameEvent, room?.language]);

  const beginBoneCollectorCopy = useCallback((targetPlayerId: string, collectorId: string) => {
    if (collectorCopies[collectorId] || usedTravellerPowerIds.has(collectorId)) return false;
    if (!permanentlyDead.has(targetPlayerId) || targetPlayerId === collectorId) return false;
    const targetRole = targetPlayerId === actorPlayerId && effectiveActorCopiedRole
      ? effectiveActorCopiedRole
      : effectiveRoleAssignments[targetPlayerId];
    if (!isCopyableRole(targetRole)) return false;
    const beforeCopy = getState();
    replaceState(collectDeadPower(beforeCopy, collectorId, targetPlayerId, targetRole));
    if (getState() === beforeCopy) return false;
    if (washerwomanInGame) {
      replaceState(applySourceEffect(getState(), {
        source: effectSource(getState(), collectorId, "t05"),
        targetId: collectorId,
        effect: "clothes_stained",
        expires: { boundary: "dawn", night: gameCyclePhase === "night" ? nightNumber : nightNumber + 1, role: "t05" },
        observations: [{ playerId: collectorId, effect: "clothes_stained" }],
      }));
    }
    replaceState(sealSelection(beforeCopy, getState(), "role-t05", collectorId, targetPlayerId, getPlayerLogSnapshot));
    return true;
  }, [getState, replaceState, actorPlayerId, collectorCopies, effectiveActorCopiedRole, effectiveRoleAssignments, permanentlyDead, usedTravellerPowerIds, getPlayerLogSnapshot, washerwomanInGame, gameCyclePhase, nightNumber]);

  const resolveDragAction = useCallback((
    action: string,
    targetPlayerId: string,
    sourcePlayerId?: string | null,
    meta: { fromScriptLine?: boolean; scriptConditionKey?: string | null; preserveSpiderFreeWebChange?: boolean; fromPhone?: boolean; requestId?: string } = {},
  ) => {
    if (action === "role-x01") {
      if (sourcePlayerId) santaDragRef.current(sourcePlayerId, targetPlayerId);
      return;
    }
    if (action === "role-v26") {
      if (sourcePlayerId && meta.fromScriptLine) monkeyDragRef.current(sourcePlayerId, targetPlayerId);
      return;
    }
    // Any action aimed at a webbed player tags its source for the Spider Tamer.
    const applyCaughtIfWebbed = () => recordSpiderCatch(targetPlayerId, sourcePlayerId);
    if (action === "__catch__") {
      applyCaughtIfWebbed();
      return;
    }
    const roleAction = action.startsWith("role-") ? action.slice("role-".length) : null;
    const actionRole: RoleId | null = action === "poison"
      ? "e02"
      : action === "kill"
      ? "e01"
      : action === "shaman"
      ? "e03"
      : action === "illusion"
      ? "m11"
      : isRoleId(roleAction)
      ? roleAction
      : null;
    if (actionRole === "v18" && !abilityGhosts.some(p => p.id === targetPlayerId)) return;
    if (actionRole === "t09" && targetPlayerId && !abilityGhosts.some(p => p.id === targetPlayerId)) return;
    if ((actionRole === "e02" || actionRole === "v24")
      && (getState().permanentlyDead.has(targetPlayerId) || getState().playerStatuses[targetPlayerId] === "dead")) return;
    const recordGMNightAttempt = (role: RoleId, sourceId: string | null | undefined) => {
      if (!meta.fromPhone) markScriptRoleAction(role, sourceId);
    };
    const sourceIsMime = !!sourcePlayerId && sourcePlayerId === mimePlayerId && !!mimeMechanicalRole;
    const sourceIsMimeCopying = (role: RoleId) => sourceIsMime && mimeMechanicalRole === role;
    if (actionRole === "m09" && sourcePlayerId) {
      if (!meta.fromPhone && !meta.fromScriptLine) {
        handlePlayerStatusChange(targetPlayerId, "dead-this-night", "m09", sourcePlayerId, { kind: "individual", mechanicalRole: "m09" });
        return;
      }
      const plan = planJesterAssassination(getState(), sourcePlayerId, targetPlayerId, meta.requestId ?? createRandomId(), players);
      if (!plan) return;
      replaceState(plan.state);
      const killId = plan.targetId;
      if (killId) {
        recordSpiderCatch(killId, sourcePlayerId);
        handlePlayerStatusChange(killId, "dead-this-night", "m09", sourcePlayerId,
          { kind: "individual", mechanicalRole: "m09", selectedTargetId: targetPlayerId, deathIds: [plan.deathId] });
      }
      if (!meta.fromPhone) markScriptRoleAction("m09", sourcePlayerId);
      return;
    }
    if (sourcePlayerId && getState().playerEffects[sourcePlayerId]?.has("coal")) return;
    if (gameCyclePhase === "night" && sourcePlayerId && playerEffects[sourcePlayerId]?.has("cursed")) return;
    if (action === "kill") {
      if (!sourcePlayerId && astronomerBlocksWerewolvesTonight) return;
      if (!sourcePlayerId) {
        if (meta.scriptConditionKey === "cubSecondHunt" && packHuntTargets.includes(targetPlayerId)) return;
        setPackHuntTargets(previous => previous.includes(targetPlayerId) ? previous : [...previous, targetPlayerId]);
      }
      const isPackHunt = !sourceIsMime && !(sourcePlayerId && dogWolfStates[sourcePlayerId]);
      const groupHuntCatchSourceId = isPackHunt ? (() => {
        if (sourcePlayerId) return sourcePlayerId;
        const livingPack = Object.entries(abilityRoleAssignments).filter(([id, role]) =>
          id !== targetPlayerId
          && !getState().permanentlyDead.has(id)
          && (WEREWOLF_ROLES.includes(role) || !!getState().playerEffects[id]?.has("werewolf_turned")));
        return livingPack.find(([, role]) => role === "e01")?.[0]
          ?? livingPack.find(([, role]) => role === "m10")?.[0]
          ?? livingPack[0]?.[0]
          ?? null;
      })() : sourcePlayerId;
      const blocked = sourceIsMime
        ? isPlayerActingPoisoned(sourcePlayerId)
        : sourcePlayerId && dogWolfStates[sourcePlayerId]
        ? isPlayerActingPoisoned(sourcePlayerId)
        : werewolfPackPoisoned;
      if (blocked) {
        if (isPackHunt) recordSpiderCatch(targetPlayerId, groupHuntCatchSourceId);
        handlePlayerStatusChange(targetPlayerId, "dead-this-night", "e01", sourcePlayerId, { kind: "group-hunt", blocked: true });
        if (meta.scriptConditionKey === "cubSecondHunt") logCubHunt(targetPlayerId);
        recordGMNightAttempt("e01", sourcePlayerId);
        toast.warning(getToast("warnWolvesPoisoned", (room?.language as Language) || "pt"));
        return;
      }
      if (isPackHunt) recordSpiderCatch(targetPlayerId, groupHuntCatchSourceId);
    }
    const independentPowerState = sourcePlayerId
      ? independentPowerStates[sourcePlayerId] ?? getStoredDogWolfFallbackState(sourcePlayerId)?.powerState
      : undefined;
    const updateIndependentPowerState = (powerState: PowerState) => {
      if (sourcePlayerId) handleIndependentPowerStateChange(sourcePlayerId, powerState);
    };
    const publicSourceRole = sourcePlayerId
      ? sourceIsMime
        ? "a03"
        : roleAssignments[sourcePlayerId] ?? actionRole
      : actionRole;
    if (actionRole === "t11") {
      if (sourcePlayerId) handlePlayerStatusChange(targetPlayerId, "dead-this-night", "t11", sourcePlayerId);
      return;
    }
    if (actionRole === "v32") {
      const state = getState();
      if (!sourcePlayerId || !vigilanteEligible(state) || vigilanteCompleted(state, sourcePlayerId)) return;
      const killId = resolveVigilanteTarget(players.map(player => ({ ...player,
        dead: state.permanentlyDead.has(player.id) || state.playerStatuses[player.id] === "dead",
      })), sourcePlayerId, targetPlayerId, isPlayerActingPoisoned(sourcePlayerId));
      if (killId) {
        recordSpiderCatch(killId, sourcePlayerId);
        handlePlayerStatusChange(killId, "dead-this-night", publicSourceRole ?? "v32", sourcePlayerId,
          { kind: "individual", mechanicalRole: "v32", selectedTargetId: targetPlayerId });
      }
      if (!meta.fromPhone) markScriptRoleAction("v32", sourcePlayerId);
      return;
    }
    const originalParanoidId = actionRole === "v10" && !independentPowerState
      ? sourcePlayerId ?? getRolePlayerId("v10") : null;
    if (originalParanoidId && roleAssignments[originalParanoidId] === "v10") {
      if (!planning()) throw new Error("Paranoid actions require a checkpoint command.");
      const before = getState();
      const actionPlan = planParanoidAction(before, {
        actorId: originalParanoidId, targetId: targetPlayerId,
        poisoned: isPlayerActingPoisoned(originalParanoidId), requestId: meta.requestId,
        randomTargetIds: players.filter(player => isPoisonedDayActionTarget(player, "v10", originalParanoidId, targetPlayerId, permanentlyDead)).map(player => player.id),
      });
      if (!actionPlan) return;
      const resolvedId = actionPlan.resolvedTargetIds[0];
      applyCaughtIfWebbed();
      const outcome = handlePlayerStatusChange(resolvedId, "dead-this-night", "v10", originalParanoidId, { id: actionPlan.id, powerId: actionPlan.power.id, selectedTargetId: targetPlayerId });
      if (!outcome) throw new Error("The Paranoid attack did not resolve.");
      actionPlan.result.outcome = outcome;
      setDayKilledPlayerIds(previous => [...previous, resolvedId]);
      const after = getState();
      const snapshot = (id: string) => {
        const player = players.find(p => p.id === id);
        return player ? gmLogSnapshot(after, player, players) : null;
      };
      const logBase = { createdAt: Date.now(), phase: (gameCyclePhase === "day" ? dayPhase : gameCyclePhase) as GameLogPhase,
        phaseNumber: nightNumber, actionId: actionPlan.id, actor: snapshot(originalParanoidId), actorRole: "v10" as const };
      const logs: GameLogEvent[] = [{ ...logBase, id: createRandomId(), action: outcome === "successful" ? "kill" : "role_action",
        target: snapshot(resolvedId), source: "v10",
        ...(outcome === "prevented" && { detail: format(getToast("warnImmune", coerceLanguage(room?.language)), { name: snapshot(resolvedId)?.name ?? "" }) }),
      }];
      for (const [id, effects] of Object.entries(after.playerEffects)) {
        for (const effect of effects) {
          if (isObservationEffect(effect) || before.playerEffects[id]?.has(effect)) continue;
          logs.push({ ...logBase, id: createRandomId(), action: "effect_add", target: snapshot(id), effect });
          afterCommit(() => suppressedEffectLogAddsRef.current.add(`${id}:${effect}`));
        }
      }
      if (before.playerStatuses[resolvedId] !== after.playerStatuses[resolvedId]) {
        afterCommit(() => suppressedStatusLogAddsRef.current.add(resolvedId));
      }
      replaceState(finishParanoidAction(after, actionPlan, logs));
      if (actionPlan.randomChoices.length > 0) afterCommit(() => toast.info(format(getToast("infoParanoidPoisoned", coerceLanguage(room?.language)), {
        name: players.find(player => player.id === resolvedId)?.name ?? "",
      })));
      if (!meta.fromPhone) markScriptRoleAction("v10", originalParanoidId);
      return;
    }
    if (actionRole === "t09") {
      if (!sourcePlayerId || permanentlyDead.has(sourcePlayerId) || (travellerUses[sourcePlayerId] ?? 0) >= 2) return;
      const ghosts = abilityGhosts;
      const poisonedGhostId = isPlayerActingPoisoned(sourcePlayerId)
        ? chooseArchangelGhost(ghosts.map(player => ({ id: player.id, role: roleAssignments[player.id] })), "v01", true)
        : null;
      const chosen = ghosts.find(player => player.id === (poisonedGhostId ?? targetPlayerId));
      recordGameEvent({ action: "role_action", actorRole: "t09", actor: getPlayerLogSnapshot(sourcePlayerId),
        target: chosen ? getPlayerLogSnapshot(chosen.id) : null });
      setTravellerUses(previous => ({ ...previous, [sourcePlayerId]: (previous[sourcePlayerId] ?? 0) + 1 }));
      if (chosen) {
        handlePlayerStatusChange(chosen.id, "alive", undefined, sourcePlayerId);
      }
      return;
    }
    if (actionRole === "t08") {
      if (!sourcePlayerId || usedTravellerPowerIds.has(sourcePlayerId) || permanentlyDead.has(sourcePlayerId)
        || permanentlyDead.has(targetPlayerId) || playerStatuses[targetPlayerId] === "dead-this-night") return;
      const poisoned = isPlayerActingPoisoned(sourcePlayerId);
      recordSpiderCatch(targetPlayerId, sourcePlayerId);
      markScriptRoleAction("t08", sourcePlayerId);
      replaceState(applyHarlotObjective(getState(), sourcePlayerId, targetPlayerId, poisoned, players));
      return;
    }
    if (actionRole === "t07") {
      if (!sourcePlayerId || sourcePlayerId === targetPlayerId || roleAssignments[sourcePlayerId] !== "t07"
        || permanentlyDead.has(sourcePlayerId) || permanentlyDead.has(targetPlayerId)
        || playerStatuses[sourcePlayerId] === "dead-this-night") return;
      const actualId = resolveGangsterTarget(players, sourcePlayerId, targetPlayerId, isPlayerActingPoisoned(sourcePlayerId));
      if (!actualId || permanentlyDead.has(actualId)) return;
      handlePlayerStatusChange(actualId, "dead-this-night", "t07", sourcePlayerId, { kind: "individual", selectedTargetId: targetPlayerId });
      return;
    }
    if (actionRole === "t03") {
      if (!sourcePlayerId
        || usedTravellerPowerIds.has(sourcePlayerId)
        || permanentlyDead.has(sourcePlayerId)
        || playerStatuses[sourcePlayerId] === "dead-this-night"
        || targetPlayerId === sourcePlayerId
        || permanentlyDead.has(targetPlayerId)) return;
      let killId = targetPlayerId;
      if (isPlayerActingPoisoned(sourcePlayerId)) {
        const randomTarget = pickRandomPlayer((player) => (
          player.id !== sourcePlayerId
          && player.id !== targetPlayerId
          && !permanentlyDead.has(player.id)
        ));
        if (!randomTarget) return;
        killId = randomTarget.id;
      }
      recordTravellerPowerEvent("t03", sourcePlayerId, [targetPlayerId], getTranslation((room?.language as Language) || "pt").ui.gameLog.travellerGunslingerShot);
      setUsedTravellerPowerIds((previous) => new Set(previous).add(sourcePlayerId));
      applyCaughtIfWebbed();
      handlePlayerStatusChange(killId, "dead-this-night", "t03", sourcePlayerId, { selectedTargetId: targetPlayerId });
      return;
    }
    if (actionRole === "t05") {
      if (sourcePlayerId) beginBoneCollectorCopy(targetPlayerId, sourcePlayerId);
      return;
    }
    if (actionRole === "t04") {
      if (!sourcePlayerId || permanentlyDead.has(sourcePlayerId) || permanentlyDead.has(targetPlayerId)
        || playerStatuses[targetPlayerId] === "dead-this-night") return;
      const dogSource = !!dogWolfStates[sourcePlayerId];
      const usedEffect: StatusEffect = dogSource ? "devil_advocate_used_dog" : "devil_advocate_used";
      if (sourceHasHistory(getState(), sourcePlayerId, targetPlayerId, ["devil_advocate_used", "devil_advocate_used_dog"])) {
        // This is still her choice for the night; the prior-use marker only
        // prevents another protection or poisoned execution effect.
        if (!meta.fromPhone) markScriptRoleAction("t04", sourcePlayerId);
        return;
      }
      recordTravellerPowerEvent("t04", sourcePlayerId, [targetPlayerId], getTranslation((room?.language as Language) || "pt").ui.gameLog.travellerDevilsAdvocate);
      const outcomeEffect: StatusEffect = isPlayerActingPoisoned(sourcePlayerId)
        ? "devil_advocate_execution"
        : "immunity_execution";
      applySourcedEffect(sourcePlayerId, targetPlayerId, outcomeEffect);
      applySourcedEffect(sourcePlayerId, targetPlayerId, usedEffect);
      if (!meta.fromPhone) markScriptRoleAction("t04", sourcePlayerId);
      return;
    }
    if (actionRole === "v27") {
      const eligible = (id: string) => isColossusTarget({
        dead: permanentlyDead.has(id) || playerStatuses[id] === "dead", redX: playerStatuses[id] === "dead-this-night",
        actedTonight: observedActors(getState()).has(id), host: !!playerEffects[id]?.has("host"),
      });
      if (!sourcePlayerId || !colossusReadyPlayerIds.has(sourcePlayerId) || colossusUsedRef.current.has(sourcePlayerId) || !eligible(targetPlayerId)) return;
      // Spend the retaliation before resolving the kill, including a failed poisoned shot.
      const used = new Set(colossusUsedRef.current).add(sourcePlayerId);
      afterCommit(() => { colossusUsedRef.current = used; });
      setColossusUsedPlayerIds(used);
      const killId = resolveColossusTarget(players.map((player) => ({
        id: player.id, dead: permanentlyDead.has(player.id) || playerStatuses[player.id] === "dead",
        redX: playerStatuses[player.id] === "dead-this-night", actedTonight: observedActors(getState()).has(player.id), host: !!playerEffects[player.id]?.has("host"),
      })), targetPlayerId, isPlayerActingPoisoned(sourcePlayerId));
      applyCaughtIfWebbed();
      handlePlayerStatusChange(killId ?? targetPlayerId, "dead-this-night", publicSourceRole ?? "v27", sourcePlayerId, { kind: "individual", mechanicalRole: "v27", selectedTargetId: targetPlayerId, blocked: !killId, dependencyIds: replayAttacks(getState().gameplay.attacks).successful.filter(a => a.targetId === sourcePlayerId && a.attackKind === "group-hunt").map(a => a.id) });
      if (!meta.fromPhone) markScriptRoleAction("v27", sourcePlayerId);
      return;
    }
    const toggleActionEffect = (playerId: string, effect: StatusEffect) => {
      if (SOURCE_SCOPED_EFFECTS.has(effect)) applySourcedEffect(sourcePlayerId, playerId, effect);
      else toggleEffect(playerId, effect, sourcePlayerId);
    };
    const dogEvilCupidState = actionRole === "m05" && sourcePlayerId
      ? dogWolfStates[sourcePlayerId]
      : null;
    const livingDogEnemyIds = dogEvilCupidState?.enemyPlayerIds
      .filter((playerId) => !permanentlyDead.has(playerId)) ?? [];
    const nextDogEnemyCount = livingDogEnemyIds.includes(targetPlayerId)
      ? livingDogEnemyIds.length - 1
      : livingDogEnemyIds.length + 1;
    if (action !== "kill") applyCaughtIfWebbed();
    if (action === "poison") {
      handlePlayerStatusChange(targetPlayerId, "poisoned", undefined, sourcePlayerId);
    } else if (action === "kill") {
      handlePlayerStatusChange(targetPlayerId, "dead-this-night", publicSourceRole ?? "e01", sourcePlayerId, { kind: "group-hunt", mechanicalRole: "e01" });
      if (meta.scriptConditionKey === "cubSecondHunt") logCubHunt(targetPlayerId);
    } else if (action === "shaman") {
      handleShamanDrop(targetPlayerId, sourcePlayerId);
    } else if (action === "illusion") {
      const illusionistId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "m11" ? sourcePlayerId : getRolePlayerId("m11");
      if (illusionistId && isPlayerActingPoisoned(illusionistId)) {
        recordGMNightAttempt("m11", illusionistId);
        return;
      }
      if (meta.fromScriptLine && illusionistId && illusionTargetsBySource[illusionistId] === targetPlayerId) return;
      handleSetIllusion(targetPlayerId, sourcePlayerId);
    } else if (action.startsWith("role-")) {
      const roleSource = action.replace("role-", "");
      // Role-specific drag actions that add effects instead of killing
      if (roleSource === "a02") {
        const dogPlayerId = sourcePlayerId && dogWolfPlayerIds.includes(sourcePlayerId)
          ? sourcePlayerId
          : activeDogWolfPlayerIds[0];
        if (!dogPlayerId || targetPlayerId === dogPlayerId) return;
        setDogWolfOwner(dogPlayerId, targetPlayerId);
      }
      else if (roleSource === "a04") {
        const dogState = sourcePlayerId ? dogWolfStates[sourcePlayerId] : null;
        if (sourcePlayerId && dogState) {
          if (targetPlayerId === sourcePlayerId || permanentlyDead.has(targetPlayerId) || !isCopyableRole(roleAssignments[targetPlayerId]) || !isCopyableRole(abilityRoleAssignments[targetPlayerId]) || dogState.actorIdolUses >= 2 || dogState.independentRole) return;
          pendingGameActionLogSourcesRef.current.set(`effect:${targetPlayerId}:idol_dog`, sourcePlayerId);
          setDogWolfStates((previous) => ({
            ...previous,
            [sourcePlayerId]: {
              ...previous[sourcePlayerId],
              actorIdolPlayerId: targetPlayerId,
              actorIdolUses: getActorIdolUsesAfterSelection(
                previous[sourcePlayerId]?.actorIdolPlayerId ?? null,
                targetPlayerId,
                previous[sourcePlayerId]?.actorIdolUses ?? 0,
              ),
              actorModeActive: true,
              independentRole: null,
              objectiveRoleOverride: null,
              powerState: { ...EMPTY_POWER_STATE },
            },
          }));
        } else {
          if (!actorPlayerId || sourcePlayerId !== actorPlayerId || targetPlayerId === actorPlayerId || permanentlyDead.has(targetPlayerId) || !isCopyableRole(roleAssignments[targetPlayerId]) || !isCopyableRole(abilityRoleAssignments[targetPlayerId]) || actorIdolUses >= 2 || effectiveActorCopiedRole) return;
          if (actorIdolPlayerId === targetPlayerId) return;
          toggleActionEffect(targetPlayerId, "idol");
        }
      }
      else if (roleSource === "v19") {
        const prophetId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v19" ? sourcePlayerId : getRolePlayerId("v19");
        if (prophetId && isPlayerActingPoisoned(prophetId)) {
          recordGMNightAttempt("v19", prophetId);
          toast.warning(getToast("warnProphetPoisoned", (room?.language as Language) || "pt"));
          return;
        }
        toggleActionEffect(targetPlayerId, "prophecy");
      }
      else if (roleSource === "v22") {
        const dogBoy = !!sourcePlayerId && !!dogWolfStates[sourcePlayerId];
        const dogBoyState = sourcePlayerId ? dogWolfStates[sourcePlayerId] : undefined;
        const ownerId = dogBoyState && !dogBoyState.actorModeActive && dogBoyState.ownerPlayerId && !permanentlyDead.has(dogBoyState.ownerPlayerId)
          ? dogBoyState.ownerPlayerId
          : !dogBoy && sourcePlayerId && !permanentlyDead.has(sourcePlayerId) ? sourcePlayerId : null;
        const boyGroup = ownerId
          ? [...new Set([ownerId, ...Object.entries(dogWolfStates).filter(([, s]) => !s.actorModeActive && s.ownerPlayerId === ownerId).map(([id]) => id)])]
          : sourcePlayerId ? [sourcePlayerId] : [];
        if (sourcePlayerId && !boyGroup.some(id => sourceHasHistory(getState(), id, targetPlayerId, ["accused", "accused_dog", "accused_next", "accused_next_dog"]))) applySourcedEffect(sourcePlayerId, targetPlayerId, dogBoy ? "accused_next_dog" : "accused_next");
      }
      else if (roleSource === "v16") {
        // Sonâmbulo: if poisoned → random (excluding intended target & sleepwalker)
        const sleepwalkerId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v16" ? sourcePlayerId : getRolePlayerId("v16");
        const applyHost = (playerId: string) => {
          if (meta.fromScriptLine && sleepwalkerId && sourcedEffectTargets[sleepwalkerId]?.host === playerId) return;
          toggleActionEffect(playerId, "host");
        };
        if (sleepwalkerId && isPlayerActingPoisoned(sleepwalkerId)) {
          const random = pickRandomPlayer((p) => !permanentlyDead.has(p.id) && p.id !== targetPlayerId && p.id !== sleepwalkerId);
          if (random) {
            applyHost(random.id);
            afterCommit(() => toast.info(format(getToast("infoSleepwalkerPoisoned", (room?.language as Language) || "pt"), { name: random.name })));
          }
        } else {
          applyHost(targetPlayerId);
        }
      }
      else if (roleSource === "v17") {
        // Saviour: if poisoned → random (excluding intended target & saviour)
        const saviourId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v17" ? sourcePlayerId : getRolePlayerId("v17");
        let actualTarget = targetPlayerId;
        if (saviourId && isPlayerActingPoisoned(saviourId)) {
          const random = pickRandomPlayer((p) => !permanentlyDead.has(p.id) && p.id !== targetPlayerId && p.id !== saviourId);
          if (random) {
            actualTarget = random.id;
            afterCommit(() => toast.info(format(getToast("infoSaviourPoisoned", (room?.language as Language) || "pt"), { name: random.name })));
          }
        }
        if (saviourId) applySourcedEffect(saviourId, actualTarget, "immunity_full", targetPlayerId);
        if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, saviourLastTarget: actualTarget });
        else setSaviourLastTarget(actualTarget);
      }
      else if (roleSource === "v24") {
        const vintnerId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v24" ? sourcePlayerId : getRolePlayerId("v24");
        if (!vintnerId) return;
        let actualTarget = targetPlayerId;
        if (isPlayerActingPoisoned(vintnerId)) {
          const random = pickRandomPlayer((p) =>
            !permanentlyDead.has(p.id)
            && playerStatuses[p.id] !== "dead-this-night"
            && p.id !== vintnerId
            && p.id !== targetPlayerId
          );
          if (!random) {
            recordGMNightAttempt("v24", vintnerId);
            toast.warning(getToast("warnNoTargets", (room?.language as Language) || "pt"));
            return;
          }
          actualTarget = random.id;
          afterCommit(() => toast.info(format(getToast("infoVintnerPoisoned", (room?.language as Language) || "pt"), { name: random.name })));
        }
        handlePlayerStatusChange(actualTarget, "poisoned", undefined, vintnerId, { selectedTargetId: targetPlayerId });
        applySourcedEffect(vintnerId, actualTarget, "immunity_full", targetPlayerId);
      }
      else if (roleSource === "v09") {
        const captainId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v09" ? sourcePlayerId : getRolePlayerId("v09");
        let soldierId = targetPlayerId;
        if (captainId && isPlayerActingPoisoned(captainId)) {
          const random = pickRandomPlayer((p) =>
            !permanentlyDead.has(p.id)
            && playerStatuses[p.id] !== "dead-this-night"
            && p.id !== captainId
            && p.id !== targetPlayerId
          );
          if (!random) {
            recordGMNightAttempt("v09", captainId);
            return;
          }
          soldierId = random.id;
        }
        toggleActionEffect(soldierId, "soldier");
      }
      else if (roleSource === "v11") {
        const villageElderId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v11" ? sourcePlayerId : getRolePlayerId("v11");
        const isPoisoned = villageElderId && isPlayerActingPoisoned(villageElderId);
        const effectKey: StatusEffect = isPoisoned ? "vote_double" : "vote_against";
        if (villageElderId) applySourcedEffect(villageElderId, targetPlayerId, effectKey);
        if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, villageElderLastTarget: targetPlayerId });
        else setVillageElderLastTarget(targetPlayerId);
      }
      else if (roleSource === "v12") {
        applyCaughtIfWebbed();
        const poisonStealerId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v12"
          ? sourcePlayerId
          : getRolePlayerId("v12");
        if (!poisonStealerId) return;
        const poisonSourceEntries = Object.entries(poisonTargetsBySource)
          .filter(([, poisonedPlayerId]) => poisonedPlayerId === targetPlayerId);
        if (poisonSourceEntries.length === 0) {
          toast.warning(getToast("warnNoTargets", (room?.language as Language) || "pt"));
          return;
        }
        if (gmSnapshotLoaded && room?.status === "playing") {
          const poisonStealerSnapshot = getPlayerLogSnapshot(poisonStealerId);
          const stolenFromSnapshot = getPlayerLogSnapshot(targetPlayerId);
          if (poisonStealerSnapshot && stolenFromSnapshot) {
            const localLang = coerceLanguage(room?.language);
            suppressedPoisonLogAddsRef.current.add(poisonStealerId);
            recordGameEvent({
              action: "poison",
              actor: poisonStealerSnapshot,
              actorRole: "v12",
              target: { ...poisonStealerSnapshot, poisoned: true },
              secondaryTarget: stolenFromSnapshot,
              detail: format(getTranslation(localLang).ui.gameLog.gypsyPoisonStolen, {
                name: stolenFromSnapshot.name,
              }),
              participants: [
                poisonStealerId,
                targetPlayerId,
                ...getState().sourceEffects.applications.filter(a => poisonSourceEntries.some(([id]) => id === a.id)).flatMap(a => a.source.playerId ? [a.source.playerId] : []),
              ],
            });
          }
        }
        replaceState(transferPoison(getState(), attackSource("v12", poisonStealerId, "v12"), targetPlayerId, poisonStealerId));
        markScriptRoleAction("v12", sourcePlayerId);
      }
      else if (roleSource === "f01") {
        const thiefId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "f01" ? sourcePlayerId : getRolePlayerId("f01");
        if (thiefId && isPlayerActingPoisoned(thiefId)) {
          recordGMNightAttempt("f01", thiefId);
          toast.warning(getToast("warnThiefPoisoned", (room?.language as Language) || "pt"));
          return;
        }
        toggleActionEffect(targetPlayerId, "vote_revoked");
      }
      else if (roleSource === "l02") {
        const childId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "l02" ? sourcePlayerId : getRolePlayerId("l02");
        if (childId && isPlayerActingPoisoned(childId)) {
          if (!playerEffects[childId]?.has("werewolf_turned")) toggleActionEffect(childId, "werewolf_turned");
        } else if (childId && dogWolfStates[childId]) {
          pendingGameActionLogSourcesRef.current.set(`effect:${targetPlayerId}:adoptive_dad_dog`, childId);
          setDogWolfStates((previous) => ({
            ...previous,
            [childId]: { ...previous[childId], adoptiveDadPlayerId: targetPlayerId },
          }));
        } else {
          toggleActionEffect(targetPlayerId, "adoptive_dad");
        }
      }
      else if (roleSource === "s01") {
        toggleActionEffect(targetPlayerId, "lover");
      }
      else if (roleSource === "m05") {
        const evilCupidId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "m05" ? sourcePlayerId : getRolePlayerId("m05");
        if (!evilCupidId) return;
        if (dogWolfStates[evilCupidId]) {
          setDogWolfStates((previous) => {
            const state = previous[evilCupidId];
            const livingEnemyIds = (state?.enemyPlayerIds ?? []).filter((playerId) => !permanentlyDead.has(playerId));
            const alreadySelected = livingEnemyIds.includes(targetPlayerId);
            if (!alreadySelected && livingEnemyIds.length >= 2) return previous;
            const enemyPlayerIds = alreadySelected
              ? livingEnemyIds.filter((playerId) => playerId !== targetPlayerId)
              : [...livingEnemyIds, targetPlayerId];
            if (!alreadySelected) pendingGameActionLogSourcesRef.current.set(`effect:${targetPlayerId}:enemy_dog`, evilCupidId);
            return { ...previous, [evilCupidId]: { ...state, enemyPlayerIds } };
          });
        } else {
          if (playerEffects[targetPlayerId]?.has("enemy") || Object.entries(playerEffects)
            .filter(([id, effects]) => effects.has("enemy") && !permanentlyDead.has(id)).length >= 2) return;
          toggleActionEffect(targetPlayerId, "enemy");
        }
      }
      else if (roleSource === "as01b") {
        const secretLoverId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "as01b" ? sourcePlayerId : getRolePlayerId("as01b");
        if (!secretLoverId || !playerEffects[targetPlayerId]?.has("lover")) return;
        if (isPlayerActingPoisoned(secretLoverId)) {
          recordGMNightAttempt("as01b", secretLoverId);
          return;
        }
        replaceState(replaceLover(getState(), secretLoverId, targetPlayerId, false));
      }
      else if (roleSource === "v15") {
        // Pyromaniac: poisoned -> random acquitted target gets burned.
        const piroId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v15" ? sourcePlayerId : getRolePlayerId("v15");
        const targetEffects = playerEffects[targetPlayerId] || new Set();
        if (piroId && isPlayerActingPoisoned(piroId)) {
          const wrongHouseCandidates = players.filter((p) =>
            !permanentlyDead.has(p.id)
            && playerStatuses[p.id] !== "dead-this-night"
            && p.id !== piroId
            && p.id !== targetPlayerId
          );
          if (wrongHouseCandidates.length > 0) {
            const victim = wrongHouseCandidates[Math.floor(Math.random() * wrongHouseCandidates.length)];
            toggleActionEffect(victim.id, "burned");
            afterCommit(() => toast.info(format(getToast("infoPiromaniacPoisoned", (room?.language as Language) || "pt"), { name: victim.name })));
          }
        } else if (targetEffects.has("acquitted") && (!piroId || sourcedEffectTargets[piroId]?.acquitted === targetPlayerId)) {
          toggleActionEffect(targetPlayerId, "burned");
        } else {
          toggleActionEffect(targetPlayerId, "acquitted");
        }
      }
      else if (roleSource === "v18") {
        // Angel: needs to be perma-dead target. If poisoned → random other perma-dead.
        const charges = independentPowerState?.angelCharges ?? angelCharges;
        if (!sourceIsMimeCopying("v18") && charges >= 2) {
          toast.warning(getToast("warnAngelUsedAll", (room?.language as Language) || "pt"));
          return;
        }
        const angelId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v18" ? sourcePlayerId : getRolePlayerId("v18");
        const isPoisoned = angelId && isPlayerActingPoisoned(angelId);
        let resurrectId: string | null = targetPlayerId;
        if (isPoisoned) {
          const random = pickRandomPlayer((player) => isPoisonedDayActionTarget(player, "v18", angelId, targetPlayerId, permanentlyDead));
          if (random) {
            resurrectId = random.id;
            afterCommit(() => toast.info(format(getToast("infoAngelPoisoned", (room?.language as Language) || "pt"), { name: random.name })));
          } else {
            resurrectId = null;
          }
        }
        if (resurrectId && angelId) {
          replaceState(queueAngelReturn(getState(), { actorId: angelId, targetId: resurrectId,
            selectedTargetId: targetPlayerId, requestId: meta.requestId, stained: washerwomanInGame }));
        }
      }
      else if (roleSource === "v08") {
        const hunterId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v08" ? sourcePlayerId : getRolePlayerId("v08");
        let killId = targetPlayerId;
        if (hunterId && isPlayerActingPoisoned(hunterId)) {
          const random = pickRandomPlayer((p) =>
            !permanentlyDead.has(p.id)
            && p.id !== hunterId
            && p.id !== targetPlayerId
          );
          if (!random) {
            recordGMNightAttempt("v08", hunterId);
            return;
          }
          killId = random.id;
        }
        handlePlayerStatusChange(killId, "dead-this-night", publicSourceRole ?? "v08", hunterId, { kind: "individual", mechanicalRole: "v08", selectedTargetId: targetPlayerId,
          deathIds: getState().gameplay.deaths.records.filter(d => !d.revoked && d.finalized && (d.playerId === hunterId || d.ability === "v08b")
            && lastNightDeadPlayerIds.includes(d.playerId)).map(d => d.id) });
      }
      else if (roleSource === "s02") {
        const whiteWolfId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "s02" ? sourcePlayerId : getRolePlayerId("s02");
        if (!whiteWolfId) return;
        const whiteWolfPlayers: WhiteWolfPlayerState[] = players.map((player) => ({
          id: player.id,
          role: abilityRoleAssignments[player.id],
          alive: !permanentlyDead.has(player.id)
            && playerStatuses[player.id] !== "dead",
          werewolfTurned: !!playerEffects[player.id]?.has("werewolf_turned"),
        }));
        if (!canWhiteWolfTarget(whiteWolfPlayers, whiteWolfId, targetPlayerId)) return;
        handlePlayerStatusChange(targetPlayerId, "dead-this-night", publicSourceRole ?? "s02", whiteWolfId, { kind: "individual", mechanicalRole: "s02" });
      }
      else if (roleSource === "m02" || roleSource === "m03") {
        const sourceId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === roleSource ? sourcePlayerId : getRolePlayerId(roleSource as RoleId);
        if (sourceId && isPlayerActingPoisoned(sourceId)) {
          recordGMNightAttempt(roleSource as RoleId, sourceId);
          return;
        }
        if (sourceId && roleSource === "m03") {
          replaceState(convertVampireTarget(getState(), sourceId, targetPlayerId, meta.requestId));
        } else {
          toggleActionEffect(targetPlayerId, "werewolf_turned");
        }
      }
      else if (roleSource === "v10") {
        // Original Paranoid inputs return through the operation above. This is
        // the distinct copied-power path, pending its Phase 3 lifecycle migration.
        if (!independentPowerState && !sourceIsMimeCopying("v10")) return;
        const charges = independentPowerState?.paranoidCharges ?? 0;
        if (!sourceIsMimeCopying("v10") && charges >= 2) {
          toast.warning(getToast("warnParanoidUsedAll", (room?.language as Language) || "pt"));
          return;
        }
        const paranoidId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v10" ? sourcePlayerId : getRolePlayerId("v10");
        let killId = targetPlayerId;
        if (paranoidId && isPlayerActingPoisoned(paranoidId)) {
          const random = pickRandomPlayer((player) => isPoisonedDayActionTarget(player, "v10", paranoidId, targetPlayerId, permanentlyDead));
          if (!random) { toast.warning(getToast("warnNoTargets", (room?.language as Language) || "pt")); return; }
          killId = random.id;
          afterCommit(() => toast.info(format(getToast("infoParanoidPoisoned", (room?.language as Language) || "pt"), { name: random.name })));
        }
        handlePlayerStatusChange(killId, "dead-this-night", publicSourceRole ?? "v10", paranoidId, { kind: "individual", mechanicalRole: "v10", selectedTargetId: targetPlayerId });
        if (sourceIsMimeCopying("v10")) {
          // The Mime does not spend limited uses.
        } else if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, paranoidCharges: Math.min(independentPowerState.paranoidCharges + 1, CHARGE_POWERS.v10.max) });
        setDayKilledPlayerIds((prev) => [...prev, killId]);
      }
      else if (roleSource === "v23") {
        const preserveSpiderFreeWebChange = !!meta.preserveSpiderFreeWebChange
          || !!meta.fromScriptLine
          || (meta.scriptConditionKey === "spiderWebbedDied" && spiderWebbedDied);
        if (!preserveSpiderFreeWebChange && !sourceIsMimeCopying("v23")) {
          const used = independentPowerState?.spiderDayChangeUsed ?? spiderDayChangeUsed;
          if (used) {
            toast.warning(getToast("warnNoTargets", (room?.language as Language) || "pt"));
            return;
          }
          if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, spiderDayChangeUsed: true });
          else setSpiderDayChangeUsed(true);
        }
        const spiderSourcePlayerId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v23"
          ? sourcePlayerId
          : getRolePlayerId("v23");
        applySourcedEffect(
          spiderSourcePlayerId ?? sourcePlayerId,
          targetPlayerId,
          dogWolfStates[spiderSourcePlayerId ?? sourcePlayerId ?? ""] ? "webbed_dog" : "webbed",
        );
      }
      else if (roleSource === "m07") {
        if (gameCyclePhase !== "night") return;
        const motherId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "m07"
          ? sourcePlayerId
          : getRolePlayerId("m07");
        if (!motherId || targetPlayerId === motherId) return;
        if (isPlayerActingPoisoned(motherId)) {
          recordGMNightAttempt("m07", motherId);
          return;
        }
        const currentSourcedTargetId = sourcedEffectTargets[motherId]?.cursed;
        const currentTargetId = currentSourcedTargetId;
        if (currentTargetId === targetPlayerId) return;
        const replacingActiveCurse = !!currentTargetId
          && !permanentlyDead.has(currentTargetId)
          && playerStatuses[currentTargetId] !== "dead"
          && !!playerEffects[currentTargetId]?.has("cursed");
        if (replacingActiveCurse) {
          const powerState = independentPowerState;
          const used = powerState?.motherCurseChangeUsed ?? motherCurseChangeUsed;
          if (used) return;
          if (powerState) updateIndependentPowerState({ ...powerState, motherCurseChangeUsed: true });
          else setMotherCurseChangeUsed(true);
        }
        applySourcedEffect(motherId, targetPlayerId, "cursed");
        if (!meta.fromPhone) markScriptRoleAction("m07", motherId);
      }
      else if (roleSource === "a05") {
        // Rouba-Túmulos: marks a red-X victim. The actual swap happens if that
        // marked victim becomes permanently dead at the end of the night.
        const a05Id = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "a05" ? sourcePlayerId : getRolePlayerId("a05");
        if (!a05Id) return;
        if (isPlayerActingPoisoned(a05Id)) {
          recordGMNightAttempt("a05", a05Id);
          toast.warning(getToast("warnGraveRobberPoisoned", (room?.language as Language) || "pt"));
          return;
        }
        if (playerStatuses[targetPlayerId] !== "dead-this-night") {
          toast.error(getToast("errGraveRobberOnlyRedX", (room?.language as Language) || "pt"));
          return;
        }
        const dogGraveRobber = !!dogWolfStates[a05Id];
        const effectKey: StatusEffect = sourceIsMimeCopying("a05")
          ? "dug_up_mime"
          : dogGraveRobber ? "dug_up_dog" : "dug_up";
        applySourcedEffect(a05Id, targetPlayerId, effectKey);
        afterCommit(() => toast.success(getToast("okGraveRobber", (room?.language as Language) || "pt")));
      }
      else if (roleSource === "l06") {
        const servantId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "l06" ? sourcePlayerId : getRolePlayerId("l06");
        if (!servantId || targetPlayerId === servantId) return;
        if (isPlayerActingPoisoned(servantId)) {
          recordGMNightAttempt("l06", servantId);
          toast.warning(getToast("warnDevoutServantPoisoned", (room?.language as Language) || "pt"));
          return;
        }
        if (playerStatuses[targetPlayerId] !== "dead-this-night") {
          toast.error(getToast("errDevoutServantDragOnlyDead", (room?.language as Language) || "pt"));
          return;
        }
        handlePlayerStatusChange(targetPlayerId, "alive", undefined, servantId);
        handlePlayerStatusChange(servantId, "dead-this-night", publicSourceRole ?? "l06", servantId, { kind: "suicide", mechanicalRole: "l06" });
        afterCommit(() => toast.success(getToast("okDevoutServantResurrected", (room?.language as Language) || "pt")));
      }
      else if (roleSource === "soldier-kill") {
        // Soldier ghost kill
        if (sourcePlayerId && isPlayerActingPoisoned(sourcePlayerId)) {
          recordGMNightAttempt("v09", sourcePlayerId);
          return;
        }
        handlePlayerStatusChange(targetPlayerId, "dead-this-night", "soldier", sourcePlayerId, { kind: "individual", mechanicalRole: "soldier", deathIds: getState().gameplay.deaths.records.filter(d => d.playerId === sourcePlayerId && d.finalized && !d.revoked && lastNightDeadPlayerIds.includes(d.playerId)).map(d => d.id) });
      }
      else {
        handlePlayerStatusChange(targetPlayerId, "dead-this-night", publicSourceRole ?? roleSource, sourcePlayerId);
      }
    }
    // A rejected drop may return from a role branch above. Record only a
    // resolved GM action; a script read tick is tracked separately.
    if (!meta.fromPhone && actionRole && actionRole !== "v12" && actionRole !== "m07"
      && (!dogEvilCupidState || nextDogEnemyCount >= 2)) {
      markScriptRoleAction(actionRole, sourcePlayerId);
    }
  }, [abilityGhosts, washerwomanInGame, lastNightDeadPlayerIds, mimePlayerId, mimeMechanicalRole, gameCyclePhase, playerEffects, independentPowerStates, getStoredDogWolfFallbackState, roleAssignments, dogWolfStates, recordSpiderCatch, markScriptRoleAction, astronomerBlocksWerewolvesTonight, isPlayerActingPoisoned, werewolfPackPoisoned, packHuntTargets, logCubHunt, setPackHuntTargets, room?.language, room?.status, abilityRoleAssignments, permanentlyDead, handleIndependentPowerStateChange, travellerUses, players, recordGameEvent, getPlayerLogSnapshot, setTravellerUses, handlePlayerStatusChange, usedTravellerPowerIds, playerStatuses, setUsedTravellerPowerIds, recordTravellerPowerEvent, pickRandomPlayer, beginBoneCollectorCopy, applySourcedEffect, colossusReadyPlayerIds, setColossusUsedPlayerIds, toggleEffect, nightNumber, poisonTargetsBySource, handleShamanDrop, getRolePlayerId, illusionTargetsBySource, handleSetIllusion, dogWolfPlayerIds, activeDogWolfPlayerIds, setDogWolfOwner, setDogWolfStates, actorPlayerId, actorIdolUses, effectiveActorCopiedRole, actorIdolPlayerId, sourcedEffectTargets, afterCommit, setSaviourLastTarget, setVillageElderLastTarget, gmSnapshotLoaded, angelCharges, setDayKilledPlayerIds, spiderWebbedDied, spiderDayChangeUsed, setSpiderDayChangeUsed, motherCurseChangeUsed, setMotherCurseChangeUsed, dayPhase, getState, planning, replaceState, attackSource]);

  const applyDragAction = useCallback((...args: Parameters<typeof resolveDragAction>) => {
    const before = getState();
    resolveDragAction(...args);
    replaceState(sealSelection(before, getState(), args[0], args[2], args[1], getPlayerLogSnapshot));
    for (const action of getState().selectionActions) if (!before.selectionActions.some(a => a.id === action.id)) {
      if (action.targetId && getState().dogWolfStates[action.source.playerId ?? ""]) {
        const effect = action.source.mechanicalRole === "a04" ? "idol_dog" : action.source.mechanicalRole === "l02" ? "adoptive_dad_dog"
          : action.source.mechanicalRole === "m05" ? "enemy_dog" : null;
        if (effect) afterCommit(() => suppressedEffectLogAddsRef.current.add(`${action.targetId}:${effect}`));
      }
      for (const m of action.mutations) if (m.field === "playerEffects" && m.key) {
        const id = m.key;
        for (const effect of getState().playerEffects[id] ?? []) afterCommit(() => suppressedEffectLogAddsRef.current.add(`${id}:${effect}`));
      }
    }
  }, [resolveDragAction, getState, replaceState, getPlayerLogSnapshot, afterCommit]);

  const handleDragAction = useCallback((...args: Parameters<typeof applyDragAction>) => {
    const originalParanoid = args[0] === "role-v10" && roleAssignments[args[2] ?? getRolePlayerId("v10") ?? ""] === "v10";
    if (planning() || (args[3]?.fromPhone && !originalParanoid) || (args[0] === "role-v26" || args[0] === "role-x01")) applyDragAction(...args);
    else void runGameCommand(() => applyDragAction(...args), {}, originalParanoid ? `paranoid:${args[2] ?? getRolePlayerId("v10")}:${args[1]}` : `drag:${args[0]}:${args[2] ?? "pack"}:${args[1]}`);
  }, [applyDragAction, planning, runGameCommand, roleAssignments, getRolePlayerId]);

  const seerVictims = useMemo(() => seerTargets(gmGameState), [gmGameState]);
  const disguisedRolesByPlayer = useMemo(() => {
    const map: Record<string, RoleId> = {};
    for (const playerId of Object.keys(roleAssignments)) {
      const disguised = disguisedCardForPlayer(gmGameState, playerId, roleAssignments[playerId], abilityRoleAssignments);
      if (disguised) map[playerId] = disguised;
    }
    return map;
  }, [gmGameState, roleAssignments, abilityRoleAssignments]);
  const phoneWorld = useMemo<PhoneWorld>(() => ({
    jesterTargetsBySource: jesterTargetPools(gmGameState, players),
    jesterExecutionIdsBySource: Object.fromEntries(gmGameState.jesterExecutions.filter(e => pendingJesterExecution(gmGameState, e.playerId)?.deathId === e.deathId).map(e => [e.playerId, e.deathId])),
    vigilanteReadyPlayerIds: vigilanteEligible(gmGameState)
      ? Object.entries(abilityRoleAssignments).flatMap(([id, role]) => role === "v32" ? [id] : []) : [],
    packHuntTargets,
    packBlocked: astronomerBlocksWerewolvesTonight,
    nightNumber,
    players: players.filter((player) => player.seat_position !== null).map((player) => {
      const effects = playerEffects[player.id] ?? new Set<StatusEffect>();
      const objectiveRole = objectiveRoleAssignments[player.id];
      const dead = permanentlyDead.has(player.id) || playerStatuses[player.id] === "dead";
      return {
        id: player.id, name: player.name, seat_position: player.seat_position, travellerAlignment: player.traveller_alignment, travellerState: player.traveller_state,
        dead, redX: playerStatuses[player.id] === "dead-this-night",
        seerVictim: seerVictims.has(player.id),
        huntVictim: replayAttacks(gmGameState.gameplay.attacks).successful.some(a => a.targetId === player.id && a.attackKind === "group-hunt"),
        abilityRole: abilityRoleAssignments[player.id], objectiveRole, effectiveObjective: effectiveObjectives[player.id],
        // Information powers see the card a player was dealt. Copying changes
        // their ability, never the identity shown to another character.
        displayRole: roleAssignments[player.id],
        dogOwnerPlayerId: dogWolfStates[player.id] && !dogWolfStates[player.id].actorModeActive
          ? dogWolfStates[player.id].ownerPlayerId : null,
        disguisedRole: disguisedCardForPlayer(gmGameState, player.id, roleAssignments[player.id], abilityRoleAssignments) ?? undefined,
        disguisedTargetPlayerId: activeDisguiseTargetId(gmGameState) ?? undefined,
        actingPoisoned: isPlayerActingPoisoned(player.id),
        illusion: illusionPlayerIds.has(player.id),
        santaCoalCharges: readPowerState(gmGameState, player.id).santaCoalCharges,
        shepherdCharges: readPowerState(gmGameState, player.id).shepherdCharges,
        foxDisabled: independentPowerStates[player.id]?.foxDisabled ?? foxDisabled,
        monkeyDisabled: independentPowerStates[player.id]?.monkeyDisabled ?? monkeyDisabled,
        colossusReady: colossusReadyPlayerIds.has(player.id), actedTonight: actedTonightPlayerIds.has(player.id), host: effects.has("host"), soldier: effects.has("soldier"),
        clothing: WASHERWOMAN_CLOTHES.filter((effect) => effects.has(effect)),
        lover: effects.has("lover"), identityProtected: effects.has("immunity_cupid"), enemy: effects.has("enemy"),
        poisoned: poisonedPlayerIds.has(player.id), acquitted: effects.has("acquitted"),
        acquittedSourceIds: Object.entries(sourcedEffectTargets)
          .filter(([, targets]) => targets.acquitted === player.id)
          .map(([sourcePlayerId]) => sourcePlayerId),
        enemySourceIds: Object.entries(dogWolfStates)
          .filter(([, state]) => state.enemyPlayerIds?.includes(player.id))
          .map(([sourcePlayerId]) => sourcePlayerId),
        villagerAligned: effects.has("villager_aligned"),
        werewolfTurned: effects.has("werewolf_turned"),
        evil: !effects.has("villager_aligned") && (effects.has("evil_being") || (!alignmentOverrides[player.id] && player.traveller_alignment === "evil") || !!(objectiveRole && EVIL_ROLES.includes(objectiveRole))),
        mime: player.id === mimePlayerId,
        canWake: (!dead || prophecyGhostPlayerIds.has(player.id)) && !effects.has("host") && !effects.has("burned") && !effects.has("cursed") && !effects.has("coal")
          && !(abilityRoleAssignments[player.id] === "t08" && usedTravellerPowerIds.has(player.id))
          && !(abilityRoleAssignments[player.id] === "v06" && isPlayerActingPoisoned(player.id)),
        powerless: powerlessPlayerIds.has(player.id),
      };
    }),
  }), [gmGameState, seerVictims, actedTonightPlayerIds, effectiveObjectives, alignmentOverrides, usedTravellerPowerIds, packHuntTargets, astronomerBlocksWerewolvesTonight, colossusReadyPlayerIds, abilityRoleAssignments, dogWolfStates, foxDisabled, illusionPlayerIds, independentPowerStates, isPlayerActingPoisoned, mimePlayerId, monkeyDisabled, nightNumber, objectiveRoleAssignments, permanentlyDead, playerEffects, playerStatuses, players, poisonedPlayerIds, powerlessPlayerIds, prophecyGhostPlayerIds, roleAssignments, sourcedEffectTargets]);
  reconcileInformationRef.current = (before, after) => reconcileCurrentInformation(before, after, phoneWorld,
    session => phoneInformationLogDetail(session, coerceLanguage(room?.language), id => players.find(p => p.id === id)?.name));
  const contextualActions = useCallback((targetId: string): ContextAction[] => {
    const lang = coerceLanguage(room?.language);
    const category = (key: ContextControl["category"]) => ({ kill: t("actionKill", lang), permanent: t("contextPermaKill", lang),
      poison: t("actionPoison", lang), protection: t("contextProtection", lang), relationship: t("contextRelationship", lang),
      effect: t("contextEffects", lang), copy: t("contextCopy", lang), resurrect: t("actionResurrect", lang), tribunal: t("contextTribunal", lang), objective: t("contextObjective", lang) })[key];
    const actionName = (control: ContextControl) => contextActionPresentation(control, lang).name;
    const entries: ContextAction[] = contextualIntents(getState(), phoneWorld, targetId).map(intent => {
      const label = contextControlLabel(intent, { action: category(intent.category), manual: t("contextManual", lang), soldier: t("littleGirlSoldier", lang),
        override: t("manualOverride", lang), roleName: role => getRoleLabel(role, lang), sourceName: id => players.find(p => p.id === id)?.name,
        duplicateRoles: new Set(Object.values(abilityRoleAssignments).filter((role, index, roles) => roles.indexOf(role) !== index)) });
      return { id: intent.id, slotId: contextSlotId(intent), control: intent, category: category(intent.category), label, onSelect: () => {
        // Revalidate at selection; the roster, life or charge may have changed while the menu was open.
        if (!contextualIntents(getState(), phoneWorld, targetId).some(a => a.id === intent.id)) return;
        if (intent.operation === "drag" && intent.action) handleDragAction(intent.action, targetId, intent.sourceId,
          { preserveSpiderFreeWebChange: intent.role === "v23" && getState().gameCyclePhase === "night" });
        else void runGameCommand(() => {
          if (intent.operation === "manual-kill") applyPlayerStatusChange(targetId, "dead-this-night", intent.role ?? (intent.override ? "override" : "manual"), intent.sourceId);
          else if (intent.operation === "manual-permanent") applyPlayerStatusChange(targetId, "dead", "manual", null, { kind: "permanent", bypassProtection: !!intent.override });
          else if (intent.operation === "manual-resurrect") applyPlayerStatusChange(targetId, "alive");
          else if (intent.sourceId && intent.role) {
            if (intent.operation === "alignment") replaceState(changeObjective(getState(), targetId,
              intent.effect === "evil_being" ? "e02" : "v01", undefined, intent.sourceId, targetId, intent.role));
            else if (intent.operation === "cupid-protect" || intent.operation === "wolf-protect") replaceState(spendProtectionUse(getState(), intent.sourceId, intent.operation === "cupid-protect" ? "s01" : "m01", isPlayerActingPoisoned(intent.sourceId)));
            else {
              replaceState(applySourceEffect(getState(), { source: effectSource(getState(), intent.sourceId, intent.role),
                targetId, effect: intent.operation === "enemy-protect" ? "immunity_onetime" : "immunity_full" }));
            }
          }
        }, {}, `context:${intent.id}:${targetId}`);
      } };
    });
    if (canMarkJesterVotes(getState()) && !permanentlyDead.has(targetId)) {
      const marked = !!getState().playerEffects[targetId]?.has("vote_jester");
      entries.push({ id: "vote_jester", category: t("contextEffects", lang),
        control: { id: "vote_jester", category: "effect", effect: "vote_jester" },
        label: getEffectLabel("vote_jester", lang), pressed: marked,
        onSelect: () => { void runGameCommand(() => replaceState(setJesterVote(getState(), targetId,
          !getState().playerEffects[targetId]?.has("vote_jester"))), {}, `jester-mark:${targetId}:${!marked}`); } });
    }
    if (hasDisguiserInGame(getState())) {
      const marked = activeDisguiseTargetId(getState()) === targetId;
      entries.push({ id: "disguise", category: t("contextEffects", lang),
        control: { id: "disguise", category: "effect", effect: "disguise", role: "m10" },
        label: getEffectLabel("disguise", lang), pressed: marked,
        onSelect: () => { void runGameCommand(() => replaceState(setDisguiseTarget(getState(), targetId,
          activeDisguiseTargetId(getState()) !== targetId)), {}, `disguise:${targetId}:${!marked}`); } });
    }
    if (washerwomanInGame) {
      for (const effect of WASHERWOMAN_CLOTHES) entries.push({ id: `clothing:${effect}`, group: "clothing",
        control: { id: `clothing:${effect}`, category: "effect", effect }, category: t("contextClothing", lang),
        label: getEffectLabel(effect, lang), pressed: !!getState().playerEffects[targetId]?.has(effect),
        onSelect: () => { void runGameCommand(() => replaceState(toggleClothing(getState(), targetId, effect)), {}, `clothing:${targetId}:${effect}`); } });
      entries.push({ id: "clothing:clean", group: "clothing", category: t("contextClothing", lang),
        label: getTranslation(lang).ui.information.cleanClothes, artwork: cleanClothesIcon,
        pressed: !WASHERWOMAN_CLOTHES.some(effect => getState().playerEffects[targetId]?.has(effect)),
        onSelect: () => { void runGameCommand(() => replaceState(cleanClothes(getState(), targetId)), {}, `clothing:${targetId}:clean`); } });
    }
    if (!permanentlyDead.has(targetId)) {
      const traveller = players.some(p => p.id === targetId && p.is_traveller);
      entries.push({ id: traveller ? "exile" : "execute", slotId: `tribunal:${traveller ? "exile" : "execute"}:`, control: { id: traveller ? "exile" : "execute", category: "tribunal" }, category: t("contextTribunal", lang),
        label: `${traveller ? getTranslation(lang).ui.travellers.actionExile : t("actionExecute", lang)} – ${t("contextManual", lang)}`,
        onSelect: () => traveller ? handleExile(targetId) : handleExecute(targetId) });
    }
    if (getState().collectorCopies[targetId]) entries.push({ id: "stop-copy", control: { id: "stop-copy", category: "copy" }, category: t("contextCopy", lang), label: t("stopCopying", lang),
      artwork: contextActionPresentation({ id: "stop-copy", category: "copy" }, lang).artwork,
      onSelect: () => { void runGameCommand(() => {
        const state = getState(), collectorCopies = { ...state.collectorCopies }, dogWolfStates = { ...state.dogWolfStates };
        delete collectorCopies[targetId]; delete dogWolfStates[targetId];
        replaceState({ ...state, collectorCopies, dogWolfStates });
      }, {}, `stop-copy:${targetId}`); } });
    for (const a of currentApplications(getState())) if (a.cycleId !== getState().gameplay.cycle.id && activeEffectTarget(getState(), a) === targetId) {
      const label = a.effect === "poison" ? t("actionPoison", lang) : a.effect === "illusion" ? t("actionIllusion", lang) : getEffectLabel(a.effect, lang);
      entries.push({ id: `end-effect:${a.id}`, category: t("contextEffects", lang),
        control: { id: `end-effect:${a.id}`, category: "effect", effect: a.effect, sourceId: a.source.playerId ?? undefined,
          role: a.source.mechanicalRole as RoleId, actingRole: a.source.actingRole },
        artwork: contextActionPresentation({ id: `end-effect:${a.id}`, category: "effect", effect: a.effect }, lang).artwork,
        label: `${t("removePrefix", lang)}${label} · ${players.find(p => p.id === a.source.playerId)?.name ?? ""} · ${getRoleLabel(a.source.mechanicalRole as RoleId, lang)}`,
        onSelect: () => { void runGameCommand(() => replaceState(endSourceEffect(getState(), a.id)), {}, `end-effect:${a.id}`); } });
    }
    const corrections = attackCorrections(targetId);
    for (const entry of [...entries, ...corrections]) if (entry.control?.sourceId) {
      entry.control.actingRole ??= getState().roleAssignments[entry.control.sourceId];
    }
    const controls = [...entries.flatMap(a => a.control ? [a.control] : []), ...corrections.flatMap(a => a.control ? [a.control] : [])];
    const duplicateRoles = new Set(controls.flatMap(a => {
      const key = contextCharacterKey(a);
      return key && a.sourceId && controls.some(b => contextCharacterKey(b) === key && b.sourceId && b.sourceId !== a.sourceId) ? [key] : [];
    }));
    for (const correction of corrections) {
      const control = correction.control;
      let label = control ? contextControlLabel(control, { action: actionName(control), manual: t("contextManual", lang), soldier: t("littleGirlSoldier", lang),
        override: t("manualOverride", lang), roleName: role => getRoleLabel(role, lang), sourceName: id => players.find(p => p.id === id)?.name, duplicateRoles }) : correction.label;
      const otherTarget = control?.targetId && control.targetId !== targetId && control.selectedTargetId !== targetId ? control.targetId : null;
      if (otherTarget) label += ` · ${players.find(p => p.id === otherTarget)?.name ?? getTranslation(lang).ui.gameLog.unknownPlayer}`;
      entries.push({ id: `revert:${correction.id}`, slotId: control ? correctionSlotId(getState(), control, targetId) : `revert:${correction.id}`, control,
        group: getState().informationResults.some(r => r.id === correction.id && r.role === "v23") ? "spider"
          : Object.values(getState().phoneSessions).some(s => s.id === correction.id && s.mode === PHONE_MODE.PRIEST_CONFESSION) ? "clothing" : undefined,
        category: control ? category(control.category) : t("contextEffects", lang), label: `${t("revertAction", lang)} ${label}`,
        correctionId: correction.id, disabled: correction.disabled, onSelect: correction.onRevert });
    }
    for (const entry of entries) if (entry.control && !entry.correctionId && entry.id !== "stop-copy") entry.label = contextControlLabel(entry.control, {
      action: `${entry.id.startsWith("end-effect:") ? t("removePrefix", lang) : ""}${actionName(entry.control)}`, manual: t("contextManual", lang), override: t("manualOverride", lang),
      roleName: role => getRoleLabel(role, lang), sourceName: id => players.find(p => p.id === id)?.name, duplicateRoles, soldier: t("littleGirlSoldier", lang) });
    for (const entry of entries) if (entry.control?.effect && entries.some(other => other.control?.id === entry.control?.id
      && other.control?.category === entry.control?.category && other.control?.effect !== entry.control?.effect)) {
      const effect = entry.control.effect;
      entry.label += ` · ${effect === "poison" ? t("actionPoison", lang) : effect === "illusion" ? t("actionIllusion", lang) : getEffectLabel(effect, lang)}`;
    }
    const sorted = placeContextSlots(entries);
    const repeatedLabels = new Map<string, ContextAction[]>();
    for (const entry of sorted) repeatedLabels.set(entry.label, [...(repeatedLabels.get(entry.label) ?? []), entry]);
    for (const siblings of repeatedLabels.values()) if (siblings.length > 1) siblings.forEach((entry, index) => { entry.label += ` · #${index + 1}`; });
    return sorted;
  }, [room?.language, getState, phoneWorld, players, abilityRoleAssignments, attackCorrections, handleDragAction, runGameCommand,
    applyPlayerStatusChange, replaceState, isPlayerActingPoisoned, permanentlyDead, handleExile, handleExecute, washerwomanInGame]);
  const applyPhoneAction = useCallback(({ action, targetPlayerId, targetPlayerIds, sourcePlayerId, santaReveal, shepherdReveal, monkeyReveal, foxReveal, gypsyReveal, investigatorReveal, washerwomanReveal, gamblerReveal }: PhoneAction, receiptId?: string) => {
    if (action === PHONE_MODE.SANTA_DELIVER && sourcePlayerId && santaReveal) {
      replaceState(scheduleSantaGift(getState(), sourcePlayerId, santaReveal));
      handleDragAction("__catch__", targetPlayerId, sourcePlayerId);
      markScriptRoleAction("x01", sourcePlayerId);
      return;
    }
    if (action === PHONE_MODE.SHEPHERD_COMPARE && sourcePlayerId && shepherdReveal) {
      const power = readPowerState(getState(), sourcePlayerId);
      if (roleAssignments[sourcePlayerId] !== "a03") replaceState(setLimitedInformationUses(getState(), sourcePlayerId, "v30", power.shepherdCharges + 1));
      for (const id of shepherdReveal.playerIds) handleDragAction("__catch__", id, sourcePlayerId);
      recordGameEvent({ action: "role_action", actor: getPlayerLogSnapshot(sourcePlayerId), actorRole: "v30", participants: [sourcePlayerId, ...shepherdReveal.playerIds],
        detail: phoneInformationLogDetail({ shepherdReveal }, coerceLanguage(room?.language), id => players.find(p => p.id === id)?.name) });
      markScriptRoleAction("v30", sourcePlayerId);
      return;
    }
    if (action === PHONE_MODE.WEREWOLF_SEER_SAVE && sourcePlayerId) {
      seerActionRef.current(targetPlayerId, sourcePlayerId);
      return;
    }
    if (action === PHONE_MODE.MONKEY_TAMER_REVEAL) {
      if (!sourcePlayerId || !monkeyReveal) return;
      // Revealed Evil Beings exhaust this source's power without killing them.
      // Preserve independent state when the Monkey power belongs to a copy.
      if (shouldExhaustMonkeyPower(monkeyReveal, nightNumber)) {
        const powerState = independentPowerStates[sourcePlayerId];
        if (powerState) handleIndependentPowerStateChange(sourcePlayerId, { ...powerState, monkeyDisabled: true });
        else setMonkeyDisabled(true);
      }
      handleDragAction("__catch__", targetPlayerId, sourcePlayerId);
      markScriptRoleAction("v26", sourcePlayerId);
      return;
    }
    if (action === PHONE_MODE.FOX_TAMER_CHECK) {
      if (!sourcePlayerId || !foxReveal) return;
      for (const pid of foxReveal.playerIds) recordSpiderCatch(pid, sourcePlayerId);
      if (foxReveal.foxRanAway) {
        const powerState = independentPowerStates[sourcePlayerId];
        if (powerState) handleIndependentPowerStateChange(sourcePlayerId, { ...powerState, foxDisabled: true });
        else setFoxDisabled(true);
      }
      markScriptRoleAction("v04", sourcePlayerId);
      return;
    }
    if (action === PHONE_MODE.GYPSY_POISON_CHECK) {
      if (!sourcePlayerId) return;
      for (const pid of (gypsyReveal?.playerIds ?? [targetPlayerId])) recordSpiderCatch(pid, sourcePlayerId);
      if (!gypsyReveal || gypsyReveal.poisoned) {
        handleDragAction("role-v12", targetPlayerId, sourcePlayerId, { fromScriptLine: true, fromPhone: true });
      }
      markScriptRoleAction("v12", sourcePlayerId);
      return;
    }
    if (action === PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK) {
      if (!sourcePlayerId || !investigatorReveal) return;
      for (const pid of investigatorReveal.playerIds) recordSpiderCatch(pid, sourcePlayerId);
      const actor = getPlayerLogSnapshot(sourcePlayerId);
      recordGameEvent({ action: "role_action", actor, actorRole: "v29",
        target: getPlayerLogSnapshot(targetPlayerId), participants: [sourcePlayerId, ...investigatorReveal.playerIds],
        detail: phoneInformationLogDetail({ investigatorReveal }, coerceLanguage(room?.language), id => players.find(p => p.id === id)?.name) });
      markScriptRoleAction("v29", sourcePlayerId);
      return;
    }
    if (action === PHONE_MODE.WASHERWOMAN_CHECK) {
      if (!sourcePlayerId || !washerwomanReveal) return;
      recordSpiderCatch(targetPlayerId, sourcePlayerId);
      recordGameEvent({ action: "role_action", actor: getPlayerLogSnapshot(sourcePlayerId), actorRole: "a07",
        target: getPlayerLogSnapshot(targetPlayerId), participants: [sourcePlayerId, targetPlayerId],
        detail: phoneInformationLogDetail({ washerwomanReveal }, coerceLanguage(room?.language), id => players.find(p => p.id === id)?.name) });
      markScriptRoleAction("a07", sourcePlayerId);
      return;
    }
    if (action === PHONE_MODE.GAMBLER_GUESS) {
      if (nightNumber === 1 || !sourcePlayerId || !gamblerReveal) return;
      const language = (room?.language as Language) || "pt";
      recordTravellerPowerEvent("t02", sourcePlayerId, gamblerReveal.playerIds,
        phoneInformationLogDetail({ gamblerReveal }, language, id => players.find(p => p.id === id)?.name)!);
      if (!gamblerReveal.correct) {
        handlePlayerStatusChange(sourcePlayerId, "dead-this-night", "t02-suicide", sourcePlayerId);
      }
      return;
    }
    if (action === PHONE_MODE.PRIEST_CONFESSION) {
      replaceState(cleanClothes(getState(), targetPlayerId, receiptId));
      return;
    }
    if (isRoleActionPhoneMode(action)) {
      const { dragAction } = getRoleActionPhoneConfig(action);
      (targetPlayerIds ?? [targetPlayerId]).forEach((targetId) => {
        handleDragAction(dragAction, targetId, sourcePlayerId, { fromScriptLine: true, fromPhone: true,
          ...(action === PHONE_MODE.JESTER_ASSASSINATION ? { requestId: receiptId } : {}) });
      });
      return;
    }
    const dragAction = action === PHONE_MODE.COLOSSUS_RETALIATION ? "role-v27"
      : action === PHONE_MODE.SPIDER_TAMER_WEB ? "role-v23"
      : action === PHONE_MODE.SLEEPWALKER_VISIT ? "role-v16"
      : action === PHONE_MODE.EVIL_WITCH_POISON ? "poison"
      : action === PHONE_MODE.SHAMAN_SAVE ? "shaman" : action;
    handleDragAction(dragAction, targetPlayerId, sourcePlayerId, { fromScriptLine: true, fromPhone: true });
  }, [roleAssignments, getPlayerLogSnapshot, handleDragAction, handleIndependentPowerStateChange, handlePlayerStatusChange, independentPowerStates, markScriptRoleAction, nightNumber, players, recordGameEvent, recordSpiderCatch, recordTravellerPowerEvent, room?.language, setFoxDisabled, setMonkeyDisabled, getState, replaceState]);
  const completePhoneLine = useCallback((session: PhoneSession) => {
    if (session.mode === PHONE_MODE.WEREWOLF_HUNT && !session.sourcePlayerId && session.pendingTargetPlayerId) {
      const targetId = session.pendingTargetPlayerId;
      if (session.lineKey.endsWith(":cubSecondHunt")) logCubHunt(targetId);
      setPackHuntTargets(previous => previous.includes(targetId) ? previous : [...previous, targetId]);
    }
    handleScriptLineCompleted(session.lineKey, true, session.progressOrder ?? null, getCompletedPhoneActionParticipants(session), !session.ignored);
  }, [handleScriptLineCompleted, logCubHunt, setPackHuntTargets]);
  const validateScheduledSession = (session: PhoneSession | null) => {
    if (session?.mode === PHONE_MODE.JESTER_ASSASSINATION) {
      const state = getState();
      const saved = state.phoneSessions[`${session.mode}:${session.sourcePlayerId}`];
      if (saved?.id === session.id && saved.completed) return;
      const execution = session.sourcePlayerId ? pendingJesterExecution(state, session.sourcePlayerId) : null;
      if (!execution || execution.deathId !== session.jesterExecutionId || !session.lineKey.startsWith(`${state.nightNumber}:`)
        || !jesterTargets(state, execution).some(id => players.some(p => p.id === id && p.seat_position !== null))) throw new Error("The Jester action is unavailable.");
      if (session.completed && (!session.pendingTargetPlayerId || !jesterTargets(state, execution).includes(session.pendingTargetPlayerId))) throw new Error("The execution participants changed.");
      return;
    }
    if (session?.mode !== PHONE_MODE.VIGILANTE_ASSASSINATION) return;
    const state = getState();
    const saved = state.phoneSessions[`${session.mode}:${session.sourcePlayerId}`];
    if (saved?.id === session.id && saved.completed) return;
    if (!vigilanteEligible(state) || !session.sourcePlayerId || powerRoles(state)[session.sourcePlayerId] !== "v32"
      || !getPhoneParticipants(session.mode, session.sourcePlayerId, phoneWorld).includes(session.sourcePlayerId)
      || vigilanteCompleted(state, session.sourcePlayerId)
      || !scriptLinesRef.current.some(line => line.key === session.lineKey && line.key.startsWith(`${state.nightNumber}:`))) {
      throw new Error("The Vigilante action is unavailable.");
    }
  };
  const phone = useGMPhoneActions({
    roomId, contextKey: `${room?.status}:${gameCyclePhase}:${nightNumber}`,
    enabled: gmSnapshotLoaded && room?.status === "playing" && gameCyclePhase === "night",
    canAcceptCommand: () => !(checkpointExecuting.current || !checkpointReady.current),
    checkpointRevision: getCheckpointRevision, authorityRevision: checkpointAuthorityVersion,
    savedSessions: gmGameState.phoneSessions, informationResults: gmGameState.informationResults,
    world: phoneWorld, onAction: applyPhoneAction, onComplete: completePhoneLine,
    commitSession: async (session, intent) => !!await runGameCommand(() => {
      validateScheduledSession(session);
      if (intent === "progress") {
        if (session) gmSet.phoneSessions(previous => ({ ...previous, [`${session.mode}:${session.sourcePlayerId ?? "pack"}`]: session }));
        return;
      }
      if (session?.progressOrder !== null && session?.progressOrder !== undefined) clearEffectsFromDeadSources(session.progressOrder);
      if (session?.mode === PHONE_MODE.WEREWOLF_ALLIES) completePhoneLine(session);
      gmSet.phoneSessions(previous => ({ ...Object.fromEntries(Object.entries(previous).map(([key, saved]) => [key, { ...saved, visible: false }])),
        ...(session ? { [`${session.mode}:${session.sourcePlayerId ?? "pack"}`]: { ...session, visible: true } } : {}) }));
    }, {}, intent === "progress" ? `phone-progress:${JSON.stringify(session)}` : `phone-visibility:${session?.id ?? "close"}`),
    commitSessions: async sessions => !!await runGameCommand(() => {
      sessions.forEach(validateScheduledSession);
      for (const session of sessions) if (session.visible !== false && session.progressOrder !== null && session.progressOrder !== undefined) clearEffectsFromDeadSources(session.progressOrder);
      gmSet.phoneSessions(previous => ({ ...Object.fromEntries(Object.entries(previous).map(([key, saved]) => [key, { ...saved, visible: false }])),
        ...Object.fromEntries(sessions.map(session => [`${session.mode}:${session.sourcePlayerId ?? "pack"}`, session])) }));
    }, {}, `phone-group:${sessions.map(session => `${session.id}:${session.visible}`).join(":")}`),
    commitAction: async (action, session) => {
      const id = phoneCompletionKey(session);
      const key = `${session.mode}:${session.sourcePlayerId ?? "pack"}`;
      if (getState().gameplay.completedPhoneActionIds.includes(id)) return getState().phoneSessions[key] ?? session;
      const saved = await runGameCommand(() => {
        if (getState().gameplay.completedPhoneActionIds.includes(id)) return;
        validateScheduledSession(session);
        if (!Object.values(getState().phoneSessions).some(saved => saved.id === session.id)) {
          gmSet.phoneSessions(previous => Object.fromEntries(Object.entries(previous).map(([key, saved]) => [key, { ...saved, visible: false }])));
        }
        const completed = { ...session, requiredDeathIds: session.sourcePlayerId ? powerDeathSupport(getState(), session.sourcePlayerId) : [] };
        const priorAttackIds = new Set(getState().gameplay.attacks.events.map(event => event.id));
        if (action) applyPhoneAction(action, session.id);
        if (session.mode === PHONE_MODE.JESTER_ASSASSINATION) completed.resolvedTargetPlayerIds = getState().jesterExecutions.flatMap(e => e.resolution?.sessionId === session.id && e.resolution.actualId ? [e.resolution.actualId] : []);
        if (session.mode === PHONE_MODE.VIGILANTE_ASSASSINATION) completed.resolvedTargetPlayerIds = getState().gameplay.attacks.events
          .flatMap(event => event.kind === "attack" && !priorAttackIds.has(event.id) && event.source.mechanicalRole === "v32" ? [event.targetId] : []);
        completePhoneLine(completed);
        gmSet.phoneSessions(previous => ({ ...previous, [key]: completed }));
        gmSet.gameplay(previous => ({ ...previous, completedPhoneActionIds: [...previous.completedPhoneActionIds, id] }));
      }, {}, `phone:${id}`);
      return saved && getState().phoneSessions[key]?.id === session.id ? getState().phoneSessions[key] : false;
    },
  });
  const toggleScriptPhone = (mode: PhoneMode, lineKey: string, sourcePlayerId: string | null, progressOrder: number | null) => {
    const groupKey = scriptLinesRef.current.find(line => line.key === lineKey)?.groupKey;
    if (!groupKey) return phone.toggle(mode, lineKey, sourcePlayerId, progressOrder);
    return phone.toggleGroup(scriptLinesRef.current.filter(line => line.groupKey === groupKey && (line.phoneMode || mode))
      .map(line => ({ mode: line.phoneMode ?? mode, lineKey: line.key, sourcePlayerId: line.sourcePlayerId ?? line.participantIds[0] ?? null, progressOrder: line.progressOrder })));
  };
  const actionMirrors = useGMPlayerActionMirrors(roomId, gmSnapshotLoaded && room?.status === "playing", (mode) => (
    abilityRoleAssignments[mode.actorPlayerId] === getPlayerActionRole(mode.kind)
    && ((!permanentlyDead.has(mode.actorPlayerId) && playerStatuses[mode.actorPlayerId] !== "dead-this-night")
      || prophecyPowerPlayerIds.has(mode.actorPlayerId))
    && !powerlessPlayerIds.has(mode.actorPlayerId)
  ));
  santaDragRef.current = (sourcePlayerId, targetPlayerId) => {
    void phone.confirmTarget({ mode: PHONE_MODE.SANTA_DELIVER, lineKey: `${nightNumber}:drag:santa:${sourcePlayerId}`, sourcePlayerId }, targetPlayerId);
  };
  monkeyDragRef.current = (sourcePlayerId, targetPlayerId) => {
    void phone.confirmTarget({ mode: PHONE_MODE.MONKEY_TAMER_REVEAL, lineKey: `${nightNumber}:drag:monkey:${sourcePlayerId}`, sourcePlayerId }, targetPlayerId);
  };

  const handleListDrop = (e: React.DragEvent, targetPlayerId: string) => {
    e.preventDefault();
    const action = e.dataTransfer.getData("action");
    const sourcePlayerId = e.dataTransfer.getData("sourcePlayerId") || null;
    if (action) handleDragAction(action, targetPlayerId, sourcePlayerId, {
      fromScriptLine: e.dataTransfer.getData("fromScriptLine") === "1",
      scriptConditionKey: e.dataTransfer.getData("scriptConditionKey") || null,
    });
  };

  const handleListDragOver = (e: React.DragEvent) => e.preventDefault();

  const resolvePlayerActionRequest = useCallback(async (request: PlayerActionRequest, accepted: boolean) => {
    if (!roomId || resolvedPlayerActionRequestIdsRef.current.has(request.id)
      || roomLifecycleInFlight.current || (checkpointExecuting.current || !checkpointReady.current) || gameOverWriteInFlight.current || playerActionResolutionsInFlight.current.size > 0) return null;
    playerActionResolutionsInFlight.current.add(request.id);
    setResolvingPlayerAction(true);
    const actorExists = players.some((player) => player.id === request.actorPlayerId);
    const targetExists = request.kind === "t09-resurrect" ? isRoleId(request.targetPlayerId)
      : players.some((player) => player.id === request.targetPlayerId);
    const actionRole = getPlayerActionRole(request.kind);
    const actorCanAct = abilityRoleAssignments[request.actorPlayerId] === actionRole
      && ((!permanentlyDead.has(request.actorPlayerId) && playerStatuses[request.actorPlayerId] !== "dead-this-night")
        || prophecyPowerPlayerIds.has(request.actorPlayerId))
      && !powerlessPlayerIds.has(request.actorPlayerId);
    const targetIsDead = playerStatuses[request.targetPlayerId] === "dead-this-night"
      || playerStatuses[request.targetPlayerId] === "dead"
      || permanentlyDead.has(request.targetPlayerId);
    const latestDeadPlayerId = [...lastNightDeadPlayerIds].reverse().find(playerId => abilityGhosts.some(p => p.id === playerId))
      ?? abilityGhosts[0]?.id
      ?? null;
    const shouldApply = accepted && actorExists && actorCanAct && targetExists && (
      (request.kind === "t11-assassinate" && !permanentlyDead.has(request.actorPlayerId) && (travellerUses[request.actorPlayerId] ?? 0) < 2)
      || (request.kind === "t09-resurrect" && !permanentlyDead.has(request.actorPlayerId) && (travellerUses[request.actorPlayerId] ?? 0) < 2)
      || (request.kind === "v10-assassinate" && !targetIsDead && request.actorPlayerId !== request.targetPlayerId)
      || (request.kind === "v18-resurrect" && abilityGhosts.some(p => p.id === request.targetPlayerId) && !pendingAngelTargetIds(getState()).includes(request.targetPlayerId))
      || (request.kind === "v23-web" && !targetIsDead)
      || (request.kind === "t05-copy" && !!latestDeadPlayerId && !collectorCopies[request.actorPlayerId] && !usedTravellerPowerIds.has(request.actorPlayerId))
    );
    const requestUsesByPlayerId = playerActionPowerUsesByRole[actionRole] ?? {};
    const maxUses = actionRole === "v23" ? 1 : 2;
    const preservesSpiderFreeWebChange = request.kind === "v23-web"
      && spiderWebbedDiedSourcePlayerIds.includes(request.actorPlayerId);
    const independentActionUses = getIndependentActionUses(
      independentPowerStates[request.actorPlayerId] ?? getStoredDogWolfFallbackState(request.actorPlayerId)?.powerState,
      actionRole,
    );
    const hasIndependentActionState = independentActionUses !== undefined;
    const spendsUse = !preservesSpiderFreeWebChange
      && !(request.actorPlayerId === mimePlayerId && mimeMechanicalRole === actionRole)
      && request.kind !== "t09-resurrect"
      && (requestUsesByPlayerId[request.actorPlayerId] !== undefined || hasIndependentActionState);

    const currentUses = requestUsesByPlayerId[request.actorPlayerId]
      ?? independentActionUses
      ?? playerActionState.powerUses[actionRole]?.[request.actorPlayerId]
      ?? 0;
    const canApply = shouldApply && (!spendsUse || currentUses < maxUses);
    const canSpendUse = (actionRole !== "v10" && actionRole !== "v18") || !isPlayerActingPoisoned(request.actorPlayerId)
      || players.some((player) => isPoisonedDayActionTarget(player, actionRole, request.actorPlayerId, request.targetPlayerId, permanentlyDead));
    const decision: NonNullable<CheckpointCommand["decision"]> = { requestId: request.id, accepted: canApply,
      ...(canApply && spendsUse && canSpendUse ? { uses: currentUses + 1 } : {}),
    };
    try {
      const committed = await runGameCommand(() => {
        if (!decision.accepted) return;
        if (request.kind === "t11-assassinate") {
          const plan = planDoomsayerActivation(getState(), players, request.actorPlayerId, isPlayerActingPoisoned(request.actorPlayerId));
          if (!plan) throw new Error("The Doomsayer activation is unavailable.");
          const { targets } = plan;
          for (const target of targets) handlePlayerStatusChange(target, "dead-this-night", "t11", request.actorPlayerId, { kind: "individual", mechanicalRole: "t11", selectedTargetId: target });
          setDayKilledPlayerIds(previous => [...new Set([...previous, ...targets])]);
          setTravellerUses(previous => ({ ...previous, [request.actorPlayerId]: plan.uses }));
          decision.uses = getState().travellerUses[request.actorPlayerId];
        } else if (request.kind === "t09-resurrect") {
          if (!isRoleId(request.targetPlayerId)) throw new Error("Invalid Archangel target role.");
          const ghosts = abilityGhosts;
          const chosenId = chooseArchangelGhost(ghosts.map(player => ({ id: player.id, role: roleAssignments[player.id] })),
            request.targetPlayerId, false);
          handleDragAction("role-t09", chosenId ?? "", request.actorPlayerId);
          decision.uses = getState().travellerUses[request.actorPlayerId];
        } else if (request.kind === "t05-copy" && latestDeadPlayerId) {
          if (!beginBoneCollectorCopy(latestDeadPlayerId, request.actorPlayerId)) throw new Error("The Bone Collector target is unavailable.");
        } else {
          handleDragAction(`role-${actionRole}`, request.targetPlayerId, request.actorPlayerId, {
            preserveSpiderFreeWebChange: preservesSpiderFreeWebChange,
            requestId: request.id,
          });
        }
      }, { decision }, (request.kind === "t11-assassinate" || request.kind === "v18-resurrect" || request.kind === "v10-assassinate" && roleAssignments[request.actorPlayerId] === "v10")
        ? `day-request:${request.id}:${accepted}` : undefined);
      if (!committed) return null;
      resolvedPlayerActionRequestIdsRef.current.add(request.id);
      void broadcastNotification(`player-actions-${roomId}`, "player-action-resolved", {
          requestId: request.id,
          kind: request.kind,
          actorPlayerId: request.actorPlayerId,
          accepted: decision.accepted,
          role: actionRole,
          uses: decision.uses ?? currentUses,
          revision: normalizePlayerActionState(committed.playerActionState).revision,
      });
      return { accepted: decision.accepted };
    } finally {
      playerActionResolutionsInFlight.current.delete(request.id);
      setResolvingPlayerAction(false);
    }
  }, [roomId, checkpointReady, checkpointExecuting, players, abilityGhosts, abilityRoleAssignments, permanentlyDead, playerStatuses, prophecyPowerPlayerIds, powerlessPlayerIds, lastNightDeadPlayerIds, travellerUses, collectorCopies, usedTravellerPowerIds, playerActionPowerUsesByRole, spiderWebbedDiedSourcePlayerIds, independentPowerStates, getStoredDogWolfFallbackState, mimePlayerId, mimeMechanicalRole, playerActionState.powerUses, isPlayerActingPoisoned, runGameCommand, handleDragAction, getState, roleAssignments, beginBoneCollectorCopy, handlePlayerStatusChange, setDayKilledPlayerIds, setTravellerUses]);

  const getListDragProps = (playerId: string) => {
    if (!isPlaying) return {};
    if (playerEffects[playerId]?.has("coal") || gameCyclePhase === "night" && playerEffects[playerId]?.has("cursed")) return {};
    const role = abilityRoleAssignments[playerId];
    if (role === "v26") return {}; // Scheduled reveal opens from its script line.
    if (role === "v27" && !colossusReadyPlayerIds.has(playerId)) return {};
    if (role === "t03" && (usedTravellerPowerIds.has(playerId) || playerStatuses[playerId] === "dead-this-night")) return {};
    const dogState = dogWolfStates[playerId];
    const roleAction = ROLE_DRAG_ACTIONS[role];
    if (roleAction && (!permanentlyDead.has(playerId) || prophecyPowerPlayerIds.has(playerId))) {
      if (role === "m07" && (gameCyclePhase !== "night" || !motherCurseActionSourcePlayerIds.includes(playerId))) return {};
      // a05 disabled when poisoned
      if (role === "a05" && isPlayerActingPoisoned(playerId)) return {};
      if (dogState && role === "s01") return {};
      if (dogState && role === "a04" && (dogState.actorIdolUses >= 2 || dogState.independentRole)) return {};
      if (!dogState && role === "a04" && actorIdolUses >= 2) return {};
      return {
        draggable: true,
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData("action", roleAction);
          e.dataTransfer.setData("sourcePlayerId", playerId);
          e.dataTransfer.effectAllowed = "move";
        },
      };
    }
    if (role === POISON_DRAG_ROLE && !permanentlyDead.has(playerId)) {
      return {
        draggable: true,
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData("action", "poison");
          e.dataTransfer.setData("sourcePlayerId", playerId);
          e.dataTransfer.effectAllowed = "move";
        },
      };
    }
    if (role === KILL_DRAG_ROLE) {
      return {
        draggable: true,
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData("action", "kill");
          e.dataTransfer.setData("sourcePlayerId", playerId);
          e.dataTransfer.effectAllowed = "move";
        },
      };
    }
    if (role === SHAMAN_ROLE && !permanentlyDead.has(playerId)) {
      return {
        draggable: true,
        onDragStart: (e: React.DragEvent) => {
          if (isPlayerActingPoisoned(playerId)) {
            e.preventDefault();
            toast.warning(getToast("warnShamanPoisoned", (room?.language as Language) || "pt"));
            return;
          }
          e.dataTransfer.setData("action", "shaman");
          e.dataTransfer.setData("sourcePlayerId", playerId);
          e.dataTransfer.effectAllowed = "move";
        },
      };
    }
    if (role === ILLUSION_DRAG_ROLE && !permanentlyDead.has(playerId)) {
      return {
        draggable: true,
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData("action", "illusion");
          e.dataTransfer.setData("sourcePlayerId", playerId);
          e.dataTransfer.effectAllowed = "move";
        },
      };
    }
    return {};
  };

  const getRevealRecipientIds = useCallback((role: EyeRole, sourcePlayerId?: string | null) => {
    const source = sourcePlayerId ?? getRolePlayerId(role);
    if (!source) return [];
    const scriptGroup = scriptLinesRef.current.find(line => line.sourcePlayerId === source && line.requires.includes(role))?.groupKey;
    const grouped = scriptGroup ? scriptLinesRef.current.filter(line => line.groupKey === scriptGroup).flatMap(line => line.sourcePlayerId ? [line.sourcePlayerId] : line.participantIds) : [];
    const ids = grouped.length ? grouped : [source, ...activeDogWolfPlayerIds.filter(id => role !== "m02" && role !== "a03" && dogWolfStates[id]?.ownerPlayerId === source && abilityRoleAssignments[id] === role)];
    return [...new Set(ids)].filter(id => (!permanentlyDead.has(id) || prophecyGhostPlayerIds.has(id)) && !powerlessPlayerIds.has(id));
  }, [abilityRoleAssignments, activeDogWolfPlayerIds, dogWolfStates, getRolePlayerId, permanentlyDead, prophecyGhostPlayerIds, powerlessPlayerIds]);

  const getMimeCopyCandidates = useCallback((mimeId: string) => {
    const travellerPlayerIds = new Set(players.filter((player) => player.is_traveller).map((player) => player.id));
    return resolveMimeCopyCandidates({
      mimeId,
      roleAssignments,
      effectiveRoleAssignments,
      abilityRoleAssignments,
      travellerPlayerIds,
      playerStatuses,
      playerEffects,
      permanentlyDead,
      dogWolfPlayerIds,
      dogWolfStates,
      drunkardReplacementRole,
      illusionPlayerIds,
      poisonedPlayerIds,
      lastNightDeadPlayerIds,
      seerVictims,
      abilityGhosts,
    });
  }, [
    abilityRoleAssignments,
    dogWolfPlayerIds,
    dogWolfStates,
    drunkardReplacementRole,
    effectiveRoleAssignments,
    seerVictims,
    abilityGhosts,
    illusionPlayerIds,
    lastNightDeadPlayerIds,
    permanentlyDead,
    playerEffects,
    playerStatuses,
    players,
    poisonedPlayerIds,
    roleAssignments,
  ]);

  const revealEye = useCallback((role: EyeRole, sourcePlayerId?: string | null, seerTargetId?: string) => {
    const recipients = getRevealRecipientIds(role, sourcePlayerId);
    if (!recipients.length) return;
    const operation = () => {
      gmSet.informationResults(previous => previous.map(r => ({ ...r, visible: false })));
      for (const receiver of recipients) {
        const existing = findInformation(getState(), receiver, role);
        replaceState(resolveEyeInformation(getState(), receiver, role, {
          players, abilities: abilityRoleAssignments, illusions: illusionPlayerIds, poisoned: isPlayerActingPoisoned(receiver),
          conditions: existing?.conditions,
          seerTargetId, mimeCandidates: role === "a03" && !existing ? getMimeCopyCandidates(receiver) : undefined,
        }));
        if (!existing) {
          if (role === "m02" && seerTargetId) { recordSpiderCatch(seerTargetId, receiver); setNightRoleUse("m02", receiver, true); }
          const result = findInformation(getState(), receiver, role);
          if (!result) continue;
          recordGameEvent({ action: role === "a03" ? "role_change" : "role_action", actionId: result.id,
            actor: getPlayerLogSnapshot(receiver), actorRole: role,
            ...(role === "a03" ? { target: { ...getPlayerLogSnapshot(receiver)!, role: getState().mimeMechanicalRole },
              detail: `${getRoleLabel("a03", coerceLanguage(room?.language))} -> ${getRoleLabel(getState().mimeMechanicalRole!, coerceLanguage(room?.language))}` } : {}) });
          markScriptRoleAction(role, receiver, [receiver]);
        }
      }
    };
    if (planning()) operation();
    else void runGameCommand(operation, {}, `information:${role}:${sourcePlayerId ?? "original"}:open:${nightNumber}`);
  }, [getPlayerLogSnapshot, room?.language, recordGameEvent, abilityRoleAssignments, getMimeCopyCandidates, getRevealRecipientIds, getState, gmSet, illusionPlayerIds, isPlayerActingPoisoned, markScriptRoleAction, nightNumber, planning, players, recordSpiderCatch, replaceState, runGameCommand, setNightRoleUse]);

  const handleFortuneTellerReveal = (id?: string | null) => revealEye("e04", id);
  const handleLittleGirlReveal = (id?: string | null) => revealEye("v01", id);
  const handleLamplighterReveal = (id?: string | null) => revealEye("v21", id);
  const handleMimeReveal = (id?: string | null) => revealEye("a03", id ?? mimePlayerId);
  const handleSpiderReveal = (id?: string | null) => revealEye("v23", id);
  const handleSpyReveal = (id?: string | null) => revealEye("f02", id);
  const huntVictims = players.filter(player => playerStatuses[player.id] === "dead-this-night"
    && replayAttacks(gmGameState.gameplay.attacks).successful.some(a => a.targetId === player.id && a.attackKind === "group-hunt"));
  const hasHuntVictims = huntVictims.length > 0;
  seerActionRef.current = (targetId, sourceId) => revealEye("m02", sourceId, targetId);

  function openSeerChoice(sourceId?: string | null) {
    const source = sourceId ?? getRolePlayerId("m02");
    if (!source) return;
    if (findInformation(getState(), source, "m02")) { revealEye("m02", source); return; }
    const pairedIds = [source, ...activeDogWolfPlayerIds.filter(id => id !== source && dogWolfStates[id]?.ownerPlayerId === source && abilityRoleAssignments[id] === "m02")];
    const eligible = pairedIds.filter(id => !usedNightPowerKeys.has(nightPowerUseKey(nightNumber, "m02", id, 0)));
    if (eligible.length > 1) {
      void phone.toggleGroup(eligible.map(id => ({ mode: PHONE_MODE.WEREWOLF_SEER_SAVE, lineKey: `${nightNumber}:seer:${id}`, sourcePlayerId: id })));
    } else if (eligible.length === 1) {
      phone.toggle(PHONE_MODE.WEREWOLF_SEER_SAVE, `${nightNumber}:seer:${eligible[0]}`, eligible[0]);
    }
  }

  function toggleVampireChoice(sourceId?: string | null) {
    const source = sourceId ?? getRolePlayerId("m03");
    if (!source) return;
    const state = independentPowerStates[source];
    if (state?.vampireWolfUsed ?? vampireWolfUsed) {
      setNightRoleUse("m03", source, false);
      if (state) handleIndependentPowerStateChange(source, { ...state, vampireWolfUsed: false });
      else setVampireWolfUsed(false);
    } else if (hasHuntVictims) {
      const pairedIds = [source, ...activeDogWolfPlayerIds.filter(id => id !== source && dogWolfStates[id]?.ownerPlayerId === source && abilityRoleAssignments[id] === "m03")];
      const eligible = pairedIds.filter(id => !(independentPowerStates[id]?.vampireWolfUsed ?? false));
      if (eligible.length > 1) {
        void phone.toggleGroup(eligible.map(id => ({ mode: PHONE_MODE.VAMPIRE_WEREWOLF_TURN, lineKey: `${nightNumber}:vampire:${id}`, sourcePlayerId: id })));
      } else {
        phone.toggle(PHONE_MODE.VAMPIRE_WEREWOLF_TURN, `${nightNumber}:vampire:${source}`, source);
      }
    }
  }

  function updateIndependentNightPower(playerId: string, state: PowerState) {
    if (!planning()) {
      attackCommandRef.current(() => updateIndependentNightPower(playerId, state), `power-use:${playerId}`);
      return;
    }
    const role = abilityRoleAssignments[playerId];
    if (dayPhase === "tribunal" && ["v13", "v14", "t01"].includes(role) && !tribunalEligibility(getState(), players).canUseParticipationPower(playerId)) return;
    if (role === "m03" && state.vampireWolfUsed !== independentPowerStates[playerId]?.vampireWolfUsed) {
      toggleVampireChoice(playerId);
      return;
    }
    const change = changedPowerUse(readPowerState(getState(), playerId), state);
    if (role && role !== "s01" && role !== "m01" && change) change.indexes.forEach(index => setNightRoleUse(role, playerId, change.used, index));
    handleIndependentPowerStateChange(playerId, state);
  }

  const activeInformation = room?.status === "playing" && gameCyclePhase === "night" ? gmGameState.informationResults.filter(r => r.visible && r.cycleId === gmGameState.gameplay.cycle.id) : [];
  const closeInformation = (id: string) => { void runGameCommand(() => gmSet.informationResults(previous => previous.map(r => r.id === id ? { ...r, visible: false } : r)), {}, `information:close:${id}`); };

  // Tribunal lines
  const tribunalLines = useMemo(() => {
    const lines: TribunalLine[] = [];
    const lng: Language = (room?.language as Language) || "pt";
    const diedSimple = t("diedSimple", lng);
    const diedOfTetanus = t("diedOfTetanus", lng);
    const has2Votes = t("has2VotesAgainst", lng);
    const votesDouble = t("votesDouble", lng);
    const noVote = t("noVote", lng);

    for (const id of paranoidVictimIds(gmGameState)) {
      const name = players.find(player => player.id === id)?.name;
      if (name) lines.push({ id: `paranoid:${id}`, text: `{${name}} ${diedSimple}` });
    }
    if (hasPoisonedSecretLover(abilityRoleAssignments, poisonedPlayerIds, permanentlyDead)) {
      lines.push({ id: "secret-lover", text: getTranslation(lng).scriptDynamic.secretLoverBetrayed });
    }

    if (hasPoisonedLivingPower(abilityRoleAssignments, "v31", poisonedPlayerIds, permanentlyDead)) lines.push({ id: "fraud", text: RULEBOOK_TRIBUNAL_ANNOUNCEMENTS.fraud[lng] });
    const mediumInstruction = mediumTribunalInstruction(gmGameState, players, lng);
    if (mediumInstruction) lines.push({ id: mediumInstruction === RULEBOOK_TRIBUNAL_ANNOUNCEMENTS.mediumActive[lng] ? "medium-active" : "medium-inactive", text: mediumInstruction });

    for (const [pid, src] of Object.entries(killSources)) {
      if (src !== "v07") continue;
      if (playerStatuses[pid] !== "dead-this-night") continue;
      const name = players.find((p) => p.id === pid)?.name;
      if (name) lines.push({ id: `tetanus:${pid}`, text: `{${name}} ${diedOfTetanus}` });
    }

    for (const [pid, effects] of Object.entries(playerEffects)) {
      const name = players.find(p => p.id === pid)?.name;
      if (!name) continue;
      if (effects.has("vote_against")) lines.push({ id: `vote-against:${pid}`, text: `{${name}} ${has2Votes}` });
      if (effects.has("vote_double")) lines.push({ id: `double-vote:${pid}`, text: `{${name}} ${votesDouble}` });
      if (effects.has("vote_revoked")) lines.push({ id: `no-vote:${pid}`, text: `{${name}} ${noVote}` });
      if (effects.has("devil_advocate_execution")) lines.push({ id: `advocate:${pid}`, text: `{${name}} ${getEffectLabel("devil_advocate_execution", lng)}` });
    }

    for (const poisonedId of poisonedPlayerIds) {
      const poisonedRole = abilityRoleAssignments[poisonedId];
      if (poisonedRole === "v12" && poisonedId !== mimePlayerId) {
        const name = players.find(p => p.id === poisonedId)?.name;
        if (name && !(playerEffects[poisonedId]?.has("vote_double"))) {
          lines.push({ id: `double-vote:${poisonedId}`, text: `{${name}} ${votesDouble}` });
        }
      }
    }

    for (const [pid, role] of Object.entries(abilityRoleAssignments)) {
      if (hasGhostDoubleVote(gmGameState, pid, role) && !playerEffects[pid]?.has("vote_double")) {
        const name = players.find(p => p.id === pid)?.name;
        if (name) lines.push({ id: `ghost-vote:${pid}`, text: `{${name}} (${getRoleLabel(role, lng)}) ${votesDouble}` });
      }
    }

    return lines;
  }, [abilityRoleAssignments, playerEffects, players, poisonedPlayerIds, permanentlyDead, killSources, playerStatuses, room?.language, mimePlayerId, gmGameState]);

  // Day dead names
  const dayDeadNames = useMemo(() => {
    return lastNightDeadPlayerIds
      .map(pid => players.find(p => p.id === pid)?.name)
      .filter(Boolean) as string[];
  }, [lastNightDeadPlayerIds, players]);

  const deathTriggeredSourcePlayerIds = useMemo(() => ({
    jesterExecuted: [...new Set([...Object.keys(jesterTargetPools(gmGameState, players)), ...Object.values(gmGameState.phoneSessions).flatMap(s => s.mode === PHONE_MODE.JESTER_ASSASSINATION && s.completed && s.sourcePlayerId ? [s.sourcePlayerId] : [])])],
    colossusAttacked: colossusAttackedPlayerIds,
    hunterDied: lastNightDeadPlayerIds.filter((playerId) => (
      roleAssignments[playerId] === "v08"
      || abilityRoleAssignments[playerId] === "v08"
      || (playerId === actorPlayerId && effectiveActorCopiedRole === "v08")
    )),
    soldierDied: lastNightDeadPlayerIds.filter((playerId) => playerEffects[playerId]?.has("soldier")),
    spiderWebbedDied: spiderWebbedDiedSourcePlayerIds,
  }), [gmGameState, players, colossusAttackedPlayerIds, abilityRoleAssignments, actorPlayerId, effectiveActorCopiedRole, lastNightDeadPlayerIds, playerEffects, roleAssignments, spiderWebbedDiedSourcePlayerIds]);

  // Condition keys for conditional script lines
  const conditionKeys = useMemo(() => {
    const keys: Record<string, boolean> = {};
    keys.jesterExecuted = deathTriggeredSourcePlayerIds.jesterExecuted.length > 0;
    keys.vigilanteCanAct = vigilanteEligible(gmGameState);
    keys.vigilanteEligible = vigilanteEligible(gmGameState) || vigilanteCompleted(gmGameState);

    const rustedKnightDied = Object.entries(playerStatuses).some(
      ([pid, s]) => s === "dead-this-night" && abilityRoleAssignments[pid] === "v07"
    );
    keys["rustedKnightDied"] = rustedKnightDied;

    const hunterId = getRolePlayerId("v08");
    keys["hunterDied"] = deathTriggeredSourcePlayerIds.hunterDied.length > 0;
    keys["colossusAttacked"] = deathTriggeredSourcePlayerIds.colossusAttacked.length > 0;

    const redHoodId = Object.entries(abilityRoleAssignments).find(([, r]) => r === "v08b")?.[0];
    const hunterAlive = hunterId && !permanentlyDead.has(hunterId);
    keys["redHoodExecuted"] = !!(redHoodId && killSources[redHoodId] === "executado" &&
      lastNightDeadPlayerIds.includes(redHoodId) && hunterAlive);

    keys["soldierDied"] = deathTriggeredSourcePlayerIds.soldierDied.length > 0;

    keys["whitewolfNight"] = nightNumber % 3 === 0;
    const whiteWolfId = Object.entries(abilityRoleAssignments).find(([, role]) => role === "s02")?.[0];
    const whiteWolfPlayers: WhiteWolfPlayerState[] = players.map((player) => ({
      id: player.id,
      role: abilityRoleAssignments[player.id],
      alive: !permanentlyDead.has(player.id)
        && playerStatuses[player.id] !== "dead",
      werewolfTurned: !!playerEffects[player.id]?.has("werewolf_turned"),
    }));
    keys["whitewolfSolo"] = !!whiteWolfId && !hasOtherLivingWerewolf(whiteWolfPlayers, whiteWolfId);
    keys.cubSecondHunt = cubSecondHunt && !astronomerBlocksWerewolvesTonight;
    keys["astronomerBlocksWerewolvesTonight"] = astronomerBlocksWerewolvesTonight;

    keys["enemyDied"] = enemyDiedSinceLastNight(gmGameState);

    // Has red X players
    keys["hasRedXPlayers"] = Object.entries(playerStatuses).some(([, s]) => s === "dead-this-night");

    keys["graveRobberHasTargets"] = Object.entries(playerStatuses).some(
      ([pid, status]) => status === "dead-this-night" && effectiveRoleAssignments[pid] !== "a05",
    );

    // HouseMaid visible: only when someone is poisoned
    keys["houseMaidVisible"] = poisonedPlayerIds.size > 0;
    keys["poisonedCharacterPresent"] = poisonedPlayerIds.size > 0;

    // Piromaníaco visible: only when someone has Inocentado status
    keys["pyromaniacVisible"] = Object.values(playerEffects).some((e) => e.has("acquitted"));

    const hasAliveLover = Object.entries(playerEffects).some(([playerId, effects]) => (
      effects.has("lover")
      && !permanentlyDead.has(playerId)
      && playerStatuses[playerId] !== "dead"
      && playerStatuses[playerId] !== "dead-this-night"
    ));

    // Cupid has charges left and at least one living lover to protect
    keys["cupidHasCharges"] = hasAliveLover && (
      mimeMechanicalRole === "s01"
      || cupidCharges < CHARGE_POWERS.s01.max
      || Object.entries(independentPowerStates)
        .some(([playerId, state]) => abilityRoleAssignments[playerId] === "s01" && state.cupidCharges < CHARGE_POWERS.s01.max)
    );

    // Big Bad Wolf has charges
    keys["bigBadWolfHasCharges"] = mimeMechanicalRole === "m01" || bigBadWolfCharges < CHARGE_POWERS.m01.max || Object.entries(independentPowerStates)
      .some(([playerId, state]) => abilityRoleAssignments[playerId] === "m01" && state.bigBadWolfCharges < CHARGE_POWERS.m01.max);

    const hasWerewolfVictim = hasHuntVictims;
    keys["vampireWolfHasCharges"] = hasWerewolfVictim && (
      mimeMechanicalRole === "m03" || !vampireWolfUsed || Object.entries(independentPowerStates)
        .some(([playerId, state]) => abilityRoleAssignments[playerId] === "m03" && !state.vampireWolfUsed)
    );
    keys["werewolfSeerHasCharges"] = seerVictims.size > 0 || gmGameState.informationResults.some(r => r.role === "m02");

    // v23 Domador da Aranha — webbed target became perma-dead (need to choose a new one)
    keys["spiderWebbedDied"] = spiderWebbedDied;
    // v23 — at least one player has 'caught' effect this night
    keys["spiderHasCaught"] = Object.values(playerEffects).some((e) => e.has("caught") || e.has("caught_dog"));

    // f02 Espião — not all in-game players have been spied
    const inGamePlayerIds = players.filter((p) => p.seat_position !== null).map((p) => p.id);
    keys["spyHasUnseen"] = gmGameState.informationResults.some(r => r.role === "f02") || Object.entries(abilityRoleAssignments).some(([source, role]) => role === "f02" && inGamePlayerIds.some(pid => pid !== source && !players.find(p => p.id === pid)?.is_traveller && !hasSharedSpyHistory(gmGameState, source, pid)));

    return keys;
  }, [gmGameState, seerVictims, cubSecondHunt, abilityRoleAssignments, astronomerBlocksWerewolvesTonight, deathTriggeredSourcePlayerIds, effectiveRoleAssignments, getRolePlayerId, independentPowerStates, playerStatuses, lastNightDeadPlayerIds, permanentlyDead, killSources, playerEffects, nightNumber, poisonedPlayerIds, cupidCharges, bigBadWolfCharges, vampireWolfUsed, hasHuntVictims, players, mimeMechanicalRole, spiderWebbedDied]);

  const lang = coerceLanguage(room?.language);
  const roleLabel = useCallback((id: RoleId) => getRoleLabel(id, lang), [lang]);
  const tt = useCallback((key: Parameters<typeof t>[0]) => t(key, lang), [lang]);
  const gmRoomCopy = getTranslation(lang).ui.gmRoom;
  const pendingPlayerActionRequest = useMemo(() => {
    if (hideScreenMode || room?.status !== "playing") return null;
    return pruneResolvedPlayerActionState(playerActionState).requests[0] ?? null;
  }, [hideScreenMode, playerActionState, pruneResolvedPlayerActionState, room?.status]);
  const displayedPlayerActionRequest = hideScreenMode
    ? null
    : resolvedPlayerActionNotice?.request ?? pendingPlayerActionRequest;
  const pendingPlayerActionRole = displayedPlayerActionRequest
    ? getPlayerActionRole(displayedPlayerActionRequest.kind)
    : "v10";
  const pendingPlayerActionActorName = displayedPlayerActionRequest
    ? players.find((player) => player.id === displayedPlayerActionRequest.actorPlayerId)?.name ?? tt("unknown")
    : "";
  const pendingPlayerActionTargetName = displayedPlayerActionRequest
    ? (displayedPlayerActionRequest.kind === "t09-resurrect" ? roleLabel(displayedPlayerActionRequest.targetPlayerId as RoleId) : players.find((player) => player.id === displayedPlayerActionRequest.targetPlayerId)?.name) ?? tt("unknown")
    : "";
  const pendingPlayerActionDescription = displayedPlayerActionRequest
    ? format(tt(
      getPlayerActionNoticeKey(
        displayedPlayerActionRequest.kind,
        resolvedPlayerActionNotice
          ? resolvedPlayerActionNotice.accepted ? "complete" : "denied"
          : "request",
      ),
    ), {
      actor: pendingPlayerActionActorName,
      target: pendingPlayerActionTargetName,
      role: roleLabel(pendingPlayerActionRole),
    })
    : "";
  const openRulebook = useCallback((roleId: RoleId | null = null) => {
    setRulebookRoleId(roleId);
    setRulebookOpen(true);
  }, []);
  const openRoomDisplay = useCallback(() => {
    if (!roomId) return;
    const width = window.screen.availWidth;
    const height = window.screen.availHeight;
    const displayWindow = window.open(
      `/display/${roomId}`,
      `wotct-room-display-${roomId}`,
      `popup=yes,width=${width},height=${height},left=${window.screenX},top=${window.screenY},resizable=yes,scrollbars=yes`,
    );
    displayWindow?.focus();
  }, [roomId]);
  const effectiveGMPhase = gameCyclePhase === "day" ? dayPhase : gameCyclePhase;
  useEffect(() => setHiddenTimerEditing(false), [effectiveGMPhase]);
  const visibleTimerState = projectedTimer;
  const beginHiddenTimerEdit = () => {
    if (effectiveGMPhase === "night") return;
    const duration = timerDefaults[effectiveGMPhase];
    setHiddenTimerMinutes(String(Math.floor(duration / 60)));
    setHiddenTimerSeconds(String(duration % 60));
    setHiddenTimerEditing(true);
  };
  const saveHiddenTimerDuration = () => {
    if (effectiveGMPhase === "night") return;
    const minutes = Number.parseInt(hiddenTimerMinutes, 10);
    const seconds = Number.parseInt(hiddenTimerSeconds, 10) || 0;
    if (Number.isNaN(minutes) || minutes < 0 || minutes > 30 || seconds < 0 || seconds > 59) return;
    const duration = minutes * 60 + seconds;
    if (duration <= 0) return;
    handleTimerAction("set_duration", duration);
    setHiddenTimerEditing(false);
  };
  const victoryPlayers = resolvedVictoryPlayers;
  const detectedWinKind = useMemo(() => detectAutomaticVictory(victoryPlayers), [victoryPlayers]);
  const victoryStateSignature = useMemo(
    () => getVictoryStateSignature(victoryPlayers, `${effectiveGMPhase}:${nightNumber}`),
    [victoryPlayers, effectiveGMPhase, nightNumber],
  );

  useEffect(() => {
    if (!rolesConfirmed) {
      setAutomaticWinKind(null);
      return;
    }
    if (!detectedWinKind) {
      setAutomaticWinKind(null);
      setDeclinedAutomaticVictory(null);
      return;
    }
    if (declinedAutomaticVictory?.kind === detectedWinKind
      && declinedAutomaticVictory.signature === victoryStateSignature) {
      setAutomaticWinKind(null);
      return;
    }
    setAutomaticWinKind(detectedWinKind);
  }, [rolesConfirmed, detectedWinKind, declinedAutomaticVictory, victoryStateSignature, setDeclinedAutomaticVictory]);

  if (isRoomClosed(room?.game_over_state)) return null;

  if (!room || !gmSnapshotLoaded || checkpointProblem === "incompatible") {
    const problem = checkpointProblem === "incompatible" ? gmRoomCopy.checkpointIncompatible
      : checkpointProblem === "stale" ? gmRoomCopy.checkpointStale : checkpointProblem ? tt("roomLoadError") : null;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
        <p className="text-muted-foreground font-display" role="status">
          {problem ?? tt(roomLoadError === "missing" ? "roomNotFound" : roomLoadError === "connection" ? "roomLoadError" : "loading")}
        </p>
        {problem && checkpointProblem !== "incompatible" &&
          <Button variant="secondary" onClick={() => window.location.reload()}>{tt("retry")}</Button>}
        {roomLoadError === "connection" && <Button variant="secondary" onClick={() => {
          setRoomLoadError(null);
          setRoomLoadAttempt((attempt) => attempt + 1);
        }}>{tt("retry")}</Button>}
      </div>
    );
  }

  const unseatedPlayers = players.filter((p) => p.seat_position === null);
  const waitingSeats = room.status === "lobby" ? players.filter(p => p.seat_position !== null)
    .sort((a, b) => a.seat_position! - b.seat_position!) : [];
  const beginnerConflict = rolesAssigned && !beginnerMode && waitingSeats.length > 0
    && !matchBeginnerSeats(waitingSeats.map(p => p.id), gmGameState.beginnerPlayerIds,
      waitingSeats.flatMap(p => roleAssignments[p.id] ? [roleAssignments[p.id]] : []));
  const isPlaying = room.status === "playing";
  const travellerRequests = players.filter((player) => player.is_traveller && player.traveller_state === "requested");
  const assigningTravellers = players.filter((player) => (
    player.is_traveller && player.traveller_state === "assigning" && !player.character
  ));
  const hasPendingSecretNotification = hideScreenMode && (
    travellerRequests.length > 0
    || (room?.status === "playing" && pruneResolvedPlayerActionState(playerActionState).requests.length > 0)
  );
  const revealingTraveller = players.find((player) => player.is_traveller && player.traveller_state === "revealing") ?? null;
  // Keep a configured, unseated Traveller available for placement even when a
  // stale realtime fetch arrives between the reveal and acknowledgement.
  const placementTraveller = players.find((player) => (
    player.is_traveller
    && player.seat_position === null
    && !!player.character
    && !!player.traveller_role
    && !!player.traveller_alignment
    && player.traveller_state !== "denied"
    && player.traveller_state !== "exiled"
    && player.traveller_state !== "placed"
  )) ?? null;
  const exiledTravellerIds = new Set(players.filter((player) => player.traveller_state === "exiled").map((player) => player.id));
  const travellerJoinUrl = `${joinUrl}&traveller=1`;
  const pendingWinKind = manualWinKind ?? automaticWinKind;
  const scriptPowerlessPlayerIds = new Set(powerlessPlayerIds);
  // This night's resolved line can reopen the card, even after power loss.
  phone.monkeySourceIds.forEach((id) => scriptPowerlessPlayerIds.delete(id));
  const playerActionModal: GMPlayerActionModalMode | null = completedPlayerActionMirror ?? actionMirrors.mode;
  const activeGmActionId = playerActionModal?.id ?? null;
  const gmModalMinimize = activeGmActionId ? {
    minimized: minimizedGmActionId === activeGmActionId,
    onMinimize: () => setMinimizedGmActionId(activeGmActionId),
  } : null;

  return (
    <LanguageContext.Provider value={lang}>
    <OpaqueModalBackdropContext.Provider value={true}>
    <div className="min-h-screen p-4 pb-12" aria-busy={checkpointBusy} data-phase={room?.phase_state?.phase}
      data-public-mood={isPlaying ? publicAtmosphere(gmGameState.chronicle, room?.phase_state?.phase, room?.phase_state?.number) : undefined}
      onClickCapture={event => {
        if ((checkpointExecuting.current || !checkpointReady.current) && !(event.target instanceof Element && event.target.closest("[data-checkpoint-retry]"))) { event.preventDefault(); event.stopPropagation(); }
      }}
      onKeyDownCapture={event => {
        if ((checkpointExecuting.current || !checkpointReady.current) && !(event.target instanceof Element && event.target.closest("[data-checkpoint-retry]"))) { event.preventDefault(); event.stopPropagation(); }
      }}
      onDropCapture={event => {
        if ((checkpointExecuting.current || !checkpointReady.current)) { event.preventDefault(); event.stopPropagation(); }
      }}>
      {hideScreenMode && (
        <div className="pointer-events-none fixed bottom-4 left-4 z-40 flex items-center gap-2">
          <span
            data-secret-mode-indicator
            role="status"
            aria-label={tt("secretModeActive")}
            title={tt("secretModeActive")}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-blue-400/60 bg-card/95 text-blue-300 shadow-lg backdrop-blur-sm"
          >
            <EyeOff aria-hidden="true" className="h-4 w-4" />
          </span>
          {hasPendingSecretNotification && (
            <span
              data-secret-mode-notification
              aria-hidden="true"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-amber-400/70 bg-card/95 text-amber-300 shadow-lg backdrop-blur-sm"
            >
              <Bell aria-hidden="true" className="h-4 w-4" />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-card" />
            </span>
          )}
        </div>
      )}
      {checkpointProblem && !hideScreenMode && <div role="status" className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-primary bg-card p-3">
        <p>{checkpointProblem === "stale" ? gmRoomCopy.checkpointUpdated : tt("roomLoadError")}</p>
        <Button data-checkpoint-retry type="button" onClick={() => void recoverCheckpoint()}>{tt("retry")}</Button>
      </div>}
      {!hideScreenMode && gmGameState.relationships.corrections.length > 0 && (
        <p role="status" className="mb-3 rounded-lg border border-primary bg-card p-3 text-sm">{getTranslation(lang).ui.relationshipCorrectionNeeded}</p>
      )}
      {!hideScreenMode && gmGameState.gameplay.deaths.corrections.length > 0 && (
        <p role="status" className="mb-3 rounded-lg border border-primary bg-card p-3 text-sm">{getTranslation(lang).ui.deathCorrectionNeeded}</p>
      )}
      {travellerRequests[0] && !hideScreenMode && (
        <TravellerRequestPanel
          player={travellerRequests[0]}
          language={lang}
          onAccept={() => void acceptTraveller(travellerRequests[0].id)}
          onDeny={() => void denyTraveller(travellerRequests[0].id)}
        />
      )}
      {executionTargetId && !hideScreenMode && <GameModal open onClose={() => setExecutionTargetId(null)}
        title={t("actionExecute", lang)} closeLabel={getTranslation(lang).ui.actions.close}>
        <label className="flex items-center gap-3 py-3">
          <Checkbox checked={redHoodNomination} onCheckedChange={value => setRedHoodNomination(value === true)} />
          <span>{t("executionRedHoodContext", lang)}</span>
        </label>
        <Button type="button" onClick={() => executeWithContext(executionTargetId, redHoodNomination)}>{t("actionExecute", lang)}</Button>
      </GameModal>}
      <TravellerInviteModal open={travellerInviteOpen} onClose={() => setTravellerInviteOpen(false)} joinUrl={travellerJoinUrl} language={lang} />
      {revealingTraveller?.traveller_role && revealingTraveller.traveller_alignment && !hideScreenMode && (
        <TravellerAlignmentModal
          open
          language={lang}
          alignment={revealingTraveller.traveller_alignment}
          roleId={revealingTraveller.traveller_role as RoleId}
          gmMirror
          players={players.filter((player) => player.seat_position !== null).sort((a, b) => (a.seat_position ?? 0) - (b.seat_position ?? 0)).map((player) => ({
            id: player.id,
            name: player.name,
            isAlive: !permanentlyDead.has(player.id),
            isWerewolf: WEREWOLF_ROLES.includes(abilityRoleAssignments[player.id]) || !!playerEffects[player.id]?.has("werewolf_turned"),
          }))}
          onAcknowledge={() => void acknowledgeTravellerReveal(revealingTraveller.id)}
        />
      )}
      <GameModalMinimizeContext.Provider value={gmModalMinimize}>
      {!hideScreenMode && !displayedPlayerActionRequest && <GMInteractionWorkspace language={lang} items={phone.sessions.map(session => ({
        id: session.id, label: `${getPhoneActionTitle(session.mode, getTranslation(lang))} · ${players.find(p => p.id === session.sourcePlayerId)?.name ?? ''}`,
        actorLabel: players.find(p => p.id === session.sourcePlayerId)?.name,
        content: <GMPhoneInteraction session={session} world={phoneWorld} language={lang}
          onClose={() => phone.closeSession(session.id)}
          onSend={(type, target, targets, role) => phone.sendGM(type, target, targets, role, session.id)}
          onResolveHunt={phone.resolveHunt} onResolveColossus={phone.resolveColossus}
          onResolvePriest={phone.resolvePriest} onRoleClick={role => openRulebook(role)} />,
      }))} />}
      {playerActionModal && !phone.session && !hideScreenMode && !displayedPlayerActionRequest && (
        <GMPlayerActionModal mode={playerActionModal} language={lang}
          advancedEnabled={advancedEnabled} beginnerMode={beginnerMode}
          players={players.map((player) => ({ ...player, dead: permanentlyDead.has(player.id) || playerStatuses[player.id] === "dead-this-night" || playerStatuses[player.id] === "dead" }))}
          onClose={() => {
            if (!playerActionModal.completedTargetPlayerId) actionMirrors.close(playerActionModal);
            setCompletedPlayerActionMirror(null);
          }}
          onConfirm={async (targetPlayerId) => {
            const mode = playerActionModal;
            if (!roomId || roomLifecycleInFlight.current || mirroredSubmissionInFlight.current
              || gameOverWriteInFlight.current || playerActionResolutionsInFlight.current.size > 0) return;
            mirroredSubmissionInFlight.current = true;
            try {
              const request = { ...createPlayerActionRequest(mode.kind, mode.actorPlayerId, targetPlayerId), id: mode.id };
              const submission = await submitRoomPlayerAction(roomId, request);
              if (!submission) throw new Error("The mirrored request was not submitted.");
              applyPlayerActionState(submission.state);
              const pending = submission.state.requests.find((candidate) => candidate.id === mode.id);
              if (!pending) return;
              const resolution = await resolvePlayerActionRequest(pending, true);
              if (resolution) actionMirrors.close(mode);
              if (resolution?.accepted) setCompletedPlayerActionMirror({ ...mode, completedTargetPlayerId: pending.targetPlayerId });
            } catch {
              toast.error(getToast("errRoomAction", lang));
            } finally {
              mirroredSubmissionInFlight.current = false;
            }
          }} />
      )}
      </GameModalMinimizeContext.Provider>
      {activeGmActionId && minimizedGmActionId === activeGmActionId && !hideScreenMode && !displayedPlayerActionRequest && (
        <Button type="button" className="fixed bottom-5 right-5 z-40 rounded-full border border-gold/60 bg-card px-4 shadow-xl"
          variant="secondary" onClick={() => setMinimizedGmActionId(null)}>
          <Eye className="mr-2 h-4 w-4" />{getTranslation(lang).ui.actions.reopen}
        </Button>
      )}
      <div className="gm-layout w-full min-w-0 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 max-w-7xl mx-auto">
          <div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={development.pressToEnable} aria-label={tt("narratorEmblem")}
                className="flex h-8 w-8 shrink-0 touch-manipulation items-center justify-center rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                <img src={villagerIcon} alt="" className="h-6 w-6 opacity-60" />
              </button>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-gradient-blood">
                {tt("gameMaster")}
              </h1>
            </div>
            <p className="text-muted-foreground text-xs font-body">
              {tt("appTitle")} — {tt("byline")}
            </p>
            <p className="text-muted-foreground mt-1">
              <Users className="inline h-4 w-4 mr-1" />
              {players.length} {tt("playersInRoom")}
            </p>
            {room.status !== "lobby" && (
              <p className="mt-1 text-xs text-muted-foreground">
                {getTranslation(lang).ui.gameLog.runtime}: <span className="tabular-nums">{formatGameRuntime(gameRuntime.elapsedMs)}</span>
              </p>
            )}
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 md:w-auto md:justify-end">
            <GMControls language={lang} hidden={hideScreenMode} onStop={endRoom} onReset={resetRoom}
              onCleanup={cleanupOldRooms} onDisplay={openRoomDisplay} onHide={() => setHideScreenMode(value => !value)}
              onLog={() => setGameLogOpen(true)} onVictory={() => setWinPickerOpen(true)} onRulebook={() => openRulebook()} />
            {publicConclusion && <Button type="button" variant="outline" className="min-h-11" disabled={checkpointBusy}
              aria-pressed={gmGameState.displayRoles !== null} data-display-reveal
              onClick={() => void (async () => {
                if (!roomId) return;
                const saved = await setRoomDisplayRoles(roomId, gmGameState.displayRoles === null, getCheckpointRevision());
                await recoverCheckpoint();
                if (!saved) toast.error(getToast("errRoomAction", lang));
              })()}>
              {gmGameState.displayRoles ? getTranslation(lang).ui.roomDisplay.hideAllRoles : getTranslation(lang).ui.roomDisplay.showAllRoles}
            </Button>}
            <button
              onClick={copyCode}
              className="flex items-center gap-2 bg-secondary px-4 py-2 rounded-lg border border-border hover:border-primary/50 transition-colors"
            >
              <span className="font-display text-xl tracking-[0.2em]">{room.code}</span>
              {copied ? <Check className="h-4 w-4 text-gold" /> : <Copy className="h-4 w-4 text-muted-foreground" />}
            </button>
            <button
              onClick={() => setQrPopupOpen(true)}
              className="bg-parchment p-2 rounded-lg hover:opacity-80 transition-opacity"
              aria-label={t("showQR", lang)}
            >
              <QRCodeSVG value={joinUrl} size={64} bgColor="hsl(40, 30%, 85%)" fgColor="hsl(30, 10%, 8%)" />
            </button>
          </div>
        </div>

        {/* Validation warnings */}
        {!hideScreenMode && validationWarnings.length > 0 && (
          <div className="flex flex-wrap gap-2 max-w-7xl mx-auto">
            {validationWarnings.map((w, i) => (
              <div key={i} className="flex items-center gap-1 bg-yellow-900/30 border border-yellow-500/50 rounded-lg px-3 py-1.5 text-xs font-display text-yellow-400">
                <AlertTriangle className="h-3 w-3" />
                {w}
              </div>
            ))}
          </div>
        )}

        {development.enabled && (
          <DevelopmentTools language={lang} onDisable={() => { setInspectObservations(false); development.disable(); }}>
            {room.status === "playing" && (
              <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-foreground">
                <Checkbox checked={showObservations} onCheckedChange={checked => setInspectObservations(checked === true)} />
                {tt("inspectObservations")}
              </label>
            )}
            {room.status === "lobby" && !rolesAssigned && (
              <Button type="button" variant="outline" size="sm" onClick={addTestPlayers}
                disabled={testPlayersPending} className="text-xs">
                <Users aria-hidden="true" />{tt("devTestPlayers")}
              </Button>
            )}
          </DevelopmentTools>
        )}

        {/* Main content layout */}
        {isPlaying ? (
          <>
            {/* Circle - full width when playing */}
            <div className="relative w-full">
            <div className="w-full min-w-0 flex justify-center">
              {players.length > 0 ? (
                <PlayerCircle
                  getStatusEffectLabel={(id, effect) => gmEffectLabel(gmGameState, id, effect, lang)}
                  players={players}
                  totalSlots={Math.max(seatedPlayersCount, ...players.map(player => (player.seat_position ?? -1) + 1))}
                  onDropPlayer={updateSeatPosition}
                  isGM
                  roleAssignments={rolesAssigned ? displayRoleAssignments : undefined}
                  abilityRoleAssignments={rolesAssigned ? abilityRoleAssignments : undefined}
                  colossusReadyPlayerIds={colossusReadyPlayerIds}
                  usedTravellerPowerIds={usedTravellerPowerIds}
                  travellerUses={travellerUses}
                  onTravellerUseToggle={(id, index) => setTravellerUses(previous => ({ ...previous, [id]: (previous[id] ?? 0) > index ? index : index + 1 }))}
                  onTravellerPowerUsedToggle={toggleTravellerPowerUsed}
                  baseRoleAssignments={rolesAssigned ? roleAssignments : undefined}
                  objectiveRoleAssignments={rolesAssigned ? objectiveRoleAssignments : undefined}
                  playerStatuses={playerStatuses}
                  permanentlyDead={permanentlyDead}
                  isPlaying={isPlaying}
                  developmentMode={development.enabled}
                  poisonedPlayerId={poisonedPlayerId}
                  poisonedPlayerIds={poisonedPlayerIds}
                  actingPoisonedPlayerIds={actingPoisonedPlayerIds}
                  effectGlows={playerEffectGlows}
                  gameCyclePhase={gameCyclePhase}
                  illusionPlayerId={illusionPlayerId}
                  illusionPlayerIds={illusionPlayerIds}
                  paranoidCharges={paranoidCharges}
                  onParanoidChargeToggle={(idx) => setParanoidCharges(prev => prev > idx ? idx : idx + 1)}
                  angelCharges={angelCharges}
                  onAngelChargeToggle={(idx) => setAngelCharges(prev => prev > idx ? idx : idx + 1)}
                  shamanCharges={shamanCharges}
                  onShamanChargeToggle={(index) => { setNightRoleUse("e03", null, shamanCharges <= index, index); handleShamanChargeToggle(index); }}
                  foxDisabled={foxDisabled}
                  onFoxDisabledToggle={() => { setNightRoleUse("v04", null, !foxDisabled); setFoxDisabled((v) => !v); }}
                  monkeyDisabled={monkeyDisabled}
                  onMonkeyDisabledToggle={() => { setNightRoleUse("v26", null, !monkeyDisabled); setMonkeyDisabled((v) => !v); }}
                  showFoxCheckbox={nightNumber > 1}
                  nightNumber={nightNumber}
                  playerEffects={displayedPlayerEffects}
                  indicatorEffects={indicatorEffects}
                  contextualActions={contextualActions}
                  alignmentOptions={alignmentOptions}
                  alignmentOverrides={alignmentOverrides}
                  alignmentSupportTargets={gmGameState.objectiveSupportTargets}
                  onSetAlignment={setPlayerAlignment}
                  exiledPlayerIds={exiledTravellerIds}
                  insertionPlayerId={placementTraveller?.id}
                  onInsertPlayer={(playerId, afterPosition) => void insertTravellerAfter(playerId, afterPosition)}
                  onDragAction={handleDragAction}
                  judgeCharges={judgeCharges}
                  tribunalParticipationPlayerIds={tribunalEligibility(gmGameState, players).participants}
                  onJudgeChargeToggle={(idx) => { const id = getRolePlayerId("v13"); if (id && !tribunalEligibility(getState(), players).canUseParticipationPower(id)) return; setNightRoleUse("v13", null, judgeCharges <= idx, idx); setJudgeCharges(prev => prev > idx ? idx : idx + 1); }}
                  accuserCharges={accuserCharges}
                  onAccuserChargeToggle={(idx) => { const id = getRolePlayerId("v14"); if (id && !tribunalEligibility(getState(), players).canUseParticipationPower(id)) return; setNightRoleUse("v14", null, accuserCharges <= idx, idx); setAccuserCharges(prev => prev > idx ? idx : idx + 1); }}
                  bigBadWolfCharges={bigBadWolfCharges}
                  onBigBadWolfChargeToggle={handleBigBadWolfChargeToggle}
                  cupidCharges={cupidCharges}
                  onCupidChargeToggle={handleCupidChargeToggle}
                  showCupidCheckboxes={nightNumber > 1}
                  spiderDayChangeUsed={spiderDayChangeUsed}
                  onSpiderDayChangeToggle={() => { setNightRoleUse("v23", null, !spiderDayChangeUsed); setSpiderDayChangeUsed((value) => !value); }}
                  motherCurseChangeUsed={motherCurseChangeUsed}
                  onMotherCurseChangeToggle={() => { setNightRoleUse("m07", null, !motherCurseChangeUsed); setMotherCurseChangeUsed((value) => !value); }}
                  motherCurseActionSourcePlayerIds={new Set(motherCurseActionSourcePlayerIds)}
                  vampireWolfUsed={vampireWolfUsed}
                  onVampireWolfToggle={() => toggleVampireChoice()}
                  vampireRetentions={Object.fromEntries(gmGameState.returnActions.filter(a => a.kind === "conversion" && !a.reverted).map(a => [a.targetId, a.kind === "conversion" && a.keepsPower]))}
                  onVampireVictimToggle={toggleConversionRetention}
                  hideSensitiveInfo={hideScreenMode}
                  actorIdolUses={actorIdolUses}
                  actorCopyActive={!!effectiveActorCopiedRole}
                  actorCopiesDrunkard={effectiveActorCopiedRole === "a01"}
                  onActorIdolUseToggle={(idx) => setActorIdolUses((uses) => uses > idx ? idx : idx + 1)}
                  onActorPowerStateChange={handleActorPowerStateChange}
                  independentPowerStates={independentPowerStates}
                  onIndependentPowerStateChange={updateIndependentNightPower}
                  dogWolfOwnerRoles={dogWolfOwnerRoles}
                  dogWolfStates={dogWolfStates}
                  onDogActorIdolUseToggle={(playerId, idx) => {
                    setDogWolfStates((previous) => {
                      const state = previous[playerId];
                      if (!state) return previous;
                      return {
                        ...previous,
                        [playerId]: { ...state, actorIdolUses: state.actorIdolUses > idx ? idx : idx + 1 },
                      };
                    });
                    setNightRoleUse("a04", playerId, (dogWolfStates[playerId]?.actorIdolUses ?? 0) <= idx, idx);
                  }}
                />
              ) : (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-20">
                  <p className="text-muted-foreground font-display text-lg">{tt("waitingForPlayers")}</p>
                </motion.div>
              )}
              {placementTraveller?.traveller_role && placementTraveller.traveller_alignment && (
                <TravellerPlacementToken
                  player={placementTraveller}
                  roleId={placementTraveller.traveller_role as RoleId}
                  alignment={placementTraveller.traveller_alignment}
                  language={lang}
                />
              )}
            </div>
            {displayedPlayerActionRequest && (
              <GMPlayerActionApprovalPanel
                title={tt("gmPlayerActionTitle")}
                description={pendingPlayerActionDescription}
                targetName={pendingPlayerActionTargetName}
                selectionLabel={getTranslation(lang).ui.phoneActions.selectedTarget}
                acceptLabel={getTranslation(lang).ui.actions.accept}
                denyLabel={getTranslation(lang).ui.actions.deny}
                closeLabel={getTranslation(lang).ui.actions.close}
                resolved={!!resolvedPlayerActionNotice}
                pending={resolvingPlayerAction}
                onClose={() => setResolvedPlayerActionNotice(null)}
                onDeny={async () => {
                  const result = await resolvePlayerActionRequest(displayedPlayerActionRequest, false);
                  if (result) setResolvedPlayerActionNotice({ request: displayedPlayerActionRequest, accepted: result.accepted });
                }}
                onAccept={async () => {
                  const result = await resolvePlayerActionRequest(displayedPlayerActionRequest, true);
                  if (result) setResolvedPlayerActionNotice({ request: displayedPlayerActionRequest, accepted: result.accepted });
                }}
              />
            )}
            </div>

            {/* Below circle: Script left, Player list right */}
            {hideScreenMode && (
              <div className="phase-indicator max-w-sm mx-auto rounded-lg border p-4 text-center">
                <p className="font-display text-2xl tracking-widest">
                  {effectiveGMPhase === "night"
                    ? `${tt("night")} ${nightNumber}`
                    : effectiveGMPhase === "day"
                    ? `${tt("day")} ${nightNumber}`
                    : `${tt("tribunal")} ${nightNumber}`}
                </p>
                {visibleTimerState && (
                  <>
                    <p className={`font-display text-5xl tracking-wider mt-3 ${visibleTimerState.timeLeft <= 30 ? "text-destructive" : "phase-accent"}`}>
                      {formatTimerCountdown(visibleTimerState.timeLeft)}
                    </p>
                    <div className="mt-3 flex items-center justify-center gap-2 flex-wrap">
                      {!visibleTimerState.timerDone && (
                        <>
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={timerPending || timerUncertain}
                            onClick={() => handleTimerAction(visibleTimerState.isRunning ? "pause" : "start")}
                            title={visibleTimerState.isRunning ? tt("pauseTimer") : tt("startTimer")}
                            aria-label={visibleTimerState.isRunning ? tt("pauseTimer") : tt("startTimer")}
                          >
                            {visibleTimerState.isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={timerPending || timerUncertain}
                            onClick={() => handleTimerAction("reset")}
                            title={tt("resetTimer")}
                            aria-label={tt("resetTimer")}
                          >
                            <RotateCcw className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                      {!hiddenTimerEditing ? (
                        <Button size="icon" variant="ghost" disabled={timerPending || timerUncertain} onClick={beginHiddenTimerEdit}>
                          <Settings className="h-4 w-4" />
                        </Button>
                      ) : (
                        <div className="flex items-center gap-1">
                          <Input type="number" value={hiddenTimerMinutes} onChange={(event) => setHiddenTimerMinutes(event.target.value)} className="w-14 h-8 text-center text-sm" min={0} max={30} />
                          <span className="text-xs text-muted-foreground">:</span>
                          <Input type="number" value={hiddenTimerSeconds} onChange={(event) => setHiddenTimerSeconds(event.target.value)} className="w-14 h-8 text-center text-sm" min={0} max={59} />
                          <Button size="sm" variant="ghost" onClick={saveHiddenTimerDuration}>OK</Button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
            <div className={`${hideScreenMode ? "hidden" : "grid"} grid-cols-[minmax(0,1fr)] lg:grid-cols-2 gap-6 max-w-7xl mx-auto`}>
              {/* Script / Day panel (left) */}
              <div>
                {gameCyclePhase === "night" ? (
                  <NightScript
                    activeRoles={activeRoles}
                    permanentlyDead={permanentlyDead}
                    poisonedPlayerId={poisonedPlayerId}
                    poisonedPlayerIds={poisonedPlayerIds}
                    illusionPlayerId={illusionPlayerId}
                    illusionPlayerIds={illusionPlayerIds}
                    roleAssignments={effectiveRoleAssignments}
                    baseRoleAssignments={roleAssignments}
                    nightNumber={nightNumber}
                    onEndNight={endNight}
                    onPhoneToggle={toggleScriptPhone}
                    activePhoneLineKeys={new Set(phone.sessions.map(session => session.lineKey))}
                    shamanCharges={shamanCharges}
                    onShamanChargeToggle={handleShamanChargeToggle}
                    lastNightDeadPlayerIds={lastNightDeadPlayerIds}
                    players={players}
                    onFortuneTellerReveal={handleFortuneTellerReveal}
                    onLittleGirlReveal={handleLittleGirlReveal}
                    onLamplighterReveal={handleLamplighterReveal}
                    onWerewolfSeerReveal={openSeerChoice}
                    onMimeReveal={handleMimeReveal}
                    playerStatuses={playerStatuses}
                    foxDisabled={foxDisabled}
                    onFoxDisabledToggle={() => setFoxDisabled((v) => !v)}
                    monkeyDisabled={monkeyDisabled}
                    onMonkeyDisabledToggle={() => setMonkeyDisabled((v) => !v)}
                    conditionKeys={conditionKeys}
                    playerEffects={playerEffects}
                    prophecyGhostPlayerIds={prophecyGhostPlayerIds}
                    powerlessPlayerIds={scriptPowerlessPlayerIds}
                    paranoidCharges={paranoidCharges}
                    onParanoidChargeToggle={(idx) => setParanoidCharges(prev => prev > idx ? idx : idx + 1)}
                    angelCharges={angelCharges}
                    onAngelChargeToggle={(idx) => setAngelCharges(prev => prev > idx ? idx : idx + 1)}
                    bigBadWolfCharges={bigBadWolfCharges}
                    onBigBadWolfChargeToggle={handleBigBadWolfChargeToggle}
                    cupidCharges={cupidCharges}
                    onCupidChargeToggle={handleCupidChargeToggle}
                    vampireWolfUsed={vampireWolfUsed}
                    onVampireWolfToggle={toggleVampireChoice}
                    judgeCharges={judgeCharges}
                    onJudgeChargeToggle={(idx) => setJudgeCharges(prev => prev > idx ? idx : idx + 1)}
                    accuserCharges={accuserCharges}
                    onAccuserChargeToggle={(idx) => setAccuserCharges(prev => prev > idx ? idx : idx + 1)}
                    onSpiderReveal={handleSpiderReveal}
                    motherCurseChangeUsed={motherCurseChangeUsed}
                    onMotherCurseChangeToggle={() => { setNightRoleUse("m07", null, !motherCurseChangeUsed); setMotherCurseChangeUsed((used) => !used); }}
                    motherCurseActionSourcePlayerIds={new Set(motherCurseActionSourcePlayerIds)}
                    onSpyReveal={handleSpyReveal}
                    onScriptRolesVisible={handleScriptRolesVisible}
                    completedLineKeys={completedScriptLineKeys}
                    colossusNightSeed={colossusNightSeed}
                    onScriptLinesChange={handleScriptLinesChange}
                    onLineCompletedChange={handleScriptLineCompleted}
                    onPowerUseChange={setNightRoleUse}
                    autoCompleteRole={scriptAutoComplete.role}
                    autoCompleteSourcePlayerIds={scriptAutoComplete.sourcePlayerIds}
                    autoCompleteVersion={scriptAutoComplete.version}
                    actorPlayerId={actorPlayerId}
                    actorCopiedRole={effectiveActorCopiedRole}
                    actorCopyNoticeNight={actorCopyNoticeNight}
                    actorPowerState={actorPowerState}
                    onActorPowerStateChange={handleActorPowerStateChange}
                    mimePlayerId={mimePlayerId}
                    mimeMechanicalRole={mimeMechanicalRole}
                    deathTriggeredSourcePlayerIds={deathTriggeredSourcePlayerIds}
                    dogWolfStates={dogWolfStates}
                    dogWolfPlayerIds={dogWolfPlayerIds}
                    abilityRoleAssignments={abilityRoleAssignments}
                    objectiveRoleAssignments={objectiveRoleAssignments}
                    spiderCaughtBySource={spiderCaughtBySource}
                    independentPowerStates={independentPowerStates}
                    onIndependentPowerStateChange={updateIndependentNightPower}
                    drunkardMechanicPlayerIds={drunkardMechanicPlayerIds}
                    collectorCopies={collectorCopies}
                    sourceEffects={gmGameState.sourceEffects}
                    butlerMasterPlayerId={butlerAssistance.masterPlayerId}
                    butlerMasterLineKey={butlerAssistance.masterLineKey}
                    butlerPoisoned={butlerAssistance.butlerPoisoned}
                    disguisedRolesByPlayer={disguisedRolesByPlayer}
                  />
                ) : (
                  <>
                    <DayTribunalPanel
                      ref={dayPanelRef}
                      nightNumber={nightNumber}
                      alivePlayers={players.filter((p) => !permanentlyDead.has(p.id) && playerStatuses[p.id] !== "dead-this-night").length}
                      votingPopulation={tribunalEligibility(gmGameState, players).active ? tribunalEligibility(gmGameState, players).voterCount : undefined}
                      travellerCount={players.filter((player) => player.is_traveller && player.seat_position !== null).length}
                      totalPlayers={seatedPlayersCount}
                      onStartNight={startNextNight}
                      onStartTribunal={startTribunal}
                      gamePhase={dayPhase}
                      tribunalLines={tribunalLines}
                      dayDeadNames={dayDeadNames}
                      dayDefaultSeconds={timerDefaults.day}
                      tribunalDefaultSeconds={timerDefaults.tribunal}
                      timer={projectedTimer}
                      timerPending={timerPending || timerUncertain}
                      onTimerAction={handleTimerAction}
                      completedLineKeys={completedScriptLineKeys}
                      onLineCompletedChange={(key, completed) => handleScriptLineCompleted(key, completed, null)}
                    />
                    <ChronicleControls language={lang} busy={checkpointBusy}
                      choices={announcementChoices(gmGameState, players)} published={gmGameState.chronicle}
                      onToggle={async choice => {
                        const result = await executeCheckpoint(() => planChanges(() => {
                          gmSet.chronicle(entries => entries.some(entry => entry.id === choice.id)
                            ? entries.filter(entry => entry.id !== choice.id) : [...entries, choice]);
                        }), {}, "chronicle:" + choice.id);
                        if (!result) toast.error(getToast("errRoomAction", lang));
                      }} />
                  </>
                )}
              </div>

              {/* Player list (right) */}
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 font-display text-sm tracking-widest uppercase text-muted-foreground">
                  {tt("playersHeader")}
                  {pendingChanges && (
                    <span role="status" data-pending-assignments title={getTranslation(lang).ui.gmControls.pendingAssignments} className="inline-flex text-amber-400">
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      <span className="sr-only">{getTranslation(lang).ui.gmControls.pendingAssignments}</span>
                    </span>
                  )}
                </h2>

                <div className="space-y-2">
                  <h3 className="font-display text-xs tracking-widest uppercase text-muted-foreground">{tt("rolesAssignmentHeader")}</h3>
                  {players
                    .filter((p) => p.seat_position !== null)
                    .sort((a, b) => (a.seat_position ?? 0) - (b.seat_position ?? 0))
                    .map((player) => {
                      const baseRoleId = roleAssignments[player.id];
                      const roleId = displayRoleAssignments[player.id];
                      const mechanicalRoleId = abilityRoleAssignments[player.id] ?? roleId;
                      const roleDef = roleId ? ROLES[roleId] : null;
                      const isDuplicate = baseRoleId && duplicateRoles.has(baseRoleId);
                      const isActor = baseRoleId === "a04";
                      const isDrunkard = baseRoleId === "a01";
                      const isMime = baseRoleId === "a03";
                      const isBoneCollector = baseRoleId === "t05";
                      const dogState = dogWolfStates[player.id];
                      const status = playerStatuses[player.id] || "alive";
                      const isPermanentDead = permanentlyDead.has(player.id);
                      const listDragProps = getListDragProps(player.id);
                      const isThisIllusion = illusionPlayerIds.has(player.id);
                      const isThisPoisoned = isPlayerPoisoned(player.id);
                      const isShaman = mechanicalRoleId === SHAMAN_ROLE;
                      const isFox = mechanicalRoleId === ("v04" as RoleId);
                      const independentPowerState = independentPowerStates[player.id];
                      const updateIndependentPowerState = (powerState: PowerState) => (
                        handleIndependentPowerStateChange(player.id, powerState)
                      );
                      const effects = displayedPlayerEffects[player.id] || new Set<StatusEffect>();
                      const objectiveRoleId = objectiveRoleAssignments[player.id] ?? mechanicalRoleId;
                      const alignmentOverride = alignmentOverrides[player.id]
                        ?? (dogState?.ownerPlayerId && !dogState.objectiveRoleOverride ? alignmentOverrides[dogState.ownerPlayerId] : undefined);
                      const accent = CHARACTER_ACCENT[getCharacterAffiliation(baseRoleId ?? roleId, objectiveRoleId, effects, nightNumber, alignmentOverride)];

                      const borderClass = isDuplicate
                        ? "border-yellow-500"
                        : status === "dead-this-night"
                        ? "border-destructive"
                        : accent.border;

                      const rowContent = (
                        <div
                          className={`gm-roster-row grid grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-2 bg-card border rounded-lg p-2 ${borderClass} ${exiledTravellerIds.has(player.id) ? "opacity-40 grayscale" : isPermanentDead ? playerEffectGlows[player.id]?.length ? "opacity-70" : "opacity-40 grayscale" : ""} ${listDragProps.draggable ? "cursor-grab active:cursor-grabbing" : ""}`}
                          data-roster-player={player.id}
                          onDrop={(e) => handleListDrop(e, player.id)}
                          onDragEnter={handleListDragOver}
                          onDragOver={handleListDragOver}
                          {...listDragProps}
                        >
                          <div data-player-power-usage className="gm-power-usage flex min-w-0 flex-wrap items-center gap-0.5" onClick={event => event.stopPropagation()}>
                          {isShaman && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              <LimitedPowerUses consumedUses={(independentPowerState?.shamanCharges ?? shamanCharges)} maxUses={CHARGE_POWERS.e03.max}
                accessibleName={`${tt("powerUsed")} · ${player.name}`} onToggle={idx => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, shamanCharges: independentPowerState.shamanCharges > idx ? idx : idx + 1 });
                                    else handleShamanChargeToggle(idx);
                                    setNightRoleUse("e03", player.id, (independentPowerState?.shamanCharges ?? shamanCharges) <= idx, idx);
                                  }} />
                            </div>
                          )}
                          {(isFox || mechanicalRoleId === "v26") && nightNumber > 1 && !isPermanentDead && (
                            <PowerUseCheckbox
                                checked={mechanicalRoleId === "v26" ? independentPowerState?.monkeyDisabled ?? monkeyDisabled : independentPowerState?.foxDisabled ?? foxDisabled}
                                title={tt("powerExhausted")} aria-label={tt("powerExhausted")}
                                onCheckedChange={() => {
                                  if (mechanicalRoleId === "v26") {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, monkeyDisabled: !independentPowerState.monkeyDisabled });
                                    else setMonkeyDisabled((v) => !v);
                                    setNightRoleUse("v26", player.id, !(independentPowerState?.monkeyDisabled ?? monkeyDisabled));
                                    return;
                                  }
                                  if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, foxDisabled: !independentPowerState.foxDisabled });
                                  else setFoxDisabled((v) => !v);
                                  setNightRoleUse("v04", player.id, !(independentPowerState?.foxDisabled ?? foxDisabled));
                                }}
                              />
                          )}
                          {(mechanicalRoleId === "t01" || mechanicalRoleId === "t03" || isBoneCollector) && !isPermanentDead && (
                            <PowerUseCheckbox
                                checked={usedTravellerPowerIds.has(player.id)}
                                title={tt("powerUsed")} aria-label={tt("powerUsed")}
                                onCheckedChange={() => toggleTravellerPowerUsed(player.id)}
                              />
                          )}
                          {(mechanicalRoleId === "x01" || mechanicalRoleId === "v30") && !isPermanentDead && !isMime && independentPowerState && <LimitedPowerUses data-game-command
                            consumedUses={independentPowerState[CHARGE_POWERS[mechanicalRoleId].field]} maxUses={CHARGE_POWERS[mechanicalRoleId].max}
                accessibleName={`${tt("powerUsed")} · ${player.name}`}
                onToggle={index => { const field = CHARGE_POWERS[mechanicalRoleId].field; const next = { ...independentPowerState, [field]: independentPowerState[field] > index ? index : index + 1 }; updateIndependentNightPower(player.id, next); }} />}
                          {/* Paranoid charges */}
                          {mechanicalRoleId === "v10" && (!isPermanentDead || prophecyPowerPlayerIds.has(player.id)) && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              <LimitedPowerUses consumedUses={(independentPowerState?.paranoidCharges ?? paranoidCharges)} maxUses={CHARGE_POWERS.v10.max}
                accessibleName={`${tt("powerUsed")} · ${player.name}`} onToggle={idx => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, paranoidCharges: independentPowerState.paranoidCharges > idx ? idx : idx + 1 });
                                    else setParanoidCharges(prev => prev > idx ? idx : idx + 1);
                                    setNightRoleUse("v10", player.id, (independentPowerState?.paranoidCharges ?? paranoidCharges) <= idx, idx);
                                  }} />
                            </div>
                          )}
                          {/* Angel charges */}
                          {mechanicalRoleId === "v18" && (!isPermanentDead || prophecyPowerPlayerIds.has(player.id)) && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              <LimitedPowerUses consumedUses={(independentPowerState?.angelCharges ?? angelCharges)} maxUses={CHARGE_POWERS.v18.max}
                accessibleName={`${tt("powerUsed")} · ${player.name}`} onToggle={idx => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, angelCharges: independentPowerState.angelCharges > idx ? idx : idx + 1 });
                                    else setAngelCharges(prev => prev > idx ? idx : idx + 1);
                                    setNightRoleUse("v18", player.id, (independentPowerState?.angelCharges ?? angelCharges) <= idx, idx);
                                  }} />
                            </div>
                          )}
                          {/* Big Bad Wolf charges */}
                          {mechanicalRoleId === "m01" && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              <LimitedPowerUses data-game-command consumedUses={(independentPowerState?.bigBadWolfCharges ?? bigBadWolfCharges)} maxUses={CHARGE_POWERS.m01.max}
                accessibleName={`${getEffectLabel("immunity_full", lang)} · ${player.name}`} onToggle={idx => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, bigBadWolfCharges: independentPowerState.bigBadWolfCharges > idx ? idx : idx + 1 });
                                    else handleBigBadWolfChargeToggle(idx);
                                  }} />
                            </div>
                          )}
                          {/* Domador da Aranha daytime web-change */}
                          {mechanicalRoleId === "v23" && (!isPermanentDead || prophecyPowerPlayerIds.has(player.id)) && (
                            <PowerUseCheckbox
                                checked={independentPowerState?.spiderDayChangeUsed ?? spiderDayChangeUsed}
                                title={tt("powerUsed")} aria-label={tt("powerUsed")}
                                onCheckedChange={() => {
                                  if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, spiderDayChangeUsed: !independentPowerState.spiderDayChangeUsed });
                                  else setSpiderDayChangeUsed((value) => !value);
                                  setNightRoleUse("v23", player.id, !(independentPowerState?.spiderDayChangeUsed ?? spiderDayChangeUsed));
                                }}
                              />
                          )}
                          {mechanicalRoleId === "m07" && (!isPermanentDead || prophecyPowerPlayerIds.has(player.id)) && (
                            <PowerUseCheckbox
                                checked={independentPowerState?.motherCurseChangeUsed ?? motherCurseChangeUsed}
                                onCheckedChange={() => {
                                  if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, motherCurseChangeUsed: !independentPowerState.motherCurseChangeUsed });
                                  else setMotherCurseChangeUsed((value) => !value);
                                  setNightRoleUse("m07", player.id, !(independentPowerState?.motherCurseChangeUsed ?? motherCurseChangeUsed));
                                }}
                                title={tt("powerUsed")} aria-label={tt("powerUsed")}
                              />
                          )}
                          {/* Werewolf Seer: no checkbox (unlimited uses) */}
                          {/* Cupid charges */}
                          {mechanicalRoleId === "s01" && nightNumber > 1 && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              <LimitedPowerUses data-game-command consumedUses={(independentPowerState?.cupidCharges ?? cupidCharges)} maxUses={CHARGE_POWERS.s01.max}
                accessibleName={`${getEffectLabel("immunity_cupid", lang)} · ${player.name}`} onToggle={idx => {
                                      if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, cupidCharges: independentPowerState.cupidCharges > idx ? idx : idx + 1 });
                                      else handleCupidChargeToggle(idx);
                                    }} />
                            </div>
                          )}
          {(mechanicalRoleId === "t09" || mechanicalRoleId === "t11") && !isPermanentDead && <div className="flex gap-1">
            <LimitedPowerUses consumedUses={(travellerUses[player.id] ?? 0)} maxUses={2}
                accessibleName={`${tt("powerUsed")} · ${player.name}`} onToggle={index => setTravellerUses(previous => ({ ...previous, [player.id]: (previous[player.id] ?? 0) > index ? index : index + 1 }))} />
          </div>}
          {/* Vampiro used: ticking auto-applies werewolf_turned to werewolf victim */}
          {mechanicalRoleId === "m03" && !isPermanentDead && (
            <PowerUseCheckbox
                checked={independentPowerState?.vampireWolfUsed ?? vampireWolfUsed}
                title={tt("powerUsed")} aria-label={tt("powerUsed")}
                onCheckedChange={() => toggleVampireChoice(player.id)}
              />
          )}
          {/* Vampire victim: distinct square blue checkbox = keeps power */}
          {conversionFor(gmGameState, player.id) && !isPermanentDead && (
            <label className="flex items-center gap-1 flex-shrink-0 min-h-11 min-w-11 cursor-pointer" onClick={(e) => e.stopPropagation()} title={tt("keepsPowers")}>
              <Checkbox
                id={`conversion-retain-list-${player.id}`}
                checked={conversionFor(gmGameState, player.id)?.keepsPower ?? true}
                onCheckedChange={() => toggleConversionRetention(player.id)}
                title={tt("keepsPowers")} aria-label={tt("keepsPowers")}
                className="h-4 w-4 rounded-none border-2 border-blue-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
              />
            </label>
          )}
                          {/* Judge uses (2) */}
                          {mechanicalRoleId === "v13" && !isPermanentDead && tribunalEligibility(gmGameState, players).canUseParticipationPower(player.id) && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              <LimitedPowerUses consumedUses={(independentPowerState?.judgeCharges ?? judgeCharges)} maxUses={CHARGE_POWERS.v13.max}
                accessibleName={`${tt("powerUsed")} · ${player.name}`} onToggle={idx => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, judgeCharges: independentPowerState.judgeCharges > idx ? idx : idx + 1 });
                                    else setJudgeCharges(prev => prev > idx ? idx : idx + 1);
                                    setNightRoleUse("v13", player.id, (independentPowerState?.judgeCharges ?? judgeCharges) <= idx, idx);
                                  }} />
                            </div>
                          )}
                          {/* Accuser (v14) uses (2) */}
                          {mechanicalRoleId === "v14" && !isPermanentDead && tribunalEligibility(gmGameState, players).canUseParticipationPower(player.id) && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              <LimitedPowerUses consumedUses={(independentPowerState?.accuserCharges ?? accuserCharges)} maxUses={CHARGE_POWERS.v14.max}
                accessibleName={`${tt("powerUsed")} · ${player.name}`} onToggle={idx => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, accuserCharges: independentPowerState.accuserCharges > idx ? idx : idx + 1 });
                                    else setAccuserCharges(prev => prev > idx ? idx : idx + 1);
                                    setNightRoleUse("v14", player.id, (independentPowerState?.accuserCharges ?? accuserCharges) <= idx, idx);
                                  }} />
                            </div>
                          )}
                          {isActor && !dogState && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(event) => event.stopPropagation()}>
                              <LimitedPowerUses consumedUses={actorIdolUses} maxUses={2}
                accessibleName={`${tt("powerUsed")} · ${player.name}`} onToggle={idx => setActorIdolUses((uses) => uses > idx ? idx : idx + 1)} />
                            </div>
                          )}
                          {dogState && mechanicalRoleId === "a04" && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(event) => event.stopPropagation()}>
                              <LimitedPowerUses consumedUses={dogState.actorIdolUses} maxUses={2}
                accessibleName={`${tt("powerUsed")} · ${player.name}`} onToggle={idx => {
                                    setDogWolfStates((previous) => {
                                      const state = previous[player.id];
                                      if (!state) return previous;
                                      return {
                                        ...previous,
                                        [player.id]: { ...state, actorIdolUses: state.actorIdolUses > idx ? idx : idx + 1 },
                                      };
                                    });
                                    setNightRoleUse("a04", player.id, (dogState.actorIdolUses ?? 0) <= idx, idx);
                                  }} />
                            </div>
                          )}
                          </div>
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                          {roleDef && roleId && (
                            <div className="relative m-1 w-8 h-8 flex-shrink-0">
                              {!exiledTravellerIds.has(player.id) && <GMEffectGlow categories={playerEffectGlows[player.id] ?? []} />}
                              <img
                                src={resolveRoleImage(roleId, {
                                  skinPackId, seasonalEnabled, flexibleEnabled,
                                  flexible: {
                                    objectiveRoleId,
                                    effects,
                                    nightNumber,
                                  },
                                }).src}
                                alt={roleLabel(roleId)}
                                className={`w-8 h-8 rounded ${isPermanentDead || exiledTravellerIds.has(player.id) ? "grayscale" : ""}`}
                              />
                              {(status === "dead-this-night" || isPermanentDead) && (
                                <X className={`absolute inset-0 m-auto w-6 h-6 ${isPermanentDead ? "text-muted-foreground" : "text-destructive"}`} strokeWidth={3} />
                              )}
                              {effects.has("devil_advocate_execution") && (
                                <Crosshair
                                  aria-label={getEffectLabel("devil_advocate_execution", lang)}
                                  className="pointer-events-none absolute inset-0 h-full w-full p-0.5 text-destructive drop-shadow-[0_0_2px_rgba(0,0,0,0.9)]"
                                  strokeWidth={2.5}
                                />
                              )}
                               {isActor && roleId !== "a04" && (
                                 <img src={resolveRoleImage("a04", { skinPackId, seasonalEnabled, flexibleEnabled }).src} alt={roleLabel("a04")} className="absolute -bottom-1 -left-1 h-4 w-4 rounded-sm border border-primary object-cover" />
                               )}
                               {isActor && effectiveActorCopiedRole === "a01" && roleId !== "a01" && (
                                 <img src={resolveRoleImage("a01", { skinPackId, seasonalEnabled, flexibleEnabled }).src} alt={roleLabel("a01")} className="absolute -left-1 -top-1 h-4 w-4 rounded-sm border border-green-400 object-cover" />
                               )}
                               {isDrunkard && roleId !== "a01" && (
                                 <img src={resolveRoleImage("a01", { skinPackId, seasonalEnabled, flexibleEnabled }).src} alt={roleLabel("a01")} className="absolute -bottom-1 -left-1 h-4 w-4 rounded-sm border border-green-400 object-cover" />
                               )}
                               {isMime && roleId !== "a03" && (
                                 <img src={resolveRoleImage("a03", { skinPackId, seasonalEnabled, flexibleEnabled }).src} alt={roleLabel("a03")} className="absolute -bottom-1 -left-1 h-4 w-4 rounded-sm border border-cyan-300 object-cover" />
                               )}
                               {isBoneCollector && roleId !== "t05" && (
                                 <img src={resolveRoleImage("t05", { skinPackId, seasonalEnabled, flexibleEnabled }).src} alt={roleLabel("t05")} className="absolute -bottom-1 -left-1 h-4 w-4 rounded-sm border border-amber-300 object-cover" />
                               )}
                               {dogWolfOwnerRoles[player.id] && (
                                 <img src={resolveRoleImage(dogWolfOwnerRoles[player.id], { skinPackId, seasonalEnabled, flexibleEnabled }).src} alt={roleLabel(dogWolfOwnerRoles[player.id])} className="absolute -bottom-1 -right-1 h-4 w-4 rounded-sm border border-amber-400 object-cover" />
                               )}
                            </div>
                          )}
                          <span className="font-body text-sm min-w-[6rem] flex-1 break-words text-foreground">{player.name}</span>
                          <PlayerEffectIcons baseRole={baseRoleId} currentRole={roleId} effects={indicatorEffects[player.id] ?? effects} poisoned={isThisPoisoned} illusion={isThisIllusion}
                            language={lang} label={effect => gmEffectLabel(gmGameState, player.id, effect, lang)} />
                          {isDuplicate && <AlertTriangle className="h-4 w-4 text-yellow-500 flex-shrink-0" />}
                          <PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" data-status-trigger
                            className="min-h-11 min-w-11" aria-label={`${tt("contextActions")} · ${player.name}`}
                            onClick={event => event.stopPropagation()}>
                            <span aria-hidden="true">⋯</span>
                          </Button></PopoverTrigger>
                          <RoleSelector
                            value={baseRoleId}
                            onChange={(role) => changeRole(player.id, role)}
                            advancedEnabled={advancedEnabled}
                            beginnerMode={beginnerMode}
                            accentTextClass={accent.text}
                            travellerOnly={player.is_traveller}
                          />
                          </div>
                        </div>
                      );

                      return (
                        <PlayerStatusPopover
                          playerDeviceId={development.enabled ? player.id : undefined}
                          embeddedTrigger
                          actions={contextualActions(player.id)}

                          key={player.id}
                          open={listPopoverId === player.id}
                          onOpenChange={(open) => setListPopoverId(open ? player.id : null)}
                          alignmentOptions={alignmentOptions}
                          alignmentOverride={alignmentOverrides[player.id]}
                          alignmentSupportTarget={gmGameState.objectiveSupportTargets[player.id]}
                          onSetAlignment={(objective, supportedPlayerId) => setPlayerAlignment(player.id, objective, supportedPlayerId)}
                        >
                          {rowContent}
                        </PlayerStatusPopover>
                      );
                    })}
                </div>

                {assigningTravellers.map((traveller) => traveller.traveller_role && traveller.traveller_alignment ? (
                  <TravellerAssignmentCard
                    key={traveller.id}
                    player={traveller}
                    roleId={travellerSetupRole(traveller) as RoleId}
                    alignment={traveller.traveller_alignment}
                    language={lang}
                    beginnerControl={beginnerControl(traveller, travellerSetupRole(traveller) as RoleId)}
                    pending={checkpointBusy || travellerSetupPending.has(traveller.id)}
                    onAlignmentChange={(alignment) => void changeTravellerAlignment(traveller.id, alignment)}
                    onRoleChange={(roleId) => void changeTravellerRole(traveller.id, roleId)}
                    onConfirm={() => void confirmTraveller(traveller.id)}
                  />
                ) : null)}

                <Button type="button" variant="outline" className="w-full border-gold/50 text-gold" onClick={() => setTravellerInviteOpen(true)}>
                  {getTranslation(lang).ui.travellers.add}
                </Button>

                {pendingChanges && (
                  <Button
                    onClick={confirmPendingChanges}
                    variant="outline"
                    className="w-full min-h-9 border-amber-400/60 font-display text-amber-300 hover:text-amber-200"
                  >
                    <Send className="h-4 w-4 mr-2" />
                    {tt("confirmChanges")}
                  </Button>
                )}

              </div>
            </div>
          </>
        ) : (
          /* Lobby */
          <div className="flex flex-col lg:flex-row gap-6 max-w-7xl mx-auto items-start">
            <div className="w-full flex-1 min-w-0 flex justify-center">
              {players.length > 0 ? (
                <div className="w-full min-w-0 flex justify-center">
                  <PlayerCircle
                  getStatusEffectLabel={(id, effect) => gmEffectLabel(gmGameState, id, effect, lang)}
                    players={players}
                    totalSlots={players.length}
                    onDropPlayer={updateSeatPosition}
                    isGM
                    roleAssignments={rolesAssigned ? displayRoleAssignments : undefined}
                    abilityRoleAssignments={rolesAssigned ? abilityRoleAssignments : undefined}
                    baseRoleAssignments={rolesAssigned ? roleAssignments : undefined}
                    compact
                    onDragAction={handleDragAction}
                    actorCopiesDrunkard={effectiveActorCopiedRole === "a01"}
                    dogWolfOwnerRoles={dogWolfOwnerRoles}
                    dogWolfStates={dogWolfStates}
                    allowSeatDrag={!rolesAssigned}
                    onInsertPlayer={(playerId, afterPosition) => void insertLobbyPlayerAfter(playerId, afterPosition)}
                  />
                </div>
              ) : (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-20">
                  <p className="text-muted-foreground font-display text-lg">{tt("waitingForPlayers")}</p>
                  <p className="text-muted-foreground text-sm mt-2">{tt("shareCodeOrAdd")}</p>
                </motion.div>
              )}
            </div>

            <div className="w-full lg:w-[24rem] xl:w-[28rem] space-y-4">
              <h2 className="font-display text-sm tracking-widest uppercase text-muted-foreground">{tt("playersHeader")}</h2>

              {!rolesAssigned && <AddPlayerForm onAdd={addManualPlayer} existingNames={existingPlayerNames} />}

              <AnimatePresence>
                {unseatedPlayers.map((player) => (
                  <motion.div
                    key={player.id}
                    layout
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="flex items-center gap-2 bg-card border border-border rounded-lg p-3"
                  >
                    <button
                      type="button"
                      aria-label={tt("seatNext") + " · " + player.name}
                      className="min-h-11 min-w-0 flex-1 cursor-grab rounded text-left [overflow-wrap:anywhere] active:cursor-grabbing"
                      disabled={rolesAssigned}
                      draggable
                      // Keyboard and assistive activation produce a click without a pointer count.
                      onClick={event => { if (event.detail === 0) seatPlayerInNextAvailablePosition(player.id); }}
                      onDoubleClick={() => seatPlayerInNextAvailablePosition(player.id)}
                      onDragStartCapture={e => {
                        e.dataTransfer.setData("playerId", player.id);
                      }}
                    >
                      <span className="font-body text-lg">{player.name}</span>
                      <span className={`ml-2 text-[10px] font-display uppercase tracking-wider ${isPlayerConnected(player) ? "text-green-400" : "text-muted-foreground"}`}>
                        {isPlayerConnected(player) ? (player.is_ready ? tt("ready") : tt("connected")) : tt("disconnected")}
                      </span>
                    </button>
                    {beginnerControl(player)}
                    {testPlayerRemoval(player)}
                  </motion.div>
                ))}
              </AnimatePresence>

              {!rolesAssigned && waitingSeats.map(player => (
                  <div key={player.id} className="flex min-h-14 items-center gap-2 rounded-lg border border-border bg-card px-3 py-1">
                    <span className="min-w-0 flex-1 break-words">{player.seat_position! + 1} · {player.name}</span>
                    {beginnerControl(player)}
                    {testPlayerRemoval(player)}
                  </div>
                ))}

              {unseatedPlayers.length === 0 && players.length > 0 && !rolesAssigned && (
                <p className="text-muted-foreground text-sm">{tt("allSeated")}</p>
              )}

              {!rolesConfirmed && (
                <GameModeSelector
                  value={beginnerMode ? "beginner" : advancedEnabled ? "advanced" : "normal"}
                  language={lang}
                  beginnerLocked={rolesAssigned}
                  onChange={mode => {
                    setBeginnerMode(mode === "beginner");
                    setAdvancedEnabled(mode === "advanced");
                  }}
                />
              )}

              {room.status === "lobby" && !rolesAssigned && (
                <PreferredRoles roles={preferredRoles} onChange={gmSet.preferredRoles} />
              )}

              {rolesAssigned && (
                <div className="space-y-2">
                  <h3 className="font-display text-xs tracking-widest uppercase text-muted-foreground mt-4">{tt("rolesAssignmentHeader")}</h3>
                  {beginnerConflict && <p role="status" className="text-sm text-amber-300">{getTranslation(lang).ui.beginnerPlayer.conflict}</p>}
                  {waitingSeats.map((player) => {
                      const roleId = roleAssignments[player.id];
                      const roleDef = roleId ? ROLES[roleId] : null;
                      const isDuplicate = roleId && duplicateRoles.has(roleId);

                      return (
                        <div
                          key={player.id}
                          className={`gm-roster-row flex flex-wrap items-center gap-2 bg-card border rounded-lg p-2 ${isDuplicate ? "border-yellow-500" : "border-border"}`}
                        >
                          {roleDef && (
                            <img src={resolveRoleImage(roleId, { skinPackId, seasonalEnabled, flexibleEnabled }).src} alt={roleLabel(roleId)} className="w-8 h-8 rounded flex-shrink-0" />
                          )}
                          <span className="font-body text-sm min-w-[6rem] flex-1 break-words">
                            {player.name}
                            <span className={`ml-2 text-[9px] font-display uppercase tracking-wider ${isPlayerConnected(player) ? "text-green-400" : "text-muted-foreground"}`}>
                              {isPlayerConnected(player) ? (player.is_ready ? tt("ready") : tt("connected")) : tt("disconnected")}
                            </span>
                          </span>
                          {isDuplicate && <AlertTriangle className="h-4 w-4 text-yellow-500 flex-shrink-0" />}
                          {beginnerControl(player, roleId)}
                          <RoleSelector value={roleId} onChange={(role) => changeRole(player.id, role)} advancedEnabled={advancedEnabled} beginnerMode={beginnerMode} />
                        </div>
                      );
                    })}
                </div>
              )}

              {!rolesAssigned && players.length >= 2 && room.status === "lobby" && (
                <Button
                  onClick={confirmRoom}
                  disabled={checkpointBusy || unseatedPlayers.length > 0}
                  className="w-full h-12 font-display tracking-wider bg-primary hover:bg-blood-glow glow-blood mt-6"
                >
                  {tt("confirmAndAssign")}
                </Button>
              )}

              {rolesAssigned && room.status === "lobby" && (
                <Button variant="outline" onClick={confirmRoom} disabled={checkpointBusy || unseatedPlayers.length > 0}
                  className="mt-3 min-h-11 h-auto w-full whitespace-normal">
                  <RotateCcw className="mr-2 h-4 w-4 shrink-0" />
                  {tt("rerollRoster")}
                </Button>
              )}
              {rolesAssigned && room.status === "lobby" && (
                <Button
                  disabled={checkpointBusy}
                  onClick={sendRolesToPlayers}
                  className="w-full h-12 font-display tracking-wider bg-primary hover:bg-blood-glow glow-blood mt-4"
                >
                  <Send className="h-4 w-4 mr-2" />
                  {tt("sendRolesToPlayers")}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {!hideScreenMode && <GMInteractionWorkspace language={lang} items={activeInformation.map(result => ({
        id: result.id, label: `${getRoleLabel(result.role, lang)} · ${players.find(p => p.id === result.receiverId)?.name ?? ''}`,
        actorLabel: players.find(p => p.id === result.receiverId)?.name,
        content: <RevealModal language={lang} open onClose={() => closeInformation(result.id)} title={getRoleLabel(result.role, lang)}
          cards={result.cards.map(card => presentInformationCard(card, lang))} onRoleClick={role => openRulebook(role)} />,
      }))} />}

      <RulebookModal
        open={rulebookOpen}
        onOpenChange={setRulebookOpen}
        language={lang}
        roleId={rulebookRoleId}
        beginnerMode={beginnerMode}
        eightToElevenMode={isEightToElevenPlayerCount(players.filter((p) => !p.is_traveller).length)}
      />

      <GameLogModal
        runtimeMs={gameRuntime.elapsedMs}
        open={gameLogOpen}
        onOpenChange={setGameLogOpen}
        language={lang}
        events={gameLogEvents}
        players={players}
        roleAssignments={roleAssignments}
        playerStatuses={playerStatuses}
        permanentlyDead={permanentlyDead}
        playerEffects={displayedPlayerEffects}
        poisonedPlayerId={poisonedPlayerId}
        poisonedPlayerIds={poisonedPlayerIds}
        illusionPlayerId={illusionPlayerId}
        illusionPlayerIds={illusionPlayerIds}
      />

      <GameOverModal
        result={publicConclusion?.id !== dismissedConclusion ? publicConclusion : null}
        onDismiss={() => setDismissedConclusion(publicConclusion?.id ?? null)}
      />

      <WinPickerModal
        open={winPickerOpen}
        onClose={() => setWinPickerOpen(false)}
        onPick={(kind) => {
          setWinPickerOpen(false);
          setTieWinnerGroups(new Set());
          setManualWinKind(kind);
        }}
      />

      <WinConfirmModal
        open={!!pendingWinKind}
        kind={pendingWinKind}
        onDecline={() => {
          if (manualWinKind) {
            setManualWinKind(null);
            setTieWinnerGroups(new Set());
            return;
          }
          if (automaticWinKind) {
            setDeclinedAutomaticVictory({ kind: automaticWinKind, signature: victoryStateSignature });
            setAutomaticWinKind(null);
          }
        }}
        onAccept={() => {
          if (pendingWinKind) sendGameOver(pendingWinKind);
        }}
        tieWinnerGroups={tieWinnerGroups}
        onTieWinnerGroupToggle={(kind) => {
          setTieWinnerGroups((current) => {
            const next = new Set(current);
            if (next.has(kind)) next.delete(kind);
            else next.add(kind);
            return next;
          });
        }}
      />

      <AnimatePresence>
        {qrPopupOpen && (
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            data-modal-backdrop="opaque"
            className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-background p-4"
            onClick={() => setQrPopupOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.85 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.85 }}
              className="flex max-h-[calc(100vh-2rem)] flex-col items-center gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="rounded-lg bg-parchment p-4 shadow-md">
                <QRCodeSVG
                  value={joinUrl}
                  size={512}
                  bgColor="hsl(40, 30%, 85%)"
                  fgColor="hsl(30, 10%, 8%)"
                  style={{ width: "min(72vw, 52vh, 28rem)", height: "auto", maxWidth: "100%" }}
                />
              </div>
              <div className="font-display text-4xl tracking-[0.3em] text-foreground">{room.code}</div>
              <div className="w-full max-w-md space-y-2">
                <div className="flex gap-2">
                  <Input
                    aria-label="Join link base URL"
                    value={getLanConfig() ? defaultJoinBaseUrl : joinBaseOverride || defaultJoinBaseUrl}
                    disabled={!!getLanConfig()}
                    onChange={(event) => setJoinBaseOverride(event.target.value)}
                    className="h-10 bg-secondary border-border text-xs"
                    placeholder="http://YOUR-LAN-IP:8080"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    onClick={copyJoinUrl}
                    title={tt("copyJoinLink")}
                    aria-label={tt("copyJoinLink")}
                    className="h-10 w-10 flex-shrink-0"
                  >
                    {copiedJoinLink ? <Check className="h-4 w-4 text-gold" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="break-all text-center text-xs text-muted-foreground">{joinUrl}</p>
                {copiedJoinLink && (
                  <p className="text-center text-xs font-display tracking-wider text-primary">
                    {getToast("okJoinLinkCopied", lang)}
                  </p>
                )}
              </div>
              <button
                onClick={() => setQrPopupOpen(false)}
                className="text-muted-foreground hover:text-foreground font-display text-sm tracking-widest uppercase"
              >{getTranslation(lang).ui.actions.close}</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </OpaqueModalBackdropContext.Provider>
    </LanguageContext.Provider>
  );
};

export default GMRoom;
