import { CHARGE_POWERS } from "@/lib/powerState";
import { LimitedPowerUses } from "./LimitedPowerUses";
import { useEffect, useMemo, useRef, useState } from "react";
import { circleLayout } from "@/lib/circleLayout";
import { useSeatingMotion } from "@/hooks/useSeatingMotion";
import { Crosshair, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ROLES, type RoleId } from "@/lib/roles";
import { CHARACTER_ACCENT, getCharacterAffiliation } from "@/lib/characterAccent";
import { useRoleLabel, useT, useLanguage, getEffectLabel, getToast } from "@/lib/i18n";
import { resolveRoleImage } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import { PlayerStatusPopover, type ContextAction } from "./PlayerStatusPopover";
import type { PlayerStatus, StatusEffect } from "@/lib/effects";
import type { GMGlowCategory } from "@/lib/gmEffectGlows";
import { GMEffectGlow } from "./GMEffectGlow";
import { PlayerEffectIcons } from "./PlayerEffectIcons";
import ghostExiledIcon from "@/assets/display/icons/ghost_exiled.webp";
import { toast } from "sonner";
import type { PowerState } from "@/lib/powerState";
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
  developmentMode?: boolean;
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
  contextualActions?: (playerId: string) => ContextAction[];
  isPlaying?: boolean;
  poisonedPlayerId?: string | null;
  poisonedPlayerIds?: Set<string>;
  actingPoisonedPlayerIds?: Set<string>;
  illusionPlayerId?: string | null;
  illusionPlayerIds?: Set<string>;
  paranoidCharges?: number;
  onParanoidChargeToggle?: (index: number) => void;
  angelCharges?: number;
  onAngelChargeToggle?: (index: number) => void;
  shamanCharges?: number;
  onShamanChargeToggle?: (index: number) => void;
  compact?: boolean;
  foxDisabled?: boolean;
  onFoxDisabledToggle?: () => void;
  monkeyDisabled?: boolean;
  onMonkeyDisabledToggle?: () => void;
  effectGlows?: Record<string, readonly GMGlowCategory[]>;
  showFoxCheckbox?: boolean;
  tribunalParticipationPlayerIds?: ReadonlySet<string>;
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
  indicatorEffects?: Record<string, Set<StatusEffect>>;
  playerEffects?: Record<string, Set<StatusEffect>>;
  getStatusEffectLabel?: (playerId: string, effect: StatusEffect) => string;
  alignmentOptions?: readonly { objective: AlignmentObjective; playerId?: string; playerName?: string }[];
  alignmentSupportTargets?: Record<string, string>;
  alignmentOverrides?: Record<string, RoleId>;
  onSetAlignment?: (playerId: string, objective: AlignmentObjective | null, supportedPlayerId?: string) => void;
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
  onActorPowerStateChange?: (state: PowerState) => void;
  independentPowerStates?: Record<string, PowerState>;
  onIndependentPowerStateChange?: (playerId: string, state: PowerState) => void;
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
  developmentMode = false,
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
  contextualActions,
  isPlaying,
  poisonedPlayerId,
  poisonedPlayerIds = poisonedPlayerId ? new Set([poisonedPlayerId]) : new Set(),
  actingPoisonedPlayerIds = poisonedPlayerIds,
  illusionPlayerId,
  illusionPlayerIds = illusionPlayerId ? new Set([illusionPlayerId]) : new Set(),
  paranoidCharges = 0,
  onParanoidChargeToggle,
  angelCharges = 0,
  onAngelChargeToggle,
  shamanCharges = 0,
  onShamanChargeToggle,
  compact = false,
  foxDisabled = false,
  onFoxDisabledToggle,
  monkeyDisabled = false,
  onMonkeyDisabledToggle,
  effectGlows = {},
  showFoxCheckbox = true,
  tribunalParticipationPlayerIds,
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
  indicatorEffects,
  getStatusEffectLabel,
  alignmentOptions,
  alignmentSupportTargets,
  alignmentOverrides,
  onSetAlignment,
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
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const seatedPlayers = players.filter((p) => p.seat_position !== null);
  const seatsRef = useRef<HTMLDivElement>(null);
  const [draggedPlayerId, setDraggedPlayerId] = useState<string | null>(null);
  const cancelSeatMotion = useSeatingMotion(seatsRef, !!draggedPlayerId);
  // Listen after sources populate dataTransfer, including roster and Traveller sources
  // outside this circle. No pointer-move state or reads from protected dragover data.
  useEffect(() => {
    const start = (event: DragEvent) => {
      // Snap to authoritative coordinates before the browser captures its drag image.
      cancelSeatMotion();
      setDraggedPlayerId(event.defaultPrevented ? null : event.dataTransfer?.getData("playerId") || null);
    };
    const finish = () => setDraggedPlayerId(null);
    document.addEventListener("dragstart", start);
    document.addEventListener("dragend", finish);
    document.addEventListener("drop", finish, true);
    window.addEventListener("blur", finish);
    return () => {
      document.removeEventListener("dragstart", start);
      document.removeEventListener("dragend", finish);
      document.removeEventListener("drop", finish, true);
      window.removeEventListener("blur", finish);
    };
  }, [cancelSeatMotion]);
  const showInsertionPoints = !hideSensitiveInfo && !!onInsertPlayer && !!draggedPlayerId
    && players.some(player => player.id === draggedPlayerId)
    && (insertionPlayerId ? draggedPlayerId === insertionPlayerId : allowSeatDrag);

  const publicDisplay = hideSensitiveInfo && !isGM;
  const containerRef = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState<number>();
  const measureRoleSeats = isGM && !hideSensitiveInfo && (isPlaying || !!onPlayerClick);
  const [seatSize, setSeatSize] = useState<{ width: number; height: number }>();
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const seats = Array.from(seatsRef.current?.querySelectorAll<HTMLElement>("[data-seated-player]") ?? []);
    const measure = () => {
      setAvailableWidth(container.getBoundingClientRect().width);
      const size = (publicDisplay || measureRoleSeats) && seats.length
        ? { width: Math.max(...seats.map(seat => seat.offsetWidth)), height: Math.max(...seats.map(seat => seat.offsetHeight)) }
        : undefined;
      setSeatSize(previous => previous?.width === size?.width && previous?.height === size?.height ? previous : size);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    seats.forEach(seat => observer.observe(seat));
    measure();
    return () => observer.disconnect();
  }, [players, measureRoleSeats, publicDisplay]);
  const layout = useMemo(() => circleLayout(totalSlots, compact, availableWidth, seatSize), [totalSlots, compact, availableWidth, seatSize]);
  const { radiusX, radiusY } = layout;
  const largeDisplay = publicDisplay && (availableWidth ?? 0) >= 600 && totalSlots <= 16;
  const publicName = largeDisplay ? "max-w-[132px] text-xl" : "max-w-[84px] text-sm";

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
    event.stopPropagation();
    const playerId = event.dataTransfer.getData("playerId");
    if (playerId && (!insertionPlayerId || playerId === insertionPlayerId)) {
      onInsertPlayer?.(playerId, afterPosition);
    }
  };

  const handleUnseat = (playerId: string) => {
    if (!roleAssignments) onDropPlayer(playerId, null);
  };

  const containerW = layout.width;
  const containerH = layout.height;
  // Keep the seat centres inside a shrinking container even on the frame
  // before ResizeObserver recomputes the ellipse and its vertical spacing.
  const seatLeft = (offset: number) => {
    const inset = containerW / 2 - radiusX;
    return `calc(50% + ${offset / radiusX} * max(0px, 50% - ${inset}px))`;
  };

  const getStatusClasses = (playerId: string) => {
    if (hideSensitiveInfo) return permanentlyDead.has(playerId) ? "grayscale opacity-50" : "";
    const isPDead = permanentlyDead.has(playerId);
    if (isPDead && isGM && effectGlows[playerId]?.length) return "opacity-70";
    if (isPDead) return "grayscale opacity-50";
    return "";
  };

  const getBorderClass = (playerId: string) => {
    if (hideSensitiveInfo) return CHARACTER_ACCENT.unknown.border;
    const status = playerStatuses[playerId];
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

  const getRoleImage = (roleId: RoleId, playerId?: string): string => resolveRoleImage(roleId, {
    skinPackId, seasonalEnabled, flexibleEnabled,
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
    if (ROLE_DRAG_ACTIONS[role] && role !== "v26" && !isPDead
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
    <div ref={containerRef} className="w-full min-w-0">
    <div ref={seatsRef} data-player-circle className="relative mx-auto max-w-full" style={{ width: containerW, height: containerH }}>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-16 h-16 rounded-full border border-border/50 flex items-center justify-center">
          <span className={`font-display tracking-wider ${publicDisplay ? "text-foreground text-base" : "text-muted-foreground/40 text-xs"}`}>
            {seatedPlayers.length}/{totalSlots}
          </span>
        </div>
      </div>

      {Array.from({ length: totalSlots }).map((_, i) => {
        const angle = layout.angle(i);
        const x = seatLeft(layout.offsetX(i));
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
        const isShaman = mechanicalRole === SHAMAN_ROLE;
        const isFox = mechanicalRole === ("v04" as RoleId);
        const independentPowerState = seated ? independentPowerStates[seated.id] : undefined;
        const dogState = seated ? dogWolfStates[seated.id] : undefined;
        const updateIndependentPowerState = (state: PowerState) => {
          if (!seated) return;
          if (onIndependentPowerStateChange) onIndependentPowerStateChange(seated.id, state);
          else if (isActor && onActorPowerStateChange) onActorPowerStateChange(state);
        };
        const effects = seated && !hideSensitiveInfo ? (_playerEffects[seated.id] || new Set<StatusEffect>()) : new Set<StatusEffect>();
        const accent = seated ? getAccent(seated.id) : CHARACTER_ACCENT.unknown;

        const showStatusPopover = seated && !onPlayerClick && !hideSensitiveInfo && isGM && isPlaying && contextualActions;
        const wrapStatusControl = (control: React.ReactNode) => seated && showStatusPopover ? (
          <PlayerStatusPopover
            playerDeviceId={developmentMode ? seated.id : undefined}
            actions={contextualActions?.(seated.id) ?? []}
            open={openPopoverId === seated.id}
            onOpenChange={(open) => setOpenPopoverId(open ? seated.id : null)}
            alignmentOptions={alignmentOptions}
            alignmentOverride={alignmentOverrides?.[seated.id]}
            alignmentSupportTarget={alignmentSupportTargets?.[seated.id]}
            onSetAlignment={onSetAlignment ? (objective, supportedPlayerId) => onSetAlignment(seated.id, objective, supportedPlayerId) : undefined}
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
            <div
              className={`flex cursor-pointer flex-col items-center rounded-lg ${measureRoleSeats ? "w-20" : ""} ${getStatusClasses(seated.id)} ${hasDrag ? "cursor-grab active:cursor-grabbing" : ""} ${selectedPlayerId === seated.id ? "outline outline-4 outline-primary/70 outline-offset-4" : ""}`}
            >
              {!hideSensitiveInfo && <PlayerEffectIcons baseRole={baseRole ?? role} effects={indicatorEffects?.[seated.id] ?? effects} poisoned={isThisPoisoned}
                illusion={isThisIllusion} language={lang} compact label={effect => getStatusEffectLabel?.(seated.id, effect) ?? getEffectLabel(effect, lang)} />}
              {wrapStatusControl(<SeatControl data-drag-handle type={SeatControl === "button" ? "button" : undefined}
                aria-label={SeatControl === "button" ? seated.name : undefined}
                onClick={onPlayerClick ? () => onPlayerClick(seated.id) : canUnseat ? () => handleUnseat(seated.id) : undefined}
                className="flex flex-col items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                <span className="relative m-1 block">
                  {isGM && !hideSensitiveInfo && <GMEffectGlow categories={effectGlows[seated.id] ?? []} />}
                  {roleDef && role ? (
                    <span
                      className={`block h-14 w-14 flex-shrink-0 overflow-hidden rounded-lg border-2 shadow-md ${getBorderClass(seated.id)}`}
                    >
                      <img
                        src={getRoleImage(role, seated.id)}
                        alt={role ? roleLabel(role) : ""}
                        className={`w-full h-full object-cover ${isPermanentlyDead ? "grayscale" : ""}`}
                      />
                    </span>
                  ) : (
                    <span className={`${largeDisplay ? "h-16 w-16" : "h-12 w-12"} rounded-full bg-card border-2 ${getBorderClass(seated.id)} flex items-center justify-center paper-texture flex-shrink-0`}>
                      <span className={`font-display font-bold ${largeDisplay ? "text-2xl" : "text-sm"}`}>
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
                <span data-display-name={publicDisplay || undefined} className={`font-body text-center mt-1 text-foreground ${publicDisplay ? publicName + " font-semibold leading-tight [overflow-wrap:anywhere]" : "text-xs max-w-[80px] truncate"}`}>
                  {seated.name}
                </span>
                {(isGM || !!publicRole) && roleDef && (
                  <span className={`font-display leading-tight ${publicDisplay ? "max-w-[96px] text-center text-sm [overflow-wrap:anywhere]" : "text-[10px]"} ${measureRoleSeats ? "max-w-[80px] break-words text-center" : ""} ${accent.text}`}>
                    {role ? roleLabel(role) : ""}
                  </span>
                )}
              </SeatControl>)}
              <div data-player-power-usage className="gm-power-usage flex w-20 max-w-full flex-wrap justify-center gap-1 empty:hidden">
              {isGM && !isPermanentlyDead && (mechanicalRole === "v10" || mechanicalRole === "v18") && (
                <div className="flex gap-1 mt-0.5" onClick={event => event.stopPropagation()}>
                  <LimitedPowerUses
                    consumedUses={independentPowerState?.[CHARGE_POWERS[mechanicalRole].field] ?? (mechanicalRole === "v10" ? paranoidCharges : angelCharges)}
                    maxUses={CHARGE_POWERS[mechanicalRole].max} accessibleName={`${roleLabel(mechanicalRole)} · ${seated.name}`}
                    onToggle={index => {
                      const field = CHARGE_POWERS[mechanicalRole].field;
                      const count = independentPowerState?.[field] ?? (mechanicalRole === "v10" ? paranoidCharges : angelCharges);
                      if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, [field]: count > index ? index : index + 1 });
                      else (mechanicalRole === "v10" ? onParanoidChargeToggle : onAngelChargeToggle)?.(index);
                    }} />
                </div>
              )}
              {isGM && !isPermanentlyDead && !isMime && (mechanicalRole === "x01" || mechanicalRole === "v30") && independentPowerState && <LimitedPowerUses data-game-command
                consumedUses={independentPowerState[CHARGE_POWERS[mechanicalRole].field]} maxUses={CHARGE_POWERS[mechanicalRole].max}
                accessibleName={`${t("powerUsed")} · ${seated.name}`}
                onToggle={index => { const field = CHARGE_POWERS[mechanicalRole].field; const next = { ...independentPowerState, [field]: independentPowerState[field] > index ? index : index + 1 }; updateIndependentPowerState(next); }} />}
              {/* Shaman charge boxes */}
              {isGM && isShaman && !isPermanentlyDead && onShamanChargeToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <LimitedPowerUses consumedUses={(independentPowerState?.shamanCharges ?? shamanCharges ?? 0)} maxUses={CHARGE_POWERS.e03.max}
                accessibleName={`${t("powerUsed")} · ${seated.name}`} onToggle={idx => {
                        if (independentPowerState) {
                          updateIndependentPowerState({ ...independentPowerState, shamanCharges: independentPowerState.shamanCharges > idx ? idx : idx + 1 });
                        } else onShamanChargeToggle(idx);
                      }} checkboxClassName="h-4 w-4 border-primary data-[state=checked]:bg-primary" />
                </div>
              )}
              {isGM && isActor && !dogState && !isPermanentlyDead && onActorIdolUseToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <LimitedPowerUses consumedUses={actorIdolUses} maxUses={2}
                accessibleName={`${t("powerUsed")} · ${seated.name}`} onToggle={idx => onActorIdolUseToggle(idx)} checkboxClassName="h-4 w-4 border-primary data-[state=checked]:bg-primary" />
                </div>
              )}
              {isGM && dogState && mechanicalRole === "a04" && !isPermanentlyDead && onDogActorIdolUseToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <LimitedPowerUses consumedUses={dogState.actorIdolUses} maxUses={2}
                accessibleName={`${t("powerUsed")} · ${seated.name}`} onToggle={idx => onDogActorIdolUseToggle(seated!.id, idx)} checkboxClassName="h-4 w-4 border-primary data-[state=checked]:bg-primary" />
                </div>
              )}
              {/* Tamer power exhaustion checkbox */}
              {isGM && !isPermanentlyDead && showFoxCheckbox && ((isFox && onFoxDisabledToggle) || (mechanicalRole === "v26" && onMonkeyDisabledToggle)) && (
                <label className="power-usage-target flex items-center gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={mechanicalRole === "v26" ? independentPowerState?.monkeyDisabled ?? monkeyDisabled : independentPowerState?.foxDisabled ?? foxDisabled}
                    title={t("powerExhausted")} aria-label={t("powerExhausted")}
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
                </label>
              )}
              {isGM && !isPermanentlyDead && (mechanicalRole === "t01" || mechanicalRole === "t03" || isBoneCollector) && onTravellerPowerUsedToggle && (
                <label className="power-usage-target flex items-center gap-1 mt-0.5" onClick={(event) => event.stopPropagation()}>
                  <Checkbox
                    checked={usedTravellerPowerIds.has(seated.id)}
                    title={t("powerUsed")} aria-label={t("powerUsed")}
                    onCheckedChange={() => onTravellerPowerUsedToggle(seated.id)}
                    className="h-4 w-4 rounded-none border-2 border-blue-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
                  />
                </label>
              )}
              {isGM && !isPermanentlyDead && mechanicalRole === "t06" && onBureaucratUseToggle && (
                <div className="flex items-center gap-1 mt-0.5" onClick={(event) => event.stopPropagation()}>
                  <LimitedPowerUses consumedUses={(bureaucratUsesByPlayer[seated.id] ?? 0)} maxUses={2}
                accessibleName={`${t("powerUsed")} · ${seated.name}`} onToggle={index => onBureaucratUseToggle(seated.id, index)} checkboxClassName="h-4 w-4 rounded-none border-2 border-blue-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500" />
                </div>
              )}
              {/* Cupid (s01) protection charges */}
              {isGM && mechanicalRole === ("s01" as RoleId) && showCupidCheckboxes && !isPermanentlyDead && onCupidChargeToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <LimitedPowerUses data-game-command consumedUses={(independentPowerState?.cupidCharges ?? cupidCharges)} maxUses={CHARGE_POWERS.s01.max}
                accessibleName={`${getEffectLabel("immunity_cupid", lang)} · ${seated?.name ?? ""}`} onToggle={idx => {
                          if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, cupidCharges: independentPowerState.cupidCharges > idx ? idx : idx + 1 });
                          else onCupidChargeToggle(idx);
                        }} checkboxClassName="h-4 w-4 border-primary data-[state=checked]:bg-primary" />
                </div>
              )}
              {/* Big Bad Wolf (m01) checkboxes */}
              {isGM && mechanicalRole === ("m01" as RoleId) && !isPermanentlyDead && onBigBadWolfChargeToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <LimitedPowerUses data-game-command consumedUses={(independentPowerState?.bigBadWolfCharges ?? bigBadWolfCharges ?? 0)} maxUses={CHARGE_POWERS.m01.max}
                accessibleName={`${getEffectLabel("immunity_full", lang)} · ${seated.name}`} onToggle={idx => {
                          if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, bigBadWolfCharges: independentPowerState.bigBadWolfCharges > idx ? idx : idx + 1 });
                          else onBigBadWolfChargeToggle(idx);
                        }} checkboxClassName="h-4 w-4 border-primary data-[state=checked]:bg-primary" />
                </div>
              )}
              {/* Domador da Aranha (v23) daytime web-change checkbox */}
              {isGM && mechanicalRole === ("v23" as RoleId) && !isPermanentlyDead && onSpiderDayChangeToggle && (
                <label className="power-usage-target flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={independentPowerState?.spiderDayChangeUsed ?? spiderDayChangeUsed}
                    title={t("powerUsed")} aria-label={t("powerUsed")}
                    onCheckedChange={() => {
                      if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, spiderDayChangeUsed: !independentPowerState.spiderDayChangeUsed });
                      else onSpiderDayChangeToggle();
                    }}
                    className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                  />
                </label>
              )}
              {isGM && mechanicalRole === ("m07" as RoleId) && !isPermanentlyDead && onMotherCurseChangeToggle && (
                <label className="power-usage-target mt-0.5 flex gap-1" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={independentPowerState?.motherCurseChangeUsed ?? motherCurseChangeUsed}
                    title={t("powerUsed")} aria-label={t("powerUsed")}
                    onCheckedChange={() => {
                      if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, motherCurseChangeUsed: !independentPowerState.motherCurseChangeUsed });
                      else onMotherCurseChangeToggle();
                    }}
                    className="h-4 w-4 border-fuchsia-400 data-[state=checked]:bg-fuchsia-500"
                  />
                </label>
              )}
              {/* Judge (v13) checkboxes */}
              {isGM && mechanicalRole === ("v13" as RoleId) && !isPermanentlyDead && (!tribunalParticipationPlayerIds || tribunalParticipationPlayerIds.has(seated.id)) && onJudgeChargeToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <LimitedPowerUses consumedUses={(independentPowerState?.judgeCharges ?? judgeCharges ?? 0)} maxUses={CHARGE_POWERS.v13.max}
                accessibleName={`${t("powerUsed")} · ${seated.name}`} onToggle={idx => {
                        if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, judgeCharges: independentPowerState.judgeCharges > idx ? idx : idx + 1 });
                        else onJudgeChargeToggle(idx);
                      }} checkboxClassName="h-4 w-4 border-primary data-[state=checked]:bg-primary" />
                </div>
              )}
              {/* Accuser (v14) checkboxes */}
              {isGM && mechanicalRole === ("v14" as RoleId) && !isPermanentlyDead && (!tribunalParticipationPlayerIds || tribunalParticipationPlayerIds.has(seated.id)) && onAccuserChargeToggle && (
                <div className="flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <LimitedPowerUses consumedUses={(independentPowerState?.accuserCharges ?? accuserCharges ?? 0)} maxUses={CHARGE_POWERS.v14.max}
                accessibleName={`${t("powerUsed")} · ${seated.name}`} onToggle={idx => {
                        if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, accuserCharges: independentPowerState.accuserCharges > idx ? idx : idx + 1 });
                        else onAccuserChargeToggle(idx);
                      }} checkboxClassName="h-4 w-4 border-primary data-[state=checked]:bg-primary" />
                </div>
              )}
              {/* Vampire Wolf (m03) used checkbox */}
              {isGM && mechanicalRole === ("m03" as RoleId) && !isPermanentlyDead && onVampireWolfToggle && (
                <label className="power-usage-target flex gap-1 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={independentPowerState?.vampireWolfUsed ?? vampireWolfUsed}
                    title={t("powerUsed")} aria-label={t("powerUsed")}
                    onCheckedChange={() => {
                      if (independentPowerState) updateIndependentPowerState({ ...independentPowerState, vampireWolfUsed: !independentPowerState.vampireWolfUsed });
                      else onVampireWolfToggle();
                    }}
                    className="h-4 w-4 border-primary data-[state=checked]:bg-primary"
                  />
                </label>
              )}
              {/* Vampire victim keeps-power checkbox (square blue) */}
              {isGM && vampireRetentions[seated.id] !== undefined && !isPermanentlyDead && onVampireVictimToggle && (
                <label className="flex gap-1 mt-0.5 min-h-11 min-w-11 items-center cursor-pointer" onClick={(e) => e.stopPropagation()} title={t("keepsPowers")}>
                  <Checkbox
                    checked={vampireRetentions[seated.id]}
                    title={t("keepsPowers")} aria-label={t("keepsPowers")}
                    id={`conversion-retain-circle-${seated.id}`}
                    onCheckedChange={() => onVampireVictimToggle(seated.id)}
                    className="h-4 w-4 rounded-none border-2 border-blue-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500"
                  />
                </label>
              )}
              </div>
            </div>
          </div>
        ) : (
          <div
            aria-label={t("emptySeat").replace("{seat}", String(i + 1))}
            className="w-12 h-12 rounded-full border-2 border-dashed border-muted-foreground bg-secondary flex items-center justify-center"
          >
            <span className="text-foreground font-display text-sm">{i + 1}</span>
          </div>
        );

        return (
          <div
            key={seated ? seated.id : `empty-${i}`}
            data-seat-position={i}
            data-seated-player={seated?.id}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: x, top: y, translate: "0px 0px" }}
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

      {showInsertionPoints && totalSlots > 1 && seatedPlayers
        .map((player) => player.seat_position)
        .filter((position): position is number => position !== null)
        .sort((left, right) => left - right)
        .filter(position => seatedPlayers.some(player => player.seat_position === (position + 1) % totalSlots))
        .map((position) => {
        const midpoint = position + 0.5;
        const angle = layout.angle(midpoint);
        const x = seatLeft(radiusX * Math.cos(angle));
        const y = radiusY * Math.sin(angle) + containerH / 2;
        return <div
          key={`insert-${position}`}
          aria-label={t("insertAfterSeat").replace("{seat}", String(position + 1))}
          data-seat-insertion={position}
          className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
          style={{ left: x, top: y }}
          onDrop={(event) => handleInsertionDrop(event, position)}
          onDragEnter={handleDragOver}
          onDragOver={handleDragOver}
        ><span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-gold bg-background text-gold">+</span></div>;
      })}
    </div>
    </div>
  );
};
