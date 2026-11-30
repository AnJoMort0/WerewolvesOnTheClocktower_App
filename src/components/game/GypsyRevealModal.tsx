import { CheckCircle2, SearchCheck, XCircle } from "lucide-react";
import { getTranslation } from "@/lib/i18n";
import { PhoneRevealSelection, type PhoneRevealSelectionProps } from "./PhoneRevealSelection";

export function GypsyRevealModal(props: PhoneRevealSelectionProps) {
  const { actions } = getTranslation(props.language).ui;
  const revealed = props.session.gypsyReveal;
  return <PhoneRevealSelection {...props} role="v12" icon={SearchCheck} revealedTargetId={revealed?.targetPlayerId}
    result={revealed && <div role="status" className={`rounded-lg border p-4 text-center ${revealed.poisoned
      ? "border-purple-400/50 bg-purple-500/10 text-purple-100"
      : "border-slate-400/50 bg-slate-500/10 text-slate-100"}`}>
      {revealed.poisoned
        ? <CheckCircle2 className="mx-auto mb-2 h-9 w-9" />
        : <XCircle className="mx-auto mb-2 h-9 w-9" />}
      <p className="font-display text-lg font-semibold">{revealed.poisoned ? actions.yes : actions.no}</p>
    </div>} />;
}
