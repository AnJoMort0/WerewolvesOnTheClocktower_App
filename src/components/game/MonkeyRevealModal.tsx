import { Eye } from "lucide-react";
import { getRoleLabel, getTranslation } from "@/lib/i18n";
import { ROLES, type RoleId } from "@/lib/roles";
import { PhoneRevealSelection, type PhoneRevealSelectionProps } from "./PhoneRevealSelection";
import { RevealCardGallery } from "./RevealCardGallery";

export function MonkeyRevealModal({ onRoleClick, ...props }: PhoneRevealSelectionProps & {
  onRoleClick?: (roleId: RoleId) => void;
}) {
  const revealed = props.session.monkeyReveal;
  return <PhoneRevealSelection {...props} role="v26" icon={Eye} revealedTargetId={revealed?.targetPlayerId}
    showMapAfterReveal={false}
    selectionFeedback={props.session.error && <p role="status" className="text-sm text-muted-foreground">
      {getTranslation(props.language).ui.monkeyReveal.noCard}
    </p>}
    result={revealed && <div data-testid="monkey-revealed-card">
      <RevealCardGallery language={props.language} onRoleClick={onRoleClick} cards={[{
        roleId: revealed.roleId, image: ROLES[revealed.roleId].image, label: getRoleLabel(revealed.roleId, props.language),
      }]} />
    </div>} />;
}
