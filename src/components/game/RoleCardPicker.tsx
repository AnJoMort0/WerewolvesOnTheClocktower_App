import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { getRoleLabel, getTranslation, type Language } from "@/lib/i18n";
import { type RoleId } from "@/lib/roles";
import { getRoleTeam, ROLE_TEAM_LABELS, type RoleTeam } from "@/lib/rolePresentation";
import { resolveRoleImage } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";

function normalizeSearchText(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

const ROLE_SECTIONS: Array<{ team: "villagers" | "evilBeing" | "flexible" | "solo" | "traveller"; teams: RoleTeam[] }> = [
  { team: "villagers", teams: ["villagers"] },
  { team: "evilBeing", teams: ["evilBeing"] },
  { team: "flexible", teams: ["flexible", "villagersFlex"] },
  { team: "solo", teams: ["solo"] },
  { team: "traveller", teams: ["traveller"] },
];

const ACCENT_STYLES = {
  violet: {
    heading: "border-violet-400/30 text-violet-200",
    selected: "border-violet-300 bg-violet-500/20 ring-1 ring-violet-300/40",
    idle: "border-border bg-card/60 hover:border-violet-400/60",
  },
  emerald: {
    heading: "border-emerald-400/30 text-emerald-200",
    selected: "border-emerald-300 bg-emerald-500/20 ring-1 ring-emerald-300/40",
    idle: "border-border bg-card/60 hover:border-emerald-400/60",
  },
} as const;

export function RoleCardPicker({
  roles,
  selectedRoleId,
  onSelect,
  language,
  disabled = false,
  searchable = true,
  accent = "violet",
  gridTestId,
  sectionIdPrefix = "role-picker",
}: {
  roles: readonly RoleId[];
  selectedRoleId: RoleId | null;
  onSelect: (roleId: RoleId) => void;
  language: Language;
  disabled?: boolean;
  searchable?: boolean;
  accent?: keyof typeof ACCENT_STYLES;
  gridTestId?: string;
  sectionIdPrefix?: string;
}) {
  const ui = getTranslation(language).ui;
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const [roleQuery, setRoleQuery] = useState("");
  useEffect(() => {
    if (!searchable) setRoleQuery("");
  }, [searchable]);

  const displayedRoles = useMemo(() => {
    const normalizedRoleQuery = normalizeSearchText(roleQuery.trim());
    if (!searchable || !normalizedRoleQuery) return roles;
    return roles.filter((roleId) => (
      normalizeSearchText(roleId).includes(normalizedRoleQuery)
      || normalizeSearchText(getRoleLabel(roleId, language)).includes(normalizedRoleQuery)
    ));
  }, [roles, roleQuery, searchable, language]);

  const style = ACCENT_STYLES[accent];

  return (
    <div className="space-y-4">
      {searchable && (
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={roleQuery}
            onChange={(event) => setRoleQuery(event.target.value)}
            placeholder={ui.searchRoles}
            aria-label={ui.searchRoles}
            autoComplete="off"
            spellCheck={false}
            disabled={disabled}
            className="h-9 bg-background/80 pl-8 text-sm"
          />
        </div>
      )}
      <div data-testid={gridTestId} className="space-y-5">
        {searchable && displayedRoles.length === 0 ? (
          <p role="status" className="rounded-md border border-border/60 bg-card/60 px-3 py-6 text-center text-sm text-muted-foreground">
            {ui.noMatchingRoles}
          </p>
        ) : ROLE_SECTIONS.map((section) => {
          const sectionRoles = displayedRoles.filter((roleId) => section.teams.includes(getRoleTeam(roleId)));
          if (sectionRoles.length === 0) return null;
          return (
            <section key={section.team} className="space-y-2" aria-labelledby={`${sectionIdPrefix}-${section.team}`}>
              <h3
                id={`${sectionIdPrefix}-${section.team}`}
                className={`sticky top-0 z-10 border-b bg-card/95 py-1 font-display text-sm uppercase tracking-wider ${style.heading}`}
              >
                {ROLE_TEAM_LABELS[section.team][language]}
              </h3>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {sectionRoles.map((roleId) => {
                  const selected = selectedRoleId === roleId;
                  return (
                    <button
                      key={roleId}
                      type="button"
                      disabled={disabled}
                      aria-label={getRoleLabel(roleId, language)}
                      aria-pressed={selected}
                      onClick={() => onSelect(roleId)}
                      className={`min-w-0 rounded-md border p-2 text-center transition-colors ${selected ? style.selected : style.idle}`}
                    >
                      <img
                        src={resolveRoleImage(roleId, { skinPackId, seasonalEnabled, flexibleEnabled }).src}
                        alt=""
                        draggable={false}
                        className="mx-auto aspect-square w-full max-w-20 rounded object-cover"
                      />
                      <span className="mt-1 block truncate text-[10px] text-muted-foreground">{roleId}</span>
                      <strong className="block text-xs leading-tight text-foreground">{getRoleLabel(roleId, language)}</strong>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
