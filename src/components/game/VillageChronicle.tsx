import { ScrollText } from "lucide-react";
import { getTranslation, type Language } from "@/lib/i18n";
import { RULEBOOK_TRIBUNAL_ANNOUNCEMENTS } from "@/lib/i18n/rulebookContent";
import { recentNotices, type Notice } from "@/lib/chronicle";

const copy = {
  en: { title: "Village Chronicle", cycle: "Cycle", publish: "Publish", retract: "Retract", empty: "No recent announcements",
    dawn: "Died overnight", death: "Died during the day", "tribunal-death": "Died during Tribunal", execution: "Executed", arrival: "Arrived", departure: "Left the village" },
  pt: { title: "Crónica da Aldeia", cycle: "Ciclo", publish: "Publicar", retract: "Retirar", empty: "Sem anúncios recentes",
    dawn: "Morreu durante a noite", death: "Morreu durante o dia", "tribunal-death": "Morreu durante o Tribunal", execution: "Execução", arrival: "Chegou", departure: "Partiu da aldeia" },
  fr: { title: "Chronique du village", cycle: "Cycle", publish: "Publier", retract: "Retirer", empty: "Aucune annonce récente",
    dawn: "Décès dans la nuit", death: "Décès dans la journée", "tribunal-death": "Décès pendant le Tribunal", execution: "Exécution", arrival: "Arrivée", departure: "Départ du village" },
};

function headline(entry: Notice, language: Language) {
  if (entry.kind === "fraud") return RULEBOOK_TRIBUNAL_ANNOUNCEMENTS.fraud[language];
  if (entry.kind === "secret-lover") return getTranslation(language).scriptDynamic.secretLoverBetrayed.replace(/[{}]/g, "");
  return copy[language][entry.kind] + " · " + entry.name;
}

export function ChronicleControls({ choices, published, busy, onToggle, language }: {
  choices: Notice[]; published: Notice[]; busy: boolean; language: Language; onToggle: (entry: Notice) => void;
}) {
  if (!choices.length) return null;
  const labels = copy[language];
  return <section className="mt-3 space-y-2 rounded-lg border border-border bg-card p-3" data-chronicle-controls>
    <h3 className="font-display text-gold">{labels.title}</h3>
    {choices.map(entry => {
      const live = published.some(item => item.id === entry.id);
      const action = live ? labels.retract : labels.publish;
      return <div key={entry.id} className="flex flex-wrap items-center gap-2 text-sm">
        <span className="min-w-0 flex-[1_1_8rem] [overflow-wrap:anywhere]">{headline(entry, language)}</span>
        <button type="button" disabled={busy} onClick={() => onToggle(entry)}
          aria-label={action + " · " + headline(entry, language)}
          className="min-h-11 rounded border border-border bg-secondary px-3 disabled:opacity-50">{action}</button>
      </div>;
    })}
  </section>;
}

export function VillageChronicle({ entries, cycle, language }: { entries: Notice[]; cycle: number; language: Language }) {
  const labels = copy[language];
  const recent = recentNotices(entries, cycle);
  return <aside data-chronicle aria-label={labels.title} className="w-full min-w-0 max-w-sm xl:w-[23vw] xl:shrink-0 rounded-lg border-4 border-double border-amber-900/70 bg-parchment px-4 py-3 text-stone-950 shadow-xl">
    <h2 className="flex items-center justify-center gap-2 text-center font-display text-lg font-bold xl:text-2xl">
      <ScrollText aria-hidden className="shrink-0" />{labels.title}
    </h2>
    <ol aria-live="polite" className="mt-2 border-t border-amber-950/50 text-base xl:text-xl">
      {recent.map(entry => <li key={entry.id} className="flex items-baseline gap-2 border-b border-amber-950/25 py-2 [overflow-wrap:anywhere]">
        <span className="shrink-0 rounded bg-amber-950 px-1.5 py-0.5 font-display text-sm font-bold text-amber-50"><span className="sr-only">{labels.cycle} </span>{entry.cycle}</span>
        {headline(entry, language)}
      </li>)}
    </ol>
    {!recent.length && <p className="py-3 text-center italic">{labels.empty}</p>}
  </aside>;
}
