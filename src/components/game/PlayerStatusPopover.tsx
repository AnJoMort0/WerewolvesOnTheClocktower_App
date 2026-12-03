import { useId, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useT, useLanguage, getRoleLabel } from "@/lib/i18n";
import type { AlignmentObjective } from "@/lib/alignment";
import type { RoleId } from "@/lib/roles";

export type AttackCorrection = { id: string; label: string; disabled: boolean; onRevert: () => void };
export type ContextAction = { id: string; category: string; label: string; onSelect: () => void; pressed?: boolean };
interface PlayerStatusPopoverProps {
  children: React.ReactNode;
  embeddedTrigger?: boolean;
  actions: ContextAction[];
  attackCorrections?: AttackCorrection[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  alignmentOptions?: readonly { objective: AlignmentObjective; playerId?: string; playerName?: string }[];
  alignmentSupportTarget?: string;
  alignmentOverride?: RoleId;
  onSetAlignment?: (objective: AlignmentObjective | null, supportedPlayerId?: string) => void;
}

/** A disclosure inside the existing dialog keeps Tab navigation on phones and keyboards. */
function ActionCategory({ label, actions }: { label: string; actions: ContextAction[] }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const hovering = useRef(false);
  if (actions.length === 1) return <ActionButton action={actions[0]} />;
  return <div onPointerEnter={event => { if (event.pointerType === "mouse") { hovering.current = true; setExpanded(true); } }}
    onPointerLeave={event => { hovering.current = false; if (event.pointerType === "mouse" && !event.currentTarget.contains(document.activeElement)) setExpanded(false); }}
    onKeyDown={event => {
      if ((event.key === "Escape" || event.key === "ArrowLeft") && expanded) {
        event.preventDefault(); event.stopPropagation(); setExpanded(false); trigger.current?.focus();
      } else if (event.key === "ArrowRight") {
        event.preventDefault(); setExpanded(true);
        requestAnimationFrame(() => content.current?.querySelector<HTMLButtonElement>("button")?.focus());
      }
    }}>
    <Button ref={trigger} type="button" size="sm" variant="ghost" className="w-full justify-between min-h-11 gap-2"
      aria-expanded={expanded} aria-controls={id} onClick={event => { const keepPreview = event.detail > 0 && hovering.current; setExpanded(value => keepPreview || !value); }}>
      {label}<ChevronRight aria-hidden="true" className={`h-4 w-4 ${expanded ? "rotate-90" : ""}`} />
    </Button>
    <div id={id} ref={content} hidden={!expanded} className="pl-3 border-l border-border ml-2">
      {actions.map(action => <ActionButton key={action.id} action={action} />)}
    </div>
  </div>;
}
function ActionButton({ action }: { action: ContextAction }) {
  return <Button type="button" size="sm" variant="ghost" data-context-action={action.id}
    aria-pressed={action.pressed} className="flex w-full justify-start min-h-11 h-auto text-left whitespace-normal" onClick={action.onSelect}>{action.label}</Button>;
}

export function PlayerStatusPopover({ children, embeddedTrigger = false, actions, attackCorrections = [], open, onOpenChange,
  alignmentOptions = [], alignmentOverride, alignmentSupportTarget, onSetAlignment }: PlayerStatusPopoverProps) {
  const t = useT(), lang = useLanguage();
  const trigger = useRef<HTMLButtonElement>(null);
  const groups = new Map<string, ContextAction[]>();
  for (const action of actions) groups.set(action.category, [...(groups.get(action.category) ?? []), action]);
  const alignmentActions: ContextAction[] = alignmentOptions.map(({ objective, playerId, playerName }) => ({
    id: `objective:${objective}:${playerId ?? ""}`, category: t("contextObjective"),
    label: objective === "e02" ? t("turnEvil") : objective === "v01" ? t("turnVillager")
      : `${t("turnSolo")} · ${getRoleLabel(objective, lang)}${playerName ? ` · ${playerName}` : ""}`,
    pressed: alignmentOverride === objective && alignmentSupportTarget === playerId,
    onSelect: () => onSetAlignment?.(objective, playerId),
  }));
  if (alignmentOverride && onSetAlignment) alignmentActions.push({ id: "objective:reset", category: t("contextObjective"),
    label: t("removeAlignmentChange"), onSelect: () => onSetAlignment(null) });
  if (alignmentActions.length) groups.set(t("contextObjective"), alignmentActions);
  return <Popover open={open} onOpenChange={onOpenChange}>
    {embeddedTrigger ? children : <PopoverTrigger ref={trigger} asChild>{children}</PopoverTrigger>}
    <PopoverContent className="w-80 max-w-[calc(100vw-1rem)] p-2 flex flex-col gap-1 max-h-[min(70dvh,32rem)] overflow-y-auto"
      side="top" align="center" aria-label={t("contextActions")}
      onCloseAutoFocus={event => {
        const button = trigger.current?.querySelector<HTMLButtonElement>("[data-status-trigger]");
        if (button) { event.preventDefault(); button.focus(); }
      }}
      onOpenAutoFocus={event => { event.preventDefault(); (event.currentTarget as HTMLElement).focus({ preventScroll: true }); }}>
      {[...groups].map(([label, entries]) => <ActionCategory key={label} label={label} actions={entries} />)}
      {attackCorrections.length > 0 && <div className="border-t border-border/30 my-1" />}
      {attackCorrections.map(action => <Button type="button" key={action.id} data-attack-id={action.id} size="sm" variant="ghost"
        className="justify-start min-h-11 h-auto text-left whitespace-normal" disabled={action.disabled} onClick={action.onRevert}>
        {t("revertAction")} {action.label}
      </Button>)}
    </PopoverContent>
  </Popover>;
}
