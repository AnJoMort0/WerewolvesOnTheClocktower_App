import { useState, type ReactNode } from "react";
import { X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getRoleLabel, getTranslation, type Language } from "@/lib/i18n";
import type { PhoneView } from "@/lib/phoneActions";
import type { RoleId } from "@/lib/roles";
import { GameModal, GamePanel } from "./GameModal";
import { PhoneActionScreen } from "./PhoneActionScreen";

export type PhoneRevealSelectionProps = {
  session: PhoneView;
  language: Language;
  pending?: boolean;
  connected?: boolean;
  embedded?: boolean;
  onConfirm: (playerId: string) => void;
  onClose?: () => void;
  onReopen?: () => void;
  onReplace?: () => void;
};

export function PhoneRevealSelection({
  session, language, pending = false, connected = true, embedded = false, onConfirm, onClose, onReopen, onReplace,
  role, icon: Icon, revealedTargetId, result, showMapAfterReveal = true, selectionFeedback,
}: PhoneRevealSelectionProps & {
  role: RoleId;
  icon: LucideIcon;
  revealedTargetId?: string;
  result?: ReactNode;
  showMapAfterReveal?: boolean;
  selectionFeedback?: ReactNode;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const { actions } = getTranslation(language).ui;
  const unavailable = pending || !connected;
  const targetId = revealedTargetId ?? selected;
  const target = session.players.find((player) => player.id === targetId);
  if (session.visible === false) return onReopen ? (
    <Button variant="secondary" disabled={unavailable} onClick={onReopen}>
      <Icon className="mr-2 h-4 w-4" />{actions.reopen}
    </Button>
  ) : null;

  const footer = <div className="flex flex-col gap-2">
    {revealedTargetId && onReplace && <Button variant="outline" disabled={unavailable} onClick={onReplace}>{getTranslation(language).ui.information.replace}</Button>}
    {!revealedTargetId && <Button disabled={!target?.selectable || unavailable} onClick={() => target && onConfirm(target.id)}>
      <Icon className="mr-2 h-4 w-4" />{actions.confirm}
    </Button>}
    {onClose && <Button variant="secondary" onClick={onClose} disabled={unavailable}>
      <X className="mr-2 h-4 w-4" />{actions.close}
    </Button>}
  </div>;
  const map = (!revealedTargetId || showMapAfterReveal) && (
    <PhoneActionScreen session={session} playerId="reveal-selection" language={language}
      pending={pending} connected={connected} selectedPlayerId={targetId} showHeader={false} unframed
      readOnly={!!revealedTargetId} onSelectionChange={setSelected} onSend={() => undefined} />
  );
  const content = showMapAfterReveal ? <div className="space-y-4">{map}{result}</div> : (
    <>{map}{revealedTargetId ? result : selectionFeedback}</>
  );
  const title = getRoleLabel(role, language);
  const subtitle = revealedTargetId ? target?.name : undefined;
  return embedded ? <GamePanel title={title} subtitle={subtitle} footer={footer}>{content}</GamePanel>
    : <GameModal open onClose={onClose ?? (() => undefined)} title={title} subtitle={subtitle} closeLabel={actions.close}
      showCloseButton={false} dismissible={!!onClose && !unavailable} footer={footer}>{content}</GameModal>;
}
