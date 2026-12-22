import { createPortal } from "react-dom";
import { useEffect, useId, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { Shirt, X } from "lucide-react";
import {
  SKIN_PACK_ORDER,
  getActiveSeasonalEvents,
  getSkinPackLabel,
  hasActiveSeasonalSkins,
  type SkinPackId,
} from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import { coerceLanguage, getTranslation, type Language } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function getPreferredLanguage(): Language {
  if (typeof window === "undefined") return "pt";
  const stored = window.localStorage.getItem("preferred_language");
  return coerceLanguage(stored);
}

function getNoticeScope(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length >= 2 && ["gm", "host", "play", "display"].includes(segments[0])) {
    return `${segments[0]}:${segments[1]}`;
  }
  return "global";
}

export function SkinPackSelectButton({
  language: providedLanguage,
  className,
  contentAlign = "end",
  showLabel = false,
  showSeasonalNotice = false,
}: {
  language?: Language;
  className?: string;
  contentAlign?: "start" | "center" | "end";
  showLabel?: boolean;
  showSeasonalNotice?: boolean;
}) {
  const { skinPackId, setSkinPackId, seasonalEnabled = true, flexibleEnabled = true, setSeasonalEnabled, setFlexibleEnabled } = useSkinPack();
  const controlId = useId();
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(() => getPreferredLanguage());
  const language = providedLanguage ?? preferredLanguage;
  const copy = getTranslation(language).ui.skinPacks;
  const label = getSkinPackLabel(skinPackId, language);
  const selectorLabel = `${getTranslation(language).ui.skinPacks.notice.selector}: ${label}`;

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
      {showSeasonalNotice && <SkinPackSeasonalNotice language={language} skinPackId={skinPackId} />}
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" className={cn("flex h-10 min-w-10 shrink-0 items-center justify-center gap-1 rounded-md border border-border bg-secondary px-2 text-muted-foreground hover:text-foreground", className)} aria-label={selectorLabel} title={selectorLabel}>
            <Shirt aria-hidden="true" className="h-4 w-4 text-amber-300" />
            {showLabel && <span>{getTranslation(language).ui.home.skins}</span>}
          </button>
        </PopoverTrigger>
        <PopoverContent align={contentAlign} className="w-64 space-y-2 bg-card text-card-foreground">
          <label htmlFor={controlId} className="block text-sm">{copy.notice.selector}</label>
          <select id={controlId} value={skinPackId} onChange={event => setSkinPackId(event.target.value as SkinPackId)} className="h-11 w-full rounded border border-border bg-background px-2">
            {SKIN_PACK_ORDER.map(id => <option key={id} value={id}>{getSkinPackLabel(id, language)}</option>)}
          </select>
          <label htmlFor={controlId + "-seasonal"} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input id={controlId + "-seasonal"} type="checkbox" checked={seasonalEnabled} onChange={event => setSeasonalEnabled?.(event.target.checked)} />{copy.seasonalToggle}
          </label>
          <label htmlFor={controlId + "-flexible"} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input id={controlId + "-flexible"} type="checkbox" checked={flexibleEnabled} onChange={event => setFlexibleEnabled?.(event.target.checked)} />{copy.flexibleToggle}
          </label>
        </PopoverContent>
      </Popover>
    </>
  );
}

export function SkinPackSeasonalNotice({ language, variant = "floating" }: {
  language: Language;
  skinPackId: SkinPackId;
  variant?: "floating" | "inline";
}) {
  const { seasonalEnabled = true } = useSkinPack();
  const location = useLocation();
  const activeSeasonalEvents = useMemo(() => getActiveSeasonalEvents(), []);
  const dismissKey = useMemo(
    () => `seasonal_skin_notice_dismissed:${getNoticeScope(location.pathname)}`,
    [location.pathname],
  );
  const [dismissed, setDismissed] = useState(() => (
    typeof window !== "undefined" && window.sessionStorage.getItem(dismissKey) === "1"
  ));

  useEffect(() => {
    setDismissed(window.sessionStorage.getItem(dismissKey) === "1");
  }, [dismissKey]);

  if (!seasonalEnabled || activeSeasonalEvents.length === 0 || !hasActiveSeasonalSkins() || dismissed) {
    return null;
  }

  const text = getTranslation(language).ui.skinPacks.notice;
  const notice = (
    <div data-seasonal-skin-notice className={cn("rounded-md border border-amber-400/70 bg-card p-3 pr-10 text-sm text-left",
      variant === "inline" ? "relative" : "fixed left-1/2 top-4 z-40 w-[min(calc(100vw-2rem),34rem)] -translate-x-1/2 shadow-xl")}>
      <div className="font-display text-sm text-amber-300">{text.title}</div>
      <p className="mt-1 leading-snug text-foreground">{text.body}</p>
      <button
        type="button"
        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
        onClick={() => {
          window.sessionStorage.setItem(dismissKey, "1");
          setDismissed(true);
        }}
        aria-label={text.dismiss}
        title={text.dismiss}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
  return variant === "inline" ? notice : createPortal(notice, document.body);
}
