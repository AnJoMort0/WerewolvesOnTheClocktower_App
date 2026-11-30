import { resolveHarlotChange } from "@/lib/harlot";
import { chooseArchangelGhost } from "@/lib/archangel";
import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { QRCodeSVG } from "qrcode.react";
import { motion, AnimatePresence } from "framer-motion";
import { PlayerCircle } from "@/components/game/PlayerCircle";
import { AddPlayerForm } from "@/components/game/AddPlayerForm";
import { RoleSelector } from "@/components/game/RoleSelector";
import { CHARACTER_ACCENT, getCharacterAffiliation } from "@/lib/characterAccent";
import { NightScript } from "@/components/game/NightScript";
import { DayTribunalPanel, type DayTribunalPanelHandle } from "@/components/game/DayTribunalPanel";
import { PlayerStatusPopover } from "@/components/game/PlayerStatusPopover";
import { FortuneTellerRevealModal } from "@/components/game/FortuneTellerRevealModal";
import { RevealModal, type RevealCard } from "@/components/game/RevealModal";
import { resolveKillerCard } from "@/lib/killerCard";
import { RulebookModal } from "@/components/game/RulebookModal";
import { GameLogModal } from "@/components/game/GameLogModal";
import { GMPhoneActionModal } from "@/components/game/GMPhoneActionModal";
import { GMPlayerActionModal, type GMPlayerActionModalMode } from "@/components/game/GMPlayerActionModal";
import { useGMPlayerActionMirrors } from "@/hooks/usePlayerActionMirrors";
import { MonkeyRevealModal } from "@/components/game/MonkeyRevealModal";
import { FoxRevealModal } from "@/components/game/FoxRevealModal";
import { InvestigatorRevealModal } from "@/components/game/InvestigatorRevealModal";
import { WasherwomanRevealModal } from "@/components/game/WasherwomanRevealModal";
import { GypsyRevealModal } from "@/components/game/GypsyRevealModal";
import { GamblerGuessModal } from "@/components/game/GamblerGuessModal";
import { GMPlayerActionApprovalPanel } from "@/components/game/GMPlayerActionApprovalPanel";
import { TravellerAlignmentModal } from "@/components/game/TravellerAlignmentModal";
import {
  TravellerAssignmentCard,
  TravellerInviteModal,
  TravellerPlacementToken,
  TravellerRequestPanel,
} from "@/components/game/TravellerControls";
import { SkinPackSelectButton } from "@/components/game/SkinPackSelector";
import { Copy, Check, Users, Send, AlertTriangle, X, Minus, Play, Pause, Settings, FlaskConical, BookOpen, RotateCcw, Trash2, Trophy, Eye, EyeOff, ScrollText, MonitorUp, Crosshair } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { assignRoles, ESSENTIAL_ROLES, EVIL_ROLES, LIMITED_USE_ROLES, ROLES, MIME_COPY_ROLES, TRAVELLER_ROLES, WEREWOLF_ROLES, WEB_IMMUNE_ROLES, getExpectedWerewolfCount, isRoleId, type RoleId } from "@/lib/roles";
import { LanguageContext, coerceLanguage, getEffectLabel, getRoleLabel, getScripts, getTranslation, t, getToast, getValidation, getGameOver, format, type Language, type WinKind } from "@/lib/i18n";
import { getActiveSeasonalRoleIds, resolveRoleImage } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import { getScriptOrderIndex } from "@/lib/nightScript";
import { buildJoinUrl, getDefaultJoinBaseUrl, normalizeJoinBaseUrl } from "@/lib/joinUrl";
import { getLanConfig, setLanSnapshotBackupBlocked } from "@/lib/lanMode";
import { createRandomId } from "@/lib/randomId";
import { copyText } from "@/lib/clipboard";
import { OpaqueModalBackdropContext } from "@/lib/modalBackdrop";
import { GameModalMinimizeContext } from "@/lib/gameModalMinimize";
import {
  canWhiteWolfTarget,
  getCircularDistances,
  getLittleGirlAnswerKind,
  hasOtherLivingWerewolf,
  LITTLE_GIRL_POISONED_ANSWERS,
  shouldTransformEvilPoisonedSister,
  type LittleGirlAnswerKind,
  type WhiteWolfPlayerState,
} from "@/lib/gameRules";
import { detectAutomaticVictory, getVictoryStateSignature, playerWinsAnyVictoryGroup, type AutomaticWinKind, type VictoryPlayer } from "@/lib/victory";
import { WinConfirmModal, WinPickerModal } from "@/components/game/WinConfirmModal";
import { MAX_GAME_LOG_EVENTS, normalizeGameLogEvents, type GameLogEvent, type GameLogPhase, type GameLogPlayerSnapshot, type GameLogSnapshot } from "@/lib/gameLog";
import { getRoomDisplayStorageKey, ROOM_DISPLAY_SNAPSHOT_VERSION, type RoomDisplaySnapshot } from "@/lib/roomDisplay";
import { normalizeStatusEffectSet, type PlayerStatus, type StatusEffect } from "@/lib/effects";
import { STATUS_EFFECT_ICONS } from "@/lib/effectPresentation";
import { WASHERWOMAN_CLOTHES, type ClothingEffect } from "@/lib/washerwoman";
import { hasAttackImmunity, resolveProtectedDeaths } from "@/lib/immunity";
import { useGMPhoneActions } from "@/hooks/usePhoneActions";
import { useGameRuntime } from "@/hooks/useGameRuntime";
import { formatGameRuntime } from "@/lib/gameRuntime";
import { getCompletedPhoneActionParticipants, getPhoneView, getRoleActionPhoneConfig, isRoleActionPhoneMode, shouldExhaustMonkeyPower, type PhoneAction, type PhoneSession, type PhoneWorld } from "@/lib/phoneActions";
import { changedPowerUse, getNightActors, nightPowerUseKey } from "@/lib/scriptActionTracking";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { isProphecyRetentionActive } from "@/lib/prophecy";
import { canColossusRetaliate, isColossusTarget, resolveColossusTarget } from "@/lib/colossus";
import {
  EMPTY_ACTOR_POWER_STATE,
  encodeActorCharacter,
  getActorIdolUsesAfterSelection,
  getEffectiveRoleAssignments,
  parsePlayerCharacter,
  type ActorPowerState,
} from "@/lib/actor";
import {
  encodeDrunkardCharacter,
  getDrunkardReplacementCandidates,
  isDrunkardActingPoisoned,
  pickDrunkardReplacement,
} from "@/lib/drunkard";
import {
  advanceDogWolfStateForNight,
  createDogWolfState,
  createInheritedDogWolfState,
  getDogActorCopiedRoleForDisplay,
  getDogWolfAbilityRoleAssignments,
  getDogWolfPlayerIds,
  getDogWolfObjectiveRoleAssignments,
  type DogWolfStates,
} from "@/lib/dogWolf";
import {
  encodePlayerCharacterMetadata,
  OBJECTIVE_EFFECT_IDS,
  parsePlayerCharacterMetadata,
  type ObjectiveEffectId,
} from "@/lib/playerCharacter";
import {
  normalizePlayerActionState,
  createPlayerActionRequest,
  createPlayerActionRequestId,
  getPowerUseChanges,
  getPlayerActionNoticeKey,
  getPlayerActionRole,
  type PlayerActionRequest,
  type PlayerActionState,
} from "@/lib/playerActions";
import { resolveRoomPlayerAction, submitRoomPlayerAction, synchronizeRoomPlayerActions } from "@/lib/playerActionClient";
import { getDuplicateUniqueRoles } from "@/lib/roleValidation";
import poisonedIcon from "@/assets/display/icons/poisoned.webp";
import illusionIcon from "@/assets/display/icons/illusion.webp";
import immunityIcon from "@/assets/display/icons/immunity_full.webp";
import villagerIcon from "@/assets/display/icons/villager.webp";
import { ROLE_DRAG_ACTIONS as SHARED_ROLE_DRAG_ACTIONS } from "@/lib/roleActions";
import { pickTravellerAlignment, pickTravellerRole, type TravellerAlignment, type TravellerState } from "@/lib/travellers";
import { acceptTimerRevision, formatTimerCountdown, parseTimerState, type TimerState } from "@/lib/timerState";
import { useProjectedRoomTimer } from "@/hooks/useProjectedRoomTimer";
import { transitionWithRecovery } from "@/lib/timerTransitionClient";

const JOIN_BASE_URL_STORAGE_KEY = "wotct_join_base_url";
const GM_ADVANCED_STORAGE_PREFIX = "wotct_gm_advanced_";
const GM_SNAPSHOT_STORAGE_PREFIX = "wotct_gm_snapshot_";
const GM_SNAPSHOT_VERSION = 1;
const GM_SNAPSHOT_RETENTION_MS = 24 * 60 * 60 * 1000;
const SOLO_OBJECTIVE_ROLES: RoleId[] = ["s01", "s02", "as01b"];
const ROLE_DRAG_ACTIONS: Partial<Record<RoleId, string>> = {
  ...SHARED_ROLE_DRAG_ACTIONS,
  s01: "role-s01",
};

function getIndependentActionUses(powerState: ActorPowerState | undefined, role: RoleId): number | undefined {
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
  return player.seat_position !== null && player.id !== actorId && player.id !== targetId
    && permanentlyDead.has(player.id) === (role === "v18");
}

type Room = {
  id: string;
  code: string;
  status: string;
  language?: Language;
  player_action_state?: PlayerActionState | null;
  phase_state?: { phase: "night" | "day" | "tribunal"; number: number; beginnerMode?: boolean } | null;
  timer_state?: TimerState | null;
  timer_defaults?: TimerDefaults | null;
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

type GMSnapshot = {
  version: typeof GM_SNAPSHOT_VERSION;
  savedAt: number;
  roleAssignments: Record<string, RoleId>;
  rolesAssigned: boolean;
  pendingChanges: boolean;
  advancedEnabled: boolean;
  beginnerMode?: boolean;
  nightNumber: number;
  playerStatuses: Record<string, PlayerStatus>;
  permanentlyDead: string[];
  poisonedPlayerId: string | null;
  poisonTargetsBySource?: Record<string, string>;
  illusionPlayerId: string | null;
  illusionTargetsBySource?: Record<string, string>;
  shamanCharges: number;
  lastNightDeadPlayerIds: string[];
  foxDisabled: boolean;
  monkeyDisabled?: boolean;
  nightTargetedPlayerIds: string[];
  rustedKnightLinkedDeath: string | null;
  tetanusSourcePlayerIds?: Record<string, string>;
  gameCyclePhase: "night" | "day" | "tribunal";
  dayPhase: "day" | "tribunal";
  killSources: Record<string, string>;
  killSourcePlayerIds?: Record<string, string>;
  savedLoverSuicideIds?: string[];
  fortuneTellerFakeMap: Record<string, string> | null;
  witchDeathNight: number | null;
  playerEffects: Record<string, StatusEffect[]>;
  clothesPersistentCharredPlayerIds?: string[];
  clothesBaselineKey?: string;
  paranoidCharges: number;
  angelCharges: number;
  bigBadWolfCharges: number;
  cupidCharges: number;
  werewolfSeerUsed: boolean;
  vampireWolfUsed: boolean;
  dayKilledPlayerIds: string[];
  paranoidKillName: string | null;
  prophecyDeadAtNight: Record<string, number>;
  judgeCharges: number;
  accuserCharges: number;
  saviourLastTarget: string | null;
  villageElderLastTarget: string | null;
  vampireVictimKeepsPower: boolean;
  spiderDayChangeUsed: boolean;
  motherCurseChangeUsed: boolean;
  packHuntTargets?: string[];
  alignmentOverrides?: Record<string, RoleId>;
  travellerUses?: Record<string, number>;
  cubSecondHunt?: boolean;
  astronomerBlocksWerewolvesTonight: boolean;
  hideScreenMode: boolean;
  syncedTimerState: TimerState | null;
  completedScriptLineKeys: string[];
  completedScriptLineActors?: Record<string, string[]>;
  usedNightPowerKeys?: string[];
  trackedActedTonightPlayerIds?: string[];
  trackedAlertPlayerIds?: string[];
  actionTrackingVersion?: number;
  scriptActionLineKeys?: string[];
  colossusUsedPlayerIds?: string[];
  usedTravellerPowerIds?: string[];
  bureaucratUsesByPlayer?: Record<string, number>;
  colossusNightSeed?: number;
  werewolfDeathFlags?: Record<string, boolean>;
  gameLogEvents: GameLogEvent[];
  declinedAutomaticVictory?: { kind: AutomaticWinKind; signature: string } | null;
  actorIdolUses?: number;
  actorCopiedRole?: RoleId | null;
  actorCopyNoticeNight?: number | null;
  actorPowerState?: ActorPowerState;
  mimeCopiedRole?: RoleId | null;
  mimeMechanicalRole?: RoleId | null;
  mimeCornerRole?: RoleId | null;
  mimePowerState?: ActorPowerState;
  mimeDayImmunityTargetIds?: string[];
  mimeWitchPoison?: { targetPlayerId: string; nightNumber: number } | null;
  boneCollectorCopiedRole?: RoleId | null;
  boneCollectorCopiedPlayerId?: string | null;
  boneCollectorCopyExpiresAfterNight?: number | null;
  boneCollectorPowerState?: ActorPowerState;
  drunkardReplacementRole?: RoleId | null;
  drunkardPowerState?: ActorPowerState;
  dogWolfStates?: DogWolfStates;
  sourcedEffectTargets?: Record<string, Partial<Record<StatusEffect, string>>>;
  spiderCaughtBySource?: Record<string, string[]>;
};

type LegacyActorPowerState = Partial<ActorPowerState> & {
  chamanCharges?: number;
  paranoicoCharges?: number;
  anjoCharges?: number;
  lobisomemMauCharges?: number;
  cupidoCharges?: number;
  lobisomemVidenteUsed?: boolean;
  lobisomemVampiroUsed?: boolean;
  juizCharges?: number;
  acusadorCharges?: number;
  salvadorLastTarget?: string | null;
  chefeLastTarget?: string | null;
};

type LegacyGMSnapshotFields = Partial<GMSnapshot> & {
  chamanCharges?: number;
  cavalerioLinkedDeath?: string | null;
  videnteFakeMap?: Record<string, string> | null;
  bruxaDeathNight?: number | null;
  paranoicoCharges?: number;
  anjoCharges?: number;
  lobisomemMauCharges?: number;
  cupidoCharges?: number;
  lobisomemVidenteUsed?: boolean;
  lobisomemVampiroUsed?: boolean;
  paranoicoKillName?: string | null;
  profeciaDeadAtNight?: Record<string, number>;
  juizCharges?: number;
  acusadorCharges?: number;
  salvadorLastTarget?: string | null;
  chefeLastTarget?: string | null;
};

const getGMSnapshotStorageKey = (roomId: string) => `${GM_SNAPSHOT_STORAGE_PREFIX}${roomId}`;

function serializeEffects(effects: Record<string, Set<StatusEffect>>): Record<string, StatusEffect[]> {
  return Object.fromEntries(Object.entries(effects).map(([playerId, set]) => [playerId, Array.from(normalizeStatusEffectSet(set))]));
}

function restoreActorPowerState(value: LegacyActorPowerState | null | undefined): ActorPowerState {
  const state = value ?? {};
  return {
    ...EMPTY_ACTOR_POWER_STATE,
    ...state,
    shamanCharges: state.shamanCharges ?? state.chamanCharges ?? EMPTY_ACTOR_POWER_STATE.shamanCharges,
    paranoidCharges: state.paranoidCharges ?? state.paranoicoCharges ?? EMPTY_ACTOR_POWER_STATE.paranoidCharges,
    angelCharges: state.angelCharges ?? state.anjoCharges ?? EMPTY_ACTOR_POWER_STATE.angelCharges,
    bigBadWolfCharges: state.bigBadWolfCharges ?? state.lobisomemMauCharges ?? EMPTY_ACTOR_POWER_STATE.bigBadWolfCharges,
    cupidCharges: state.cupidCharges ?? state.cupidoCharges ?? EMPTY_ACTOR_POWER_STATE.cupidCharges,
    werewolfSeerUsed: state.werewolfSeerUsed ?? state.lobisomemVidenteUsed ?? EMPTY_ACTOR_POWER_STATE.werewolfSeerUsed,
    vampireWolfUsed: state.vampireWolfUsed ?? state.lobisomemVampiroUsed ?? EMPTY_ACTOR_POWER_STATE.vampireWolfUsed,
    judgeCharges: state.judgeCharges ?? state.juizCharges ?? EMPTY_ACTOR_POWER_STATE.judgeCharges,
    accuserCharges: state.accuserCharges ?? state.acusadorCharges ?? EMPTY_ACTOR_POWER_STATE.accuserCharges,
    saviourLastTarget: state.saviourLastTarget ?? state.salvadorLastTarget ?? EMPTY_ACTOR_POWER_STATE.saviourLastTarget,
    villageElderLastTarget: state.villageElderLastTarget ?? state.chefeLastTarget ?? EMPTY_ACTOR_POWER_STATE.villageElderLastTarget,
  };
}

function restoreDogWolfStates(states: DogWolfStates | undefined): DogWolfStates {
  if (!states) return {};
  return Object.fromEntries(Object.entries(states).map(([playerId, state]) => [
    playerId,
    {
      ...state,
      powerState: restoreActorPowerState(state.powerState as LegacyActorPowerState),
    },
  ])) as DogWolfStates;
}

function restoreEffects(effects: Record<string, Iterable<unknown>> | undefined): Record<string, Set<StatusEffect>> {
  if (!effects) return {};
  return Object.fromEntries(Object.entries(effects).map(([playerId, values]) => [playerId, normalizeStatusEffectSet(values)]));
}

function pruneOldGMSnapshots() {
  if (typeof window === "undefined") return;
  const now = Date.now();
  for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
    const key = window.localStorage.key(i);
    if (!key?.startsWith(GM_SNAPSHOT_STORAGE_PREFIX)) continue;
    try {
      const parsed = JSON.parse(window.localStorage.getItem(key) || "");
      if (parsed?.version === GM_SNAPSHOT_VERSION && typeof parsed.savedAt === "number"
        && now - parsed.savedAt > GM_SNAPSHOT_RETENTION_MS) {
        window.localStorage.removeItem(key);
        const storedRoomId = key.slice(GM_SNAPSHOT_STORAGE_PREFIX.length);
        window.localStorage.removeItem(`${GM_ADVANCED_STORAGE_PREFIX}${storedRoomId}`);
        window.localStorage.removeItem(getRoomDisplayStorageKey(storedRoomId));
      }
    } catch {
      // Unknown saved data remains available for manual recovery.
    }
  }
}

const POISON_DRAG_ROLE: RoleId = "e02";
const KILL_DRAG_ROLE: RoleId = "e01";
const SHAMAN_ROLE: RoleId = "e03";
const ILLUSION_DRAG_ROLE: RoleId = "a06";
const RUSTED_KNIGHT_ROLE: RoleId = "v07";
const DEAD_SOURCE_EFFECTS: Partial<Record<RoleId, StatusEffect[]>> = {
  v09: ["soldier"],
  v11: ["vote_against", "vote_double"],
  v16: ["host"],
  v17: ["immunity_full"],
  v19: ["prophecy"],
  v23: ["webbed", "webbed_dog"],
  m07: ["cursed"],
  f01: ["vote_revoked"],
};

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
const NIGHT_START_CLEARED_EFFECTS: StatusEffect[] = ["vote_against", "vote_double", "vote_revoked"];

function GMRoom() {
  const { roomId } = useParams<{ roomId: string }>();
  return <GMRoomSession key={roomId} roomId={roomId} />;
}

function GMRoomSession({ roomId }: { roomId?: string }) {
  const { skinPackId } = useSkinPack();
  const [room, setRoom] = useState<Room | null>(null);
  const [roomLoadError, setRoomLoadError] = useState<"missing" | "connection" | null>(null);
  const [roomLoadAttempt, setRoomLoadAttempt] = useState(0);
  const [players, setPlayers] = useState<Player[]>([]);
  const [copied, setCopied] = useState(false);
  const [copiedJoinLink, setCopiedJoinLink] = useState(false);
  const [playerActionState, setPlayerActionState] = useState<PlayerActionState>(() => normalizePlayerActionState(null));
  const [resolvingPlayerAction, setResolvingPlayerAction] = useState(false);
  const playerActionSyncInFlight = useRef(false);
  const playerActionResolutionsInFlight = useRef(new Set<string>());
  const mirroredSubmissionInFlight = useRef(false);
  const playerActionDecisions = useRef(new Map<string, { mutationId: string; accepted: boolean; uses?: number }>());
  const [uncertainPlayerAction, setUncertainPlayerAction] = useState<PlayerActionRequest | null>(null);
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
  const [roleAssignments, setRoleAssignments] = useState<Record<string, RoleId>>({});
  const [rolesAssigned, setRolesAssigned] = useState(false);
  const [pendingChanges, setPendingChanges] = useState(false);
  const pendingRoleDraft = useRef(false);
  pendingRoleDraft.current = pendingChanges;
  const [advancedEnabled, setAdvancedEnabled] = useState(() => {
    if (typeof window === "undefined" || !roomId) return false;
    try {
      return window.localStorage.getItem(`${GM_ADVANCED_STORAGE_PREFIX}${roomId}`) === "1";
    } catch {
      console.warn("Could not read the optional Advanced Mode preference in this browser.");
      return false;
    }
  });
  const [beginnerMode, setBeginnerMode] = useState(false);

  // Night & status tracking
  const [nightNumber, setNightNumber] = useState(1);
  const [playerStatuses, setPlayerStatuses] = useState<Record<string, PlayerStatus>>({});
  const [permanentlyDead, setPermanentlyDead] = useState<Set<string>>(new Set());
  const [poisonTargetsBySource, setPoisonTargetsBySource] = useState<Record<string, string>>({});
  const [illusionTargetsBySource, setIllusionTargetsBySource] = useState<Record<string, string>>({});
  const [listPopoverId, setListPopoverId] = useState<string | null>(null);
  const [shamanCharges, setShamanCharges] = useState(0);
  const [lastNightDeadPlayerIds, setLastNightDeadPlayerIds] = useState<string[]>([]);
  const [fortuneTellerModalOpen, setFortuneTellerModalOpen] = useState(false);
  const [fortuneTellerModalPoisoned, setFortuneTellerModalPoisoned] = useState(false);
  const [foxDisabled, setFoxDisabled] = useState(false);
  const [nightTargetedPlayerIds, setNightTargetedPlayerIds] = useState<Set<string>>(new Set());
  const [rustedKnightLinkedDeath, setRustedKnightLinkedDeath] = useState<string | null>(null);
  const [tetanusSourcePlayerIds, setTetanusSourcePlayerIds] = useState<Record<string, string>>({});

  // Game cycle
  const [gameCyclePhase, setGameCyclePhase] = useState<"night" | "day" | "tribunal">("night");
  const [dayPhase, setDayPhase] = useState<"day" | "tribunal">("day");

  // Kill tracking
  const [killSources, setKillSources] = useState<Record<string, string>>({});
  const [savedLoverSuicideIds, setSavedLoverSuicideIds] = useState<string[]>([]);
  const [killSourcePlayerIds, setKillSourcePlayerIds] = useState<Record<string, string>>({});

  // FortuneTeller fake map
  const [fortuneTellerFakeMap, setFortuneTellerFakeMap] = useState<Record<string, string> | null>(null);

  // Poison auto-removal tracking
  const [witchDeathNight, setWitchDeathNight] = useState<number | null>(null);

  // Status effects per player
  const [playerEffects, setPlayerEffects] = useState<Record<string, Set<StatusEffect>>>({});
  const [clothesPersistentCharredPlayerIds, setClothesPersistentCharredPlayerIds] = useState<Set<string>>(new Set());
  const [clothesBaselineKey, setClothesBaselineKey] = useState("");

  // Role charges
  const [paranoidCharges, setParanoidCharges] = useState(0);
  const [angelCharges, setAngelCharges] = useState(0);
  const [bigBadWolfCharges, setBigBadWolfCharges] = useState(0);
  const [cupidCharges, setCupidCharges] = useState(0);
  const [werewolfSeerUsed, setWerewolfSeerUsed] = useState(false);
  const [vampireWolfUsed, setVampireWolfUsed] = useState(false);

  // Executado tracking for day kills
  const [dayKilledPlayerIds, setDayKilledPlayerIds] = useState<string[]>([]);
  const [timerDefaults, setTimerDefaults] = useState<TimerDefaults>(FALLBACK_TIMER_DEFAULTS);

  // Paranoid kill announcement for tribunal
  const [paranoidKillName, setParanoidKillName] = useState<string | null>(null);

  // Reveal modals (Little Girl, Lamplighter, Werewolf Seer)
  const [qrPopupOpen, setQrPopupOpen] = useState(false);
  const [travellerInviteOpen, setTravellerInviteOpen] = useState(false);
  const [littleGirlRevealOpen, setLittleGirlRevealOpen] = useState(false);
  const [littleGirlRevealCards, setLittleGirlRevealCards] = useState<RevealCard[]>([]);
  const [lamplighterRevealOpen, setLamplighterRevealOpen] = useState(false);
  const [werewolfSeerRevealOpen, setWerewolfSeerRevealOpen] = useState(false);
  const [werewolfSeerRevealedVictim, setWerewolfSeerRevealedVictim] = useState<{ id: string; name: string; role: RoleId } | null>(null);
  const [lamplighterPickedRole, setLamplighterPickedRole] = useState<RoleId | null>(null);
  const [lamplighterPickedCharges, setLamplighterPickedCharges] = useState<boolean[]>([]);

  // Track when a prophecy-tagged player became perma-dead (for +1 night persistence).
  // Key: playerId. Value: nightNumber the player perma-died with prophecy status.
  // The player's role line still appears during nightNumber === storedNight + 1.
  const [prophecyDeadAtNight, setProphecyDeadAtNight] = useState<Record<string, number>>({});

  // Track Judge/Accuser checkboxes (live action only)
  const [judgeCharges, setJudgeCharges] = useState(0);
  const [accuserCharges, setAccuserCharges] = useState(0);

  // Track last targets for Saviour / VillageElder da Aldeia (so retarget removes the previous effect)
  const [saviourLastTarget, setSaviourLastTarget] = useState<string | null>(null);
  const [villageElderLastTarget, setVillageElderLastTarget] = useState<string | null>(null);

  // Vampire victim "keeps power" toggle (default true once turned). Square checkbox.
  const [vampireVictimKeepsPower, setVampireVictimKeepsPower] = useState(true);
  const [spiderDayChangeUsed, setSpiderDayChangeUsed] = useState(false);
  const [motherCurseChangeUsed, setMotherCurseChangeUsed] = useState(false);
  const [packHuntTargets, setPackHuntTargets] = useState<string[]>([]);
  const [alignmentOverrides, setAlignmentOverrides] = useState<Record<string, RoleId>>({});
  const [travellerUses, setTravellerUses] = useState<Record<string, number>>({});
  const [cubSecondHunt, setCubSecondHunt] = useState(false);
  const [astronomerBlocksWerewolvesTonight, setAstronomerBlocksWerewolvesTonight] = useState(false);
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
  const pendingActorCopyLogRef = useRef<RoleId | null>(null);
  const pendingDrunkardSetupLogRef = useRef<RoleId | null>(null);
  const pendingDogOwnerLogRef = useRef<Array<{ dogPlayerId: string; ownerPlayerId: string }>>([]);
  const pendingDogRoleChangeLogRef = useRef<Array<{ dogPlayerId: string; fromRole: RoleId; toRole: RoleId }>>([]);
  const pendingActorDogFallbackLogRef = useRef<string | null>(null);
  const pendingRoleChangeSourcesRef = useRef<Map<string, { sourcePlayerId: string; sourceRole: RoleId }>>(new Map());
  const pendingGameActionLogSourcesRef = useRef<Map<string, string>>(new Map());
  const suppressedPoisonLogAddsRef = useRef<Set<string>>(new Set());
  const suppressedEffectLogAddsRef = useRef<Set<string>>(new Set());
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
  const [spiderRevealOpen, setSpiderRevealOpen] = useState(false);
  const [spiderRevealCards, setSpiderRevealCards] = useState<RevealCard[]>([]);

  // Spy (f02) reveal modal
  const [spyRevealOpen, setSpyRevealOpen] = useState(false);
  const [spyRevealCards, setSpyRevealCards] = useState<RevealCard[]>([]);
  const [gmSnapshotLoaded, setGmSnapshotLoaded] = useState(false);
  const [monkeyDisabled, setMonkeyDisabled] = useState(false);
  const gameRuntime = useGameRuntime(roomId, room?.status, gmSnapshotLoaded);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [winPickerOpen, setWinPickerOpen] = useState(false);
  const [manualWinKind, setManualWinKind] = useState<WinKind | null>(null);
  const [tieWinnerGroups, setTieWinnerGroups] = useState<Set<AutomaticWinKind>>(new Set());
  const [automaticWinKind, setAutomaticWinKind] = useState<AutomaticWinKind | null>(null);
  const [declinedAutomaticVictory, setDeclinedAutomaticVictory] = useState<{ kind: AutomaticWinKind; signature: string } | null>(null);
  const [completedScriptLineKeys, setCompletedScriptLineKeys] = useState<Set<string>>(new Set());
  const [completedScriptLineActors, setCompletedScriptLineActors] = useState<Record<string, string[]>>({});
  const [usedNightPowerKeys, setUsedNightPowerKeys] = useState<Set<string>>(new Set());
  const [trackedActedTonightPlayerIds, setTrackedActedTonightPlayerIds] = useState<Set<string>>(new Set());
  const [trackedAlertPlayerIds, setTrackedAlertPlayerIds] = useState<Set<string>>(new Set());
  const [colossusUsedPlayerIds, setColossusUsedPlayerIds] = useState<Set<string>>(new Set());
  const colossusUsedRef = useRef(colossusUsedPlayerIds);
  colossusUsedRef.current = colossusUsedPlayerIds;
  const [colossusNightSeed, setColossusNightSeed] = useState(Math.random);
  const [usedTravellerPowerIds, setUsedTravellerPowerIds] = useState<Set<string>>(new Set());
  const [bureaucratUsesByPlayer, setBureaucratUsesByPlayer] = useState<Record<string, number>>({});
  const [werewolfDeathFlags, setWerewolfDeathFlags] = useState<Record<string, boolean>>({});
  const seerActionRef = useRef<(targetId: string, sourceId: string) => void>(() => {});
  const monkeyDragRef = useRef<(sourcePlayerId: string, targetPlayerId: string) => void>(() => {});
  const scriptLinesRef = useRef<import("@/components/game/NightScript").ScriptActionLine[]>([]);
  const [scriptActionLineKeys, setScriptActionLineKeys] = useState<Set<string>>(new Set());
  const completeScriptLineRef = useRef<(key: string, completed: boolean, progressOrder: number | null, ids: string[], acted?: boolean) => void>(() => {});
  const handleScriptLinesChange = useCallback((lines: import("@/components/game/NightScript").ScriptActionLine[]) => {
    scriptLinesRef.current = lines;
    const keys = new Set(lines.filter((line) => line.countsAsAction).map((line) => line.key));
    setScriptActionLineKeys((previous) => [...keys].every((key) => previous.has(key)) ? previous : new Set([...previous, ...keys]));
  }, []);
  const [scriptAutoComplete, setScriptAutoComplete] = useState<{
    role: RoleId | null;
    sourcePlayerIds: string[];
    version: number;
  }>({ role: null, sourcePlayerIds: [], version: 0 });
  const [rulebookOpen, setRulebookOpen] = useState(false);
  const [rulebookRoleId, setRulebookRoleId] = useState<RoleId | null>(null);
  const [gameLogOpen, setGameLogOpen] = useState(false);
  const [gameLogEvents, setGameLogEvents] = useState<GameLogEvent[]>([]);
  const [actorIdolUses, setActorIdolUses] = useState(0);
  const [actorCopiedRole, setActorCopiedRole] = useState<RoleId | null>(null);
  const [actorCopyNoticeNight, setActorCopyNoticeNight] = useState<number | null>(null);
  const [actorPowerState, setActorPowerState] = useState<ActorPowerState>(() => ({ ...EMPTY_ACTOR_POWER_STATE }));
  const [mimeCopiedRole, setMimeCopiedRole] = useState<RoleId | null>(null);
  const [mimeMechanicalRole, setMimeMechanicalRole] = useState<RoleId | null>(null);
  const [mimeCornerRole, setMimeCornerRole] = useState<RoleId | null>(null);
  const [mimePowerState, setMimePowerState] = useState<ActorPowerState>(() => ({ ...EMPTY_ACTOR_POWER_STATE }));
  const [mimeRevealOpen, setMimeRevealOpen] = useState(false);
  const [mimeRevealCards, setMimeRevealCards] = useState<RevealCard[]>([]);
  const [mimeDayImmunityTargetIds, setMimeDayImmunityTargetIds] = useState<string[]>([]);
  const [mimeWitchPoison, setMimeWitchPoison] = useState<{ targetPlayerId: string; nightNumber: number } | null>(null);
  const [boneCollectorCopiedRole, setBoneCollectorCopiedRole] = useState<RoleId | null>(null);
  const [boneCollectorCopiedPlayerId, setBoneCollectorCopiedPlayerId] = useState<string | null>(null);
  const [boneCollectorCopyExpiresAfterNight, setBoneCollectorCopyExpiresAfterNight] = useState<number | null>(null);
  const [boneCollectorPowerState, setBoneCollectorPowerState] = useState<ActorPowerState>(() => ({ ...EMPTY_ACTOR_POWER_STATE }));
  const [drunkardReplacementRole, setDrunkardReplacementRole] = useState<RoleId | null>(null);
  const [drunkardPowerState, setDrunkardPowerState] = useState<ActorPowerState>(() => ({ ...EMPTY_ACTOR_POWER_STATE }));
  const [dogWolfStates, setDogWolfStates] = useState<DogWolfStates>({});
  const [sourcedEffectTargets, setSourcedEffectTargets] = useState<Record<string, Partial<Record<StatusEffect, string>>>>({});
  const [spiderCaughtBySource, setSpiderCaughtBySource] = useState<Record<string, string[]>>({});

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
  const actorCharacterCopiedRole = useMemo(() => {
    if (!actorPlayerId) return null;
    const actorCharacter = players.find((player) => player.id === actorPlayerId)?.character;
    const parsed = parsePlayerCharacter(actorCharacter);
    return parsed.baseRole === "a04" ? parsed.actorCopiedRole : null;
  }, [actorPlayerId, players]);
  const effectiveActorCopiedRole = actorCharacterCopiedRole ?? actorCopiedRole;
  const drunkardPlayerId = useMemo(
    () => Object.entries(roleAssignments).find(([, role]) => role === "a01")?.[0] ?? null,
    [roleAssignments],
  );
  const mimePlayerId = useMemo(
    () => Object.entries(roleAssignments).find(([, role]) => role === "a03")?.[0] ?? null,
    [roleAssignments],
  );
  const boneCollectorPlayerId = useMemo(
    () => Object.entries(roleAssignments).find(([, role]) => role === "t05")?.[0] ?? null,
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
    if (boneCollectorPlayerId && boneCollectorCopiedRole) assignments[boneCollectorPlayerId] = boneCollectorCopiedRole;
    return assignments;
  }, [boneCollectorCopiedRole, boneCollectorPlayerId, effectiveRoleAssignments, mimeCopiedRole, mimePlayerId]);
  const dogWolfPlayerIds = useMemo(
    () => {
      const playerIds = getDogWolfPlayerIds(roleAssignments, actorPlayerId, effectiveActorCopiedRole);
      if (boneCollectorPlayerId && boneCollectorCopiedRole === "a02" && !playerIds.includes(boneCollectorPlayerId)) {
        playerIds.push(boneCollectorPlayerId);
      }
      return playerIds;
    },
    [actorPlayerId, boneCollectorCopiedRole, boneCollectorPlayerId, effectiveActorCopiedRole, roleAssignments],
  );
  const activeDogWolfPlayerIds = useMemo(
    () => dogWolfPlayerIds.filter((playerId) => !permanentlyDead.has(playerId)),
    [dogWolfPlayerIds, permanentlyDead],
  );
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
  const abilityRoleAssignments = useMemo(() => {
    const copySources = { ...effectiveRoleAssignments };
    if (boneCollectorPlayerId && boneCollectorCopiedRole) copySources[boneCollectorPlayerId] = boneCollectorCopiedRole;
    const assignments = getDogWolfAbilityRoleAssignments(
      copySources,
      dogWolfStates,
      permanentlyDead,
      prophecyPowerPlayerIds,
    );
    if (mimePlayerId && mimeMechanicalRole) assignments[mimePlayerId] = mimeMechanicalRole;
    return assignments;
  }, [boneCollectorCopiedRole, boneCollectorPlayerId, dogWolfStates, effectiveRoleAssignments, permanentlyDead, prophecyPowerPlayerIds, mimeMechanicalRole, mimePlayerId]);
  const objectiveRoleAssignments = useMemo(() => {
    const assignments = { ...effectiveRoleAssignments };
    if (drunkardPlayerId) assignments[drunkardPlayerId] = "a01";
    if (actorPlayerId && effectiveActorCopiedRole === "a01") assignments[actorPlayerId] = "a01";
    if (mimePlayerId) assignments[mimePlayerId] = "a03";
    if (boneCollectorPlayerId) assignments[boneCollectorPlayerId] = "t05";
    return { ...getDogWolfObjectiveRoleAssignments(assignments, dogWolfStates), ...alignmentOverrides };
  }, [alignmentOverrides, actorPlayerId, boneCollectorPlayerId, dogWolfStates, drunkardPlayerId, effectiveActorCopiedRole, effectiveRoleAssignments, mimePlayerId]);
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
  const isPlayerPoisoned = useCallback(
    (playerId: string | null | undefined) => !!playerId && poisonedPlayerIds.has(playerId),
    [poisonedPlayerIds],
  );
  const drunkardMechanicPlayerIds = useMemo(() => {
    const playerIds = new Set<string>();
    if (drunkardPlayerId) playerIds.add(drunkardPlayerId);
    if (effectiveActorCopiedRole === "a01" && actorPlayerId) playerIds.add(actorPlayerId);
    if (mimeCopiedRole === "a01" && mimeMechanicalRole && mimePlayerId) playerIds.add(mimePlayerId);
    for (const dogPlayerId of dogWolfPlayerIds) {
      if (dogWolfStates[dogPlayerId]?.actorCopiedRole === "a01") {
        playerIds.add(dogPlayerId);
        continue;
      }
      const ownerPlayerId = dogWolfStates[dogPlayerId]?.ownerPlayerId;
      if (!ownerPlayerId) continue;
      const ownerIsDrunkard = roleAssignments[ownerPlayerId] === "a01"
        || (ownerPlayerId === actorPlayerId && effectiveActorCopiedRole === "a01");
      if (ownerIsDrunkard) playerIds.add(dogPlayerId);
    }
    return playerIds;
  }, [actorPlayerId, dogWolfPlayerIds, dogWolfStates, drunkardPlayerId, effectiveActorCopiedRole, mimeCopiedRole, mimeMechanicalRole, mimePlayerId, roleAssignments]);
  const isPlayerActingPoisoned = useCallback((playerId: string | null | undefined) => (
    isDrunkardActingPoisoned(playerId, drunkardMechanicPlayerIds, poisonedPlayerIds)
  ), [drunkardMechanicPlayerIds, poisonedPlayerIds]);
  const actingPoisonedPlayerIds = useMemo(() => new Set(
    Object.keys(abilityRoleAssignments).filter((playerId) => isPlayerActingPoisoned(playerId)),
  ), [abilityRoleAssignments, isPlayerActingPoisoned]);
  const werewolfPackPoisoned = useMemo(() => Object.entries(abilityRoleAssignments)
    .some(([playerId, role]) => {
      if (dogWolfPlayerIds.includes(playerId) || !isPlayerActingPoisoned(playerId)) return false;
      return WEREWOLF_ROLES.includes(role) || playerEffects[playerId]?.has("werewolf_turned");
    }), [abilityRoleAssignments, dogWolfPlayerIds, isPlayerActingPoisoned, playerEffects]);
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
    const states: Record<string, ActorPowerState> = {};
    if (actorPlayerId && effectiveActorCopiedRole && effectiveActorCopiedRole !== "a02") states[actorPlayerId] = actorPowerState;
    if (mimePlayerId && mimeMechanicalRole) states[mimePlayerId] = mimePowerState;
    if (boneCollectorPlayerId && boneCollectorCopiedRole) states[boneCollectorPlayerId] = boneCollectorPowerState;
    if (drunkardPlayerId && drunkardReplacementRole) states[drunkardPlayerId] = drunkardPowerState;
    for (const dogPlayerId of dogWolfPlayerIds) {
      const dogState = dogWolfStates[dogPlayerId];
      if (dogState) states[dogPlayerId] = dogState.powerState;
    }
    return states;
  }, [actorPlayerId, actorPowerState, boneCollectorCopiedRole, boneCollectorPlayerId, boneCollectorPowerState, dogWolfPlayerIds, dogWolfStates, drunkardPlayerId, drunkardPowerState, drunkardReplacementRole, effectiveActorCopiedRole, mimeMechanicalRole, mimePlayerId, mimePowerState]);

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

  const v10UsesByPlayerId = useMemo(() => {
    const uses: Record<string, number> = {};
    for (const [playerId, role] of Object.entries(abilityRoleAssignments)) {
      if (role !== "v10") continue;
      if (playerId === mimePlayerId && mimeMechanicalRole === "v10") {
        uses[playerId] = 0;
        continue;
      }
      uses[playerId] = independentPowerStates[playerId]?.paranoidCharges
        ?? (roleAssignments[playerId] === "v10" ? paranoidCharges : 0);
    }
    return uses;
  }, [abilityRoleAssignments, independentPowerStates, mimeMechanicalRole, mimePlayerId, paranoidCharges, roleAssignments]);

  const v18UsesByPlayerId = useMemo(() => {
    const uses: Record<string, number> = {};
    for (const [playerId, role] of Object.entries(abilityRoleAssignments)) {
      if (role !== "v18") continue;
      if (playerId === mimePlayerId && mimeMechanicalRole === "v18") {
        uses[playerId] = 0;
        continue;
      }
      uses[playerId] = independentPowerStates[playerId]?.angelCharges
        ?? (roleAssignments[playerId] === "v18" ? angelCharges : 0);
    }
    return uses;
  }, [abilityRoleAssignments, angelCharges, independentPowerStates, mimeMechanicalRole, mimePlayerId, roleAssignments]);

  const v23UsesByPlayerId = useMemo(() => {
    const uses: Record<string, number> = {};
    for (const [playerId, role] of Object.entries(abilityRoleAssignments)) {
      if (role !== "v23") continue;
      if (playerId === mimePlayerId && mimeMechanicalRole === "v23") {
        uses[playerId] = 0;
        continue;
      }
      if (spiderWebbedDiedSourcePlayerIds.includes(playerId)) {
        uses[playerId] = 0;
        continue;
      }
      const used = independentPowerStates[playerId]?.spiderDayChangeUsed
        ?? (roleAssignments[playerId] === "v23" ? spiderDayChangeUsed : false);
      uses[playerId] = used ? 1 : 0;
    }
    return uses;
  }, [abilityRoleAssignments, independentPowerStates, mimeMechanicalRole, mimePlayerId, roleAssignments, spiderDayChangeUsed, spiderWebbedDiedSourcePlayerIds]);

  const playerActionPowerUsesByRole = useMemo<Partial<Record<RoleId, Record<string, number>>>>(() => ({
    v10: v10UsesByPlayerId,
    t09: Object.fromEntries(players.filter(player => roleAssignments[player.id] === "t09").map(player => [player.id, travellerUses[player.id] ?? 0])),
    v18: v18UsesByPlayerId,
    v23: v23UsesByPlayerId,
  }), [players, roleAssignments, travellerUses, v10UsesByPlayerId, v18UsesByPlayerId, v23UsesByPlayerId]);

  const pruneResolvedPlayerActionState = useCallback((state: PlayerActionState): PlayerActionState => {
    const requests = state.requests.filter((request) => {
      if (resolvedPlayerActionRequestIdsRef.current.has(request.id)) return false;
      const actionRole = getPlayerActionRole(request.kind);
      if (abilityRoleAssignments[request.actorPlayerId] !== actionRole) return false;
      if (permanentlyDead.has(request.actorPlayerId) && !prophecyPowerPlayerIds.has(request.actorPlayerId)) return false;
      const targetStatus = playerStatuses[request.targetPlayerId];
      if (request.kind === "v10-assassinate") {
        return targetStatus !== "dead-this-night"
          && targetStatus !== "dead"
          && !permanentlyDead.has(request.targetPlayerId);
      }
      if (request.kind === "v18-resurrect") {
        return permanentlyDead.has(request.targetPlayerId);
      }
      if (request.kind === "v23-web") {
        return targetStatus !== "dead-this-night"
          && targetStatus !== "dead"
          && !permanentlyDead.has(request.targetPlayerId);
      }
      return true;
    });
    return requests.length === state.requests.length ? state : { ...state, requests };
  }, [abilityRoleAssignments, permanentlyDead, playerStatuses, prophecyPowerPlayerIds]);

  useEffect(() => {
    if (!roomId || !gmSnapshotLoaded || room?.status !== "playing" || playerActionSyncInFlight.current
      || resolvingPlayerAction || uncertainPlayerAction || roomLifecycleInFlight.current) return;
    const cleaned = pruneResolvedPlayerActionState(playerActionState);
    const kept = new Set(cleaned.requests.map(({ id }) => id));
    const removed = playerActionState.requests.filter(({ id }) => !kept.has(id)).map(({ id }) => id);
    const powerUses = cleaned.requests.length ? {} : getPowerUseChanges(cleaned.powerUses, playerActionPowerUsesByRole);
    if (removed.length === 0 && Object.keys(powerUses).length === 0) return;

    playerActionSyncInFlight.current = true;
    const sync = async () => {
      try {
        const result = await synchronizeRoomPlayerActions(roomId, playerActionState, removed, powerUses);
        if (!result) throw new Error("The action state was not synchronized.");
        if (result.status !== "unchanged") applyPlayerActionState(result.state);
      } catch {
        toast.error(getToast("errRoomAction", (room?.language as Language) || "pt"));
      } finally {
        playerActionSyncInFlight.current = false;
      }
    };
    void sync();
  }, [applyPlayerActionState, gmSnapshotLoaded, playerActionPowerUsesByRole, playerActionState, pruneResolvedPlayerActionState, resolvingPlayerAction, room?.language, room?.status, roomId, uncertainPlayerAction]);

  useEffect(() => {
    if (!drunkardPlayerId) {
      if (drunkardReplacementRole) setDrunkardReplacementRole(null);
      setDrunkardPowerState({ ...EMPTY_ACTOR_POWER_STATE });
      return;
    }
    const otherRoles = Object.entries(roleAssignments)
      .filter(([playerId]) => playerId !== drunkardPlayerId)
      .map(([, role]) => role);
    const candidates = getDrunkardReplacementCandidates(otherRoles);
    if (drunkardReplacementRole && candidates.includes(drunkardReplacementRole)) return;
    setDrunkardPowerState({ ...EMPTY_ACTOR_POWER_STATE });
    setDrunkardReplacementRole(pickDrunkardReplacement(otherRoles));
  }, [drunkardPlayerId, drunkardReplacementRole, roleAssignments]);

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
  }, [dogWolfPlayerIds]);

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
  }, [dogWolfStates, permanentlyDead]);
  const isWerewolfAttackSource = useCallback((source: string, sourcePlayerId?: string | null) => (
    source === "e01"
    || WEREWOLF_ROLES.includes(source as RoleId)
    || (source === "a04" && !!effectiveActorCopiedRole && WEREWOLF_ROLES.includes(effectiveActorCopiedRole))
    || (!!sourcePlayerId && WEREWOLF_ROLES.includes(abilityRoleAssignments[sourcePlayerId]))
  ), [abilityRoleAssignments, effectiveActorCopiedRole]);
  // Derived states
  const isWitchPermaDead = useMemo(() => {
    const witchPlayerIds = Object.entries(abilityRoleAssignments)
      .filter(([, role]) => role === "e02")
      .map(([playerId]) => playerId);
    return witchPlayerIds.length > 0 && witchPlayerIds.every((playerId) => permanentlyDead.has(playerId));
  }, [abilityRoleAssignments, permanentlyDead]);

  const isPuppeteer = useMemo(() => {
    for (const [pid, role] of Object.entries(effectiveRoleAssignments)) {
      if (role === ("a06" as RoleId) && !permanentlyDead.has(pid)) return true;
    }
    return false;
  }, [effectiveRoleAssignments, permanentlyDead]);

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

  const displayedPlayerEffects = useMemo(() => {
    const next = Object.fromEntries(
      Object.entries(playerEffects).map(([playerId, effects]) => [playerId, new Set(effects)]),
    ) as Record<string, Set<StatusEffect>>;
    for (const ownerPlayerId of activeDogOwnerPlayerIds) {
      const effects = new Set(next[ownerPlayerId] || []);
      effects.add("owner");
      next[ownerPlayerId] = effects;
    }
    for (const [dogPlayerId, dogState] of Object.entries(dogWolfStates)) {
      const ownerPlayerId = dogState.ownerPlayerId;
      if (!ownerPlayerId || dogState.objectiveRoleOverride) continue;
      const ownerEffects = next[ownerPlayerId] ?? new Set<StatusEffect>();
      const ownerObjectiveRole = objectiveRoleAssignments[ownerPlayerId];
      if (!ownerEffects.has("evil_being")
        && !ownerEffects.has("werewolf_turned")
        && !(ownerObjectiveRole && EVIL_ROLES.includes(ownerObjectiveRole))) continue;
      const dogEffects = new Set(next[dogPlayerId] ?? []);
      dogEffects.add("evil_being");
      next[dogPlayerId] = dogEffects;
    }
    return next;
  }, [activeDogOwnerPlayerIds, dogWolfStates, objectiveRoleAssignments, playerEffects]);

  const setDogWolfOwner = useCallback((dogPlayerId: string, ownerPlayerId: string | null) => {
    if (!dogWolfPlayerIds.includes(dogPlayerId)) return;
    if (ownerPlayerId && (
      ownerPlayerId === dogPlayerId
      || permanentlyDead.has(ownerPlayerId)
      || playerStatuses[ownerPlayerId] === "dead-this-night"
    )) return;
    const inheritedAdoptiveDadId = ownerPlayerId && effectiveRoleAssignments[ownerPlayerId] === "l02"
      ? Object.entries(playerEffects).find(([, effects]) => effects.has("adoptive_dad"))?.[0] ?? null
      : null;
    setDogWolfStates((previous) => {
      if (previous[dogPlayerId]?.ownerPlayerId === ownerPlayerId) return previous;
      if (ownerPlayerId) {
        pendingDogOwnerLogRef.current.push({ dogPlayerId, ownerPlayerId });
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
  }, [dogWolfPlayerIds, effectiveRoleAssignments, nightNumber, permanentlyDead, playerEffects, playerStatuses]);

  const rolesConfirmed = rolesAssigned && room?.status === "playing";

  // Get available status effects for a player based on active roles
  const getAvailableEffects = useCallback((playerId: string): StatusEffect[] => {
    const effects: StatusEffect[] = [];
    const assignedRoles = new Set(Object.values(effectiveRoleAssignments));
    const playerRole = effectiveRoleAssignments[playerId];
    const playerEffectsSet = playerEffects[playerId] || new Set();

    if (assignedRoles.has("v09")) effects.push("soldier");
    if (assignedRoles.has("v11")) effects.push("vote_against", "vote_double");
    if (assignedRoles.has("v15")) {
      effects.push("acquitted");
      if (playerEffectsSet.has("acquitted")) effects.push("burned");
    }
    if (assignedRoles.has("v16")) effects.push("host");
    if (assignedRoles.has("v17")) effects.push("immunity_full");
    if (assignedRoles.has("v19")) effects.push("prophecy");
    if (assignedRoles.has("v22") && !playerEffectsSet.has("accused")) effects.push("accused_next");
    if (Object.keys(dogWolfStates).some((dogId) => abilityRoleAssignments[dogId] === "v22")
      && !playerEffectsSet.has("accused_dog")) effects.push("accused_next_dog");
    if (assignedRoles.has("a05") && playerStatuses[playerId] === "dead-this-night" && playerRole !== "a05") effects.push("dug_up");
    // Vampiro: only available to red X victims of werewolves
    if (assignedRoles.has("m03") && !vampireWolfUsed) {
      const status = playerStatuses[playerId];
      if (status === "dead-this-night") {
        const source = killSources[playerId];
        if (source === "e01" || (source && WEREWOLF_ROLES.includes(source as RoleId)) || (source === "a04" && !!effectiveActorCopiedRole && WEREWOLF_ROLES.includes(effectiveActorCopiedRole))) {
          effects.push("werewolf_turned");
        }
      }
    }
    if (assignedRoles.has("m05")) {
      effects.push("enemy");
      // Imunidade Única only for Inimigo players
      if (playerEffectsSet.has("enemy")) effects.push("immunity_onetime");
    }
    if (assignedRoles.has("s01")) {
      effects.push("lover");
      // Imunidade de Cúpido only for Namorado players
      if (playerEffectsSet.has("lover")) effects.push("immunity_cupid");
    }
    if (assignedRoles.has("f01") || assignedRoles.has("l03") || assignedRoles.has("f02")) {
      if (playerRole === "f01" || playerRole === "l03" || playerRole === "f02") effects.push("evil_being");
    }
    if (assignedRoles.has("f01")) effects.push("vote_revoked");
    if (assignedRoles.has("l02")) {
      if (playerRole !== "l02") effects.push("adoptive_dad");
    }
    // v23 Domador da Aranha — webbed/caught effects are usable manually too
    if (assignedRoles.has("v23")) {
      effects.push("webbed", "caught", "webbed_dog", "caught_dog");
    }
    if (assignedRoles.has("m07")) effects.push("cursed");
    if (assignedRoles.has("v29") || assignedRoles.has("v27")) effects.push("acted_tonight");
    if (assignedRoles.has("v05")) effects.push("alert");
    if (assignedRoles.has("a07") && !permanentlyDead.has(playerId)) effects.push(...WASHERWOMAN_CLOTHES);
    // f02 Espião — spied_on effect is manually assignable
    if (assignedRoles.has("f02")) {
      effects.push("spied_on");
    }
    if (actorPlayerId && playerId !== actorPlayerId && !permanentlyDead.has(playerId) && actorIdolUses < 2 && !effectiveActorCopiedRole) {
      effects.push("idol");
    }
    const selectableDogPlayerId = activeDogWolfPlayerIds.find((dogPlayerId) => dogPlayerId !== playerId);
    if (selectableDogPlayerId && !permanentlyDead.has(playerId) && playerStatuses[playerId] !== "dead-this-night") {
      effects.push("owner");
    }

    return effects;
  }, [abilityRoleAssignments, activeDogWolfPlayerIds, actorIdolUses, actorPlayerId, dogWolfStates, effectiveActorCopiedRole, effectiveRoleAssignments, killSources, vampireWolfUsed, permanentlyDead, playerEffects, playerStatuses]);

  const washerwomanInGame = rolesConfirmed && Object.values(abilityRoleAssignments).includes("a07");
  const markClothes = useCallback((playerId: string, effects: readonly ClothingEffect[], persistentCharred = false) => {
    if (!washerwomanInGame || effects.length === 0 || permanentlyDead.has(playerId)) return;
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
  }, [permanentlyDead, washerwomanInGame]);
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
  }, [gmSnapshotLoaded, permanentlyDead]);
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
  }, [clothesBaselineKey, currentClothesBaselineKey, gmSnapshotLoaded, markClothes, players, roleAssignments, washerwomanInGame]);
  const previousClothesRelevantEffectsRef = useRef<Record<string, Set<StatusEffect>> | null>(null);
  useEffect(() => {
    if (!gmSnapshotLoaded) { previousClothesRelevantEffectsRef.current = null; return; }
    const current = Object.fromEntries(Object.entries(playerEffects).map(([id, effects]) => [id, new Set(effects)]));
    const previous = previousClothesRelevantEffectsRef.current;
    previousClothesRelevantEffectsRef.current = current;
    if (!previous || !washerwomanInGame) return;
    for (const player of players) {
      const effects = current[player.id] ?? new Set<StatusEffect>();
      const prior = previous[player.id] ?? new Set<StatusEffect>();
      if (["lover", "enemy", "enemy_dog"].some((effect) => effects.has(effect as StatusEffect) && !prior.has(effect as StatusEffect))) {
        markClothes(player.id, ["clothes_damaged"]);
      }
      if (effects.has("tetanus") && !prior.has("tetanus")) markClothes(player.id, ["clothes_damaged", "clothes_stained"]);
      if (effects.has("burned") && !prior.has("burned")) markClothes(player.id, ["clothes_charred"], true);
    }
  }, [gmSnapshotLoaded, markClothes, playerEffects, players, washerwomanInGame]);
  const previousClothesPoisonTargetsRef = useRef<Record<string, string> | null>(null);
  useEffect(() => {
    if (!gmSnapshotLoaded) { previousClothesPoisonTargetsRef.current = null; return; }
    const previous = previousClothesPoisonTargetsRef.current;
    previousClothesPoisonTargetsRef.current = { ...poisonTargetsBySource };
    if (!previous || !washerwomanInGame) return;
    for (const [sourceId, targetId] of Object.entries(poisonTargetsBySource)) {
      if (previous[sourceId] === targetId) continue;
      markClothes(targetId, ["clothes_stained"]);
      if (sourceId !== "manual") markClothes(sourceId, ["clothes_stained"]);
    }
  }, [gmSnapshotLoaded, markClothes, poisonTargetsBySource, washerwomanInGame]);
  const hostBloodiedKey = Object.entries(sourcedEffectTargets)
    .filter(([sourceId, targets]) => !!targets.host && (playerEffects[targets.host]?.has("clothes_bloodied")
      || playerEffects[sourceId]?.has("clothes_bloodied")))
    .map(([sourceId, targets]) => `${sourceId}:${targets.host}`).join("|");
  const previousHostBloodiedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!gmSnapshotLoaded) { previousHostBloodiedKeyRef.current = null; return; }
    const previous = previousHostBloodiedKeyRef.current;
    previousHostBloodiedKeyRef.current = hostBloodiedKey;
    if (previous === null || !washerwomanInGame || !hostBloodiedKey) return;
    const priorEntries = new Set(previous.split("|"));
    for (const entry of hostBloodiedKey.split("|")) {
      if (priorEntries.has(entry)) continue;
      const sourceId = entry.split(":")[0];
      if (abilityRoleAssignments[sourceId] === "v16") {
        markClothes(sourceId, ["clothes_bloodied"]);
        const hostId = sourcedEffectTargets[sourceId]?.host;
        if (hostId) markClothes(hostId, ["clothes_bloodied"]);
      }
    }
  }, [abilityRoleAssignments, gmSnapshotLoaded, hostBloodiedKey, markClothes, sourcedEffectTargets, washerwomanInGame]);

  const toggleEffect = useCallback((playerId: string, effect: StatusEffect, sourcePlayerId?: string | null) => {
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
    if (effect === "cursed" && playerEffects[playerId]?.has("cursed")) {
      setSourcedEffectTargets((previous) => Object.fromEntries(Object.entries(previous).map(([sourceId, targets]) => [
        sourceId,
        targets.cursed === playerId ? { ...targets, cursed: undefined } : targets,
      ])));
    }
    if (effect === "burned" && !playerEffects[playerId]?.has("burned")) {
      markClothes(playerId, ["clothes_charred"], true);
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
          setActorPowerState({ ...EMPTY_ACTOR_POWER_STATE });
          setPlayers((playersState) => playersState.map((player) => player.id === actorPlayerId ? { ...player, character: "a04" } : player));
          void supabase.from("players").update({ character: "a04" }).eq("id", actorPlayerId).then(() => {
            if (!roomId) return;
            supabase.channel(`player-sync-${roomId}`).send({ type: "broadcast", event: "sync", payload: { playerIds: [actorPlayerId] } });
          });
        }
        return newEffects;
      }

      // Singleton effects: remove from other players first
      const singletonEffects: StatusEffect[] = ["soldier", "host", "vote_revoked", "adoptive_dad", "prophecy", "dug_up", "idol", "cursed"];
      if (singletonEffects.includes(effect)) {
        for (const [pid, effs] of Object.entries(newEffects)) {
          if (pid !== playerId && effs.has(effect)) {
            const cleaned = new Set(effs);
            cleaned.delete(effect);
            newEffects[pid] = cleaned;
          }
        }
      }

      // Namorado max 2
      if (effect === "lover") {
        const existing = Object.entries(newEffects).filter(([pid, e]) => pid !== playerId && e.has("lover"));
        if (existing.length >= 2) {
          toast.warning(getToast("warn2Lovers", (room?.language as Language) || "pt"));
          return prev;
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

      // Cupid checkbox sync: when immunity_cupid is given to one lover, apply to both
      if (effect === "immunity_cupid") {
        // Check if cupid is poisoned
        const cupidId = Object.entries(effectiveRoleAssignments).find(([, r]) => r === "s01")?.[0];
        if (cupidId && isPlayerPoisoned(cupidId)) {
          toast.warning(getToast("warnCupidPoisoned", (room?.language as Language) || "pt"));
          return prev;
        }
        // Apply to both lovers
        for (const [pid, effs] of Object.entries(newEffects)) {
          if (effs.has("lover")) {
            const updated = new Set(effs);
            updated.add("immunity_cupid");
            newEffects[pid] = updated;
            if (sourcePlayerId) pendingGameActionLogSourcesRef.current.set(`effect:${pid}:immunity_cupid`, sourcePlayerId);
          }
        }
        // Also tick a cupid charge
        setCupidCharges((c) => Math.min(c + 1, 2));
        return newEffects;
      }

      // Vampiro: tick checkbox on apply
      if (effect === "werewolf_turned") {
        setVampireWolfUsed(true);
      }

      if (effect === "idol") {
        if (!actorPlayerId || playerId === actorPlayerId || permanentlyDead.has(playerId) || actorIdolUses >= 2 || effectiveActorCopiedRole) {
          return prev;
        }
        setActorIdolUses((uses) => getActorIdolUsesAfterSelection(actorIdolPlayerId, playerId, uses));
      }

      // Vote_revoked: check ladrão not poisoned
      if (effect === "vote_revoked") {
        const ladraoId = Object.entries(effectiveRoleAssignments).find(([, r]) => r === "f01")?.[0];
        if (ladraoId && isPlayerPoisoned(ladraoId)) {
          toast.warning(getToast("warnThiefPoisoned", (room?.language as Language) || "pt"));
          return prev;
        }
      }

      // Prophecy: check Prophet not poisoned
      if (effect === "prophecy") {
        const profetaId = Object.entries(effectiveRoleAssignments).find(([, r]) => r === "v19")?.[0];
        if (profetaId && isPlayerPoisoned(profetaId)) {
          toast.warning(getToast("warnProphetPoisoned", (room?.language as Language) || "pt"));
          return prev;
        }
      }

      current.add(effect);
      newEffects[playerId] = current;
      if (sourcePlayerId) {
        pendingGameActionLogSourcesRef.current.set(`effect:${playerId}:${effect}`, sourcePlayerId);
      }
      if (effect === "werewolf_turned") {
        if (sourcePlayerId && (playerStatuses[playerId] === "dead" || playerStatuses[playerId] === "dead-this-night" || permanentlyDead.has(playerId))) {
          pendingGameActionLogSourcesRef.current.set(`resurrect:${playerId}`, sourcePlayerId);
        }
        setPlayerStatuses((statusPrev) => ({ ...statusPrev, [playerId]: "alive" }));
      }
      return newEffects;
    });
  }, [activeDogWolfPlayerIds, actorIdolPlayerId, actorIdolUses, actorPlayerId, dogWolfStates, effectiveActorCopiedRole, effectiveRoleAssignments, isPlayerPoisoned, markClothes, permanentlyDead, playerEffects, playerStatuses, room?.language, roomId, setDogWolfOwner]);

  const handleIndependentPowerStateChange = useCallback((playerId: string, next: ActorPowerState) => {
    const storedDogFallbackState = getStoredDogWolfFallbackState(playerId);
    const current = dogWolfStates[playerId]?.powerState
      ?? storedDogFallbackState?.powerState
      ?? (playerId === mimePlayerId ? mimePowerState : null)
      ?? (playerId === boneCollectorPlayerId ? boneCollectorPowerState : null)
      ?? (playerId === actorPlayerId ? actorPowerState : null)
      ?? (playerId === drunkardPlayerId ? drunkardPowerState : null);
    if (!current) return;
    if (next.bigBadWolfCharges > current.bigBadWolfCharges && !playerEffects[playerId]?.has("immunity_full")) {
      toggleEffect(playerId, "immunity_full", playerId);
      if (playerId === mimePlayerId && abilityRoleAssignments[playerId] === "m01") {
        setMimeDayImmunityTargetIds((previous) => previous.includes(playerId) ? previous : [...previous, playerId]);
      }
    }
    if (next.cupidCharges !== current.cupidCharges) {
      if (isPlayerActingPoisoned(playerId)) {
        toast.warning(getToast("warnCupidPoisoned", (room?.language as Language) || "pt"));
        return;
      }
      setPlayerEffects((previous) => Object.fromEntries(Object.entries(previous).map(([targetPlayerId, effects]) => {
        if (!effects.has("lover")) return [targetPlayerId, effects];
        const updated = new Set(effects);
        if (next.cupidCharges > 0) updated.add("immunity_cupid");
        else updated.delete("immunity_cupid");
        return [targetPlayerId, updated];
      })));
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
    } else if (playerId === boneCollectorPlayerId) {
      setBoneCollectorPowerState(next);
    } else if (playerId === actorPlayerId) {
      setActorPowerState(next);
    } else if (playerId === drunkardPlayerId) {
      setDrunkardPowerState(next);
    }
  }, [abilityRoleAssignments, actorPlayerId, actorPowerState, boneCollectorPlayerId, boneCollectorPowerState, dogWolfStates, drunkardPlayerId, drunkardPowerState, getStoredDogWolfFallbackState, isPlayerActingPoisoned, mimePlayerId, mimePowerState, playerEffects, room?.language, toggleEffect]);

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
  }, [roleAssignments]);

  const snapshotRestoreBlocked = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined" || !roomId || gmSnapshotLoaded) return;
    const snapshotKey = getGMSnapshotStorageKey(roomId);
    try {
      pruneOldGMSnapshots();
      const raw = window.localStorage.getItem(snapshotKey);
      if (raw === null) return;
      const snapshot = JSON.parse(raw) as Partial<GMSnapshot>;
      if (snapshot?.version !== GM_SNAPSHOT_VERSION) throw new Error("Unsupported GM snapshot version.");
      const restoredRoles = snapshot.roleAssignments ?? {};
      if (typeof restoredRoles !== "object" || Array.isArray(restoredRoles) || Object.values(restoredRoles).some((role) => !isRoleId(role))) {
        throw new Error("Invalid saved role assignments.");
      }
      const roleReferences = [snapshot.actorCopiedRole, snapshot.mimeCopiedRole, snapshot.mimeMechanicalRole,
        snapshot.mimeCornerRole, snapshot.boneCollectorCopiedRole, snapshot.drunkardReplacementRole];
      const playerLists = [snapshot.permanentlyDead, snapshot.nightTargetedPlayerIds, snapshot.clothesPersistentCharredPlayerIds,
        snapshot.completedScriptLineKeys, snapshot.usedNightPowerKeys, snapshot.trackedActedTonightPlayerIds,
        snapshot.trackedAlertPlayerIds, snapshot.scriptActionLineKeys, snapshot.colossusUsedPlayerIds, snapshot.usedTravellerPowerIds];
      if (roleReferences.some((role) => role != null && !isRoleId(role))
        || playerLists.some((ids) => ids != null && (!Array.isArray(ids) || ids.some((id) => typeof id !== "string")))) {
        throw new Error("Invalid saved GM action state.");
      }
      const restoredEffects = restoreEffects(snapshot.playerEffects);
      const restoredDogs = restoreDogWolfStates(snapshot.dogWolfStates);
      const restoredLog = normalizeGameLogEvents(snapshot.gameLogEvents);
      const legacySnapshot = snapshot as LegacyGMSnapshotFields;

      setRoleAssignments(restoredRoles);
      setRolesAssigned(!!snapshot.rolesAssigned);
      setPendingChanges(!!snapshot.pendingChanges);
      setAdvancedEnabled(!!snapshot.advancedEnabled);
      setBeginnerMode(!!snapshot.beginnerMode);
      setNightNumber(snapshot.nightNumber ?? 1);
      setPlayerStatuses(snapshot.playerStatuses ?? {});
      setPermanentlyDead(new Set(snapshot.permanentlyDead ?? []));
      setPoisonTargetsBySource(snapshot.poisonTargetsBySource
        ?? (snapshot.poisonedPlayerId ? { manual: snapshot.poisonedPlayerId } : {}));
      setIllusionTargetsBySource(snapshot.illusionTargetsBySource
        ?? (snapshot.illusionPlayerId ? { manual: snapshot.illusionPlayerId } : {}));
      setShamanCharges(snapshot.shamanCharges ?? legacySnapshot.chamanCharges ?? 0);
      setLastNightDeadPlayerIds(snapshot.lastNightDeadPlayerIds ?? []);
      setFoxDisabled(!!snapshot.foxDisabled);
      setMonkeyDisabled(!!snapshot.monkeyDisabled);
      setNightTargetedPlayerIds(new Set(snapshot.nightTargetedPlayerIds ?? []));
      setRustedKnightLinkedDeath(snapshot.rustedKnightLinkedDeath ?? legacySnapshot.cavalerioLinkedDeath ?? null);
      setTetanusSourcePlayerIds(snapshot.tetanusSourcePlayerIds ?? {});
      setGameCyclePhase(snapshot.gameCyclePhase ?? "night");
      setDayPhase(snapshot.dayPhase ?? "day");
      setKillSources(snapshot.killSources ?? {});
      setSavedLoverSuicideIds(snapshot.savedLoverSuicideIds ?? []);
      setKillSourcePlayerIds(snapshot.killSourcePlayerIds ?? {});
      setFortuneTellerFakeMap(snapshot.fortuneTellerFakeMap ?? legacySnapshot.videnteFakeMap ?? null);
      setWitchDeathNight(snapshot.witchDeathNight ?? legacySnapshot.bruxaDeathNight ?? null);
      setPlayerEffects(restoredEffects);
      setClothesPersistentCharredPlayerIds(new Set(snapshot.clothesPersistentCharredPlayerIds ?? []));
      setClothesBaselineKey(snapshot.clothesBaselineKey ?? "");
      setParanoidCharges(snapshot.paranoidCharges ?? legacySnapshot.paranoicoCharges ?? 0);
      setAngelCharges(snapshot.angelCharges ?? legacySnapshot.anjoCharges ?? 0);
      setBigBadWolfCharges(snapshot.bigBadWolfCharges ?? legacySnapshot.lobisomemMauCharges ?? 0);
      setCupidCharges(snapshot.cupidCharges ?? legacySnapshot.cupidoCharges ?? 0);
      setWerewolfSeerUsed(!!(snapshot.werewolfSeerUsed ?? legacySnapshot.lobisomemVidenteUsed));
      setVampireWolfUsed(!!(snapshot.vampireWolfUsed ?? legacySnapshot.lobisomemVampiroUsed));
      setDayKilledPlayerIds(snapshot.dayKilledPlayerIds ?? []);
      setParanoidKillName(snapshot.paranoidKillName ?? legacySnapshot.paranoicoKillName ?? null);
      setProphecyDeadAtNight(snapshot.prophecyDeadAtNight ?? legacySnapshot.profeciaDeadAtNight ?? {});
      setJudgeCharges(snapshot.judgeCharges ?? legacySnapshot.juizCharges ?? 0);
      setAccuserCharges(snapshot.accuserCharges ?? legacySnapshot.acusadorCharges ?? 0);
      setSaviourLastTarget(snapshot.saviourLastTarget ?? legacySnapshot.salvadorLastTarget ?? null);
      setVillageElderLastTarget(snapshot.villageElderLastTarget ?? legacySnapshot.chefeLastTarget ?? null);
      setVampireVictimKeepsPower(snapshot.vampireVictimKeepsPower ?? true);
      setSpiderDayChangeUsed(!!snapshot.spiderDayChangeUsed);
      setMotherCurseChangeUsed(!!snapshot.motherCurseChangeUsed);
      setPackHuntTargets(snapshot.packHuntTargets ?? []);
      setAlignmentOverrides(snapshot.alignmentOverrides ?? {});
      setTravellerUses(snapshot.travellerUses ?? {});
      setCubSecondHunt(!!snapshot.cubSecondHunt);
      setAstronomerBlocksWerewolvesTonight(!!snapshot.astronomerBlocksWerewolvesTonight);
      setHideScreenMode(!!snapshot.hideScreenMode);
      // The room row, fetched below, is authoritative for timer recovery.
      setCompletedScriptLineKeys(new Set(snapshot.completedScriptLineKeys ?? []));
      // Older snapshots recorded readers as actors. Their action history cannot
      // be recovered reliably, so begin a fresh action record on restore.
      setCompletedScriptLineActors(snapshot.actionTrackingVersion === 3 ? snapshot.completedScriptLineActors ?? {} : {});
      setUsedNightPowerKeys(new Set(snapshot.actionTrackingVersion === 3 ? snapshot.usedNightPowerKeys ?? [] : []));
      setTrackedActedTonightPlayerIds(new Set(snapshot.trackedActedTonightPlayerIds ?? []));
      setTrackedAlertPlayerIds(new Set(snapshot.trackedAlertPlayerIds ?? []));
      setScriptActionLineKeys(new Set(snapshot.scriptActionLineKeys ?? []));
      setColossusUsedPlayerIds(new Set(snapshot.colossusUsedPlayerIds ?? []));
      setUsedTravellerPowerIds(new Set(snapshot.usedTravellerPowerIds ?? []));
      setBureaucratUsesByPlayer(snapshot.bureaucratUsesByPlayer ?? {});
      setColossusNightSeed(snapshot.colossusNightSeed ?? Math.random());
      setWerewolfDeathFlags(snapshot.werewolfDeathFlags ?? {});
      setGameLogEvents(restoredLog);
      setDeclinedAutomaticVictory(snapshot.declinedAutomaticVictory ?? null);
      setActorIdolUses(snapshot.actorIdolUses ?? 0);
      setActorCopiedRole(snapshot.actorCopiedRole ?? null);
      setActorCopyNoticeNight(snapshot.actorCopyNoticeNight ?? null);
      setActorPowerState(restoreActorPowerState(snapshot.actorPowerState as LegacyActorPowerState | undefined));
      setMimeCopiedRole(snapshot.mimeCopiedRole ?? null);
      setMimeMechanicalRole(snapshot.mimeMechanicalRole ?? null);
      setMimeCornerRole(snapshot.mimeCornerRole ?? null);
      setMimePowerState(restoreActorPowerState(snapshot.mimePowerState as LegacyActorPowerState | undefined));
      setMimeDayImmunityTargetIds(snapshot.mimeDayImmunityTargetIds ?? []);
      setMimeWitchPoison(snapshot.mimeWitchPoison ?? null);
      setBoneCollectorCopiedRole(snapshot.boneCollectorCopiedRole ?? null);
      setBoneCollectorCopiedPlayerId(snapshot.boneCollectorCopiedPlayerId ?? null);
      setBoneCollectorCopyExpiresAfterNight(snapshot.boneCollectorCopyExpiresAfterNight ?? null);
      setBoneCollectorPowerState(restoreActorPowerState(snapshot.boneCollectorPowerState as LegacyActorPowerState | undefined));
      setDrunkardReplacementRole(snapshot.drunkardReplacementRole ?? null);
      setDrunkardPowerState(restoreActorPowerState(snapshot.drunkardPowerState as LegacyActorPowerState | undefined));
      setDogWolfStates(restoredDogs);
      setSourcedEffectTargets(snapshot.sourcedEffectTargets ?? {});
      setSpiderCaughtBySource(snapshot.spiderCaughtBySource ?? {});
    } catch {
      snapshotRestoreBlocked.current = true;
      setLanSnapshotBackupBlocked(snapshotKey, true);
      console.warn("Saved GM state could not be restored. The current snapshot was kept for manual recovery.");
      toast.error(getToast("errRoomAction", coerceLanguage(room?.language)));
    } finally {
      setGmSnapshotLoaded(true);
    }
  }, [gmSnapshotLoaded, roomId, room?.language]);

  useEffect(() => {
    if (typeof window === "undefined" || !roomId || !gmSnapshotLoaded || snapshotRestoreBlocked.current) return;

    const snapshot: GMSnapshot = {
      version: GM_SNAPSHOT_VERSION,
      savedAt: Date.now(),
      roleAssignments,
      rolesAssigned,
      pendingChanges,
      advancedEnabled,
      beginnerMode,
      nightNumber,
      playerStatuses,
      permanentlyDead: Array.from(permanentlyDead),
      poisonedPlayerId,
      poisonTargetsBySource,
      illusionPlayerId,
      illusionTargetsBySource,
      shamanCharges,
      lastNightDeadPlayerIds,
      foxDisabled,
      nightTargetedPlayerIds: Array.from(nightTargetedPlayerIds),
      rustedKnightLinkedDeath,
      tetanusSourcePlayerIds,
      gameCyclePhase,
      dayPhase,
      killSources,
      killSourcePlayerIds,
      savedLoverSuicideIds,
      fortuneTellerFakeMap,
      witchDeathNight,
      playerEffects: serializeEffects(playerEffects),
      clothesPersistentCharredPlayerIds: Array.from(clothesPersistentCharredPlayerIds),
      clothesBaselineKey,
      paranoidCharges,
      angelCharges,
      bigBadWolfCharges,
      cupidCharges,
      werewolfSeerUsed,
      vampireWolfUsed,
      dayKilledPlayerIds,
      paranoidKillName,
      prophecyDeadAtNight,
      judgeCharges,
      accuserCharges,
      saviourLastTarget,
      villageElderLastTarget,
      vampireVictimKeepsPower,
      spiderDayChangeUsed,
      motherCurseChangeUsed,
      packHuntTargets,
      alignmentOverrides, travellerUses,
      cubSecondHunt,
      astronomerBlocksWerewolvesTonight,
      hideScreenMode,
      syncedTimerState,
      completedScriptLineKeys: Array.from(completedScriptLineKeys),
      completedScriptLineActors,
      usedNightPowerKeys: Array.from(usedNightPowerKeys),
      trackedActedTonightPlayerIds: Array.from(trackedActedTonightPlayerIds),
      trackedAlertPlayerIds: Array.from(trackedAlertPlayerIds),
      actionTrackingVersion: 3,
      scriptActionLineKeys: Array.from(scriptActionLineKeys),
      colossusUsedPlayerIds: Array.from(colossusUsedPlayerIds),
      usedTravellerPowerIds: Array.from(usedTravellerPowerIds),
      bureaucratUsesByPlayer,
      colossusNightSeed,
      werewolfDeathFlags,
      monkeyDisabled,
      gameLogEvents,
      declinedAutomaticVictory,
      actorIdolUses,
      actorCopiedRole,
      actorCopyNoticeNight,
      actorPowerState,
      mimeCopiedRole,
      mimeMechanicalRole,
      mimeCornerRole,
      mimePowerState,
      mimeDayImmunityTargetIds,
      mimeWitchPoison,
      boneCollectorCopiedRole,
      boneCollectorCopiedPlayerId,
      boneCollectorCopyExpiresAfterNight,
      boneCollectorPowerState,
      drunkardReplacementRole,
      drunkardPowerState,
      dogWolfStates,
      sourcedEffectTargets,
      spiderCaughtBySource,
    };
    try { window.localStorage.setItem(getGMSnapshotStorageKey(roomId), JSON.stringify(snapshot)); }
    catch { console.warn("Could not save the GM state in this browser. The active game can continue."); }
  }, [
    roomId,
    gmSnapshotLoaded,
    roleAssignments,
    rolesAssigned,
    pendingChanges,
    advancedEnabled,
    beginnerMode,
    nightNumber,
    playerStatuses,
    permanentlyDead,
    poisonedPlayerId,
    poisonedPlayerIds,
    poisonTargetsBySource,
    illusionPlayerId,
    illusionPlayerIds,
    illusionTargetsBySource,
    shamanCharges,
    lastNightDeadPlayerIds,
    foxDisabled,
    nightTargetedPlayerIds,
    rustedKnightLinkedDeath,
    tetanusSourcePlayerIds,
    gameCyclePhase,
    dayPhase,
    killSources,
    killSourcePlayerIds,
    savedLoverSuicideIds,
    fortuneTellerFakeMap,
    witchDeathNight,
    playerEffects,
    clothesPersistentCharredPlayerIds,
    clothesBaselineKey,
    paranoidCharges,
    angelCharges,
    bigBadWolfCharges,
    cupidCharges,
    werewolfSeerUsed,
    vampireWolfUsed,
    dayKilledPlayerIds,
    paranoidKillName,
    prophecyDeadAtNight,
    judgeCharges,
    accuserCharges,
    saviourLastTarget,
    villageElderLastTarget,
    vampireVictimKeepsPower,
    spiderDayChangeUsed,
    motherCurseChangeUsed,
    alignmentOverrides, travellerUses,
    cubSecondHunt,
    packHuntTargets,
    astronomerBlocksWerewolvesTonight,
    hideScreenMode,
    syncedTimerState,
    completedScriptLineKeys,
    completedScriptLineActors,
    usedNightPowerKeys,
    trackedActedTonightPlayerIds,
    trackedAlertPlayerIds,
    scriptActionLineKeys,
    colossusUsedPlayerIds,
    usedTravellerPowerIds,
    bureaucratUsesByPlayer,
    colossusNightSeed,
    werewolfDeathFlags,
    monkeyDisabled,
    gameLogEvents,
    declinedAutomaticVictory,
    actorIdolUses,
    actorCopiedRole,
    actorCopyNoticeNight,
    actorPowerState,
    mimeCopiedRole,
    mimeMechanicalRole,
    mimeCornerRole,
    mimePowerState,
    mimeDayImmunityTargetIds,
    mimeWitchPoison,
    boneCollectorCopiedRole,
    boneCollectorCopiedPlayerId,
    boneCollectorCopyExpiresAfterNight,
    boneCollectorPowerState,
    drunkardReplacementRole,
    drunkardPowerState,
    dogWolfStates,
    sourcedEffectTargets,
    spiderCaughtBySource,
  ]);

  useEffect(() => {
    if (typeof window === "undefined" || !roomId || !room || !gmSnapshotLoaded) return;
    const latestGameOverEvent = [...gameLogEvents]
      .reverse()
      .find((event) => event.action === "game_over" && !!event.winKind);
    const effectivePhase = gameCyclePhase === "day" ? dayPhase : gameCyclePhase;
    const displaySnapshot: RoomDisplaySnapshot = {
      version: ROOM_DISPLAY_SNAPSHOT_VERSION,
      updatedAt: Date.now(),
      roomId,
      roomCode: room.code,
      joinUrl,
      language: room.language ?? "pt",
      beginnerMode,
      status: room.status,
      players: players.map(({ id, name, seat_position, character, is_alive, is_traveller, traveller_role }) => ({
        id,
        name,
        seat_position,
        character,
        is_alive,
        is_traveller,
        traveller_role,
      })),
      phase: effectivePhase,
      phaseNumber: nightNumber,
      timerState: syncedTimerState,
      roleAssignments,
      playerStatuses,
      permanentlyDead: Array.from(permanentlyDead),
      playerEffects: serializeEffects(playerEffects),
      poisonedPlayerId,
      poisonedPlayerIds: Array.from(poisonedPlayerIds),
      illusionPlayerId,
      illusionPlayerIds: Array.from(illusionPlayerIds),
      gameLogEvents,
      gameOver: latestGameOverEvent?.winKind
        ? { id: latestGameOverEvent.id, kind: latestGameOverEvent.winKind }
        : null,
    };
    try {
      window.localStorage.setItem(getRoomDisplayStorageKey(roomId), JSON.stringify(displaySnapshot));
    } catch {
      // The GM snapshot remains authoritative if browser storage is unavailable.
    }
  }, [
    roomId,
    room,
    joinUrl,
    gmSnapshotLoaded,
    players,
    beginnerMode,
    gameCyclePhase,
    dayPhase,
    nightNumber,
    syncedTimerState,
    roleAssignments,
    playerStatuses,
    permanentlyDead,
    playerEffects,
    poisonedPlayerId,
    poisonedPlayerIds,
    illusionPlayerId,
    illusionPlayerIds,
    gameLogEvents,
  ]);

  // Auto-apply vote_double effect for Judge (dead non-execution) and Ankou (executed)
  useEffect(() => {
    setPlayerEffects((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const [pid, role] of Object.entries(abilityRoleAssignments)) {
        const isJudgeDouble = role === "v13" && permanentlyDead.has(pid) && killSources[pid] !== "executado";
        const isAnkouDouble = role === "m04" && permanentlyDead.has(pid) && killSources[pid] === "executado";
        if (isJudgeDouble || isAnkouDouble) {
          const cur = next[pid] || new Set<StatusEffect>();
          if (!cur.has("vote_double")) {
            const updated = new Set(cur);
            updated.add("vote_double");
            next[pid] = updated;
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
    }, [abilityRoleAssignments, permanentlyDead, killSources]);

  // Traveller alignment lives in the database row, so restore its mechanical
  // effects after a GM reload. Travellers are always visible to the Spy.
  useEffect(() => {
    const spyInGame = Object.values(abilityRoleAssignments).includes("f02");
    setPlayerEffects((previous) => {
      let changed = false;
      const next = { ...previous };
      for (const player of players) {
        if (!player.is_traveller || !player.character) continue;
        const effects = new Set(next[player.id] || []);
        if (player.traveller_alignment === "evil" && !effects.has("evil_being")) {
          effects.add("evil_being");
          changed = true;
        }
        if (spyInGame && !effects.has("spied_on")) {
          effects.add("spied_on");
          changed = true;
        }
        next[player.id] = effects;
      }
      return changed ? next : previous;
    });
  }, [abilityRoleAssignments, players]);

  // Auto-kill werewolves (or werewolf_turned players) marked Incendiado (instant red X, source = piromaníaco).
  // Balance: if the wolf is immune, the fire is shrugged off entirely: remove the burned effect.
  useEffect(() => {
    for (const [pid, effs] of Object.entries(playerEffects)) {
      const isWolf = WEREWOLF_ROLES.includes(objectiveRoleAssignments[pid]) || effs.has("werewolf_turned");
      if (!effs.has("burned") || !isWolf) continue;
      if (permanentlyDead.has(pid)) continue;
      if (playerStatuses[pid] === "dead-this-night" || playerStatuses[pid] === "dead") continue;
      // Immunities: survive and lose the burned tag.
      if (effs.has("immunity_full") || effs.has("immunity_cupid") || effs.has("immunity_onetime") || effs.has("immunity_werewolf")) {
        setPlayerEffects((prev) => {
          const cur = prev[pid];
          if (!cur || !cur.has("burned")) return prev;
          const cleaned = new Set(cur);
          cleaned.delete("burned");
          return { ...prev, [pid]: cleaned };
        });
        continue;
      }
      setPlayerStatuses((prev) => ({ ...prev, [pid]: "dead-this-night" }));
      setKillSources((prev) => ({ ...prev, [pid]: "v15" }));
      setNightTargetedPlayerIds((prev) => { const n = new Set(prev); n.add(pid); return n; });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objectiveRoleAssignments, playerEffects]);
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

  const recoverTimer = useCallback(async (preserveLocalPhase = false) => {
    if (!roomId) return false;
    const { data, error } = await supabase.from("rooms")
      .select("status, phase_state, timer_state, timer_defaults").eq("id", roomId).single();
    if (error || !data) return false;
    const durable = data as unknown as Pick<Room, "status" | "phase_state" | "timer_state" | "timer_defaults">;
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
    if (durable.phase_state && !preserveLocalPhase) {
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
  }, [roomId, applyDurableTimer]);

  const runTimerTransition = useCallback(async (
    action: "set_phase" | "start" | "pause" | "reset" | "set_duration",
    phase: "night" | "day" | "tribunal",
    phaseNumber: number,
    duration?: number,
    mode?: boolean,
  ) => {
    if (!roomId || roomTimerLoaded !== roomId || timerUncertain || timerTransitionBusy.current) return;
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
        setBeginnerMode(!!result.phaseState.beginnerMode);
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
  }, [roomId, roomTimerLoaded, timerUncertain, recoverTimer, applyDurableTimer, room?.language]);

  const effectiveTimerPhase = gameCyclePhase === "day" ? dayPhase : "night";
  const projectedTimer = useProjectedRoomTimer(syncedTimerState,
    { phase: effectiveTimerPhase, number: nightNumber }, true);
  const handleTimerAction = useCallback((action: "start" | "pause" | "reset" | "set_duration", duration?: number) => {
    if (effectiveTimerPhase === "night" || !projectedTimer || timerPending || timerUncertain) return;
    void runTimerTransition(action, effectiveTimerPhase, nightNumber, duration);
  }, [effectiveTimerPhase, projectedTimer, timerPending, timerUncertain, runTimerTransition, nightNumber]);

  useEffect(() => {
    if (!gmSnapshotLoaded || roomTimerLoaded !== roomId || room?.status === "finished" || timerPending || timerUncertain) return;
    const durable = room?.phase_state;
    if (durable?.phase === effectiveTimerPhase && durable.number === nightNumber
      && !!durable.beginnerMode === beginnerMode && syncedTimerRef.current) return;
    void runTimerTransition("set_phase", effectiveTimerPhase, nightNumber, undefined, beginnerMode);
  }, [gmSnapshotLoaded, roomId, roomTimerLoaded, timerPending, timerUncertain, room?.status, room?.phase_state,
    effectiveTimerPhase, nightNumber, beginnerMode, runTimerTransition]);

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
        .select("id, code, status, language, player_action_state, phase_state, timer_state, timer_defaults")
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
        if (fetchedRoom.phase_state) {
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
  }, [roomId, roomLoadAttempt, applyDurableTimer, applyPlayerActionState]);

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
      const incomingTimer = parseTimerState(nextRoom.timer_state);
      if (incomingTimer && syncedTimerRef.current && incomingTimer.revision < syncedTimerRef.current.revision) return;
      if ("player_action_state" in nextRoom) applyPlayerActionState(nextRoom.player_action_state);
      if ("timer_state" in nextRoom) applyDurableTimer(nextRoom.timer_state);
      if (nextRoom.phase_state) durablePhaseRef.current = nextRoom.phase_state;
      setRoom((current) => current ? {
        ...current,
        status: typeof nextRoom.status === "string" ? nextRoom.status : current.status,
        language: nextRoom.language ?? current.language,
        player_action_state: "player_action_state" in nextRoom ? nextRoom.player_action_state ?? null : current.player_action_state,
        phase_state: nextRoom.phase_state ?? current.phase_state,
        timer_defaults: nextRoom.timer_defaults ?? current.timer_defaults,
      } : current);
    };
    const channel = supabase
      .channel(`room-${roomId}-player-actions`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${roomId}` },
        (payload) => applyRoomUpdate(payload.new as Partial<Room>),
      )
      .subscribe((status) => {
        if (getLanConfig() && status === "SUBSCRIBED") {
          void supabase.from("rooms").select().eq("id", roomId).single().then(({ data }) => {
            if (data) applyRoomUpdate(data as unknown as Partial<Room>);
          });
        }
      });

    return () => { active = false; supabase.removeChannel(channel); };
  }, [applyPlayerActionState, roomId, applyDurableTimer]);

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
      if (data && active) {
        setPlayers(data as Player[]);
        if (!roomLifecycleInFlight.current && (room?.status === "playing" || data.some((p) => p.character))) {
          const ownsRoleDraft = room?.status !== "playing" || pendingRoleDraft.current
            || roleWriteInFlight.current || characterWritesInFlight.current.size > 0;
          const assignments: Record<string, RoleId> = {};
          let fetchedActorCopy: RoleId | null = null;
          let fetchedDrunkardReplacement: RoleId | null = null;
          const fetchedDogOwners: Record<string, string> = {};
          let actorFound = false;
          data.forEach((p) => {
            const parsed = parsePlayerCharacter(p.character);
            const metadata = parsePlayerCharacterMetadata(p.character);
            if (parsed.baseRole) assignments[p.id] = parsed.baseRole;
            if (parsed.baseRole === "a04") {
              actorFound = true;
              fetchedActorCopy = parsed.actorCopiedRole;
            }
            if (parsed.drunkardReplacementRole) fetchedDrunkardReplacement = parsed.drunkardReplacementRole;
            if ((parsed.baseRole === "a02" || parsed.actorCopiedRole === "a02") && metadata.ownerPlayerId) {
              fetchedDogOwners[p.id] = metadata.ownerPlayerId;
            }
          });
          if (!ownsRoleDraft && actorFound) setActorCopiedRole(fetchedActorCopy);
          if (!ownsRoleDraft && fetchedDrunkardReplacement) setDrunkardReplacementRole(fetchedDrunkardReplacement);
          if (!ownsRoleDraft && Object.keys(fetchedDogOwners).length > 0) {
            setDogWolfStates((previous) => {
              const next = { ...previous };
              for (const [dogPlayerId, ownerPlayerId] of Object.entries(fetchedDogOwners)) {
                const existing = previous[dogPlayerId];
                next[dogPlayerId] = {
                  ...createDogWolfState(ownerPlayerId),
                  ...existing,
                  ownerPlayerId,
                  powerState: { ...EMPTY_ACTOR_POWER_STATE, ...existing?.powerState },
                };
              }
              return next;
            });
          }
          if (Object.keys(assignments).length > 0) {
            setRoleAssignments((previous) => {
              if (!ownsRoleDraft) return assignments;
              const draft = Object.fromEntries(data.flatMap(({ id }) => previous[id] ? [[id, previous[id]]] : []));
              return { ...assignments, ...draft };
            });
            setRolesAssigned(true);
          }
        }
      }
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
      .subscribe((status) => { if (status === "SUBSCRIBED") void fetchPlayers(); });

    return () => { active = false; supabase.removeChannel(channel); };
  }, [roomId, room?.status]);

  const copyCode = useCallback(async () => {
    if (room) {
      if (!await copyText(room.code)) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [room]);

  const copyJoinUrl = useCallback(async () => {
    if (!joinUrl) return;
    if (!await copyText(joinUrl)) return;
    setCopiedJoinLink(true);
    toast.success(getToast("okJoinLinkCopied", (room?.language as Language) || "pt"));
    setTimeout(() => setCopiedJoinLink(false), 2000);
  }, [joinUrl, room?.language]);

  const clearGMSnapshot = useCallback(() => {
    if (typeof window === "undefined" || !roomId) return;
    const key = getGMSnapshotStorageKey(roomId);
    window.localStorage.removeItem(key);
    snapshotRestoreBlocked.current = false;
    setLanSnapshotBackupBlocked(key, false);
    window.localStorage.removeItem(getRoomDisplayStorageKey(roomId));
  }, [roomId]);

  const clearLocalGameState = useCallback(() => {
    setRoleAssignments({});
    setRolesAssigned(false);
    setPendingChanges(false);
    setNightNumber(1);
    setPlayerStatuses({});
    setSavedLoverSuicideIds([]);
    setPermanentlyDead(new Set());
    setPoisonTargetsBySource({});
    setIllusionTargetsBySource({});
    setListPopoverId(null);
    setShamanCharges(0);
    setLastNightDeadPlayerIds([]);
    setFortuneTellerModalOpen(false);
    setFortuneTellerModalPoisoned(false);
    setFoxDisabled(false);
    setNightTargetedPlayerIds(new Set());
    setRustedKnightLinkedDeath(null);
    setTetanusSourcePlayerIds({});
    setGameCyclePhase("night");
    setDayPhase("day");
    setKillSources({});
    setKillSourcePlayerIds({});
    setFortuneTellerFakeMap(null);
    setWitchDeathNight(null);
    setPlayerEffects({});
    setClothesPersistentCharredPlayerIds(new Set());
    setClothesBaselineKey("");
    setParanoidCharges(0);
    setAngelCharges(0);
    setBigBadWolfCharges(0);
    setCupidCharges(0);
    setWerewolfSeerUsed(false);
    setVampireWolfUsed(false);
    setDayKilledPlayerIds([]);
    setParanoidKillName(null);
    setLittleGirlRevealOpen(false);
    setLittleGirlRevealCards([]);
    setLamplighterRevealOpen(false);
    setWerewolfSeerRevealOpen(false);
    setWerewolfSeerRevealedVictim(null);
    setLamplighterPickedRole(null);
    setLamplighterPickedCharges([]);
    setProphecyDeadAtNight({});
    setJudgeCharges(0);
    setAccuserCharges(0);
    setSaviourLastTarget(null);
    setVillageElderLastTarget(null);
    setVampireVictimKeepsPower(true);
    setSpiderDayChangeUsed(false);
    setMotherCurseChangeUsed(false);
    setAlignmentOverrides({});
    setTravellerUses({});
    setAlignmentOverrides({});
    setTravellerUses({});
    setCubSecondHunt(false);
    setAstronomerBlocksWerewolvesTonight(false);
    setHideScreenMode(false);
    setMinimizedGmActionId(null);
    syncedTimerRef.current = null;
    setSyncedTimerState(null);
    setSpiderRevealOpen(false);
    setSpiderRevealCards([]);
    setSpyRevealOpen(false);
    setSpyRevealCards([]);
    setCompletedScriptLineKeys(new Set());
    setCompletedScriptLineActors({});
    setUsedNightPowerKeys(new Set());
    setTrackedActedTonightPlayerIds(new Set());
    setTrackedAlertPlayerIds(new Set());
    setScriptActionLineKeys(new Set());
    setColossusUsedPlayerIds(new Set());
    setUsedTravellerPowerIds(new Set());
    setBureaucratUsesByPlayer({});
    setColossusNightSeed(Math.random());
    setPackHuntTargets([]);
    setWerewolfDeathFlags({});
    setScriptAutoComplete({ role: null, sourcePlayerIds: [], version: 0 });
    setGameLogOpen(false);
    setGameLogEvents([]);
    setMonkeyDisabled(false);
    suppressedPoisonLogAddsRef.current.clear();
    suppressedEffectLogAddsRef.current.clear();
    pendingGameActionLogSourcesRef.current.clear();
    pendingActorCopyLogRef.current = null;
    pendingDrunkardSetupLogRef.current = null;
    pendingDogOwnerLogRef.current = [];
    pendingDogRoleChangeLogRef.current = [];
    pendingActorDogFallbackLogRef.current = null;
    pendingRoleChangeSourcesRef.current.clear();
    resolvedPlayerActionRequestIdsRef.current.clear();
    playerActionDecisions.current.clear();
    setUncertainPlayerAction(null);
    setResolvingPlayerAction(false);
    setCompletedPlayerActionMirror(null);
    setResolvedPlayerActionNotice(null);
    pendingRoleDraft.current = false;
    previousGameLogStateRef.current = null;
    gameLogDiffReadyRef.current = false;
    setAutomaticWinKind(null);
    setDeclinedAutomaticVictory(null);
    setTieWinnerGroups(new Set());
    setActorIdolUses(0);
    setActorCopiedRole(null);
    setActorCopyNoticeNight(null);
    setActorPowerState({ ...EMPTY_ACTOR_POWER_STATE });
    setMimeCopiedRole(null);
    setMimeMechanicalRole(null);
    setMimeCornerRole(null);
    setMimePowerState({ ...EMPTY_ACTOR_POWER_STATE });
    setMimeRevealOpen(false);
    setMimeRevealCards([]);
    setMimeDayImmunityTargetIds([]);
    setMimeWitchPoison(null);
    setDrunkardReplacementRole(null);
    setDrunkardPowerState({ ...EMPTY_ACTOR_POWER_STATE });
    setDogWolfStates({});
    setSourcedEffectTargets({});
    setSpiderCaughtBySource({});
    setPlayerActionState(normalizePlayerActionState(null));
  }, []);

  const persistRoomStatus = async (changes: TablesUpdate<"rooms">) => {
    if (!roomId) return false;
    try {
      const { data, error } = await supabase.from("rooms").update(changes).eq("id", roomId).select("id").maybeSingle();
      return !error && !!data;
    } catch {
      return false;
    }
  };

  const cannotChangeRoomLifecycle = () => roomLifecycleInFlight.current || roleWriteInFlight.current
    || gameOverWriteInFlight.current || playerActionSyncInFlight.current
    || characterWritesInFlight.current.size > 0 || playerActionResolutionsInFlight.current.size > 0
    || mirroredSubmissionInFlight.current;

  const resetRoom = async () => {
    if (!roomId || cannotChangeRoomLifecycle()) return;
    const lang = (room?.language as Language) || "pt";
    if (!window.confirm(t("resetRoomConfirm", lang))) return;
    roomLifecycleInFlight.current = true;
    try {
      const results = await Promise.all(players.map((player) =>
      supabase
        .from("players")
        .update({
          character: null,
          is_alive: true,
          is_ready: false,
          is_traveller: false,
          traveller_state: null,
          traveller_role: null,
          traveller_alignment: null,
          last_seen_at: new Date().toISOString(),
        })
        .eq("id", player.id).eq("room_id", roomId).select("id").maybeSingle()
      ));
      if (results.some(({ data, error }) => error || !data) || !await persistRoomStatus({
        status: "lobby",
        phase_state: null,
        timer_state: null,
        game_over_state: null,
        player_action_state: null,
      })) {
        toast.error(getToast("errRoomAction", lang));
        return;
      }
    } catch {
      toast.error(getToast("errRoomAction", lang));
      return;
    } finally {
      roomLifecycleInFlight.current = false;
    }

    phone.reset();
    clearLocalGameState();
    clearGMSnapshot();
    setRoom((prev) => (prev ? { ...prev, status: "lobby", phase_state: null, timer_state: null, player_action_state: null } : prev));
    setPlayers((prev) => prev.map((player) => ({
      ...player,
      character: null,
      is_alive: true,
      is_ready: false,
      is_traveller: false,
      traveller_state: null,
      traveller_role: null,
      traveller_alignment: null,
    })));
    toast.success(getToast("okRoomReset", lang));
  };

  const endRoom = async () => {
    if (!roomId || cannotChangeRoomLifecycle()) return;
    const lang = (room?.language as Language) || "pt";
    if (!window.confirm(t("endRoomConfirm", lang))) return;
    roomLifecycleInFlight.current = true;
    try {
      if (!await persistRoomStatus({ status: "finished", player_action_state: null })) {
        toast.error(getToast("errRoomAction", lang));
        return;
      }
      const { error } = await supabase.from("players").delete().eq("room_id", roomId);
      if (error) {
        toast.error(getToast("errRoomAction", lang));
        return;
      }
    } catch {
      toast.error(getToast("errRoomAction", lang));
      return;
    } finally {
      roomLifecycleInFlight.current = false;
    }
    phone.reset();
    clearLocalGameState();
    clearGMSnapshot();
    setRoom((prev) => (prev ? { ...prev, status: "finished", player_action_state: null } : prev));
    setPlayers([]);
    toast.success(getToast("okRoomEnded", lang));
  };

  const cleanupOldRooms = async () => {
    const lang = (room?.language as Language) || "pt";
    const { data, error } = await supabase.rpc("cleanup_old_rooms", { retention: "24 hours" });
    if (error) {
      toast.error(getToast("errRoomAction", lang));
      return;
    }
    toast.success(format(getToast("okCleanupOldRooms", lang), { n: String(data ?? 0) }));
  };

  const getGameOverOutcome = useCallback((kind: WinKind, playerId: string): "victory" | "defeat" => {
    const allVictoryPlayers = players.flatMap<VictoryPlayer>((player) => {
      const role = objectiveRoleAssignments[player.id];
      if (!role) return [];
      const effects = new Set<StatusEffect>(playerEffects[player.id] || []);
      if (!alignmentOverrides[player.id] && player.traveller_alignment === "evil") effects.add("evil_being");
      const dogState = dogWolfStates[player.id];
      const ownerPlayerId = dogState?.ownerPlayerId;
      if (ownerPlayerId && !dogState.objectiveRoleOverride) {
        for (const effect of playerEffects[ownerPlayerId] || []) effects.add(effect);
      }
      return [{
        id: player.id,
        role,
        alive: !permanentlyDead.has(player.id),
        effects,
      }];
    });
    const victoryPlayer = allVictoryPlayers.find((player) => player.id === playerId);
    if (!victoryPlayer) return "defeat";
    const winnerGroups: AutomaticWinKind[] = kind === "tie" ? Array.from(tieWinnerGroups) : [kind];
    return playerWinsAnyVictoryGroup(victoryPlayer, winnerGroups, allVictoryPlayers)
      ? "victory"
      : "defeat";
  }, [alignmentOverrides, dogWolfStates, objectiveRoleAssignments, permanentlyDead, playerEffects, players, tieWinnerGroups]);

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
      playerEffects: serializeEffects(playerEffects),
      poisonedPlayerId,
      poisonedPlayerIds: Array.from(poisonedPlayerIds),
      illusionPlayerId,
      illusionPlayerIds: Array.from(illusionPlayerIds),
    };
    const gameOverState = {
      kind,
      perPlayer,
      gameLog,
      ...(kind === "tie" ? { tieWinnerGroups: Array.from(tieWinnerGroups) } : {}),
    };
    try {
      if (!await persistRoomStatus({ status: "finished", game_over_state: gameOverState })) {
        toast.error(getToast("errRoomAction", (room?.language as Language) || "pt"));
        return;
      }
      gameRuntime.transition("finished", createdAt);
      setGameLogEvents(finalizedEvents);
      setRoom((prev) => (prev ? { ...prev, status: "finished" } : prev));
      setManualWinKind(null);
      setAutomaticWinKind(null);
      setTieWinnerGroups(new Set());
      await supabase.channel(`game-over-${roomId}`).send({
        type: "broadcast",
        event: "game-over",
        payload: gameOverState,
      });
    } finally {
      gameOverWriteInFlight.current = false;
    }
  };

  const broadcastPlayerSync = useCallback((playerIds?: string[]) => {
    if (!roomId) return;
    supabase.channel(`player-sync-${roomId}`).send({
      type: "broadcast",
      event: "sync",
      payload: { playerIds },
    });
  }, [roomId]);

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

  const acceptTraveller = async (playerId: string) => {
    const usedTravellerRoles = players
      .map((player) => player.traveller_role as RoleId | null)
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

  const changeTravellerRole = async (playerId: string, roleId: RoleId) => {
    if (!TRAVELLER_ROLES.includes(roleId)) return;
    const { error } = await supabase.from("players").update({ traveller_role: roleId }).eq("id", playerId);
    if (error) {
      toast.error(getToast("errRoomAction", (room?.language as Language) || "pt"));
      return;
    }
    setBureaucratUsesByPlayer((previous) => {
      if (!(playerId in previous)) return previous;
      const next = { ...previous };
      delete next[playerId];
      return next;
    });
    setPlayers((current) => current.map((player) => player.id === playerId
      ? { ...player, traveller_role: roleId }
      : player));
  };

  const confirmTraveller = async (playerId: string) => {
    const traveller = players.find((player) => player.id === playerId);
    const roleId = traveller?.traveller_role as RoleId | null;
    const alignment = traveller?.traveller_alignment;
    if (!traveller || !roleId || !TRAVELLER_ROLES.includes(roleId) || !alignment) return;
    const knownWerewolfPlayerIds = alignment === "evil"
      ? players.filter((player) => player.seat_position !== null && (
        WEREWOLF_ROLES.includes(abilityRoleAssignments[player.id])
        || playerEffects[player.id]?.has("werewolf_turned")
      )).map((player) => player.id)
      : [];
    const objectiveEffects: ObjectiveEffectId[] = alignment === "evil" ? ["evil_being"] : [];
    const character = encodePlayerCharacterMetadata(roleId, { objectiveEffects, knownWerewolfPlayerIds });
    const spyPlayerId = Object.entries(abilityRoleAssignments).find(([, role]) => role === "f02")?.[0] ?? null;

    const { error } = await supabase.from("players").update({ character, traveller_state: "revealing" }).eq("id", playerId);
    if (error) {
      toast.error(getToast("errRoomAction", (room?.language as Language) || "pt"));
      return;
    }
    setRoleAssignments((current) => ({ ...current, [playerId]: roleId }));
    setPlayerEffects((current) => {
      const effects = new Set(current[playerId] || []);
      if (alignment === "evil") effects.add("evil_being");
      if (spyPlayerId) effects.add("spied_on");
      return { ...current, [playerId]: effects };
    });
    setPlayers((current) => current.map((player) => player.id === playerId ? {
      ...player,
      character,
      traveller_state: "revealing",
    } : player));
    broadcastPlayerSync([playerId]);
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
    await supabase.from("players").update({ seat_position: insertPosition, traveller_state: "placed" }).eq("id", playerId);
    setPlayers((current) => current.map((player) => {
      if (player.id === playerId) return { ...player, seat_position: insertPosition, traveller_state: "placed" };
      if (player.seat_position !== null && player.seat_position >= insertPosition) {
        return { ...player, seat_position: player.seat_position + 1 };
      }
      return player;
    }));
    const createdAt = Date.now();
    const role = roleAssignments[playerId] ?? (traveller.traveller_role as RoleId | null);
    const joinEvent: GameLogEvent = {
      id: `${createdAt}-${Math.random().toString(36).slice(2, 9)}`,
      createdAt,
      phase: gameCyclePhase === "day" ? dayPhase : gameCyclePhase,
      phaseNumber: nightNumber,
      action: "traveller_join",
      target: {
        id: traveller.id,
        name: traveller.name,
        role,
        status: playerStatuses[playerId] ?? "alive",
        permanentlyDead: permanentlyDead.has(playerId),
        poisoned: poisonedPlayerIds.has(playerId),
        illusion: illusionPlayerIds.has(playerId),
        effects: Array.from(playerEffects[playerId] || []),
      },
      participants: [playerId],
    };
    setGameLogEvents((previous) => [...previous, joinEvent].slice(-MAX_GAME_LOG_EVENTS));
    broadcastPlayerSync();
  };

  const addManualPlayer = async (name: string) => {
    if (!roomId) return;
    const { error } = await supabase.from("players").insert({ name, room_id: roomId });
    if (error) toast.error(getToast("errAddPlayer", (room?.language as Language) || "pt"));
  };

  const removePlayer = async (playerId: string) => {
    const player = players.find(p => p.id === playerId);
    if (player?.seat_position !== null) {
      await supabase.from("players").update({ seat_position: null }).eq("id", playerId);
    }
    const { error } = await supabase.from("players").delete().eq("id", playerId);
    if (error) {
      toast.error(getToast("errRemovePlayer", (room?.language as Language) || "pt"));
    } else {
      // Update local state immediately
      setPlayers((prev) => prev.filter(p => p.id !== playerId));
      toast.success(getToast("okPlayerRemoved", (room?.language as Language) || "pt"));
    }
  };

  const addTestPlayers = async () => {
    if (!roomId) return;
    const names = ["Teste1", "Teste2", "Teste3", "Teste4", "Teste5", "Teste6", "Teste7", "Teste8"];
    const existing = players.map((p) => p.name.toLowerCase());
    const toAdd = names.filter((n) => !existing.includes(n.toLowerCase()));

    // Find available seat positions starting from current count
    const usedSeats = new Set(players.filter(p => p.seat_position !== null).map(p => p.seat_position!));
    let seatIdx = 0;
    for (const name of toAdd) {
      while (usedSeats.has(seatIdx)) seatIdx++;
      await supabase.from("players").insert({
        name,
        room_id: roomId,
        seat_position: seatIdx,
      });
      usedSeats.add(seatIdx);
      seatIdx++;
    }
    toast.success(`${toAdd.length} ${t("devTestPlayersAdded", (room?.language as Language) || "pt")}`);
  };

  const existingPlayerNames = useMemo(() => players.map((p) => p.name), [players]);

  const seatedPlayersCount = useMemo(() => players.filter(p => p.seat_position !== null).length, [players]);

  const isPlayerConnected = useCallback((player: Player) => {
    if (!player.last_seen_at) return false;
    const lastSeen = Date.parse(player.last_seen_at);
    return Number.isFinite(lastSeen) && nowMs - lastSeen < 45000;
  }, [nowMs]);

  const confirmRoom = () => {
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
    const roles = assignRoles(seatedPlayers.length, advancedEnabled, getActiveSeasonalRoleIds(skinPackId), beginnerMode);
    const assignments: Record<string, RoleId> = {};
    seatedPlayers.forEach((p, i) => {
      assignments[p.id] = roles[i];
    });
    setRoleAssignments(assignments);
    setRolesAssigned(true);
    toast.success(getToast("okRolesAssigned", (room?.language as Language) || "pt"));
  };

  const changeRole = (playerId: string, role: RoleId) => {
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
    if (oldRole === "a04" && role !== "a04") {
      setActorIdolUses(0);
      setActorCopiedRole(null);
      setActorCopyNoticeNight(null);
      setActorPowerState({ ...EMPTY_ACTOR_POWER_STATE });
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
      setDrunkardPowerState({ ...EMPTY_ACTOR_POWER_STATE });
    }
    if (oldRole === "a03" && role !== "a03") {
      setMimeCopiedRole(null);
      setMimeMechanicalRole(null);
      setMimeCornerRole(null);
      setMimePowerState({ ...EMPTY_ACTOR_POWER_STATE });
      setMimeRevealOpen(false);
      setMimeRevealCards([]);
      setMimeDayImmunityTargetIds([]);
      setPoisonTargetsBySource((prev) => {
        if (!mimeWitchPoison || prev[playerId] !== mimeWitchPoison.targetPlayerId) return prev;
        const next = { ...prev };
        delete next[playerId];
        return next;
      });
      setMimeWitchPoison(null);
    }

    setRoleAssignments((prev) => ({ ...prev, [playerId]: role }));
    if (room?.status === "playing") setPendingChanges(true);
  };

  useEffect(() => {
    if (!rolesAssigned || room?.status !== "playing") return;
    const transformedPlayerIds = Object.entries(roleAssignments)
      .filter(([playerId, role]) => (
        !permanentlyDead.has(playerId)
        && shouldTransformEvilPoisonedSister(
          role,
          playerEffects[playerId] || [],
          isPlayerPoisoned(playerId),
        )
      ))
      .map(([playerId]) => playerId);
    if (transformedPlayerIds.length === 0) return;

    for (const playerId of transformedPlayerIds) {
      const poisonSourcePlayerId = Object.entries(poisonTargetsBySource)
        .find(([, targetPlayerId]) => targetPlayerId === playerId)?.[0];
      if (poisonSourcePlayerId && poisonSourcePlayerId !== "manual") {
        pendingRoleChangeSourcesRef.current.set(playerId, {
          sourcePlayerId: poisonSourcePlayerId,
          sourceRole: "e02",
        });
      }
    }
    setRoleAssignments((previous) => {
      const next = { ...previous };
      transformedPlayerIds.forEach((playerId) => { next[playerId] = "e01"; });
      return next;
    });
    setPlayerEffects((previous) => {
      const next = { ...previous };
      for (const playerId of transformedPlayerIds) {
        const effects = new Set(next[playerId] || []);
        effects.delete("evil_being");
        next[playerId] = effects;
      }
      return next;
    });
    setPlayers((previous) => previous.map((player) => (
      transformedPlayerIds.includes(player.id)
        ? { ...player, character: "e01" }
        : player
    )));
    void Promise.all(transformedPlayerIds.map((playerId) => (
      supabase.from("players").update({ character: "e01" }).eq("id", playerId)
    ))).then(() => broadcastPlayerSync(transformedPlayerIds));
  }, [
    broadcastPlayerSync,
    isPlayerPoisoned,
    permanentlyDead,
    playerEffects,
    poisonTargetsBySource,
    roleAssignments,
    rolesAssigned,
    room?.status,
  ]);

  const getObjectiveEffectsForPlayer = useCallback((playerId: string): ObjectiveEffectId[] => {
    const effects = new Set<ObjectiveEffectId>();
    const addRelevantEffects = (sourcePlayerId: string) => {
      for (const effect of playerEffects[sourcePlayerId] || []) {
        if (OBJECTIVE_EFFECT_IDS.includes(effect as ObjectiveEffectId)) effects.add(effect as ObjectiveEffectId);
      }
    };
    addRelevantEffects(playerId);
    const dogState = dogWolfStates[playerId];
    const ownerPlayerId = dogState?.ownerPlayerId;
    if (ownerPlayerId && !dogState.objectiveRoleOverride) {
      addRelevantEffects(ownerPlayerId);
      const ownerObjectiveRole = objectiveRoleAssignments[ownerPlayerId];
      if (ownerObjectiveRole && EVIL_ROLES.includes(ownerObjectiveRole)) effects.add("evil_being");
    }
    return Array.from(effects);
  }, [dogWolfStates, objectiveRoleAssignments, playerEffects]);

  const getStoredCharacter = useCallback((playerId: string, role: RoleId) => {
    let identity: string;
    if (role === "a04" && playerId === actorPlayerId) {
      identity = encodeActorCharacter(effectiveActorCopiedRole, drunkardReplacementRole);
    } else if (role === "a01" && playerId === drunkardPlayerId && drunkardReplacementRole) {
      identity = encodeDrunkardCharacter(drunkardReplacementRole);
    } else {
      identity = role;
    }
    const ownerPlayerId = dogWolfStates[playerId]?.ownerPlayerId;
    const ownerRole = dogWolfOwnerRoles[playerId]
      ?? (ownerPlayerId ? effectiveRoleAssignments[ownerPlayerId] ?? null : null);
    const copiedMimeCornerRole = playerId === mimePlayerId ? mimeCornerRole : null;
    const objectiveRole = objectiveRoleAssignments[playerId] ?? null;
    const traveller = players.find((player) => player.id === playerId && player.is_traveller);
    const knownWerewolfPlayerIds = (alignmentOverrides[playerId] === "e02" || (!alignmentOverrides[playerId] && traveller?.traveller_alignment === "evil"))
      ? players.filter((player) => player.seat_position !== null && (
        WEREWOLF_ROLES.includes(abilityRoleAssignments[player.id])
        || playerEffects[player.id]?.has("werewolf_turned")
      )).map((player) => player.id)
      : undefined;
    const objectiveEffects = getObjectiveEffectsForPlayer(playerId);
    if (!alignmentOverrides[playerId] && traveller?.traveller_alignment === "evil" && !objectiveEffects.includes("evil_being")) {
      objectiveEffects.push("evil_being");
    }
    return encodePlayerCharacterMetadata(identity, {
      advancedEnabled,
      ownerRole: copiedMimeCornerRole ?? ownerRole,
      ownerPlayerId,
      objectiveRole: alignmentOverrides[playerId] || ownerPlayerId || (objectiveRole && SOLO_OBJECTIVE_ROLES.includes(objectiveRole))
        ? objectiveRole
        : null,
      objectiveEffects,
      knownWerewolfPlayerIds,
      mimeCopiedRole: playerId === mimePlayerId ? mimeCopiedRole : null,
      boneCollectorCopiedRole: playerId === boneCollectorPlayerId ? boneCollectorCopiedRole : null,
      dogActorCopiedRole: getDogActorCopiedRoleForDisplay(
        dogWolfStates[playerId],
        actorPlayerId,
        effectiveActorCopiedRole,
        drunkardReplacementRole,
      ),
      prophecyRetainedUntilNight: prophecyDeadAtNight[playerId] !== undefined
        ? prophecyDeadAtNight[playerId] + 1
        : null,
    });
  }, [abilityRoleAssignments, advancedEnabled, alignmentOverrides, actorPlayerId, boneCollectorCopiedRole, boneCollectorPlayerId, dogWolfOwnerRoles, dogWolfStates, drunkardPlayerId, drunkardReplacementRole, effectiveActorCopiedRole, effectiveRoleAssignments, getObjectiveEffectsForPlayer, mimeCopiedRole, mimeCornerRole, mimePlayerId, objectiveRoleAssignments, playerEffects, players, prophecyDeadAtNight]);

  const persistPlayerCharacters = useCallback(async (changes: Array<{ playerId: string; character: string }>, notify = true) => {
    if (!roomId) return false;
    const results = await Promise.all(changes.map(async ({ playerId, character }) => {
      if (characterWritesInFlight.current.has(playerId)) return { playerId, character, saved: false };
      characterWritesInFlight.current.add(playerId);
      try {
        const { data, error } = await supabase.from("players").update({ character })
          .eq("id", playerId).eq("room_id", roomId).select("id").maybeSingle();
        return { playerId, character, saved: !error && !!data };
      } catch {
        return { playerId, character, saved: false };
      } finally {
        characterWritesInFlight.current.delete(playerId);
      }
    }));
    const saved = new Map(results.filter((result) => result.saved).map(({ playerId, character }) => [playerId, character]));
    if (saved.size > 0) {
      setPlayers((previous) => previous.map((player) => {
        const character = saved.get(player.id);
        return character !== undefined && player.character !== character ? { ...player, character } : player;
      }));
      if (notify) broadcastPlayerSync([...saved.keys()]);
    }
    if (saved.size === changes.length) return true;
    pendingRoleDraft.current = true;
    setPendingChanges(true);
    toast.error(getToast("errRoomAction", (room?.language as Language) || "pt"));
    return false;
  }, [broadcastPlayerSync, room?.language, roomId]);

  const syncActorCharacter = useCallback((copiedRole: RoleId | null) => {
    if (!actorPlayerId || characterWritesInFlight.current.has(actorPlayerId)
      || roomLifecycleInFlight.current || roleWriteInFlight.current) return;
    const identity = encodeActorCharacter(copiedRole, drunkardReplacementRole);
    const ownerPlayerId = dogWolfStates[actorPlayerId]?.ownerPlayerId;
    const objectiveRole = objectiveRoleAssignments[actorPlayerId] ?? null;
    const character = encodePlayerCharacterMetadata(identity, {
      ownerRole: dogWolfOwnerRoles[actorPlayerId]
        ?? (ownerPlayerId ? effectiveRoleAssignments[ownerPlayerId] ?? null : null),
      ownerPlayerId,
      objectiveRole: ownerPlayerId || (objectiveRole && SOLO_OBJECTIVE_ROLES.includes(objectiveRole))
        ? objectiveRole
        : null,
      objectiveEffects: getObjectiveEffectsForPlayer(actorPlayerId),
      dogActorCopiedRole: getDogActorCopiedRoleForDisplay(
        dogWolfStates[actorPlayerId],
        actorPlayerId,
        copiedRole,
        drunkardReplacementRole,
      ),
      prophecyRetainedUntilNight: prophecyDeadAtNight[actorPlayerId] !== undefined
        ? prophecyDeadAtNight[actorPlayerId] + 1
        : null,
    });
    void persistPlayerCharacters([{ playerId: actorPlayerId, character }]);
  }, [actorPlayerId, dogWolfOwnerRoles, dogWolfStates, drunkardReplacementRole, effectiveRoleAssignments, getObjectiveEffectsForPlayer, objectiveRoleAssignments, prophecyDeadAtNight, persistPlayerCharacters]);

  const beginBoneCollectorCopy = useCallback((targetPlayerId: string) => {
    if (!boneCollectorPlayerId || boneCollectorCopiedRole || usedTravellerPowerIds.has(boneCollectorPlayerId)) return false;
    if (!permanentlyDead.has(targetPlayerId) || targetPlayerId === boneCollectorPlayerId) return false;
    const targetRole = targetPlayerId === actorPlayerId && effectiveActorCopiedRole
      ? effectiveActorCopiedRole
      : effectiveRoleAssignments[targetPlayerId];
    if (!targetRole || targetRole === "t05") return false;
    const copiedDogState = targetRole === "a02" ? dogWolfStates[targetPlayerId] : undefined;
    setBoneCollectorCopiedRole(targetRole);
    setBoneCollectorCopiedPlayerId(targetPlayerId);
    setBoneCollectorCopyExpiresAfterNight(nightNumber + 1);
    setBoneCollectorPowerState({ ...EMPTY_ACTOR_POWER_STATE });
    setUsedTravellerPowerIds((previous) => new Set(previous).add(boneCollectorPlayerId));
    if (copiedDogState) {
      setDogWolfStates((previous) => ({
        ...previous,
        [boneCollectorPlayerId]: {
          ...copiedDogState,
          enemyPlayerIds: [...copiedDogState.enemyPlayerIds],
        },
      }));
    }
    return true;
  }, [actorPlayerId, boneCollectorCopiedRole, boneCollectorPlayerId, dogWolfStates, effectiveActorCopiedRole, effectiveRoleAssignments, nightNumber, permanentlyDead, usedTravellerPowerIds]);

  useEffect(() => {
    if (!rolesAssigned || room?.status !== "playing" || pendingChanges
      || roleWriteInFlight.current || roomLifecycleInFlight.current || gameOverWriteInFlight.current) return;
    const changes = Object.entries(roleAssignments).flatMap(([playerId, role]) => {
      if (characterWritesInFlight.current.has(playerId)
        || (permanentlyDead.has(playerId) && prophecyDeadAtNight[playerId] === undefined)) return [];
      const character = getStoredCharacter(playerId, role);
      const currentCharacter = players.find((player) => player.id === playerId)?.character;
      return currentCharacter === character ? [] : [{ playerId, character }];
    });
    if (changes.length === 0) return;
    void persistPlayerCharacters(changes);
  }, [getStoredCharacter, pendingChanges, permanentlyDead, persistPlayerCharacters, players, prophecyDeadAtNight, roleAssignments, rolesAssigned, room?.status]);

  const confirmPendingChanges = async () => {
    if (!roomId || roleWriteInFlight.current || roomLifecycleInFlight.current || gameOverWriteInFlight.current) return;
    roleWriteInFlight.current = true;
    try {
      const changes = Object.entries(roleAssignments).map(([playerId, roleId]) => ({ playerId, character: getStoredCharacter(playerId, roleId) }));
      if (await persistPlayerCharacters(changes)) {
        pendingRoleDraft.current = false;
        setPendingChanges(false);
        toast.success(getToast("okChangesSent", (room?.language as Language) || "pt"));
      }
    } finally {
      roleWriteInFlight.current = false;
    }
  };

  const sendRolesToPlayers = async () => {
    if (!roomId || roleWriteInFlight.current || roomLifecycleInFlight.current || gameOverWriteInFlight.current) return;
    roleWriteInFlight.current = true;
    try {
      const changes = Object.entries(roleAssignments).map(([playerId, roleId]) => ({ playerId, character: getStoredCharacter(playerId, roleId) }));
      if (!await persistPlayerCharacters(changes, false)) return;
      if (!await persistRoomStatus({ status: "playing", game_over_state: null })) {
        toast.error(getToast("errRoomAction", (room?.language as Language) || "pt"));
        return;
      }
      pendingRoleDraft.current = false;
      setPendingChanges(false);
      broadcastPlayerSync(changes.map(({ playerId }) => playerId));
    } finally {
      roleWriteInFlight.current = false;
    }
    if (drunkardPlayerId && drunkardReplacementRole) {
      pendingDrunkardSetupLogRef.current = drunkardReplacementRole;
    }
    gameRuntime.transition("playing");
    setRoom((prev) => (prev ? { ...prev, status: "playing" } : prev));
    // f02 Espião auto-spawn: knows himself, so seed spied_on on himself
    const spyId = Object.entries(roleAssignments).find(([, r]) => r === "f02")?.[0];
    if (spyId) {
      setPlayerEffects((prev) => {
        const next = { ...prev };
        const cur = new Set(next[spyId] || []);
        if (cur.has("spied_on")) return prev;
        suppressedEffectLogAddsRef.current.add(`${spyId}:spied_on`);
        cur.add("spied_on");
        next[spyId] = cur;
        return next;
      });
    }
    toast.success(getToast("okRolesSent", (room?.language as Language) || "pt"));
  };

  // Helper: find closest werewolf to rustedKnight
  const findClosestWerewolf = useCallback((rustedKnightId: string) => {
    const sorted = players
      .filter((p) => p.seat_position !== null)
      .sort((a, b) => a.seat_position! - b.seat_position!);
    const cavIdx = sorted.findIndex((p) => p.id === rustedKnightId);
    if (cavIdx === -1) return null;

    for (let dist = 1; dist < sorted.length; dist++) {
      for (const dir of [1, -1]) {
        const idx = (cavIdx + dir * dist + sorted.length) % sorted.length;
        const p = sorted[idx];
        if (p.id === rustedKnightId) continue;
        const r = abilityRoleAssignments[p.id];
        if (WEREWOLF_ROLES.includes(r) && !permanentlyDead.has(p.id) && playerStatuses[p.id] !== "dead-this-night") return p;
      }
    }
    return null;
  }, [abilityRoleAssignments, players, permanentlyDead, playerStatuses]);

  // Check immunity
  const hasImmunity = useCallback((playerId: string, source: string): boolean => {
    return hasAttackImmunity(playerEffects[playerId] ?? new Set(), isWerewolfAttackSource(source));
  }, [isWerewolfAttackSource, playerEffects]);

  const protectedDeaths = useMemo(() => resolveProtectedDeaths({
    statuses: playerStatuses,
    effects: playerEffects,
    killSources,
    killSourcePlayerIds,
    permanentlyDead,
    abilityRoles: abilityRoleAssignments,
    isWerewolfAttack: isWerewolfAttackSource,
  }), [playerStatuses, playerEffects, killSources, killSourcePlayerIds, permanentlyDead, abilityRoleAssignments, isWerewolfAttackSource]);

  useEffect(() => {
    if (protectedDeaths.savedPlayerIds.length === 0) return;
    for (const playerId of protectedDeaths.savedPlayerIds) {
      for (const effect of ["immunity_full", "immunity_cupid", "immunity_onetime", "immunity_werewolf"]) {
        const sourcePlayerId = pendingGameActionLogSourcesRef.current.get(`effect:${playerId}:${effect}`);
        if (sourcePlayerId) pendingGameActionLogSourcesRef.current.set(`resurrect:${playerId}`, sourcePlayerId);
      }
    }
    setPlayerStatuses(protectedDeaths.statuses);
    setPlayerEffects(protectedDeaths.effects);
    setKillSources(protectedDeaths.killSources);
    setKillSourcePlayerIds(protectedDeaths.killSourcePlayerIds);
    setDayKilledPlayerIds((previous) => previous.filter((id) => !protectedDeaths.savedPlayerIds.includes(id)));
    // A spent shield must not let the same linked suicide fire again on the next render.
    if (protectedDeaths.savedSuicidePlayerIds.length > 0) {
      setSavedLoverSuicideIds((previous) => [...new Set([...previous, ...protectedDeaths.savedSuicidePlayerIds])]);
    }
  }, [protectedDeaths]);

  // Player status management
  const handlePlayerStatusChange = useCallback((playerId: string, newStatus: PlayerStatus, _source?: string, sourcePlayerId?: string | null) => {
    if (newStatus === "poisoned") {
      const sourceKey = sourcePlayerId ?? "manual";
      setPoisonTargetsBySource((previous) => {
        const next = { ...previous };
        if (!sourcePlayerId && Object.values(previous).includes(playerId)) {
          Object.entries(next).forEach(([source, target]) => {
            if (target === playerId) delete next[source];
          });
          return next;
        }
        if (previous[sourceKey] === playerId) {
          delete next[sourceKey];
          return next;
        }
        next[sourceKey] = playerId;
        return next;
      });
      if (!isPlayerPoisoned(playerId)) {
        if (sourcePlayerId) pendingGameActionLogSourcesRef.current.set(`poison:${playerId}`, sourcePlayerId);
        setNightTargetedPlayerIds((prev) => { const n = new Set(prev); n.add(playerId); return n; });
      }
      return;
    } else if (newStatus === "dead-this-night") {
      const source = _source || "manual";
      const isWerewolfTargeting = isWerewolfAttackSource(source, sourcePlayerId);
      const assassinationAttempt = source !== "executado" && source !== "exile" && !source.includes("suicide");
      if (assassinationAttempt) {
        markClothes(playerId, ["clothes_damaged"]);
        if (sourcePlayerId && !isWerewolfTargeting) markClothes(sourcePlayerId, ["clothes_bloodied"]);
        if (isWerewolfTargeting) {
          for (const [actorId, role] of Object.entries(abilityRoleAssignments)) {
            if (role === "v06" && !permanentlyDead.has(actorId) && !isPlayerActingPoisoned(actorId)
              && !playerEffects[actorId]?.has("host") && !playerEffects[actorId]?.has("burned")
              && !playerEffects[actorId]?.has("cursed")) markClothes(actorId, ["clothes_bloodied"]);
          }
        }
      }
      if (isWerewolfTargeting) {
        setNightTargetedPlayerIds((prev) => { const next = new Set(prev); next.add(playerId); return next; });
      }

      // Check immunities
      if (hasImmunity(playerId, isWerewolfTargeting ? "e01" : source)) {
        // Immunity_onetime: consume it
        const effects = playerEffects[playerId] || new Set();
        if (effects.has("immunity_onetime")) {
          toggleEffect(playerId, "immunity_onetime");
          toast.info(format(getToast("infoUsedOnetime", (room?.language as Language) || "pt"), { name: players.find(p => p.id === playerId)?.name || "" }));
        } else {
          toast.warning(format(getToast("warnImmune", (room?.language as Language) || "pt"), { name: players.find(p => p.id === playerId)?.name || "" }));
        }
        return;
      }

      // Check RedHood werewolf immunity
      if (isWerewolfTargeting) {
        const redHoodId = Object.entries(effectiveRoleAssignments).find(([, r]) => r === "v08b")?.[0];
        if (redHoodId === playerId) {
          const hunterAlive = Object.entries(effectiveRoleAssignments).some(([pid, r]) => r === "v08" && !permanentlyDead.has(pid));
          const redHoodPoisoned = isPlayerPoisoned(playerId);
          if (hunterAlive && !redHoodPoisoned) {
            toast.warning(getToast("warnLittleRedImmune", (room?.language as Language) || "pt"));
            return;
          }
        }
      }

      if (abilityRoleAssignments[playerId] === "e02" && isPlayerPoisoned(playerId)) {
        toast.warning(getToast("warnWitchPoisonedImmune", (room?.language as Language) || "pt"));
        return;
      }

      if (assassinationAttempt) markClothes(playerId, ["clothes_bloodied"]);

      setPlayerStatuses((prev) => ({ ...prev, [playerId]: "dead-this-night" }));
      setKillSources((prev) => ({ ...prev, [playerId]: source }));
      // Preserve the attack kind even if a Werewolf copy later changes powers.
      setWerewolfDeathFlags((prev) => ({ ...prev, [playerId]: isWerewolfTargeting }));
      setKillSourcePlayerIds((prev) => {
        const next = { ...prev };
        if (sourcePlayerId) next[playerId] = sourcePlayerId;
        else delete next[playerId];
        return next;
      });

      // RustedKnight Enferrujado mechanic: apply Tetanus (deferred death) instead of instant kill
      if (abilityRoleAssignments[playerId] === RUSTED_KNIGHT_ROLE && _source !== "rustedKnight-linked") {
        const isRustedKnightPoisoned = isPlayerActingPoisoned(playerId);
        if (isRustedKnightPoisoned) {
          const nonWWAlive = players.filter(
            (p) => p.id !== playerId && !permanentlyDead.has(p.id) && !WEREWOLF_ROLES.includes(abilityRoleAssignments[p.id]) && playerStatuses[p.id] !== "dead-this-night"
          );
          if (nonWWAlive.length > 0) {
            const victim = nonWWAlive[Math.floor(Math.random() * nonWWAlive.length)];
            setPlayerEffects((prev) => {
              const cur = new Set(prev[victim.id] || []);
              cur.add("tetanus");
              return { ...prev, [victim.id]: cur };
            });
            setRustedKnightLinkedDeath(victim.id);
            setTetanusSourcePlayerIds((prev) => ({ ...prev, [victim.id]: playerId }));
            toast.info(format(getToast("infoKnightPoisoned", (room?.language as Language) || "pt"), { name: victim.name }));
          }
        } else {
          const closestWW = findClosestWerewolf(playerId);
          if (closestWW) {
            setPlayerEffects((prev) => {
              const cur = new Set(prev[closestWW.id] || []);
              cur.add("tetanus");
              return { ...prev, [closestWW.id]: cur };
            });
            setRustedKnightLinkedDeath(closestWW.id);
            setTetanusSourcePlayerIds((prev) => ({ ...prev, [closestWW.id]: playerId }));
            toast.info(format(getToast("infoKnightDied", (room?.language as Language) || "pt"), { name: closestWW.name }));
          }
        }
      }
    } else if (newStatus === "dead") {
      setPlayerStatuses((prev) => ({ ...prev, [playerId]: "dead" }));
      setPermanentlyDead((prev) => { const next = new Set(prev); next.add(playerId); return next; });
      setPlayers((prev) => prev.map((player) => player.id === playerId ? { ...player, is_alive: false } : player));
      const a05Id = Object.entries(roleAssignments).find(([, role]) => role === "a05")?.[0];
      if (a05Id && a05Id !== playerId && poisonedPlayerId !== a05Id && playerEffects[playerId]?.has("dug_up")) {
        markClothes(a05Id, ["clothes_stained"]);
        const targetRole = roleAssignments[playerId];
        if (targetRole) {
          setRoleAssignments((prev) => ({ ...prev, [a05Id]: targetRole, [playerId]: "a05" }));
          setPlayers((prev) => prev.map((player) => {
            if (player.id === a05Id) return { ...player, character: targetRole };
            if (player.id === playerId) return { ...player, character: "a05" };
            return player;
          }));
          setPlayerEffects((prev) => {
            const cur = new Set(prev[playerId] || []);
            cur.delete("dug_up");
            return { ...prev, [playerId]: cur };
          });
          if (targetRole === "e03") setShamanCharges(0);
          if (targetRole === "v10") setParanoidCharges(0);
          if (targetRole === "v18") setAngelCharges(0);
          if (targetRole === "m01") setBigBadWolfCharges(0);
          if (targetRole === "s01") setCupidCharges(0);
          if (targetRole === "m02") setWerewolfSeerUsed(false);
          if (targetRole === "m03") setVampireWolfUsed(false);
          if (targetRole === "v04") setFoxDisabled(false);
          if (targetRole === "v23") setSpiderDayChangeUsed(false);
          if (targetRole === "m07") setMotherCurseChangeUsed(false);
          Promise.all([
            supabase.from("players").update({ character: targetRole }).eq("id", a05Id),
            supabase.from("players").update({ character: "a05" }).eq("id", playerId),
          ]).then(() => broadcastPlayerSync([a05Id, playerId]));
          toast.success(getToast("okGraveRobber", (room?.language as Language) || "pt"));
        }
      }
      void supabase.from("players").update({ is_alive: false }).eq("id", playerId).then(() => {
        broadcastPlayerSync([playerId]);
      });
    } else if (newStatus === "alive") {
      if (sourcePlayerId && (abilityRoleAssignments[sourcePlayerId] === "v18" || abilityRoleAssignments[sourcePlayerId] === "a05")) {
        markClothes(sourcePlayerId, ["clothes_stained"]);
      }
      const revivingExiledTraveller = players.some((player) => (
        player.id === playerId && player.is_traveller && player.traveller_state === "exiled"
      ));
      setWerewolfDeathFlags((prev) => ({ ...prev, [playerId]: false }));
      if (sourcePlayerId) pendingGameActionLogSourcesRef.current.set(`resurrect:${playerId}`, sourcePlayerId);
      setPlayerStatuses((prev) => ({ ...prev, [playerId]: "alive" }));
      setKillSourcePlayerIds((prev) => {
        if (!(playerId in prev)) return prev;
        const next = { ...prev };
        delete next[playerId];
        return next;
      });
      setPermanentlyDead((prev) => { const next = new Set(prev); next.delete(playerId); return next; });
      setPlayers((prev) => prev.map((player) => player.id === playerId
        ? { ...player, is_alive: true, ...(revivingExiledTraveller ? { traveller_state: "placed" as const } : {}) }
        : player));
      void supabase.from("players").update({
        is_alive: true,
        ...(revivingExiledTraveller ? { traveller_state: "placed" } : {}),
      }).eq("id", playerId).then(() => {
        broadcastPlayerSync([playerId]);
      });

      if (playerId === actorIdolPlayerId && effectiveActorCopiedRole) {
        setActorCopiedRole(null);
        setActorCopyNoticeNight(null);
        setActorPowerState({ ...EMPTY_ACTOR_POWER_STATE });
        syncActorCharacter(null);
      }
      if (playerId === boneCollectorCopiedPlayerId && boneCollectorPlayerId) {
        setBoneCollectorCopiedRole(null);
        setBoneCollectorCopiedPlayerId(null);
        setBoneCollectorCopyExpiresAfterNight(null);
        setBoneCollectorPowerState({ ...EMPTY_ACTOR_POWER_STATE });
        setDogWolfStates((previous) => {
          if (!previous[boneCollectorPlayerId]) return previous;
          const next = { ...previous };
          delete next[boneCollectorPlayerId];
          return next;
        });
        setUsedTravellerPowerIds((previous) => {
          const next = new Set(previous);
          next.delete(boneCollectorPlayerId);
          return next;
        });
      }

      setDogWolfStates((previous) => {
        let changed = false;
        const next = Object.fromEntries(Object.entries(previous).map(([dogPlayerId, state]) => {
          if (state.actorIdolPlayerId !== playerId || !state.independentRole) return [dogPlayerId, state];
          changed = true;
          return [dogPlayerId, {
            ...state,
            actorCopiedRole: null,
            independentRole: null,
            objectiveRoleOverride: null,
            powerState: { ...EMPTY_ACTOR_POWER_STATE },
          }];
        })) as DogWolfStates;
        return changed ? next : previous;
      });

      // RustedKnight resurrection does NOT remove Tetanus from the linked victim (by design).
      if (abilityRoleAssignments[playerId] === RUSTED_KNIGHT_ROLE && rustedKnightLinkedDeath) {
        setRustedKnightLinkedDeath(null);
      }
    }
  }, [
    actorIdolPlayerId,
    boneCollectorCopiedPlayerId,
    boneCollectorPlayerId,
    abilityRoleAssignments,
    broadcastPlayerSync,
    effectiveActorCopiedRole,
    rustedKnightLinkedDeath,
    effectiveRoleAssignments,
    findClosestWerewolf,
    hasImmunity,
    isWerewolfAttackSource,
    markClothes,
    permanentlyDead,
    playerEffects,
    playerStatuses,
    players,
    isPlayerPoisoned,
    isPlayerActingPoisoned,
    poisonedPlayerId,
    roleAssignments,
    room?.language,
    syncActorCharacter,
    toggleEffect,
  ]);

  // A red-X lover immediately causes the other lover to receive a red X unless protected.
  useEffect(() => {
    if (protectedDeaths.savedPlayerIds.length > 0) return;
    const loverIds = Object.entries(playerEffects)
      .filter(([, effects]) => effects.has("lover"))
      .map(([playerId]) => playerId);
    if (!loverIds.some((playerId) => playerStatuses[playerId] === "dead-this-night")) {
      if (savedLoverSuicideIds.length > 0) setSavedLoverSuicideIds([]);
      return;
    }

    const suicideIds = loverIds.filter((playerId) =>
      !permanentlyDead.has(playerId)
      && playerStatuses[playerId] !== "dead"
      && playerStatuses[playerId] !== "dead-this-night"
      && !savedLoverSuicideIds.includes(playerId)
      && !hasImmunity(playerId, "s01-suicide")
    );
    if (suicideIds.length === 0) return;

    setPlayerStatuses((prev) => {
      const next = { ...prev };
      suicideIds.forEach((playerId) => { next[playerId] = "dead-this-night"; });
      return next;
    });
    setKillSources((prev) => {
      const next = { ...prev };
      suicideIds.forEach((playerId) => { next[playerId] = "s01-suicide"; });
      return next;
    });
  }, [hasImmunity, permanentlyDead, playerEffects, playerStatuses, protectedDeaths, savedLoverSuicideIds]);

  // Executed handler (during tribunal). Big Bad Wolf is always executable when Red Hood is in game.
  const handleExecute = useCallback((playerId: string) => {
    const role = abilityRoleAssignments[playerId];
    const redHoodInGame = Object.values(abilityRoleAssignments).some((r) => r === "v08b");
    const bypassImmunity = role === "m01" && redHoodInGame;
    if (!bypassImmunity && playerEffects[playerId]?.has("immunity_execution")) return;
    if (!bypassImmunity && hasImmunity(playerId, "executado")) return;
    setPlayerStatuses((prev) => ({ ...prev, [playerId]: "dead-this-night" }));
    setKillSources((prev) => ({ ...prev, [playerId]: "executado" }));
    setDayKilledPlayerIds((prev) => (prev.includes(playerId) ? prev : [...prev, playerId]));
    toast.info(format(getToast("infoExecuted", (room?.language as Language) || "pt"), { name: players.find(p => p.id === playerId)?.name || "" }));
    // RustedKnight Enferrujado: any death (including execution) triggers Tetanus on closest werewolf.
    if (role === RUSTED_KNIGHT_ROLE) {
      const isRustedKnightPoisoned = isPlayerActingPoisoned(playerId);
      if (!isRustedKnightPoisoned) {
        const closestWW = findClosestWerewolf(playerId);
        if (closestWW) {
          setPlayerEffects((prev) => {
            const cur = new Set(prev[closestWW.id] || []);
            cur.add("tetanus");
            return { ...prev, [closestWW.id]: cur };
          });
          setRustedKnightLinkedDeath(closestWW.id);
          setTetanusSourcePlayerIds((prev) => ({ ...prev, [closestWW.id]: playerId }));
          toast.info(format(getToast("infoKnightExecuted", (room?.language as Language) || "pt"), { name: closestWW.name }));
        }
      }
    }
    setListPopoverId(null);
  }, [abilityRoleAssignments, players, playerEffects, hasImmunity, isPlayerActingPoisoned, findClosestWerewolf, room?.language]);

  const handleExile = useCallback((playerId: string) => {
    const traveller = players.find((player) => player.id === playerId && player.is_traveller);
    if (!traveller) return;
    handlePlayerStatusChange(playerId, "dead", "exile");
    setPlayers((current) => current.map((player) => player.id === playerId
      ? { ...player, traveller_state: "exiled" }
      : player));
    void supabase.from("players").update({ traveller_state: "exiled" }).eq("id", playerId);
    toast.info(format(getTranslation((room?.language as Language) || "pt").ui.travellers.infoExiled, { name: traveller.name }));
    setListPopoverId(null);
  }, [handlePlayerStatusChange, players, room?.language]);

  const handleSetIllusion = useCallback((playerId: string, sourcePlayerId?: string | null) => {
    const sourceKey = sourcePlayerId ?? "manual";
    setIllusionTargetsBySource((previous) => {
      const next = { ...previous };
      if (!sourcePlayerId && Object.values(previous).includes(playerId)) {
        Object.entries(next).forEach(([source, target]) => {
          if (target === playerId) delete next[source];
        });
        return next;
      }
      if (previous[sourceKey] === playerId) delete next[sourceKey];
      else next[sourceKey] = playerId;
      return next;
    });
    if (!illusionPlayerIds.has(playerId) && sourcePlayerId) {
      pendingGameActionLogSourcesRef.current.set(`illusion:${playerId}`, sourcePlayerId);
    }
  }, [illusionPlayerIds]);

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
    if (status === "dead-this-night") {
      handlePlayerStatusChange(targetPlayerId, "alive", undefined, sourcePlayerId);
      if (sourceIsMimeShaman) {
        // The Mime can copy fully spent limited-use powers; do not consume uses.
      } else if (sourcePlayerId && independentPowerState) {
        handleIndependentPowerStateChange(sourcePlayerId, {
          ...independentPowerState,
          shamanCharges: Math.min(independentPowerState.shamanCharges + 1, 2),
        });
      } else {
        setShamanCharges((c) => Math.min(c + 1, 2));
      }
      toast.success(getToast("okShamanResurrected", (room?.language as Language) || "pt"));
    } else {
      toast.error(getToast("errShamanDragOnlyDead", (room?.language as Language) || "pt"));
    }
  }, [getStoredDogWolfFallbackState, shamanCharges, handleIndependentPowerStateChange, handlePlayerStatusChange, independentPowerStates, isPlayerActingPoisoned, mimeMechanicalRole, mimePlayerId, playerStatuses, room?.language]);

  const endNight = async () => {
    phone.close();
    const newPermanentlyDead = new Set(permanentlyDead);
    const newStatuses = { ...protectedDeaths.statuses };
    const newlyDead: string[] = [];

    // Irmãos survival check (l04)
    const irmaoPlayerIds = Object.entries(effectiveRoleAssignments)
      .filter(([, r]) => r === "l04")
      .map(([pid]) => pid);
    if (irmaoPlayerIds.length >= 2) {
      const aliveIrmaos = irmaoPlayerIds.filter(pid => !newPermanentlyDead.has(pid) && newStatuses[pid] !== "dead-this-night");
      const deadThisNightIrmaos = irmaoPlayerIds.filter(pid => newStatuses[pid] === "dead-this-night");
      const someIrmaoPoisoned = irmaoPlayerIds.some(isPlayerPoisoned);
      if (aliveIrmaos.length >= 2 && deadThisNightIrmaos.length > 0 && !someIrmaoPoisoned) {
        for (const pid of deadThisNightIrmaos) {
          newStatuses[pid] = "alive";
          toast.info(format(getToast("infoBrothersSaved", (room?.language as Language) || "pt"), { name: players.find(p => p.id === pid)?.name || "" }));
        }
      }
    }

    // Tetanus is no longer resolved here — moved to startTribunal (red X like Paranoid),
    // so it perma-dies at "Próxima Noite" via the normal dead-this-night → perma flow.
    const newKillSources: Record<string, string> = { ...protectedDeaths.killSources };
    const newEffectsForTetanus = { ...protectedDeaths.effects };
    setKillSourcePlayerIds(protectedDeaths.killSourcePlayerIds);

    // Flush the lover chain synchronously too, so a quick End Night click cannot skip it.
    const loverIds = Object.entries(playerEffects)
      .filter(([, effects]) => effects.has("lover"))
      .map(([playerId]) => playerId);
    if (loverIds.some((playerId) => newStatuses[playerId] === "dead-this-night")) {
      for (const playerId of loverIds) {
        if (newPermanentlyDead.has(playerId)) continue;
        if (newStatuses[playerId] === "dead" || newStatuses[playerId] === "dead-this-night") continue;
        if (savedLoverSuicideIds.includes(playerId) || protectedDeaths.savedSuicidePlayerIds.includes(playerId)) continue;
        if (hasAttackImmunity(protectedDeaths.effects[playerId] ?? new Set(), false)) continue;
        newStatuses[playerId] = "dead-this-night";
        newKillSources[playerId] = "s01-suicide";
      }
    }
    setKillSources(newKillSources);

    const currentDeadThisNight = Object.entries(newStatuses)
      .filter(([, status]) => status === "dead-this-night")
      .map(([pid]) => pid);
    setCubSecondHunt(currentDeadThisNight.some(id => abilityRoleAssignments[id] === "m08"));
    setLastNightDeadPlayerIds(currentDeadThisNight);
    setAstronomerBlocksWerewolvesTonight(currentDeadThisNight.some((pid) => (
      abilityRoleAssignments[pid] === "l05" && !isPlayerActingPoisoned(pid)
    )));

    Object.entries(newStatuses).forEach(([pid, status]) => {
      if (status === "dead-this-night") {
        newPermanentlyDead.add(pid);
        newStatuses[pid] = "dead";
        newlyDead.push(pid);
      }
    });

    const hasVintnerImmunityTarget = (playerId: string) => Object.entries(sourcedEffectTargets)
      .some(([sourcePlayerId, targets]) => (
        abilityRoleAssignments[sourcePlayerId] === "v24"
        && targets.immunity_full === playerId
      ));

    // Resolve temporary night markers on day start (Terminar Noite).
    const newEffects = { ...newEffectsForTetanus };
    for (const [pid, effects] of Object.entries(newEffects)) {
      const cleaned = new Set(effects);
      // The Boy has now received tonight's answer. Preserve a history marker
      // so this player cannot be brought to Tribunal by the Boy again.
      if (cleaned.has("accused_next")) {
        cleaned.delete("accused_next");
        cleaned.add("accused");
      }
      if (cleaned.has("accused_next_dog")) {
        cleaned.delete("accused_next_dog");
        cleaned.add("accused_dog");
      }
      cleaned.delete("acquitted");
      // 'caught' is a per-night marker — clear at night end
      cleaned.delete("caught");
      cleaned.delete("caught_dog");
      cleaned.delete("alert");
      const dogSaviourTargeted = Object.values(dogWolfStates)
        .some((state) => state.powerState.saviourLastTarget === pid);
      if ((saviourLastTarget === pid || actorPowerState.saviourLastTarget === pid || mimePowerState.saviourLastTarget === pid || dogSaviourTargeted) && !hasVintnerImmunityTarget(pid)) {
        cleaned.delete("immunity_full");
      }
      newEffects[pid] = cleaned;
    }
    setSaviourLastTarget(null);
    setActorPowerState((state) => ({ ...state, saviourLastTarget: null }));
    setDogWolfStates((previous) => Object.fromEntries(Object.entries(previous).map(([playerId, state]) => [
      playerId,
      { ...state, powerState: { ...state.powerState, saviourLastTarget: null } },
    ])));

    // Burned werewolf victims die (red X), also covering werewolf_turned victims and respecting immunities.
    // If immune, the wolf survives and the burned effect is removed.
    for (const [pid, effects] of Object.entries(newEffects)) {
      const isWolf = WEREWOLF_ROLES.includes(objectiveRoleAssignments[pid]) || effects.has("werewolf_turned");
      if (!effects.has("burned") || !isWolf) continue;
      if (newPermanentlyDead.has(pid)) continue;
      if (effects.has("immunity_full") || effects.has("immunity_cupid") || effects.has("immunity_onetime") || effects.has("immunity_werewolf")) {
        const cleaned = new Set(effects);
        cleaned.delete("burned");
        newEffects[pid] = cleaned;
        continue;
      }
      if (newStatuses[pid] !== "dead" && newStatuses[pid] !== "dead-this-night") {
        newPermanentlyDead.add(pid);
        newStatuses[pid] = "dead";
        if (!newlyDead.includes(pid)) newlyDead.push(pid);
        toast.info(format(getToast("infoBornFireWolf", (room?.language as Language) || "pt"), { name: players.find(p => p.id === pid)?.name || "" }));
      }
    }

    // Track prophecy perma-deaths for +1 night persistence
    setProphecyDeadAtNight((prev) => {
      const next = { ...prev };
      for (const pid of newlyDead) {
        if (newEffects[pid]?.has("prophecy")) {
          next[pid] = nightNumber;
        }
      }
      return next;
    });

    // Inimigo: remove from perma-dead players
    for (const pid of newlyDead) {
      const eff = newEffects[pid];
      if (eff?.has("enemy")) {
        const cleaned = new Set(eff);
        cleaned.delete("enemy");
        newEffects[pid] = cleaned;
      }
    }

    const a05Id = Object.entries(roleAssignments).find(([, role]) => role === "a05")?.[0];
    const dugUpDeathId = newlyDead.find((pid) => pid !== a05Id && newEffects[pid]?.has("dug_up"));
    const characterUpdates: Array<PromiseLike<unknown>> = [];
    if (a05Id && dugUpDeathId && poisonedPlayerId !== a05Id) {
      const targetRole = roleAssignments[dugUpDeathId];
      if (targetRole) {
        const swappedAssignments = { ...roleAssignments, [a05Id]: targetRole, [dugUpDeathId]: "a05" as RoleId };
        setRoleAssignments(swappedAssignments);
        setPlayers((prev) => prev.map((player) => {
          if (player.id === a05Id) return { ...player, character: targetRole };
          if (player.id === dugUpDeathId) return { ...player, character: "a05" };
          return player;
        }));
        characterUpdates.push(
          supabase.from("players").update({ character: targetRole }).eq("id", a05Id),
          supabase.from("players").update({ character: "a05" }).eq("id", dugUpDeathId),
        );
        resetUsesForRoleId(targetRole);
        toast.success(getToast("okGraveRobber", (room?.language as Language) || "pt"));
      }
    }

    const mimeGraveTargetId = mimePlayerId && mimeMechanicalRole === "a05" && !isPlayerActingPoisoned(mimePlayerId)
      ? sourcedEffectTargets[mimePlayerId]?.dug_up_mime
      : null;
    const mimeGraveSwapTargetId = mimeGraveTargetId
      && newlyDead.includes(mimeGraveTargetId)
      && newEffects[mimeGraveTargetId]?.has("dug_up_mime")
      ? mimeGraveTargetId
      : null;
    if (mimePlayerId && mimeGraveSwapTargetId) {
      const targetRole = roleAssignments[mimeGraveSwapTargetId];
      if (targetRole) {
        setRoleAssignments((previous) => ({
          ...previous,
          [mimePlayerId]: targetRole,
          [mimeGraveSwapTargetId]: "a03",
        }));
        setPlayers((previous) => previous.map((player) => {
          if (player.id === mimePlayerId) return { ...player, character: targetRole };
          if (player.id === mimeGraveSwapTargetId) return { ...player, character: "a03" };
          return player;
        }));
        characterUpdates.push(
          supabase.from("players").update({ character: targetRole }).eq("id", mimePlayerId),
          supabase.from("players").update({ character: "a03" }).eq("id", mimeGraveSwapTargetId),
        );
        resetUsesForRoleId(targetRole);
        const effects = new Set(newEffects[mimeGraveSwapTargetId] || []);
        effects.delete("dug_up_mime");
        newEffects[mimeGraveSwapTargetId] = effects;
        toast.success(getToast("okGraveRobber", (room?.language as Language) || "pt"));
      }
    }

    const dogGraveSwaps: Array<{ dogPlayerId: string; targetPlayerId: string; targetRole: RoleId }> = [];
    const claimedDogGraveTargets = new Set<string>();
    for (const [dogPlayerId] of Object.entries(dogWolfStates)) {
      if (abilityRoleAssignments[dogPlayerId] !== "a05" || isPlayerActingPoisoned(dogPlayerId)) continue;
      const sourcedTargetPlayerId = sourcedEffectTargets[dogPlayerId]?.dug_up_dog;
      const targetPlayerId = sourcedTargetPlayerId
        && newlyDead.includes(sourcedTargetPlayerId)
        && newEffects[sourcedTargetPlayerId]?.has("dug_up_dog")
        ? sourcedTargetPlayerId
        : null;
      const targetRole = targetPlayerId ? roleAssignments[targetPlayerId] : null;
      if (!targetPlayerId || !targetRole || claimedDogGraveTargets.has(targetPlayerId)) continue;
      claimedDogGraveTargets.add(targetPlayerId);
      dogGraveSwaps.push({ dogPlayerId, targetPlayerId, targetRole });
    }
    for (const { dogPlayerId, targetPlayerId, targetRole } of dogGraveSwaps) {
      pendingRoleChangeSourcesRef.current.set(targetPlayerId, { sourcePlayerId: dogPlayerId, sourceRole: "a02" });
      if (dogPlayerId === actorPlayerId && effectiveActorCopiedRole === "a02") {
        pendingActorCopyLogRef.current = targetRole;
        setActorCopiedRole(targetRole);
        setActorCopyNoticeNight(null);
        syncActorCharacter(targetRole);
        setRoleAssignments((previous) => ({ ...previous, [targetPlayerId]: "a02" }));
        setPlayers((previous) => previous.map((player) => (
          player.id === targetPlayerId ? { ...player, character: "a02" } : player
        )));
        characterUpdates.push(
          supabase.from("players").update({ character: "a02" }).eq("id", targetPlayerId),
        );
      } else {
        pendingRoleChangeSourcesRef.current.set(dogPlayerId, { sourcePlayerId: dogPlayerId, sourceRole: "a02" });
        setRoleAssignments((previous) => ({
          ...previous,
          [dogPlayerId]: targetRole,
          [targetPlayerId]: "a02",
        }));
        setPlayers((previous) => previous.map((player) => {
          if (player.id === dogPlayerId) return { ...player, character: targetRole };
          if (player.id === targetPlayerId) return { ...player, character: "a02" };
          return player;
        }));
        characterUpdates.push(
          supabase.from("players").update({ character: targetRole }).eq("id", dogPlayerId),
          supabase.from("players").update({ character: "a02" }).eq("id", targetPlayerId),
        );
      }
      setDogWolfStates((previous) => {
        const next = { ...previous };
        delete next[dogPlayerId];
        next[targetPlayerId] = createDogWolfState();
        return next;
      });
      const effects = new Set(newEffects[targetPlayerId] || []);
      effects.delete("dug_up_dog");
      newEffects[targetPlayerId] = effects;
    }

    // Temporary night markers and Cupid protection end at dawn.
    for (const [pid, effects] of Object.entries(newEffects)) {
      if (effects.has("dug_up") || effects.has("dug_up_dog") || effects.has("dug_up_mime") || effects.has("immunity_cupid")) {
        const cleaned = new Set(effects);
        cleaned.delete("dug_up");
        cleaned.delete("dug_up_dog");
        cleaned.delete("dug_up_mime");
        cleaned.delete("immunity_cupid");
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
    setSourcedEffectTargets((previous) => Object.fromEntries(Object.entries(previous).map(([sourcePlayerId, targets]) => {
      const nextTargets = { ...targets };
      delete nextTargets.dug_up;
      delete nextTargets.dug_up_dog;
      delete nextTargets.dug_up_mime;
      return [sourcePlayerId, nextTargets];
    })));
    setSpiderCaughtBySource({});

    const dueMimeWitchPoisonAtDawn = !!mimePlayerId
      && !!mimeWitchPoison
      && mimeWitchPoison.nightNumber < nightNumber;
    setPoisonTargetsBySource((previous) => {
      let changed = false;
      const next = { ...previous };
      for (const [sourcePlayerId, targetPlayerId] of Object.entries(previous)) {
        if (sourcePlayerId === "manual") continue;
        const isDueMimeWitchPoison = sourcePlayerId === mimePlayerId
          && dueMimeWitchPoisonAtDawn
          && mimeWitchPoison?.targetPlayerId === targetPlayerId;
        const ownerPlayerId = dogWolfStates[sourcePlayerId]?.ownerPlayerId;
        const sourceInactive = permanentlyDead.has(sourcePlayerId)
          || (!!ownerPlayerId && permanentlyDead.has(ownerPlayerId));
        const sourceRole = isDueMimeWitchPoison
          ? "a03"
          : ownerPlayerId
          ? effectiveRoleAssignments[ownerPlayerId]
          : abilityRoleAssignments[sourcePlayerId];
        if (isDueMimeWitchPoison || (sourceInactive && !!sourceRole)) {
          delete next[sourcePlayerId];
          changed = true;
        }
      }
      return changed ? next : previous;
    });
    if (dueMimeWitchPoisonAtDawn) setMimeWitchPoison(null);

    setPermanentlyDead(newPermanentlyDead);
    setPlayerStatuses(newStatuses);
    setSavedLoverSuicideIds([]);
    setNightTargetedPlayerIds(new Set());
    setRustedKnightLinkedDeath(null);
    setFortuneTellerFakeMap(null);
    setWerewolfSeerRevealedVictim(null);
    setParanoidKillName(null);
    setMimeCopiedRole(null);
    setMimeMechanicalRole(null);
    setMimeCornerRole(null);
    setMimePowerState({ ...EMPTY_ACTOR_POWER_STATE });
    setMimeRevealOpen(false);
    setMimeRevealCards([]);

    if (newlyDead.length > 0) {
      await Promise.all(
        newlyDead.map((pid) =>
          supabase.from("players").update({ is_alive: false }).eq("id", pid)
        )
      );
      broadcastPlayerSync(newlyDead);
    }
    if (characterUpdates.length > 0) {
      await Promise.all(characterUpdates);
    }
    if (newlyDead.length > 0 || dugUpDeathId || mimeGraveSwapTargetId || dogGraveSwaps.length > 0) {
      broadcastPlayerSync([...new Set([
        ...newlyDead,
        ...(dugUpDeathId && a05Id ? [dugUpDeathId, a05Id] : []),
        ...(mimeGraveSwapTargetId && mimePlayerId ? [mimeGraveSwapTargetId, mimePlayerId] : []),
        ...dogGraveSwaps.flatMap(({ dogPlayerId, targetPlayerId }) => [dogPlayerId, targetPlayerId]),
      ])]);
    }

    // Check Criança Selvagem → Pai Adotivo died
    const criancaId = Object.entries(effectiveRoleAssignments).find(([, r]) => r === "l02")?.[0];
    if (criancaId && !newPermanentlyDead.has(criancaId)) {
      const paiAdotivoId = Object.entries(newEffects).find(([, e]) => e.has("adoptive_dad"))?.[0];
      if (paiAdotivoId && newPermanentlyDead.has(paiAdotivoId)) {
        // Transform Wild Child into Werewolf
        if (criancaId === actorPlayerId) {
          setActorCopiedRole("e01");
          syncActorCharacter("e01");
        } else {
          setRoleAssignments((prev) => ({ ...prev, [criancaId]: "e01" }));
          await supabase.from("players").update({ character: "e01" }).eq("id", criancaId);
        }
        broadcastPlayerSync([criancaId]);
        toast.info(getToast("infoAdoptiveDadDied", (room?.language as Language) || "pt"));
      }
    }

    if (nightNumber >= 2) {
      const unownedDogPlayerIds = dogWolfPlayerIds.filter((dogPlayerId) => (
        !newPermanentlyDead.has(dogPlayerId)
        && !dogWolfStates[dogPlayerId]?.ownerPlayerId
      ));
      for (const dogPlayerId of unownedDogPlayerIds) {
        if (dogPlayerId === actorPlayerId && effectiveActorCopiedRole === "a02") {
          pendingActorDogFallbackLogRef.current = dogPlayerId;
          setActorCopiedRole("e01");
          setActorCopyNoticeNight(null);
          syncActorCharacter("e01");
        } else if (roleAssignments[dogPlayerId] === "a02") {
          pendingRoleChangeSourcesRef.current.set(dogPlayerId, {
            sourcePlayerId: dogPlayerId,
            sourceRole: "a02",
          });
          setRoleAssignments((previous) => ({ ...previous, [dogPlayerId]: "e01" }));
          setPlayers((previous) => previous.map((player) => (
            player.id === dogPlayerId ? { ...player, character: "e01" } : player
          )));
          await supabase.from("players").update({ character: "e01" }).eq("id", dogPlayerId);
          broadcastPlayerSync([dogPlayerId]);
        }
      }
    }

    toast.success(format(getToast("okNightEnded", (room?.language as Language) || "pt"), { n: nightNumber }));
    if (boneCollectorCopyExpiresAfterNight === nightNumber) {
      setBoneCollectorCopiedRole(null);
      setBoneCollectorCopiedPlayerId(null);
      setBoneCollectorCopyExpiresAfterNight(null);
      setBoneCollectorPowerState({ ...EMPTY_ACTOR_POWER_STATE });
      if (boneCollectorPlayerId) {
        setDogWolfStates((previous) => {
          if (!previous[boneCollectorPlayerId]) return previous;
          const next = { ...previous };
          delete next[boneCollectorPlayerId];
          return next;
        });
      }
    }
    setCompletedScriptLineKeys(new Set());
    setCompletedScriptLineActors({});
    setUsedNightPowerKeys(new Set());
    setScriptActionLineKeys(new Set());
    setColossusUsedPlayerIds(new Set());
    setColossusNightSeed(Math.random());
    setPackHuntTargets([]);
    setWerewolfDeathFlags({});
    setScriptAutoComplete({ role: null, sourcePlayerIds: [], version: 0 });
    setGameCyclePhase("day");
    setDayPhase("day");
  };

  const startTribunal = () => {
    // Tetanus resolution: any player still tagged with 'tetanus' gets a red X
    // (dead-this-night, source 'v07'), like Paranoid. They perma-die at "Próxima Noite".
    const tetanusTargetIds = Object.entries(playerEffects)
      .filter(([, effects]) => effects.has("tetanus"))
      .map(([playerId]) => playerId);
    setTetanusSourcePlayerIds((prev) => {
      const next = { ...prev };
      tetanusTargetIds.forEach((playerId) => delete next[playerId]);
      return next;
    });
    setPlayerStatuses((prevStatuses) => {
      const nextStatuses = { ...prevStatuses };
      const nextKillSources = { ...killSources };
      const nextKillSourcePlayerIds = { ...killSourcePlayerIds };
      const nextEffects = { ...playerEffects };
      let any = false;
      for (const [pid, effs] of Object.entries(playerEffects)) {
        if (!effs.has("tetanus")) continue;
        if (permanentlyDead.has(pid)) continue;
        if (nextStatuses[pid] === "dead" || nextStatuses[pid] === "dead-this-night") continue;
        // Full immunity blocks tetanus death
        if (effs.has("immunity_full")) {
          const cleaned = new Set(effs);
          cleaned.delete("tetanus");
          nextEffects[pid] = cleaned;
          any = true;
          continue;
        }
        nextStatuses[pid] = "dead-this-night";
        nextKillSources[pid] = "v07";
        const sourcePlayerId = tetanusSourcePlayerIds[pid];
        if (sourcePlayerId) nextKillSourcePlayerIds[pid] = sourcePlayerId;
        else delete nextKillSourcePlayerIds[pid];
        const cleaned = new Set(effs);
        cleaned.delete("tetanus");
        nextEffects[pid] = cleaned;
        any = true;
      }
      if (any) {
        setKillSources(nextKillSources);
        setKillSourcePlayerIds(nextKillSourcePlayerIds);
        setPlayerEffects(nextEffects);
      }
      return nextStatuses;
    });
  };

  const startNextNight = async () => {
    phone.close();
    // Make day-killed and red-X players permanently dead
    const newPermanentlyDead = new Set(permanentlyDead);
    const newStatuses = { ...protectedDeaths.statuses };
    setKillSources(protectedDeaths.killSources);
    setKillSourcePlayerIds(protectedDeaths.killSourcePlayerIds);
    const newlyDead: string[] = [];

    // All red X players (from day kills or remaining) become perma-dead
    for (const [pid, status] of Object.entries(newStatuses)) {
      if (status === "dead-this-night") {
        newPermanentlyDead.add(pid);
        newStatuses[pid] = "dead";
        newlyDead.push(pid);
      }
    }
    const astronomerDiedDuringDay = newlyDead.some((pid) => (
      abilityRoleAssignments[pid] === "l05" && !isPlayerActingPoisoned(pid)
    ));
    if (newlyDead.some(id => abilityRoleAssignments[id] === "m08")) setCubSecondHunt(true);
    if (astronomerDiedDuringDay) setAstronomerBlocksWerewolvesTonight(true);

    // Add day killed to lastNightDeadPlayerIds so FortuneTeller sees them
    setLastNightDeadPlayerIds((prev) => [...prev, ...newlyDead.filter(pid => !prev.includes(pid))]);

    if (newlyDead.length > 0) {
      await Promise.all(
        newlyDead.map((pid) =>
          supabase.from("players").update({ is_alive: false }).eq("id", pid)
        )
      );
      setPlayers((prev) => prev.map((player) => newlyDead.includes(player.id) ? { ...player, is_alive: false } : player));
      broadcastPlayerSync(newlyDead);
    }

    setPermanentlyDead(newPermanentlyDead);
    setPlayerStatuses(newStatuses);
    setSavedLoverSuicideIds([]);
    setDayKilledPlayerIds([]);

    let dogStatesForNight = dogWolfStates;
    if (
      actorPlayerId
      && actorIdolPlayerId
      && newPermanentlyDead.has(actorIdolPlayerId)
      && !newPermanentlyDead.has(actorPlayerId)
    ) {
      const copiedRole = roleAssignments[actorIdolPlayerId];
      if (copiedRole && copiedRole !== "a04" && !effectiveActorCopiedRole) {
        if (copiedRole === "a02") {
          const inherited = createInheritedDogWolfState(dogWolfStates[actorIdolPlayerId]);
          const ownerPlayerId = inherited.ownerPlayerId;
          if (ownerPlayerId === actorPlayerId) inherited.actorModeActive = true;
          if (ownerPlayerId && effectiveRoleAssignments[ownerPlayerId] === "l02") {
            inherited.adoptiveDadPlayerId = Object.entries(playerEffects)
              .find(([, effects]) => effects.has("adoptive_dad"))?.[0] ?? null;
          }
          dogStatesForNight = { ...dogStatesForNight, [actorPlayerId]: inherited };
        }
        pendingActorCopyLogRef.current = copiedRole;
        setActorCopiedRole(copiedRole);
        setActorCopyNoticeNight(nightNumber + 1);
        setActorPowerState({ ...EMPTY_ACTOR_POWER_STATE });
        syncActorCharacter(copiedRole);
      }
    }

    const advancedDogStates = { ...dogStatesForNight };
    let dogStateChanged = dogStatesForNight !== dogWolfStates;
    for (const [dogPlayerId, state] of Object.entries(dogStatesForNight)) {
      if (newPermanentlyDead.has(dogPlayerId)) continue;
      const advanced = advanceDogWolfStateForNight(
        state,
        roleAssignments,
        newPermanentlyDead,
        drunkardReplacementRole,
      );
      if (advanced === state) continue;
      advancedDogStates[dogPlayerId] = advanced;
      dogStateChanged = true;
      const toRole = advanced.independentRole;
      if (toRole) pendingDogRoleChangeLogRef.current.push({ dogPlayerId, fromRole: "a02", toRole });
    }
    if (dogStateChanged) setDogWolfStates(advancedDogStates);

    const dayLongImmunityTargetIds = new Set([
      ...mimeDayImmunityTargetIds,
      ...Object.entries(sourcedEffectTargets).flatMap(([sourcePlayerId, targets]) => (
        abilityRoleAssignments[sourcePlayerId] === "v24" && targets.immunity_full
          ? [targets.immunity_full]
          : []
      )),
    ]);

    // At night start, remove m01's disguise immunity, Vintner/Mime day-long immunity,
    // and tribunal-only voting effects.
    // Saviour immunity is cleared at dawn in endNight.
    const newEffects = { ...protectedDeaths.effects };
    for (const targets of Object.values(sourcedEffectTargets)) {
      for (const effect of ["devil_advocate_used", "devil_advocate_used_dog"] as const) {
        const targetPlayerId = targets[effect];
        if (!targetPlayerId) continue;
        const effects = new Set(newEffects[targetPlayerId] ?? []);
        effects.add(effect);
        newEffects[targetPlayerId] = effects;
      }
    }
    for (const [pid, effects] of Object.entries(newEffects)) {
      const cleaned = new Set(effects);
      if (abilityRoleAssignments[pid] === "m01") cleaned.delete("immunity_full");
      if (dayLongImmunityTargetIds.has(pid)) cleaned.delete("immunity_full");
      for (const effect of NIGHT_START_CLEARED_EFFECTS) cleaned.delete(effect);
      cleaned.delete("immunity_execution");
      cleaned.delete("devil_advocate_execution");
      newEffects[pid] = cleaned;
    }
    setSourcedEffectTargets((previous) => {
      let changed = false;
      const next = Object.fromEntries(Object.entries(previous).map(([sourcePlayerId, targets]) => {
        const nextTargets = { ...targets };
        for (const effect of NIGHT_START_CLEARED_EFFECTS) {
          if (nextTargets[effect]) {
            delete nextTargets[effect];
            changed = true;
          }
        }
        for (const effect of ["immunity_execution", "devil_advocate_execution", "devil_advocate_used", "devil_advocate_used_dog"] as const) {
          if (nextTargets[effect]) {
            delete nextTargets[effect];
            changed = true;
          }
        }
        return [sourcePlayerId, nextTargets];
      }));
      return changed ? next : previous;
    });
    setVillageElderLastTarget(null);
    if (dayLongImmunityTargetIds.size > 0) {
      setSourcedEffectTargets((previous) => {
        let changed = false;
        const next = Object.fromEntries(Object.entries(previous).map(([sourcePlayerId, targets]) => {
          const isMimeDayImmunity = sourcePlayerId === mimePlayerId
            && !!targets.immunity_full
            && mimeDayImmunityTargetIds.includes(targets.immunity_full);
          if ((abilityRoleAssignments[sourcePlayerId] !== "v24" && !isMimeDayImmunity) || !targets.immunity_full) {
            return [sourcePlayerId, targets];
          }
          changed = true;
          const nextTargets = { ...targets };
          delete nextTargets.immunity_full;
          return [sourcePlayerId, nextTargets];
        }));
        return changed ? next : previous;
      });
      setMimeDayImmunityTargetIds([]);
    }

    // Track prophecy perma-deaths for +1 night persistence
    setProphecyDeadAtNight((prev) => {
      const next = { ...prev };
      for (const pid of newlyDead) {
        if (newEffects[pid]?.has("prophecy")) {
          next[pid] = nightNumber;
        }
      }
      return next;
    });

    // Inimigo: remove from newly perma-dead
    for (const pid of newlyDead) {
      const eff = newEffects[pid];
      if (eff?.has("enemy")) {
        const cleaned = new Set(eff);
        cleaned.delete("enemy");
        newEffects[pid] = cleaned;
      }
    }

    setPlayerEffects(newEffects);

    setCompletedScriptLineKeys(new Set());
    setCompletedScriptLineActors({});
    setUsedNightPowerKeys(new Set());
    setScriptActionLineKeys(new Set());
    setColossusUsedPlayerIds(new Set());
    setColossusNightSeed(Math.random());
    setPackHuntTargets([]);
    setWerewolfDeathFlags({});
    setScriptAutoComplete({ role: null, sourcePlayerIds: [], version: 0 });
    setGameCyclePhase("night");
    setNightNumber((n) => n + 1);
    setNightTargetedPlayerIds(new Set());
    setRustedKnightLinkedDeath(null);
    setFortuneTellerFakeMap(null);
    setWerewolfSeerRevealedVictim(null);
    setMimeCopiedRole(null);
    setMimeMechanicalRole(null);
    setMimeCornerRole(null);
    setMimePowerState({ ...EMPTY_ACTOR_POWER_STATE });
    setMimeRevealOpen(false);
    setMimeRevealCards([]);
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
    if (source === "soldier" || source === "soldado") return "v09";
    if (isRoleId(source)) return source;
    return null;
  }, []);

  const getPlayerLogSnapshot = useCallback((playerId: string): GameLogPlayerSnapshot | null => {
    const player = players.find((p) => p.id === playerId);
    if (!player) return null;
    const role = roleAssignments[playerId] ?? parsePlayerCharacter(player.character).baseRole;
    return {
      id: playerId,
      name: player.name,
      role,
      status: playerStatuses[playerId] ?? (permanentlyDead.has(playerId) ? "dead" : "alive"),
      permanentlyDead: permanentlyDead.has(playerId),
      poisoned: isPlayerPoisoned(playerId),
      illusion: illusionPlayerIds.has(playerId),
      effects: Array.from(playerEffects[playerId] || []),
    };
  }, [illusionPlayerIds, isPlayerPoisoned, permanentlyDead, playerEffects, playerStatuses, players, roleAssignments]);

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
  }, [dayPhase, gameCyclePhase, nightNumber]);

  const recordTravellerPowerEvent = useCallback((
    role: "t02" | "t03" | "t04" | "t05" | "t06",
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
    setScriptAutoComplete((current) => ({ role, sourcePlayerIds, version: current.version + 1 }));
  }, [gameCyclePhase, getCoupledActionPlayerIds]);

  const recordSpiderCatch = useCallback((targetPlayerId: string, sourcePlayerId: string | null | undefined) => {
    if (!sourcePlayerId || sourcePlayerId === targetPlayerId) return;
    const sourceRole = abilityRoleAssignments[sourcePlayerId];
    if (sourceRole && WEB_IMMUNE_ROLES.includes(sourceRole)) return;
    const targetEffects = playerEffects[targetPlayerId];
    if (!targetEffects?.has("webbed") && !targetEffects?.has("webbed_dog")) return;
    const matchingSpiderIds = Object.entries(sourcedEffectTargets)
      .filter(([, targets]) => targets.webbed === targetPlayerId || targets.webbed_dog === targetPlayerId)
      .map(([spiderPlayerId]) => spiderPlayerId);
    const spiderPlayerIds = matchingSpiderIds.length > 0
      ? matchingSpiderIds
      : Object.entries(abilityRoleAssignments)
        .filter(([, role]) => role === "v23")
        .map(([spiderPlayerId]) => spiderPlayerId);
    setSpiderCaughtBySource((previous) => {
      const next = { ...previous };
      let changed = false;
      for (const spiderPlayerId of spiderPlayerIds) {
        const caughtPlayerIds = next[spiderPlayerId] ?? [];
        if (!caughtPlayerIds.includes(sourcePlayerId)) {
          next[spiderPlayerId] = [...caughtPlayerIds, sourcePlayerId];
          changed = true;
        }
      }
      return changed ? next : previous;
    });
    const caughtEffect: StatusEffect = dogWolfStates[sourcePlayerId] ? "caught_dog" : "caught";
    setPlayerEffects((previous) => {
      const effects = previous[sourcePlayerId] ?? new Set<StatusEffect>();
      if (effects.has(caughtEffect)) return previous;
      return { ...previous, [sourcePlayerId]: new Set([...effects, caughtEffect]) };
    });
  }, [abilityRoleAssignments, dogWolfStates, playerEffects, sourcedEffectTargets]);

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
  }, [gameCyclePhase, getRolePlayerId, nightNumber]);

  const toggleTravellerPowerUsed = useCallback((playerId: string) => {
    setUsedTravellerPowerIds((previous) => {
      const next = new Set(previous);
      if (next.has(playerId)) next.delete(playerId);
      else next.add(playerId);
      return next;
    });
  }, []);

  const toggleBureaucratUse = useCallback((playerId: string, index: number) => {
    const current = bureaucratUsesByPlayer[playerId] ?? 0;
    const nextUses = current > index ? index : index + 1;
    setBureaucratUsesByPlayer((previous) => {
      return { ...previous, [playerId]: nextUses };
    });
    const copy = getTranslation((room?.language as Language) || "pt").ui.gameLog;
    recordTravellerPowerEvent("t06", playerId, [], nextUses > current ? copy.bureaucratUse : copy.bureaucratUseReversed);
  }, [bureaucratUsesByPlayer, recordTravellerPowerEvent, room?.language]);

  useEffect(() => {
    const copiedRole = pendingActorCopyLogRef.current;
    if (!copiedRole || !effectiveActorCopiedRole || !actorPlayerId || !gmSnapshotLoaded || room?.status !== "playing") return;
    const actorSnapshot = getPlayerLogSnapshot(actorPlayerId);
    if (!actorSnapshot) return;

    pendingActorCopyLogRef.current = null;
    const language = room?.language ?? "pt";
    recordGameEvent({
      action: "role_change",
      actor: actorSnapshot,
      actorRole: "a04",
      target: { ...actorSnapshot, role: copiedRole },
      detail: `${getRoleLabel("a04", language)} -> ${getRoleLabel(copiedRole, language)}`,
    });
  }, [actorPlayerId, effectiveActorCopiedRole, getPlayerLogSnapshot, gmSnapshotLoaded, recordGameEvent, room?.language, room?.status]);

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
    if (pendingDogOwnerLogRef.current.length === 0 || !gmSnapshotLoaded || room?.status !== "playing") return;
    const remaining: typeof pendingDogOwnerLogRef.current = [];
    for (const pending of pendingDogOwnerLogRef.current) {
      const actor = getPlayerLogSnapshot(pending.dogPlayerId);
      const target = getPlayerLogSnapshot(pending.ownerPlayerId);
      if (!actor || !target) {
        remaining.push(pending);
        continue;
      }
      recordGameEvent({
        action: "effect_add",
        actor,
        actorRole: "a02",
        target,
        effect: "owner",
      });
    }
    pendingDogOwnerLogRef.current = remaining;
  }, [dogWolfStates, getPlayerLogSnapshot, gmSnapshotLoaded, recordGameEvent, room?.status]);

  useEffect(() => {
    if (pendingDogRoleChangeLogRef.current.length === 0 || !gmSnapshotLoaded || room?.status !== "playing") return;
    const language = room?.language ?? "pt";
    const remaining: typeof pendingDogRoleChangeLogRef.current = [];
    for (const pending of pendingDogRoleChangeLogRef.current) {
      const snapshot = getPlayerLogSnapshot(pending.dogPlayerId);
      if (!snapshot) {
        remaining.push(pending);
        continue;
      }
      recordGameEvent({
        action: "role_change",
        actor: { ...snapshot, role: "a02" },
        actorRole: "a02",
        target: { ...snapshot, role: pending.toRole },
        detail: `${getRoleLabel(pending.fromRole, language)} -> ${getRoleLabel(pending.toRole, language)}`,
      });
    }
    pendingDogRoleChangeLogRef.current = remaining;
  }, [dogWolfStates, getPlayerLogSnapshot, gmSnapshotLoaded, recordGameEvent, room?.language, room?.status]);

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
      recordGameEvent({
        action: "phase",
        phase: gameCyclePhase === "day" ? dayPhase : gameCyclePhase,
        phaseNumber: nightNumber,
      });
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

    for (const poisonedId of poisonedPlayerIds) {
      if (!previousState.poisonedPlayerIds.has(poisonedId)) {
        if (suppressedPoisonLogAddsRef.current.delete(poisonedId)) {
          pendingGameActionLogSourcesRef.current.delete(`poison:${poisonedId}`);
          continue;
        }
        recordGameEvent({
          action: "poison",
          actor: actorForTransition(`poison:${poisonedId}`, "e02"),
          actorRole: "e02",
          target: getPlayerLogSnapshot(poisonedId),
        });
      }
    }

    for (const illusionId of illusionPlayerIds) {
      if (!previousState.illusionPlayerIds.has(illusionId)) {
        recordGameEvent({
          action: "illusion",
          actor: actorForTransition(`illusion:${illusionId}`, "a06"),
          actorRole: "a06",
          target: getPlayerLogSnapshot(illusionId),
        });
      }
    }

    for (const playerId of playerIds) {
      const previousStatus = previousState.playerStatuses[playerId] ?? (previousState.permanentlyDead.has(playerId) ? "dead" : "alive");
      const currentStatus = playerStatuses[playerId] ?? (permanentlyDead.has(playerId) ? "dead" : "alive");

      if (previousStatus !== currentStatus) {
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
        if (previousEffects.has(effect)) continue;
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
      if (previousRole && currentRole && previousRole !== currentRole) {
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

  const clearDueMimeWitchPoison = useCallback((progressOrder: number) => {
    if (!mimePlayerId || !mimeWitchPoison) return;
    if (mimeWitchPoison.nightNumber >= nightNumber) return;
    if (getScriptOrderIndex("a03") > progressOrder) return;
    setPoisonTargetsBySource((previous) => {
      if (previous[mimePlayerId] !== mimeWitchPoison.targetPlayerId) return previous;
      const next = { ...previous };
      delete next[mimePlayerId];
      return next;
    });
    setMimeWitchPoison(null);
  }, [mimePlayerId, mimeWitchPoison, nightNumber]);

  const clearEffectsFromDeadSources = useCallback((progressOrder: number) => {
    setPoisonTargetsBySource((previous) => Object.fromEntries(
      Object.entries(previous).filter(([sourcePlayerId, targetPlayerId]) => {
        if (sourcePlayerId === "manual") return true;
        const isMimeWitchPoison = sourcePlayerId === mimePlayerId
          && mimeWitchPoison?.targetPlayerId === targetPlayerId;
        if (isMimeWitchPoison && mimeWitchPoison.nightNumber >= nightNumber) return true;
        const ownerPlayerId = dogWolfStates[sourcePlayerId]?.ownerPlayerId;
        const sourceInactive = permanentlyDead.has(sourcePlayerId)
          || (!!ownerPlayerId && permanentlyDead.has(ownerPlayerId));
        const sourceRole = isMimeWitchPoison
          ? "a03"
          : ownerPlayerId
          ? effectiveRoleAssignments[ownerPlayerId]
          : abilityRoleAssignments[sourcePlayerId];
        return !sourceInactive || !sourceRole || getScriptOrderIndex(sourceRole) >= progressOrder;
      }),
    ));
    setIllusionTargetsBySource((previous) => Object.fromEntries(
      Object.entries(previous).filter(([sourcePlayerId]) => {
        if (sourcePlayerId === "manual") return true;
        const ownerPlayerId = dogWolfStates[sourcePlayerId]?.ownerPlayerId;
        const sourceInactive = permanentlyDead.has(sourcePlayerId)
          || (!!ownerPlayerId && permanentlyDead.has(ownerPlayerId));
        const sourceRole = ownerPlayerId
          ? effectiveRoleAssignments[ownerPlayerId]
          : abilityRoleAssignments[sourcePlayerId];
        return !sourceInactive || !sourceRole || getScriptOrderIndex(sourceRole) >= progressOrder;
      }),
    ));
    const inactiveSourcePlayerIds = Object.keys(sourcedEffectTargets).filter((sourcePlayerId) => {
      const ownerPlayerId = dogWolfStates[sourcePlayerId]?.ownerPlayerId;
      const sourceInactive = permanentlyDead.has(sourcePlayerId)
        || (!!ownerPlayerId && permanentlyDead.has(ownerPlayerId));
      const sourceRole = ownerPlayerId
        ? effectiveRoleAssignments[ownerPlayerId]
        : abilityRoleAssignments[sourcePlayerId];
      return sourceInactive && !!sourceRole && getScriptOrderIndex(sourceRole) < progressOrder;
    });
    if (inactiveSourcePlayerIds.length > 0) {
      const inactiveSources = new Set(inactiveSourcePlayerIds);
      const remainingTargets = Object.fromEntries(
        Object.entries(sourcedEffectTargets).filter(([sourcePlayerId]) => !inactiveSources.has(sourcePlayerId)),
      );
      setSourcedEffectTargets(remainingTargets);
      setPlayerEffects((previous) => {
        const next = { ...previous };
        for (const sourcePlayerId of inactiveSources) {
          for (const [effect, targetPlayerId] of Object.entries(sourcedEffectTargets[sourcePlayerId] || {})) {
            if (!targetPlayerId) continue;
            const retained = Object.values(remainingTargets).some((targets) => targets[effect as StatusEffect] === targetPlayerId);
            if (retained) continue;
            const effects = new Set(next[targetPlayerId] || []);
            effects.delete(effect as StatusEffect);
            next[targetPlayerId] = effects;
          }
        }
        return next;
      });
    }

    const deadSourceRoles = [...new Set(Object.values(effectiveRoleAssignments))].filter((role) => {
      if (getScriptOrderIndex(role) >= progressOrder) return false;
      const sourcePlayerIds = Object.entries(effectiveRoleAssignments)
        .filter(([, assignedRole]) => assignedRole === role)
        .map(([playerId]) => playerId);
      return sourcePlayerIds.length > 0 && sourcePlayerIds.every((playerId) => permanentlyDead.has(playerId));
    });
    if (deadSourceRoles.length === 0) return;

    if (deadSourceRoles.includes("e02")) {
      setPoisonTargetsBySource((previous) => Object.fromEntries(
        Object.entries(previous).filter(([sourcePlayerId, targetPlayerId]) => {
          if (sourcePlayerId === "manual") return true;
          if (sourcePlayerId === mimePlayerId && mimeWitchPoison?.targetPlayerId === targetPlayerId) return true;
          if (permanentlyDead.has(sourcePlayerId)) return false;
          const ownerPlayerId = dogWolfStates[sourcePlayerId]?.ownerPlayerId;
          return !ownerPlayerId || !permanentlyDead.has(ownerPlayerId);
        }),
      ));
    }
    if (deadSourceRoles.includes("a06")) {
      setIllusionTargetsBySource((previous) => Object.fromEntries(
        Object.entries(previous).filter(([sourcePlayerId]) => {
          if (sourcePlayerId === "manual") return true;
          if (permanentlyDead.has(sourcePlayerId)) return false;
          const ownerPlayerId = dogWolfStates[sourcePlayerId]?.ownerPlayerId;
          return !ownerPlayerId || !permanentlyDead.has(ownerPlayerId);
        }),
      ));
    }
    if (deadSourceRoles.includes("v11")) setVillageElderLastTarget(null);
    if (deadSourceRoles.includes("v17")) setSaviourLastTarget(null);

    const effectsToRemove = new Set<StatusEffect>();
    deadSourceRoles.forEach((role) => DEAD_SOURCE_EFFECTS[role]?.forEach((effect) => effectsToRemove.add(effect)));
    if (effectsToRemove.size === 0) return;
    setPlayerEffects((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const [playerId, effects] of Object.entries(prev)) {
        const cleaned = new Set(effects);
        effectsToRemove.forEach((effect) => cleaned.delete(effect));
        if (cleaned.size !== effects.size) {
          next[playerId] = cleaned;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [abilityRoleAssignments, dogWolfStates, effectiveRoleAssignments, mimePlayerId, mimeWitchPoison, nightNumber, permanentlyDead, sourcedEffectTargets]);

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
    if (completed && progressOrder !== null) {
      clearDueMimeWitchPoison(progressOrder);
      clearEffectsFromDeadSources(progressOrder);
    }
  }, [abilityRoleAssignments, clearDueMimeWitchPoison, clearEffectsFromDeadSources, completedScriptLineKeys, getPlayerLogSnapshot, recordGameEvent, room?.language]);
  completeScriptLineRef.current = handleScriptLineCompleted;

  const handleBigBadWolfChargeToggle = useCallback((idx: number) => {
    const newCharges = bigBadWolfCharges > idx ? idx : idx + 1;
    setBigBadWolfCharges(newCharges);
    if (newCharges > bigBadWolfCharges) {
      const m01Id = getRolePlayerId("m01");
      if (m01Id && !playerEffects[m01Id]?.has("immunity_full")) {
        toggleEffect(m01Id, "immunity_full");
      }
    }
  }, [getRolePlayerId, bigBadWolfCharges, playerEffects, toggleEffect]);

  const handleCupidChargeToggle = useCallback((idx: number) => {
    const cupidId = getRolePlayerId("s01");
    if (cupidId && isPlayerActingPoisoned(cupidId)) {
      toast.warning(getToast("warnCupidPoisoned", (room?.language as Language) || "pt"));
      return;
    }

    const newCharges = cupidCharges > idx ? idx : idx + 1;
    setCupidCharges(newCharges);
    setPlayerEffects((prev) => {
      const next = { ...prev };
      for (const [playerId, effects] of Object.entries(next)) {
        if (!effects.has("lover")) continue;
        const updated = new Set(effects);
        if (newCharges > 0) updated.add("immunity_cupid");
        else updated.delete("immunity_cupid");
        next[playerId] = updated;
      }
      return next;
    });
  }, [cupidCharges, getRolePlayerId, isPlayerActingPoisoned, room?.language]);

  const handleActorPowerStateChange = useCallback((next: ActorPowerState) => {
    if (!actorPlayerId) return;
    handleIndependentPowerStateChange(actorPlayerId, next);
  }, [actorPlayerId, handleIndependentPowerStateChange]);

  const handleScriptRolesVisible = useCallback((visibleRoles: RoleId[]) => {
    if (!Object.values(abilityRoleAssignments).includes("f02")) return;
    const visibleRoleSet = new Set(visibleRoles);
    setPlayerEffects((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const [pid, role] of Object.entries(abilityRoleAssignments)) {
        if (pid === drunkardPlayerId) continue;
        if (!visibleRoleSet.has(role) && !(pid === actorPlayerId && visibleRoleSet.has("a04"))) continue;
        const cur = new Set(next[pid] || []);
        if (cur.has("spied_on")) continue;
        suppressedEffectLogAddsRef.current.add(`${pid}:spied_on`);
        cur.add("spied_on");
        next[pid] = cur;
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [abilityRoleAssignments, actorPlayerId, drunkardPlayerId]);

  // Vampire victim id (player with werewolf_turned effect, transformed by Vampire Wolf)
  const vampireVictimId = useMemo(() => {
    for (const [pid, eff] of Object.entries(playerEffects)) {
      if (eff.has("werewolf_turned")) return pid;
    }
    return null;
  }, [playerEffects]);

  // Set of players who are "powerless" (their role line should not appear in the script)
  const powerlessPlayerIds = useMemo(() => {
    const s = new Set<string>();
    if (vampireVictimId && !vampireVictimKeepsPower) s.add(vampireVictimId);
    for (const [id, role] of Object.entries(abilityRoleAssignments)) {
      if (role === "v26" && (independentPowerStates[id]?.monkeyDisabled ?? monkeyDisabled)) s.add(id);
    }
    return s;
  }, [abilityRoleAssignments, independentPowerStates, monkeyDisabled, vampireVictimId, vampireVictimKeepsPower]);

  const resetUsesForRoleId = useCallback((role: RoleId | undefined) => {
    if (!role) return;
    if (role === "e03") setShamanCharges(0);
    if (role === "v10") setParanoidCharges(0);
    if (role === "v18") setAngelCharges(0);
    if (role === "m01") setBigBadWolfCharges(0);
    if (role === "s01") setCupidCharges(0);
    if (role === "m02") setWerewolfSeerUsed(false);
    if (role === "m03") setVampireWolfUsed(false);
    if (role === "v04") setFoxDisabled(false);
    if (role === "v26") setMonkeyDisabled(false);
    if (role === "v23") setSpiderDayChangeUsed(false);
    if (role === "m07") setMotherCurseChangeUsed(false);
  }, []);

  // Reset uses for resurrected player based on their role
  const resetUsesForRole = useCallback((playerId: string) => {
    if (playerId === actorPlayerId && effectiveActorCopiedRole) {
      setActorPowerState({ ...EMPTY_ACTOR_POWER_STATE });
      return;
    }
    resetUsesForRoleId(roleAssignments[playerId]);
  }, [actorPlayerId, effectiveActorCopiedRole, resetUsesForRoleId, roleAssignments]);

  const applySourcedEffect = useCallback((
    sourcePlayerId: string | null | undefined,
    targetPlayerId: string,
    effect: StatusEffect,
  ) => {
    if (!sourcePlayerId) {
      toggleEffect(targetPlayerId, effect);
      return;
    }
    const previousTargetId = sourcedEffectTargets[sourcePlayerId]?.[effect] ?? null;
    const nextTargets = {
      ...sourcedEffectTargets,
      [sourcePlayerId]: {
        ...sourcedEffectTargets[sourcePlayerId],
        [effect]: previousTargetId === targetPlayerId ? undefined : targetPlayerId,
      },
    };
    setSourcedEffectTargets(nextTargets);
    setPlayerEffects((previousEffects) => {
      const nextEffects = { ...previousEffects };
      if (previousTargetId) {
        const retainedByAnotherSource = Object.entries(nextTargets).some(([otherSourceId, targets]) => (
          otherSourceId !== sourcePlayerId && targets[effect] === previousTargetId
        ));
        if (!retainedByAnotherSource) {
          const previousTargetEffects = new Set(nextEffects[previousTargetId] || []);
          previousTargetEffects.delete(effect);
          nextEffects[previousTargetId] = previousTargetEffects;
        }
      }
      if (previousTargetId !== targetPlayerId) {
        const targetEffects = new Set(nextEffects[targetPlayerId] || []);
        targetEffects.add(effect);
        nextEffects[targetPlayerId] = targetEffects;
        pendingGameActionLogSourcesRef.current.set(`effect:${targetPlayerId}:${effect}`, sourcePlayerId);
      }
      return nextEffects;
    });
  }, [sourcedEffectTargets, toggleEffect]);

  // Handle drag-drop actions (both list and circle)
  const actedTonightPlayerIds = useMemo(() => {
    return getNightActors(completedScriptLineActors, scriptActionLineKeys, usedNightPowerKeys, nightNumber);
  }, [completedScriptLineActors, nightNumber, scriptActionLineKeys, usedNightPowerKeys]);
  const previousClothesNightActorsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!gmSnapshotLoaded) { previousClothesNightActorsRef.current = null; return; }
    const previous = previousClothesNightActorsRef.current;
    previousClothesNightActorsRef.current = new Set(actedTonightPlayerIds);
    if (!previous || !washerwomanInGame) return;
    for (const id of actedTonightPlayerIds) {
      if (previous.has(id)) continue;
      const role = abilityRoleAssignments[id];
      if (role === "e03" || role === "v06") markClothes(id, ["clothes_bloodied"]);
      if ((WEREWOLF_ROLES.includes(role) || objectiveRoleAssignments[id] && WEREWOLF_ROLES.includes(objectiveRoleAssignments[id]))
        && !isPlayerActingPoisoned(id) && !permanentlyDead.has(id)
        && !playerEffects[id]?.has("host") && !playerEffects[id]?.has("burned") && !playerEffects[id]?.has("cursed")) {
        markClothes(id, ["clothes_bloodied", "clothes_damaged"]);
      }
      if (role === "v15") markClothes(id, ["clothes_charred"]);
      if (role === "v18" || role === "a05") markClothes(id, ["clothes_stained"]);
    }
  }, [abilityRoleAssignments, actedTonightPlayerIds, gmSnapshotLoaded, isPlayerActingPoisoned, markClothes, objectiveRoleAssignments, permanentlyDead, playerEffects, washerwomanInGame]);
  const exhaustedMonkeyIdsKey = Object.entries(abilityRoleAssignments)
    .filter(([id, role]) => role === "v26" && (independentPowerStates[id]?.monkeyDisabled ?? monkeyDisabled))
    .map(([id]) => id).join("|");
  const previousExhaustedMonkeyIdsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!gmSnapshotLoaded) { previousExhaustedMonkeyIdsRef.current = null; return; }
    const previous = previousExhaustedMonkeyIdsRef.current;
    const exhaustedMonkeyIds = exhaustedMonkeyIdsKey ? exhaustedMonkeyIdsKey.split("|") : [];
    previousExhaustedMonkeyIdsRef.current = new Set(exhaustedMonkeyIds);
    if (!previous) return;
    for (const id of exhaustedMonkeyIds) {
      if (!previous.has(id)) markClothes(id, ["clothes_bloodied"]);
    }
  }, [exhaustedMonkeyIdsKey, gmSnapshotLoaded, markClothes]);
  const investigatorInGame = Object.values(abilityRoleAssignments).includes("v29");
  const colossusInGame = Object.values(abilityRoleAssignments).includes("v27");
  useEffect(() => {
    if (!gmSnapshotLoaded || room?.status !== "playing") return;
    const trackActors = investigatorInGame || colossusInGame;
    const nextTracked = trackActors && gameCyclePhase === "night" ? actedTonightPlayerIds : new Set<string>();
    if ([...nextTracked].every((id) => trackedActedTonightPlayerIds.has(id))
      && [...trackedActedTonightPlayerIds].every((id) => nextTracked.has(id))
      && (trackActors || !Object.values(playerEffects).some((effects) => effects.has("acted_tonight")))) return;
    setPlayerEffects((previous) => {
      const next = { ...previous };
      for (const player of players) {
        const wasTracked = trackedActedTonightPlayerIds.has(player.id);
        const isTracked = nextTracked.has(player.id);
        if (wasTracked === isTracked && (trackActors || !previous[player.id]?.has("acted_tonight"))) continue;
        const effects = new Set(next[player.id] ?? []);
        if (isTracked) {
          effects.add("acted_tonight");
          suppressedEffectLogAddsRef.current.add(`${player.id}:acted_tonight`);
        } else effects.delete("acted_tonight");
        next[player.id] = effects;
      }
      return next;
    });
    setTrackedActedTonightPlayerIds(new Set(nextTracked));
  }, [actedTonightPlayerIds, colossusInGame, gameCyclePhase, gmSnapshotLoaded, investigatorInGame, playerEffects, players, room?.status, trackedActedTonightPlayerIds]);
  const bunnyInGame = Object.values(abilityRoleAssignments).includes("v05");
  useEffect(() => {
    if (!gmSnapshotLoaded || room?.status !== "playing") return;
    const nextTracked = bunnyInGame && gameCyclePhase === "night" ? nightTargetedPlayerIds : new Set<string>();
    if ([...nextTracked].every((id) => trackedAlertPlayerIds.has(id))
      && [...trackedAlertPlayerIds].every((id) => nextTracked.has(id))
      && (bunnyInGame || !Object.values(playerEffects).some((effects) => effects.has("alert")))) return;
    setPlayerEffects((previous) => {
      const next = { ...previous };
      for (const player of players) {
        const wasTracked = trackedAlertPlayerIds.has(player.id);
        const isTracked = nextTracked.has(player.id);
        if (wasTracked === isTracked && (bunnyInGame || !previous[player.id]?.has("alert"))) continue;
        const effects = new Set(next[player.id] ?? []);
        if (isTracked) {
          effects.add("alert");
          suppressedEffectLogAddsRef.current.add(`${player.id}:alert`);
        } else effects.delete("alert");
        next[player.id] = effects;
      }
      return next;
    });
    setTrackedAlertPlayerIds(new Set(nextTracked));
  }, [bunnyInGame, gameCyclePhase, gmSnapshotLoaded, nightTargetedPlayerIds, playerEffects, players, room?.status, trackedAlertPlayerIds]);
  const colossusAttackedPlayerIds = useMemo(() => players.filter((player) => (
    abilityRoleAssignments[player.id] === "v27" && playerStatuses[player.id] === "dead-this-night"
    && !!killSources[player.id] && (werewolfDeathFlags[player.id] ?? isWerewolfAttackSource(killSources[player.id], killSourcePlayerIds[player.id]))
    && !permanentlyDead.has(player.id)
  )).map((player) => player.id), [players, abilityRoleAssignments, playerStatuses, killSources, werewolfDeathFlags, isWerewolfAttackSource, killSourcePlayerIds, permanentlyDead]);
  const colossusReadyPlayerIds = useMemo(() => new Set(players.filter((player) => (
    room?.status === "playing" && gameCyclePhase === "night" && canColossusRetaliate({
      abilityRole: abilityRoleAssignments[player.id], redX: playerStatuses[player.id] === "dead-this-night",
      dead: permanentlyDead.has(player.id) || playerStatuses[player.id] === "dead",
      powerless: powerlessPlayerIds.has(player.id), attackedByWerewolves: colossusAttackedPlayerIds.includes(player.id),
      used: colossusUsedPlayerIds.has(player.id), host: !!playerEffects[player.id]?.has("host"), burned: !!playerEffects[player.id]?.has("burned"),
    })
  )).map((player) => player.id)), [players, room?.status, gameCyclePhase, abilityRoleAssignments, playerStatuses, permanentlyDead, powerlessPlayerIds, colossusAttackedPlayerIds, colossusUsedPlayerIds, playerEffects]);

  const logCubHunt = useCallback((targetId: string) => {
    recordGameEvent({ action: "role_action", actorRole: "e01", target: getPlayerLogSnapshot(targetId),
      detail: getTranslation(coerceLanguage(room?.language)).ui.gameLog.cubSecondHunt });
  }, [getPlayerLogSnapshot, recordGameEvent, room?.language]);

  const handleDragAction = useCallback((
    action: string,
    targetPlayerId: string,
    sourcePlayerId?: string | null,
    meta: { fromScriptLine?: boolean; scriptConditionKey?: string | null; preserveSpiderFreeWebChange?: boolean; fromPhone?: boolean } = {},
  ) => {
    if (action === "role-v26") {
      if (sourcePlayerId) monkeyDragRef.current(sourcePlayerId, targetPlayerId);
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
      ? "a06"
      : isRoleId(roleAction)
      ? roleAction
      : null;
    const recordGMNightAttempt = (role: RoleId, sourceId: string | null | undefined) => {
      if (!meta.fromPhone) markScriptRoleAction(role, sourceId);
    };
    const sourceIsMime = !!sourcePlayerId && sourcePlayerId === mimePlayerId && !!mimeMechanicalRole;
    const sourceIsMimeCopying = (role: RoleId) => sourceIsMime && mimeMechanicalRole === role;
    if (gameCyclePhase === "night" && sourcePlayerId && playerEffects[sourcePlayerId]?.has("cursed")) return;
    if (action === "kill") {
      if (!sourcePlayerId && astronomerBlocksWerewolvesTonight) return;
      if (!sourcePlayerId) {
        if (meta.scriptConditionKey === "cubSecondHunt" && packHuntTargets.includes(targetPlayerId)) return;
        if (meta.scriptConditionKey === "cubSecondHunt") logCubHunt(targetPlayerId);
        setPackHuntTargets(previous => previous.includes(targetPlayerId) ? previous : [...previous, targetPlayerId]);
      }
      const blocked = sourceIsMime
        ? isPlayerActingPoisoned(sourcePlayerId)
        : sourcePlayerId && dogWolfStates[sourcePlayerId]
        ? isPlayerActingPoisoned(sourcePlayerId)
        : werewolfPackPoisoned;
      if (blocked) {
        setNightTargetedPlayerIds((previous) => new Set(previous).add(targetPlayerId));
        markClothes(targetPlayerId, ["clothes_damaged"]);
        for (const [actorId, role] of Object.entries(abilityRoleAssignments)) {
          if (role === "v06" && !permanentlyDead.has(actorId) && !isPlayerActingPoisoned(actorId)) {
            markClothes(actorId, ["clothes_bloodied"]);
          }
        }
        recordGMNightAttempt("e01", sourcePlayerId);
        toast.warning(getToast("warnWolvesPoisoned", (room?.language as Language) || "pt"));
        return;
      }
    }
    const independentPowerState = sourcePlayerId
      ? independentPowerStates[sourcePlayerId] ?? getStoredDogWolfFallbackState(sourcePlayerId)?.powerState
      : undefined;
    const updateIndependentPowerState = (powerState: ActorPowerState) => {
      if (sourcePlayerId) handleIndependentPowerStateChange(sourcePlayerId, powerState);
    };
    const publicSourceRole = sourcePlayerId
      ? sourceIsMime
        ? "a03"
        : roleAssignments[sourcePlayerId] ?? actionRole
      : actionRole;
    if (actionRole === "t09") {
      if (!sourcePlayerId || permanentlyDead.has(sourcePlayerId) || (travellerUses[sourcePlayerId] ?? 0) >= 2) return;
      const ghosts = players.filter(player => permanentlyDead.has(player.id));
      const poisonedGhostId = isPlayerActingPoisoned(sourcePlayerId)
        ? chooseArchangelGhost(ghosts.map(player => ({ id: player.id, role: roleAssignments[player.id] })), "v01", true)
        : null;
      const chosen = ghosts.find(player => player.id === (poisonedGhostId ?? targetPlayerId));
      recordGameEvent({ action: "role_action", actorRole: "t09", actor: getPlayerLogSnapshot(sourcePlayerId),
        target: chosen ? getPlayerLogSnapshot(chosen.id) : null });
      setTravellerUses(previous => ({ ...previous, [sourcePlayerId]: (previous[sourcePlayerId] ?? 0) + 1 }));
      if (chosen) {
        handlePlayerStatusChange(chosen.id, "alive", undefined, sourcePlayerId);
        resetUsesForRole(chosen.id);
      }
      return;
    }
    if (actionRole === "t08") {
      if (!sourcePlayerId || usedTravellerPowerIds.has(sourcePlayerId) || permanentlyDead.has(sourcePlayerId)
        || permanentlyDead.has(targetPlayerId) || playerStatuses[targetPlayerId] === "dead-this-night") return;
      const poisoned = isPlayerActingPoisoned(sourcePlayerId);
      const changedId = poisoned ? sourcePlayerId : targetPlayerId;
      recordSpiderCatch(targetPlayerId, sourcePlayerId);
      markScriptRoleAction("t08", sourcePlayerId);
      const alignmentOf = (id: string) => {
        const objectiveRole = objectiveRoleAssignments[id];
        return { id, objectiveRole, evil: !playerEffects[id]?.has("villager_aligned")
          && (EVIL_ROLES.includes(objectiveRole) || WEREWOLF_ROLES.includes(objectiveRole)
            || !!playerEffects[id]?.has("evil_being")
            || (!alignmentOverrides[id] && players.find(player => player.id === id)?.traveller_alignment === "evil")) };
      };
      const { objective } = resolveHarlotChange(alignmentOf(sourcePlayerId), alignmentOf(targetPlayerId), poisoned);
      setUsedTravellerPowerIds(previous => new Set(previous).add(sourcePlayerId));
      setAlignmentOverrides(previous => ({ ...previous, [changedId]: objective }));
      recordGameEvent({ action: "role_action", actorRole: "t08", actor: getPlayerLogSnapshot(sourcePlayerId),
        target: getPlayerLogSnapshot(changedId), detail: getRoleLabel(objective, coerceLanguage(room?.language)) });
      setPlayerEffects(previous => {
        const effects = new Set(previous[changedId] ?? []);
        effects.delete("evil_being");
        effects.delete("villager_aligned");
        if (objective === "v01") effects.add("villager_aligned");
        else if (objective === "e02") effects.add("evil_being");
        return { ...previous, [changedId]: effects };
      });
      return;
    }
    if (actionRole === "t07") {
      if (!sourcePlayerId || sourcePlayerId === targetPlayerId || roleAssignments[sourcePlayerId] !== "t07"
        || permanentlyDead.has(sourcePlayerId) || permanentlyDead.has(targetPlayerId)
        || playerStatuses[sourcePlayerId] === "dead-this-night" || playerStatuses[targetPlayerId] === "dead-this-night") return;
      handlePlayerStatusChange(targetPlayerId, "dead-this-night", "t07", sourcePlayerId);
      return;
    }
    if (actionRole === "t03") {
      if (!sourcePlayerId
        || usedTravellerPowerIds.has(sourcePlayerId)
        || permanentlyDead.has(sourcePlayerId)
        || playerStatuses[sourcePlayerId] === "dead-this-night"
        || targetPlayerId === sourcePlayerId
        || permanentlyDead.has(targetPlayerId)
        || playerStatuses[targetPlayerId] === "dead-this-night") return;
      let killId = targetPlayerId;
      if (isPlayerActingPoisoned(sourcePlayerId)) {
        const randomTarget = pickRandomPlayer((player) => (
          player.id !== sourcePlayerId
          && player.id !== targetPlayerId
          && !permanentlyDead.has(player.id)
          && playerStatuses[player.id] !== "dead-this-night"
        ));
        if (!randomTarget) return;
        killId = randomTarget.id;
      }
      recordTravellerPowerEvent("t03", sourcePlayerId, [targetPlayerId], getTranslation((room?.language as Language) || "pt").ui.gameLog.travellerGunslingerShot);
      setUsedTravellerPowerIds((previous) => new Set(previous).add(sourcePlayerId));
      applyCaughtIfWebbed();
      handlePlayerStatusChange(killId, "dead-this-night", "t03", sourcePlayerId);
      return;
    }
    if (actionRole === "t05") {
      if (sourcePlayerId && beginBoneCollectorCopy(targetPlayerId)) {
        recordTravellerPowerEvent("t05", sourcePlayerId, [targetPlayerId], getTranslation((room?.language as Language) || "pt").ui.gameLog.travellerBoneCollectorCopy);
      }
      return;
    }
    if (actionRole === "t04") {
      if (!sourcePlayerId || permanentlyDead.has(sourcePlayerId) || permanentlyDead.has(targetPlayerId)
        || playerStatuses[targetPlayerId] === "dead-this-night") return;
      const dogSource = !!dogWolfStates[sourcePlayerId];
      const usedEffect: StatusEffect = dogSource ? "devil_advocate_used_dog" : "devil_advocate_used";
      if (playerEffects[targetPlayerId]?.has("devil_advocate_used")
        || playerEffects[targetPlayerId]?.has("devil_advocate_used_dog")) {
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
      setSourcedEffectTargets((previous) => ({
        ...previous,
        [sourcePlayerId]: { ...previous[sourcePlayerId], [usedEffect]: targetPlayerId },
      }));
      if (!meta.fromPhone) markScriptRoleAction("t04", sourcePlayerId);
      return;
    }
    if (actionRole === "v27") {
      const eligible = (id: string) => isColossusTarget({
        dead: permanentlyDead.has(id) || playerStatuses[id] === "dead", redX: playerStatuses[id] === "dead-this-night",
        actedTonight: !!playerEffects[id]?.has("acted_tonight"), host: !!playerEffects[id]?.has("host"),
      });
      if (!sourcePlayerId || !colossusReadyPlayerIds.has(sourcePlayerId) || colossusUsedRef.current.has(sourcePlayerId) || !eligible(targetPlayerId)) return;
      // Spend the retaliation before resolving the kill, including a failed poisoned shot.
      colossusUsedRef.current = new Set(colossusUsedRef.current).add(sourcePlayerId);
      setColossusUsedPlayerIds(colossusUsedRef.current);
      const killId = resolveColossusTarget(players.map((player) => ({
        id: player.id, dead: permanentlyDead.has(player.id) || playerStatuses[player.id] === "dead",
        redX: playerStatuses[player.id] === "dead-this-night", actedTonight: !!playerEffects[player.id]?.has("acted_tonight"), host: !!playerEffects[player.id]?.has("host"),
      })), targetPlayerId, isPlayerActingPoisoned(sourcePlayerId));
      applyCaughtIfWebbed();
      if (killId) handlePlayerStatusChange(killId, "dead-this-night", publicSourceRole ?? "v27", sourcePlayerId);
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
    applyCaughtIfWebbed();
    if (action === "poison") {
      const dueMimeWitchPoison = sourceIsMimeCopying("e02")
        && sourcePlayerId
        && !!mimeWitchPoison
        && mimeWitchPoison.nightNumber < nightNumber;
      const previousMimeWitchTarget = sourceIsMimeCopying("e02") && sourcePlayerId && !dueMimeWitchPoison
        ? poisonTargetsBySource[sourcePlayerId]
        : null;
      if (dueMimeWitchPoison && sourcePlayerId) {
        setPoisonTargetsBySource((previous) => {
          if (previous[sourcePlayerId] !== mimeWitchPoison.targetPlayerId) return previous;
          const next = { ...previous };
          delete next[sourcePlayerId];
          return next;
        });
      }
      const renewsExistingPoison = meta.fromPhone && sourcePlayerId
        && poisonTargetsBySource[sourcePlayerId] === targetPlayerId && !dueMimeWitchPoison;
      if (!renewsExistingPoison) handlePlayerStatusChange(targetPlayerId, "poisoned", undefined, sourcePlayerId);
      if (meta.fromPhone && poisonedPlayerIds.has(targetPlayerId)) {
        recordGameEvent({ action: "poison", actor: sourcePlayerId ? getPlayerLogSnapshot(sourcePlayerId) : null,
          actorRole: "e02", target: getPlayerLogSnapshot(targetPlayerId) });
      }
      if (sourceIsMimeCopying("e02") && sourcePlayerId) {
        setMimeWitchPoison(!meta.fromPhone && previousMimeWitchTarget === targetPlayerId
          ? null
          : { targetPlayerId, nightNumber });
      }
      setNightTargetedPlayerIds((prev) => { const n = new Set(prev); n.add(targetPlayerId); return n; });
    } else if (action === "kill") {
      handlePlayerStatusChange(targetPlayerId, "dead-this-night", publicSourceRole ?? "e01", sourcePlayerId);
    } else if (action === "shaman") {
      handleShamanDrop(targetPlayerId, sourcePlayerId);
    } else if (action === "illusion") {
      const illusionistId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "a06" ? sourcePlayerId : getRolePlayerId("a06");
      if (illusionistId && isPlayerActingPoisoned(illusionistId)) {
        recordGMNightAttempt("a06", illusionistId);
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
          if (targetPlayerId === sourcePlayerId || permanentlyDead.has(targetPlayerId) || dogState.actorIdolUses >= 2 || dogState.independentRole) return;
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
              powerState: { ...EMPTY_ACTOR_POWER_STATE },
            },
          }));
        } else {
          if (!actorPlayerId || sourcePlayerId !== actorPlayerId || targetPlayerId === actorPlayerId || permanentlyDead.has(targetPlayerId) || actorIdolUses >= 2 || effectiveActorCopiedRole) return;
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
        const usedEffect = dogBoy ? "accused_dog" : "accused";
        if (!playerEffects[targetPlayerId]?.has(usedEffect)) toggleActionEffect(targetPlayerId, dogBoy ? "accused_next_dog" : "accused_next");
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
            toast.info(format(getToast("infoSleepwalkerPoisoned", (room?.language as Language) || "pt"), { name: random.name }));
          }
        } else {
          applyHost(targetPlayerId);
        }
      }
      else if (roleSource === "v17") {
        // Saviour: if poisoned → random (excluding intended target & saviour)
        const saviourId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v17" ? sourcePlayerId : getRolePlayerId("v17");
        const previousTarget = independentPowerState?.saviourLastTarget ?? saviourLastTarget;
        let actualTarget = targetPlayerId;
        if (saviourId && isPlayerActingPoisoned(saviourId)) {
          const random = pickRandomPlayer((p) => !permanentlyDead.has(p.id) && p.id !== targetPlayerId && p.id !== saviourId);
          if (random) {
            actualTarget = random.id;
            toast.info(format(getToast("infoSaviourPoisoned", (room?.language as Language) || "pt"), { name: random.name }));
          }
        }
        // Remove immunity from previous Saviour target if different
        if (previousTarget && previousTarget !== actualTarget) {
          const prevEff = playerEffects[previousTarget] || new Set();
          if (prevEff.has("immunity_full")) toggleActionEffect(previousTarget, "immunity_full");
        }
        if (!playerEffects[actualTarget]?.has("immunity_full") || previousTarget !== actualTarget) {
          toggleActionEffect(actualTarget, "immunity_full");
        }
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
          toast.info(format(getToast("infoVintnerPoisoned", (room?.language as Language) || "pt"), { name: random.name }));
        }
        handlePlayerStatusChange(actualTarget, "poisoned", undefined, vintnerId);
        applySourcedEffect(vintnerId, actualTarget, "immunity_full");
        if (sourceIsMimeCopying("v24")) {
          setMimeDayImmunityTargetIds((previous) => previous.includes(actualTarget) ? previous : [...previous, actualTarget]);
        }
        setNightTargetedPlayerIds((prev) => { const next = new Set(prev); next.add(actualTarget); return next; });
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
        const previousTarget = independentPowerState?.villageElderLastTarget ?? villageElderLastTarget;
        // Remove from previous villageElder target if different
        if (previousTarget && previousTarget !== targetPlayerId) {
          const prevEff = playerEffects[previousTarget] || new Set();
          if (prevEff.has(effectKey)) toggleActionEffect(previousTarget, effectKey);
          // Also clear the alternate key in case it was previously applied
          const otherKey: StatusEffect = effectKey === "vote_double" ? "vote_against" : "vote_double";
          if (prevEff.has(otherKey)) toggleActionEffect(previousTarget, otherKey);
        }
        if (!playerEffects[targetPlayerId]?.has(effectKey) || previousTarget !== targetPlayerId) {
          toggleActionEffect(targetPlayerId, effectKey);
        }
        if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, villageElderLastTarget: targetPlayerId });
        else setVillageElderLastTarget(targetPlayerId);
      }
      else if (roleSource === "v12") {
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
                ...poisonSourceEntries
                  .map(([poisonSourcePlayerId]) => poisonSourcePlayerId)
                  .filter((poisonSourcePlayerId) => poisonSourcePlayerId !== "manual"),
              ],
            });
          }
        }
        setPoisonTargetsBySource((previous) => {
          let changed = false;
          const next = { ...previous };
          for (const [poisonSourcePlayerId, poisonedPlayerId] of Object.entries(previous)) {
            if (poisonedPlayerId !== targetPlayerId) continue;
            next[poisonSourcePlayerId] = poisonStealerId;
            changed = true;
            if (poisonSourcePlayerId !== "manual") {
              pendingGameActionLogSourcesRef.current.set(`poison:${poisonStealerId}`, poisonSourcePlayerId);
            }
          }
          return changed ? next : previous;
        });
        if (mimeWitchPoison && poisonSourceEntries.some(([poisonSourcePlayerId]) => poisonSourcePlayerId === mimePlayerId)) {
          setMimeWitchPoison((previous) => previous?.targetPlayerId === targetPlayerId
            ? { ...previous, targetPlayerId: poisonStealerId }
            : previous);
        }
        setNightTargetedPlayerIds((prev) => { const n = new Set(prev); n.add(targetPlayerId); return n; });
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
        if (isPlayerActingPoisoned(evilCupidId)) {
          recordGMNightAttempt("m05", evilCupidId);
          return;
        }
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
        for (const player of players) {
          if (player.id !== targetPlayerId && player.id !== secretLoverId && playerEffects[player.id]?.has("lover")) {
            toggleActionEffect(player.id, "lover");
          }
        }
        if (!playerEffects[secretLoverId]?.has("lover")) toggleActionEffect(secretLoverId, "lover");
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
            toast.info(format(getToast("infoPiromaniacPoisoned", (room?.language as Language) || "pt"), { name: victim.name }));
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
        if (angelId) markClothes(angelId, ["clothes_stained"]);
        const isPoisoned = angelId && isPlayerActingPoisoned(angelId);
        let resurrectId: string | null = targetPlayerId;
        if (isPoisoned) {
          const random = pickRandomPlayer((player) => isPoisonedDayActionTarget(player, "v18", angelId, targetPlayerId, permanentlyDead));
          if (random) {
            resurrectId = random.id;
            toast.info(format(getToast("infoAngelPoisoned", (room?.language as Language) || "pt"), { name: random.name }));
          } else {
            resurrectId = null;
          }
        }
        if (resurrectId && permanentlyDead.has(resurrectId)) {
          handlePlayerStatusChange(resurrectId, "alive", undefined, sourcePlayerId);
          resetUsesForRole(resurrectId);
          if (sourceIsMimeCopying("v18")) {
            // The Mime does not spend limited uses.
          } else if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, angelCharges: Math.min(independentPowerState.angelCharges + 1, 2) });
          else setAngelCharges((c) => Math.min(c + 1, 2));
        } else if (resurrectId) {
          toast.warning(getToast("warnAngelUsedAll", (room?.language as Language) || "pt"));
        }
      }
      else if (roleSource === "v08") {
        const hunterId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "v08" ? sourcePlayerId : getRolePlayerId("v08");
        let killId = targetPlayerId;
        if (hunterId && isPlayerActingPoisoned(hunterId)) {
          const random = pickRandomPlayer((p) =>
            !permanentlyDead.has(p.id)
            && playerStatuses[p.id] !== "dead-this-night"
            && p.id !== hunterId
            && p.id !== targetPlayerId
          );
          if (!random) {
            recordGMNightAttempt("v08", hunterId);
            return;
          }
          killId = random.id;
        }
        handlePlayerStatusChange(killId, "dead-this-night", publicSourceRole ?? "v08", sourcePlayerId);
      }
      else if (roleSource === "s02") {
        const whiteWolfId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === "s02" ? sourcePlayerId : getRolePlayerId("s02");
        if (!whiteWolfId) return;
        const whiteWolfPlayers: WhiteWolfPlayerState[] = players.map((player) => ({
          id: player.id,
          role: abilityRoleAssignments[player.id],
          alive: !permanentlyDead.has(player.id)
            && playerStatuses[player.id] !== "dead"
            && playerStatuses[player.id] !== "dead-this-night",
          werewolfTurned: !!playerEffects[player.id]?.has("werewolf_turned"),
        }));
        if (!canWhiteWolfTarget(whiteWolfPlayers, whiteWolfId, targetPlayerId)) return;
        handlePlayerStatusChange(targetPlayerId, "dead-this-night", publicSourceRole ?? "s02", sourcePlayerId);
      }
      else if (roleSource === "m02" || roleSource === "m03") {
        const sourceId = sourcePlayerId && abilityRoleAssignments[sourcePlayerId] === roleSource ? sourcePlayerId : getRolePlayerId(roleSource as RoleId);
        if (sourceId && isPlayerActingPoisoned(sourceId)) {
          recordGMNightAttempt(roleSource as RoleId, sourceId);
          return;
        }
        if (independentPowerState && roleSource === "m03") {
          if (sourcePlayerId) {
            pendingGameActionLogSourcesRef.current.set(`effect:${targetPlayerId}:werewolf_turned`, sourcePlayerId);
            if (playerStatuses[targetPlayerId] === "dead" || playerStatuses[targetPlayerId] === "dead-this-night" || permanentlyDead.has(targetPlayerId)) {
              pendingGameActionLogSourcesRef.current.set(`resurrect:${targetPlayerId}`, sourcePlayerId);
            }
          }
          setPlayerEffects((prev) => {
            const current = new Set(prev[targetPlayerId] || []);
            current.add("werewolf_turned");
            return { ...prev, [targetPlayerId]: current };
          });
          setPlayerStatuses((prev) => ({ ...prev, [targetPlayerId]: "alive" }));
          updateIndependentPowerState({ ...independentPowerState, vampireWolfUsed: true });
        } else {
          toggleActionEffect(targetPlayerId, "werewolf_turned");
        }
      }
      else if (roleSource === "v10" || roleSource === "v10-poisoned") {
        const charges = independentPowerState?.paranoidCharges ?? paranoidCharges;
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
          toast.info(format(getToast("infoParanoidPoisoned", (room?.language as Language) || "pt"), { name: random.name }));
        }
        handlePlayerStatusChange(killId, "dead-this-night", publicSourceRole ?? "v10", sourcePlayerId);
        if (sourceIsMimeCopying("v10")) {
          // The Mime does not spend limited uses.
        } else if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, paranoidCharges: Math.min(independentPowerState.paranoidCharges + 1, 2) });
        else setParanoidCharges((c) => Math.min(c + 1, 2));
        setParanoidKillName(players.find(p => p.id === killId)?.name || null);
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
        const sourcedCursedTargets = new Set(Object.values(sourcedEffectTargets)
          .map((targets) => targets.cursed)
          .filter((target): target is string => !!target));
        const legacyTargetId = !currentSourcedTargetId && roleAssignments[motherId] === "m07"
          ? Object.entries(playerEffects).find(([playerId, effects]) => (
              effects.has("cursed")
              && !sourcedCursedTargets.has(playerId)
              && !permanentlyDead.has(playerId)
              && playerStatuses[playerId] !== "dead"
            ))?.[0]
          : undefined;
        const currentTargetId = currentSourcedTargetId ?? legacyTargetId;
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
        if (legacyTargetId) {
          setPlayerEffects((previous) => {
            const next = { ...previous };
            const effects = new Set(next[legacyTargetId] || []);
            effects.delete("cursed");
            next[legacyTargetId] = effects;
            return next;
          });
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
        markClothes(a05Id, ["clothes_stained"]);
        markClothes(targetPlayerId, ["clothes_stained"]);
        toast.success(getToast("okGraveRobber", (room?.language as Language) || "pt"));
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
        setPlayerStatuses((prev) => ({ ...prev, [servantId]: "dead-this-night" }));
        setKillSources((prev) => ({ ...prev, [servantId]: publicSourceRole ?? "l06" }));
        setKillSourcePlayerIds((prev) => ({ ...prev, [servantId]: servantId }));
        toast.success(getToast("okDevoutServantResurrected", (room?.language as Language) || "pt"));
      }
      else if (roleSource === "soldier-kill") {
        // Soldier ghost kill
        if (sourcePlayerId && isPlayerActingPoisoned(sourcePlayerId)) {
          recordGMNightAttempt("v09", sourcePlayerId);
          return;
        }
        handlePlayerStatusChange(targetPlayerId, "dead-this-night", "soldier", sourcePlayerId);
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
  }, [alignmentOverrides, travellerUses, objectiveRoleAssignments, logCubHunt, packHuntTargets, beginBoneCollectorCopy, colossusReadyPlayerIds, usedTravellerPowerIds, abilityRoleAssignments, activeDogWolfPlayerIds, actorIdolPlayerId, actorIdolUses, actorPlayerId, applySourcedEffect, astronomerBlocksWerewolvesTonight, dogWolfPlayerIds, dogWolfStates, effectiveActorCopiedRole, gameCyclePhase, getPlayerLogSnapshot, getStoredDogWolfFallbackState, gmSnapshotLoaded, handleIndependentPowerStateChange, handlePlayerStatusChange, handleShamanDrop, handleSetIllusion, illusionTargetsBySource, independentPowerStates, markClothes, recordGameEvent, recordTravellerPowerEvent, recordSpiderCatch, toggleEffect, players, playerEffects, angelCharges, getRolePlayerId, isPlayerActingPoisoned, mimeMechanicalRole, mimePlayerId, mimeWitchPoison, motherCurseChangeUsed, nightNumber, pickRandomPlayer, poisonTargetsBySource, poisonedPlayerIds, permanentlyDead, resetUsesForRole, roleAssignments, room?.status, saviourLastTarget, villageElderLastTarget, playerStatuses, paranoidCharges, setDogWolfOwner, sourcedEffectTargets, spiderDayChangeUsed, spiderWebbedDied, markScriptRoleAction, room?.language, werewolfPackPoisoned]);

  const phoneWorld = useMemo<PhoneWorld>(() => ({
    packHuntTargets,
    packBlocked: astronomerBlocksWerewolvesTonight,
    nightNumber,
    players: players.filter((player) => player.seat_position !== null).map((player) => {
      const effects = playerEffects[player.id] ?? new Set<StatusEffect>();
      const objectiveRole = objectiveRoleAssignments[player.id];
      const dead = permanentlyDead.has(player.id) || playerStatuses[player.id] === "dead";
      return {
        id: player.id, name: player.name, seat_position: player.seat_position,
        dead, redX: playerStatuses[player.id] === "dead-this-night",
        huntVictim: killSources[player.id] === "e01" || (packHuntTargets.includes(player.id) && !!werewolfDeathFlags[player.id]),
        abilityRole: abilityRoleAssignments[player.id], objectiveRole,
        // Information powers see the card a player was dealt. Copying changes
        // their ability, never the identity shown to another character.
        displayRole: roleAssignments[player.id], actingPoisoned: isPlayerActingPoisoned(player.id),
        illusion: illusionPlayerIds.has(player.id),
        foxDisabled: independentPowerStates[player.id]?.foxDisabled ?? foxDisabled,
        monkeyDisabled: independentPowerStates[player.id]?.monkeyDisabled ?? monkeyDisabled,
        colossusReady: colossusReadyPlayerIds.has(player.id), actedTonight: effects.has("acted_tonight"), host: effects.has("host"), soldier: effects.has("soldier"),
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
        canWake: (!dead || prophecyGhostPlayerIds.has(player.id)) && !effects.has("host") && !effects.has("burned") && !effects.has("cursed")
          && !(abilityRoleAssignments[player.id] === "t08" && usedTravellerPowerIds.has(player.id))
          && !(abilityRoleAssignments[player.id] === "v06" && isPlayerActingPoisoned(player.id)),
        powerless: powerlessPlayerIds.has(player.id),
      };
    }),
  }), [alignmentOverrides, usedTravellerPowerIds, killSources, werewolfDeathFlags, packHuntTargets, astronomerBlocksWerewolvesTonight, colossusReadyPlayerIds, abilityRoleAssignments, dogWolfStates, foxDisabled, illusionPlayerIds, independentPowerStates, isPlayerActingPoisoned, mimePlayerId, monkeyDisabled, nightNumber, objectiveRoleAssignments, permanentlyDead, playerEffects, playerStatuses, players, poisonedPlayerIds, powerlessPlayerIds, prophecyGhostPlayerIds, roleAssignments, sourcedEffectTargets]);
  const applyPhoneAction = useCallback(({ action, targetPlayerId, targetPlayerIds, sourcePlayerId, monkeyReveal, foxReveal, investigatorReveal, washerwomanReveal, gamblerReveal }: PhoneAction) => {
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
      handleDragAction("role-v12", targetPlayerId, sourcePlayerId, { fromScriptLine: true, fromPhone: true });
      markScriptRoleAction("v12", sourcePlayerId);
      return;
    }
    if (action === PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK) {
      if (!sourcePlayerId || !investigatorReveal) return;
      const actor = getPlayerLogSnapshot(sourcePlayerId);
      recordGameEvent({ action: "role_action", actor, actorRole: "v29",
        target: getPlayerLogSnapshot(targetPlayerId), participants: [sourcePlayerId, ...investigatorReveal.playerIds],
        detail: format(getTranslation((room?.language as Language) || "pt").ui.gameLog.investigatorCount,
          { count: investigatorReveal.count }) });
      markScriptRoleAction("v29", sourcePlayerId);
      return;
    }
    if (action === PHONE_MODE.WASHERWOMAN_CHECK) {
      if (!sourcePlayerId || !washerwomanReveal) return;
      recordGameEvent({ action: "role_action", actor: getPlayerLogSnapshot(sourcePlayerId), actorRole: "a07",
        target: getPlayerLogSnapshot(targetPlayerId), participants: [sourcePlayerId, targetPlayerId],
        detail: format(getTranslation((room?.language as Language) || "pt").ui.gameLog.washerwomanResult,
          { numbers: washerwomanReveal.numbers.join(", ") || "0" }) });
      markScriptRoleAction("a07", sourcePlayerId);
      return;
    }
    if (action === PHONE_MODE.GAMBLER_GUESS) {
      if (!sourcePlayerId || !gamblerReveal) return;
      const language = (room?.language as Language) || "pt";
      const logCopy = getTranslation(language).ui.gameLog;
      const guessedPlayers = gamblerReveal.playerIds.map((playerId) => (
        players.find((player) => player.id === playerId)?.name ?? logCopy.unknownPlayer
      ));
      recordTravellerPowerEvent("t02", sourcePlayerId, gamblerReveal.playerIds, format(logCopy.travellerGamblerGuess, {
        role: getRoleLabel(gamblerReveal.roleId, language),
        players: guessedPlayers.join(", "),
        result: gamblerReveal.correct ? logCopy.travellerGuessCorrect : logCopy.travellerGuessIncorrect,
      }));
      if (!gamblerReveal.correct) {
        handlePlayerStatusChange(sourcePlayerId, "dead-this-night", "t02-suicide", sourcePlayerId);
      }
      return;
    }
    if (action === PHONE_MODE.PRIEST_CONFESSION) {
      setClothesPersistentCharredPlayerIds((previous) => {
        if (!previous.has(targetPlayerId)) return previous;
        const next = new Set(previous);
        next.delete(targetPlayerId);
        return next;
      });
      setPlayerEffects((previous) => {
        const existing = previous[targetPlayerId];
        if (!existing || !WASHERWOMAN_CLOTHES.some((effect) => existing.has(effect))) return previous;
        return { ...previous, [targetPlayerId]: new Set([...existing].filter((effect) => !WASHERWOMAN_CLOTHES.includes(effect as ClothingEffect))) };
      });
      return;
    }
    if (isRoleActionPhoneMode(action)) {
      const { dragAction } = getRoleActionPhoneConfig(action);
      (targetPlayerIds ?? [targetPlayerId]).forEach((targetId) => {
        handleDragAction(dragAction, targetId, sourcePlayerId, { fromScriptLine: true, fromPhone: true });
      });
      return;
    }
    const dragAction = action === PHONE_MODE.COLOSSUS_RETALIATION ? "role-v27"
      : action === PHONE_MODE.SPIDER_TAMER_WEB ? "role-v23"
      : action === PHONE_MODE.SLEEPWALKER_VISIT ? "role-v16"
      : action === PHONE_MODE.EVIL_WITCH_POISON ? "poison"
      : action === PHONE_MODE.SHAMAN_SAVE ? "shaman" : action;
    handleDragAction(dragAction, targetPlayerId, sourcePlayerId, { fromScriptLine: true, fromPhone: true });
  }, [getPlayerLogSnapshot, handleDragAction, handleIndependentPowerStateChange, handlePlayerStatusChange, independentPowerStates, markScriptRoleAction, nightNumber, players, recordGameEvent, recordTravellerPowerEvent, room?.language]);
  const completePhoneLine = useCallback((session: PhoneSession) => {
    if (session.mode === PHONE_MODE.WEREWOLF_HUNT && !session.sourcePlayerId && session.pendingTargetPlayerId) {
      const targetId = session.pendingTargetPlayerId;
      if (session.lineKey.endsWith(":cubSecondHunt")) logCubHunt(targetId);
      setPackHuntTargets(previous => previous.includes(targetId) ? previous : [...previous, targetId]);
    }
    handleScriptLineCompleted(session.lineKey, true, session.progressOrder ?? null, getCompletedPhoneActionParticipants(session), !session.ignored);
  }, [handleScriptLineCompleted, logCubHunt]);
  const phone = useGMPhoneActions({
    roomId, contextKey: `${room?.status}:${gameCyclePhase}:${nightNumber}`,
    enabled: gmSnapshotLoaded && room?.status === "playing" && gameCyclePhase === "night",
    world: phoneWorld, onAction: applyPhoneAction, onComplete: completePhoneLine,
  });
  const actionMirrors = useGMPlayerActionMirrors(roomId, gmSnapshotLoaded && room?.status === "playing", (mode) => (
    abilityRoleAssignments[mode.actorPlayerId] === getPlayerActionRole(mode.kind)
    && ((!permanentlyDead.has(mode.actorPlayerId) && playerStatuses[mode.actorPlayerId] !== "dead-this-night")
      || prophecyPowerPlayerIds.has(mode.actorPlayerId))
    && !powerlessPlayerIds.has(mode.actorPlayerId)
  ));
  monkeyDragRef.current = (sourcePlayerId, targetPlayerId) => {
    if (phone.toggle(PHONE_MODE.MONKEY_TAMER_REVEAL, `${nightNumber}:drag:monkey:${sourcePlayerId}`, sourcePlayerId)) phone.confirmMonkey(targetPlayerId);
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
      || roomLifecycleInFlight.current || gameOverWriteInFlight.current || playerActionResolutionsInFlight.current.size > 0) return null;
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
    const latestDeadPlayerId = [...lastNightDeadPlayerIds].reverse().find((playerId) => permanentlyDead.has(playerId))
      ?? players.find((player) => permanentlyDead.has(player.id))?.id
      ?? null;
    const shouldApply = accepted && actorExists && actorCanAct && targetExists && (
      (request.kind === "t09-resurrect" && !permanentlyDead.has(request.actorPlayerId) && (travellerUses[request.actorPlayerId] ?? 0) < 2)
      || (request.kind === "v10-assassinate" && !targetIsDead && request.actorPlayerId !== request.targetPlayerId)
      || (request.kind === "v18-resurrect" && permanentlyDead.has(request.targetPlayerId))
      || (request.kind === "v23-web" && !targetIsDead)
      || (request.kind === "t05-copy" && !!latestDeadPlayerId && !boneCollectorCopiedRole && !usedTravellerPowerIds.has(request.actorPlayerId))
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
    const decision = playerActionDecisions.current.get(request.id) ?? {
      mutationId: createPlayerActionRequestId("gm", "resolve"),
      accepted: canApply,
      ...(canApply && spendsUse && canSpendUse ? { uses: currentUses + 1 } : {}),
    };
    playerActionDecisions.current.set(request.id, decision);
    let committed: Awaited<ReturnType<typeof resolveRoomPlayerAction>>;
    try {
      committed = await resolveRoomPlayerAction(roomId, request.id, decision);
    } catch {
      committed = null;
    }
    try {
      if (!committed) {
        setUncertainPlayerAction(request);
        toast.error(getToast("errRoomAction", (room?.language as Language) || "pt"));
        return null;
      }
      playerActionDecisions.current.delete(request.id);
      setUncertainPlayerAction((current) => current?.id === request.id ? null : current);
      applyPlayerActionState(committed.state);
      const resolution = committed.resolution;
      if (!resolution || resolution.mutationId !== decision.mutationId) return null;
      resolvedPlayerActionRequestIdsRef.current.add(request.id);

      if (resolution.accepted) {
        if (request.kind === "t09-resurrect") {
          const ghosts = players.filter(player => permanentlyDead.has(player.id));
          const chosenId = chooseArchangelGhost(ghosts.map(player => ({ id: player.id, role: roleAssignments[player.id] })),
            request.targetPlayerId as RoleId, false);
          handleDragAction("role-t09", chosenId ?? "", request.actorPlayerId);
        } else if (request.kind === "t05-copy" && latestDeadPlayerId) {
          if (beginBoneCollectorCopy(latestDeadPlayerId)) {
            recordTravellerPowerEvent("t05", request.actorPlayerId, [latestDeadPlayerId], getTranslation((room?.language as Language) || "pt").ui.gameLog.travellerBoneCollectorCopy);
          }
        } else handleDragAction(`role-${actionRole}`, request.targetPlayerId, request.actorPlayerId, {
            preserveSpiderFreeWebChange: preservesSpiderFreeWebChange,
          });
      }

      void supabase.channel(`player-actions-${roomId}`).send({
          type: "broadcast",
          event: "player-action-resolved",
          payload: {
            requestId: request.id,
            kind: request.kind,
            actorPlayerId: request.actorPlayerId,
            accepted: resolution.accepted,
            role: actionRole,
            uses: resolution.uses ?? currentUses,
            revision: committed.state.revision,
          },
      });
      return { accepted: resolution.accepted };
    } finally {
      playerActionResolutionsInFlight.current.delete(request.id);
      setResolvingPlayerAction(false);
    }
  }, [roleAssignments, travellerUses, abilityRoleAssignments, applyPlayerActionState, beginBoneCollectorCopy, boneCollectorCopiedRole, getStoredDogWolfFallbackState, handleDragAction, independentPowerStates, isPlayerActingPoisoned, lastNightDeadPlayerIds, mimeMechanicalRole, mimePlayerId, permanentlyDead, playerActionPowerUsesByRole, playerActionState, playerStatuses, players, powerlessPlayerIds, prophecyPowerPlayerIds, recordTravellerPowerEvent, room?.language, roomId, spiderWebbedDiedSourcePlayerIds, usedTravellerPowerIds]);

  const getListDragProps = (playerId: string) => {
    if (!isPlaying) return {};
    if (gameCyclePhase === "night" && playerEffects[playerId]?.has("cursed")) return {};
    const role = abilityRoleAssignments[playerId];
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

  const getRevealRecipientIds = useCallback((
    role: RoleId,
    sourcePlayerId?: string | null,
    mode: "shared" | "independent" | "poison-sensitive" = "shared",
  ) => {
    const sourceId = sourcePlayerId ?? getRolePlayerId(role);
    if (!sourceId) return [];
    if (mode === "independent") return permanentlyDead.has(sourceId) ? [] : [sourceId];
    const recipients = new Set<string>([sourceId]);
    const ownerPlayerId = dogWolfStates[sourceId]?.ownerPlayerId;
    if (ownerPlayerId && !permanentlyDead.has(ownerPlayerId)) recipients.add(ownerPlayerId);
    for (const dogPlayerId of activeDogWolfPlayerIds) {
      if (dogWolfStates[dogPlayerId]?.ownerPlayerId === sourceId && abilityRoleAssignments[dogPlayerId] === role) {
        recipients.add(dogPlayerId);
      }
    }
    const activeRecipients = Array.from(recipients).filter((playerId) => !permanentlyDead.has(playerId));
    if (mode === "poison-sensitive" && activeRecipients.some((playerId) => (
      isPlayerActingPoisoned(playerId) !== isPlayerActingPoisoned(sourceId)
    ))) return [sourceId];
    return activeRecipients;
  }, [abilityRoleAssignments, activeDogWolfPlayerIds, dogWolfStates, getRolePlayerId, isPlayerActingPoisoned, permanentlyDead]);

  const generateFakeMap = useCallback((viewerPlayerId: string | null) => {
    if (!isPlayerActingPoisoned(viewerPlayerId ?? "") || lastNightDeadPlayerIds.length === 0) return null;
    const inPlayRoles = Object.values(roleAssignments).filter((r) => r !== "e04");
    const uniqueInPlay = [...new Set(inPlayRoles)];
    const deadActualRoles = new Set(lastNightDeadPlayerIds.map((pid) => roleAssignments[pid]).filter(Boolean));
    const candidateRoles = uniqueInPlay.filter((r) => !deadActualRoles.has(r));
    const map: Record<string, string> = {};
    const usedIndices = new Set<number>();
    for (const pid of lastNightDeadPlayerIds) {
      if (candidateRoles.length === 0) break;
      let idx: number;
      do {
        idx = Math.floor(Math.random() * candidateRoles.length);
      } while (usedIndices.has(idx) && usedIndices.size < candidateRoles.length);
      usedIndices.add(idx);
      map[pid] = candidateRoles[idx];
    }
    return map;
  }, [isPlayerActingPoisoned, lastNightDeadPlayerIds, roleAssignments]);

  const handleFortuneTellerReveal = useCallback(async (sourcePlayerId?: string | null) => {
    const recipients = getRevealRecipientIds("e04", sourcePlayerId, "poison-sensitive");
    const deadRoleAssignments = Object.fromEntries(
      lastNightDeadPlayerIds
        .map((playerId) => [playerId, roleAssignments[playerId]])
        .filter(([, roleId]) => !!roleId),
    );
    const viewerPlayerId = recipients[0] ?? sourcePlayerId ?? null;
    const viewerPoisoned = isPlayerActingPoisoned(viewerPlayerId);
    const sharedResult = {
      deadPlayerIds: lastNightDeadPlayerIds,
      illusionPlayerId,
      illusionPlayerIds: Array.from(illusionPlayerIds),
      isFortuneTellerPoisoned: viewerPoisoned,
      fakeMap: viewerPoisoned ? generateFakeMap(viewerPlayerId) : null,
      roleAssignments: deadRoleAssignments,
    };
    const byPlayerId = Object.fromEntries(recipients.map((recipientId) => [recipientId, sharedResult]));
    const gmResult = Object.values(byPlayerId)[0];
    setFortuneTellerFakeMap(gmResult?.fakeMap ?? null);
    setFortuneTellerModalPoisoned(gmResult?.isFortuneTellerPoisoned ?? viewerPoisoned);
    setFortuneTellerModalOpen(true);
    markScriptRoleAction("e04", sourcePlayerId, recipients);
    if (!roomId) return;
    const channel = supabase.channel(`fortune-teller-reveal-${roomId}`);
    channel.send({
      type: "broadcast",
      event: "fortune-teller-reveal",
      payload: {
        show: true,
        byPlayerId,
      },
    });
  }, [generateFakeMap, getRevealRecipientIds, illusionPlayerId, illusionPlayerIds, isPlayerActingPoisoned, lastNightDeadPlayerIds, markScriptRoleAction, roleAssignments, roomId]);

  const handleCloseFortuneTellerModal = useCallback(() => {
    setFortuneTellerModalOpen(false);
    setFortuneTellerModalPoisoned(false);
    if (roomId) {
      const channel = supabase.channel(`fortune-teller-reveal-${roomId}`);
      channel.send({
        type: "broadcast",
        event: "fortune-teller-reveal",
        payload: { show: false },
      });
    }
  }, [roomId]);

  type MimeCopyCandidate = {
    displayRole: RoleId;
    mechanicalRole: RoleId;
    cornerRole: RoleId | null;
  };

  const getMimeCopyCandidates = useCallback((mimeId: string): MimeCopyCandidate[] => {
    const travellerPlayerIds = new Set(players.filter((player) => player.is_traveller).map((player) => player.id));
    const hasRedX = Object.values(playerStatuses).some((status) => status === "dead-this-night");
    const hasWerewolfRedX = Object.entries(playerStatuses).some(([playerId, status]) => (
      status === "dead-this-night"
      && isWerewolfAttackSource(killSources[playerId], killSourcePlayerIds[playerId])
    ));
    const hasInnocentPlayer = Object.values(playerEffects).some((effects) => effects.has("acquitted"));
    const hasAliveLover = Object.entries(playerEffects).some(([playerId, effects]) => (
      effects.has("lover")
      && !permanentlyDead.has(playerId)
      && playerStatuses[playerId] !== "dead"
      && playerStatuses[playerId] !== "dead-this-night"
    ));
    const dogOwnerRoles = activeDogWolfPlayerIds.flatMap((dogPlayerId) => {
      const ownerPlayerId = dogWolfStates[dogPlayerId]?.ownerPlayerId;
      if (!ownerPlayerId || permanentlyDead.has(ownerPlayerId)) return [];
      const ownerRole = abilityRoleAssignments[dogPlayerId] ?? effectiveRoleAssignments[ownerPlayerId];
      return ownerRole && ownerRole !== "a02" && MIME_COPY_ROLES.includes(ownerRole) ? [ownerRole] : [];
    });
    const drunkardExcludedRoles = Object.entries(roleAssignments)
      .filter(([playerId, role]) => playerId !== mimeId && role !== "a01")
      .map(([, role]) => role);
    const drunkardReplacementCandidates = getDrunkardReplacementCandidates(drunkardExcludedRoles)
      .filter((role): role is RoleId => MIME_COPY_ROLES.includes(role));
    const drunkardFallbackRole = drunkardReplacementRole
      ? MIME_COPY_ROLES.includes(drunkardReplacementRole) ? drunkardReplacementRole : null
      : drunkardReplacementCandidates[Math.floor(Math.random() * drunkardReplacementCandidates.length)] ?? null;

    return Object.entries(roleAssignments).flatMap<MimeCopyCandidate>(([playerId, role]) => {
      if (playerId === mimeId || travellerPlayerIds.has(playerId)) return [];
      if (illusionPlayerIds.has(playerId)) {
        return [{ displayRole: "a06" as RoleId, mechanicalRole: "a06" as RoleId, cornerRole: null }];
      }
      if (!MIME_COPY_ROLES.includes(role)) return [];
      if ((role === "e03" || role === "a05" || role === "l06" || role === "v01") && !hasRedX) return [];
      if ((role === "v20" || role === "v12") && poisonedPlayerIds.size === 0) return [];
      if (role === "e04" && lastNightDeadPlayerIds.length === 0) return [];
      if (role === "m02" && !hasWerewolfRedX) return [];
      if (role === "v18" && permanentlyDead.size === 0) return [];
      if (role === "v15" && !hasInnocentPlayer) return [];
      if (role === "s01" && !hasAliveLover) return [];
      if (role === "a01") {
        if (!drunkardFallbackRole) return [];
        return [{ displayRole: "a01" as RoleId, mechanicalRole: drunkardFallbackRole, cornerRole: drunkardFallbackRole }];
      }
      if (role === "a02") {
        if (dogOwnerRoles.length === 0) return [];
        const ownerRole = dogOwnerRoles[Math.floor(Math.random() * dogOwnerRoles.length)];
        return [{ displayRole: "a02" as RoleId, mechanicalRole: ownerRole, cornerRole: ownerRole }];
      }
      return [{ displayRole: role, mechanicalRole: role, cornerRole: null }];
    });
  }, [
    abilityRoleAssignments,
    activeDogWolfPlayerIds,
    dogWolfStates,
    drunkardReplacementRole,
    effectiveRoleAssignments,
    isWerewolfAttackSource,
    killSourcePlayerIds,
    killSources,
    illusionPlayerIds,
    lastNightDeadPlayerIds,
    permanentlyDead,
    playerEffects,
    playerStatuses,
    players,
    poisonedPlayerIds,
    roleAssignments,
  ]);

  const handleMimeReveal = useCallback((sourcePlayerId?: string | null) => {
    const mimeId = sourcePlayerId && roleAssignments[sourcePlayerId] === "a03"
      ? sourcePlayerId
      : mimePlayerId;
    if (!mimeId || permanentlyDead.has(mimeId)) return;
    const candidates = getMimeCopyCandidates(mimeId);
    if (candidates.length === 0) {
      toast.warning(getToast("warnNoTargets", (room?.language as Language) || "pt"));
      return;
    }
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    const localLang: Language = (room?.language as Language) || "pt";
    const definition = ROLES[pick.displayRole];
    const card: RevealCard = {
      image: definition.image,
      label: getRoleLabel(pick.displayRole, localLang),
      roleId: pick.displayRole,
      cornerRoleId: pick.cornerRole ?? undefined,
    };

    setMimeCopiedRole(pick.displayRole);
    setMimeMechanicalRole(pick.mechanicalRole);
    setMimeCornerRole(pick.cornerRole);
    setMimePowerState({ ...EMPTY_ACTOR_POWER_STATE });
    setMimeRevealCards([card]);
    setMimeRevealOpen(true);
    markScriptRoleAction("a03", mimeId, [mimeId]);
    if (gmSnapshotLoaded && room?.status === "playing") {
      const mimeSnapshot = getPlayerLogSnapshot(mimeId);
      if (mimeSnapshot) {
        const copiedLabel = pick.displayRole === pick.mechanicalRole
          ? getRoleLabel(pick.displayRole, localLang)
          : `${getRoleLabel(pick.displayRole, localLang)} (${getRoleLabel(pick.mechanicalRole, localLang)})`;
        recordGameEvent({
          action: "role_change",
          actor: mimeSnapshot,
          actorRole: "a03",
          target: { ...mimeSnapshot, role: pick.mechanicalRole },
          detail: `${getRoleLabel("a03", localLang)} -> ${copiedLabel}`,
        });
      }
    }

    if (!roomId) return;
    supabase.channel(`mime-reveal-${roomId}`).send({
      type: "broadcast",
      event: "mime-reveal",
      payload: {
        show: true,
        byPlayerId: { [mimeId]: { cards: [card] } },
      },
    });
  }, [getMimeCopyCandidates, getPlayerLogSnapshot, gmSnapshotLoaded, markScriptRoleAction, mimePlayerId, permanentlyDead, recordGameEvent, roleAssignments, room?.language, room?.status, roomId]);

  const handleCloseMimeModal = useCallback(() => {
    setMimeRevealOpen(false);
  }, []);

  // LittleGirl reveal: cards = killer of each red-X player
  const buildLittleGirlCards = useCallback((viewerPlayerId: string | null): RevealCard[] => {
    const localLang: Language = (room?.language as Language) || "pt";
    const littleGirlPoisoned = isPlayerActingPoisoned(viewerPlayerId ?? "");
    const redX = Object.entries(playerStatuses)
      .filter(([, s]) => s === "dead-this-night")
      .map(([pid]) => pid);
    if (littleGirlPoisoned) {
      return redX.map((pid) => {
        const actualSrc = killSources[pid];
        const actualKind = getLittleGirlAnswerKind(actualSrc);
        const pool = LITTLE_GIRL_POISONED_ANSWERS.filter(({ kind }) => kind !== actualKind);
        const answer = pool[Math.floor(Math.random() * pool.length)];
        const def = ROLES[answer.roleId];
        const name = players.find((p) => p.id === pid)?.name;
        const customLabels: Partial<Record<LittleGirlAnswerKind, string>> = {
          soldier: t("littleGirlSoldier", localLang),
          suicide: t("littleGirlSuicide", localLang),
          werewolves: t("littleGirlWerewolves", localLang),
        };
        return {
          name,
          image: def.image,
          label: customLabels[answer.kind] ?? getRoleLabel(answer.roleId, localLang),
          roleId: answer.roleId,
        };
      });
    }
    return redX.map((pid) => {
      const killerPlayerId = killSourcePlayerIds[pid];
      const card = resolveKillerCard(
        killSources[pid],
        roleAssignments,
        killerPlayerId && illusionPlayerIds.has(killerPlayerId) ? killerPlayerId : null,
        localLang,
      );
      const name = players.find((p) => p.id === pid)?.name;
      return { name, image: card.image, label: card.label, roleId: card.roleId };
    });
  }, [isPlayerActingPoisoned, room, roleAssignments, playerStatuses, killSources, killSourcePlayerIds, illusionPlayerIds, players]);

  const defaultLittleGirlCards = useMemo<RevealCard[]>(() => (
    buildLittleGirlCards(getRolePlayerId("v01"))
  ), [buildLittleGirlCards, getRolePlayerId]);

  const handleLittleGirlReveal = useCallback((sourcePlayerId?: string | null) => {
    const recipients = getRevealRecipientIds("v01", sourcePlayerId, "poison-sensitive");
    const sharedResult = { cards: buildLittleGirlCards(recipients[0] ?? sourcePlayerId ?? null) };
    const byPlayerId = Object.fromEntries(recipients.map((recipientId) => [recipientId, sharedResult]));
    setLittleGirlRevealCards(Object.values(byPlayerId)[0]?.cards ?? defaultLittleGirlCards);
    setLittleGirlRevealOpen(true);
    markScriptRoleAction("v01", sourcePlayerId, recipients);
    if (!roomId) return;
    supabase.channel(`little-girl-reveal-${roomId}`).send({
      type: "broadcast", event: "little-girl-reveal",
      payload: { show: true, byPlayerId },
    });
  }, [buildLittleGirlCards, defaultLittleGirlCards, getRevealRecipientIds, markScriptRoleAction, roomId]);

  const handleCloseLittleGirlModal = useCallback(() => {
    setLittleGirlRevealOpen(false);
    if (roomId) {
      supabase.channel(`little-girl-reveal-${roomId}`).send({
        type: "broadcast", event: "little-girl-reveal", payload: { show: false },
      });
    }
  }, [roomId]);

  // Lamplighter reveal: random alive limited-use char
  const handleLamplighterReveal = useCallback((sourcePlayerId?: string | null) => {
    const candidates = players.filter((p) => !permanentlyDead.has(p.id) && LIMITED_USE_ROLES.includes(abilityRoleAssignments[p.id]));
    if (candidates.length === 0) {
      toast.warning(getToast("warnNoLimitedRoles", (room?.language as Language) || "pt"));
      return;
    }
    const recipients = getRevealRecipientIds("v21", sourcePlayerId, "independent");
    const byPlayerId = Object.fromEntries(recipients.map((viewerPlayerId) => {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      const mechanicalRole = abilityRoleAssignments[pick.id];
      let role = roleAssignments[pick.id];
      const powerState = independentPowerStates[pick.id];
      let charges: boolean[] = [false, false];
      if (mechanicalRole === "e03") charges = powerState ? [powerState.shamanCharges > 0, powerState.shamanCharges > 1] : [shamanCharges > 0, shamanCharges > 1];
      else if (mechanicalRole === "v10") charges = powerState ? [powerState.paranoidCharges > 0, powerState.paranoidCharges > 1] : [paranoidCharges > 0, paranoidCharges > 1];
      else if (mechanicalRole === "v18") charges = powerState ? [powerState.angelCharges > 0, powerState.angelCharges > 1] : [angelCharges > 0, angelCharges > 1];
      else if (mechanicalRole === "m01") charges = powerState ? [powerState.bigBadWolfCharges > 0, powerState.bigBadWolfCharges > 1] : [bigBadWolfCharges > 0, bigBadWolfCharges > 1];
      else if (mechanicalRole === "s01") charges = powerState ? [powerState.cupidCharges > 0, powerState.cupidCharges > 1] : [cupidCharges > 0, cupidCharges > 1];
      else if (mechanicalRole === "m03") charges = [powerState ? powerState.vampireWolfUsed : vampireWolfUsed];
      else if (mechanicalRole === "v13") charges = powerState ? [powerState.judgeCharges > 0, powerState.judgeCharges > 1] : [judgeCharges > 0, judgeCharges > 1];
      else if (mechanicalRole === "v14") charges = powerState ? [powerState.accuserCharges > 0, powerState.accuserCharges > 1] : [accuserCharges > 0, accuserCharges > 1];
      else if (mechanicalRole === "v23") charges = [powerState ? powerState.spiderDayChangeUsed : spiderDayChangeUsed];
      else if (mechanicalRole === "m07") charges = [powerState ? powerState.motherCurseChangeUsed : motherCurseChangeUsed];
      if (isPlayerActingPoisoned(viewerPlayerId) && charges.length > 0) {
        const flipIndex = Math.floor(Math.random() * charges.length);
        charges = charges.map((checked, index) => index === flipIndex ? !checked : checked);
      } else if (illusionPlayerIds.has(pick.id)) {
        role = "a06";
        charges = [];
      }
      return [viewerPlayerId, { role, charges }];
    }));
    const gmResult = Object.values(byPlayerId)[0];
    if (gmResult) {
      setLamplighterPickedRole(gmResult.role);
      setLamplighterPickedCharges(gmResult.charges);
    }
    setLamplighterRevealOpen(true);
    for (const viewerPlayerId of recipients) {
      if (!isPlayerActingPoisoned(viewerPlayerId) && !playerEffects[viewerPlayerId]?.has("host")
        && !playerEffects[viewerPlayerId]?.has("burned") && !playerEffects[viewerPlayerId]?.has("cursed")) {
        markClothes(viewerPlayerId, ["clothes_charred"]);
      }
    }
    markScriptRoleAction("v21", sourcePlayerId, recipients);
    if (!roomId) return;
    supabase.channel(`lamplighter-reveal-${roomId}`).send({
      type: "broadcast", event: "lamplighter-reveal",
      payload: { show: true, byPlayerId },
    });
  }, [abilityRoleAssignments, players, permanentlyDead, getRevealRecipientIds, roleAssignments, independentPowerStates, shamanCharges, paranoidCharges, angelCharges, bigBadWolfCharges, cupidCharges, vampireWolfUsed, judgeCharges, accuserCharges, spiderDayChangeUsed, motherCurseChangeUsed, isPlayerActingPoisoned, illusionPlayerIds, markClothes, markScriptRoleAction, playerEffects, roomId, room?.language]);

  const handleCloseLamplighterModal = useCallback(() => {
    setLamplighterRevealOpen(false);
    if (roomId) {
      supabase.channel(`lamplighter-reveal-${roomId}`).send({
        type: "broadcast", event: "lamplighter-reveal", payload: { show: false },
      });
    }
  }, [roomId]);

  // Werewolf Seer reveal: resurrect victim, show their card
  const huntVictims = players.filter(player => playerStatuses[player.id] === "dead-this-night"
    && (killSources[player.id] === "e01" || (packHuntTargets.includes(player.id) && werewolfDeathFlags[player.id])));
  const hasHuntVictims = huntVictims.length > 0;
  const handleWerewolfSeerReveal = useCallback((werewolfSeerVictim: typeof players[number], sourcePlayerId: string) => {
    const actualRole = roleAssignments[werewolfSeerVictim.id];
    const recipients = getRevealRecipientIds("m02", sourcePlayerId);
    recordSpiderCatch(werewolfSeerVictim.id, sourcePlayerId ?? recipients[0]);
    const inPlayRoles = [...new Set(Object.values(roleAssignments))];
    const byPlayerId = Object.fromEntries(recipients.map((viewerPlayerId) => {
      let role = actualRole;
      if (isPlayerActingPoisoned(viewerPlayerId)) {
        const wrongRoles = inPlayRoles.filter((candidateRole) => candidateRole !== actualRole);
        if (wrongRoles.length > 0) role = wrongRoles[Math.floor(Math.random() * wrongRoles.length)];
      } else if (illusionPlayerIds.has(werewolfSeerVictim.id)) role = "a06";
      return [viewerPlayerId, { victimId: werewolfSeerVictim.id, role }];
    }));
    const gmResult = Object.values(byPlayerId)[0];
    setWerewolfSeerRevealedVictim({
      id: werewolfSeerVictim.id,
      name: werewolfSeerVictim.name,
      role: gmResult?.role ?? actualRole,
    });
    handlePlayerStatusChange(werewolfSeerVictim.id, "alive", undefined, sourcePlayerId);
    for (const viewerPlayerId of recipients) {
      const powerState = independentPowerStates[viewerPlayerId];
      if (powerState) handleIndependentPowerStateChange(viewerPlayerId, { ...powerState, werewolfSeerUsed: true });
      else setWerewolfSeerUsed(true);
    }
    setWerewolfSeerRevealOpen(true);
    markScriptRoleAction("m02", sourcePlayerId, recipients);
    if (!roomId) return;
    supabase.channel(`werewolf-seer-reveal-${roomId}`).send({
      type: "broadcast", event: "lv-reveal",
      payload: { show: true, byPlayerId },
    });
  }, [getRevealRecipientIds, handleIndependentPowerStateChange, handlePlayerStatusChange, illusionPlayerIds, independentPowerStates, isPlayerActingPoisoned, markScriptRoleAction, recordSpiderCatch, roleAssignments, roomId]);

  seerActionRef.current = (targetId, sourceId) => {
    const victim = huntVictims.find(player => player.id === targetId);
    if (!victim) return;
    setNightRoleUse("m02", sourceId, true);
    handleWerewolfSeerReveal(victim, sourceId);
  };

  function openSeerChoice(sourceId?: string | null) {
    const source = sourceId ?? getRolePlayerId("m02");
    if (source && !usedNightPowerKeys.has(nightPowerUseKey(nightNumber, "m02", source, 0))) {
      phone.toggle(PHONE_MODE.WEREWOLF_SEER_SAVE, `${nightNumber}:seer:${source}`, source);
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
    } else if (hasHuntVictims) phone.toggle(PHONE_MODE.VAMPIRE_WEREWOLF_TURN, `${nightNumber}:vampire:${source}`, source);
  }

  const handleCloseWerewolfSeerModal = useCallback(() => {
    setWerewolfSeerRevealOpen(false);
    if (roomId) {
      supabase.channel(`werewolf-seer-reveal-${roomId}`).send({
        type: "broadcast", event: "lv-reveal", payload: { show: false },
      });
    }
  }, [roomId]);

  // --- v23 Domador da Aranha eye reveal ---
  const buildSpiderRevealCards = useCallback((viewerPlayerId: string): RevealCard[] => {
    const localLang: Language = (room?.language as Language) || "pt";
    const spiderPoisoned = isPlayerActingPoisoned(viewerPlayerId);
    let cards: RevealCard[] = [];
    const sourceCaughtIds = spiderCaughtBySource[viewerPlayerId];
    const caughtIds = sourceCaughtIds ?? Object.entries(playerEffects)
      .filter(([, e]) => e.has("caught") || e.has("caught_dog"))
      .map(([pid]) => pid);
    if (spiderPoisoned) {
      // Per caught slot, show a random in-play role that is NOT the actual caught role
      const inPlay = [...new Set(Object.values(roleAssignments))];
      const targets = caughtIds.length > 0 ? caughtIds : [null];
      cards = targets.map((pid) => {
        const actual = pid ? roleAssignments[pid] : undefined;
        const pool = inPlay.filter((r) => r !== actual);
        const r = (pool.length > 0 ? pool : inPlay)[Math.floor(Math.random() * Math.max(1, (pool.length || inPlay.length)))];
        const def = ROLES[r];
        return { image: def?.image || villagerIcon, label: def ? getRoleLabel(r, localLang) : "?", roleId: r };
      });
    } else {
      cards = caughtIds.map((pid) => {
        let role = roleAssignments[pid];
        if (illusionPlayerIds.has(pid)) role = "a06";
        const def = ROLES[role];
        return { image: def?.image || villagerIcon, label: def ? getRoleLabel(role, localLang) : "?", roleId: role };
      });
    }
    return cards;
  }, [room, roleAssignments, playerEffects, illusionPlayerIds, isPlayerActingPoisoned, spiderCaughtBySource]);

  const handleSpiderReveal = useCallback((sourcePlayerId?: string | null) => {
    const recipients = getRevealRecipientIds("v23", sourcePlayerId, "poison-sensitive");
    const sharedResult = { cards: buildSpiderRevealCards(recipients[0] ?? sourcePlayerId ?? "") };
    const byPlayerId = Object.fromEntries(recipients.map((recipientId) => [recipientId, sharedResult]));
    setSpiderRevealCards(Object.values(byPlayerId)[0]?.cards ?? []);
    setSpiderRevealOpen(true);
    markScriptRoleAction("v23", sourcePlayerId, recipients);
    if (!roomId) return;
    supabase.channel(`spider-reveal-${roomId}`).send({
      type: "broadcast", event: "spider-reveal",
      payload: { show: true, byPlayerId },
    });
  }, [buildSpiderRevealCards, getRevealRecipientIds, markScriptRoleAction, roomId]);

  const handleCloseSpiderModal = useCallback(() => {
    setSpiderRevealOpen(false);
    if (roomId) {
      supabase.channel(`spider-reveal-${roomId}`).send({
        type: "broadcast", event: "spider-reveal", payload: { show: false },
      });
    }
  }, [roomId]);

  // --- f02 Espião eye reveal ---
  const handleSpyReveal = useCallback((sourcePlayerId?: string | null) => {
    const localLang: Language = (room?.language as Language) || "pt";
    const recipients = getRevealRecipientIds("f02", sourcePlayerId, "independent");
    const pickedPlayerIds = new Set<string>();
    const inPlayRoles = new Set(Object.values(roleAssignments));
    const allRoles: RoleId[] = Object.keys(ROLES) as RoleId[];
    const notInPlay = allRoles.filter((role) => !inPlayRoles.has(role));
    const byPlayerId: Record<string, { cards: RevealCard[] }> = {};
    for (const viewerPlayerId of recipients) {
      let cards: RevealCard[];
      if (isPlayerActingPoisoned(viewerPlayerId)) {
        const chosen = notInPlay.length > 0
          ? notInPlay[Math.floor(Math.random() * notInPlay.length)]
          : "l01";
        const definition = ROLES[chosen];
        cards = [{ image: definition.image, label: getRoleLabel(chosen, localLang), roleId: chosen }];
      } else {
        const candidates = players.filter((player) => (
          player.seat_position !== null
          && !playerEffects[player.id]?.has("spied_on")
          && !pickedPlayerIds.has(player.id)
        ));
        if (candidates.length === 0) {
          cards = [];
        } else {
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          pickedPlayerIds.add(pick.id);
          let role = roleAssignments[pick.id];
          if (illusionPlayerIds.has(pick.id)) role = "a06";
          const definition = ROLES[role];
          cards = [{ image: definition?.image || villagerIcon, label: definition ? getRoleLabel(role, localLang) : "?", roleId: role }];
        }
      }
      byPlayerId[viewerPlayerId] = { cards };
    }
    if (Object.values(byPlayerId).every((result) => result.cards.length === 0)) {
      toast.warning(getToast("warnAllSpied", (room?.language as Language) || "pt"));
      return;
    }
    if (pickedPlayerIds.size > 0) {
      setPlayerEffects((prev) => {
        const next = { ...prev };
        for (const pickedPlayerId of pickedPlayerIds) {
          const current = new Set(next[pickedPlayerId] || []);
          current.add("spied_on");
          next[pickedPlayerId] = current;
        }
        return next;
      });
    }
    setSpyRevealCards(Object.values(byPlayerId)[0]?.cards ?? []);
    setSpyRevealOpen(true);
    markScriptRoleAction("f02", sourcePlayerId, recipients);
    if (!roomId) return;
    supabase.channel(`spy-reveal-${roomId}`).send({
      type: "broadcast", event: "spy-reveal",
      payload: { show: true, byPlayerId },
    });
  }, [room?.language, getRevealRecipientIds, roleAssignments, players, playerEffects, isPlayerActingPoisoned, illusionPlayerIds, markScriptRoleAction, roomId]);

  const handleCloseSpyModal = useCallback(() => {
    setSpyRevealOpen(false);
    if (roomId) {
      supabase.channel(`spy-reveal-${roomId}`).send({
        type: "broadcast", event: "spy-reveal", payload: { show: false },
      });
    }
  }, [roomId]);


  // HouseMaid distance text (dynamic). Ignores perma-dead players for the seat-distance count.
  const houseMaidDynamicText = useMemo(() => {
    const houseMaidId = Object.entries(effectiveRoleAssignments).find(([playerId, role]) => role === "v20" && !permanentlyDead.has(playerId))?.[0];
    if (!houseMaidId) return undefined;
    const houseMaidPoisoned = isPlayerPoisoned(houseMaidId);
    const sorted = players
      .filter((p) => p.seat_position !== null && !permanentlyDead.has(p.id))
      .sort((a, b) => a.seat_position! - b.seat_position!);
    const empIdx = sorted.findIndex((p) => p.id === houseMaidId);

    let distances: number[] = [];
    if (houseMaidPoisoned) {
      const resultCount = Math.max(1, poisonedPlayerIds.size);
      distances = Array.from({ length: resultCount }, () => (
        Math.floor(Math.random() * Math.max(1, Math.floor(sorted.length / 2))) + 1
      )).sort((left, right) => left - right);
    } else if (poisonedPlayerIds.size > 0 && empIdx !== -1) {
      distances = getCircularDistances(
        houseMaidId,
        sorted.map((player) => player.id),
        poisonedPlayerIds,
      );
    }
    if (distances.length === 0) return undefined;
    const lng2: Language = (room?.language as Language) || "pt";
    const baseLine = getScripts(lng2).normalNight
      .find((line) => line.requires?.length === 1 && line.requires[0] === "v20")
      ?.text.replace(/\.$/, "") ?? "";
    return `${baseLine}: ${distances.join(", ")}`;
  }, [effectiveRoleAssignments, players, poisonedPlayerIds, permanentlyDead, room?.language, isPlayerPoisoned]);


  // Tribunal lines
  const tribunalLines = useMemo(() => {
    const lines: string[] = [];
    const lng: Language = (room?.language as Language) || "pt";
    const diedSimple = t("diedSimple", lng);
    const diedOfTetanus = t("diedOfTetanus", lng);
    const has2Votes = t("has2VotesAgainst", lng);
    const votesDouble = t("votesDouble", lng);
    const noVote = t("noVote", lng);

    if (paranoidKillName) {
      lines.push(`{${paranoidKillName}} ${diedSimple}`);
    }

    for (const [pid, src] of Object.entries(killSources)) {
      if (src !== "v07") continue;
      if (playerStatuses[pid] !== "dead-this-night") continue;
      const name = players.find((p) => p.id === pid)?.name;
      if (name) lines.push(`{${name}} ${diedOfTetanus}`);
    }

    for (const [pid, effects] of Object.entries(playerEffects)) {
      const name = players.find(p => p.id === pid)?.name;
      if (!name) continue;
      if (effects.has("vote_against")) lines.push(`{${name}} ${has2Votes}`);
      if (effects.has("vote_double")) lines.push(`{${name}} ${votesDouble}`);
      if (effects.has("vote_revoked")) lines.push(`{${name}} ${noVote}`);
      if (effects.has("devil_advocate_execution")) lines.push(`{${name}} ${getEffectLabel("devil_advocate_execution", lng)}`);
    }

    for (const poisonedId of poisonedPlayerIds) {
      const poisonedRole = abilityRoleAssignments[poisonedId];
      if (poisonedRole === "t06" && !permanentlyDead.has(poisonedId)
        && playerStatuses[poisonedId] !== "dead" && playerStatuses[poisonedId] !== "dead-this-night") {
        const name = players.find((player) => player.id === poisonedId)?.name;
        if (name) lines.push(`{${name}} ${t("bureaucratPoisoned", lng)}`);
      }
      if (poisonedRole === "v12" && poisonedId !== mimePlayerId) {
        const name = players.find(p => p.id === poisonedId)?.name;
        if (name && !(playerEffects[poisonedId]?.has("vote_double"))) {
          lines.push(`{${name}} ${votesDouble}`);
        }
      }
    }

    for (const [pid, role] of Object.entries(effectiveRoleAssignments)) {
      if (role === "v13" && permanentlyDead.has(pid)) {
        const source = killSources[pid];
        if (source !== "executado") {
          const name = players.find(p => p.id === pid)?.name;
          if (name) lines.push(`{${name}} (${getRoleLabel("v13", lng)}) ${votesDouble}`);
        }
      }
    }

    for (const [pid, role] of Object.entries(effectiveRoleAssignments)) {
      if (role === "m04" && permanentlyDead.has(pid)) {
        const source = killSources[pid];
        if (source === "executado") {
          const name = players.find(p => p.id === pid)?.name;
          if (name) lines.push(`{${name}} (${getRoleLabel("m04", lng)}) ${votesDouble}`);
        }
      }
    }

    return lines;
  }, [abilityRoleAssignments, effectiveRoleAssignments, playerEffects, players, poisonedPlayerIds, permanentlyDead, killSources, paranoidKillName, playerStatuses, room?.language, mimePlayerId]);

  // Day dead names
  const dayDeadNames = useMemo(() => {
    return lastNightDeadPlayerIds
      .map(pid => players.find(p => p.id === pid)?.name)
      .filter(Boolean) as string[];
  }, [lastNightDeadPlayerIds, players]);

  const deathTriggeredSourcePlayerIds = useMemo(() => ({
    colossusAttacked: colossusAttackedPlayerIds,
    hunterDied: lastNightDeadPlayerIds.filter((playerId) => (
      roleAssignments[playerId] === "v08"
      || abilityRoleAssignments[playerId] === "v08"
      || (playerId === actorPlayerId && effectiveActorCopiedRole === "v08")
    )),
    soldierDied: lastNightDeadPlayerIds.filter((playerId) => playerEffects[playerId]?.has("soldier")),
    spiderWebbedDied: spiderWebbedDiedSourcePlayerIds,
  }), [colossusAttackedPlayerIds, abilityRoleAssignments, actorPlayerId, effectiveActorCopiedRole, lastNightDeadPlayerIds, playerEffects, roleAssignments, spiderWebbedDiedSourcePlayerIds]);

  // Condition keys for conditional script lines
  const conditionKeys = useMemo(() => {
    const keys: Record<string, boolean> = {};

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
        && playerStatuses[player.id] !== "dead"
        && playerStatuses[player.id] !== "dead-this-night",
      werewolfTurned: !!playerEffects[player.id]?.has("werewolf_turned"),
    }));
    keys["whitewolfSolo"] = !!whiteWolfId && !hasOtherLivingWerewolf(whiteWolfPlayers, whiteWolfId);
    keys.cubSecondHunt = cubSecondHunt && !astronomerBlocksWerewolvesTonight;
    keys["astronomerBlocksWerewolvesTonight"] = astronomerBlocksWerewolvesTonight;

    const enemyPlayerIds = Object.entries(playerEffects)
      .filter(([, e]) => e.has("enemy"))
      .map(([pid]) => pid);
    keys["enemyDied"] = nightNumber === 1 ? false : enemyPlayerIds.some(pid => lastNightDeadPlayerIds.includes(pid));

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
      || cupidCharges < 2
      || Object.entries(independentPowerStates)
        .some(([playerId, state]) => abilityRoleAssignments[playerId] === "s01" && state.cupidCharges < 2)
    );

    // Big Bad Wolf has charges
    keys["bigBadWolfHasCharges"] = mimeMechanicalRole === "m01" || bigBadWolfCharges < 2 || Object.entries(independentPowerStates)
      .some(([playerId, state]) => abilityRoleAssignments[playerId] === "m01" && state.bigBadWolfCharges < 2);

    const hasWerewolfVictim = hasHuntVictims;
    keys["vampireWolfHasCharges"] = hasWerewolfVictim && (
      mimeMechanicalRole === "m03" || !vampireWolfUsed || Object.entries(independentPowerStates)
        .some(([playerId, state]) => abilityRoleAssignments[playerId] === "m03" && !state.vampireWolfUsed)
    );
    keys["werewolfSeerHasCharges"] = hasWerewolfVictim;

    // v23 Domador da Aranha — webbed target became perma-dead (need to choose a new one)
    keys["spiderWebbedDied"] = spiderWebbedDied;
    // v23 — at least one player has 'caught' effect this night
    keys["spiderHasCaught"] = Object.values(playerEffects).some((e) => e.has("caught") || e.has("caught_dog"));

    // f02 Espião — not all in-game players have been spied
    const inGamePlayerIds = players.filter((p) => p.seat_position !== null).map((p) => p.id);
    keys["spyHasUnseen"] = inGamePlayerIds.some((pid) => !(playerEffects[pid]?.has("spied_on")));

    // Betrayed Secret Lover: as01b is in game, poisoned, and has the lover effect.
    const secretLoverId = Object.entries(effectiveRoleAssignments).find(([, r]) => r === "as01b")?.[0];
    keys["secretLoverBetrayed"] = !!(secretLoverId && isPlayerPoisoned(secretLoverId) && playerEffects[secretLoverId]?.has("lover"));

    return keys;
  }, [cubSecondHunt, abilityRoleAssignments, astronomerBlocksWerewolvesTonight, deathTriggeredSourcePlayerIds, effectiveRoleAssignments, getRolePlayerId, independentPowerStates, playerStatuses, lastNightDeadPlayerIds, permanentlyDead, killSources, playerEffects, nightNumber, poisonedPlayerIds, cupidCharges, bigBadWolfCharges, vampireWolfUsed, hasHuntVictims, players, isPlayerPoisoned, mimeMechanicalRole, spiderWebbedDied]);

  const lang = coerceLanguage(room?.language);
  const roleLabel = useCallback((id: RoleId) => getRoleLabel(id, lang), [lang]);
  const tt = useCallback((key: Parameters<typeof t>[0]) => t(key, lang), [lang]);
  const gmRoomCopy = getTranslation(lang).ui.gmRoom;
  const gameLogLabel = gmRoomCopy.gameLog;
  const roomDisplayLabel = gmRoomCopy.roomDisplay;
  const pendingPlayerActionRequest = useMemo(() => {
    if (hideScreenMode || room?.status !== "playing") return null;
    return uncertainPlayerAction ?? pruneResolvedPlayerActionState(playerActionState).requests[0] ?? null;
  }, [hideScreenMode, playerActionState, pruneResolvedPlayerActionState, room?.status, uncertainPlayerAction]);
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
  const victoryPlayers = useMemo<VictoryPlayer[]>(() => players
    .filter((player) => player.seat_position !== null && !!effectiveRoleAssignments[player.id])
    .map((player) => {
      const dogState = dogWolfStates[player.id];
      const ownerPlayerId = dogState?.ownerPlayerId;
      const effects = new Set<StatusEffect>(playerEffects[player.id] || []);
      if (player.traveller_alignment === "evil") effects.add("evil_being");
      if (ownerPlayerId && !dogState.objectiveRoleOverride) {
        for (const effect of playerEffects[ownerPlayerId] || []) effects.add(effect);
      }
      return {
        id: player.id,
        soloMustBeLast: roleAssignments[player.id] === "t08" && alignmentOverrides[player.id] === "s02",
        characterRole: abilityRoleAssignments[player.id],
        role: objectiveRoleAssignments[player.id],
        alive: !permanentlyDead.has(player.id),
        effects,
      };
    }), [alignmentOverrides, roleAssignments, abilityRoleAssignments, dogWolfStates, effectiveRoleAssignments, objectiveRoleAssignments, players, permanentlyDead, playerEffects]);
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
  }, [rolesConfirmed, detectedWinKind, declinedAutomaticVictory, victoryStateSignature]);

  if (!room) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
        <p className="text-muted-foreground font-display" role="status">
          {tt(roomLoadError === "missing" ? "roomNotFound" : roomLoadError === "connection" ? "roomLoadError" : "loading")}
        </p>
        {roomLoadError === "connection" && <Button variant="secondary" onClick={() => {
          setRoomLoadError(null);
          setRoomLoadAttempt((attempt) => attempt + 1);
        }}>{tt("retry")}</Button>}
      </div>
    );
  }

  const unseatedPlayers = players.filter((p) => p.seat_position === null);
  const isPlaying = room.status === "playing";
  const travellerRequests = players.filter((player) => player.is_traveller && player.traveller_state === "requested");
  const assigningTravellers = players.filter((player) => (
    player.is_traveller && player.traveller_state === "assigning" && !player.character
  ));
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
  const phoneView = phone.session && phone.session.mode !== PHONE_MODE.MONKEY_TAMER_REVEAL
    && phone.session.mode !== PHONE_MODE.FOX_TAMER_CHECK
    && phone.session.mode !== PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK
    && phone.session.mode !== PHONE_MODE.WASHERWOMAN_CHECK
    && phone.session.mode !== PHONE_MODE.GYPSY_POISON_CHECK
    && phone.session.mode !== PHONE_MODE.GAMBLER_GUESS
    ? getPhoneView(phone.session, phone.session.participantIds[0], phoneWorld) : null;
  const playerActionModal: GMPlayerActionModalMode | null = completedPlayerActionMirror ?? actionMirrors.mode;
  const activeGmActionId = phone.session?.id ?? playerActionModal?.id ?? null;

  return (
    <LanguageContext.Provider value={lang}>
    <OpaqueModalBackdropContext.Provider value={true}>
    <div className="min-h-screen p-4">
      {travellerRequests[0] && !hideScreenMode && (
        <TravellerRequestPanel
          player={travellerRequests[0]}
          language={lang}
          onAccept={() => void acceptTraveller(travellerRequests[0].id)}
          onDeny={() => void denyTraveller(travellerRequests[0].id)}
        />
      )}
      <TravellerInviteModal open={travellerInviteOpen} onClose={() => setTravellerInviteOpen(false)} joinUrl={travellerJoinUrl} language={lang} />
      {revealingTraveller?.traveller_role && revealingTraveller.traveller_alignment && !hideScreenMode && (
        <TravellerAlignmentModal
          open
          language={lang}
          alignment={revealingTraveller.traveller_alignment}
          roleId={revealingTraveller.traveller_role as RoleId}
          gmMirror
          players={players.filter((player) => player.seat_position !== null).map((player) => ({
            id: player.id,
            name: player.name,
            isAlive: !permanentlyDead.has(player.id),
            isWerewolf: WEREWOLF_ROLES.includes(objectiveRoleAssignments[player.id]) || !!playerEffects[player.id]?.has("werewolf_turned"),
          }))}
          onAcknowledge={() => void acknowledgeTravellerReveal(revealingTraveller.id)}
        />
      )}
      <GameModalMinimizeContext.Provider value={activeGmActionId ? {
        minimized: minimizedGmActionId === activeGmActionId,
        onMinimize: () => setMinimizedGmActionId(activeGmActionId),
      } : null}>
      {phone.session?.mode === PHONE_MODE.MONKEY_TAMER_REVEAL && !hideScreenMode && (
        <MonkeyRevealModal key={phone.session.id}
          session={getPhoneView(phone.session, phone.session.participantIds[0], phoneWorld)!}
          language={lang} onConfirm={phone.confirmMonkey} onClose={phone.close}
          onRoleClick={(roleId) => openRulebook(roleId)} />
      )}
      {phone.session?.mode === PHONE_MODE.FOX_TAMER_CHECK && !hideScreenMode && (
        <FoxRevealModal key={phone.session.id}
          session={getPhoneView(phone.session, phone.session.participantIds[0], phoneWorld)!}
          language={lang} onConfirm={phone.confirmFox} onClose={phone.close} />
      )}
      {phone.session?.mode === PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK && !hideScreenMode && (
        <InvestigatorRevealModal key={phone.session.id}
          session={getPhoneView(phone.session, phone.session.participantIds[0], phoneWorld)!}
          language={lang} onConfirm={phone.confirmInvestigator} onClose={phone.close} />
      )}
      {phone.session?.mode === PHONE_MODE.WASHERWOMAN_CHECK && !hideScreenMode && (
        <WasherwomanRevealModal key={phone.session.id}
          session={getPhoneView(phone.session, phone.session.participantIds[0], phoneWorld)!}
          language={lang} onConfirm={phone.confirmWasherwoman} onClose={phone.close} />
      )}
      {phone.session?.mode === PHONE_MODE.GYPSY_POISON_CHECK && !hideScreenMode && (
        <GypsyRevealModal key={phone.session.id}
          session={getPhoneView(phone.session, phone.session.participantIds[0], phoneWorld)!}
          language={lang} onConfirm={phone.confirmGypsy} onClose={phone.close} />
      )}
      {phone.session?.mode === PHONE_MODE.GAMBLER_GUESS && !hideScreenMode && (
        <GamblerGuessModal key={phone.session.id}
          session={getPhoneView(phone.session, phone.session.participantIds[0], phoneWorld)!}
          language={lang}
          onConfirmPlayers={(playerIds) => phone.sendGM("confirm", playerIds[0], playerIds)}
          onConfirmRole={(roleId) => phone.sendGM("guess", undefined, undefined, roleId)}
          onClose={() => phone.sendGM("close")} onReopen={() => phone.sendGM("reopen")} />
      )}
      {phoneView && phone.session && !hideScreenMode && !displayedPlayerActionRequest && (
        <GMPhoneActionModal session={phone.session} view={phoneView} language={lang}
          onClose={phone.close} onSend={phone.sendGM}
          onResolveHunt={phone.resolveHunt} onResolveColossus={phone.resolveColossus}
          onResolvePriest={phone.resolvePriest} onRoleClick={(roleId) => openRulebook(roleId)} />
      )}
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
      <div className="w-full space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 max-w-7xl mx-auto">
          <div>
            <div className="flex items-center gap-2">
              <img src={villagerIcon} alt="" className="h-6 w-6 opacity-60" />
              <h1 className="font-display text-2xl md:text-3xl font-bold text-gradient-blood">
                {tt("gameMaster")}
              </h1>
            </div>
            <p className="text-muted-foreground/40 text-xs font-body">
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
            <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-md border border-border bg-card/40 p-1">
              <Button
                type="button"
                variant="secondary"
                size="icon"
                onClick={resetRoom}
                title={tt("resetRoom")}
                aria-label={tt("resetRoom")}
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                onClick={cleanupOldRooms}
                title={tt("cleanupOldRooms")}
                aria-label={tt("cleanupOldRooms")}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                onClick={openRoomDisplay}
                title={roomDisplayLabel}
                aria-label={roomDisplayLabel}
              >
                <MonitorUp className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="text-destructive hover:text-destructive"
                onClick={endRoom}
                title={tt("endRoom")}
                aria-label={tt("endRoom")}
              >
                <X className="h-4 w-4" />
              </Button>
              <div className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                onClick={() => setWinPickerOpen(true)}
                title={getGameOver("manualGameOver", lang)}
                aria-label={getGameOver("manualGameOver", lang)}
              >
                <Trophy className="h-4 w-4" />
              </Button>
              <div className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                onClick={() => setGameLogOpen(true)}
                title={gameLogLabel}
                aria-label={gameLogLabel}
              >
                <ScrollText className="h-4 w-4" />
              </Button>
              <SkinPackSelectButton language={lang} />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                onClick={() => openRulebook()}
                title={tt("rulebook")}
                aria-label={tt("rulebook")}
              >
                <BookOpen className="h-4 w-4" />
              </Button>
              <div className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                onClick={() => setHideScreenMode((value) => !value)}
                title={hideScreenMode ? tt("showSensitiveScreen") : tt("hideScreen")}
                aria-label={hideScreenMode ? tt("showSensitiveScreen") : tt("hideScreen")}
              >
                {hideScreenMode ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </Button>
            </div>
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

        {/* Main content layout */}
        {isPlaying ? (
          <>
            {/* Circle - full width when playing */}
            <div className="relative w-full">
            <div className="w-full flex justify-center overflow-x-auto">
              {players.length > 0 ? (
                <PlayerCircle
                  players={players}
                  totalSlots={seatedPlayersCount}
                  onDropPlayer={updateSeatPosition}
                  isGM
                  roleAssignments={rolesAssigned ? displayRoleAssignments : undefined}
                  abilityRoleAssignments={rolesAssigned ? abilityRoleAssignments : undefined}
                  colossusReadyPlayerIds={colossusReadyPlayerIds}
                  usedTravellerPowerIds={usedTravellerPowerIds}
                  onTravellerPowerUsedToggle={toggleTravellerPowerUsed}
                  bureaucratUsesByPlayer={bureaucratUsesByPlayer}
                  onBureaucratUseToggle={toggleBureaucratUse}
                  baseRoleAssignments={rolesAssigned ? roleAssignments : undefined}
                  objectiveRoleAssignments={rolesAssigned ? objectiveRoleAssignments : undefined}
                  playerStatuses={playerStatuses}
                  permanentlyDead={permanentlyDead}
                  onPlayerStatusChange={handlePlayerStatusChange}
                  isPlaying={isPlaying}
                  poisonedPlayerId={poisonedPlayerId}
                  poisonedPlayerIds={poisonedPlayerIds}
                  actingPoisonedPlayerIds={actingPoisonedPlayerIds}
                  gameCyclePhase={gameCyclePhase}
                  illusionPlayerId={illusionPlayerId}
                  illusionPlayerIds={illusionPlayerIds}
                  onSetIllusion={handleSetIllusion}
                  isWitchPermaDead={isWitchPermaDead}
                  isPuppeteer={isPuppeteer}
                  shamanCharges={shamanCharges}
                  onShamanChargeToggle={(index) => { setNightRoleUse("e03", null, shamanCharges <= index, index); handleShamanChargeToggle(index); }}
                  foxDisabled={foxDisabled}
                  onFoxDisabledToggle={() => { setNightRoleUse("v04", null, !foxDisabled); setFoxDisabled((v) => !v); }}
                  monkeyDisabled={monkeyDisabled}
                  onMonkeyDisabledToggle={() => { setNightRoleUse("v26", null, !monkeyDisabled); setMonkeyDisabled((v) => !v); }}
                  showFoxCheckbox={nightNumber > 1}
                  nightNumber={nightNumber}
                  playerEffects={displayedPlayerEffects}
                  availableEffects={getAvailableEffects}
                  onToggleEffect={toggleEffect}
                  onStopCopying={(playerId) => {
                    if (playerId !== boneCollectorPlayerId) return;
                    setBoneCollectorCopiedRole(null);
                    setBoneCollectorCopiedPlayerId(null);
                    setBoneCollectorCopyExpiresAfterNight(null);
                    setBoneCollectorPowerState({ ...EMPTY_ACTOR_POWER_STATE });
                    setUsedTravellerPowerIds((previous) => {
                      const next = new Set(previous);
                      next.delete(playerId);
                      return next;
                    });
                    setDogWolfStates((previous) => {
                      const next = { ...previous };
                      delete next[playerId];
                      return next;
                    });
                  }}
                  onExecute={handleExecute}
                  onExile={handleExile}
                  exiledPlayerIds={exiledTravellerIds}
                  insertionPlayerId={placementTraveller?.id}
                  onInsertPlayer={(playerId, afterPosition) => void insertTravellerAfter(playerId, afterPosition)}
                  onDragAction={handleDragAction}
                  judgeCharges={judgeCharges}
                  onJudgeChargeToggle={(idx) => { setNightRoleUse("v13", null, judgeCharges <= idx, idx); setJudgeCharges(prev => prev > idx ? idx : idx + 1); }}
                  accuserCharges={accuserCharges}
                  onAccuserChargeToggle={(idx) => { setNightRoleUse("v14", null, accuserCharges <= idx, idx); setAccuserCharges(prev => prev > idx ? idx : idx + 1); }}
                  bigBadWolfCharges={bigBadWolfCharges}
                  onBigBadWolfChargeToggle={(idx) => { setNightRoleUse("m01", null, bigBadWolfCharges <= idx, idx); handleBigBadWolfChargeToggle(idx); }}
                  cupidCharges={cupidCharges}
                  onCupidChargeToggle={(idx) => { setNightRoleUse("s01", null, cupidCharges <= idx, idx); handleCupidChargeToggle(idx); }}
                  showCupidCheckboxes={nightNumber > 1}
                  spiderDayChangeUsed={spiderDayChangeUsed}
                  onSpiderDayChangeToggle={() => { setNightRoleUse("v23", null, !spiderDayChangeUsed); setSpiderDayChangeUsed((value) => !value); }}
                  motherCurseChangeUsed={motherCurseChangeUsed}
                  onMotherCurseChangeToggle={() => { setNightRoleUse("m07", null, !motherCurseChangeUsed); setMotherCurseChangeUsed((value) => !value); }}
                  motherCurseActionSourcePlayerIds={new Set(motherCurseActionSourcePlayerIds)}
                  vampireWolfUsed={vampireWolfUsed}
                  onVampireWolfToggle={() => toggleVampireChoice()}
                  vampireVictimKeepsPower={vampireVictimKeepsPower}
                  onVampireVictimToggle={() => setVampireVictimKeepsPower((v) => !v)}
                  hideSensitiveInfo={hideScreenMode}
                  actorIdolUses={actorIdolUses}
                  actorCopyActive={!!effectiveActorCopiedRole}
                  actorCopiesDrunkard={effectiveActorCopiedRole === "a01"}
                  onActorIdolUseToggle={(idx) => setActorIdolUses((uses) => uses > idx ? idx : idx + 1)}
                  onActorPowerStateChange={handleActorPowerStateChange}
                  independentPowerStates={independentPowerStates}
                  onIndependentPowerStateChange={(playerId, state) => {
                    const role = abilityRoleAssignments[playerId];
                    if (role === "m03" && state.vampireWolfUsed !== independentPowerStates[playerId]?.vampireWolfUsed) {
                      toggleVampireChoice(playerId);
                      return;
                    }
                    const change = changedPowerUse(independentPowerStates[playerId] ?? EMPTY_ACTOR_POWER_STATE, state);
                    if (role && change) change.indexes.forEach((index) => setNightRoleUse(role, playerId, change.used, index));
                    handleIndependentPowerStateChange(playerId, state);
                  }}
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
                retryLabel={uncertainPlayerAction?.id === displayedPlayerActionRequest.id ? tt("retry") : undefined}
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
              <div className="max-w-sm mx-auto rounded-lg border border-border/30 bg-card/50 p-4 text-center">
                <p className="font-display text-2xl tracking-widest">
                  {effectiveGMPhase === "night"
                    ? `${tt("night")} ${nightNumber}`
                    : effectiveGMPhase === "day"
                    ? `${tt("day")} ${nightNumber}`
                    : `${tt("tribunal")} ${nightNumber}`}
                </p>
                {visibleTimerState && (
                  <>
                    <p className={`font-display text-5xl tracking-wider mt-3 ${visibleTimerState.timeLeft <= 30 ? "text-destructive" : "text-foreground"}`}>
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
            <div className={`${hideScreenMode ? "hidden" : "grid"} grid-cols-1 lg:grid-cols-2 gap-6 max-w-7xl mx-auto`}>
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
                    onPhoneToggle={phone.toggle}
                    activePhoneLineKey={phone.session?.lineKey}
                    shamanCharges={shamanCharges}
                    onShamanChargeToggle={handleShamanChargeToggle}
                    lastNightDeadPlayerIds={lastNightDeadPlayerIds}
                    players={players}
                    onFortuneTellerReveal={handleFortuneTellerReveal}
                    onLittleGirlReveal={handleLittleGirlReveal}
                    onLamplighterReveal={handleLamplighterReveal}
                    onWerewolfSeerReveal={hasHuntVictims ? openSeerChoice : undefined}
                    onMimeReveal={handleMimeReveal}
                    houseMaidDynamicText={houseMaidDynamicText}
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
                    onIndependentPowerStateChange={(playerId, state) => {
                      const role = abilityRoleAssignments[playerId];
                      if (role === "m03" && state.vampireWolfUsed !== independentPowerStates[playerId]?.vampireWolfUsed) { toggleVampireChoice(playerId); return; }
                      const change = changedPowerUse(independentPowerStates[playerId] ?? EMPTY_ACTOR_POWER_STATE, state);
                      if (role && change) change.indexes.forEach((index) => setNightRoleUse(role, playerId, change.used, index));
                      handleIndependentPowerStateChange(playerId, state);
                    }}
                    drunkardMechanicPlayerIds={drunkardMechanicPlayerIds}
                    boneCollectorPlayerId={boneCollectorPlayerId}
                    boneCollectorCopiedRole={boneCollectorCopiedRole}
                    boneCollectorAbilityRole={boneCollectorPlayerId ? abilityRoleAssignments[boneCollectorPlayerId] ?? null : null}
                    boneCollectorHasWebbedPlayer={!!(boneCollectorPlayerId && (sourcedEffectTargets[boneCollectorPlayerId]?.webbed || sourcedEffectTargets[boneCollectorPlayerId]?.webbed_dog))}
                  />
                ) : (
                  <DayTribunalPanel
                    ref={dayPanelRef}
                    nightNumber={nightNumber}
                    alivePlayers={players.filter((p) => !permanentlyDead.has(p.id) && playerStatuses[p.id] !== "dead-this-night").length}
                    travellerCount={players.filter((player) => player.is_traveller && player.seat_position !== null).length}
                    totalPlayers={seatedPlayersCount}
                    onStartNight={startNextNight}
                    onStartTribunal={startTribunal}
                    gamePhase={dayPhase}
                    onPhaseChange={setDayPhase}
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
                )}
              </div>

              {/* Player list (right) */}
              <div className="space-y-4">
                <h2 className="font-display text-sm tracking-widest uppercase text-muted-foreground">{tt("playersHeader")}</h2>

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
                      const isThisWitchPoisoned = mechanicalRoleId === "e02" && isThisPoisoned;
                      const isShaman = mechanicalRoleId === SHAMAN_ROLE;
                      const isFox = mechanicalRoleId === ("v04" as RoleId);
                      const isShamanPoisoned = mechanicalRoleId === SHAMAN_ROLE && isPlayerActingPoisoned(player.id);
                      const independentPowerState = independentPowerStates[player.id];
                      const updateIndependentPowerState = (powerState: ActorPowerState) => (
                        handleIndependentPowerStateChange(player.id, powerState)
                      );
                      const effects = displayedPlayerEffects[player.id] || new Set<StatusEffect>();
                      const isBurned = effects.has("burned");
                      const isWerewolfTurned = effects.has("werewolf_turned");
                      const isEvilBeing = effects.has("evil_being");
                      const objectiveRoleId = objectiveRoleAssignments[player.id] ?? mechanicalRoleId;
                      const accent = CHARACTER_ACCENT[getCharacterAffiliation(baseRoleId ?? roleId, objectiveRoleId, effects, nightNumber)];
                      const defaultObjectiveEffects: StatusEffect[] = objectiveRoleId
                        ? WEREWOLF_ROLES.includes(objectiveRoleId)
                          ? ["werewolf_turned"]
                          : EVIL_ROLES.includes(objectiveRoleId)
                          ? ["evil_being"]
                          : []
                        : [];
                      const visibleEffectIcons = [
                        ...defaultObjectiveEffects,
                        ...Array.from(effects).filter((effect) => !defaultObjectiveEffects.includes(effect)),
                      ];
                      const hasHostileObjectiveMarker = defaultObjectiveEffects.length > 0 || isWerewolfTurned || isEvilBeing;

                      const borderClass = isDuplicate
                        ? "border-yellow-500"
                        : isBurned
                        ? "border-orange-500"
                        : isThisIllusion
                        ? "border-purple-500"
                        : isThisPoisoned
                        ? "border-green-500"
                        : status === "dead-this-night"
                        ? "border-destructive"
                        : accent.border;

                      const rowContent = (
                        <div
                          className={`flex items-center gap-2 bg-card border rounded-lg p-2 ${borderClass} ${isPermanentDead ? "opacity-40 grayscale" : ""} ${hasHostileObjectiveMarker ? "shadow-[0_0_12px_hsl(var(--destructive)/0.45)]" : ""} ${listDragProps.draggable ? "cursor-grab active:cursor-grabbing" : ""}`}
                          onDrop={(e) => handleListDrop(e, player.id)}
                          onDragEnter={handleListDragOver}
                          onDragOver={handleListDragOver}
                          {...listDragProps}
                        >
                          {roleDef && roleId && (
                            <div className="relative w-8 h-8 flex-shrink-0">
                              <img
                                src={resolveRoleImage(roleId, {
                                  skinPackId,
                                  flexible: {
                                    objectiveRoleId,
                                    effects,
                                    nightNumber,
                                  },
                                }).src}
                                alt={roleLabel(roleId)}
                                className={`w-8 h-8 rounded ${isPermanentDead ? "grayscale" : ""}`}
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
                              {isThisIllusion && (
                                <img src={illusionIcon} alt="ilusão" className="absolute -top-1 -right-1 w-4 h-4" />
                              )}
                              {isThisPoisoned && !isThisWitchPoisoned && (
                                <img src={poisonedIcon} alt="envenenado" className="absolute -bottom-1 -right-1 w-4 h-4" />
                              )}
                               {isThisWitchPoisoned && (
                                 <img src={immunityIcon} alt="imunidade" className="absolute -top-1 -left-1 w-4 h-4" />
                               )}
                               {isActor && roleId !== "a04" && (
                                 <img src={resolveRoleImage("a04", { skinPackId }).src} alt={roleLabel("a04")} className="absolute -bottom-1 -left-1 h-4 w-4 rounded-sm border border-primary object-cover" />
                               )}
                               {isActor && effectiveActorCopiedRole === "a01" && roleId !== "a01" && (
                                 <img src={resolveRoleImage("a01", { skinPackId }).src} alt={roleLabel("a01")} className="absolute -left-1 -top-1 h-4 w-4 rounded-sm border border-green-400 object-cover" />
                               )}
                               {isDrunkard && roleId !== "a01" && (
                                 <img src={resolveRoleImage("a01", { skinPackId }).src} alt={roleLabel("a01")} className="absolute -bottom-1 -left-1 h-4 w-4 rounded-sm border border-green-400 object-cover" />
                               )}
                               {isMime && roleId !== "a03" && (
                                 <img src={resolveRoleImage("a03", { skinPackId }).src} alt={roleLabel("a03")} className="absolute -bottom-1 -left-1 h-4 w-4 rounded-sm border border-cyan-300 object-cover" />
                               )}
                               {isBoneCollector && roleId !== "t05" && (
                                 <img src={resolveRoleImage("t05", { skinPackId }).src} alt={roleLabel("t05")} className="absolute -bottom-1 -left-1 h-4 w-4 rounded-sm border border-amber-300 object-cover" />
                               )}
                               {dogWolfOwnerRoles[player.id] && (
                                 <img src={resolveRoleImage(dogWolfOwnerRoles[player.id], { skinPackId }).src} alt={roleLabel(dogWolfOwnerRoles[player.id])} className="absolute -bottom-1 -right-1 h-4 w-4 rounded-sm border border-amber-400 object-cover" />
                               )}
                            </div>
                          )}
                          <span className="font-body text-sm flex-1 truncate text-foreground">{player.name}</span>
                          {/* Status effect icons */}
                          {visibleEffectIcons.length > 0 && (
                            <div className="flex gap-0.5 flex-shrink-0">
                              {visibleEffectIcons.map(eff => STATUS_EFFECT_ICONS[eff] ? (
                                <img key={eff} src={STATUS_EFFECT_ICONS[eff]} alt={eff} className="h-4 w-4" title={getEffectLabel(eff, lang)} />
                              ) : null)}
                            </div>
                          )}
                          {isDuplicate && <AlertTriangle className="h-4 w-4 text-yellow-500 flex-shrink-0" />}
                          {isShaman && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              {[0, 1].map((idx) => (
                                <Checkbox
                                  key={idx}
                                  checked={(independentPowerState?.shamanCharges ?? shamanCharges) > idx}
                                  onCheckedChange={() => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, shamanCharges: independentPowerState.shamanCharges > idx ? idx : idx + 1 });
                                    else handleShamanChargeToggle(idx);
                                    setNightRoleUse("e03", player.id, (independentPowerState?.shamanCharges ?? shamanCharges) <= idx, idx);
                                  }}
                                  className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                                />
                              ))}
                              {isShamanPoisoned && (
                                <img src={poisonedIcon} alt="" className="h-4 w-4" />
                              )}
                            </div>
                          )}
                          {(isFox || mechanicalRoleId === "v26") && nightNumber > 1 && !isPermanentDead && (
                            <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              <Checkbox
                                checked={mechanicalRoleId === "v26" ? independentPowerState?.monkeyDisabled ?? monkeyDisabled : independentPowerState?.foxDisabled ?? foxDisabled}
                                aria-label={tt("powerExhausted")}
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
                                className="h-4 w-4 rounded-none border-2 border-blue-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
                              />
                              <span className="text-[9px] text-muted-foreground">{tt("powerExhausted")}</span>
                            </div>
                          )}
                          {(mechanicalRoleId === "t01" || mechanicalRoleId === "t03" || isBoneCollector) && !isPermanentDead && (
                            <div className="flex items-center gap-1 flex-shrink-0" onClick={(event) => event.stopPropagation()}>
                              <Checkbox
                                checked={usedTravellerPowerIds.has(player.id)}
                                aria-label={tt("powerUsed")}
                                onCheckedChange={() => toggleTravellerPowerUsed(player.id)}
                                className="h-4 w-4 rounded-none border-2 border-blue-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
                              />
                              <span className="text-[9px] text-muted-foreground">{tt("powerUsed")}</span>
                            </div>
                          )}
                          {mechanicalRoleId === "t06" && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(event) => event.stopPropagation()}>
                              {[0, 1].map((index) => (
                                <Checkbox
                                  key={index}
                                  checked={(bureaucratUsesByPlayer[player.id] ?? 0) > index}
                                  aria-label={`${tt("powerUsed")} ${index + 1}`}
                                  onCheckedChange={() => toggleBureaucratUse(player.id, index)}
                                  className="h-4 w-4 rounded-none border-2 border-blue-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
                                />
                              ))}
                            </div>
                          )}
                          {/* Paranoid charges */}
                          {mechanicalRoleId === "v10" && (!isPermanentDead || prophecyPowerPlayerIds.has(player.id)) && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              {[0, 1].map((idx) => (
                                <Checkbox
                                  key={idx}
                                  checked={(independentPowerState?.paranoidCharges ?? paranoidCharges) > idx}
                                  onCheckedChange={() => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, paranoidCharges: independentPowerState.paranoidCharges > idx ? idx : idx + 1 });
                                    else setParanoidCharges(prev => prev > idx ? idx : idx + 1);
                                    setNightRoleUse("v10", player.id, (independentPowerState?.paranoidCharges ?? paranoidCharges) <= idx, idx);
                                  }}
                                  className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                                />
                              ))}
                            </div>
                          )}
                          {/* Angel charges */}
                          {mechanicalRoleId === "v18" && (!isPermanentDead || prophecyPowerPlayerIds.has(player.id)) && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              {[0, 1].map((idx) => (
                                <Checkbox
                                  key={idx}
                                  checked={(independentPowerState?.angelCharges ?? angelCharges) > idx}
                                  onCheckedChange={() => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, angelCharges: independentPowerState.angelCharges > idx ? idx : idx + 1 });
                                    else setAngelCharges(prev => prev > idx ? idx : idx + 1);
                                    setNightRoleUse("v18", player.id, (independentPowerState?.angelCharges ?? angelCharges) <= idx, idx);
                                  }}
                                  className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                                />
                              ))}
                            </div>
                          )}
                          {/* Big Bad Wolf charges */}
                          {mechanicalRoleId === "m01" && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              {[0, 1].map((idx) => (
                                <Checkbox
                                  key={idx}
                                  checked={(independentPowerState?.bigBadWolfCharges ?? bigBadWolfCharges) > idx}
                                  onCheckedChange={() => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, bigBadWolfCharges: independentPowerState.bigBadWolfCharges > idx ? idx : idx + 1 });
                                    else handleBigBadWolfChargeToggle(idx);
                                    setNightRoleUse("m01", player.id, (independentPowerState?.bigBadWolfCharges ?? bigBadWolfCharges) <= idx, idx);
                                  }}
                                  className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                                />
                              ))}
                            </div>
                          )}
                          {/* Domador da Aranha daytime web-change */}
                          {mechanicalRoleId === "v23" && (!isPermanentDead || prophecyPowerPlayerIds.has(player.id)) && (
                            <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              <Checkbox
                                checked={independentPowerState?.spiderDayChangeUsed ?? spiderDayChangeUsed}
                                aria-label={tt("powerUsed")}
                                onCheckedChange={() => {
                                  if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, spiderDayChangeUsed: !independentPowerState.spiderDayChangeUsed });
                                  else setSpiderDayChangeUsed((value) => !value);
                                  setNightRoleUse("v23", player.id, !(independentPowerState?.spiderDayChangeUsed ?? spiderDayChangeUsed));
                                }}
                                className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                              />
                              <span className="text-[9px] text-muted-foreground">{tt("powerUsed")}</span>
                            </div>
                          )}
                          {mechanicalRoleId === "m07" && (!isPermanentDead || prophecyPowerPlayerIds.has(player.id)) && (
                            <div className="flex flex-shrink-0 gap-1" onClick={(e) => e.stopPropagation()}>
                              <Checkbox
                                checked={independentPowerState?.motherCurseChangeUsed ?? motherCurseChangeUsed}
                                onCheckedChange={() => {
                                  if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, motherCurseChangeUsed: !independentPowerState.motherCurseChangeUsed });
                                  else setMotherCurseChangeUsed((value) => !value);
                                  setNightRoleUse("m07", player.id, !(independentPowerState?.motherCurseChangeUsed ?? motherCurseChangeUsed));
                                }}
                                aria-label={tt("powerUsed")}
                                className="h-4 w-4 border-fuchsia-400 data-[state=checked]:bg-fuchsia-500"
                              />
                              <span className="text-[9px] text-muted-foreground">{tt("powerUsed")}</span>
                            </div>
                          )}
                          {/* Werewolf Seer: no checkbox (unlimited uses) */}
                          {/* Cupid charges */}
                          {mechanicalRoleId === "s01" && nightNumber > 1 && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              {[0, 1].map((idx) => (
                                <Checkbox
                                  key={idx}
                                  checked={(independentPowerState?.cupidCharges ?? cupidCharges) > idx}
                                  onCheckedChange={() => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, cupidCharges: independentPowerState.cupidCharges > idx ? idx : idx + 1 });
                                    else handleCupidChargeToggle(idx);
                                    setNightRoleUse("s01", player.id, (independentPowerState?.cupidCharges ?? cupidCharges) <= idx, idx);
                                  }}
                                  className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                                />
                              ))}
                            </div>
                          )}
          {mechanicalRoleId === "t09" && !isPermanentDead && <div className="flex gap-1">
            {[0, 1].map(index => <Checkbox key={index} aria-label={`${tt("powerUsed")} ${index + 1}`}
              checked={(travellerUses[player.id] ?? 0) > index}
              onCheckedChange={() => setTravellerUses(previous => ({ ...previous, [player.id]: (previous[player.id] ?? 0) > index ? index : index + 1 }))} />)}
          </div>}
          {/* Vampiro used: ticking auto-applies werewolf_turned to werewolf victim */}
          {mechanicalRoleId === "m03" && !isPermanentDead && (
            <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
              <Checkbox
                checked={independentPowerState?.vampireWolfUsed ?? vampireWolfUsed}
                aria-label={tt("powerUsed")}
                onCheckedChange={() => toggleVampireChoice(player.id)}
                className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
              />
              <span className="text-[9px] text-muted-foreground">{tt("powerUsed")}</span>
            </div>
          )}
          {/* Vampire victim: distinct square blue checkbox = keeps power */}
          {effects.has("werewolf_turned") && !isPermanentDead && (
            <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()} title="Mantém os poderes">
              <Checkbox
                checked={vampireVictimKeepsPower}
                onCheckedChange={() => setVampireVictimKeepsPower((v) => !v)}
                className="h-4 w-4 rounded-none border-2 border-blue-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
              />
            </div>
          )}
                          {/* Judge uses (2) */}
                          {mechanicalRoleId === "v13" && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              {[0, 1].map((idx) => (
                                <Checkbox
                                  key={idx}
                                  checked={(independentPowerState?.judgeCharges ?? judgeCharges) > idx}
                                  onCheckedChange={() => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, judgeCharges: independentPowerState.judgeCharges > idx ? idx : idx + 1 });
                                    else setJudgeCharges(prev => prev > idx ? idx : idx + 1);
                                    setNightRoleUse("v13", player.id, (independentPowerState?.judgeCharges ?? judgeCharges) <= idx, idx);
                                  }}
                                  className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                                />
                              ))}
                            </div>
                          )}
                          {/* Accuser (v14) uses (2) */}
                          {mechanicalRoleId === "v14" && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                              {[0, 1].map((idx) => (
                                <Checkbox
                                  key={idx}
                                  checked={(independentPowerState?.accuserCharges ?? accuserCharges) > idx}
                                  onCheckedChange={() => {
                                    if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, accuserCharges: independentPowerState.accuserCharges > idx ? idx : idx + 1 });
                                    else setAccuserCharges(prev => prev > idx ? idx : idx + 1);
                                    setNightRoleUse("v14", player.id, (independentPowerState?.accuserCharges ?? accuserCharges) <= idx, idx);
                                  }}
                                  className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                                />
                              ))}
                            </div>
                          )}
                          {isActor && !dogState && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(event) => event.stopPropagation()}>
                              {[0, 1].map((idx) => (
                                <Checkbox key={idx} checked={actorIdolUses > idx} onCheckedChange={() => setActorIdolUses((uses) => uses > idx ? idx : idx + 1)} className="h-4 w-4 border-primary data-[state=checked]:bg-primary" />
                              ))}
                            </div>
                          )}
                          {dogState && mechanicalRoleId === "a04" && !isPermanentDead && (
                            <div className="flex gap-1 flex-shrink-0" onClick={(event) => event.stopPropagation()}>
                              {[0, 1].map((idx) => (
                                <Checkbox
                                  key={idx}
                                  checked={dogState.actorIdolUses > idx}
                                  onCheckedChange={() => {
                                    setDogWolfStates((previous) => {
                                      const state = previous[player.id];
                                      if (!state) return previous;
                                      return {
                                        ...previous,
                                        [player.id]: { ...state, actorIdolUses: state.actorIdolUses > idx ? idx : idx + 1 },
                                      };
                                    });
                                    setNightRoleUse("a04", player.id, (dogState.actorIdolUses ?? 0) <= idx, idx);
                                  }}
                                  className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                                />
                              ))}
                            </div>
                          )}
                          <RoleSelector
                            value={baseRoleId}
                            onChange={(role) => changeRole(player.id, role)}
                            advancedEnabled={advancedEnabled}
                            beginnerMode={beginnerMode}
                            accentTextClass={accent.text}
                            travellerOnly={player.is_traveller}
                          />
                        </div>
                      );

                      const showPoison = true;
                      const showIllusion = isPuppeteer;
                      const availableEffectsForPlayer = getAvailableEffects(player.id);

                      return (
                        <PlayerStatusPopover
                          key={player.id}
                          status={status}
                          isPermanentlyDead={isPermanentDead}
                          isPoisoned={isThisPoisoned}
                          open={listPopoverId === player.id}
                          onOpenChange={(open) => setListPopoverId(open ? player.id : null)}
                          showPoison={showPoison}
                          showIllusion={showIllusion}
                          isIllusion={isThisIllusion}
                          activeEffects={effects}
                          availableEffects={availableEffectsForPlayer}
                          poisonDisabled={isWitchPermaDead}
                          onSetPoisoned={() => {
                            handlePlayerStatusChange(player.id, "poisoned");
                            setListPopoverId(null);
                          }}
                          onSetDead={() => {
                            handlePlayerStatusChange(player.id, "dead-this-night");
                            setListPopoverId(null);
                          }}
                          onSetAlive={() => {
                            handlePlayerStatusChange(player.id, "alive");
                            setListPopoverId(null);
                          }}
                          onSetPermaDead={() => {
                            handlePlayerStatusChange(player.id, "dead");
                            setListPopoverId(null);
                          }}
                          onSetIllusion={() => {
                            handleSetIllusion(player.id);
                            setListPopoverId(null);
                          }}
                          onSetExecuted={() => {
                            handleExecute(player.id);
                          }}
                          isTraveller={player.is_traveller}
                          onSetExiled={() => handleExile(player.id)}
                          onToggleEffect={(effect) => {
                            toggleEffect(player.id, effect);
                            setListPopoverId(null);
                          }}
                          onStopCopying={isBoneCollector && roleId !== "t05" ? () => {
                            setBoneCollectorCopiedRole(null);
                            setBoneCollectorCopiedPlayerId(null);
                            setBoneCollectorCopyExpiresAfterNight(null);
                            setBoneCollectorPowerState({ ...EMPTY_ACTOR_POWER_STATE });
                            setUsedTravellerPowerIds((previous) => {
                              const next = new Set(previous);
                              next.delete(player.id);
                              return next;
                            });
                            setDogWolfStates((previous) => {
                              const next = { ...previous };
                              delete next[player.id];
                              return next;
                            });
                            setListPopoverId(null);
                          } : undefined}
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
                    roleId={traveller.traveller_role as RoleId}
                    alignment={traveller.traveller_alignment}
                    language={lang}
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
                    className="w-full h-12 font-display tracking-wider bg-yellow-600 hover:bg-yellow-700 text-white mt-4 animate-pulse"
                  >
                    <Send className="h-4 w-4 mr-2" />
                    {tt("confirmChanges")}
                  </Button>
                )}

                {!pendingChanges && (
                  <div className="bg-card border border-primary/30 rounded-lg p-4 text-center">
                    <p className="font-display text-primary">{tt("gameInProgress")}</p>
                    <p className="text-muted-foreground text-sm mt-1">{tt("gameInProgressDesc")}</p>
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          /* Lobby */
          <div className="flex flex-col lg:flex-row gap-6 max-w-7xl mx-auto items-start">
            <div className="flex-1 min-w-0 flex justify-center">
              {players.length > 0 ? (
                <div className="w-full overflow-hidden flex justify-center">
                  <PlayerCircle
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
                  <p className="text-muted-foreground/60 text-sm mt-2">{tt("shareCodeOrAdd")}</p>
                </motion.div>
              )}
            </div>

            <div className="w-full lg:w-[24rem] xl:w-[28rem] space-y-4">
              <h2 className="font-display text-sm tracking-widest uppercase text-muted-foreground">{tt("playersHeader")}</h2>

              {!rolesAssigned && <AddPlayerForm onAdd={addManualPlayer} existingNames={existingPlayerNames} />}

              {!rolesConfirmed && (
                <div className="flex items-center gap-2">
                  <Switch id="advanced-toggle" checked={advancedEnabled} onCheckedChange={setAdvancedEnabled} disabled={beginnerMode} />
                  <Label htmlFor="advanced-toggle" className="font-display text-sm cursor-pointer">{tt("advancedMode")}</Label>
                </div>
              )}
              {!rolesAssigned && (
                <div className="flex items-center gap-2">
                  <Switch id="beginner-toggle" checked={beginnerMode} onCheckedChange={(enabled) => {
                    setBeginnerMode(enabled);
                    if (enabled) setAdvancedEnabled(false);
                  }} />
                  <Label htmlFor="beginner-toggle" className="font-display text-sm cursor-pointer">{tt("beginnerMode")}</Label>
                </div>
              )}

              {!rolesAssigned && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={addTestPlayers}
                  className="w-full text-xs opacity-50 hover:opacity-100"
                >
                  <FlaskConical className="h-3 w-3 mr-1" />
                  {tt("devTestPlayers")}
                </Button>
              )}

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
                    <div
                      className="flex-1 cursor-grab active:cursor-grabbing"
                      draggable
                      onDoubleClick={() => seatPlayerInNextAvailablePosition(player.id)}
                      onDragStartCapture={(e: React.DragEvent<HTMLDivElement>) => {
                        e.dataTransfer.setData("playerId", player.id);
                      }}
                    >
                      <span className="font-body text-lg">{player.name}</span>
                      <span className={`ml-2 text-[10px] font-display uppercase tracking-wider ${isPlayerConnected(player) ? "text-green-400" : "text-muted-foreground"}`}>
                        {isPlayerConnected(player) ? (player.is_ready ? tt("ready") : tt("connected")) : tt("disconnected")}
                      </span>
                    </div>
                    {!rolesAssigned && (
                      <button
                        onClick={() => removePlayer(player.id)}
                        className="text-muted-foreground hover:text-destructive transition-colors p-1"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>

              {unseatedPlayers.length === 0 && players.length > 0 && !rolesAssigned && (
                <p className="text-muted-foreground/60 text-sm">{tt("allSeated")}</p>
              )}

              {rolesAssigned && (
                <div className="space-y-2">
                  <h3 className="font-display text-xs tracking-widest uppercase text-muted-foreground mt-4">{tt("rolesAssignmentHeader")}</h3>
                  {players
                    .filter((p) => p.seat_position !== null)
                    .sort((a, b) => (a.seat_position ?? 0) - (b.seat_position ?? 0))
                    .map((player) => {
                      const roleId = roleAssignments[player.id];
                      const roleDef = roleId ? ROLES[roleId] : null;
                      const isDuplicate = roleId && duplicateRoles.has(roleId);

                      return (
                        <div
                          key={player.id}
                          className={`flex items-center gap-2 bg-card border rounded-lg p-2 ${isDuplicate ? "border-yellow-500" : "border-border"}`}
                        >
                          {roleDef && (
                            <img src={resolveRoleImage(roleId, { skinPackId }).src} alt={roleLabel(roleId)} className="w-8 h-8 rounded flex-shrink-0" />
                          )}
                          <span className="font-body text-sm flex-1 truncate">
                            {player.name}
                            <span className={`ml-2 text-[9px] font-display uppercase tracking-wider ${isPlayerConnected(player) ? "text-green-400" : "text-muted-foreground"}`}>
                              {isPlayerConnected(player) ? (player.is_ready ? tt("ready") : tt("connected")) : tt("disconnected")}
                            </span>
                          </span>
                          {isDuplicate && <AlertTriangle className="h-4 w-4 text-yellow-500 flex-shrink-0" />}
                          <RoleSelector value={roleId} onChange={(role) => changeRole(player.id, role)} advancedEnabled={advancedEnabled} beginnerMode={beginnerMode} />
                        </div>
                      );
                    })}
                </div>
              )}

              {!rolesAssigned && players.length >= 2 && room.status === "lobby" && (
                <Button
                  onClick={confirmRoom}
                  disabled={unseatedPlayers.length > 0}
                  className="w-full h-12 font-display tracking-wider bg-primary hover:bg-blood-glow glow-blood mt-6"
                >
                  {tt("confirmAndAssign")}
                </Button>
              )}

              {rolesAssigned && room.status !== "playing" && (
                <Button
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

      <FortuneTellerRevealModal
        open={fortuneTellerModalOpen}
        onClose={handleCloseFortuneTellerModal}
        deadPlayerIds={lastNightDeadPlayerIds}
        illusionPlayerId={illusionPlayerId}
        illusionPlayerIds={illusionPlayerIds}
        roleAssignments={roleAssignments}
        players={players}
        isFortuneTellerPoisoned={fortuneTellerModalPoisoned}
        precomputedFakeMap={fortuneTellerFakeMap}
        onRoleClick={(roleId) => openRulebook(roleId)}
      />

      <RevealModal
        language={lang}
        open={littleGirlRevealOpen}
        onClose={handleCloseLittleGirlModal}
        title={tt("revealLittleGirlTitle")}
        subtitle={tt("revealLittleGirlSubtitle")}
        cards={littleGirlRevealCards}
        onRoleClick={(roleId) => openRulebook(roleId)}
      />

      <RevealModal
        language={lang}
        open={lamplighterRevealOpen}
        onClose={handleCloseLamplighterModal}
        title={tt("revealLamplighterTitle")}
        subtitle={tt("revealLamplighterSubtitle")}
        cards={lamplighterPickedRole ? [{
          image: ROLES[lamplighterPickedRole].image,
          label: roleLabel(lamplighterPickedRole),
          roleId: lamplighterPickedRole,
          checkboxes: lamplighterPickedCharges.length > 0 ? lamplighterPickedCharges : undefined,
        }] : []}
        onRoleClick={(roleId) => openRulebook(roleId)}
      />

      <RevealModal
        language={lang}
        open={werewolfSeerRevealOpen}
        onClose={handleCloseWerewolfSeerModal}
        title={tt("revealVampireWolfTitle")}
        subtitle={tt("revealVampireWolfSubtitle")}
        cards={werewolfSeerRevealedVictim ? [{
          name: werewolfSeerRevealedVictim.name,
          image: ROLES[werewolfSeerRevealedVictim.role]?.image || villagerIcon,
          label: roleLabel(werewolfSeerRevealedVictim.role),
          roleId: werewolfSeerRevealedVictim.role,
        }] : []}
        onRoleClick={(roleId) => openRulebook(roleId)}
      />

      <RevealModal
        language={lang}
        open={spiderRevealOpen}
        onClose={handleCloseSpiderModal}
        title={tt("spiderEyeReveal")}
        cards={spiderRevealCards}
        onRoleClick={(roleId) => openRulebook(roleId)}
      />

      <RevealModal
        language={lang}
        open={spyRevealOpen}
        onClose={handleCloseSpyModal}
        title={tt("spyEyeReveal")}
        cards={spyRevealCards}
        onRoleClick={(roleId) => openRulebook(roleId)}
      />

      <RevealModal
        language={lang}
        open={mimeRevealOpen}
        onClose={handleCloseMimeModal}
        title={roleLabel("a03")}
        cards={mimeRevealCards}
        onRoleClick={(roleId) => openRulebook(roleId)}
      />

      <RulebookModal
        open={rulebookOpen}
        onOpenChange={setRulebookOpen}
        language={lang}
        roleId={rulebookRoleId}
        beginnerMode={beginnerMode}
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
        playerEffects={playerEffects}
        poisonedPlayerId={poisonedPlayerId}
        poisonedPlayerIds={poisonedPlayerIds}
        illusionPlayerId={illusionPlayerId}
        illusionPlayerIds={illusionPlayerIds}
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
