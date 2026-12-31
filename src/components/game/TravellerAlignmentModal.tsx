import { useEffect, useMemo, useRef, useState } from "react";
import { circleLayout } from "@/lib/circleLayout";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GameModal } from "@/components/game/GameModal";
import type { RoleId } from "@/lib/roles";
import { getRoleLabel, getTranslation, type Language } from "@/lib/i18n";
import type { TravellerAlignment } from "@/lib/travellers";
import { resolveRoleImage } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import werewolfIcon from "@/assets/display/icons/werewolf.webp";
import evilBeingIcon from "@/assets/display/icons/evil_being.webp";
import villagerIcon from "@/assets/display/icons/villager.webp";

type AlignmentPlayer = {
  id: string;
  name: string;
  isWerewolf: boolean;
  isAlive?: boolean;
};

export function TravellerAlignmentModal({
  open,
  language,
  alignment,
  roleId,
  players,
  gmMirror = false,
  onAcknowledge,
}: {
  open: boolean;
  language: Language;
  alignment: TravellerAlignment;
  roleId: RoleId;
  players: AlignmentPlayer[];
  gmMirror?: boolean;
  onAcknowledge: () => void;
}) {
  const copy = getTranslation(language).ui.travellers;
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const evil = alignment === "evil";
  const roleImage = resolveRoleImage(roleId, {
    skinPackId, seasonalEnabled, flexibleEnabled,
    flexible: { effects: evil ? ["evil_being"] : [] },
  }).src;
  const total = Math.max(players.length, 1);
  const containerRef = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState<number>();
  useEffect(() => {
    if (!open || !evil) return;
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const nextWidth = container.clientWidth;
      if (nextWidth > 0) setAvailableWidth(previous => previous === nextWidth ? previous : nextWidth);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    measure();
    return () => observer.disconnect();
  }, [open, evil]);
  const layout = useMemo(
    () => circleLayout(total, true, availableWidth ?? 300, { width: 68, height: 64 }),
    [total, availableWidth],
  );
  const inset = layout.width / 2 - layout.radiusX;

  return <GameModal
    open={open}
    onClose={onAcknowledge}
    title={evil ? copy.revealEvilTitle : copy.revealVillagerTitle}
    subtitle={evil ? copy.revealEvilBody : copy.revealVillagerBody}
    closeLabel={getTranslation(language).ui.actions.close}
    dismissible={false}
    showCloseButton={gmMirror}
    wide={evil}
    className={evil ? "border-destructive/70" : "border-emerald-500/60"}
    footer={!gmMirror ? <Button type="button" onClick={onAcknowledge} className="w-full font-display tracking-wider">
      {copy.understood}
    </Button> : undefined}
  >
    <div className="min-w-0 space-y-5 overflow-x-hidden text-center">
      <div className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full border-2 ${evil ? "border-destructive bg-destructive/15 text-destructive" : "border-emerald-400 bg-emerald-500/15 text-emerald-300"}`}>
        <img
          src={evil ? evilBeingIcon : villagerIcon}
          alt={evil ? copy.alignmentEvil : copy.alignmentVillager}
          className="h-14 w-14 object-contain"
        />
      </div>
      <div className="flex items-center justify-center gap-3 rounded-lg border border-border/60 bg-background/40 p-3">
        <img data-testid="traveller-role-card" src={roleImage} alt="" className="h-12 w-12 rounded-md" />
        <div className="text-left">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">{copy.publicRole}</p>
          <p className="font-display text-lg">{getRoleLabel(roleId, language)}</p>
        </div>
      </div>
      {evil && <div className="space-y-3">
        <p className="font-display text-sm text-destructive">{copy.revealWerewolves}</p>
        <div ref={containerRef} className="w-full min-w-0 overflow-hidden">
          <div data-traveller-werewolf-circle className="relative mx-auto max-w-full" style={{ width: layout.width, height: layout.height }}>
            {players.map((player, index) => {
              const angle = layout.angle(index);
              const x = `calc(50% + ${layout.offsetX(index) / layout.radiusX} * max(0px, 50% - ${inset}px))`;
              const y = layout.radiusY * Math.sin(angle) + layout.height / 2;
              return <div key={player.id} data-traveller-circle-player={player.id} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: x, top: y }}>
                <span className={`relative flex h-11 w-11 items-center justify-center rounded-full border-2 ${player.isWerewolf ? "border-destructive bg-destructive/25 shadow-[0_0_14px_hsl(var(--destructive)/0.55)]" : "border-border/50 bg-card"} ${player.isAlive === false ? "opacity-50 grayscale" : ""}`}>
                  {player.isWerewolf
                    ? <img src={werewolfIcon} alt="" className="h-8 w-8 rounded-full" />
                    : <span className="font-display text-xs font-bold">{player.name.charAt(0).toUpperCase()}</span>}
                  {player.isAlive === false && <X className="absolute h-7 w-7 text-muted-foreground" strokeWidth={3} />}
                </span>
                <span className={`mt-1 max-w-[76px] truncate text-[10px] leading-tight ${player.isWerewolf ? "font-semibold text-destructive" : "text-muted-foreground"}`}>{player.name}</span>
              </div>;
            })}
          </div>
        </div>
      </div>}
    </div>
  </GameModal>;
}
