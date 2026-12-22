import { BookOpen, Eye, EyeOff, MonitorUp, RotateCcw, ScrollText, Trophy, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SkinPackSelectButton } from "@/components/game/SkinPackSelector";
import { getGameOver, getTranslation, t, type Language } from "@/lib/i18n";

export function GMControls({ language, hidden, onStop, onReset, onCleanup, onDisplay, onHide, onLog, onVictory, onRulebook }: {
  language: Language;
  hidden: boolean;
  onStop: () => void;
  onReset: () => void;
  onCleanup: () => void;
  onDisplay: () => void;
  onHide: () => void;
  onLog: () => void;
  onVictory: () => void;
  onRulebook: () => void;
}) {
  const groupClass = "flex items-center gap-1 rounded-md border border-border bg-card/40 p-1";
  const iconClass = "h-9 w-9";
  const labels = getTranslation(language).ui.gmControls;
  return (
    <div className="gm-controls flex max-w-full flex-wrap items-center gap-1.5">
      <div role="group" aria-label={labels.room} className={groupClass} data-gm-controls="room">
        <Button type="button" variant="ghost" size="icon" className={`${iconClass} text-destructive hover:text-destructive`}
          onClick={onStop} aria-label={t("endRoom", language)} title={t("endRoom", language)}><X aria-hidden="true" /></Button>
        <Button type="button" variant="ghost" size="icon" className={`${iconClass} text-destructive hover:text-destructive`}
          onClick={onReset} aria-label={t("resetRoom", language)} title={t("resetRoom", language)}><RotateCcw aria-hidden="true" /></Button>
        <Button type="button" variant="ghost" size="icon" className={`${iconClass} text-destructive hover:text-destructive`}
          onClick={onCleanup} aria-label={t("cleanupOldRooms", language)} title={t("cleanupOldRooms", language)}><Trash2 aria-hidden="true" /></Button>
      </div>
      <div role="group" aria-label={labels.presentation} className={groupClass} data-gm-controls="presentation">
        <Button type="button" variant="secondary" size="icon" className={iconClass}
          onClick={onDisplay} aria-label={getTranslation(language).ui.gmRoom.roomDisplay} title={getTranslation(language).ui.gmRoom.roomDisplay}><MonitorUp aria-hidden="true" /></Button>
        <Button type="button" variant="secondary" size="icon" className={`${iconClass} ${hidden ? "ring-1 ring-blue-400 text-blue-300" : ""}`} onClick={onHide}
          aria-pressed={hidden} aria-label={t("hideScreen", language)} title={t(hidden ? "showSensitiveScreen" : "hideScreen", language)}>
          {hidden ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </Button>
        <Button type="button" variant="secondary" size="icon" className={iconClass}
          onClick={onLog} aria-label={getTranslation(language).ui.gmRoom.gameLog} title={getTranslation(language).ui.gmRoom.gameLog}><ScrollText aria-hidden="true" /></Button>
      </div>
      <div role="group" aria-label={labels.victory} className={groupClass} data-gm-controls="victory">
        <Button type="button" variant="outline" size="icon" className={`${iconClass} border-gold/40 text-gold`}
          onClick={onVictory} aria-label={getGameOver("manualGameOver", language)} title={getGameOver("manualGameOver", language)}><Trophy aria-hidden="true" /></Button>
      </div>
      <div role="group" aria-label={labels.reference} className={groupClass} data-gm-controls="reference">
        <Button type="button" variant="ghost" size="icon" className={iconClass}
          onClick={onRulebook} aria-label={t("rulebook", language)} title={t("rulebook", language)}><BookOpen aria-hidden="true" /></Button>
        <SkinPackSelectButton language={language} className={iconClass} />
      </div>
    </div>
  );
}
