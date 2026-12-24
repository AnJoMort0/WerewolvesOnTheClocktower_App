import type { Language } from "@/lib/i18n";
import { getPhoneView, type PhoneCommand, type PhoneSession, type PhoneWorld } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import type { RoleId } from "@/lib/roles";
import { GMPhoneActionModal } from "./GMPhoneActionModal";
import { MonkeyRevealModal } from "./MonkeyRevealModal";
import { FoxRevealModal } from "./FoxRevealModal";
import { InvestigatorRevealModal } from "./InvestigatorRevealModal";
import { WasherwomanRevealModal } from "./WasherwomanRevealModal";
import { GypsyRevealModal } from "./GypsyRevealModal";
import { GamblerGuessModal } from "./GamblerGuessModal";

/** Present one source-owned session; the workspace only arranges its shell. */
export function GMPhoneInteraction({ session, world, language, onClose, onSend, onResolveHunt, onResolveColossus, onResolvePriest, onRoleClick }: {
  session: PhoneSession; world: PhoneWorld; language: Language; onClose: () => void;
  onSend: (type: PhoneCommand["type"], target?: string, targets?: string[], role?: RoleId) => void;
  onResolveHunt: (sessionId: string, target: string, accepted: boolean) => void;
  onResolveColossus: (sessionId: string, target: string, accepted: boolean) => void;
  onResolvePriest: (sessionId: string, target: string, accepted: boolean) => void;
  onRoleClick: (role: RoleId) => void;
}) {
  const view = getPhoneView(session, session.sourcePlayerId ?? session.participantIds[0], world, "gm");
  if (!view) return null;
  const props = { session: view, language, onClose, onConfirm: (target: string) => onSend("confirm", target) };
  switch (session.mode) {
    case PHONE_MODE.MONKEY_TAMER_REVEAL: return <MonkeyRevealModal {...props} onRoleClick={onRoleClick} />;
    case PHONE_MODE.FOX_TAMER_CHECK: return <FoxRevealModal {...props} />;
    case PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK: return <InvestigatorRevealModal {...props} />;
    case PHONE_MODE.WASHERWOMAN_CHECK: return <WasherwomanRevealModal {...props} />;
    case PHONE_MODE.GYPSY_POISON_CHECK: return <GypsyRevealModal {...props} />;
    case PHONE_MODE.GAMBLER_GUESS: return <GamblerGuessModal session={view} language={language} onClose={onClose}
      onConfirmPlayers={targets => onSend("confirm", targets[0], targets)} onConfirmRole={role => onSend("guess", undefined, undefined, role)} />;
    default: return <GMPhoneActionModal session={session} view={view} language={language} onClose={onClose} onSend={onSend}
      onResolveHunt={onResolveHunt} onResolveColossus={onResolveColossus} onResolvePriest={onResolvePriest} onRoleClick={onRoleClick} />;
  }
}
