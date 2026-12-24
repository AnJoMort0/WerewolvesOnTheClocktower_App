import { useContext, useState, type ReactNode, type Ref } from "react";
import { Maximize2, Minimize2, Minus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { GameModalMinimizeContext } from "@/lib/gameModalMinimize";
import { GameModalGroupContext } from "@/lib/gameModalGroup";
import { getTranslation, useLanguage } from "@/lib/i18n";

function GameHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <header className="shrink-0 space-y-2 border-b border-gold/20 pb-3 text-left">
    <div className="flex items-start justify-between gap-3">
      <h2 className="min-w-0 font-display text-xl font-semibold text-foreground">{title}</h2>
      {action}
    </div>
    {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
  </header>;
}

/** Embedded counterpart to GameModal for player actions that retain the player and phase header. */
export function GamePanel({ title, subtitle, children, footer, className, bodyRef }: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyRef?: Ref<HTMLDivElement>;
}) {
  return <section aria-label={title} className={cn(
    "flex min-w-0 flex-col gap-4 rounded-xl border border-gold/25 bg-card p-4 shadow-lg ring-1 ring-inset ring-gold/10 paper-texture",
    className,
  )}>
    <GameHeader title={title} subtitle={subtitle} />
    <div ref={bodyRef} data-game-body className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y">{children}</div>
    {footer && <div className="shrink-0 border-t border-gold/20 pt-4">{footer}</div>}
  </section>;
}

/** Shared game dialog layout. Keep role-specific controls in children/footer. */
export function GameModal({ open, onClose, title, subtitle, closeLabel, dismissible = true,
  showCloseButton = dismissible, wide = false, children, footer, className, bodyRef }: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  closeLabel: string;
  dismissible?: boolean;
  showCloseButton?: boolean;
  wide?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyRef?: Ref<HTMLDivElement>;
}) {
  const minimize = useContext(GameModalMinimizeContext);
  const group = useContext(GameModalGroupContext);
  const [expanded, setExpanded] = useState(false);
  const actions = getTranslation(useLanguage()).ui.actions;
  if (minimize?.minimized) return null;
  if (group) return <section aria-label={group.actorLabel ? `${title} · ${group.actorLabel}` : title} data-game-modal data-interaction-id={group.interactionId}
    className={cn("flex min-h-0 min-w-0 flex-col gap-4 rounded-xl border border-gold/25 bg-card p-4 paper-texture", className)}>
    <GameHeader title={group.actorLabel ? `${title} · ${group.actorLabel}` : title} subtitle={subtitle} action={<div className="flex shrink-0 gap-1">
      {minimize && <Button type="button" size="icon" variant="ghost" className="h-11 w-11 sm:h-8 sm:w-8" onClick={minimize.onMinimize} aria-label={actions.minimize}>
        <Minus aria-hidden="true" className="h-5 w-5" />
      </Button>}
      {showCloseButton && <Button type="button" size="icon" variant="ghost" className="h-11 w-11 sm:h-8 sm:w-8" onClick={onClose} aria-label={closeLabel}>
        <X aria-hidden="true" className="h-5 w-5" />
      </Button>}
    </div>} />
    <div ref={bodyRef} data-game-body className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y">{children}</div>
    {footer && <div className="shrink-0 border-t border-gold/20 pt-4">{footer}</div>}
  </section>;
  return <Dialog open={open} onOpenChange={(next) => { if (!next && dismissible) onClose(); }}>
    <DialogContent showCloseButton={false} {...(!subtitle ? { "aria-describedby": undefined } : {})}
      onEscapeKeyDown={(event) => { if (!dismissible) event.preventDefault(); }}
      onInteractOutside={(event) => { if (!dismissible) event.preventDefault(); }}
      data-game-modal data-expanded={expanded}
      className={cn("flex max-h-[90dvh] w-[calc(100vw-2rem)] flex-col gap-4 overflow-hidden rounded-xl border-gold/25 p-4 sm:p-6",
        wide ? "max-w-2xl" : "max-w-lg", className, expanded && "h-[calc(100dvh-1rem)] max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-none")}>
      <DialogHeader className="sr-only"><DialogTitle>{title}</DialogTitle>{subtitle && <DialogDescription>{subtitle}</DialogDescription>}</DialogHeader>
      <GameHeader title={title} subtitle={subtitle} action={<div className="flex shrink-0 items-center gap-1">
        <Button type="button" size="icon" variant="ghost" className="h-11 w-11 sm:h-8 sm:w-8"
          aria-label={expanded ? actions.collapse : actions.expand} aria-pressed={expanded} onClick={() => setExpanded(value => !value)}>
          {expanded ? <Minimize2 aria-hidden="true" className="h-4 w-4" /> : <Maximize2 aria-hidden="true" className="h-4 w-4" />}
        </Button>
        {minimize && <Button type="button" size="icon" variant="ghost" className="h-11 w-11 sm:h-8 sm:w-8"
          onClick={minimize.onMinimize} aria-label={actions.minimize} title={actions.minimize}>
          <Minus className="h-5 w-5" />
        </Button>}
        {showCloseButton && <Button type="button" size="icon" variant="ghost" className="h-11 w-11 sm:h-8 sm:w-8"
          onClick={onClose} aria-label={closeLabel} title={closeLabel}>
          <X className="h-5 w-5" />
        </Button>}
      </div>} />
      <div ref={bodyRef} data-game-body className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y">{children}</div>
      {footer && <div className="shrink-0 border-t border-gold/20 pt-4">{footer}</div>}
    </DialogContent>
  </Dialog>;
}
