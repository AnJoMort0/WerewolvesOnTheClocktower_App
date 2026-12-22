import { Shirt } from "lucide-react";
import { getEffectLabel, getTranslation } from "@/lib/i18n";
import { STATUS_EFFECT_ICONS } from "@/lib/effectPresentation";
import { WASHERWOMAN_CLOTHES } from "@/lib/washerwoman";
import { PhoneRevealSelection, type PhoneRevealSelectionProps } from "./PhoneRevealSelection";
import illusionIcon from "@/assets/display/icons/illusion.webp";
import cleanClothesIcon from "@/assets/display/icons/clothes_clean.webp";

export function WasherwomanRevealModal(props: PhoneRevealSelectionProps) {
  const revealed = props.session.washerwomanReveal;
  return <PhoneRevealSelection {...props} role="a07" icon={Shirt} revealedTargetId={revealed?.targetPlayerId}
    result={revealed && <div role="status" className="rounded-lg border border-cyan-400/50 bg-cyan-500/10 p-4 text-cyan-100">
      {revealed.confused ? <div className="flex items-center justify-center gap-3"><img src={illusionIcon} alt="" className="h-9 w-9 object-contain" /><strong>{getTranslation(props.language).ui.information.confused}</strong></div> : revealed.numbers.length === 0 ? <div className="flex items-center justify-center gap-3"><img src={cleanClothesIcon} alt={getTranslation(props.language).ui.information.cleanClothes} className="h-9 w-9 object-contain" /><strong className="font-display text-4xl">0</strong></div>
        : <div className="grid gap-2 sm:grid-cols-2">{revealed.numbers.map((number) => {
          const effect = WASHERWOMAN_CLOTHES[number - 1];
          return <div key={number} className="flex items-center gap-3 rounded-lg border border-cyan-300/25 bg-background/40 px-3 py-2">
            <img src={STATUS_EFFECT_ICONS[effect]} alt={getEffectLabel(effect, props.language)} className="h-9 w-9 object-contain" />
            <span className="font-display text-xl">{number}</span>
          </div>;
        })}</div>}
    </div>} />;
}
