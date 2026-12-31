import {
  Compass,
  Feather,
  Footprints,
  Gavel,
  MessageSquareQuote,
  Moon,
  Scale,
  Skull,
  Sun,
} from "lucide-react";
import { getTranslation, type Language } from "@/lib/i18n";
import { RULEBOOK_TRIBUNAL_ANNOUNCEMENTS } from "@/lib/i18n/rulebookContent";
import { recentNotices, type Notice } from "@/lib/chronicle";

type SectionKey = "obituary" | "execution" | "gossip" | "registry";
type StampPhase = "night" | "day" | "tribunal" | "cycle";

const copy = {
  en: {
    title: "Village Chronicle",
    gazetteSubtitle: "Official Village Gazette",
    edition: "Edition",
    cycle: "Cycle",
    night: "Night",
    day: "Day",
    tribunal: "Tribunal",
    publish: "Publish",
    retract: "Retract",
    empty: "No recent announcements",
    dawn: "Died overnight",
    death: "Died during the day",
    "tribunal-death": "Died during Tribunal",
    execution: "Executed",
    arrival: "Arrived",
    departure: "Left the village",
    sections: {
      obituary: "Obituary",
      execution: "Public Execution",
      gossip: "Village Gossip",
      registry: "Town Registry",
    },
  },
  pt: {
    title: "Crónica da Aldeia",
    gazetteSubtitle: "Gazeta Oficial da Aldeia",
    edition: "Edição",
    cycle: "Ciclo",
    night: "Noite",
    day: "Dia",
    tribunal: "Tribunal",
    publish: "Publicar",
    retract: "Retirar",
    empty: "Sem anúncios recentes",
    dawn: "Morreu durante a noite",
    death: "Morreu durante o dia",
    "tribunal-death": "Morreu durante o Tribunal",
    execution: "Execução",
    arrival: "Chegou",
    departure: "Partiu da aldeia",
    sections: {
      obituary: "Obituário",
      execution: "Execução Pública",
      gossip: "Rumores",
      registry: "Registo da Aldeia",
    },
  },
  fr: {
    title: "Chronique du village",
    gazetteSubtitle: "Gazette Officielle du Village",
    edition: "Édition",
    cycle: "Cycle",
    night: "Nuit",
    day: "Jour",
    tribunal: "Tribunal",
    publish: "Publier",
    retract: "Retirer",
    empty: "Aucune annonce récente",
    dawn: "Décès dans la nuit",
    death: "Décès dans la journée",
    "tribunal-death": "Décès pendant le Tribunal",
    execution: "Exécution",
    arrival: "Arrivée",
    departure: "Départ du village",
    sections: {
      obituary: "Nécrologie",
      execution: "Exécution Publique",
      gossip: "Rumeurs",
      registry: "Registre du Village",
    },
  },
} as const;

const NOTICE_META: Record<Notice["kind"], { section: SectionKey; stamp: StampPhase }> = {
  dawn: { section: "obituary", stamp: "night" },
  death: { section: "obituary", stamp: "day" },
  "tribunal-death": { section: "obituary", stamp: "tribunal" },
  execution: { section: "execution", stamp: "tribunal" },
  fraud: { section: "gossip", stamp: "tribunal" },
  "secret-lover": { section: "gossip", stamp: "tribunal" },
  arrival: { section: "registry", stamp: "cycle" },
  departure: { section: "registry", stamp: "tribunal" },
};

const SECTION_STYLE: Record<SectionKey, {
  article: string;
  kicker: string;
  Icon: typeof Skull;
}> = {
  obituary: {
    article: "border-l-4 border-stone-900 bg-stone-900/[0.05] px-2.5 py-2",
    kicker: "text-stone-900",
    Icon: Skull,
  },
  execution: {
    article: "border border-red-950/35 border-l-4 border-l-red-900 bg-red-950/[0.09] px-2.5 py-2",
    kicker: "text-red-950",
    Icon: Gavel,
  },
  gossip: {
    article: "border border-dashed border-amber-950/45 border-l-4 border-l-amber-900 bg-amber-900/[0.08] px-2.5 py-2",
    kicker: "text-amber-950",
    Icon: MessageSquareQuote,
  },
  registry: {
    article: "border-l-4 border-emerald-950/70 bg-emerald-950/[0.055] px-2.5 py-2",
    kicker: "text-emerald-950",
    Icon: Footprints,
  },
};

const STAMP_STYLE: Record<StampPhase, {
  paper: string;
  control: string;
  Icon: typeof Moon;
}> = {
  night: {
    paper: "bg-slate-900 text-amber-50 border-slate-950",
    control: "bg-slate-900/90 text-slate-100 border-slate-500/40",
    Icon: Moon,
  },
  day: {
    paper: "bg-amber-800 text-amber-50 border-amber-950/80",
    control: "bg-amber-900/70 text-amber-100 border-amber-500/40",
    Icon: Sun,
  },
  tribunal: {
    paper: "bg-rose-950 text-amber-50 border-rose-950",
    control: "bg-rose-950/85 text-rose-100 border-rose-400/40",
    Icon: Scale,
  },
  cycle: {
    paper: "bg-stone-800 text-amber-50 border-stone-950/80",
    control: "bg-stone-800/90 text-stone-100 border-stone-500/40",
    Icon: Compass,
  },
};

function headline(entry: Notice, language: Language) {
  if (entry.kind === "fraud") return RULEBOOK_TRIBUNAL_ANNOUNCEMENTS.fraud[language];
  if (entry.kind === "secret-lover") return getTranslation(language).scriptDynamic.secretLoverBetrayed.replace(/[{}]/g, "");
  return copy[language][entry.kind] + " · " + entry.name;
}

function StampBadge({
  phase,
  cycle,
  language,
  variant = "paper",
}: {
  phase: StampPhase;
  cycle: number;
  language: Language;
  variant?: "paper" | "control";
}) {
  const labels = copy[language];
  const { Icon, paper, control } = STAMP_STYLE[phase];
  const phaseLabel = labels[phase];
  return (
    <span
      data-chronicle-stamp={phase}
      className={`inline-flex shrink-0 items-center gap-1 rounded-[2px] border px-1.5 py-0.5 font-display text-[11px] font-bold leading-none tracking-wider shadow-sm ${variant === "paper" ? paper : control}`}
    >
      <Icon aria-hidden="true" className="h-3 w-3 shrink-0" strokeWidth={2.4} />
      <span className="sr-only">{phaseLabel} </span>
      <span>{cycle}</span>
    </span>
  );
}

export function ChronicleControls({ choices, published, busy, onToggle, language }: {
  choices: Notice[]; published: Notice[]; busy: boolean; language: Language; onToggle: (entry: Notice) => void;
}) {
  if (!choices.length) return null;
  const labels = copy[language];
  return (
    <section className="mt-3 space-y-2 rounded-lg border border-border bg-card p-3" data-chronicle-controls>
      <h3 className="flex items-center gap-1.5 font-display text-gold">
        <Feather aria-hidden="true" className="h-4 w-4 shrink-0" />
        <span>{labels.title}</span>
      </h3>
      {choices.map((entry) => {
        const meta = NOTICE_META[entry.kind];
        const live = published.some((item) => item.id === entry.id);
        const action = live ? labels.retract : labels.publish;
        const text = headline(entry, language);
        return (
          <div key={entry.id} className="flex flex-wrap items-center gap-2 rounded border border-border/60 bg-background/40 px-2.5 py-1.5 text-sm">
            <div className="min-w-0 flex-[1_1_9rem] space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <StampBadge phase={meta.stamp} cycle={entry.cycle} language={language} variant="control" />
                <span className="font-display text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  {labels.sections[meta.section]}
                </span>
              </div>
              <p className="[overflow-wrap:anywhere]">{text}</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => onToggle(entry)}
              aria-label={action + " · " + text}
              className="min-h-11 rounded border border-border bg-secondary px-3 disabled:opacity-50"
            >
              {action}
            </button>
          </div>
        );
      })}
    </section>
  );
}

export function VillageChronicle({ entries, cycle, language }: { entries: Notice[]; cycle: number; language: Language }) {
  const labels = copy[language];
  const recent = recentNotices(entries, cycle);

  return (
    <aside
      data-chronicle
      aria-label={labels.title}
      className="village-gazette w-full min-w-0 max-w-sm rounded-sm border-2 border-stone-900/80 px-4 py-3.5 text-stone-950 xl:w-[24vw] xl:max-w-md xl:shrink-0"
    >
      <header className="text-center">
        <div className="gazette-masthead-ornament flex items-center justify-between gap-2 border-y border-stone-900/50 py-1 font-display text-[10px] font-semibold uppercase text-stone-800">
          <span className="shrink-0">{labels.edition} {cycle}</span>
          <Feather aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-stone-800/80" strokeWidth={2} />
          <span className="min-w-0 truncate">{labels.gazetteSubtitle}</span>
        </div>
        <h2 className="mt-2 font-display text-xl font-bold uppercase leading-tight tracking-[0.06em] text-stone-950 xl:text-2xl">
          {labels.title}
        </h2>
        <div aria-hidden="true" className="gazette-rule mt-2" />
      </header>

      {recent.length > 0 ? (
        <ol aria-live="polite" className="mt-3 space-y-2.5">
          {recent.map((entry) => {
            const meta = NOTICE_META[entry.kind];
            const style = SECTION_STYLE[meta.section];
            const SectionIcon = style.Icon;
            const isGossip = meta.section === "gossip";
            const isExecution = meta.section === "execution";

            return (
              <li
                key={entry.id}
                data-chronicle-section={meta.section}
                className={`rounded-[2px] ${style.article}`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className={`inline-flex min-w-0 items-center gap-1 font-display text-[10px] font-bold uppercase tracking-[0.16em] ${style.kicker}`}>
                    <SectionIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
                    <span className="truncate">{labels.sections[meta.section]}</span>
                  </span>
                  <StampBadge phase={meta.stamp} cycle={entry.cycle} language={language} />
                </div>
                <p
                  className={`font-body leading-snug [overflow-wrap:anywhere] ${
                    isGossip
                      ? "text-[15px] italic text-amber-950 xl:text-lg"
                      : isExecution
                        ? "text-[16px] font-semibold text-red-950 xl:text-xl"
                        : "text-[16px] text-stone-950 xl:text-xl"
                  }`}
                >
                  {entry.kind === "fraud" || entry.kind === "secret-lover" ? (
                    headline(entry, language)
                  ) : (
                    <>
                      <span>{labels[entry.kind]} · </span>
                      <strong className="font-bold">{entry.name}</strong>
                    </>
                  )}
                </p>
              </li>
            );
          })}
        </ol>
      ) : (
        <>
          <ol aria-live="polite" className="sr-only" />
          <p className="border-b border-stone-900/25 py-6 text-center font-body text-base italic text-stone-800/80 xl:text-lg">
            {labels.empty}
          </p>
        </>
      )}

      <footer className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-stone-900/35 pt-2 font-display text-[10px] uppercase tracking-[0.12em] text-stone-800">
        <span className="inline-flex items-center gap-1">
          <Moon aria-hidden="true" className="h-3 w-3 text-slate-900" strokeWidth={2.3} />
          {labels.night}
        </span>
        <span className="inline-flex items-center gap-1">
          <Sun aria-hidden="true" className="h-3 w-3 text-amber-800" strokeWidth={2.3} />
          {labels.day}
        </span>
        <span className="inline-flex items-center gap-1">
          <Scale aria-hidden="true" className="h-3 w-3 text-rose-950" strokeWidth={2.3} />
          {labels.tribunal}
        </span>
      </footer>
    </aside>
  );
}
