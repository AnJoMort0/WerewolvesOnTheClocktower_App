import { SearchCheck } from "lucide-react";
import { PhoneRevealSelection, type PhoneRevealSelectionProps } from "./PhoneRevealSelection";
import { getTranslation } from "@/lib/i18n";

export function InvestigatorRevealModal(props: PhoneRevealSelectionProps) {
  const revealed = props.session.investigatorReveal;
  return <PhoneRevealSelection {...props} role="v29" icon={SearchCheck} revealedTargetId={revealed?.targetPlayerId}
    result={revealed && <div role="status" className="rounded-lg border border-sky-400/50 bg-sky-500/10 p-4 text-center text-sky-100">
      <strong className="font-display text-4xl">{revealed.confused ? getTranslation(props.language).ui.information.confused : revealed.count}</strong>
    </div>} />;
}
