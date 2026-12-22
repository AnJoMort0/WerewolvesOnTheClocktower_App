import { GameModeSelector } from "@/components/game/GameModeSelector";
import { PreferredRoles } from "@/components/game/PreferredRoles";
import { parseScriptText } from "@/lib/scriptText";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowUp, BookOpen, Copy, Images, Lock, LockOpen, Moon, RotateCcw, Shuffle, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RoleSelector } from "@/components/game/RoleSelector";
import { SkinPackSelectButton } from "@/components/game/SkinPackSelector";
import { LanguageContext, coerceLanguage, format, getRoleLabel, getToast, getTranslation, t, type Language } from "@/lib/i18n";
import { copyText } from "@/lib/clipboard";
import { RULEBOOK_NIGHT_SCRIPT, type RulebookNightPhase } from "@/lib/i18n/rulebookContent";
import { assignRoles, type RoleId } from "@/lib/roles";
import { autoFixRoleSelection, getRoleSeatConflict, validateRoleSelection } from "@/lib/roleValidation";
import { getActiveSeasonalRoleIds, resolveRoleImage, type SkinPackId } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import { placeColossusLines } from "@/lib/colossus";

const MIN_PLAYERS = 8;

const phaseOrder: RulebookNightPhase[] = ["firstNight", "secondNight", "normalNight"];

function getInitialLanguage(searchLanguage: string | null): Language {
  if (searchLanguage) return coerceLanguage(searchLanguage);
  const stored = typeof window === "undefined" ? null : window.localStorage.getItem("preferred_language");
  return coerceLanguage(stored);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function rulebookUrl(roleId: RoleId, language: Language, beginnerMode = false): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/rulebook/${roleId}?lang=${language}${beginnerMode ? "&mode=beginner" : ""}`;
}

function richPayload(roleId: RoleId, language: Language, skinPackId: SkinPackId, beginnerMode = false, seasonalEnabled = true, flexibleEnabled = true): { html: string; text: string } {
  const label = getRoleLabel(roleId, language);
  const roleImage = resolveRoleImage(roleId, { skinPackId, seasonalEnabled, flexibleEnabled }).src;
  const url = rulebookUrl(roleId, language, beginnerMode);
  const copy = getTranslation(language).ui.characterGenerator;
  const text = format(copy.messageWithRulebook, { id: roleId, name: label, url });
  const prefix = copy.richMessagePrefix;
  const linkLabel = copy.rulebook;
  const html = `
    <div style="display:flex;gap:12px;align-items:center;font-family:Georgia,'Times New Roman',serif;color:#2d231f;max-width:560px;">
      <img src="${escapeHtml(roleImage)}" alt="${escapeHtml(`${roleId}.${label}`)}" style="width:92px;height:92px;object-fit:contain;border-radius:12px;border:1px solid #7d2424;background:#211d19;">
      <div style="font-size:16px;line-height:1.35;">
        ${escapeHtml(prefix)} <strong>${escapeHtml(`${roleId}.${label}`)}</strong><br>
        <a href="${escapeHtml(url)}">${escapeHtml(linkLabel)}</a>
      </div>
    </div>
  `.trim();
  return { html, text };
}

async function copyRich(html: string, text: string): Promise<"rich" | "text" | "failed"> {
  if (navigator.clipboard && window.ClipboardItem && window.isSecureContext) {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      })]);
      return "rich";
    } catch { /* Some browsers grant text writes but restrict HTML. */ }
  }

  return await copyText(text) ? "text" : "failed";
}

export default function CharacterGeneratorPage() {
  const [searchParams] = useSearchParams();
  const [language] = useState<Language>(() => getInitialLanguage(searchParams.get("lang")));
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const text = getTranslation(language).ui.characterGenerator;
  const copyFailure = getToast("errClipboard", language);
  const [preferredRoles, setPreferredRoles] = useState<RoleId[]>([]);
  const [playerCount, setPlayerCount] = useState("10");
  const [advancedEnabled, setAdvancedEnabled] = useState(false);
  const [beginnerMode, setBeginnerMode] = useState(searchParams.get("mode") === "beginner");
  const [edited, setEdited] = useState(false);
  const [roleIds, setRoleIds] = useState<RoleId[]>([]);
  const [status, setStatus] = useState(text.empty);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [phase, setPhase] = useState<RulebookNightPhase>("firstNight");
  const [completedLines, setCompletedLines] = useState<Set<string>>(new Set());
  const [colossusNightSeed, setColossusNightSeed] = useState(Math.random);
  const [lockedLines, setLockedLines] = useState<Set<string>>(new Set());

  const payloads = useMemo(() => roleIds.map((roleId) => richPayload(roleId, language, skinPackId, beginnerMode, seasonalEnabled, flexibleEnabled)), [roleIds, language, skinPackId, beginnerMode, seasonalEnabled, flexibleEnabled]);
  const warnings = useMemo(() => roleIds.length > 0 ? validateRoleSelection(roleIds, language) : [], [roleIds, language]);
  const seatConflict = roleIds.length > 0 ? getRoleSeatConflict(roleIds) : null;
  const activeRoles = useMemo(() => new Set(roleIds), [roleIds]);
  const scriptLines = useMemo(() => {
    const lines = RULEBOOK_NIGHT_SCRIPT[phase].filter((line) => {
      return line.refs.some((ref) => ref === "general" || activeRoles.has(ref));
    });
    return placeColossusLines(lines, (line) => line.id === "normal-v27", (line) => line.id === "normal-e01", colossusNightSeed, (line) => line.id,
      { getOrder: (line) => RULEBOOK_NIGHT_SCRIPT[phase].findIndex((entry) => entry.id === line.id), lastOrder: RULEBOOK_NIGHT_SCRIPT[phase].length - 1 });
  }, [activeRoles, phase, colossusNightSeed]);

  const markCopied = (key: string, label: string) => {
    setCopiedKey(key);
    setStatus(label);
    window.setTimeout(() => setCopiedKey((current) => current === key ? null : current), 1300);
  };

  const copy = async (key: string, plain: string, html?: string) => {
    if (html !== undefined) {
      const copied = await copyRich(html, plain);
      if (copied !== "failed") {
        markCopied(key, copied === "rich" ? text.copied : text.copiedFallback);
        return;
      }
    } else if (await copyText(plain)) {
      markCopied(key, text.copied);
      return;
    }
    setCopiedKey(null);
    setStatus(copyFailure);
  };

  const generate = () => {
    const count = Number(playerCount);
    if (!Number.isInteger(count) || count < MIN_PLAYERS) {
      setRoleIds([]);
      setStatus(text.invalid);
      setCompletedLines(new Set());
      setLockedLines(new Set());
      return;
    }

    if (roleIds.length && edited && !window.confirm(t("rerollConfirm", language))) return;
    setRoleIds(assignRoles(count, advancedEnabled, preferredRoles, beginnerMode, new Date(), getActiveSeasonalRoleIds(skinPackId, new Date(), seasonalEnabled)));
    setEdited(false);
    setColossusNightSeed(Math.random());
    setStatus("");
    setCompletedLines(new Set());
    setLockedLines(new Set());
  };

  const changeRole = (index: number, roleId: RoleId) => {
    setEdited(true);
    setRoleIds((current) => current.map((value, i) => i === index ? roleId : value));
  };

  const fixWarnings = () => {
    setEdited(true);
    setRoleIds((current) => autoFixRoleSelection(current));
  };

  const copyAllText = async () => {
    const plain = payloads.map((payload) => payload.text).join("\n\n");
    await copy("all-text", plain);
  };

  const copyAllRich = async () => {
    const html = `<div>${payloads.map((payload) => payload.html).join("<br><br>")}</div>`;
    const plain = payloads.map((payload) => payload.text).join("\n\n");
    await copy("all-rich", plain, html);
  };

  const toggleLine = (lineId: string, checked: boolean) => {
    setCompletedLines((current) => {
      const next = new Set(current);
      if (checked) next.add(lineId);
      else next.delete(lineId);
      return next;
    });
  };

  const toggleLockedLine = (lineId: string, checked: boolean) => {
    setLockedLines((current) => {
      const next = new Set(current);
      if (checked) next.add(lineId);
      else next.delete(lineId);
      return next;
    });
  };

  return (
    <LanguageContext.Provider value={language}>
      <main className="min-h-screen bg-background px-4 py-5 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-5">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-2">
              <Button asChild variant="secondary" size="sm">
                <Link to="/">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  {t("backHome", language)}
                </Link>
              </Button>
              <div>
                <h1 className="font-display text-3xl font-bold text-gold sm:text-4xl [overflow-wrap:anywhere]">{text.title}</h1>
                <p className="max-w-3xl text-muted-foreground">{text.subtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <SkinPackSelectButton language={language} />
              <Button asChild variant="outline" size="sm">
                <Link to={`/rulebook?lang=${language}${beginnerMode ? "&mode=beginner" : ""}`}>
                  <BookOpen className="mr-2 h-4 w-4" />
                  {t("rulebook", language)}
                </Link>
              </Button>
            </div>
          </header>

          <form noValidate onSubmit={(event) => { event.preventDefault(); generate(); }}
            className="grid items-center gap-4 border-y border-border py-4 md:grid-cols-[minmax(16rem,2fr)_3fr] md:gap-8">
            <GameModeSelector language={language} value={beginnerMode ? "beginner" : advancedEnabled ? "advanced" : "normal"}
              onChange={mode => {
                const beginner = mode === "beginner";
                if (beginner !== beginnerMode) {
                  setRoleIds([]);
                  setStatus(text.empty);
                }
                setBeginnerMode(beginner);
                setAdvancedEnabled(mode === "advanced");
              }}
            />
            <div className="min-w-0 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="character-count" className="font-display text-sm tracking-wide">{text.players}</Label>
                <Input id="character-count" type="number" inputMode="numeric" min={MIN_PLAYERS} step={1}
                  value={playerCount} onChange={event => setPlayerCount(event.target.value)}
                  className="h-10 w-24 shrink-0 bg-secondary text-center text-lg" />
              </div>
              <PreferredRoles roles={preferredRoles} onChange={setPreferredRoles} />
              <Button type="submit" className="w-full font-display tracking-wider">
                <Shuffle aria-hidden />
                {roleIds.length > 0 ? text.regenerate : text.generate}
              </Button>
            </div>
          </form>

          <section id="deal" className="flex scroll-mt-4 flex-wrap items-center justify-between gap-2">
            <p role="status" className={`text-sm ${status === text.invalid || status === copyFailure ? "text-destructive" : "text-muted-foreground"}`}>
              {status || format(text.ready, { count: roleIds.length })}
            </p>
            {roleIds.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <a href="#night-script"><Moon aria-hidden />{text.scriptTitle}</a>
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={copyAllRich}>
                  <Images className="mr-2 h-4 w-4" />
                  {copiedKey === "all-rich" ? text.copied : text.copyAllRich}
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={copyAllText}>
                  <Copy className="mr-2 h-4 w-4" />
                  {copiedKey === "all-text" ? text.copied : text.copyAllText}
                </Button>
              </div>
            )}
          </section>

          {warnings.length > 0 && (
            <section className="rounded-lg border border-destructive/40 bg-destructive/10 p-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-2">
                  <h2 className="flex items-center gap-2 font-display text-sm uppercase tracking-widest text-destructive">
                    <AlertTriangle className="h-4 w-4" />
                    {text.warnings}
                  </h2>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
                    {warnings.map((warning) => <li key={warning}>{warning}</li>)}
                  </ul>
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={fixWarnings}>
                  <Wand2 className="mr-2 h-4 w-4" />
                  {text.autoFix}
                </Button>
              </div>
              {seatConflict && (
                <div className="mt-3 space-y-2">
                  <p className="text-sm">{format(text.seatConflict, { seats: seatConflict.seats, missing: seatConflict.shortfall })}</p>
                  <div className="flex flex-wrap gap-2">
                    {seatConflict.groups.map(group => {
                      const labels = [...new Set(group)].map(role => getRoleLabel(role, language)).join(" + ");
                      return <Button key={group[0]} type="button" size="sm" variant="outline" onClick={() => {
                        setRoleIds(current => autoFixRoleSelection(current.map(role => group.includes(role) ? "l01" : role)));
                      }}>{format(text.removeGroup, { group: labels })}</Button>;
                    })}
                    <Button type="button" size="sm" variant="secondary" onClick={() => {
                      setPlayerCount(String(seatConflict.seats));
                      setRoleIds(current => autoFixRoleSelection([...current,
                        ...Array.from({ length: seatConflict.seats - current.length }, (): RoleId => "l01")]));
                    }}>{format(text.addSeats, { seats: seatConflict.seats })}</Button>
                  </div>
                </div>
              )}
            </section>
          )}

          {roleIds.length > 0 && (
            <>
              <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {roleIds.map((roleId, index) => {
                  const label = getRoleLabel(roleId, language);
                  const payload = payloads[index];
                  const keyPrefix = `${index}-${roleId}`;
                  const url = rulebookUrl(roleId, language, beginnerMode);
                  const roleImage = resolveRoleImage(roleId, { skinPackId, seasonalEnabled, flexibleEnabled }).src;

                  return (
                    <article key={`${index}-${roleId}`} className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-3">
                      <div className="flex items-center gap-3">
                        <Link
                          to={`/rulebook/${roleId}?lang=${language}${beginnerMode ? "&mode=beginner" : ""}`}
                          className="h-20 w-20 shrink-0 overflow-hidden rounded-md border border-gold/30 bg-secondary hover:border-gold"
                          title={text.rulebook}
                        >
                          <img src={roleImage} alt={label} className="h-full w-full object-contain" />
                        </Link>
                        <div className="min-w-0 flex-1 space-y-2">
                          <h3 className="font-display text-xs tracking-wider text-gold">{format(text.player, { index: index + 1 })}</h3>
                          <RoleSelector cardTitle value={roleId} onChange={(nextRole) => changeRole(index, nextRole)} advancedEnabled={advancedEnabled} beginnerMode={beginnerMode} />
                        </div>
                      </div>

                      <details className="min-w-0 text-sm">
                        <summary className="cursor-pointer py-1 text-muted-foreground hover:text-foreground">{text.previewMessage}</summary>
                        <p className="whitespace-pre-wrap border-l border-gold/30 pl-3 [overflow-wrap:anywhere]">{payload.text}</p>
                      </details>

                      <div className="mt-auto flex flex-wrap gap-2">
                        <Button asChild variant="outline" size="sm">
                          <a href={url} target="_blank" rel="noreferrer">
                            <BookOpen className="mr-2 h-4 w-4" />
                            {text.rulebook}
                          </a>
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => void copy(`${keyPrefix}-rich`, payload.text, payload.html)}
                        >
                          <Images className="mr-2 h-4 w-4" />
                          {copiedKey === `${keyPrefix}-rich` ? text.copied : text.copyRich}
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => void copy(`${keyPrefix}-text`, payload.text)}
                        >
                          <Copy className="mr-2 h-4 w-4" />
                          {copiedKey === `${keyPrefix}-text` ? text.copied : text.copyText}
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </section>

              <section id="night-script" className="mx-auto w-full max-w-4xl scroll-mt-4 space-y-3 border-t border-border pt-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 font-display text-xl text-gold"><Moon aria-hidden />{text.scriptTitle}</h2>
                  <Button asChild variant="outline" size="sm">
                    <a href="#deal"><ArrowUp aria-hidden />{text.backToCards}</a>
                  </Button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    {phaseOrder.map((phaseId) => (
                      <Button
                        key={phaseId}
                        aria-pressed={phase === phaseId}
                        type="button"
                        variant={phase === phaseId ? "default" : "secondary"}
                        size="sm"
                        onClick={() => { if (phaseId !== phase) setColossusNightSeed(Math.random()); setPhase(phaseId); }}
                      >
                        {text[phaseId]}
                      </Button>
                    ))}
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => { setCompletedLines(new Set()); setColossusNightSeed(Math.random()); }}>
                    <RotateCcw aria-hidden />
                    {text.clearScript}
                  </Button>
                </div>

                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Lock aria-hidden className="h-4 w-4 shrink-0 text-gold" />{text.lockHint}
                </p>
                {scriptLines.length === 0 ? (
                  <p className="rounded-md border border-dashed border-border p-4 text-center text-muted-foreground">
                    {text.noScriptLines}
                  </p>
                ) : (
                  <ol className="space-y-2">
                    {scriptLines.map((line) => {
                      const checked = completedLines.has(line.id);
                      const locked = lockedLines.has(line.id);
                      const lineDone = checked || locked;
                      return (
                        <li
                          key={line.id}
                          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-md border border-border/30 bg-card/50 p-3 leading-relaxed [overflow-wrap:anywhere]"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(next) => toggleLine(line.id, next === true)}
                            title={t("completeScriptLine", language)}
                            aria-label={t("completeScriptLine", language)}
                            className="mt-0.5 h-5 w-5 border-primary data-[state=checked]:bg-primary"
                          />
                          <span className={lineDone ? "text-muted-foreground line-through" : ""}>
                            {parseScriptText(line.text[language]).segments.map((segment, index) => segment.isRole ? <span key={index} className="text-blue-400">{segment.text}</span> : segment.text)}
                          </span>
                          <Button type="button" variant={locked ? "secondary" : "ghost"} size="icon"
                            aria-pressed={locked} aria-label={text.permanentScriptLine} title={text.permanentScriptLine}
                            onClick={() => toggleLockedLine(line.id, !locked)}
                            className={locked ? "h-9 w-9 text-gold" : "h-9 w-9 text-muted-foreground"}>
                            {locked ? <Lock aria-hidden /> : <LockOpen aria-hidden />}
                          </Button>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </LanguageContext.Provider>
  );
}
