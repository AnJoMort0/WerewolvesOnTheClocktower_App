import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useLanguage, getGameOver, getTranslation, getWinLabel } from "@/lib/i18n";
import type { Conclusion } from "@/lib/conclusion";

interface GameOverModalProps {
  result: Conclusion | null;
  onDismiss: () => void;
}

export function GameOverModal({ result, onDismiss }: GameOverModalProps) {
  const lang = useLanguage();
  if (!result) return null;
  const { kind, outcome, tieWinnerGroups } = result;
  const objective = getWinLabel(kind, lang);
  return (
    <Dialog open onOpenChange={open => { if (!open) onDismiss(); }}>
      <DialogContent data-conclusion showCloseButton={false} aria-describedby={undefined}
        onInteractOutside={event => event.preventDefault()}
        className="z-[80] max-w-sm text-center overscroll-contain">
        <Trophy aria-hidden className={`mx-auto h-12 w-12 ${outcome === "defeat" ? "text-muted-foreground" : "text-gold"}`} />
        <DialogTitle className="font-display text-3xl [overflow-wrap:anywhere]">
          {outcome ? getGameOver(outcome, lang) : objective}
        </DialogTitle>
        {outcome && <p className="font-display text-lg text-gold">{objective}</p>}
        {tieWinnerGroups.length > 0 && (
          <ul className="space-y-1">
            {tieWinnerGroups.map(group => <li key={group}>{getWinLabel(group, lang)}</li>)}
          </ul>
        )}
        <Button variant="secondary" className="w-full font-display" onClick={onDismiss}>
          {getTranslation(lang).ui.actions.close}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
