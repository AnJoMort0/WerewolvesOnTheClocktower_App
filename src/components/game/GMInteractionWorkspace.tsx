import { useRef, useState, type ReactNode } from "react";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GameModalGroupContext } from "@/lib/gameModalGroup";
import { GameModalMinimizeContext } from "@/lib/gameModalMinimize";
import { getTranslation, type Language } from "@/lib/i18n";

export type GMInteractionPanel = { id: string; label: string; actorLabel?: string; content: ReactNode };

/** One focus boundary; each authoritative interaction retains its own identity. */
export function GMInteractionWorkspace({ items, language }: { items: GMInteractionPanel[]; language: Language }) {
  const [minimized, setMinimized] = useState<ReadonlySet<string>>(new Set());
  const root = useRef<HTMLDivElement>(null);
  const isMinimized = (id: string) => {
    if (minimized.has(id)) return true;
    try { return sessionStorage.getItem(`wotct_gm_minimized_${id}`) === "1"; } catch { return false; }
  };
  const remember = (id: string, value: boolean) => {
    try { if (value) sessionStorage.setItem(`wotct_gm_minimized_${id}`, "1"); else sessionStorage.removeItem(`wotct_gm_minimized_${id}`); }
    catch { /* The mounted workspace still retains the local preference. */ }
  };
  const visible = items.filter(item => !isMinimized(item.id));
  const text = getTranslation(language).ui.actions;
  const restore = <div data-minimized-interactions className="flex flex-wrap justify-end gap-2">
    {items.filter(item => isMinimized(item.id)).map(item => <Button key={item.id} type="button" variant="secondary"
      onClick={() => { remember(item.id, false); setMinimized(previous => new Set([...previous].filter(id => id !== item.id))); }}>
      <Eye aria-hidden="true" className="mr-2 h-4 w-4" />{text.reopen} · {item.label}
    </Button>)}
  </div>;
  return <>
    <Dialog open={visible.length > 0}>
      <DialogContent ref={root} showCloseButton={false} aria-describedby={undefined}
        onEscapeKeyDown={event => event.preventDefault()} onInteractOutside={event => event.preventDefault()}
        data-gm-interactions data-panel-count={visible.length}
        className={`w-[calc(100%-1rem)] max-h-[calc(100dvh-1rem)] gap-2 rounded-xl border-gold/25 p-2 ${visible.length > 1 ? "max-w-6xl" : "max-w-lg"}`}>
        <DialogHeader className="sr-only"><DialogTitle>{items.map(item => item.label).join(" · ")}</DialogTitle></DialogHeader>
        <div className="gm-interaction-grid min-w-0" data-multiple={visible.length > 1}>
          {items.map(item => <GameModalGroupContext.Provider key={item.id} value={{ actorLabel: item.actorLabel, interactionId: item.id }}>
            <GameModalMinimizeContext.Provider value={{ minimized: isMinimized(item.id), onMinimize: () => {
              remember(item.id, true);
              setMinimized(previous => new Set(previous).add(item.id));
              requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>("[data-game-modal] button, [data-minimized-interactions] button")?.focus());
            } }}>{item.content}</GameModalMinimizeContext.Provider>
          </GameModalGroupContext.Provider>)}
        </div>
        {restore}
      </DialogContent>
    </Dialog>
    {items.length > 0 && visible.length === 0 && <div className="fixed bottom-5 right-5 z-40 max-w-[calc(100%-2rem)]">{restore}</div>}
  </>;
}
