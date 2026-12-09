import { createPortal } from "react-dom";
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { Shirt, X } from "lucide-react";
import {
  SKIN_PACK_ORDER,
  getActiveSeasonalEvents,
  getSkinPackIcon,
  getSkinPackLabel,
  hasActiveSeasonalSkins,
  type SkinPackId,
} from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import { coerceLanguage, getTranslation, type Language } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";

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
  const { skinPackId, setSkinPackId } = useSkinPack();
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(() => getPreferredLanguage());
  const language = providedLanguage ?? preferredLanguage;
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
      <Select value={skinPackId} onValueChange={(value) => setSkinPackId(value as SkinPackId)}>
        <SelectTrigger
          className={cn(
            "h-10 w-10 shrink-0 justify-center gap-1 rounded-md border-border bg-secondary px-0 text-muted-foreground shadow-sm hover:text-foreground [&>span]:flex [&>span]:items-center [&>span]:justify-center [&>svg:last-child]:h-3.5 [&>svg:last-child]:w-3.5",
            className,
          )}
          aria-label={selectorLabel}
          title={selectorLabel}
        >
          <Shirt className="h-4 w-4 text-amber-300" />
          {showLabel && <span>{getTranslation(language).ui.home.skins}</span>}
        </SelectTrigger>
        <SelectContent align={contentAlign} className="min-w-[15rem]">
          {SKIN_PACK_ORDER.map((id) => (
            <SelectItem key={id} value={id}>
              <div className="flex items-center gap-2">
                <img src={getSkinPackIcon(id)} alt="" className="h-7 w-7 rounded object-cover" />
                <span>{getSkinPackLabel(id, language)}</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}

export function SkinPackSeasonalNotice({ language, skinPackId, variant = "floating" }: {
  language: Language;
  skinPackId: SkinPackId;
  variant?: "floating" | "inline";
}) {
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

  if (skinPackId !== "seasonal" || activeSeasonalEvents.length === 0 || !hasActiveSeasonalSkins() || dismissed) {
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
