import { Button } from "@/components/ui/button";
import { GameModal } from "./GameModal";
import { PhoneActionScreen } from "./PhoneActionScreen";
import { ActionSelectionPrompt } from "./ActionSelectionPrompt";
import { format, getTranslation, type Language } from "@/lib/i18n";
import { getHuntConsensus, getPriestConsensus, type PhoneCommand, type PhoneSession, type PhoneView } from "@/lib/phoneActions";
import { getPhoneActionTitle } from "@/lib/phoneActionPresentation";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import type { RoleId } from "@/lib/roles";
import { usePhoneSelection } from "@/hooks/usePhoneSelection";

/** The GM uses the same targets and controls as the phone, with approval authority. */
export function GMPhoneActionModal({ session, view, language, onClose, onSend, onResolveHunt, onResolveColossus, onResolvePriest, onRoleClick }: {
  session: PhoneSession;
  view: PhoneView;
  language: Language;
  onClose: () => void;
  onSend: (type: PhoneCommand["type"], targetPlayerId?: string, targetPlayerIds?: string[]) => void;
  onResolveHunt: (sessionId: string, targetPlayerId: string, accepted: boolean) => void;
  onResolveColossus: (sessionId: string, targetPlayerId: string, accepted: boolean) => void;
  onResolvePriest: (sessionId: string, targetPlayerId: string, accepted: boolean) => void;
  onRoleClick?: (roleId: RoleId) => void;
}) {
  const draftSelection = usePhoneSelection(session.id);
  const translation = getTranslation(language);
  const text = translation.ui.phoneActions;
  const consensus = getHuntConsensus(session) ?? getPriestConsensus(session);
  const sharedPriest = session.mode === PHONE_MODE.PRIEST_CONFESSION && session.participantIds.length > 1;
  const proposal = session.pendingTargetPlayerId ?? consensus;
  const name = (id: string | null) => view.players.find((player) => player.id === id)?.name ?? translation.ui.unknown;
  const title = getPhoneActionTitle(session.mode, translation);
  const requiresApproval = session.mode === PHONE_MODE.WEREWOLF_HUNT || session.mode === PHONE_MODE.COLOSSUS_RETALIATION
    || session.mode === PHONE_MODE.PRIEST_CONFESSION;
  const proposalText = session.mode === PHONE_MODE.WEREWOLF_HUNT
    ? session.sourcePlayerId ? text.soloHuntRequest : text.huntRequest
    : session.mode === PHONE_MODE.COLOSSUS_RETALIATION
    ? text.soloHuntRequest
    : text.priestRequest;
  const approvalPending = !!proposal && requiresApproval && !session.completed && !session.approvalResult;
  const subtitle = approvalPending ? undefined : proposal ? format(text.selection, { actor: name(session.sourcePlayerId), target: name(proposal) })
    : session.priestReveal ? format(text.selection, { actor: name(session.sourcePlayerId), target: name(session.priestReveal.targetPlayerId) })
    : session.mode === PHONE_MODE.WEREWOLF_HUNT || sharedPriest ? text.huntVotes
    : session.mode === PHONE_MODE.COLOSSUS_RETALIATION ? text.colossusInstructions : undefined;
  const resolve = (accepted: boolean) => {
    if (!proposal) return;
    if (session.mode === PHONE_MODE.COLOSSUS_RETALIATION) onResolveColossus(session.id, proposal, accepted);
    else if (session.mode === PHONE_MODE.PRIEST_CONFESSION) onResolvePriest(session.id, proposal, accepted);
    else onResolveHunt(session.id, proposal, accepted);
  };
  return <GameModal open onClose={onClose} title={title} subtitle={subtitle}
    closeLabel={translation.ui.actions.close} dismissible={false} showCloseButton
    footer={approvalPending ? <div className="flex flex-wrap justify-end gap-2">
      <Button variant="secondary" onClick={() => resolve(false)}>{translation.ui.actions.deny}</Button>
      <Button variant="destructive" onClick={() => resolve(true)}>{translation.ui.actions.accept}</Button>
    </div> : undefined}>
    {approvalPending && <ActionSelectionPrompt
      instruction={format(proposalText, { actor: name(session.sourcePlayerId), target: name(proposal) })}
      selection={name(proposal)} selectionLabel={text.selectedTarget} emptyLabel={text.noTargetSelected} />}
    <PhoneActionScreen session={view} playerId="gm" language={language} draftSelection={draftSelection}
      pending={false} connected gmControlled showHeader={false} showSelectionStatus={false} unframed onSend={onSend} onRoleClick={onRoleClick} />
    {session.resolvedTargetPlayerIds?.length ? <p className="mt-3 text-sm" data-resolved-victims>
      {text.resolvedTarget} · {session.resolvedTargetPlayerIds.map(id => name(id)).join(", ")}
    </p> : null}
    {(session.mode === PHONE_MODE.WEREWOLF_HUNT || sharedPriest) && <ul className="mt-3 space-y-1 text-sm">
      {session.participantIds.map((id) => <li key={id} className="flex justify-between gap-4">
        <span>{name(id)}</span>
        <span className="text-muted-foreground">{session.votes[id] ? name(session.votes[id]) : "—"}</span>
      </li>)}
    </ul>}
  </GameModal>;
}
