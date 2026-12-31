import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ChevronRight, Copy, Heart, Shield, Smartphone, Sparkles, Undo2, Vote } from "lucide-react";
import { contextActionPresentation } from "@/lib/actionPresentation";
import { contextGroup, placeContextSlots, type ContextControl } from "@/lib/contextualControls";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useT, useLanguage, getRoleLabel, getTranslation } from "@/lib/i18n";
import type { AlignmentObjective } from "@/lib/alignment";
import type { RoleId } from "@/lib/roles";

export type ContextAction = { id: string; slotId?: string; control?: ContextControl; category: string; label: string;
  group?: ReturnType<typeof contextGroup>;
  onSelect: () => void; artwork?: string; pressed?: boolean; correctionId?: string; disabled?: boolean };
interface PlayerStatusPopoverProps {
  children: React.ReactNode;
  embeddedTrigger?: boolean;
  actions: ContextAction[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  alignmentOptions?: readonly { objective: AlignmentObjective; playerId?: string; playerName?: string }[];
  alignmentSupportTarget?: string;
  alignmentOverride?: RoleId;
  onSetAlignment?: (objective: AlignmentObjective | null, supportedPlayerId?: string) => void;
  playerDeviceId?: string;
}

/** Portalled button groups retain ordinary Tab access, without claiming ARIA menu semantics. */
function ActionCategory({ label, actions, expanded, onExpandedChange }: {
  label: string; actions: ContextAction[]; expanded: boolean; onExpandedChange: (open: boolean) => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const hovering = useRef(false);
  const bridge = useRef<{ x: number; direction: number } | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>();
  const [side, setSide] = useState<"right" | "bottom">("right");
  useEffect(() => () => clearTimeout(closeTimer.current), []);
  useLayoutEffect(() => {
    if (!expanded) return;
    const update = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(256, window.innerWidth - 16) + 14;
      setSide(window.innerWidth - rect.right >= width || rect.left >= width ? "right" : "bottom");
    };
    update(); window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [expanded]);
  const keepOpen = () => { clearTimeout(closeTimer.current); };
  const clearBridge = () => { bridge.current = null; content.current?.removeAttribute("data-pointer-bridge"); };
  const closeAfterPointer = () => { closeTimer.current = setTimeout(() => onExpandedChange(false), 250); };
  const startBridge = (event: React.PointerEvent) => {
    const panel = content.current;
    if (!panel || !expanded) return closeAfterPointer();
    const rect = panel.getBoundingClientRect();
    const left = event.clientX < rect.left, right = event.clientX > rect.right;
    if (!left && !right) return closeAfterPointer();
    const pointY = event.clientY - rect.top, top = Math.min(0, pointY - 6);
    const width = Math.abs(event.clientX - (left ? rect.left : rect.right)) + 6;
    panel.style.setProperty("--bridge-left", `${left ? -width : rect.width}px`);
    panel.style.setProperty("--bridge-top", `${top}px`);
    panel.style.setProperty("--bridge-width", `${width}px`);
    panel.style.setProperty("--bridge-height", `${Math.max(rect.height, pointY + 6) - top}px`);
    const apexX = left ? 0 : width, edgeX = left ? width : 0;
    panel.style.setProperty("--bridge-path", `polygon(${apexX}px ${pointY - top - 6}px, ${edgeX}px ${-top}px, ${edgeX}px ${rect.height - top}px, ${apexX}px ${pointY - top + 6}px)`);
    panel.setAttribute("data-pointer-bridge", "");
    bridge.current = { x: event.clientX, direction: left ? 1 : -1 };
    closeAfterPointer();
  };
  if (actions.length === 1) return <ActionButton action={actions[0]} />;
  const keyboard = (event: React.KeyboardEvent) => {
    keepOpen(); clearBridge();
    if ((event.key === "Escape" || event.key === "ArrowLeft") && expanded) {
      event.preventDefault(); event.stopPropagation(); onExpandedChange(false); trigger.current?.focus();
    } else if (event.key === "ArrowRight") {
      event.preventDefault(); onExpandedChange(true);
      requestAnimationFrame(() => content.current?.querySelector<HTMLButtonElement>("button")?.focus());
    }
  };
  return <Popover open={expanded} onOpenChange={onExpandedChange}>
    <PopoverTrigger asChild><Button ref={trigger} type="button" size="sm" variant="ghost"
      className="context-action w-full justify-between gap-2" data-context-category={label}
      data-context-ids={JSON.stringify(actions.map(a => a.id))} aria-controls={id}
      onPointerDown={event => { if (event.pointerType !== "mouse") hovering.current = false; }}
      onPointerEnter={event => { if (event.pointerType === "mouse") {
        const hit = document.elementFromPoint?.(event.clientX, event.clientY);
        if (hit && !event.currentTarget.contains(hit)) return;
        hovering.current = true; keepOpen(); onExpandedChange(true);
      } }}
      onPointerLeave={event => { hovering.current = false; if (event.pointerType === "mouse") startBridge(event); }}
      onKeyDown={keyboard}
      onClick={event => { if (event.detail > 0 && hovering.current && expanded) event.preventDefault(); }}>
      <span className="flex items-center gap-2"><ActionIcon control={actions[0].control} artwork={actions[0].artwork} />{label}</span><ChevronRight aria-hidden="true" className="h-4 w-4" />
    </Button></PopoverTrigger>
    <PopoverContent id={id} ref={content} side={side} align="start" sideOffset={6} collisionPadding={8}
      aria-label={label} data-context-submenu className="context-submenu w-64 max-w-[calc(100vw-1rem)] p-1"
      onPointerEnter={keepOpen} onPointerLeave={event => { if (event.pointerType === "mouse") closeAfterPointer(); }}
      onPointerMove={event => {
        const path = bridge.current;
        if (!path) return;
        if (event.target !== event.currentTarget || (event.clientX - path.x) * path.direction < 0) { clearBridge(); return; }
        path.x = event.clientX; keepOpen(); closeAfterPointer();
      }}
      onFocusCapture={keepOpen}
      onOpenAutoFocus={event => event.preventDefault()}
      onCloseAutoFocus={event => event.preventDefault()}
      onEscapeKeyDown={event => { event.preventDefault(); event.stopPropagation(); onExpandedChange(false); trigger.current?.focus(); }}
      onKeyDown={event => {
        keepOpen(); keyboard(event);
      }}>
      <div className="max-h-[min(70dvh,32rem,calc(var(--radix-popover-content-available-height)_-_0.5rem))] overflow-y-auto overscroll-contain">
        {actions.map(action => <ActionButton key={action.id} action={action} />)}
      </div>
    </PopoverContent>
  </Popover>;
}
function ActionIcon({ control, artwork: providedArtwork }: { control?: ContextControl; artwork?: string }) {
  const language = useLanguage();
  const category = control?.category;
  const artwork = providedArtwork ?? (control ? contextActionPresentation(control, language).artwork : undefined);
  if (artwork) return <img src={artwork} alt="" className="h-4 w-4 shrink-0 object-contain" />;
  const Icon = category === "protection" ? Shield : category === "copy" ? Copy : category === "relationship" ? Heart
    : category === "tribunal" ? Vote : Sparkles;
  return <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />;
}
function ActionButton({ action }: { action: ContextAction }) {
  return <Button type="button" size="sm" variant="ghost" data-context-action={action.id}
    data-context-slot={action.slotId} data-attack-id={action.correctionId} disabled={action.disabled}
    aria-pressed={action.pressed} className="context-action flex w-full justify-start gap-2 text-left whitespace-normal" onClick={action.onSelect}>
    {action.correctionId ? <Undo2 aria-hidden="true" className="h-4 w-4 shrink-0" /> : <ActionIcon control={action.control} artwork={action.artwork} />}{action.label}
  </Button>;
}

export function PlayerStatusPopover({ children, embeddedTrigger = false, actions, open, onOpenChange,
  alignmentOptions = [], alignmentOverride, alignmentSupportTarget, onSetAlignment, playerDeviceId }: PlayerStatusPopoverProps) {
  const t = useT(), lang = useLanguage();
  const trigger = useRef<HTMLButtonElement>(null);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const objectiveLabel = (objective: AlignmentObjective | null, playerName?: string) => !objective ? t("removeAlignmentChange")
    : objective === "e02" ? t("turnEvil") : objective === "v01" ? t("turnVillager")
    : `${t("turnSolo")} · ${getRoleLabel(objective, lang)}${playerName ? ` · ${playerName}` : ""}`;
  const alignmentActions: ContextAction[] = alignmentOptions.map(({ objective, playerId, playerName }) => ({
    id: `objective:${objective}:${playerId ?? ""}`, slotId: `objective:${objective}:${playerId ?? ""}`, category: t("contextObjective"),
    control: { id: `objective:${objective}:${playerId ?? ""}`, category: "objective",
      effect: objective === "e02" ? "evil_being" : objective === "v01" ? "villager_aligned" : undefined },
    label: objectiveLabel(objective, playerName),
    pressed: alignmentOverride === objective && alignmentSupportTarget === playerId,
    onSelect: () => onSetAlignment?.(objective, playerId),
  }));
  if (alignmentOverride && onSetAlignment) alignmentActions.push({ id: "objective:reset", slotId: "objective:reset", category: t("contextObjective"),
    control: { id: "objective:reset", category: "objective" },
    label: t("removeAlignmentChange"), onSelect: () => onSetAlignment(null) });
  const correctedActions = actions.map(action => {
    const objective = action.control?.objective;
    if (!objective) return action;
    const playerName = alignmentOptions.find(option => option.objective === objective.role && option.playerId === objective.supportedPlayerId)?.playerName;
    const siblings = actions.filter(a => a.control?.category === "objective" && a.control.id === action.control?.id);
    return { ...action, label: `${t("revertAction")} ${objectiveLabel(objective.role, playerName)}${siblings.length > 1 ? ` · #${siblings.indexOf(action) + 1}` : ""}` };
  });
  const groups = new Map<string, ContextAction[]>();
  const groupLabels = { kill: t("actionKill"), tribunal: t("actionExecute"), poison: t("actionPoison"), protection: t("contextProtection"), relationship: t("contextRelationship"),
    blockers: t("contextPowerBlockers"), clothing: t("contextClothing"), votes: t("contextVotes"), spider: t("contextSpider"),
    copy: t("contextCopy"), resurrect: t("actionResurrect"), objective: t("contextObjective") };
  for (const action of placeContextSlots([...correctedActions, ...alignmentActions])) {
    const semantic = action.group ?? (action.control ? contextGroup(action.control) : null);
    // Equivalent ungrouped powers share a level; unrelated effects stay standalone.
    const key = semantic ?? (action.control ? `power:${action.control.effect?.replace(/_(dog|mime)$/, "") ?? action.control.role ?? action.control.id}` : `standalone:${action.id}`);
    groups.set(key, [...(groups.get(key) ?? []), action]);
  }
  return <Popover open={open} onOpenChange={next => { if (!next) setExpandedCategory(null); onOpenChange?.(next); }}>
    {embeddedTrigger ? children : <PopoverTrigger ref={trigger} asChild>{children}</PopoverTrigger>}
    <PopoverContent data-context-root className="w-64 max-w-[calc(100vw-1rem)] p-1 flex flex-col max-h-[min(70dvh,32rem)] overflow-y-auto"
      side="top" align="center" collisionPadding={8} aria-label={t("contextActions")}
      onCloseAutoFocus={event => {
        const button = trigger.current?.querySelector<HTMLButtonElement>("[data-status-trigger]");
        if (button) { event.preventDefault(); button.focus(); }
      }}
      onOpenAutoFocus={event => { event.preventDefault(); (event.currentTarget as HTMLElement).focus({ preventScroll: true }); }}>
      {[...groups].map(([key, entries]) => <ActionCategory key={key} label={key in groupLabels ? groupLabels[key as keyof typeof groupLabels]
        : entries[0].control ? contextActionPresentation(entries[0].control, lang).name : entries[0].category} actions={entries}
        expanded={expandedCategory === key} onExpandedChange={next => setExpandedCategory(previous => next ? key : previous === key ? null : previous)} />)}
      {playerDeviceId && <Button asChild variant="ghost" size="sm" className="mt-1 justify-start border-t border-border text-left text-muted-foreground">
        <a href={`/play/${encodeURIComponent(playerDeviceId)}`} target="_blank" rel="noopener noreferrer" data-player-device={playerDeviceId}>
          <Smartphone aria-hidden="true" />{getTranslation(lang).ui.gmControls.playerDevice}
        </a>
      </Button>}
    </PopoverContent>
  </Popover>;
}
