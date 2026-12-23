import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getRoleLabel, getTranslation, type Language } from "@/lib/i18n";
import { isRoleId, type RoleId } from "@/lib/roles";
import { getRulebookSkinOptions, resolveRulebookRoleImage, type RulebookSkinPreviewValue } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";

type SkinPreviewTarget = {
  roleId: RoleId;
  mount: HTMLElement;
  images: HTMLImageElement[];
};

function RoleSkinSelect({ roleId, language, value, onChange }: {
  roleId: RoleId;
  language: Language;
  value: RulebookSkinPreviewValue;
  onChange: (value: RulebookSkinPreviewValue) => void;
}) {
  const [open, setOpen] = useState(false);
  const label = getTranslation(language).ui.rulebookUi.skinPreviewLabel;
  const options = getRulebookSkinOptions(roleId, language);
  const selected = options.find(option => option.value === value);

  return <>
    <span>{label}</span>
    <Select open={open} onOpenChange={setOpen} value={value} onValueChange={next => onChange(next as RulebookSkinPreviewValue)}>
      <SelectTrigger
        aria-label={`${label} · ${getRoleLabel(roleId, language)}`}
        className="h-auto min-h-9 min-w-0 gap-1 px-1.5 py-1 text-left font-body text-xs font-normal text-foreground focus:ring-0 focus:ring-offset-0 focus-visible:ring-2 focus-visible:ring-offset-2 [&>span]:line-clamp-none [&>span]:min-w-0 [&>span]:break-words [&>svg]:shrink-0"
      >
        <SelectValue>{selected?.label}</SelectValue>
      </SelectTrigger>
      {open && <SelectContent align="start" collisionPadding={8} className="min-w-48 max-w-[calc(100vw-1rem)] max-h-[min(24rem,var(--radix-select-content-available-height))]">
        {options.map(option => (
          <SelectItem key={option.value} value={option.value} data-skin-value={option.value}>{option.label}</SelectItem>
        ))}
      </SelectContent>}
    </Select>
  </>;
}

/** Mount shared React selectors in the generated rulebook without replacing its prose or lore. */
export function RulebookSkinPreviews({ container, contentKey, language }: {
  container: HTMLElement;
  contentKey: string;
  language: Language;
}) {
  const { skinPackId, seasonalEnabled, flexibleEnabled } = useSkinPack();
  const [targets, setTargets] = useState<SkinPreviewTarget[]>([]);
  const [overrides, setOverrides] = useState<Partial<Record<RoleId, RulebookSkinPreviewValue>>>({});

  useLayoutEffect(() => {
    setTargets(Array.from(container.querySelectorAll<HTMLElement>("[data-rulebook-skin-select]")).flatMap(mount => {
      const roleId = mount.dataset.rulebookSkinSelect;
      if (!isRoleId(roleId)) return [];
      const images = Array.from(container.querySelectorAll<HTMLImageElement>(
        `[data-rulebook-role-image="${roleId}"],[data-rulebook-index-image="${roleId}"]`,
      ));
      return [{ roleId, mount, images }];
    }));
  }, [container, contentKey]);

  useLayoutEffect(() => {
    for (const { roleId, images } of targets) {
      const src = resolveRulebookRoleImage(roleId, skinPackId, overrides[roleId] ?? "device", { seasonalEnabled, flexibleEnabled }).src;
      for (const image of images) if (image.getAttribute("src") !== src) image.setAttribute("src", src);
    }
  }, [targets, overrides, skinPackId, seasonalEnabled, flexibleEnabled]);

  return targets.map(({ roleId, mount }) => createPortal(
    <RoleSkinSelect roleId={roleId} language={language} value={overrides[roleId] ?? "device"}
      onChange={value => setOverrides(previous => ({ ...previous, [roleId]: value }))} />,
    mount,
    roleId,
  ));
}
