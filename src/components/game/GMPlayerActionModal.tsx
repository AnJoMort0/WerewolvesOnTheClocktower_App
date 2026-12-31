import { GameModal } from "./GameModal";
import { PhoneActionScreen } from "./PhoneActionScreen";
import { format, getTranslation, t, type Language } from "@/lib/i18n";
import type { PlayerActionMirror } from "@/hooks/usePlayerActionMirrors";
import type { PhoneView } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { Crosshair, RotateCcw, Waypoints } from "lucide-react";
import assassinateIcon from "@/assets/display/icons/assassinate.webp";
import ghostResurrectIcon from "@/assets/display/icons/ghost_resurrect.webp";
import webbedIcon from "@/assets/display/icons/webbed.webp";
import { useState } from "react";
import { RoleSelector } from "./RoleSelector";
import { Button } from "@/components/ui/button";
import { getRoleLabel } from "@/lib/i18n";
import type { RoleId } from "@/lib/roles";

export type GMPlayerActionModalMode = PlayerActionMirror & { completedTargetPlayerId?: string };

export function GMPlayerActionModal({ mode, players, language, onClose, onConfirm, advancedEnabled, beginnerMode }: {
  mode: GMPlayerActionModalMode;
  players: Array<{ id: string; name: string; seat_position: number | null; dead: boolean }>;
  language: Language;
  onClose: () => void;
  onConfirm: (targetPlayerId: string) => void;
  advancedEnabled?: boolean;
  beginnerMode?: boolean;
}) {
  const [character, setCharacter] = useState<RoleId>("v01");
  const archangel = mode.kind === "t09-resurrect";
  const resurrect = mode.kind === "v18-resurrect" || archangel, web = mode.kind === "v23-web";
  const title = t(resurrect ? "resurrectionMode" : web ? "webMode" : "assassinationMode", language);
  const view: PhoneView = {
    id: mode.id,
    mode: resurrect || web ? PHONE_MODE.EVIL_WITCH_POISON : PHONE_MODE.HUNTER_ASSASSINATION,
    sourcePlayerId: mode.actorPlayerId,
    participantIds: [mode.actorPlayerId],
    votes: {},
    pendingTargetPlayerId: mode.completedTargetPlayerId,
    completed: !!mode.completedTargetPlayerId,
    players: players.map((player) => ({ ...player, redX: false, marker: null,
      selectable: resurrect ? player.dead : !player.dead && (web || player.id !== mode.actorPlayerId) })),
  };
  return <GameModal open title={title} subtitle={players.find((player) => player.id === mode.actorPlayerId)?.name}
    onClose={onClose} closeLabel={getTranslation(language).ui.actions.close}>
    {mode.kind === "t11-assassinate" ? mode.completedTargetPlayerId ? <p role="status">{format(t("gmT11AssassinationComplete", language), { actor: players.find(player => player.id === mode.actorPlayerId)?.name ?? "", role: getRoleLabel("t11", language) })}</p> : <div className="space-y-4"><p>{t("doomsayerConfirm", language)}</p><Button onClick={() => onConfirm(mode.actorPlayerId)}>{getTranslation(language).ui.actions.confirm}</Button></div> : archangel ? mode.completedTargetPlayerId ? <p role="status">{getRoleLabel(mode.completedTargetPlayerId as RoleId, language)}</p> : <div className="space-y-4">
      <p>{getTranslation(language).ui.phoneActions.chooseCharacter}</p>
      <RoleSelector value={character} onChange={setCharacter} advancedEnabled={advancedEnabled} beginnerMode={beginnerMode} />
      <Button onClick={() => onConfirm(character)}>{getTranslation(language).ui.actions.confirm}</Button>
    </div> : <PhoneActionScreen key={mode.id} session={view} playerId="gm" language={language} pending={false} connected gmControlled showHeader={false}
      unframed
      appearance={{ title, icon: resurrect ? RotateCcw : web ? Waypoints : Crosshair,
        artwork: resurrect ? ghostResurrectIcon : web ? webbedIcon : assassinateIcon,
        border: resurrect ? "border-emerald-500/50 ring-emerald-500/10" : web ? "border-cyan-500/50 ring-cyan-500/10" : "border-destructive/50 ring-destructive/10",
        accent: resurrect ? "text-emerald-300" : web ? "text-cyan-300" : "text-destructive" }}
      onSend={(type, target) => { if (type === "confirm" && target) onConfirm(target); }} />}
  </GameModal>;
}
