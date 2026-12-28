import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { GameModal } from "./GameModal";
import { PhoneActionScreen } from "./PhoneActionScreen";
import { getRoleLabel, getTranslation, type Language } from "@/lib/i18n";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import type { PhoneView } from "@/lib/phoneActions";
import type { JesterExecution } from "@/lib/jester";

/** Physical execution participants, entered only by the GM. */
export function JesterExecutionModal({ execution, players, language, onClose, onSave }: {
  execution: JesterExecution;
  players: { id: string; name: string; seat_position: number | null }[];
  language: Language;
  onClose: () => void;
  onSave: (voters: string[], accuserId: string | null) => Promise<boolean>;
}) {
  const text = getTranslation(language).ui;
  const [voters, setVoters] = useState(execution.voters);
  const [accuser, setAccuser] = useState(execution.accuserId ?? "");
  const [saving, setSaving] = useState(false);
  const accuserInput = useId();
  const session: PhoneView = { id: execution.deathId, mode: PHONE_MODE.JESTER_ASSASSINATION,
    participantIds: [execution.playerId], sourcePlayerId: execution.playerId, votes: {},
    targetCount: players.length, minTargetCount: 0,
    players: players.filter(p => p.seat_position !== null).map(p => ({ ...p, dead: false, redX: false, marker: null, selectable: p.id !== execution.playerId })) };
  const submit = async () => {
    setSaving(true);
    try { if (await onSave(voters, accuser || null)) onClose(); }
    finally { setSaving(false); }
  };
  return <GameModal open onClose={onClose} title={`${getRoleLabel("m09", language)} · ${text.jesterVoters}`}
    subtitle={players.find(p => p.id === execution.playerId)?.name} closeLabel={text.actions.close} dismissible={!saving}
    footer={<Button type="button" disabled={saving} onClick={() => void submit()}>{text.actions.confirm}</Button>}>
    <fieldset disabled={saving} className="space-y-3">
      <legend className="text-sm">{text.jesterVoters}</legend>
      <PhoneActionScreen session={session} playerId="gm" language={language} pending={saving} connected
        gmControlled unframed showHeader={false} showControls={false} selectionInstruction={text.jesterVoters} onSend={() => undefined}
        draftSelection={{ selectedId: null, setSelectedId: () => undefined, selectedIds: voters, setSelectedIds: setVoters }} />
      <label htmlFor={accuserInput} className="block text-sm">{text.jesterAccuser}</label>
      <select id={accuserInput} value={accuser} onChange={event => setAccuser(event.target.value)}
        className="min-h-12 w-full rounded-md border border-input bg-background px-3 text-base">
        <option value="">{text.jesterNoAccuser}</option>
        {players.filter(p => p.id !== execution.playerId && p.seat_position !== null).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </fieldset>
  </GameModal>;
}
