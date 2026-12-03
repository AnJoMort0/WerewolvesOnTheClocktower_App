import type { RoleId } from "@/lib/roles";
import { getTranslation, type Language } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { GameModal } from "./GameModal";
import { RevealCardGallery, type RevealCard } from "./RevealCardGallery";

export type { RevealCard } from "./RevealCardGallery";

interface RevealModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  cards: RevealCard[];
  language?: Language;
  dismissible?: boolean;
  actionLabel?: string;
  onRoleClick?: (roleId: RoleId) => void;
  onReplace?: () => void;
}

export const RevealModal = ({ open, onClose, title, subtitle, cards, language = "pt", dismissible = true, actionLabel, onRoleClick, onReplace }: RevealModalProps) => (
  <GameModal open={open} onClose={onClose} title={title} subtitle={subtitle}
    closeLabel={getTranslation(language).ui.actions.close} dismissible={dismissible} wide={cards.length > 1}
    footer={onReplace ? <Button type="button" variant="outline" onClick={onReplace}>{getTranslation(language).ui.information.replace}</Button> : actionLabel ? <Button type="button" onClick={onClose} className="w-full font-display tracking-wider">
      {actionLabel}
    </Button> : undefined}>
    <RevealCardGallery cards={cards} language={language} onRoleClick={onRoleClick} />
  </GameModal>
);
