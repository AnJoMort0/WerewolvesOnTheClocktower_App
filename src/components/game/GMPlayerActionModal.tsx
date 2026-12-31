import { GameModal } from "./GameModal";
import { PhoneActionScreen } from "./PhoneActionScreen";
import { ActionSelectionPrompt } from "./ActionSelectionPrompt";
import { RoleCardPicker } from "./RoleCardPicker";
import { format, getTranslation, t, type Language } from "@/lib/i18n";
import type { PlayerActionMirror } from "@/hooks/usePlayerActionMirrors";
import type { PhoneView } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { Crosshair, RotateCcw, Waypoints } from "lucide-react";
import assassinateIcon from "@/assets/display/icons/assassinate.webp";
import ghostResurrectIcon from "@/assets/display/icons/ghost_resurrect.webp";
import webbedIcon from "@/assets/display/icons/webbed.webp";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { getRoleLabel } from "@/lib/i18n";
import { ALL_ROLE_IDS, BEGINNER_ROLE_SET, ROLES, TRAVELLER_ROLES, type RoleId } from "@/lib/roles";
import { ROLE_DISPLAY_ORDER } from "@/lib/rolePresentation";

const ORDERED_ROLE_IDS = [
  ...ROLE_DISPLAY_ORDER,
  ...ALL_ROLE_IDS.filter((id) => !ROLE_DISPLAY_ORDER.includes(id)),
];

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
  const [character, setCharacter] = useState<RoleId | null>(null);
  const archangel = mode.kind === "t09-resurrect";
  const resurrect = mode.kind === "v18-resurrect" || archangel, web = mode.kind === "v23-web";
  const title = t(resurrect ? "resurrectionMode" : web ? "webMode" : "assassinationMode", language);
  const archangelRoles = useMemo(() => ORDERED_ROLE_IDS.filter((id) => (
    !TRAVELLER_ROLES.includes(id)
    && (!beginnerMode || BEGINNER_ROLE_SET.has(id))
    && ((advancedEnabled ?? true) || ROLES[id].category !== "a")
  )), [beginnerMode, advancedEnabled]);
  const ui = getTranslation(language).ui;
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
    onClose={onClose} closeLabel={ui.actions.close}
    wide={archangel && !mode.completedTargetPlayerId}
    footer={archangel && !mode.completedTargetPlayerId ? (
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>{ui.actions.exit}</Button>
        <Button disabled={!character} onClick={() => character && onConfirm(character)}>
          <RotateCcw className="mr-2 h-4 w-4" />{ui.actions.confirm}
        </Button>
      </div>
    ) : undefined}>
    {mode.kind === "t11-assassinate" ? mode.completedTargetPlayerId ? <p role="status">{format(t("gmT11AssassinationComplete", language), { actor: players.find(player => player.id === mode.actorPlayerId)?.name ?? "", role: getRoleLabel("t11", language) })}</p> : <div className="space-y-4"><p>{t("doomsayerConfirm", language)}</p><Button onClick={() => onConfirm(mode.actorPlayerId)}>{ui.actions.confirm}</Button></div> : archangel ? mode.completedTargetPlayerId ? <p role="status">{getRoleLabel(mode.completedTargetPlayerId as RoleId, language)}</p> : <div className="space-y-4">
      <ActionSelectionPrompt
        instruction={ui.phoneActions.chooseCharacter}
        selection={character ? getRoleLabel(character, language) : null}
        selectionLabel={ui.phoneActions.selectedTarget}
        emptyLabel={ui.phoneActions.noCharacterSelected}
      />
      <RoleCardPicker
        roles={archangelRoles}
        selectedRoleId={character}
        onSelect={setCharacter}
        language={language}
        accent="emerald"
        gridTestId="gm-archangel-role-grid"
        sectionIdPrefix="gm-archangel"
      />
    </div> : <PhoneActionScreen key={mode.id} session={view} playerId="gm" language={language} pending={false} connected gmControlled showHeader={false}
      unframed
      appearance={{ title, icon: resurrect ? RotateCcw : web ? Waypoints : Crosshair,
        artwork: resurrect ? ghostResurrectIcon : web ? webbedIcon : assassinateIcon,
        border: resurrect ? "border-emerald-500/50 ring-emerald-500/10" : web ? "border-cyan-500/50 ring-cyan-500/10" : "border-destructive/50 ring-destructive/10",
        accent: resurrect ? "text-emerald-300" : web ? "text-cyan-300" : "text-destructive" }}
      onSend={(type, target) => { if (type === "confirm" && target) onConfirm(target); }} />}
  </GameModal>;
}
