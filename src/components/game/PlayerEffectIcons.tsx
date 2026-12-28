import type { RoleId } from "@/lib/roles";
import type { StatusEffect } from "@/lib/effects";
import { getEffectLabel, getTranslation, type Language } from "@/lib/i18n";
import { isPendingEffect, PENDING_EFFECT_CLASS, STATUS_EFFECT_ICONS, visiblePlayerIndicators } from "@/lib/effectPresentation";
import poisonedIcon from "@/assets/display/icons/poisoned.webp";
import illusionIcon from "@/assets/display/icons/illusion.webp";
import voteJesterIcon from "@/assets/display/icons/vote_jester.webp";

/** GM-only condition strip. Death stays anchored on the portrait; copy portraits stay with identity. */
export function PlayerEffectIcons({ baseRole, currentRole = baseRole, effects, poisoned, illusion, language, label, compact = false, jesterEligible = false }: {
  baseRole?: RoleId; currentRole?: RoleId | null; effects: ReadonlySet<StatusEffect>; poisoned: boolean; illusion: boolean;
  language: Language; label?: (effect: StatusEffect) => string; compact?: boolean; jesterEligible?: boolean;
}) {
  const indicators = visiblePlayerIndicators(baseRole, effects, poisoned, illusion, jesterEligible);
  if (!indicators.length && currentRole !== "m06" && !jesterEligible) return null;
  const copy = getTranslation(language).ui.gameLog.actionLabels;
  return <span data-player-status-icons className={`flex min-w-0 flex-wrap items-center gap-0.5 ${compact ? "mb-0.5 max-w-[80px] justify-center" : ""}`}>
    {currentRole === "m06" && <img data-character-property="appears-good" src={illusionIcon}
      alt={getTranslation(language).ui.appearsGood} title={getTranslation(language).ui.appearsGood} className={`${compact ? "h-3.5 w-3.5" : "h-4 w-4"} shrink-0`} />}
    {indicators.map(indicator => {
      if (indicator === "pending_death" || indicator === "permanent_death") return null;
      const condition = indicator === "poison" || indicator === "illusion";
      const title = indicator === "vote_jester" ? getTranslation(language).ui.jesterEligible
        : condition ? copy[indicator] : label?.(indicator) ?? getEffectLabel(indicator, language);
      const icon = indicator === "vote_jester" ? voteJesterIcon : indicator === "poison" ? poisonedIcon : indicator === "illusion" ? illusionIcon : STATUS_EFFECT_ICONS[indicator];
      return <img key={indicator} data-status-icon={indicator} src={icon} alt={title} title={title}
        className={`${compact ? "h-3.5 w-3.5" : "h-4 w-4"} shrink-0 ${!condition && indicator !== "vote_jester" && isPendingEffect(indicator) ? PENDING_EFFECT_CLASS : ""}`} />;
    })}
  </span>;
}
