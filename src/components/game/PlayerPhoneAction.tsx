import type { PhoneCommand, PhoneView } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { getTranslation, type Language } from "@/lib/i18n";
import { getPhoneActionTitle } from "@/lib/phoneActionPresentation";
import type { RoleId } from "@/lib/roles";
import { GameModal } from "./GameModal";
import { PhoneActionScreen } from "./PhoneActionScreen";
import { MonkeyRevealModal } from "./MonkeyRevealModal";
import { FoxRevealModal } from "./FoxRevealModal";
import { InvestigatorRevealModal } from "./InvestigatorRevealModal";
import { WasherwomanRevealModal } from "./WasherwomanRevealModal";
import { GypsyRevealModal } from "./GypsyRevealModal";
import { GamblerGuessModal } from "./GamblerGuessModal";

/** The same interaction is embedded beside a visible card or isolated over the public screen. */
export function PlayerPhoneAction({ session, playerId, language, pending, connected, onSend, onRoleClick, onClose }: {
  session: PhoneView; playerId: string; language: Language; pending: boolean; connected: boolean;
  onSend: (type: PhoneCommand["type"], targetPlayerId?: string, targetPlayerIds?: string[], targetRoleId?: RoleId) => void;
  onRoleClick: (role: RoleId) => void; onClose?: () => void;
}) {
  const props = { session, language, pending, connected, embedded: !onClose, onClose,
    onConfirm: (id: string) => onSend("confirm", id) };
  switch (session.mode) {
    case PHONE_MODE.MONKEY_TAMER_REVEAL: return <MonkeyRevealModal {...props} onRoleClick={onRoleClick} />;
    case PHONE_MODE.FOX_TAMER_CHECK: return <FoxRevealModal {...props} />;
    case PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK: return <InvestigatorRevealModal {...props} />;
    case PHONE_MODE.WASHERWOMAN_CHECK: return <WasherwomanRevealModal {...props} />;
    case PHONE_MODE.GYPSY_POISON_CHECK: return <GypsyRevealModal {...props} />;
    case PHONE_MODE.GAMBLER_GUESS: return <GamblerGuessModal {...props}
      onConfirmPlayers={ids => onSend("confirm", ids[0], ids)}
      onConfirmRole={role => onSend("guess", undefined, undefined, role)} onIgnore={() => onSend("ignore")} />;
    default: {
      const content = <PhoneActionScreen session={session} playerId={playerId} language={language}
        pending={pending} connected={connected} onSend={onSend} onRoleClick={onRoleClick}
        unframed={!!onClose} showHeader={!onClose} />;
      return onClose ? <GameModal open onClose={onClose} title={getPhoneActionTitle(session.mode, getTranslation(language))}
        closeLabel={getTranslation(language).ui.actions.close}>{content}</GameModal> : content;
    }
  }
}
