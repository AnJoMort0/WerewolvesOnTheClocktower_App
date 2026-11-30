import { CircleHelp, PawPrint, ThumbsDown, ThumbsUp } from "lucide-react";
import { getTranslation } from "@/lib/i18n";
import { PhoneRevealSelection, type PhoneRevealSelectionProps } from "./PhoneRevealSelection";

export function FoxRevealModal(props: PhoneRevealSelectionProps) {
  const { actions, foxReveal: text } = getTranslation(props.language).ui;
  const revealed = props.session.foxReveal;
  const ResultIcon = revealed?.result === "evil" ? ThumbsUp : revealed?.result === "clear" ? ThumbsDown : CircleHelp;
  const resultText = revealed?.result === "evil" ? actions.yes : revealed?.result === "clear" ? actions.no : text.confused;
  return <PhoneRevealSelection {...props} role="v04" icon={PawPrint} revealedTargetId={revealed?.targetPlayerId}
    result={revealed && <div role="status" className={`rounded-lg border p-4 text-center ${
      revealed.result === "evil" ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-200"
        : revealed.result === "clear" ? "border-rose-500/50 bg-rose-500/10 text-rose-100"
          : "border-violet-500/50 bg-violet-500/10 text-violet-200"
    }`}>
      <ResultIcon className="mx-auto mb-2 h-9 w-9" />
      <p className="font-display text-lg font-semibold">{resultText}</p>
      {revealed.foxRanAway && <p className="mt-2 text-sm">{text.ranAway}</p>}
    </div>} />;
}
