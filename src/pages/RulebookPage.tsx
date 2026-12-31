import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowUp, Baby, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SkinPackSelectButton } from "@/components/game/SkinPackSelector";
import { getRulebookHtml, RULEBOOK_SUMMARY_ID, RULEBOOK_TOP_ID, isRulebookCharacterId } from "@/lib/rulebook";
import { coerceLanguage, getTranslation, t, type Language } from "@/lib/i18n";
import { useSkinPack } from "@/lib/skinPackContext";
import { RULEBOOK_TEXT } from "@/lib/i18n/rulebookContent";
import { RulebookLoreNotes } from "@/components/game/RulebookLoreNotes";
import { RulebookSkinPreviews } from "@/components/game/RulebookSkinPreviews";

function getInitialLanguage(searchLanguage: string | null): Language {
  if (searchLanguage) return coerceLanguage(searchLanguage);
  const stored = typeof window === "undefined" ? null : window.localStorage.getItem("preferred_language");
  return coerceLanguage(stored);
}

export default function RulebookPage({ standalone = false }: { standalone?: boolean }) {
  const navigate = useNavigate();
  const { roleId } = useParams<{ roleId?: string }>();
  const { hash } = useLocation();
  const [searchParams] = useSearchParams();
  const language = getInitialLanguage(searchParams.get("lang"));
  const modeSet = new Set(searchParams.getAll("mode").flatMap((value) => value.split(",")).map((value) => value.trim()).filter(Boolean));
  const beginnerMode = modeSet.has("beginner");
  const eightToElevenMode = modeSet.has("8-11");
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const [articleElement, setArticleElement] = useState<HTMLElement | null>(null);
  const html = useMemo(
    () => getRulebookHtml(language, null, { skinPackId, seasonalEnabled, flexibleEnabled, beginnerMode, eightToElevenMode }),
    [language, skinPackId, seasonalEnabled, flexibleEnabled, beginnerMode, eightToElevenMode],
  );

  useEffect(() => {
    const anchorId = hash.slice(1) || null;
    const targetId = roleId && isRulebookCharacterId(roleId) ? roleId : anchorId;
    let cancelled = false;
    let frame = 0;
    const scroll = () => {
      if (cancelled) return;
      frame = window.requestAnimationFrame(() => {
        const target = targetId ? document.getElementById(targetId) : null;
        if (target) target.scrollIntoView({ block: "start" });
        else window.scrollTo({ top: 0, behavior: "instant" });
      });
    };
    // Font loading changes the height of entries above a direct character link.
    if (targetId && targetId !== RULEBOOK_TOP_ID && document.fonts) void document.fonts.ready.then(scroll);
    else scroll();
    return () => { cancelled = true; window.cancelAnimationFrame(frame); };
  }, [hash, roleId, language, beginnerMode, eightToElevenMode]);

  const scrollUp = () => {
    const summary = document.getElementById(RULEBOOK_SUMMARY_ID);
    const summaryTop = summary ? summary.getBoundingClientRect().top + window.scrollY : 0;
    window.scrollTo({
      top: window.scrollY > summaryTop + 24 ? summaryTop : 0,
      behavior: "smooth",
    });
  };

  const switchRulebookMode = (target: "beginner" | "8-11") => {
    const nextBeginner = target === "beginner" ? !beginnerMode : beginnerMode;
    const nextEightToEleven = target === "8-11" ? !eightToElevenMode : eightToElevenMode;
    const modes = [nextBeginner ? "beginner" : null, nextEightToEleven ? "8-11" : null].filter(Boolean);
    const next = new URLSearchParams(searchParams);
    if (modes.length > 0) next.set("mode", modes.join(","));
    else next.delete("mode");
    navigate({ search: `?${next.toString()}`, hash }, { preventScrollReset: true });
  };

  const leaveRulebook = () => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate("/");
  };

  return (
    <main className="min-h-screen bg-background px-4 py-5 sm:px-6">
      {!standalone && <Button
        type="button"
        size="icon"
        variant="secondary"
        className="fixed right-4 top-4 z-20 h-10 w-10 rounded-md shadow-md"
        onClick={leaveRulebook}
        aria-label={getTranslation(language).ui.actions.close}
        title={getTranslation(language).ui.actions.close}
      >
        <X className="h-5 w-5" />
      </Button>}
      <nav aria-label={t("rulebook", language)} className={`mx-auto mb-4 flex max-w-6xl flex-wrap items-center justify-between gap-3 ${standalone ? "" : "pr-14"}`}>
        <div className="flex flex-wrap items-center gap-2">
          {!standalone && <Button asChild variant="secondary" size="sm">
            <Link to="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("backHome", language)}
            </Link>
          </Button>}
          <div className="flex flex-wrap gap-2" aria-label="Language">
            {([['en', 'English'], ['pt', 'Português'], ['fr', 'Français']] as const).map(([code, label]) => (
              <Button key={code} size="sm" variant={language === code ? "default" : "secondary"}
                aria-pressed={language === code} onClick={() => {
                  window.localStorage.setItem("preferred_language", code);
                  const next = new URLSearchParams(searchParams);
                  next.set("lang", code);
                  navigate({ search: `?${next.toString()}`, hash }, { preventScrollReset: true });
                }}>{label}</Button>
            ))}
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant={beginnerMode ? "default" : "outline"} onClick={() => switchRulebookMode("beginner")}
            aria-pressed={beginnerMode} className="min-h-11 px-3 font-display">
            <Baby aria-hidden="true" />
            {getTranslation(language).ui.beginnerMode}
          </Button>
          <Button type="button" size="sm" variant={eightToElevenMode ? "default" : "outline"} onClick={() => switchRulebookMode("8-11")}
            aria-pressed={eightToElevenMode} className="min-h-11 px-3 font-display">
            <Users aria-hidden="true" />
            {getTranslation(language).ui.eightToElevenMode}
          </Button>
          <SkinPackSelectButton language={language} className="h-11 w-11" />
        </div>
      </nav>
      <article
        ref={setArticleElement}
        lang={language}
        className="rulebook-content mx-auto max-w-6xl pb-16"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {articleElement && <RulebookLoreNotes container={articleElement} contentKey={html} language={language} />}
      {articleElement && <RulebookSkinPreviews container={articleElement} contentKey={html} language={language} />}
      <Button
        type="button"
        size="icon"
        variant="secondary"
        className="fixed bottom-4 right-4 z-20 h-10 w-10 rounded-md shadow-md"
        onClick={scrollUp}
        aria-label={RULEBOOK_TEXT.backToIndex[language]}
        title={RULEBOOK_TEXT.backToIndex[language]}
      >
        <ArrowUp className="h-5 w-5" />
      </Button>
    </main>
  );
}
