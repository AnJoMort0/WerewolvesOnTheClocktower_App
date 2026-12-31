import { CHARGE_POWERS } from "@/lib/powerState";
import { LimitedPowerUses, PowerUseCheckbox } from "./LimitedPowerUses";
import type { CollectorCopy } from "@/lib/collector";
import type { SourceEffects } from "@/lib/sourceEffects";
import { useEffect, useMemo, useCallback, useRef, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Smartphone, Moon, Sun } from "lucide-react";
import { hasSpiderDisplayableCards } from "@/lib/informationResolution";
import { getScriptPhoneMode } from "@/lib/phoneActions";
import { PHONE_MODE, type PhoneMode } from "@/lib/phoneActionModes";
import { PHONE_ACTION_PRESENTATION } from "@/lib/phoneActionPresentation";
import { placeColossusLines } from "@/lib/colossus";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  parseScriptText,
  type ScriptLine,
} from "@/lib/nightScript";
import { format, useLanguage, getScripts, getDynamic, getEffectLabel, getRoleLabel, getTranslation, t, getToast, type Language } from "@/lib/i18n";
import { EVIL_ROLES, WEREWOLF_ROLES, type RoleId } from "@/lib/roles";
import { resolveRoleImage } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import { resolveObservation } from "@/lib/information";
import poisonedIcon from "@/assets/display/icons/poisoned.webp";
import cursedIcon from "@/assets/display/icons/cursed.webp";
import inspectIcon from "@/assets/display/icons/inspect.webp";
import mimeModalIcon from "@/assets/display/icons/mime_modal.webp";
import { toast } from "sonner";
import type { PlayerStatus } from "@/lib/effects";
import { EMPTY_POWER_STATE, type PowerState } from "@/lib/powerState";
import { appendButlerMasterPhrase, isPlayerActingPoisonedWithButler } from "@/lib/butler";
import { appearsAsWerewolfToBoy } from "@/lib/disguiser";
import type { DogWolfStates } from "@/lib/dogWolf";
import { ROLE_DRAG_ACTIONS } from "@/lib/roleActions";

const EMPTY_COMPLETED_LINE_KEYS = new Set<string>();

export type ScriptActionLine = {
  key: string;
  requires: readonly RoleId[];
  sourcePlayerId?: string | null;
  participantIds: string[];
  progressOrder: number | null;
  countsAsAction: boolean;
  groupKey?: string;
  phoneMode?: PhoneMode | null;
};

const DRAG_ACTION_BY_ROLE: Partial<Record<RoleId, string>> = {
  e02: "poison",
  e01: "kill",
  m06: "kill",
  e03: "shaman",
  m11: "illusion",
  ...ROLE_DRAG_ACTIONS,
};

interface NightScriptProps {
  activeRoles: Set<RoleId>;
  permanentlyDead: Set<string>;
  poisonedPlayerId: string | null;
  poisonedPlayerIds?: Set<string>;
  illusionPlayerId: string | null;
  illusionPlayerIds?: Set<string>;
  roleAssignments: Record<string, RoleId>;
  baseRoleAssignments?: Record<string, RoleId>;
  nightNumber: number;
  onEndNight: () => void;
  shamanCharges: number;
  onShamanChargeToggle: (index: number) => void;
  lastNightDeadPlayerIds: string[];
  players: Array<{ id: string; name: string; seat_position: number | null }>;
  onFortuneTellerReveal?: (sourcePlayerId?: string | null) => void;
  playerStatuses?: Record<string, PlayerStatus>;
  foxDisabled: boolean;
  onFoxDisabledToggle: () => void;
  monkeyDisabled?: boolean;
  onMonkeyDisabledToggle?: () => void;
  conditionKeys?: Record<string, boolean>;
  playerEffects?: Record<string, Set<string>>;
  prophecyGhostPlayerIds?: Set<string>;
  powerlessPlayerIds?: Set<string>;
  onLittleGirlReveal?: (sourcePlayerId?: string | null) => void;
  onLamplighterReveal?: (sourcePlayerId?: string | null) => void;
  onWerewolfSeerReveal?: (sourcePlayerId?: string | null) => void;
  onMimeReveal?: (sourcePlayerId?: string | null) => void;
  // Inline checkbox state for roles with limited uses
  onPhoneToggle?: (mode: PhoneMode, lineKey: string, sourcePlayerId: string | null, progressOrder: number | null) => void;
  activePhoneLineKey?: string | null;
  activePhoneLineKeys?: ReadonlySet<string>;
  paranoidCharges?: number;
  onParanoidChargeToggle?: (idx: number) => void;
  angelCharges?: number;
  onAngelChargeToggle?: (idx: number) => void;
  bigBadWolfCharges?: number;
  onBigBadWolfChargeToggle?: (idx: number) => void;
  cupidCharges?: number;
  onCupidChargeToggle?: (idx: number) => void;
  vampireWolfUsed?: boolean;
  onVampireWolfToggle?: (source?: string | null) => void;
  judgeCharges?: number;
  onJudgeChargeToggle?: (idx: number) => void;
  accuserCharges?: number;
  onAccuserChargeToggle?: (idx: number) => void;
  onSpiderReveal?: (sourcePlayerId?: string | null) => void;
  motherCurseChangeUsed?: boolean;
  onMotherCurseChangeToggle?: () => void;
  motherCurseActionSourcePlayerIds?: Set<string>;
  onSpyReveal?: (sourcePlayerId?: string | null) => void;
  onScriptRolesVisible?: (roles: RoleId[]) => void;
  completedLineKeys?: Set<string>;
  onLineCompletedChange?: (key: string, completed: boolean, progressOrder: number | null, participantIds?: string[]) => void;
  onPowerUseChange?: (role: RoleId, sourcePlayerId: string, used: boolean, useIndex: number) => void;
  colossusNightSeed?: number;
  onScriptLinesChange?: (lines: ScriptActionLine[]) => void;
  autoCompleteRole?: RoleId | null;
  autoCompleteSourcePlayerIds?: string[];
  autoCompleteVersion?: number;
  actorPlayerId?: string | null;
  actorCopiedRole?: RoleId | null;
  actorCopyNoticeNight?: number | null;
  actorPowerState?: PowerState;
  onActorPowerStateChange?: (state: PowerState) => void;
  mimePlayerId?: string | null;
  mimeMechanicalRole?: RoleId | null;
  deathTriggeredSourcePlayerIds?: Record<string, string[]>;
  dogWolfStates?: DogWolfStates;
  dogWolfPlayerIds?: string[];
  abilityRoleAssignments?: Record<string, RoleId>;
  objectiveRoleAssignments?: Record<string, RoleId>;
  spiderCaughtBySource?: Record<string, string[]>;
  independentPowerStates?: Record<string, PowerState>;
  onIndependentPowerStateChange?: (playerId: string, state: PowerState) => void;
  drunkardMechanicPlayerIds?: Set<string>;
  collectorCopies?: Record<string, CollectorCopy>;
  sourceEffects?: SourceEffects;
  butlerMasterPlayerId?: string | null;
  butlerMasterLineKey?: string | null;
  butlerPoisoned?: boolean;
  disguisedRolesByPlayer?: Record<string, RoleId>;
}

type ScriptRenderItem = {
  groupKey?: string;
  line: ScriptLine;
  key: string;
  progressOrder: number | null;
  actorLine?: boolean;
  replaceAllRoleTokens?: boolean;
  actorNotice?: boolean;
  actorJoins?: boolean;
  drunkardLine?: boolean;
  drunkardActingPoisoned?: boolean;
  dogWolfLine?: boolean;
  dogWolfStandalone?: boolean;
  dogWolfActingPoisoned?: boolean;
  mimeLine?: boolean;
  boneCollectorLine?: boolean;
  actingPoisoned?: boolean;
  actingCursed?: boolean;
  sourcePlayerId?: string | null;
};

/** Keep intervening copied actions in their established script order. */
function groupScriptPresentation(items: ScriptRenderItem[]): ScriptRenderItem[][] {
  const groups: ScriptRenderItem[][] = [];
  for (let start = 0; start < items.length;) {
    let end = start;
    const key = items[start].groupKey;
    if (key) for (let index = start + 1; index < items.length; index++) if (items[index].groupKey === key) end = index;
    groups.push(items.slice(start, end + 1));
    start = end + 1;
  }
  return groups;
}

function isLineRelevant(
  line: ScriptLine,
  roleAssignments: Record<string, RoleId>,
  permanentlyDeadPlayerIds: Set<string>,
  prophecyGhostPlayerIds: Set<string> = new Set(),
): boolean {
  if (!line.requires) return true;
  if (line.conditionKey === "jesterExecuted" || line.conditionKey === "hunterDied" || line.conditionKey === "soldierDied" || line.conditionKey === "redHoodExecuted" || line.conditionKey === "colossusAttacked") {
    return true;
  }
  return line.requires.some((r) => {
    const playersWithRole = Object.entries(roleAssignments).filter(([, role]) => role === r);
    if (playersWithRole.length === 0) return false;
    return playersWithRole.some(([pid]) => !permanentlyDeadPlayerIds.has(pid) || prophecyGhostPlayerIds.has(pid));
  });
}

function getLineDragAction(line: ScriptLine): "poison" | "kill" | "shaman" | "illusion" | null {
  if (!line.requires) return null;
  if (line.requires.length === 1 && line.requires[0] === ("e02" as RoleId)) return "poison";
  // Werewolf line has multiple requires now - check if e01 is included
  if (line.requires.includes("e01" as RoleId) && line.requires.includes("m01" as RoleId)) return "kill";
  if (line.requires.length === 1 && line.requires[0] === ("e03" as RoleId)) return "shaman";
  if (line.requires.length === 1 && line.requires[0] === ("m11" as RoleId)) return "illusion";
  return null;
}

function getRawLineDragAction(line: ScriptLine): string | null {
  // Soldier ghost line: drag to kill, sourced as soldier.
  if (line.conditionKey === "soldierDied") return "role-soldier-kill";
  // Caçador ghost lines also draggable as v08 kill
  if (line.conditionKey === "hunterDied" || line.conditionKey === "redHoodExecuted") return "role-v08";
  if (!line.requires?.length) return null;
  if (line.requires.length === 1 && line.requires[0] === "s01") {
    return line.conditionKey ? null : "role-s01";
  }
  const special = getLineDragAction(line);
  if (special) return special;
  if (line.requires.length === 1) return DRAG_ACTION_BY_ROLE[line.requires[0]] ?? null;
  if (line.requires.includes("e01") && line.requires.includes("m01")) return "kill";
  return null;
}

function dogArticle(lang: Language): string {
  return getTranslation(lang).ui.nightScript.dogArticle;
}

function replaceRoleWithDog(text: string, lang: Language, copiedRole?: RoleId | null): string {
  const dogToken = `{${t("dogCopyLabel", lang)}}`;
  if (copiedRole) {
    const escapedLabel = getRoleLabel(copiedRole, lang).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const roleWithArticlePattern = lang === "fr"
      ? new RegExp(`(?:La|Le)\\s+\\{${escapedLabel}\\}|L['’]\\{${escapedLabel}\\}`)
      : lang === "en"
      ? new RegExp(`The\\s+\\{${escapedLabel}\\}`)
      : new RegExp(`(?:A|O)\\s+\\{${escapedLabel}\\}`);
    const roleWithArticleGlobal = new RegExp(roleWithArticlePattern.source, "g");
    const rolePattern = new RegExp(`\\{${escapedLabel}\\}`, "g");
    return text
      .replace(roleWithArticleGlobal, `${dogArticle(lang)} ${dogToken}`)
      .replace(rolePattern, dogToken);
  }
  const articlePattern = lang === "fr"
    ? /(?:La|Le)\s+\{[^}]+\}|L['’]\{[^}]+\}/
    : lang === "en"
    ? /The\s+\{[^}]+\}/
    : /(?:A|O)\s+\{[^}]+\}/;
  const withArticle = text.replace(articlePattern, `${dogArticle(lang)} ${dogToken}`);
  return withArticle === text ? text.replace(/\{[^}]+\}/, dogToken) : withArticle;
}

function getMimeOnlyScriptLine(role: RoleId, lang: Language): ScriptLine | null {
  return getTranslation(lang).ui.nightScript.mimeOnlyLines[role] ?? null;
}

function ScriptLineDisplay({
  line,
  poisonedRoles,
  poisonedPlayerId,
  roleAssignments,
  shamanCharges,
  onShamanChargeToggle,
  isWerewolfLinePoisoned,
  lastNightDeadPlayerIds,
  onFortuneTellerReveal,
  onLittleGirlReveal,
  onLamplighterReveal,
  onWerewolfSeerReveal,
  onMimeReveal,
  onMonkeyReveal,
  dynamicText,
  foxDisabled,
  onFoxDisabledToggle,
  monkeyDisabled,
  onMonkeyDisabledToggle,
  showFoxCheckbox,
  forceStrikethrough,
  paranoidCharges,
  onParanoidChargeToggle,
  angelCharges,
  onAngelChargeToggle,
  bigBadWolfCharges,
  onBigBadWolfChargeToggle,
  cupidCharges,
  onCupidChargeToggle,
  showCupidCheckboxes,
  vampireWolfUsed,
  onVampireWolfToggle,
  judgeCharges,
  onJudgeChargeToggle,
  accuserCharges,
  onAccuserChargeToggle,
  onSpiderReveal,
  motherCurseChangeUsed = false,
  onMotherCurseChangeToggle,
  onSpyReveal,
  werewolvesAttackFailsText,
  lineCompleted,
  onLineCompletedChange,
  onPowerUseChange,
  actorLine,
  replaceAllRoleTokens,
  actorCopiedRole,
  sourcePlayerId,
  sourcePlayerName,
  disableDrag,
  actorJoins,
  drunkardLine,
  drunkardActingPoisoned,
  dogWolfLine,
  dogWolfStandalone,
  dogWolfCopiedRole,
  dogWolfActingPoisoned,
  mimeLine,
  boneCollectorLine,
  actingPoisoned,
  actingCursed = false,
  butlerAssisted = false,
  phoneControl,
  powerUseControl,
}: {
  line: ScriptLine;
  poisonedRoles: Set<RoleId>;
  poisonedPlayerId: string | null;
  roleAssignments: Record<string, RoleId>;
  shamanCharges: number;
  onShamanChargeToggle: (index: number) => void;
  isWerewolfLinePoisoned: boolean;
  lastNightDeadPlayerIds: string[];
  onFortuneTellerReveal?: (sourcePlayerId?: string | null) => void;
  onLittleGirlReveal?: (sourcePlayerId?: string | null) => void;
  onLamplighterReveal?: (sourcePlayerId?: string | null) => void;
  onWerewolfSeerReveal?: (sourcePlayerId?: string | null) => void;
  onMimeReveal?: (sourcePlayerId?: string | null) => void;
  onMonkeyReveal?: (sourcePlayerId?: string | null) => void;
  dynamicText?: string;
  foxDisabled?: boolean;
  onFoxDisabledToggle?: () => void;
  monkeyDisabled?: boolean;
  onMonkeyDisabledToggle?: () => void;
  showFoxCheckbox: boolean;
  forceStrikethrough?: boolean;
  paranoidCharges?: number;
  onParanoidChargeToggle?: (idx: number) => void;
  angelCharges?: number;
  onAngelChargeToggle?: (idx: number) => void;
  bigBadWolfCharges?: number;
  onBigBadWolfChargeToggle?: (idx: number) => void;
  cupidCharges?: number;
  onCupidChargeToggle?: (idx: number) => void;
  showCupidCheckboxes: boolean;
  vampireWolfUsed?: boolean;
  onVampireWolfToggle?: (source?: string | null) => void;
  judgeCharges?: number;
  onJudgeChargeToggle?: (idx: number) => void;
  accuserCharges?: number;
  onAccuserChargeToggle?: (idx: number) => void;
  onSpiderReveal?: (sourcePlayerId?: string | null) => void;
  motherCurseChangeUsed?: boolean;
  onMotherCurseChangeToggle?: () => void;
  onSpyReveal?: (sourcePlayerId?: string | null) => void;
  werewolvesAttackFailsText: string;
  lineCompleted: boolean;
  onLineCompletedChange: (completed: boolean) => void;
  onPowerUseChange: (used: boolean, useIndex?: number) => void;
  actorLine?: boolean;
  replaceAllRoleTokens?: boolean;
  actorCopiedRole?: RoleId | null;
  sourcePlayerId?: string | null;
  sourcePlayerName?: string;
  disableDrag?: boolean;
  actorJoins?: boolean;
  drunkardLine?: boolean;
  drunkardActingPoisoned?: boolean;
  dogWolfLine?: boolean;
  dogWolfStandalone?: boolean;
  dogWolfCopiedRole?: RoleId | null;
  dogWolfActingPoisoned?: boolean;
  mimeLine?: boolean;
  boneCollectorLine?: boolean;
  actingPoisoned?: boolean;
  actingCursed?: boolean;
  butlerAssisted?: boolean;
  phoneControl?: ReactNode;
  powerUseControl?: ReactNode;
}) {
  const lang = useLanguage();
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const originalText = dynamicText ?? line.text;
  const rawDisplayText = dogWolfLine
    ? `${dogWolfStandalone ? "" : "("}${replaceRoleWithDog(originalText, lang, dogWolfCopiedRole)}${dogWolfStandalone ? "" : ")"}`
    : actorJoins
    ? originalText.replace(/(\{[^}]+\})/, `$1 (+ {${getRoleLabel("a04", lang)}})`)
    : actorLine && actorCopiedRole
    ? originalText.replace(replaceAllRoleTokens ? /\{[^}]+\}/g : /\{[^}]+\}/, `{${getRoleLabel("a04", lang)}}`)
    : boneCollectorLine
    ? originalText.replace(/\{[^}]+\}/, `{${getRoleLabel("t05", lang)}}`)
    : mimeLine
    ? `(${originalText})`
    : originalText;
  const displayWithButler = butlerAssisted ? appendButlerMasterPhrase(rawDisplayText, lang) : rawDisplayText;
  const isStrikethrough = displayWithButler.startsWith("~~") && displayWithButler.endsWith("~~");
  const displayText = isStrikethrough ? displayWithButler.slice(2, -2) : displayWithButler;
  const { segments } = parseScriptText(displayText);
  const isPoisonedLine = dogWolfLine
    ? !!dogWolfActingPoisoned
    : drunkardLine
    ? !!drunkardActingPoisoned
    : actingPoisoned !== undefined
    ? actingPoisoned
    : line.requires?.some((r) => poisonedRoles.has(r));
  const candidateDragAction = disableDrag || actingCursed ? null : getRawLineDragAction(line);
  const isWerewolfLine = line.requires?.includes("e01" as RoleId) && line.requires?.includes("m01" as RoleId);
  const isShamanLine = line.requires?.length === 1 && line.requires[0] === ("e03" as RoleId);
  const isFortuneTellerLine = line.requires?.length === 1 && line.requires[0] === ("e04" as RoleId);
  const isFoxLine = line.requires?.length === 1 && line.requires[0] === ("v04" as RoleId);
  const isLittleGirlLine = line.requires?.length === 1 && line.requires[0] === ("v01" as RoleId);
  const isLamplighterLine = line.requires?.length === 1 && line.requires[0] === ("v21" as RoleId);
  const isWerewolfSeerLine = line.requires?.length === 1 && line.requires[0] === ("m02" as RoleId);
  const isMimeRevealLine = mimeLine || line.requires?.length === 1 && line.requires[0] === ("a03" as RoleId);
  const isMonkeyLine = line.requires?.length === 1 && line.requires[0] === "v26";
  const isGamblerLine = line.requires?.length === 1 && line.requires[0] === "t02";
  const isParanoidLine = line.requires?.length === 1 && line.requires[0] === ("v10" as RoleId);
  const isAngelLine = line.requires?.length === 1 && line.requires[0] === ("v18" as RoleId);
  const isBigBadWolfLine = line.requires?.length === 1 && line.requires[0] === ("m01" as RoleId);
  const isCupidLine = line.requires?.length === 1 && line.requires[0] === ("s01" as RoleId);
  const isVampireWolfLine = line.requires?.length === 1 && line.requires[0] === ("m03" as RoleId);
  const isJudgeLine = line.requires?.length === 1 && line.requires[0] === ("v13" as RoleId);
  const isAccuserLine = line.requires?.length === 1 && line.requires[0] === ("v14" as RoleId);
  const isSpiderCaughtLine = line.requires?.length === 1 && line.requires[0] === ("v23" as RoleId) && line.conditionKey === "spiderHasCaught";
  const isMotherLine = line.requires?.length === 1 && line.requires[0] === ("m07" as RoleId);
  const isSpyLine = line.requires?.length === 1 && line.requires[0] === ("f02" as RoleId) && line.conditionKey === "spyHasUnseen";
  const isA05Line = line.requires?.length === 1 && line.requires[0] === ("a05" as RoleId);
  const isA05Poisoned = sourcePlayerId ? isPoisonedLine : !!poisonedPlayerId && roleAssignments[poisonedPlayerId] === "a05";
  const a05Strike = isA05Line && isA05Poisoned;
  const hasRevealAction = !actingCursed && (
    (isFortuneTellerLine && lastNightDeadPlayerIds.length > 0 && !!onFortuneTellerReveal)
    || (isLittleGirlLine && !!onLittleGirlReveal)
    || (isLamplighterLine && !!onLamplighterReveal)
    || (isWerewolfSeerLine && !!onWerewolfSeerReveal)
    || (isMimeRevealLine && !!onMimeReveal)
    || (isMonkeyLine && !!onMonkeyReveal)
    || (isSpiderCaughtLine && !dynamicText && !!onSpiderReveal)
    || (isSpyLine && !!onSpyReveal)
  );
  const hasActionControl = !!phoneControl || hasRevealAction;
  const revealButtonClass = "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-blue-400 transition-colors hover:bg-primary/20";

  const isShamanPoisoned = useMemo(() => {
    if (sourcePlayerId) return isShamanLine && isPoisonedLine;
    if (!poisonedPlayerId) return false;
    return roleAssignments[poisonedPlayerId] === "e03";
  }, [isShamanLine, isPoisonedLine, poisonedPlayerId, roleAssignments, sourcePlayerId]);

  const effectiveWerewolfLinePoisoned = mimeLine ? false : isWerewolfLinePoisoned;
  const dragAction = candidateDragAction;

  const handleNativeDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    if (dragAction) {
      if (dragAction === "shaman" && isShamanPoisoned) {
        e.preventDefault();
        toast.warning(getToast("warnShamanPoisoned", lang));
        return;
      }
      e.dataTransfer.setData("action", dragAction);
      if (sourcePlayerId) e.dataTransfer.setData("sourcePlayerId", sourcePlayerId);
      e.dataTransfer.setData("fromScriptLine", "1");
      if (line.conditionKey) e.dataTransfer.setData("scriptConditionKey", line.conditionKey);
      e.dataTransfer.effectAllowed = "move";
    }
  };

  const handleShamanCheck = (index: number) => {
    // Shaman can always tick checkbox; only drag-drop resurrect is blocked when poisoned
    onPowerUseChange(shamanCharges <= index, index);
    onShamanChargeToggle(index);
  };

  return (
    <div
      draggable={!!dragAction}
      onDragStart={handleNativeDragStart}
      onClickCapture={(event) => {
        const button = (event.target as HTMLElement).closest("button");
        if (button && !button.hasAttribute("data-line-checkbox") && !button.hasAttribute("data-phone-control") && !button.hasAttribute("data-information-control") && !button.hasAttribute("data-game-command")) onLineCompletedChange(true);
      }}
    >
      <motion.div
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        data-script-line
        data-script-poisoned={isPoisonedLine || undefined}
        data-butler-master={butlerAssisted || undefined}
        className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 rounded-lg px-3 py-2 text-sm font-body leading-relaxed ${
          isPoisonedLine
            ? "gm-script-poisoned border border-lime-500/50 text-lime-100"
            : actingCursed
            ? "bg-fuchsia-950/35 border border-fuchsia-500/50 text-fuchsia-200"
            : "bg-card/50 border border-border/30"
        } ${dragAction ? "cursor-grab active:cursor-grabbing hover:border-primary/50" : ""}`}
      >
        <div className="min-w-0">
        <div data-script-text className="break-words">
        {drunkardLine && (
          <img
            src={resolveRoleImage("a01", { skinPackId, seasonalEnabled, flexibleEnabled }).src}
            alt={getRoleLabel("a01", lang)}
            title={getRoleLabel("a01", lang)}
            className="mb-1 mr-2 inline-block h-7 w-7 rounded border border-green-400 object-cover align-middle shadow"
          />
        )}
        {mimeLine && (
          <img
            src={resolveRoleImage("a03", { skinPackId, seasonalEnabled, flexibleEnabled }).src}
            alt={getRoleLabel("a03", lang)}
            title={getRoleLabel("a03", lang)}
            className="mb-1 mr-2 inline-block h-7 w-7 rounded border border-cyan-300 object-cover align-middle shadow"
          />
        )}
        {actingCursed && (
          <img src={cursedIcon} alt={getEffectLabel("cursed", lang)} title={getEffectLabel("cursed", lang)}
            className="mb-1 mr-2 inline-block h-6 w-6 object-contain align-middle" />
        )}
        {isWerewolfLine && effectiveWerewolfLinePoisoned ? (
          <span className={lineCompleted ? "line-through text-muted-foreground" : ""}>{parseScriptText(werewolvesAttackFailsText).segments.map((segment, index) => <span key={index} className={segment.isRole ? "font-bold text-blue-400" : undefined}>{segment.text}</span>)}</span>
        ) : (
          <span className={(isStrikethrough || forceStrikethrough || a05Strike || lineCompleted || (isGamblerLine && isPoisonedLine)) ? "line-through text-muted-foreground" : ""}>
            {segments.map((seg, i) =>
              seg.isRole ? (
                <span key={i} className={isPoisonedLine ? "font-bold text-green-400" : "font-bold text-blue-400"}>
                  {seg.text}
                </span>
              ) : (
                <span key={i}>{seg.text}</span>
              )
            )}
          </span>
        )}
        </div>
        <div data-script-uses className="flex min-w-0 items-center gap-1 empty:hidden">
        {powerUseControl}
        {!actingCursed && <>
        {/* Shaman power boxes */}
        {isShamanLine && !mimeLine && (
          <div className="flex items-center gap-1">
            <LimitedPowerUses consumedUses={shamanCharges} maxUses={CHARGE_POWERS.e03.max}
                accessibleName={`${t("powerUsed", lang)} · ${sourcePlayerName ?? ""}`} onToggle={idx => handleShamanCheck(idx)} />
            {isShamanPoisoned && (
              <img src={poisonedIcon} alt="" className="h-4 w-4 ml-1" />
            )}
          </div>
        )}

        {/* Tamer power exhaustion checkbox */}
        {showFoxCheckbox && ((isFoxLine && onFoxDisabledToggle != null) || (isMonkeyLine && onMonkeyDisabledToggle != null)) && (
          <div className="flex items-center gap-1">
            <PowerUseCheckbox
              checked={isMonkeyLine ? monkeyDisabled : foxDisabled}
              title={t("powerExhausted", lang)} aria-label={t("powerExhausted", lang)}
              onCheckedChange={() => {
                onPowerUseChange(!(isMonkeyLine ? monkeyDisabled : foxDisabled));
                if (isMonkeyLine) onMonkeyDisabledToggle?.();
                else onFoxDisabledToggle?.();
              }} />
          </div>
        )}

        {/* Generic 2-charge checkboxes for limited-use roles */}
        {isParanoidLine && !mimeLine && onParanoidChargeToggle != null && (
          <div className="flex items-center gap-1">
            <LimitedPowerUses consumedUses={(paranoidCharges ?? 0)} maxUses={CHARGE_POWERS.v10.max}
                accessibleName={`${t("powerUsed", lang)} · ${sourcePlayerName ?? ""}`} onToggle={idx => { onPowerUseChange((paranoidCharges ?? 0) <= idx, idx); onParanoidChargeToggle(idx); }} />
          </div>
        )}
        {isAngelLine && !mimeLine && onAngelChargeToggle != null && (
          <div className="flex items-center gap-1">
            <LimitedPowerUses consumedUses={(angelCharges ?? 0)} maxUses={CHARGE_POWERS.v18.max}
                accessibleName={`${t("powerUsed", lang)} · ${sourcePlayerName ?? ""}`} onToggle={idx => { onPowerUseChange((angelCharges ?? 0) <= idx, idx); onAngelChargeToggle(idx); }} />
          </div>
        )}
        {isBigBadWolfLine && onBigBadWolfChargeToggle != null && (
          <div className="flex items-center gap-1">
            <LimitedPowerUses data-game-command consumedUses={(bigBadWolfCharges ?? 0)} maxUses={CHARGE_POWERS.m01.max}
                accessibleName={`${getEffectLabel("immunity_full", lang)} · ${sourcePlayerName ?? getRoleLabel("m01", lang)}`} onToggle={idx => onBigBadWolfChargeToggle(idx)} />
          </div>
        )}
        {isCupidLine && showCupidCheckboxes && onCupidChargeToggle != null && (
          <div className="flex items-center gap-1">
            <LimitedPowerUses data-game-command consumedUses={(cupidCharges ?? 0)} maxUses={CHARGE_POWERS.s01.max}
                accessibleName={`${getEffectLabel("immunity_cupid", lang)} · ${sourcePlayerName ?? getRoleLabel("s01", lang)}`} onToggle={idx => onCupidChargeToggle(idx)} />
          </div>
        )}
        {isVampireWolfLine && onVampireWolfToggle != null && (
          <div className="flex items-center gap-1">
            <PowerUseCheckbox checked={!!vampireWolfUsed} title={t("powerUsed", lang)} aria-label={t("powerUsed", lang)} onCheckedChange={() => onVampireWolfToggle(sourcePlayerId)} />
          </div>
        )}
        {isJudgeLine && onJudgeChargeToggle != null && (
          <div className="flex items-center gap-1">
            <LimitedPowerUses consumedUses={(judgeCharges ?? 0)} maxUses={CHARGE_POWERS.v13.max}
                accessibleName={`${t("powerUsed", lang)} · ${sourcePlayerName ?? ""}`} onToggle={idx => { onPowerUseChange((judgeCharges ?? 0) <= idx, idx); onJudgeChargeToggle(idx); }} />
          </div>
        )}
        {isAccuserLine && onAccuserChargeToggle != null && (
          <div className="flex items-center gap-1">
            <LimitedPowerUses consumedUses={(accuserCharges ?? 0)} maxUses={CHARGE_POWERS.v14.max}
                accessibleName={`${t("powerUsed", lang)} · ${sourcePlayerName ?? ""}`} onToggle={idx => { onPowerUseChange((accuserCharges ?? 0) <= idx, idx); onAccuserChargeToggle(idx); }} />
          </div>
        )}
        {isMotherLine && onMotherCurseChangeToggle != null && (
          <div className="flex items-center gap-1">
            <PowerUseCheckbox checked={motherCurseChangeUsed} onCheckedChange={() => { onPowerUseChange(!motherCurseChangeUsed); onMotherCurseChangeToggle(); }}
              title={t("powerUsed", lang)} aria-label={t("powerUsed", lang)} />
          </div>
        )}
        </>}
        </div>
        </div>
        <div className="flex shrink-0 items-center justify-end gap-1 self-start min-h-6">
        {hasActionControl && (
          <div data-script-actions className="flex shrink-0 items-center justify-end gap-1">
            {phoneControl}
            {isFortuneTellerLine && lastNightDeadPlayerIds.length > 0 && onFortuneTellerReveal && (
              <button
                type="button"
                onClick={(event) => { event.stopPropagation(); onFortuneTellerReveal(sourcePlayerId); }}
                data-information-control className={revealButtonClass}
                aria-label={t("revealFortuneTellerTitle", lang)}
                title={t("revealFortuneTellerTitle", lang)}
              >
                <img src={inspectIcon} alt="" aria-hidden="true" className="h-4 w-4 object-contain" />
              </button>
            )}
            {isLittleGirlLine && onLittleGirlReveal && (
              <button type="button" onClick={(event) => { event.stopPropagation(); onLittleGirlReveal(sourcePlayerId); }} data-information-control className={revealButtonClass} aria-label={t("revealLittleGirlTitle", lang)} title={t("revealLittleGirlTitle", lang)}><img src={inspectIcon} alt="" aria-hidden="true" className="h-4 w-4 object-contain" /></button>
            )}
            {isLamplighterLine && onLamplighterReveal && (
              <button type="button" onClick={(event) => { event.stopPropagation(); onLamplighterReveal(sourcePlayerId); }} data-information-control className={revealButtonClass} aria-label={t("revealLamplighterTitle", lang)} title={t("revealLamplighterTitle", lang)}><img src={inspectIcon} alt="" aria-hidden="true" className="h-4 w-4 object-contain" /></button>
            )}
            {isWerewolfSeerLine && onWerewolfSeerReveal && (
              <button type="button" onClick={(event) => { event.stopPropagation(); onWerewolfSeerReveal(sourcePlayerId); }} data-information-control className={revealButtonClass} aria-label={t("revealVampireWolfTitle", lang)} title={t("revealVampireWolfTitle", lang)}><img src={inspectIcon} alt="" aria-hidden="true" className="h-4 w-4 object-contain" /></button>
            )}
            {isMimeRevealLine && onMimeReveal && (
              <button type="button" onClick={(event) => { event.stopPropagation(); onMimeReveal(sourcePlayerId); }} data-information-control className={revealButtonClass} aria-label={getRoleLabel("a03", lang)} title={getRoleLabel("a03", lang)}><img src={mimeModalIcon} alt="" aria-hidden="true" className="h-4 w-4 object-contain" /></button>
            )}
            {isSpiderCaughtLine && !dynamicText && onSpiderReveal && (
              <button type="button" onClick={(event) => { event.stopPropagation(); onSpiderReveal(sourcePlayerId); }} data-information-control className={revealButtonClass} aria-label={t("spiderEyeReveal", lang)} title={t("spiderEyeReveal", lang)}><img src={inspectIcon} alt="" aria-hidden="true" className="h-4 w-4 object-contain" /></button>
            )}
            {isSpyLine && onSpyReveal && (
              <button type="button" onClick={(event) => { event.stopPropagation(); onSpyReveal(sourcePlayerId); }} data-information-control data-information-role="f02" data-information-source={sourcePlayerId ?? "original"} className={revealButtonClass} aria-label={t("spyEyeReveal", lang)} title={t("spyEyeReveal", lang)}><img src={inspectIcon} alt="" aria-hidden="true" className="h-4 w-4 object-contain" /></button>
            )}
            {isMonkeyLine && onMonkeyReveal && (
              <button type="button" onClick={(event) => { event.stopPropagation(); onMonkeyReveal(sourcePlayerId); }}
                data-information-control className={revealButtonClass} aria-label={getRoleLabel("v26", lang)} title={getRoleLabel("v26", lang)}>
                <img src={inspectIcon} alt="" aria-hidden="true" className="h-4 w-4 object-contain" />
              </button>
            )}
          </div>
        )}
        <Checkbox
          data-line-checkbox
          checked={lineCompleted}
          onCheckedChange={(checked) => onLineCompletedChange(checked === true)}
          aria-label={t("completeScriptLine", lang)}
          title={t("completeScriptLine", lang)}
          className="shrink-0 h-5 w-5 border-primary data-[state=checked]:bg-primary"
        />
        </div>

      </motion.div>
    </div>
  );
}

export const NightScript = ({
  onPhoneToggle,
  activePhoneLineKey,
  activePhoneLineKeys,
  activeRoles: _activeRoles,
  permanentlyDead: _permanentlyDeadPlayerIds,
  poisonedPlayerId,
  poisonedPlayerIds = poisonedPlayerId ? new Set([poisonedPlayerId]) : new Set(),
  illusionPlayerId,
  illusionPlayerIds = illusionPlayerId ? new Set([illusionPlayerId]) : new Set(),
  roleAssignments,
  baseRoleAssignments = roleAssignments,
  nightNumber,
  onEndNight,
  shamanCharges,
  onShamanChargeToggle,
  lastNightDeadPlayerIds,
  players,
  onFortuneTellerReveal,
  playerStatuses: _playerStatuses = {},
  foxDisabled,
  onFoxDisabledToggle,
  monkeyDisabled = false,
  onMonkeyDisabledToggle,
  conditionKeys = {},
  playerEffects: _playerEffects = {},
  prophecyGhostPlayerIds = new Set(),
  powerlessPlayerIds = new Set(),
  onLittleGirlReveal,
  onLamplighterReveal,
  onWerewolfSeerReveal,
  onMimeReveal,
  paranoidCharges,
  onParanoidChargeToggle,
  angelCharges,
  onAngelChargeToggle,
  bigBadWolfCharges,
  onBigBadWolfChargeToggle,
  cupidCharges,
  onCupidChargeToggle,
  vampireWolfUsed,
  onVampireWolfToggle,
  judgeCharges,
  onJudgeChargeToggle,
  accuserCharges,
  onAccuserChargeToggle,
  onSpiderReveal,
  motherCurseChangeUsed = false,
  onMotherCurseChangeToggle,
  motherCurseActionSourcePlayerIds = new Set(),
  onSpyReveal,
  onScriptRolesVisible,
  completedLineKeys = EMPTY_COMPLETED_LINE_KEYS,
  onLineCompletedChange,
  onPowerUseChange,
  autoCompleteRole = null,
  colossusNightSeed = 0.5,
  onScriptLinesChange,
  autoCompleteSourcePlayerIds = [],
  autoCompleteVersion = 0,
  actorPlayerId = null,
  actorCopiedRole = null,
  actorCopyNoticeNight = null,
  actorPowerState = EMPTY_POWER_STATE,
  onActorPowerStateChange,
  mimePlayerId = null,
  mimeMechanicalRole = null,
  deathTriggeredSourcePlayerIds = {},
  dogWolfStates = {},
  dogWolfPlayerIds = [],
  abilityRoleAssignments = roleAssignments,
  objectiveRoleAssignments = abilityRoleAssignments,
  spiderCaughtBySource = {},
  independentPowerStates = {},
  onIndependentPowerStateChange,
  drunkardMechanicPlayerIds: suppliedDrunkardMechanicPlayerIds,
  collectorCopies = {},
  sourceEffects,
  butlerMasterPlayerId = null,
  butlerMasterLineKey = null,
  butlerPoisoned = false,
  disguisedRolesByPlayer = {},
}: NightScriptProps) => {
  const lang = useLanguage();
  const dyn = useMemo(() => getDynamic(lang), [lang]);
  const drunkardPlayerId = useMemo(
    () => Object.entries(baseRoleAssignments).find(([, role]) => role === "a01")?.[0] ?? null,
    [baseRoleAssignments],
  );
  const drunkardMechanicPlayerIds = useMemo(() => {
    if (suppliedDrunkardMechanicPlayerIds) return suppliedDrunkardMechanicPlayerIds;
    const playerIds = new Set<string>();
    if (drunkardPlayerId) playerIds.add(drunkardPlayerId);
    if (actorCopiedRole === "a01" && actorPlayerId) playerIds.add(actorPlayerId);
    return playerIds;
  }, [actorCopiedRole, actorPlayerId, drunkardPlayerId, suppliedDrunkardMechanicPlayerIds]);
  const drunkardReplacementRole = drunkardPlayerId
    ? roleAssignments[drunkardPlayerId] ?? null
    : actorCopiedRole === "a01" && actorPlayerId
    ? roleAssignments[actorPlayerId] ?? null
    : null;
  const butlerContext = useMemo(() => (
    butlerMasterPlayerId
      ? { active: true, masterPlayerId: butlerMasterPlayerId, butlerPoisoned }
      : null
  ), [butlerMasterPlayerId, butlerPoisoned]);
  const isPlayerActingPoisoned = useCallback((playerId: string) => (
    isPlayerActingPoisonedWithButler(playerId, drunkardMechanicPlayerIds, poisonedPlayerIds, butlerContext)
  ), [butlerContext, drunkardMechanicPlayerIds, poisonedPlayerIds]);
  const countsAsEvilBeing = useCallback((playerId: string) => {
    if (_playerEffects[playerId]?.has("villager_aligned")) return false;
    const role = objectiveRoleAssignments[playerId] ?? roleAssignments[playerId];
    const effects = _playerEffects[playerId] || new Set<string>();
    return EVIL_ROLES.includes(role) || effects.has("werewolf_turned") || effects.has("evil_being");
  }, [objectiveRoleAssignments, roleAssignments, _playerEffects]);

  // Treat powerless players (e.g. vampire victim with keep-power off) as if they were perma-dead for line relevance
  const effectivelyDead = useMemo(() => {
    const s = new Set<string>(_permanentlyDeadPlayerIds);
    powerlessPlayerIds.forEach((pid) => s.add(pid));
    return s;
  }, [_permanentlyDeadPlayerIds, powerlessPlayerIds]);

  const poisonedRoles = useMemo(() => {
    const s = new Set<RoleId>();
    for (const playerId of Object.keys(abilityRoleAssignments)) {
      if (!isPlayerActingPoisoned(playerId)) continue;
      const role = abilityRoleAssignments[playerId];
      if (role) s.add(role);
    }
    return s;
  }, [abilityRoleAssignments, isPlayerActingPoisoned]);

  const isWerewolfLinePoisoned = useMemo(() => {
    return Object.entries(abilityRoleAssignments).some(([playerId, role]) => {
      if (dogWolfPlayerIds.includes(playerId) || !isPlayerActingPoisoned(playerId)) return false;
      const effects = _playerEffects[playerId] || new Set<string>();
      return WEREWOLF_ROLES.includes(role) || effects.has("werewolf_turned");
    });
  }, [abilityRoleAssignments, dogWolfPlayerIds, isPlayerActingPoisoned, _playerEffects]);

  const shouldShowFortuneTellerLine = lastNightDeadPlayerIds.length > 0;

  const getBoyPairedGroup = (sourcePlayerId: string): string[] => {
    const dog = dogWolfStates[sourcePlayerId];
    const ownerId = dog && !dog.actorModeActive && dog.ownerPlayerId && !_permanentlyDeadPlayerIds.has(dog.ownerPlayerId)
      ? dog.ownerPlayerId
      : !dog && !_permanentlyDeadPlayerIds.has(sourcePlayerId) ? sourcePlayerId : null;
    if (!ownerId) return [sourcePlayerId];
    const pairedDogs = Object.entries(dogWolfStates)
      .filter(([, s]) => !s.actorModeActive && s.ownerPlayerId === ownerId)
      .map(([id]) => id);
    return [...new Set([ownerId, ...pairedDogs])];
  };

  const getBoyDynamicText = (line: ScriptLine, sourcePlayerId: string): string | undefined => {
    // `accused_next` is the target selected at the most recent Tribunal and is
    // the information the Boy receives tonight. `accused` is only the lasting
    // history marker that prevents the Boy from selecting that player again.
    // A living Boy Owner and paired Dog share their "Accused" tag.
    const pairIds = getBoyPairedGroup(sourcePlayerId);
    const isPaired = pairIds.length > 1;
    const accusedEffects = isPaired ? ["accused_next", "accused_next_dog"] : [dogWolfStates[sourcePlayerId] ? "accused_next_dog" : "accused_next"];
    const accusedPlayers = players.filter((player) => sourceEffects
      ? sourceEffects.applications.some(a => a.source.playerId && pairIds.includes(a.source.playerId) && a.targetId === player.id && accusedEffects.includes(a.effect) && !a.ended && !a.reverted)
      : accusedEffects.some(effect => _playerEffects[player.id]?.has(effect)));
    if (accusedPlayers.length === 0) return undefined;
    const sourcePoisoned = isPlayerActingPoisoned(sourcePlayerId);
    const ui = getTranslation(lang).ui;
    const answers = accusedPlayers.map((player) => {
      // Excel ruling: Illusion overrides Poison — Boy always sees an Illusion target as innocent (NO).
      if (illusionPlayerIds.has(player.id)) return `${player.name}: ${ui.actions.no}`;
      const effects = _playerEffects[player.id] ?? new Set<string>();
      const isWerewolf = appearsAsWerewolfToBoy({
        abilityRole: abilityRoleAssignments[player.id],
        objectiveRole: objectiveRoleAssignments[player.id] ?? abilityRoleAssignments[player.id],
        werewolfTurned: effects.has("werewolf_turned"),
        disguisedRole: disguisedRolesByPlayer[player.id] ?? null,
      });
      return `${player.name}: ${(sourcePoisoned ? !isWerewolf : isWerewolf) ? ui.actions.yes : ui.actions.no}`;
    });
    return `${line.text.replace(/\.$/, "")} (${answers.join(", ")})`;
  };

  const getObservationText = (line: ScriptLine, sourcePlayerId: string): string | undefined => {
    const role = line.requires?.length === 1 ? line.requires[0] : null;
    if (role === "v22") return getBoyDynamicText(line, sourcePlayerId);
    if (!role) return undefined;
    const answer = resolveObservation(role, sourcePlayerId, isPlayerActingPoisoned(sourcePlayerId), players.map(p => ({
      ...p, dead: _permanentlyDeadPlayerIds.has(p.id), evil: countsAsEvilBeing(p.id),
      illusion: illusionPlayerIds.has(p.id), poisoned: poisonedPlayerIds.has(p.id), alert: !!_playerEffects[p.id]?.has("alert"),
    })));
    if (!answer) return undefined;
    if (answer.kind === "confused") return role === "v02" ? dyn.bearConfused : role === "v03" ? dyn.crowConfused : role === "v05" ? dyn.bunnyConfused : getTranslation(lang).ui.information.confused;
    if (answer.kind === "signal") return role === "v02" ? answer.value ? dyn.bearGrowl : dyn.bearSilent : answer.value ? dyn.bunnyHeard : `~~${dyn.bunnyNothing}~~`;
    if (role === "v03" && answer.kind === "count") return format(dyn.crowReveal, { n: answer.value });
    return `${line.text.replace(/\.$/, "")}: ${answer.kind === "count" ? answer.value : answer.values.join(", ") || getTranslation(lang).ui.information.nonePoisoned}`;
  };

  const getDynamicText = (line: ScriptLine, sourcePlayerId?: string | null, dogWolfLine = false, _mimeLine = false): string | undefined => {
    if (line.requires?.length === 1 && line.requires[0] === "as01b" && sourcePlayerId && _playerEffects[sourcePlayerId]?.has("lover")) return `${line.text} ${dyn.secretLoverCallOnly}`;
    const role = line.requires?.length === 1 ? line.requires[0] : null;
    const receiver = sourcePlayerId ?? (role ? Object.entries(abilityRoleAssignments).find(([id, r]) => r === role && !effectivelyDead.has(id))?.[0] : null);
    if (receiver) {
      if (dogWolfLine && role === "a04") {
        const state = dogWolfStates[receiver];
        if (state && !state.actorModeActive && !state.actorIdolPlayerId) return t("dogActorChooseIdolNotice", lang);
      }
      const text = getObservationText(line, receiver);
      if (text) return text;
    }
    if (line.requires?.length === 1 && line.requires[0] === "s02" && line.conditionKey === "whitewolfNight" && conditionKeys.whitewolfSolo) {
      return dyn.whiteWolfSoloKill;
    }
    if (line.requires?.length === 1 && line.requires[0] === "v25" && sourcePlayerId) {
      return isPlayerActingPoisoned(sourcePlayerId) ? `~~${dyn.priestAsleep}~~` : undefined;
    }
    if (line.requires?.length === 1 && line.requires[0] === "v25" && poisonedRoles.has("v25")) {
      return `~~${dyn.priestAsleep}~~`;
    }
    if (line.requires?.length === 1 && line.requires[0] === "v23" && line.conditionKey === "spiderHasCaught") return sourcePlayerId && sourceEffects?.applications.some(a => a.source.playerId === sourcePlayerId && (a.effect === "webbed" || a.effect === "webbed_dog") && !a.ended && !a.reverted && illusionPlayerIds.has(a.targetId)) ? t("spiderConfused", lang) : undefined;
    return undefined;
  };

  // True if every player matching this role has host or burned effect.
  const isLineForcedStrikethrough = useCallback((line: ScriptLine): boolean => {
    if (!line.requires || line.requires.length !== 1) return false;
    const r = line.requires[0];
    const playersWithRole = Object.entries(roleAssignments).filter(([, role]) => role === r).map(([pid]) => pid);
    if (playersWithRole.length === 0) return false;
    return playersWithRole.every((pid) => {
      const eff = _playerEffects[pid] || new Set<string>();
      return eff.has("host") || eff.has("burned");
    });
  }, [roleAssignments, _playerEffects]);

  const filterLine = useCallback((
    l: ScriptLine,
    sourcePlayerId?: string,
    sourceRole?: RoleId,
  ): boolean => {
    const lineRoleAssignments = sourcePlayerId && sourceRole
      ? { ...roleAssignments, [sourcePlayerId]: sourceRole }
      : roleAssignments;
    const linePowerState = sourcePlayerId ? independentPowerStates[sourcePlayerId] : undefined;
    const limitedRole = l.requires?.length === 1 ? l.requires[0] : null;
    if (limitedRole === "x01" || limitedRole === "v30") {
      const id = sourcePlayerId ?? Object.entries(abilityRoleAssignments).find(([id, role]) => role === limitedRole && !effectivelyDead.has(id))?.[0];
      const power = id ? independentPowerStates[id] : undefined;
      if (power && (limitedRole === "x01" ? power.santaCoalCharges >= CHARGE_POWERS.x01.max : power.shepherdCharges >= CHARGE_POWERS.v30.max)) return false;
    }
    if (!isLineRelevant(l, lineRoleAssignments, effectivelyDead, prophecyGhostPlayerIds)) return false;
    if (l.conditionKey && !conditionKeys[l.conditionKey]) return false;
    if (l.requires?.length === 1 && l.requires[0] === ("e03" as RoleId)
      && (linePowerState?.shamanCharges ?? shamanCharges) >= 2) return false;
    if (l.requires?.length === 1 && l.requires[0] === ("e04" as RoleId) && !shouldShowFortuneTellerLine) return false;
    if (l.requires?.length === 1 && l.requires[0] === ("v04" as RoleId) && foxDisabled) {
      const copiedFoxIsAvailable = sourceRole === "v04" && !linePowerState?.foxDisabled;
      const nestedActorFoxIsAvailable = actorCopiedRole === "a01"
        && drunkardReplacementRole === "v04"
        && !actorPowerState.foxDisabled;
      if (!copiedFoxIsAvailable && !nestedActorFoxIsAvailable) return false;
    }
    return true;
  }, [abilityRoleAssignments, roleAssignments, effectivelyDead, conditionKeys, shamanCharges, shouldShowFortuneTellerLine, foxDisabled, prophecyGhostPlayerIds, actorCopiedRole, actorPowerState.foxDisabled, drunkardReplacementRole, independentPowerStates]);

  const shouldShowMimeCopiedLine = useCallback((l: ScriptLine): boolean => {
    if (l.conditionKey && !conditionKeys[l.conditionKey]) return false;
    if (l.requires?.length === 1 && l.requires[0] === ("e04" as RoleId) && !shouldShowFortuneTellerLine) return false;
    return true;
  }, [conditionKeys, shouldShowFortuneTellerLine]);

  const localizedScripts = useMemo(() => getScripts(lang), [lang]);
  // A remounted script must not replay an action from the previous night.
  const processedAutoCompleteVersion = useRef(autoCompleteVersion);
  const sectionLabels = useMemo(() => ({
    first: t("firstNight", lang),
    secondStart: t("secondNightStart", lang),
    night: t("night", lang),
  }), [lang]);

  const scriptLines = useMemo(() => {
    const lines: { section: string; items: ScriptRenderItem[] }[] = [];
    const getMimeCopiedScriptLine = (): ScriptLine | null => {
      if (!mimeMechanicalRole) return null;
      // Death-triggered Colossus copies wake at their own retaliation line.
      if (mimeMechanicalRole === "v27") return null;
      const isSharedWerewolfLine = (line: ScriptLine) => (line.requires?.length ?? 0) > 1
        && line.requires?.includes("e01" as RoleId)
        && line.requires?.includes("m01" as RoleId);
      if (mimeMechanicalRole === "e01") {
        return localizedScripts.normalNight.find(isSharedWerewolfLine) ?? null;
      }
      if (mimeMechanicalRole === "v08") {
        return localizedScripts.normalNight.find((line) => (
          line.requires?.length === 1
          && line.requires[0] === "v08"
          && line.conditionKey === "hunterDied"
        )) ?? null;
      }
      return localizedScripts.normalNight.find((line) => (
        line.requires?.includes(mimeMechanicalRole)
        && !isSharedWerewolfLine(line)
        && !(mimeMechanicalRole === "v23" && line.conditionKey === "spiderWebbedDied")
        && shouldShowMimeCopiedLine(line)
      )) ?? getMimeOnlyScriptLine(mimeMechanicalRole, lang);
    };
    const makeItems = (
      source: "first" | "second" | "normal",
      sourceLines: ScriptLine[],
      predicate: (line: ScriptLine) => boolean,
    ) => sourceLines.flatMap((line, arrayIndex) => {
      const index = arrayIndex;
      const items: ScriptRenderItem[] = [];
      const progressOrder = source === "normal" ? index : null;
      const isDogWolfChoiceLine = line.requires?.length === 1 && line.requires[0] === "a02";
      if (isDogWolfChoiceLine) {
        if (!predicate(line)) return items;
        return dogWolfPlayerIds
          .filter((dogPlayerId) => !_permanentlyDeadPlayerIds.has(dogPlayerId))
          .filter((dogPlayerId) => !dogWolfStates[dogPlayerId]?.ownerPlayerId)
          .map((sourcePlayerId) => ({
            line,
            key: `${nightNumber}:${source}:${index}:dog-choice:${sourcePlayerId}`,
            progressOrder,
            sourcePlayerId,
          }));
      }
      const deathSourcePlayerIds = line.conditionKey ? deathTriggeredSourcePlayerIds[line.conditionKey] ?? [] : [];
      const isDeathOwnedLine = line.conditionKey === "jesterExecuted" || line.conditionKey === "hunterDied" || line.conditionKey === "soldierDied";
      if (line.conditionKey === "colossusAttacked" || line.conditionKey === "spiderWebbedDied") {
        if (!predicate(line)) return [];
        return deathSourcePlayerIds.map((sourcePlayerId) => ({
          line, key: `${nightNumber}:${source}:${index}:death:${sourcePlayerId}`, progressOrder, sourcePlayerId,
          actorLine: sourcePlayerId === actorPlayerId,
          replaceAllRoleTokens: sourcePlayerId === actorPlayerId,
          mimeLine: sourcePlayerId === mimePlayerId,
          drunkardLine: drunkardMechanicPlayerIds.has(sourcePlayerId),
          dogWolfLine: dogWolfPlayerIds.includes(sourcePlayerId),
          actingPoisoned: isPlayerActingPoisoned(sourcePlayerId),
        }));
      }
      if (isDeathOwnedLine && predicate(line) && deathSourcePlayerIds.length > 0) {
        return deathSourcePlayerIds.map((sourcePlayerId) => ({
          line,
          key: `${nightNumber}:${source}:${index}:death:${sourcePlayerId}`,
          progressOrder,
          sourcePlayerId,
          actorLine: line.conditionKey === "hunterDied" && sourcePlayerId === actorPlayerId && actorCopiedRole === "v08",
          replaceAllRoleTokens: line.conditionKey === "hunterDied" && sourcePlayerId === actorPlayerId && actorCopiedRole === "v08",
          dogWolfLine: dogWolfPlayerIds.includes(sourcePlayerId),
          dogWolfActingPoisoned: dogWolfPlayerIds.includes(sourcePlayerId)
            ? isPlayerActingPoisoned(sourcePlayerId)
            : undefined,
        }));
      }
      const isCopiedRoleLine = !!actorCopiedRole && !!actorPlayerId && line.requires?.includes(actorCopiedRole);
      const actorCanPerform = !!actorPlayerId
        && (!_permanentlyDeadPlayerIds.has(actorPlayerId) || prophecyGhostPlayerIds.has(actorPlayerId))
        && !(line.requires?.includes("v26") && effectivelyDead.has(actorPlayerId));
      const isSharedCopiedRoleLine = isCopiedRoleLine && actorCanPerform && (line.requires?.length ?? 0) > 1;
      const originalRolePlayerId = actorCopiedRole ? Object.entries(baseRoleAssignments)
        .find(([playerId, role]) => playerId !== actorPlayerId
          && role === actorCopiedRole
          && (!effectivelyDead.has(playerId) || prophecyGhostPlayerIds.has(playerId)))?.[0] : undefined;
      const hasOriginalRolePlayer = !!originalRolePlayerId;
      const isDrunkardRoleLine = !!drunkardReplacementRole
        && drunkardMechanicPlayerIds.size > 0
        && line.requires?.includes(drunkardReplacementRole);
      const activeDrunkardPlayerIds = [...drunkardMechanicPlayerIds].filter((playerId) => (
        !_permanentlyDeadPlayerIds.has(playerId) || prophecyGhostPlayerIds.has(playerId)
      )).filter((playerId) => !dogWolfPlayerIds.includes(playerId)).filter((playerId) => !(
        playerId === actorPlayerId
        && drunkardReplacementRole === "v04"
        && actorPowerState.foxDisabled
      ));
      const hasOriginalDrunkardRolePlayer = !!drunkardReplacementRole && Object.entries(baseRoleAssignments)
        .some(([playerId, role]) => !drunkardMechanicPlayerIds.has(playerId)
          && role === drunkardReplacementRole
          && (!effectivelyDead.has(playerId) || prophecyGhostPlayerIds.has(playerId)));
      const actorAllowsStandardLine = !isCopiedRoleLine || hasOriginalRolePlayer || isSharedCopiedRoleLine;
      const drunkardAllowsStandardLine = !isDrunkardRoleLine || hasOriginalDrunkardRolePlayer;
      const isActiveMimeRevealLine = !!mimeMechanicalRole
        && !!mimePlayerId
        && line.requires?.length === 1
        && line.requires[0] === ("a03" as RoleId);
      const mimeCanPerform = !!mimePlayerId
        && (!_permanentlyDeadPlayerIds.has(mimePlayerId) || prophecyGhostPlayerIds.has(mimePlayerId))
        && !(mimeMechanicalRole === "v26" && effectivelyDead.has(mimePlayerId));
      if (source === "normal" && isActiveMimeRevealLine && mimeCanPerform) {
        const copiedLine = getMimeCopiedScriptLine();
        if (copiedLine) {
          items.push({
            line: copiedLine,
            key: `${nightNumber}:${source}:${index}:mime`,
            progressOrder,
            sourcePlayerId: mimePlayerId,
            mimeLine: true,
            actingPoisoned: isPlayerActingPoisoned(mimePlayerId),
          });
        }
      }

      const isGamblerLine = line.requires?.length === 1 && line.requires[0] === "t02";
      if (isGamblerLine && predicate(line)) {
        Object.entries(baseRoleAssignments)
          .filter(([, role]) => role === "t02")
          .filter(([playerId]) => !effectivelyDead.has(playerId) || prophecyGhostPlayerIds.has(playerId))
          .forEach(([sourcePlayerId]) => items.push({
            line,
            key: `${nightNumber}:${source}:${index}:gambler:${sourcePlayerId}`,
            progressOrder,
            sourcePlayerId,
            actingPoisoned: isPlayerActingPoisoned(sourcePlayerId),
          }));
      }

      if (!isGamblerLine && !isActiveMimeRevealLine && predicate(line) && actorAllowsStandardLine && drunkardAllowsStandardLine) {
        const standardSourcePlayerId = line.requires?.length === 1
          ? Object.entries(roleAssignments).find(([, role]) => role === line.requires?.[0])?.[0]
          : undefined;
        const spiderCanWake = (sourceId: string | undefined) => {
          if (line.conditionKey !== "spiderHasCaught" || !sourceId) return true;
          if ((spiderCaughtBySource[sourceId]?.length ?? 0) === 0) return false;
          if (!isPlayerActingPoisoned(sourceId)) return true;
          return hasSpiderDisplayableCards({
            roleAssignments, spiderCaughtBySource,
            sourceEffects: sourceEffects ?? { applications: [], transfers: [], hostBloodiedPlayerIds: [] },
            playerEffects: _playerEffects as Record<string, Set<import("@/lib/effects").StatusEffect>>,
            gameplay: { attacks: { events: [], observationBaseline: [] } } as never,
            permanentlyDead: _permanentlyDeadPlayerIds, disguiser: { stack: [], handledAttackIds: [] },
            actorCopiedRole: actorCopiedRole ?? null, drunkardReplacementRole, collectorCopies: collectorCopies ?? {},
            dogWolfStates, mimeMechanicalRole,
          }, sourceId, abilityRoleAssignments, illusionPlayerIds, true);
        };
        const sourceHasCaught = spiderCanWake(standardSourcePlayerId);
        if (sourceHasCaught) {
          items.push({
            line,
            key: `${nightNumber}:${source}:${line.conditionKey === "cubSecondHunt" ? "cubSecondHunt" : index}`,
            progressOrder,
            actorJoins: isSharedCopiedRoleLine,
            sourcePlayerId: isCopiedRoleLine && line.requires?.length === 1 ? originalRolePlayerId : standardSourcePlayerId,
            actingPoisoned: standardSourcePlayerId ? isPlayerActingPoisoned(standardSourcePlayerId) : undefined,
          });
        }
      }

      if (isCopiedRoleLine && !isSharedCopiedRoleLine && actorCanPerform) {
        const conditionMatches = (!line.conditionKey || !!conditionKeys[line.conditionKey])
          && (line.conditionKey !== "spiderHasCaught" || !actorPlayerId || (
            (spiderCaughtBySource[actorPlayerId]?.length ?? 0) > 0
            && (!isPlayerActingPoisoned(actorPlayerId) || hasSpiderDisplayableCards({
              roleAssignments, spiderCaughtBySource,
              sourceEffects: sourceEffects ?? { applications: [], transfers: [], hostBloodiedPlayerIds: [] },
              playerEffects: _playerEffects as Record<string, Set<import("@/lib/effects").StatusEffect>>,
              gameplay: { attacks: { events: [], observationBaseline: [] } } as never,
              permanentlyDead: _permanentlyDeadPlayerIds, disguiser: { stack: [], handledAttackIds: [] },
              actorCopiedRole: actorCopiedRole ?? null, drunkardReplacementRole, collectorCopies: collectorCopies ?? {},
              dogWolfStates, mimeMechanicalRole,
            }, actorPlayerId, abilityRoleAssignments, illusionPlayerIds, true))
          ));
        const actorHasCharges = !(line.requires?.length === 1 && (line.requires[0] === "e03" && actorPowerState.shamanCharges >= CHARGE_POWERS.e03.max
          || line.requires[0] === "x01" && actorPowerState.santaCoalCharges >= CHARGE_POWERS.x01.max || line.requires[0] === "v30" && actorPowerState.shepherdCharges >= CHARGE_POWERS.v30.max));
        const actorFoxEnabled = !(line.requires?.length === 1 && line.requires[0] === "v04" && actorPowerState.foxDisabled);
        const actorFortuneTellerVisible = !(line.requires?.length === 1 && line.requires[0] === "e04" && !shouldShowFortuneTellerLine);
        if (conditionMatches && actorHasCharges && actorFoxEnabled && actorFortuneTellerVisible) {
          items.push({
            line,
            key: `${nightNumber}:${source}:${index}:actor`,
            progressOrder,
            actorLine: true,
          });
        }
      }

      if (isDrunkardRoleLine && activeDrunkardPlayerIds.length > 0 && predicate(line)) {
        activeDrunkardPlayerIds.forEach((sourcePlayerId) => {
          items.push({
            line,
            key: `${nightNumber}:${source}:${index}:drunkard:${sourcePlayerId}`,
            progressOrder,
            sourcePlayerId,
            actorLine: sourcePlayerId === actorPlayerId && actorCopiedRole === "a01",
            drunkardLine: true,
            drunkardActingPoisoned: isPlayerActingPoisoned(sourcePlayerId),
          });
        });
      }

      const dogPlayerIdsForLine = dogWolfPlayerIds.filter((dogPlayerId) => {
        if (_permanentlyDeadPlayerIds.has(dogPlayerId) && !prophecyGhostPlayerIds.has(dogPlayerId)) return false;
        const state = dogWolfStates[dogPlayerId];
        const ownerPlayerId = state?.ownerPlayerId;
        if (!ownerPlayerId) return false;
        if (state.ownerSelectedNight === nightNumber) return false;
        if (_permanentlyDeadPlayerIds.has(ownerPlayerId) && !state.actorModeActive) return false;
        const abilityRole = abilityRoleAssignments[dogPlayerId];
        if (!abilityRole || !line.requires?.includes(abilityRole)) return false;
        if (abilityRole === "v26" && effectivelyDead.has(dogPlayerId)) return false;
        if (line.conditionKey === "enemyDied" && abilityRole === "m05") {
          const enemyDied = (dogWolfStates[dogPlayerId]?.enemyPlayerIds ?? [])
            .some((playerId) => _permanentlyDeadPlayerIds.has(playerId));
          if (!enemyDied) return false;
        } else if (line.conditionKey && !conditionKeys[line.conditionKey]) return false;
        if (line.conditionKey === "spiderHasCaught") {
          if ((spiderCaughtBySource[dogPlayerId]?.length ?? 0) === 0) return false;
          if (isPlayerActingPoisoned(dogPlayerId) && !hasSpiderDisplayableCards({
            roleAssignments, spiderCaughtBySource,
            sourceEffects: sourceEffects ?? { applications: [], transfers: [], hostBloodiedPlayerIds: [] },
            playerEffects: _playerEffects as Record<string, Set<import("@/lib/effects").StatusEffect>>,
            gameplay: { attacks: { events: [], observationBaseline: [] } } as never,
            permanentlyDead: _permanentlyDeadPlayerIds, disguiser: { stack: [], handledAttackIds: [] },
            actorCopiedRole: actorCopiedRole ?? null, drunkardReplacementRole, collectorCopies: collectorCopies ?? {},
            dogWolfStates, mimeMechanicalRole,
          }, dogPlayerId, abilityRoleAssignments, illusionPlayerIds, true)) return false;
        }
        // Unpoisoned Dog paired with an unpoisoned living Priest shares the Priest's unanimous confession modal.
        if (abilityRole === "v25" && line.phoneMode === PHONE_MODE.PRIEST_CONFESSION
          && !state.actorModeActive
          && !_permanentlyDeadPlayerIds.has(ownerPlayerId)
          && !effectivelyDead.has(ownerPlayerId)
          && abilityRoleAssignments[ownerPlayerId] === "v25"
          && !isPlayerActingPoisoned(ownerPlayerId)
          && !isPlayerActingPoisoned(dogPlayerId)) return false;
        const powerState = independentPowerStates[dogPlayerId];
        if (abilityRole === "e03" && (powerState?.shamanCharges ?? 0) >= CHARGE_POWERS.e03.max) return false;
        if (abilityRole === "x01" && (powerState?.santaCoalCharges ?? 0) >= CHARGE_POWERS.x01.max || abilityRole === "v30" && (powerState?.shepherdCharges ?? 0) >= CHARGE_POWERS.v30.max) return false;
        if (abilityRole === "v04" && powerState?.foxDisabled) return false;
        return true;
      });
      dogPlayerIdsForLine.forEach((sourcePlayerId) => {
        items.push({
          line,
          key: `${nightNumber}:${source}:${index}:dog:${sourcePlayerId}`,
          progressOrder,
          sourcePlayerId,
          dogWolfLine: true,
          dogWolfStandalone: !!dogWolfStates[sourcePlayerId]?.actorModeActive || abilityRoleAssignments[sourcePlayerId] === "m05",
          dogWolfActingPoisoned: isPlayerActingPoisoned(sourcePlayerId),
        });
      });

      return items;
    });

    const addDogEvilCupidSetupLines = (items: ScriptRenderItem[]) => {
      const setupLine = localizedScripts.firstNight.find((line) => line.requires?.length === 1 && line.requires[0] === "m05");
      if (!setupLine) return;
      dogWolfPlayerIds.forEach((dogPlayerId) => {
        if (_permanentlyDeadPlayerIds.has(dogPlayerId) || abilityRoleAssignments[dogPlayerId] !== "m05") return;
        const livingEnemyCount = (dogWolfStates[dogPlayerId]?.enemyPlayerIds ?? [])
          .filter((playerId) => !_permanentlyDeadPlayerIds.has(playerId)).length;
        if (livingEnemyCount >= 2) return;
        const hasDeadEnemy = (dogWolfStates[dogPlayerId]?.enemyPlayerIds ?? [])
          .some((playerId) => _permanentlyDeadPlayerIds.has(playerId));
        if (hasDeadEnemy) return;
        items.unshift({
          line: setupLine,
          key: `${nightNumber}:normal:dog-evil-cupid-setup:${dogPlayerId}`,
          progressOrder: null,
          sourcePlayerId: dogPlayerId,
          dogWolfLine: true,
          dogWolfStandalone: true,
          dogWolfActingPoisoned: isPlayerActingPoisoned(dogPlayerId),
        });
      });
    };

    const addBoneCollectorCopyLines = (items: ScriptRenderItem[]) => {
      for (const [boneCollectorPlayerId, copy] of Object.entries(collectorCopies)) {
      if (_permanentlyDeadPlayerIds.has(boneCollectorPlayerId) || _playerEffects[boneCollectorPlayerId]?.has("cursed")) continue;
      const copiedAbilityRole = abilityRoleAssignments[boneCollectorPlayerId] ?? copy.role;
      const boneCollectorHasWebbedPlayer = !!sourceEffects?.applications.some(a => a.source.playerId === boneCollectorPlayerId && ["webbed", "webbed_dog"].includes(a.effect) && !a.ended && !a.reverted);
      const addLine = (line: (typeof localizedScripts.normalNight)[number] | undefined, key: string) => {
        if (!line || !filterLine(line, boneCollectorPlayerId, copiedAbilityRole)) return;
        items.push({
          line,
          key: `${nightNumber}:normal:bone-collector:${boneCollectorPlayerId}:${key}`,
          progressOrder: localizedScripts.normalNight.indexOf(line),
          sourcePlayerId: boneCollectorPlayerId,
          boneCollectorLine: true,
          actingPoisoned: isPlayerActingPoisoned(boneCollectorPlayerId),
        });
      };
      if (copiedAbilityRole === "v23") {
        if (!boneCollectorHasWebbedPlayer) {
          addLine(localizedScripts.firstNight.find((line) => line.requires?.length === 1 && line.requires[0] === "v23"), "spider-web");
        }
        if ((spiderCaughtBySource[boneCollectorPlayerId]?.length ?? 0) > 0) {
          addLine(localizedScripts.normalNight.find((line) => line.requires?.includes("v23") && line.conditionKey === "spiderHasCaught"), "spider-caught");
        }
        continue;
      }
      if (copiedAbilityRole === "v27") continue;
      localizedScripts.normalNight.forEach((candidate, index) => {
        if (
          candidate.requires?.includes(copiedAbilityRole)
          && !(candidate.requires?.length === 1 && candidate.requires[0] === "a03")
          && candidate.conditionKey !== "spiderWebbedDied"
        ) addLine(candidate, `${copiedAbilityRole}:${index}`);
      });
      }
    };

    if (nightNumber === 1) {
      const filtered = makeItems("first", localizedScripts.firstNight, (line) => isLineRelevant(line, roleAssignments, _permanentlyDeadPlayerIds, prophecyGhostPlayerIds));
      if (filtered.length > 0) lines.push({ section: sectionLabels.first, items: filtered });
    } else if (nightNumber === 2) {
      const filtered2 = makeItems("second", localizedScripts.secondNight, (line) => isLineRelevant(line, roleAssignments, _permanentlyDeadPlayerIds, prophecyGhostPlayerIds));
      if (filtered2.length > 0) lines.push({ section: sectionLabels.secondStart, items: filtered2 });
      const filteredNormal = makeItems("normal", localizedScripts.normalNight, filterLine);
      addDogEvilCupidSetupLines(filteredNormal);
      addBoneCollectorCopyLines(filteredNormal);
      if (actorCopiedRole && actorPlayerId && actorCopyNoticeNight === nightNumber && (actorCopiedRole === "v08" || !filteredNormal.some((item) => item.actorLine || item.actorJoins))) {
        const actorNoticeLine = localizedScripts.normalNight.find((line) => line.requires?.length === 1 && line.requires[0] === "a04");
        if (actorNoticeLine) filteredNormal.unshift({ line: actorNoticeLine, key: `${nightNumber}:normal:actor-notice`, progressOrder: null, actorNotice: true });
      }
      if (filteredNormal.length > 0) lines.push({ section: sectionLabels.night, items: filteredNormal });
    } else {
      const filteredNormal = makeItems("normal", localizedScripts.normalNight, filterLine);
      addDogEvilCupidSetupLines(filteredNormal);
      addBoneCollectorCopyLines(filteredNormal);
      if (actorCopiedRole && actorPlayerId && actorCopyNoticeNight === nightNumber && (actorCopiedRole === "v08" || !filteredNormal.some((item) => item.actorLine || item.actorJoins))) {
        const actorNoticeLine = localizedScripts.normalNight.find((line) => line.requires?.length === 1 && line.requires[0] === "a04");
        if (actorNoticeLine) filteredNormal.unshift({ line: actorNoticeLine, key: `${nightNumber}:normal:actor-notice`, progressOrder: null, actorNotice: true });
      }
      const pendingDogPlayerIds = dogWolfPlayerIds.filter((dogPlayerId) => (
        !_permanentlyDeadPlayerIds.has(dogPlayerId) && !dogWolfStates[dogPlayerId]?.ownerPlayerId
      ));
      if (pendingDogPlayerIds.length > 0) {
        const dogChoiceLine = localizedScripts.secondNight.find((line) => line.requires?.length === 1 && line.requires[0] === "a02");
        if (dogChoiceLine) {
          pendingDogPlayerIds.forEach((sourcePlayerId) => filteredNormal.unshift({
            line: dogChoiceLine,
            key: `${nightNumber}:normal:dog-choice:${sourcePlayerId}`,
            progressOrder: null,
            sourcePlayerId,
          }));
        }
      }
      if (filteredNormal.length > 0) lines.push({ section: `${sectionLabels.night} ${nightNumber}`, items: filteredNormal });
    }

    return lines.map((section) => {
      const eligibleItems = section.items.filter(item => item.line.conditionKey !== "vigilanteEligible"
        || conditionKeys.vigilanteCanAct !== false || completedLineKeys.has(item.key));
      const placed = placeColossusLines(eligibleItems,
        (item) => item.line.conditionKey === "colossusAttacked", (item) => item.line.phoneMode === PHONE_MODE.WEREWOLF_HUNT && !item.mimeLine,
        colossusNightSeed, (item) => item.sourcePlayerId ?? item.key,
        // Retaliation slots stop before the final Vigilante call.
        { getOrder: (item) => item.progressOrder, lastOrder: localizedScripts.normalNight.length - 2 });
      // Collector keeps its separate call; ordinary Vigilante calls still close
      // the character sequence. Mime keeps its established earlier position.
      const finalVigilante = (item: ScriptRenderItem) => item.line.phoneMode === PHONE_MODE.VIGILANTE_ASSASSINATION
        && item.progressOrder !== null && !item.mimeLine;
      const items = [...placed.filter(item => !finalVigilante(item)), ...placed.filter(finalVigilante)];
      let previousOrder: number | null = null;
      const related = items.map(item => {
        const source = item.sourcePlayerId ?? (item.actorLine ? actorPlayerId : item.mimeLine ? mimePlayerId : null);
        const owner = item.dogWolfLine && !item.dogWolfStandalone && source ? dogWolfStates[source]?.ownerPlayerId : source;
        if (!owner || !items.some(dog => dog.dogWolfLine && !dog.dogWolfStandalone && dog.sourcePlayerId
          && dogWolfStates[dog.sourcePlayerId]?.ownerPlayerId === owner && dog.line === item.line)
          || !items.some(original => !original.dogWolfLine && original.line === item.line
            && (original.sourcePlayerId ?? (original.actorLine ? actorPlayerId : original.mimeLine ? mimePlayerId : null)) === owner)) return item;
        return { ...item, groupKey: `${nightNumber}:${item.progressOrder}:${item.line.requires?.join(":")}:${item.line.conditionKey ?? ""}:${owner}` };
      });
      return { ...section, items: related.map((item) => {
        if (item.line.conditionKey === "colossusAttacked") return { ...item, progressOrder: previousOrder };
        if (item.progressOrder !== null) previousOrder = item.progressOrder;
        return item;
      }) };
    });
  }, [completedLineKeys, collectorCopies, sourceEffects, colossusNightSeed, nightNumber, filterLine, roleAssignments, effectivelyDead, _permanentlyDeadPlayerIds, prophecyGhostPlayerIds, localizedScripts, lang, sectionLabels, actorCopiedRole, actorPlayerId, actorCopyNoticeNight, actorPowerState.santaCoalCharges, actorPowerState.shepherdCharges, actorPowerState.shamanCharges, actorPowerState.foxDisabled, baseRoleAssignments, conditionKeys, shouldShowFortuneTellerLine, shouldShowMimeCopiedLine, deathTriggeredSourcePlayerIds, drunkardMechanicPlayerIds, drunkardReplacementRole, mimeMechanicalRole, mimePlayerId, dogWolfPlayerIds, dogWolfStates, abilityRoleAssignments, independentPowerStates, isPlayerActingPoisoned, spiderCaughtBySource, _playerEffects, illusionPlayerIds]);

  const getItemParticipants = useCallback((item: ScriptRenderItem): string[] => {
    const sourcePlayerId = item.sourcePlayerId ?? (item.actorLine || item.actorNotice ? actorPlayerId : item.mimeLine ? mimePlayerId : null);
    if (sourcePlayerId && !(item.line.requires?.some((role) => role === "l03" || role === "l04")
      && !item.actorLine && !item.mimeLine && !item.dogWolfLine && !item.drunkardLine)) {
      if (_playerEffects[sourcePlayerId]?.has("cursed")) return [];
      if (item.line.phoneMode === PHONE_MODE.PRIEST_CONFESSION && !item.dogWolfLine && !item.mimeLine && !isPlayerActingPoisoned(sourcePlayerId)) {
        const pairedDogs = dogWolfPlayerIds.filter((dogId) => {
          const s = dogWolfStates[dogId];
          return !!s && !s.actorModeActive && s.ownerPlayerId === sourcePlayerId
            && abilityRoleAssignments[dogId] === "v25"
            && (!_permanentlyDeadPlayerIds.has(dogId) || prophecyGhostPlayerIds.has(dogId))
            && !isPlayerActingPoisoned(dogId)
            && !_playerEffects[dogId]?.has("cursed")
            && !_playerEffects[dogId]?.has("coal");
        });
        if (pairedDogs.length > 0) return Array.from(new Set([sourcePlayerId, ...pairedDogs, ...(item.actorJoins && actorPlayerId ? [actorPlayerId] : [])]));
      }
      return item.actorJoins && actorPlayerId ? Array.from(new Set([sourcePlayerId, actorPlayerId])) : [sourcePlayerId];
    }
    const packLine = (item.line.requires?.length ?? 0) > 1 && item.line.requires?.includes("e01");
    return players.filter((player) => {
      const effects = _playerEffects[player.id];
      if ((_permanentlyDeadPlayerIds.has(player.id) && !prophecyGhostPlayerIds.has(player.id))
        || effects?.has("host") || effects?.has("burned") || effects?.has("cursed")) return false;
      const role = abilityRoleAssignments[player.id];
      return packLine ? player.id !== mimePlayerId && (effects?.has("werewolf_turned") || WEREWOLF_ROLES.includes(role) || WEREWOLF_ROLES.includes(objectiveRoleAssignments[player.id]) || (role === "v06" && !isPlayerActingPoisoned(player.id)))
        : !!role && !!item.line.requires?.includes(role);
    }).map((player) => player.id);
  }, [actorPlayerId, players, _playerEffects, _permanentlyDeadPlayerIds, prophecyGhostPlayerIds, abilityRoleAssignments, objectiveRoleAssignments, mimePlayerId, isPlayerActingPoisoned, dogWolfPlayerIds, dogWolfStates]);

  useEffect(() => {
    onScriptLinesChange?.(scriptLines.flatMap((section) => section.items.map((item) => ({
      key: item.key, requires: item.line.requires ?? [], sourcePlayerId: item.sourcePlayerId,
      groupKey: item.groupKey,
      phoneMode: getScriptPhoneMode(item.line) ?? (item.line.requires?.length === 1 && item.line.requires[0] === "v26" ? PHONE_MODE.MONKEY_TAMER_REVEAL : null),
      participantIds: getItemParticipants(item), progressOrder: item.progressOrder,
      countsAsAction: !(item.line.requires?.[0] === "as01b" && getItemParticipants(item).some(id => _playerEffects[id]?.has("lover")))
        && ((!!item.line.phoneMode && item.line.phoneMode !== PHONE_MODE.WEREWOLF_ALLIES)
        || !!item.line.requires?.some((role) => ["v26", "m01", "m02", "m03", "s01"].includes(role))),
    }))));
  }, [onScriptLinesChange, scriptLines, getItemParticipants, _playerEffects]);

  useEffect(() => {
    if (!onScriptRolesVisible) return;
    const visibleRoles = new Set<RoleId>();
    for (const section of scriptLines) {
      for (const item of section.items) {
        item.line.requires?.forEach((role) => visibleRoles.add(role));
      }
    }
    onScriptRolesVisible(Array.from(visibleRoles));
  }, [onScriptRolesVisible, scriptLines]);

  useEffect(() => {
    if (!autoCompleteRole || autoCompleteVersion <= processedAutoCompleteVersion.current || !onLineCompletedChange) return;
    processedAutoCompleteVersion.current = autoCompleteVersion;
    const candidates = scriptLines
      .flatMap((section) => section.items)
      .filter((candidate) => candidate.line.requires?.includes(autoCompleteRole) && !completedLineKeys.has(candidate.key));
    const matchingItems = autoCompleteSourcePlayerIds.length > 0
      ? candidates.filter((candidate) => (
        (candidate.sourcePlayerId && autoCompleteSourcePlayerIds.includes(candidate.sourcePlayerId))
        || (!candidate.sourcePlayerId && !candidate.dogWolfLine)
      ))
      : candidates.slice(0, 1);
    matchingItems.forEach((item) => onLineCompletedChange(item.key, true, item.progressOrder, getItemParticipants(item)));
  }, [autoCompleteRole, autoCompleteSourcePlayerIds, autoCompleteVersion, completedLineKeys, onLineCompletedChange, scriptLines, getItemParticipants]);

  const setActorNumericCharge = useCallback((key: keyof PowerState, index: number) => {
    if (!onActorPowerStateChange) return;
    const current = actorPowerState[key];
    if (typeof current !== "number") return;
    onActorPowerStateChange({ ...actorPowerState, [key]: current > index ? index : index + 1 });
  }, [actorPowerState, onActorPowerStateChange]);

  const toggleActorBoolean = useCallback((key: keyof PowerState) => {
    if (!onActorPowerStateChange) return;
    const current = actorPowerState[key];
    if (typeof current !== "boolean") return;
    onActorPowerStateChange({ ...actorPowerState, [key]: !current });
  }, [actorPowerState, onActorPowerStateChange]);

  return (
    <div className="space-y-4">
      <div className="phase-indicator flex items-center gap-2 rounded-lg border px-3 py-2">
        <Moon className="h-5 w-5" />
        <h2 className="font-display text-sm tracking-widest uppercase">
          {t("scriptOfNight", lang)} {nightNumber}
        </h2>
      </div>

      <div className="space-y-4 pr-2">
        {scriptLines.map((section) => (
          <div key={section.section} className="space-y-2">
            <h3 data-script-section className="phase-accent font-display text-xs tracking-widest uppercase">
              {section.section}
            </h3>
            {groupScriptPresentation(section.items).map(related => {
              const leading = related[0];
              const rendered = related.map((item) => {
              const lineRole = item.line.requires?.length === 1 ? item.line.requires[0] : null;
              const sourcePlayerId = item.sourcePlayerId ?? (item.actorLine
                ? actorPlayerId
                : lineRole
                ? Object.entries(baseRoleAssignments).find(([, role]) => role === lineRole)?.[0] ?? null
                : null);
              const independentPowerState = sourcePlayerId ? independentPowerStates[sourcePlayerId] : undefined;
              const configuredPhoneMode = item.actorNotice ? null : getScriptPhoneMode(item.line);
              const sourceCursed = !!sourcePlayerId && !!_playerEffects[sourcePlayerId]?.has("cursed");
              const sourceCoalBlocked = !!sourcePlayerId && !!_playerEffects[sourcePlayerId]?.has("coal");
              const motherActionUnavailable = configuredPhoneMode === PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE
                && (!sourcePlayerId || !motherCurseActionSourcePlayerIds.has(sourcePlayerId));
              const callOnly = configuredPhoneMode === PHONE_MODE.SECRET_LOVER_CHECK && !!sourcePlayerId && !!_playerEffects[sourcePlayerId]?.has("lover");
              const phoneMode = sourceCursed || sourceCoalBlocked || motherActionUnavailable || callOnly ? null : (configuredPhoneMode === PHONE_MODE.PRIEST_CONFESSION || configuredPhoneMode === PHONE_MODE.GAMBLER_GUESS)
                && sourcePlayerId && isPlayerActingPoisoned(sourcePlayerId)
                ? null : configuredPhoneMode;
              const phoneActive = activePhoneLineKeys?.has(item.key) ?? activePhoneLineKey === item.key;
              const phoneLabel = getTranslation(lang).ui.actions[phoneActive ? "close" : "open"];
              const phonePresentation = phoneMode ? PHONE_ACTION_PRESENTATION[phoneMode] : null;
              const phoneIconClass = phonePresentation?.iconClass ?? "text-primary";
              const usesIndependentPowerState = !!independentPowerState || !!item.actorLine
                || (!!item.drunkardLine && sourcePlayerId === actorPlayerId);
              const powerState = independentPowerState ?? actorPowerState;
              const setNumericCharge = (key: keyof PowerState, index: number) => {
                const current = powerState[key];
                if (typeof current !== "number") return;
                const next = { ...powerState, [key]: current > index ? index : index + 1 };
                if (sourcePlayerId && onIndependentPowerStateChange) onIndependentPowerStateChange(sourcePlayerId, next);
                else setActorNumericCharge(key, index);
              };
              const toggleBoolean = (key: keyof PowerState) => {
                const current = powerState[key];
                if (typeof current !== "boolean") return;
                const next = { ...powerState, [key]: !current };
                if (sourcePlayerId && onIndependentPowerStateChange) onIndependentPowerStateChange(sourcePlayerId, next);
                else toggleActorBoolean(key);
              };
              const phoneChargePower = item.line.requires?.[0] === "x01" || item.line.requires?.[0] === "v30" ? CHARGE_POWERS[item.line.requires[0]] : null;
              return (
              <ScriptLineDisplay
                key={item.key}
                powerUseControl={!item.mimeLine && sourcePlayerId && phoneChargePower && <LimitedPowerUses data-game-command
                  consumedUses={powerState[phoneChargePower.field]} maxUses={phoneChargePower.max}
                accessibleName={`${t("powerUsed", lang)} · ${players.find(p => p.id === sourcePlayerId)?.name ?? ""}`}
                onToggle={index => { const field = phoneChargePower.field; const next = { ...powerState, [field]: powerState[field] > index ? index : index + 1 }; onIndependentPowerStateChange?.(sourcePlayerId, next); }} />}
                phoneControl={phoneMode && onPhoneToggle ? (
                  <button
                    type="button"
                    data-phone-control
                    data-phone-mode={phoneMode}
                    draggable={false}
                    onDragStart={(event) => { event.preventDefault(); event.stopPropagation(); }}
                    aria-label={phoneLabel}
                    aria-pressed={phoneActive}
                    title={phoneLabel}
                    onClick={(event) => { event.stopPropagation(); onPhoneToggle(phoneMode, item.key, sourcePlayerId, item.progressOrder); }}
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm transition-colors hover:bg-primary/20 ${phoneActive ? "bg-primary/20 ring-1 ring-inset ring-primary/30" : ""} ${phoneIconClass}`}
                  >{phonePresentation?.artwork
                    ? <img src={phonePresentation.artwork} alt="" aria-hidden="true" className="h-4 w-4 object-contain" />
                    : <Smartphone aria-hidden="true" className="h-4 w-4" />}</button>
                ) : null}
                line={item.line}
                poisonedRoles={poisonedRoles}
                poisonedPlayerId={poisonedPlayerId}
                roleAssignments={roleAssignments}
                shamanCharges={usesIndependentPowerState ? powerState.shamanCharges : shamanCharges}
                onShamanChargeToggle={usesIndependentPowerState ? (idx) => setNumericCharge("shamanCharges", idx) : onShamanChargeToggle}
                isWerewolfLinePoisoned={isWerewolfLinePoisoned}
                lastNightDeadPlayerIds={lastNightDeadPlayerIds}
                onFortuneTellerReveal={onFortuneTellerReveal}
                onLittleGirlReveal={onLittleGirlReveal}
                onLamplighterReveal={onLamplighterReveal}
                onWerewolfSeerReveal={onWerewolfSeerReveal}
                onMimeReveal={onMimeReveal}
                onMonkeyReveal={(source) => onPhoneToggle?.(PHONE_MODE.MONKEY_TAMER_REVEAL, item.key, source ?? null, item.progressOrder)}
                dynamicText={getDynamicText(item.line, sourcePlayerId, !!item.dogWolfLine, !!item.mimeLine)}
                foxDisabled={usesIndependentPowerState ? powerState.foxDisabled : foxDisabled}
                onFoxDisabledToggle={usesIndependentPowerState ? () => toggleBoolean("foxDisabled") : onFoxDisabledToggle}
                monkeyDisabled={usesIndependentPowerState ? powerState.monkeyDisabled : monkeyDisabled}
                onMonkeyDisabledToggle={usesIndependentPowerState ? () => toggleBoolean("monkeyDisabled") : onMonkeyDisabledToggle}
                showFoxCheckbox={nightNumber > 1}
                forceStrikethrough={sourceCoalBlocked || (item.dogWolfLine && sourcePlayerId
                  ? !!(_playerEffects[sourcePlayerId]?.has("host") || _playerEffects[sourcePlayerId]?.has("burned"))
                  : (item.line.phoneMode === PHONE_MODE.WEREWOLF_HUNT && conditionKeys.astronomerBlocksWerewolvesTonight)
                    || isLineForcedStrikethrough(item.line))}
                paranoidCharges={usesIndependentPowerState ? powerState.paranoidCharges : paranoidCharges}
                onParanoidChargeToggle={usesIndependentPowerState ? (idx) => setNumericCharge("paranoidCharges", idx) : onParanoidChargeToggle}
                angelCharges={usesIndependentPowerState ? powerState.angelCharges : angelCharges}
                onAngelChargeToggle={usesIndependentPowerState ? (idx) => setNumericCharge("angelCharges", idx) : onAngelChargeToggle}
                bigBadWolfCharges={usesIndependentPowerState ? powerState.bigBadWolfCharges : bigBadWolfCharges}
                onBigBadWolfChargeToggle={usesIndependentPowerState ? (idx) => setNumericCharge("bigBadWolfCharges", idx) : onBigBadWolfChargeToggle}
                cupidCharges={usesIndependentPowerState ? powerState.cupidCharges : cupidCharges}
                onCupidChargeToggle={usesIndependentPowerState ? (idx) => setNumericCharge("cupidCharges", idx) : onCupidChargeToggle}
                showCupidCheckboxes={nightNumber > 1}
                vampireWolfUsed={usesIndependentPowerState ? powerState.vampireWolfUsed : vampireWolfUsed}
                onVampireWolfToggle={onVampireWolfToggle}
                judgeCharges={usesIndependentPowerState ? powerState.judgeCharges : judgeCharges}
                onJudgeChargeToggle={usesIndependentPowerState ? (idx) => setNumericCharge("judgeCharges", idx) : onJudgeChargeToggle}
                accuserCharges={usesIndependentPowerState ? powerState.accuserCharges : accuserCharges}
                onAccuserChargeToggle={usesIndependentPowerState ? (idx) => setNumericCharge("accuserCharges", idx) : onAccuserChargeToggle}
                onSpiderReveal={onSpiderReveal}
                motherCurseChangeUsed={usesIndependentPowerState ? powerState.motherCurseChangeUsed : motherCurseChangeUsed}
                onMotherCurseChangeToggle={usesIndependentPowerState ? () => toggleBoolean("motherCurseChangeUsed") : onMotherCurseChangeToggle}
                onSpyReveal={onSpyReveal}
                werewolvesAttackFailsText={dyn.werewolvesAttackFails}
                lineCompleted={completedLineKeys.has(item.key)}
                onLineCompletedChange={(completed) => onLineCompletedChange?.(item.key, completed, item.progressOrder, getItemParticipants(item))}
                onPowerUseChange={(used, useIndex = 0) => {
                  const role = item.line.requires?.length === 1 ? item.line.requires[0] : null;
                  const actorId = sourcePlayerId ?? getItemParticipants(item)[0];
                  if (role && actorId) onPowerUseChange?.(role, actorId, used, useIndex);
                }}
                actorLine={item.actorLine}
                replaceAllRoleTokens={item.replaceAllRoleTokens}
                actorCopiedRole={actorCopiedRole}
                sourcePlayerId={sourcePlayerId}
                sourcePlayerName={players.find(player => player.id === sourcePlayerId)?.name}
                disableDrag={item.actorNotice || sourceCoalBlocked || motherActionUnavailable || callOnly || (configuredPhoneMode === PHONE_MODE.WEREWOLF_HUNT && getItemParticipants(item).length === 0) || (!!item.dogWolfLine && !!sourcePlayerId && (
                  abilityRoleAssignments[sourcePlayerId] === "s01"
                  || (abilityRoleAssignments[sourcePlayerId] === "a04" && (
                    (dogWolfStates[sourcePlayerId]?.actorIdolUses ?? 0) >= 2
                    || !!dogWolfStates[sourcePlayerId]?.independentRole
                  ))
                ))}
                actorJoins={item.actorJoins}
                drunkardLine={item.drunkardLine}
                drunkardActingPoisoned={item.drunkardActingPoisoned}
                dogWolfLine={item.dogWolfLine}
                dogWolfStandalone={item.dogWolfStandalone}
                dogWolfCopiedRole={item.dogWolfLine && sourcePlayerId ? abilityRoleAssignments[sourcePlayerId] : null}
                dogWolfActingPoisoned={item.dogWolfActingPoisoned}
                mimeLine={item.mimeLine}
                boneCollectorLine={item.boneCollectorLine}
                actingPoisoned={item.actingPoisoned}
                actingCursed={sourceCursed}
                butlerAssisted={!!butlerMasterPlayerId && item.key === butlerMasterLineKey && (!item.dogWolfLine || !!item.dogWolfStandalone)}
              />
              );
              });
              return leading.groupKey ? <div key={leading.groupKey} data-script-group={leading.groupKey}
                className="space-y-1.5 rounded-xl border-2 border-amber-400/50 bg-amber-500/[0.06] p-2 shadow-sm">{rendered}</div> : rendered;
            })}
          </div>
        ))}
      </div>

      <Button
        onClick={onEndNight}
        className="w-full h-12 font-display tracking-wider bg-secondary hover:bg-secondary/80 border border-moon/30 mt-2"
      >
        <Sun className="h-4 w-4 mr-2" />
        {t("endNight", lang)} {nightNumber}
      </Button>
    </div>
  );
};
