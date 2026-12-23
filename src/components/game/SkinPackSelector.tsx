import { useEffect, useId, useState } from "react";
import { Shirt } from "lucide-react";
import {
  SKIN_PACK_ORDER,
  getSkinPackIcon,
  getSkinPackLabel,
  type SkinPackId,
} from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import { coerceLanguage, getTranslation, type Language } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function getPreferredLanguage(): Language {
  if (typeof window === "undefined") return "pt";
  const stored = window.localStorage.getItem("preferred_language");
  return coerceLanguage(stored);
}

export function SkinPackSelectButton({
  language: providedLanguage,
  className,
  contentAlign = "end",
  showLabel = false,
}: {
  language?: Language;
  className?: string;
  contentAlign?: "start" | "center" | "end";
  showLabel?: boolean;
}) {
  const { skinPackId, setSkinPackId, seasonalEnabled = true, flexibleEnabled = true, setSeasonalEnabled, setFlexibleEnabled } = useSkinPack();
  const controlId = useId();
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(() => getPreferredLanguage());
  const language = providedLanguage ?? preferredLanguage;
  const copy = getTranslation(language).ui.skinPacks;
  const label = getSkinPackLabel(skinPackId, language);
  const selectorLabel = `${getTranslation(language).ui.skinPacks.selector}: ${label}`;

  useEffect(() => {
    if (providedLanguage) return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key === "preferred_language") setPreferredLanguage(getPreferredLanguage());
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [providedLanguage]);

  return (
    <>
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" className={cn("flex h-10 min-w-10 shrink-0 items-center justify-center gap-1 rounded-md border border-border bg-secondary px-2 text-muted-foreground hover:text-foreground", className)} aria-label={selectorLabel} title={selectorLabel}>
            <Shirt aria-hidden="true" className="h-4 w-4 text-amber-300" />
            {showLabel && <span>{getTranslation(language).ui.home.skins}</span>}
          </button>
        </PopoverTrigger>
        <PopoverContent data-skin-preferences align={contentAlign} collisionPadding={8} className="w-56 max-w-[calc(100vw-1rem)] space-y-2 bg-card p-3 text-card-foreground">
          <label htmlFor={controlId} className="block text-sm font-medium">{copy.selector}</label>
          <Select value={skinPackId} onValueChange={value => setSkinPackId(value as SkinPackId)}>
            <SelectTrigger id={controlId} className="h-auto min-h-10 gap-2 px-2 py-1.5 focus:ring-0 focus:ring-offset-0 focus-visible:ring-2 focus-visible:ring-offset-2 [&>span]:line-clamp-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent collisionPadding={8}>
              {SKIN_PACK_ORDER.map(id => (
                <SelectItem key={id} value={id}>
                  <span className="flex items-center gap-2">
                    <img src={getSkinPackIcon(id)} alt="" className="h-7 w-7 shrink-0 rounded object-cover" />
                    <span>{getSkinPackLabel(id, language)}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="grid">
            <label htmlFor={controlId + "-seasonal"} className="flex min-h-8 cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm leading-tight hover:bg-muted">
              <Checkbox id={controlId + "-seasonal"} checked={seasonalEnabled} onCheckedChange={checked => setSeasonalEnabled?.(checked === true)} />
              {copy.seasonalToggle}
            </label>
            <label htmlFor={controlId + "-flexible"} className="flex min-h-8 cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm leading-tight hover:bg-muted">
              <Checkbox id={controlId + "-flexible"} checked={flexibleEnabled} onCheckedChange={checked => setFlexibleEnabled?.(checked === true)} />
              {copy.flexibleToggle}
            </label>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
