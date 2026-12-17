import { Baby } from "lucide-react";
import { getTranslation, type Language } from "@/lib/i18n";
import { beginnerEligible } from "@/lib/beginnerPlayers";
import type { RoleId } from "@/lib/roles";

export function BeginnerToggle({ language, name, active, role, disabled, onToggle }: {
  language: Language; name: string; active: boolean; role?: RoleId; disabled?: boolean; onToggle: () => void;
}) {
  const labels = getTranslation(language).ui.beginnerPlayer;
  const label = labels.toggle + " · " + name;
  return <>
    <button type="button" data-beginner-player aria-label={label} title={label} aria-pressed={active}
      disabled={disabled} onClick={onToggle}
      className={"grid h-11 w-11 shrink-0 place-items-center rounded-full border disabled:opacity-50 " +
        (active ? "border-gold bg-gold text-stone-950" : "border-border bg-secondary text-muted-foreground")}>
      <Baby aria-hidden className="h-5 w-5" />
    </button>
    {active && role && !beginnerEligible(role) && <span role="status" className="basis-full text-xs text-amber-300">{labels.warning}</span>}
  </>;
}
