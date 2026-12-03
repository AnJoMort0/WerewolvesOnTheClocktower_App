import { useState } from "react";
import { motion } from "framer-motion";
import { Crosshair, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { EVIL_ROLES, ROLES, WEREWOLF_ROLES, type RoleId } from "@/lib/roles";
import { CHARACTER_ACCENT, getCharacterAffiliation } from "@/lib/characterAccent";
import { useRoleLabel, useT, useLanguage, getEffectLabel, getToast } from "@/lib/i18n";
import { resolveRoleImage } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import { PlayerStatusPopover, type AttackCorrection } from "./PlayerStatusPopover";
import type { PlayerStatus, StatusEffect } from "@/lib/effects";
import { POISON_STATUS_CLASS, STATUS_EFFECT_ICONS } from "@/lib/effectPresentation";
import poisonedIcon from "@/assets/display/icons/poisoned.webp";
import illusionIcon from "@/assets/display/icons/illusion.webp";
import immunityIcon from "@/assets/display/icons/immunity_full.webp";
import immunityWerewolfIcon from "@/assets/display/icons/immunity_werewolf.webp";
import ghostExiledIcon from "@/assets/display/icons/ghost_exiled.webp";
import { toast } from "sonner";
import type { ActorPowerState } from "@/lib/actor";
import type { DogWolfStates } from "@/lib/dogWolf";
import { ROLE_DRAG_ACTIONS as SHARED_ROLE_DRAG_ACTIONS } from "@/lib/roleActions";
import type { AlignmentObjective } from "@/lib/alignment";

type Player = {
  id: string;
  name: string;
  seat_position: number | null;
  character: string | null;
  is_alive: boolean;
  is_traveller?: boolean;
  traveller_state?: string | null;
};

type DragActionMeta = {
  fromScriptLine?: boolean;
  scriptConditionKey?: string | null;
};

const POISON_DRAG_ROLE: RoleId = "e02";
const KILL_DRAG_ROLE: RoleId = "e01";
const SHAMAN_ROLE: RoleId = "e03";
const ILLUSION_DRAG_ROLE: RoleId = "a06";
const ROLE_DRAG_ACTIONS: Partial<Record<RoleId, string>> = {
  ...SHARED_ROLE_DRAG_ACTIONS,
  m06: "kill",
  s01: "role-s01",
};

interface PlayerCircleProps {
  players: Player[];
  totalSlots: number;
  onDropPlayer: (playerId: string, position: number | null) => void;
  isGM?: boolean;
  roleAssignments?: Record<string, RoleId>;
  publicRoleAssignments?: Record<string, RoleId>;
  abilityRoleAssignments?: Record<string, RoleId>;
  colossusReadyPlayerIds?: Set<string>;
  usedTravellerPowerIds?: Set<string>;
  onTravellerPowerUsedToggle?: (playerId: string) => void;
  bureaucratUsesByPlayer?: Record<string, number>;
  onBureaucratUseToggle?: (playerId: string, index: number) => void;
  baseRoleAssignments?: Record<string, RoleId>;
  objectiveRoleAssignments?: Record<string, RoleId>;
  playerStatuses?: Record<string, PlayerStatus>;
  permanentlyDead?: Set<string>;
  onPlayerStatusChange?: (playerId: string, status: PlayerStatus, source?: string) => void;
  attackCorrections?: (playerId: string) => AttackCorrection[];
  isPlaying?: boolean;
  poisonedPlayerId?: string | null;
  poisonedPlayerIds?: Set<string>;
  actingPoisonedPlayerIds?: Set<string>;
  illusionPlayerId?: string | null;
  illusionPlayerIds?: Set<string>;
  onSetIllusion?: (playerId: string) => void;
  isWitchPermaDead?: boolean;
  isPuppeteer?: boolean;
  shamanCharges?: number;
  onShamanChargeToggle?: (index: number) => void;
  compact?: boolean;
  foxDisabled?: boolean;
  onFoxDisabledToggle?: () => void;
  monkeyDisabled?: boolean;
  onMonkeyDisabledToggle?: () => void;
  showFoxCheckbox?: boolean;
  judgeCharges?: number;
  onJudgeChargeToggle?: (idx: number) => void;
  accuserCharges?: number;
  onAccuserChargeToggle?: (idx: number) => void;
  bigBadWolfCharges?: number;
  onBigBadWolfChargeToggle?: (idx: number) => void;
  cupidCharges?: number;
  onCupidChargeToggle?: (idx: number) => void;
  showCupidCheckboxes?: boolean;
  spiderDayChangeUsed?: boolean;
  onSpiderDayChangeToggle?: () => void;
  motherCurseChangeUsed?: boolean;
  onMotherCurseChangeToggle?: () => void;
  motherCurseActionSourcePlayerIds?: Set<string>;
  vampireWolfUsed?: boolean;
  onVampireWolfToggle?: () => void;
  vampireRetentions?: Record<string, boolean>;
  onVampireVictimToggle?: (playerId: string) => void;
  playerEffects?: Record<string, Set<StatusEffect>>;
  availableEffects?: (playerId: string) => StatusEffect[];
  onToggleEffect?: (playerId: string, effect: StatusEffect) => void;
  alignmentOptions?: readonly { objective: AlignmentObjective; playerId?: string; playerName?: string }[];
  alignmentSupportTargets?: Record<string, string>;
  alignmentOverrides?: Record<string, RoleId>;
  onSetAlignment?: (playerId: string, objective: AlignmentObjective | null, supportedPlayerId?: string) => void;
  onStopCopying?: (playerId: string) => void;
  onExecute?: (playerId: string) => void;
  onExile?: (playerId: string) => void;
  exiledPlayerIds?: Set<string>;
  allowSeatDrag?: boolean;
  insertionPlayerId?: string | null;
  onInsertPlayer?: (playerId: string, afterPosition: number) => void;
  onDragAction?: (action: string, targetPlayerId: string, sourcePlayerId?: string | null, meta?: DragActionMeta) => void;
  hideSensitiveInfo?: boolean;
  onPlayerClick?: (playerId: string) => void;
  selectedPlayerId?: string | null;
  actorIdolUses?: number;
  actorCopyActive?: boolean;
  actorCopiesDrunkard?: boolean;
  onActorIdolUseToggle?: (idx: number) => void;
  onActorPowerStateChange?: (state: ActorPowerState) => void;
  independentPowerStates?: Record<string, ActorPowerState>;
  onIndependentPowerStateChange?: (playerId: string, state: ActorPowerState) => void;
  dogWolfOwnerRoles?: Record<string, RoleId>;
  dogWolfStates?: DogWolfStates;
  onDogActorIdolUseToggle?: (playerId: string, index: number) => void;
  allowFlexibleRoleSkins?: boolean;
  nightNumber?: number;
  gameCyclePhase?: "night" | "day" | "tribunal";
}

export const PlayerCircle = ({
  players,
  totalSlots,
  onDropPlayer,
  isGM,
  roleAssignments,
  publicRoleAssignments = {},
  abilityRoleAssignments,
  colossusReadyPlayerIds = new Set(),
  usedTravellerPowerIds = new Set(),
  onTravellerPowerUsedToggle,
  bureaucratUsesByPlayer = {},
  onBureaucratUseToggle,
  baseRoleAssignments,
  objectiveRoleAssignments,
  playerStatuses = {},
  permanentlyDead = new Set(),
  onPlayerStatusChange,
  attackCorrections,
  isPlaying,
  poisonedPlayerId,
  poisonedPlayerIds = poisonedPlayerId ? new Set([poisonedPlayerId]) : new Set(),
  actingPoisonedPlayerIds = poisonedPlayerIds,
  illusionPlayerId,
  illusionPlayerIds = illusionPlayerId ? new Set([illusionPlayerId]) : new Set(),
  onSetIllusion,
  isWitchPermaDead = false,
  isPuppeteer = false,
  shamanCharges = 0,
  onShamanChargeToggle,
  compact = false,
  foxDisabled = false,
  onFoxDisabledToggle,
  monkeyDisabled = false,
  onMonkeyDisabledToggle,
  showFoxCheckbox = true,
  judgeCharges = 0,
  onJudgeChargeToggle,
  accuserCharges = 0,
  onAccuserChargeToggle,
  bigBadWolfCharges = 0,
  onBigBadWolfChargeToggle,
  cupidCharges = 0,
  onCupidChargeToggle,
  showCupidCheckboxes = true,
  spiderDayChangeUsed = false,
  onSpiderDayChangeToggle,
  motherCurseChangeUsed = false,
  onMotherCurseChangeToggle,
  motherCurseActionSourcePlayerIds,
  vampireWolfUsed = false,
  onVampireWolfToggle,
  vampireRetentions = {},
  onVampireVictimToggle,
  playerEffects: _playerEffects = {},
  availableEffects: _availableEffects,
  onToggleEffect: _onToggleEffect,
  alignmentOptions,
  alignmentSupportTargets,
  alignmentOverrides,
  onSetAlignment,
  onStopCopying,
  onExecute: _onExecute,
  onExile: _onExile,
  exiledPlayerIds = new Set(),
  allowSeatDrag = false,
  insertionPlayerId = null,
  onInsertPlayer,
  onDragAction,
  hideSensitiveInfo = false,
  onPlayerClick,
  selectedPlayerId = null,
  actorIdolUses = 0,
  actorCopyActive = false,
  actorCopiesDrunkard = false,
  onActorIdolUseToggle,
  onActorPowerStateChange,
  independentPowerStates = {},
  onIndependentPowerStateChange,
  dogWolfOwnerRoles = {},
  dogWolfStates = {},
  onDogActorIdolUseToggle,
  allowFlexibleRoleSkins = true,
  nightNumber = 1,
  gameCyclePhase = "night",
}: PlayerCircleProps) => {
  const [openPopoverId, setOpenPopoverId] = useState<string | null>(null);
  const roleLabel = useRoleLabel();
  const t = useT();
  const lang = useLanguage();
  const { skinPackId } = useSkinPack();
  const seatedPlayers = players.filter((p) => p.seat_position !== null);

  const scale = compact ? 0.65 : 1;
  const baseSize = Math.min(260, 80 + totalSlots * 12);
  const radiusX = Math.min(520, baseSize * 2.0) * scale;
  const radiusY = Math.min(280, baseSize * 0.95) * scale;

  const handleDrop = (e: React.DragEvent, position: number) => {
    e.preventDefault();
    const action = e.dataTransfer.getData("action");
    const sourcePlayerId = e.dataTransfer.getData("sourcePlayerId") || null;
    const meta: DragActionMeta = {
      fromScriptLine: e.dataTransfer.getData("fromScriptLine") === "1",
      scriptConditionKey: e.dataTransfer.getData("scriptConditionKey") || null,
    };
    if (action && isPlaying && onDragAction) {
      const seated = seatedPlayers.find((p) => p.seat_position === position);
      if (seated) onDragAction(action, seated.id, sourcePlayerId, meta);
      return;
    }
    const playerId = e.dataTransfer.getData("playerId");
    if (playerId) {
      const existing = seatedPlayers.find((p) => p.seat_position === position);
      if (existing) onDropPlayer(existing.id, null);
      onDropPlayer(playerId, position);
    }
  };

  const handleDragOver = (e: React.DragEvent) => e.preventDefault();

  const handleInsertionDrop = (event: React.DragEvent, afterPosition: number) => {
    event.preventDefault();
    const playerId = event.dataTransfer.getData("playerId");
    if (playerId && (!insertionPlayerId || playerId === insertionPlayerId)) {
      onInsertPlayer?.(playerId, afterPosition);
    }
  };

  const handleUnseat = (playerId: string) => {
    if (!roleAssignments) onDropPlayer(playerId, null);
  };

  const containerW = radiusX * 2 + 140;
  const containerH = radiusY * 2 + 160;

  const getStatusClasses = (playerId: string) => {
    if (hideSensitiveInfo) return permanentlyDead.has(playerId) ? "grayscale opacity-50" : "";
    const isPDead = permanentlyDead.has(playerId);
    const effects = _playerEffects[playerId] || new Set<StatusEffect>();
    if (isPDead) return "grayscale opacity-50";
    if (getDefaultObjectiveEffects(playerId).length > 0) return ""; // handled by glow
    if (effects.has("werewolf_turned")) return ""; // handled by glow
    if (effects.has("evil_being")) return ""; // handled by glow
    if (illusionPlayerIds.has(playerId)) return "ring-2 ring-purple-500";
    return "";
  };

  const getBorderClass = (playerId: string) => {
    if (hideSensitiveInfo) return CHARACTER_ACCENT.unknown.border;
    const status = playerStatuses[playerId];
    const effects = _playerEffects[playerId] || new Set<StatusEffect>();
    if (effects.has("burned")) return "border-orange-500";
    if (illusionPlayerIds.has(playerId)) return "border-purple-500";
    if (status === "dead-this-night") return "border-destructive";
    return getAccent(playerId).border;
  };

  const getAccent = (playerId: string) => {
    if (hideSensitiveInfo) return CHARACTER_ACCENT.unknown;
    const baseRoleId = baseRoleAssignments?.[playerId] ?? roleAssignments?.[playerId];
    const objectiveRoleId = objectiveRoleAssignments?.[playerId] ?? baseRoleId;
    const dog = dogWolfStates[playerId];
    const alignmentOverride = alignmentOverrides?.[playerId]
      ?? (dog?.ownerPlayerId && !dog.objectiveRoleOverride ? alignmentOverrides?.[dog.ownerPlayerId] : undefined);
    return CHARACTER_ACCENT[getCharacterAffiliation(baseRoleId, objectiveRoleId,
      _playerEffects[playerId] ?? new Set<StatusEffect>(), nightNumber, alignmentOverride)];
  };

  const getGlowStyle = (playerId: string): React.CSSProperties => {
    if (hideSensitiveInfo) return {};
    const effects = _playerEffects[playerId] || new Set<StatusEffect>();
    if (getDefaultObjectiveEffects(playerId).length > 0 || effects.has("werewolf_turned") || effects.has("evil_being")) {
      return { boxShadow: "0 0 12px 3px rgba(239,68,68,0.5)" };
    }
    return {};
  };

  const getDefaultObjectiveEffects = (playerId: string): StatusEffect[] => {
    if (hideSensitiveInfo) return [];
    const objectiveRole = objectiveRoleAssignments?.[playerId]
      ?? baseRoleAssignments?.[playerId]
      ?? roleAssignments?.[playerId];
    if (!objectiveRole) return [];
    if (WEREWOLF_ROLES.includes(objectiveRole)) return ["werewolf_turned"];
    if (EVIL_ROLES.includes(objectiveRole)) return ["evil_being"];
    return [];
  };

  const getRoleImage = (roleId: RoleId, playerId?: string): string => resolveRoleImage(roleId, {
    skinPackId,
    flexible: playerId && allowFlexibleRoleSkins && !hideSensitiveInfo
      ? {
        objectiveRoleId: objectiveRoleAssignments?.[playerId] ?? baseRoleAssignments?.[playerId] ?? roleAssignments?.[playerId] ?? null,
        effects: _playerEffects[playerId] ?? null,
        nightNumber,
      }
      : undefined,
  }).src;

  const getDragProps = (playerId: string) => {
    if (hideSensitiveInfo) return {};
    if (allowSeatDrag && !isPlaying) {
      return {
        draggable: true,
        onDragStart: (event: React.DragEvent) => {
          event.dataTransfer.setData("playerId", playerId);
          event.dataTransfer.effectAllowed = "move";
        },
      };
    }
    if (!isPlaying || !roleAssignments) return {};
    const role = abilityRoleAssignments?.[playerId] ?? roleAssignments[playerId];
    if (role === "v27" && !colossusReadyPlayerIds.has(playerId)) return {};
    if (role === "t03" && (usedTravellerPowerIds.has(playerId) || playerStatuses[playerId] === "dead-this-night")) return {};
    const isActor = baseRoleAssignments?.[playerId] === "a04";
    const dogState = dogWolfStates[playerId];
    const isPDead = permanentlyDead.has(playerId);
    if (gameCyclePhase === "night" && _playerEffects[playerId]?.has("cursed")) return {};

    // Role-based drag actions
    const dragActions: Record<string, { action: string; check?: () => string | null }> = {};

    if (role === POISON_DRAG_ROLE && !isPDead) {
      dragActions.poison = { action: "poison" };
    }
    if (role === KILL_DRAG_ROLE) {
      dragActions.kill = {
        action: "kill",
      };
    }
    if (role === SHAMAN_ROLE && !isPDead) {
      dragActions.shaman = {
        action: "shaman",
        check: () => actingPoisonedPlayerIds.has(playerId) ? getToast("warnShamanPoisoned", lang) : null,
      };
    }
    if (role === ILLUSION_DRAG_ROLE && !isPDead) {
      dragActions.illusion = { action: "illusion" };
    }

    // Additional role drags
    const dogActorUnavailable = !!dogState && role === "a04"
      && (dogState.actorIdolUses >= 2 || !!dogState.independentRole);
    const dogCupidCannotChooseLovers = !!dogState && role === "s01";
    if (ROLE_DRAG_ACTIONS[role] && !isPDead
      && (role !== "m07" || (gameCyclePhase === "night"
        && (!motherCurseActionSourcePlayerIds || motherCurseActionSourcePlayerIds.has(playerId))))
      && !(isActor && !dogState && !actorCopyActive && actorIdolUses >= 2)
      && !dogActorUnavailable
      && !dogCupidCannotChooseLovers) {
      const actionName = ROLE_DRAG_ACTIONS[role]!;
      return {
        draggable: true,
        onDragStart: (e: React.DragEvent) => {
          e.dataTransfer.setData("action", actionName);
          e.dataTransfer.setData("sourcePlayerId", playerId);
          e.dataTransfer.effectAllowed = "move";
        },
      };
    }

    // Default single drag action
    const firstKey = Object.keys(dragActions)[0];
    if (firstKey) {
      return {
        draggable: true,
        onDragStart: (e: React.DragEvent) => {
          const da = dragActions[firstKey];
          const err = da.check?.();
          if (err) {
            e.preventDefault();
            toast.warning(err);
            return;
          }
          e.dataTransfer.setData("action", da.action);
          e.dataTransfer.setData("sourcePlayerId", playerId);
          e.dataTransfer.effectAllowed = "move";
        },
      };
    }

    return {};
  };

  return (
    <div className="relative" style={{ width: containerW, height: containerH }}>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-16 h-16 rounded-full border border-border/50 flex items-center justify-center">
          <span className="text-muted-foreground/40 font-display text-xs tracking-wider">
            {seatedPlayers.length}/{totalSlots}
          </span>
        </div>
      </div>

      {Array.from({ length: totalSlots }).map((_, i) => {
        const angle = (2 * Math.PI * i) / totalSlots - Math.PI / 2;
        const x = radiusX * Math.cos(angle) + containerW / 2;
        const y = radiusY * Math.sin(angle) + containerH / 2;

        const seated = seatedPlayers.find((p) => p.seat_position === i);
        const publicRole = seated ? publicRoleAssignments[seated.id] : undefined;
        const role = seated ? (!hideSensitiveInfo ? roleAssignments?.[seated.id] : publicRole) : undefined;
        const mechanicalRole = seated && !hideSensitiveInfo
          ? abilityRoleAssignments?.[seated.id] ?? role
          : role;
        const baseRole = seated && !hideSensitiveInfo ? baseRoleAssignments?.[seated.id] : undefined;
        const isActor = baseRole === "a04";
        const isDrunkard = baseRole === "a01";
        const isMime = baseRole === "a03";
        const isBoneCollector = baseRole === "t05";
        const roleDef = role ? ROLES[role] : null;
        const rawStatus = seated ? (playerStatuses[seated.id] || "alive") : "alive";
        const rawIsPermanentlyDead = seated ? permanentlyDead.has(seated.id) : false;
        const status = hideSensitiveInfo ? "alive" : rawStatus;
        const isPermanentlyDead = rawIsPermanentlyDead;
        const dragProps = seated ? getDragProps(seated.id) : {};
        const hasDrag = !!dragProps.draggable;
        const isThisIllusion = seated && !hideSensitiveInfo ? illusionPlayerIds.has(seated.id) : false;
        const isThisPoisoned = seated && !hideSensitiveInfo ? poisonedPlayerIds.has(seated.id) : false;
        const isThisWitchPoisoned = seated ? (mechanicalRole === "e02" && isThisPoisoned) : false;
        const isShaman = mechanicalRole === SHAMAN_ROLE;
        const isFox = mechanicalRole === ("v04" as RoleId);
        const independentPowerState = seated ? independentPowerStates[seated.id] : undefined;
        const dogState = seated ? dogWolfStates[seated.id] : undefined;
        const updateIndependentPowerState = (state: ActorPowerState) => {
          if (!seated) return;
          if (onIndependentPowerStateChange) onIndependentPowerStateChange(seated.id, state);
          else if (isActor && onActorPowerStateChange) onActorPowerStateChange(state);
        };
        const effects = seated && !hideSensitiveInfo ? (_playerEffects[seated.id] || new Set<StatusEffect>()) : new Set<StatusEffect>();
        const accent = seated ? getAccent(seated.id) : CHARACTER_ACCENT.unknown;
        const defaultObjectiveEffects = seated ? getDefaultObjectiveEffects(seated.id) : [];
        const effectsList = hideSensitiveInfo ? [] : [
          ...defaultObjectiveEffects,
          ...Array.from(effects).filter((effect) => !defaultObjectiveEffects.includes(effect)),
        ];

        const showPoison = false;
        const showIllusion = isPuppeteer;
        const availableEffectsForPlayer = seated && _availableEffects ? _availableEffects(seated.id) : [];

        const showStatusPopover = seated && !onPlayerClick && !hideSensitiveInfo && isGM && isPlaying && onPlayerStatusChange;
        const wrapStatusControl = (control: React.ReactNode) => seated && showStatusPopover ? (
          <PlayerStatusPopover
            attackCorrections={attackCorrections?.(seated.id)}
            onManualOverride={() => onPlayerStatusChange(seated.id, "dead-this-night", "override")}
            status={status}
            isPermanentlyDead={isPermanentlyDead}
            isPoisoned={isThisPoisoned}
            open={openPopoverId === seated.id}
            onOpenChange={(open) => setOpenPopoverId(open ? seated.id : null)}
            showPoison={showPoison}
            showIllusion={showIllusion}
            isIllusion={isThisIllusion}
            poisonDisabled={isWitchPermaDead}
            activeEffects={effects}
            availableEffects={availableEffectsForPlayer}
            alignmentOptions={alignmentOptions}
            alignmentOverride={alignmentOverrides?.[seated.id]}
            alignmentSupportTarget={alignmentSupportTargets?.[seated.id]}
            onSetAlignment={onSetAlignment ? (objective, supportedPlayerId) => {
              onSetAlignment(seated.id, objective, supportedPlayerId);
              setOpenPopoverId(null);
            } : undefined}
            onSetPoisoned={() => {
              onPlayerStatusChange(seated.id, "poisoned");
              setOpenPopoverId(null);
            }}
            onSetDead={() => {
              onPlayerStatusChange(seated.id, "dead-this-night");
              setOpenPopoverId(null);
            }}
            onSetAlive={() => {
              onPlayerStatusChange(seated.id, "alive");
              setOpenPopoverId(null);
            }}
            onSetPermaDead={() => {
              onPlayerStatusChange(seated.id, "dead");
              setOpenPopoverId(null);
            }}
            onSetIllusion={() => {
              onSetIllusion?.(seated.id);
              setOpenPopoverId(null);
            }}
            onSetExecuted={() => {
              _onExecute?.(seated.id);
              setOpenPopoverId(null);
            }}
            isTraveller={!!seated.is_traveller}
            onSetExiled={seated.is_traveller && _onExile ? () => {
              _onExile?.(seated.id);
              setOpenPopoverId(null);
            } : undefined}
            onToggleEffect={(effect) => {
              _onToggleEffect?.(seated.id, effect);
              setOpenPopoverId(null);
            }}
            onStopCopying={isBoneCollector && role !== "t05" ? () => {
              onStopCopying?.(seated.id);
              setOpenPopoverId(null);
            } : undefined}
          >
            {control}
          </PlayerStatusPopover>
        ) : (
          control
        );

        const canUnseat = !hideSensitiveInfo && isGM && !roleAssignments;
        const SeatControl = onPlayerClick || showStatusPopover || canUnseat ? "button" : "div";
        const playerNode = seated ? (
          <div
            draggable={hasDrag}
            onDragStart={dragProps.onDragStart}
          >
            <motion.div
              layout
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={`flex cursor-pointer flex-col items-center rounded-lg ${getStatusClasses(seated.id)} ${hasDrag ? "cursor-grab active:cursor-grabbing" : ""} ${selectedPlayerId === seated.id ? "outline outline-4 outline-primary/70 outline-offset-4" : ""}`}
            >
              {/* Status effect icons above player image */}
              {effectsList.length > 0 && (
                <div className="flex gap-0.5 mb-0.5 flex-wrap justify-center max-w-[80px]">
                  {effectsList.map(eff => STATUS_EFFECT_ICONS[eff] ? (
                    <img key={eff} src={STATUS_EFFECT_ICONS[eff]} alt={eff} title={getEffectLabel(eff, lang)} className="h-3.5 w-3.5" />
                  ) : null)}
                </div>
              )}
              {wrapStatusControl(<SeatControl type={SeatControl === "button" ? "button" : undefined}
                aria-label={SeatControl === "button" ? seated.name : undefined}
                onClick={onPlayerClick ? () => onPlayerClick(seated.id) : canUnseat ? () => handleUnseat(seated.id) : undefined}
                className="flex flex-col items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                <span className="relative block">
                  {roleDef && role ? (
                    <span
                      className={`block h-14 w-14 flex-shrink-0 overflow-hidden rounded-lg border-2 shadow-md ${getBorderClass(seated.id)} ${isThisPoisoned ? POISON_STATUS_CLASS : ""}`}
                      style={getGlowStyle(seated.id)}
                    >
                      <img
                        src={getRoleImage(role, seated.id)}
                        alt={role ? roleLabel(role) : ""}
                        className={`w-full h-full object-cover ${isPermanentlyDead ? "grayscale" : ""}`}
                      />
                    </span>
                  ) : (
                    <span className={`w-12 h-12 rounded-full bg-card border-2 ${getBorderClass(seated.id)} ${isThisPoisoned ? POISON_STATUS_CLASS : ""} flex items-center justify-center paper-texture flex-shrink-0`}>
                      <span className="font-display text-sm font-bold">
                        {seated.name.charAt(0).toUpperCase()}
                      </span>
                    </span>
                  )}
                  {/* Dead X overlay */}
                  {(status === "dead-this-night" || isPermanentlyDead) && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <X
                        className={`w-10 h-10 ${isPermanentlyDead ? "text-muted-foreground" : "text-destructive"}`}
                        strokeWidth={3}
                      />
                    </span>
                  )}
                  {effects.has("devil_advocate_execution") && (
                    <Crosshair
                      aria-label={getEffectLabel("devil_advocate_execution", lang)}
                      className="pointer-events-none absolute inset-0 h-full w-full p-1 text-destructive drop-shadow-[0_0_3px_rgba(0,0,0,0.9)]"
                      strokeWidth={2.5}
                    />
                  )}
                  {/* Illusion icon */}
                  {isThisIllusion && (
                    <img src={illusionIcon} alt="ilusão" className="absolute -top-1 -right-1 w-5 h-5" />
                  )}
                  {/* Poison icon */}
                  {isThisPoisoned && !isThisWitchPoisoned && (
                    <img src={poisonedIcon} alt="envenenado" className="absolute -bottom-1 -right-1 w-5 h-5" />
                  )}
                  {/* Witch immunity icon when poisoned */}
                  {isThisWitchPoisoned && (
                    <>
                      <img src={immunityIcon} alt="imunidade" className="absolute -top-1 -left-1 w-5 h-5" />
                      <img src={poisonedIcon} alt="envenenado" className="absolute -bottom-1 -right-1 w-5 h-5" />
                    </>
                  )}
                  {/* RedHood werewolf immunity icon */}
                  {effects.has("immunity_werewolf") && (
                    <img src={immunityWerewolfIcon} alt="imunidade lobisomens" className="absolute -top-1 -left-1 w-5 h-5" />
                  )}
                  {isActor && role !== "a04" && (
                    <img
                      src={getRoleImage("a04")}
                      alt={roleLabel("a04")}
                      className="absolute -bottom-1 -left-1 h-6 w-6 rounded border border-border object-cover shadow"
                    />
                  )}
                  {isActor && actorCopiesDrunkard && role !== "a01" && (
                    <img
                      src={getRoleImage("a01")}
                      alt={roleLabel("a01")}
                      className="absolute -left-1 -top-1 h-6 w-6 rounded border border-green-400 object-cover shadow"
                    />
                  )}
                  {isDrunkard && role !== "a01" && (
                    <img
                      src={getRoleImage("a01")}
                      alt={roleLabel("a01")}
                      className="absolute -bottom-1 -left-1 h-6 w-6 rounded border border-green-400 object-cover shadow"
                    />
                  )}
                  {isMime && role !== "a03" && (
                    <img
                      src={getRoleImage("a03")}
                      alt={roleLabel("a03")}
                      className="absolute -bottom-1 -left-1 h-6 w-6 rounded border border-cyan-300 object-cover shadow"
                    />
                  )}
                  {isBoneCollector && role !== "t05" && (
                    <img
                      src={getRoleImage("t05")}
                      alt={roleLabel("t05")}
                      className="absolute -bottom-1 -left-1 h-6 w-6 rounded border border-amber-300 object-cover shadow"
                    />
                  )}
                  {seated && dogWolfOwnerRoles[seated.id] && (
                    <img
                      src={getRoleImage(dogWolfOwnerRoles[seated.id])}
                      alt={roleLabel(dogWolfOwnerRoles[seated.id])}
                      className="absolute -bottom-1 -right-1 h-6 w-6 rounded border border-amber-400 object-cover shadow"
                    />
                  )}
                </span>
                <span className="text-xs font-body max-w-[80px] truncate text-center mt-1 text-foreground">
                  {seated.name}
                </span>
                {(isGM || !!publicRole) && roleDef && (
                  <span className={`text-[10px] font-display leading-tight ${accent.text}`}>
                    {role ? roleLabel(role) : ""}
                  </span>
                )}
              </SeatControl>)}
              {/* Shaman charge boxes */}
              {isGM && isShaman && !isPermanentlyDead && onShamanChargeToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  {[0, 1].map((idx) => (
                    <Checkbox
                      key={idx}
                      checked={(independentPowerState?.shamanCharges ?? shamanCharges ?? 0) > idx}
                      onCheckedChange={() => {
                        if (independentPowerState) {
                          updateIndependentPowerState({ ...independentPowerState, shamanCharges: independentPowerState.shamanCharges > idx ? idx : idx + 1 });
                        } else onShamanChargeToggle(idx);
                      }}
                      className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                    />
                  ))}
                </div>
              )}
              {isGM && isActor && !dogState && !isPermanentlyDead && onActorIdolUseToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  {[0, 1].map((idx) => (
                    <Checkbox
                      key={idx}
                      checked={actorIdolUses > idx}
                      onCheckedChange={() => onActorIdolUseToggle(idx)}
                      className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                    />
                  ))}
                </div>
              )}
              {isGM && dogState && mechanicalRole === "a04" && !isPermanentlyDead && onDogActorIdolUseToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  {[0, 1].map((idx) => (
                    <Checkbox
                      key={idx}
                      checked={dogState.actorIdolUses > idx}
                      onCheckedChange={() => onDogActorIdolUseToggle(seated!.id, idx)}
                      className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                    />
                  ))}
                </div>
              )}
              {/* Tamer power exhaustion checkbox */}
              {isGM && !isPermanentlyDead && showFoxCheckbox && ((isFox && onFoxDisabledToggle) || (mechanicalRole === "v26" && onMonkeyDisabledToggle)) && (
                <div className="flex items-center gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={mechanicalRole === "v26" ? independentPowerState?.monkeyDisabled ?? monkeyDisabled : independentPowerState?.foxDisabled ?? foxDisabled}
                    aria-label={t("powerExhausted")}
                    onCheckedChange={() => {
                      if (mechanicalRole === "v26") {
                        if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, monkeyDisabled: !independentPowerState.monkeyDisabled });
                        else onMonkeyDisabledToggle?.();
                        return;
                      }
                      if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, foxDisabled: !independentPowerState.foxDisabled });
                      else onFoxDisabledToggle?.();
                    }}
                    className="h-4 w-4 rounded-none border-2 border-blue-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
                  />
                  <span className="text-[8px] leading-none text-muted-foreground">{t("powerExhausted")}</span>
                </div>
              )}
              {isGM && !isPermanentlyDead && (mechanicalRole === "t01" || mechanicalRole === "t03" || isBoneCollector) && onTravellerPowerUsedToggle && (
                <div className="flex items-center gap-1 mt-0.5" onClick={(event) => event.stopPropagation()}>
                  <Checkbox
                    checked={usedTravellerPowerIds.has(seated.id)}
                    aria-label={t("powerUsed")}
                    onCheckedChange={() => onTravellerPowerUsedToggle(seated.id)}
                    className="h-4 w-4 rounded-none border-2 border-blue-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
                  />
                  <span className="text-[8px] leading-none text-muted-foreground">{t("powerUsed")}</span>
                </div>
              )}
              {isGM && !isPermanentlyDead && mechanicalRole === "t06" && onBureaucratUseToggle && (
                <div className="flex items-center gap-1 mt-0.5" onClick={(event) => event.stopPropagation()}>
                  {[0, 1].map((index) => (
                    <Checkbox
                      key={index}
                      checked={(bureaucratUsesByPlayer[seated.id] ?? 0) > index}
                      aria-label={`${t("powerUsed")} ${index + 1}`}
                      onCheckedChange={() => onBureaucratUseToggle(seated.id, index)}
                      className="h-4 w-4 rounded-none border-2 border-blue-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
                    />
                  ))}
                </div>
              )}
              {/* Cupid (s01) protection charges */}
              {isGM && mechanicalRole === ("s01" as RoleId) && showCupidCheckboxes && !isPermanentlyDead && onCupidChargeToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  {[0, 1].map((idx) => (
                    <Checkbox
                      key={idx}
                      checked={(independentPowerState?.cupidCharges ?? cupidCharges) > idx}
                      aria-label={`${getEffectLabel("immunity_cupid", lang)} · ${seated?.name ?? ""} · ${idx + 1}`}
                      onCheckedChange={() => {
                        if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, cupidCharges: independentPowerState.cupidCharges > idx ? idx : idx + 1 });
                        else onCupidChargeToggle(idx);
                      }}
                      className="h-6 w-6 border-primary data-[state=checked]:bg-primary"
                    />
                  ))}
                </div>
              )}
              {/* Big Bad Wolf (m01) checkboxes */}
              {isGM && mechanicalRole === ("m01" as RoleId) && !isPermanentlyDead && onBigBadWolfChargeToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  {[0, 1].map((idx) => (
                    <Checkbox
                      key={idx}
                      checked={(independentPowerState?.bigBadWolfCharges ?? bigBadWolfCharges ?? 0) > idx}
                      onCheckedChange={() => {
                        if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, bigBadWolfCharges: independentPowerState.bigBadWolfCharges > idx ? idx : idx + 1 });
                        else onBigBadWolfChargeToggle(idx);
                      }}
                      className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                    />
                  ))}
                </div>
              )}
              {/* Domador da Aranha (v23) daytime web-change checkbox */}
              {isGM && mechanicalRole === ("v23" as RoleId) && !isPermanentlyDead && onSpiderDayChangeToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={independentPowerState?.spiderDayChangeUsed ?? spiderDayChangeUsed}
                    aria-label={t("powerUsed")}
                    onCheckedChange={() => {
                      if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, spiderDayChangeUsed: !independentPowerState.spiderDayChangeUsed });
                      else onSpiderDayChangeToggle();
                    }}
                    className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                  />
                  <span className="text-[8px] leading-none text-muted-foreground">{t("powerUsed")}</span>
                </div>
              )}
              {isGM && mechanicalRole === ("m07" as RoleId) && !isPermanentlyDead && onMotherCurseChangeToggle && (
                <div className="mt-0.5 flex gap-1" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={independentPowerState?.motherCurseChangeUsed ?? motherCurseChangeUsed}
                    aria-label={t("powerUsed")}
                    onCheckedChange={() => {
                      if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, motherCurseChangeUsed: !independentPowerState.motherCurseChangeUsed });
                      else onMotherCurseChangeToggle();
                    }}
                    className="h-4 w-4 border-fuchsia-400 data-[state=checked]:bg-fuchsia-500"
                  />
                  <span className="text-[8px] leading-none text-muted-foreground">{t("powerUsed")}</span>
                </div>
              )}
              {/* Judge (v13) checkboxes */}
              {isGM && mechanicalRole === ("v13" as RoleId) && !isPermanentlyDead && onJudgeChargeToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  {[0, 1].map((idx) => (
                    <Checkbox
                      key={idx}
                      checked={(independentPowerState?.judgeCharges ?? judgeCharges ?? 0) > idx}
                      onCheckedChange={() => {
                        if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, judgeCharges: independentPowerState.judgeCharges > idx ? idx : idx + 1 });
                        else onJudgeChargeToggle(idx);
                      }}
                      className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                    />
                  ))}
                </div>
              )}
              {/* Accuser (v14) checkboxes */}
              {isGM && mechanicalRole === ("v14" as RoleId) && !isPermanentlyDead && onAccuserChargeToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  {[0, 1].map((idx) => (
                    <Checkbox
                      key={idx}
                      checked={(independentPowerState?.accuserCharges ?? accuserCharges ?? 0) > idx}
                      onCheckedChange={() => {
                        if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, accuserCharges: independentPowerState.accuserCharges > idx ? idx : idx + 1 });
                        else onAccuserChargeToggle(idx);
                      }}
                      className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                    />
                  ))}
                </div>
              )}
              {/* Vampire Wolf (m03) used checkbox */}
              {isGM && mechanicalRole === ("m03" as RoleId) && !isPermanentlyDead && onVampireWolfToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={independentPowerState?.vampireWolfUsed ?? vampireWolfUsed}
                    aria-label={t("powerUsed")}
                    onCheckedChange={() => {
                      if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, vampireWolfUsed: !independentPowerState.vampireWolfUsed });
                      else onVampireWolfToggle();
                    }}
                    className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                  />
                  <span className="text-[8px] leading-none text-muted-foreground">{t("powerUsed")}</span>
                </div>
              )}
              {/* Vampire victim keeps-power checkbox (square blue) */}
              {isGM && vampireRetentions[seated.id] !== undefined && !isPermanentlyDead && onVampireVictimToggle && (
                <label className="flex gap-1 mt-0.5 min-h-11 min-w-11 items-center cursor-pointer" onClick={(e) => e.stopPropagation()} title={t("keepsPowers")}>
                  <Checkbox
                    checked={vampireRetentions[seated.id]}
                    aria-label={t("keepsPowers")}
                    id={`conversion-retain-circle-${seated.id}`}
                    onCheckedChange={() => onVampireVictimToggle(seated.id)}
                    className="h-4 w-4 rounded-none border-2 border-blue-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
                  />
                </label>
              )}
            </motion.div>
          </div>
        ) : (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: i * 0.05 }}
            className="w-12 h-12 rounded-full border-2 border-dashed border-border/50 flex items-center justify-center"
          >
            <span className="text-muted-foreground/30 text-xs">{i + 1}</span>
          </motion.div>
        );

        return (
          <div
            key={i}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: x, top: y }}
            onDrop={(e) => handleDrop(e, i)}
            onDragEnter={handleDragOver}
            onDragOver={handleDragOver}
          >
            {playerNode}
            {seated && exiledPlayerIds.has(seated.id) && (
              <img src={ghostExiledIcon} alt="" className="pointer-events-none absolute inset-0 m-auto h-10 w-10 drop-shadow-lg" />
            )}
          </div>
        );
      })}

      {(insertionPlayerId || (allowSeatDrag && onInsertPlayer)) && totalSlots > 0 && seatedPlayers
        .map((player) => player.seat_position)
        .filter((position): position is number => position !== null)
        .sort((left, right) => left - right)
        .map((position, index, positions) => {
        const nextPosition = positions[(index + 1) % positions.length] + (index === positions.length - 1 ? totalSlots : 0);
        const midpoint = (position + (nextPosition - position) / 2) % totalSlots;
        const angle = (2 * Math.PI * midpoint) / totalSlots - Math.PI / 2;
        const x = radiusX * Math.cos(angle) + containerW / 2;
        const y = radiusY * Math.sin(angle) + containerH / 2;
        return <div
          key={`insert-${position}`}
          aria-label={`Insert after seat ${position + 1}`}
          className="absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-dashed border-gold bg-background/90 text-lg font-bold text-gold shadow-lg"
          style={{ left: x, top: y }}
          onDrop={(event) => handleInsertionDrop(event, position)}
          onDragEnter={handleDragOver}
          onDragOver={handleDragOver}
        >+</div>;
      })}
    </div>
  );
};
