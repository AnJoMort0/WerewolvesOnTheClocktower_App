import { Check, Move, UserPlus, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { GameModal } from "@/components/game/GameModal";
import { RoleSelector } from "@/components/game/RoleSelector";
import type { RoleId } from "@/lib/roles";
import { format, getRoleLabel, getTranslation, type Language } from "@/lib/i18n";
import type { TravellerAlignment } from "@/lib/travellers";
import { resolveRoleImage } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";

export type TravellerControlPlayer = {
  id: string;
  name: string;
  traveller_role: string | null;
  traveller_alignment: string | null;
};

export function TravellerInviteModal({ open, onClose, joinUrl, language }: {
  open: boolean;
  onClose: () => void;
  joinUrl: string;
  language: Language;
}) {
  const ui = getTranslation(language).ui;
  const copy = ui.travellers;
  return <GameModal open={open} onClose={onClose} title={copy.qrTitle} subtitle={copy.qrDescription} closeLabel={ui.actions.close}>
    <div className="flex flex-col items-center gap-4 py-3">
      <div className="rounded-xl bg-parchment p-4 shadow-lg">
        <QRCodeSVG value={joinUrl} size={280} bgColor="hsl(40, 30%, 85%)" fgColor="hsl(30, 10%, 8%)" />
      </div>
      <p className="break-all text-center text-xs text-muted-foreground">{joinUrl}</p>
    </div>
  </GameModal>;
}

export function TravellerRequestPanel({ player, language, onAccept, onDeny }: {
  player: TravellerControlPlayer;
  language: Language;
  onAccept: () => void;
  onDeny: () => void;
}) {
  const ui = getTranslation(language).ui;
  const copy = ui.travellers;
  return <aside className="fixed right-4 top-4 z-[70] w-[calc(100vw-2rem)] max-w-sm rounded-xl border border-gold/60 bg-card p-4 shadow-2xl paper-texture">
    <div className="flex items-start gap-3">
      <UserPlus className="mt-0.5 h-6 w-6 shrink-0 text-gold" />
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-lg text-gold">{copy.requestTitle}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{format(copy.requestDescription, { name: player.name })}</p>
      </div>
    </div>
    <div className="mt-4 grid grid-cols-2 gap-2">
      <Button type="button" variant="secondary" onClick={onDeny}><X className="mr-2 h-4 w-4" />{ui.actions.deny}</Button>
      <Button type="button" onClick={onAccept}><Check className="mr-2 h-4 w-4" />{ui.actions.accept}</Button>
    </div>
  </aside>;
}

export function TravellerAssignmentCard({ beginnerControl, player, roleId, alignment, language, onRoleChange, onAlignmentChange, onConfirm, pending = false }: {
  player: TravellerControlPlayer;
  roleId: RoleId;
  alignment: TravellerAlignment;
  language: Language;
  beginnerControl?: React.ReactNode;
  onRoleChange: (roleId: RoleId) => void;
  onAlignmentChange: (alignment: TravellerAlignment) => void;
  onConfirm: () => void;
  pending?: boolean;
}) {
  const ui = getTranslation(language).ui;
  const copy = ui.travellers;
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const roleImage = resolveRoleImage(roleId, {
    skinPackId, seasonalEnabled, flexibleEnabled,
    flexible: { effects: alignment === "evil" ? ["evil_being"] : [] },
  }).src;
  return <section className="space-y-3 rounded-lg border border-gold/50 bg-gold/5 p-3">
    <div className="flex items-center gap-3">
      <img src={roleImage} alt="" className="h-12 w-12 rounded-md" />
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-display text-gold">{player.name}</h3>
        <p className={`text-xs font-semibold ${alignment === "evil" ? "text-destructive" : "text-emerald-300"}`}>
          {alignment === "evil" ? copy.alignmentEvil : copy.alignmentVillager}
        </p>
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      {beginnerControl}
      <div className="min-w-0 flex-1"><RoleSelector value={roleId} onChange={onRoleChange} travellerOnly disabled={pending} /></div>
    </div>
    <fieldset disabled={pending} className="space-y-2">
      <legend className="text-xs text-muted-foreground">{copy.chooseAlignment}</legend>
      <div className="flex flex-wrap gap-2">
        {(["villager", "evil"] as const).map(value => <Button key={value} type="button" size="sm" disabled={pending}
          variant={alignment === value ? "default" : "outline"} aria-pressed={alignment === value}
          onClick={() => onAlignmentChange(value)}>{value === "evil" ? copy.alignmentEvil : copy.alignmentVillager}</Button>)}
      </div>
    </fieldset>
    <Button type="button" disabled={pending} className="w-full font-display" onClick={onConfirm}>
      {ui.actions.confirm}
    </Button>
  </section>;
}

export function TravellerPlacementToken({ player, roleId, alignment, language }: {
  player: TravellerControlPlayer;
  roleId: RoleId;
  alignment: TravellerAlignment;
  language: Language;
}) {
  const copy = getTranslation(language).ui.travellers;
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const roleImage = resolveRoleImage(roleId, {
    skinPackId, seasonalEnabled, flexibleEnabled,
    flexible: { effects: alignment === "evil" ? ["evil_being"] : [] },
  }).src;
  return <div className="flex max-w-44 flex-col items-center gap-2 rounded-xl border border-dashed border-gold bg-card/95 p-3 text-center shadow-xl">
    <p className="text-[10px] text-muted-foreground">{copy.placeInstruction}</p>
    <div
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData("playerId", player.id);
        event.dataTransfer.effectAllowed = "move";
      }}
      className="cursor-grab rounded-full border-2 border-gold bg-gold/10 p-1 shadow-[0_0_16px_rgba(234,179,8,0.35)] active:cursor-grabbing"
      title={`${player.name} — ${getRoleLabel(roleId, language)}`}
    >
      <img src={roleImage} alt="" className="h-14 w-14 rounded-full" />
    </div>
    <p className="max-w-full truncate font-display text-sm text-gold">{player.name}</p>
    <Move className="h-4 w-4 text-gold" />
  </div>;
}
