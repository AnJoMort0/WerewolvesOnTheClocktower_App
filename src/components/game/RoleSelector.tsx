import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { BEGINNER_ROLE_SET, ROLES, ALL_ROLE_IDS, TRAVELLER_ROLES, isRoleId, type RoleId } from "@/lib/roles";
import { useRoleLabel, useT } from "@/lib/i18n";
import { ROLE_DISPLAY_ORDER } from "@/lib/rolePresentation";
import { resolveRoleImage } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const RULEBOOK_ORDERED_ROLE_IDS = [
  ...ROLE_DISPLAY_ORDER,
  ...ALL_ROLE_IDS.filter((id) => !ROLE_DISPLAY_ORDER.includes(id)),
];

function normalizeSearchText(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

type RoleSelectorProps = ({
  value: RoleId;
  preferences?: never;
  cardTitle?: boolean;
} | {
  value: "";
  preferences: readonly RoleId[];
  cardTitle?: never;
}) & {
  onChange: (role: RoleId) => void;
  advancedEnabled?: boolean;
  travellerOnly?: boolean;
  beginnerMode?: boolean;
  accentTextClass?: string;
  disabled?: boolean;
};

export const RoleSelector = ({
  value,
  preferences,
  cardTitle,
  onChange,
  advancedEnabled = true,
  travellerOnly = false,
  beginnerMode = false,
  accentTextClass,
  disabled = false,
}: RoleSelectorProps) => {
  const roleLabel = useRoleLabel();
  const t = useT();
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listboxId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const filteredIds = useMemo(() => (
    preferences ? RULEBOOK_ORDERED_ROLE_IDS : travellerOnly
      ? RULEBOOK_ORDERED_ROLE_IDS.filter((id) => TRAVELLER_ROLES.includes(id))
      : RULEBOOK_ORDERED_ROLE_IDS.filter((id) => (
        (!TRAVELLER_ROLES.includes(id) || id === value)
        && (!beginnerMode || BEGINNER_ROLE_SET.has(id) || id === value)
        && (advancedEnabled || ROLES[id].category !== "a" || id === value)
      ))
  ), [preferences, travellerOnly, value, beginnerMode, advancedEnabled]);

  const matchingIds = useMemo(() => {
    const needle = normalizeSearchText(query.trim());
    if (!needle) return filteredIds;
    return filteredIds.filter((id) => (
      normalizeSearchText(id).includes(needle)
      || normalizeSearchText(roleLabel(id)).includes(needle)
    ));
  }, [filteredIds, query, roleLabel]);

  const isOptionDisabled = (id: RoleId) => !!preferences && (preferences.includes(id) || TRAVELLER_ROLES.includes(id));

  const selectRole = (roleId: string) => {
    if (!isRoleId(roleId) || isOptionDisabled(roleId)) return;
    onChange(roleId);
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    triggerRef.current?.focus();
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setQuery("");
      setActiveIndex(0);
    } else {
      const selectedIdx = matchingIds.indexOf(value as RoleId);
      setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0);
    }
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (matchingIds.length > 0) setActiveIndex((prev) => (prev + 1) % matchingIds.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (matchingIds.length > 0) setActiveIndex((prev) => (prev - 1 + matchingIds.length) % matchingIds.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = matchingIds[activeIndex] ?? (matchingIds.length === 1 ? matchingIds[0] : undefined);
      if (target) selectRole(target);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      setQuery("");
      triggerRef.current?.focus();
    }
  };

  const triggerLabel = cardTitle && value
    ? `${value}. ${roleLabel(value)}`
    : value
      ? `${value}. ${roleLabel(value)}`
      : preferences
        ? t("addPreferredRole")
        : "";

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-label={preferences ? t("addPreferredRole") : undefined}
          disabled={disabled}
          className={`flex max-w-full min-w-0 h-auto min-h-8 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-1.5 font-display ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${cardTitle ? "w-full text-left text-base [overflow-wrap:anywhere]" : preferences ? "w-full text-xs" : "w-[190px] text-xs"} ${accentTextClass ?? ""}`}
        >
          <span className={`min-w-0 flex-1 text-left ${cardTitle ? "whitespace-normal break-words" : "truncate"} ${!value ? "text-muted-foreground" : ""}`}>
            {triggerLabel}
          </span>
          <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={8}
        className={`p-0 ${preferences || cardTitle ? "w-[min(22rem,calc(100vw-1rem))]" : "w-[min(18rem,calc(100vw-1rem))]"}`}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          searchRef.current?.focus();
        }}
      >
        <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-border bg-popover px-2.5 py-2">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            ref={searchRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder={t("searchRoles")}
            aria-label={t("searchRoles")}
            className="h-8 border-0 bg-transparent px-0 py-0 text-xs focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>
        <div
          id={listboxId}
          role="listbox"
          className="max-h-[min(20rem,var(--radix-popover-content-available-height))] overflow-y-auto overscroll-contain p-1"
        >
          {matchingIds.length === 0 ? (
            <p role="status" className="px-2 py-3 text-center text-xs text-muted-foreground">
              {t("noMatchingRoles")}
            </p>
          ) : matchingIds.map((id, index) => {
            const optionDisabled = isOptionDisabled(id);
            const selected = id === value;
            const active = index === activeIndex;
            return (
              <button
                key={id}
                type="button"
                role="option"
                aria-selected={selected}
                disabled={optionDisabled}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectRole(id)}
                className={`flex w-full min-w-0 items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs font-display transition-colors ${active && !optionDisabled ? "bg-accent text-accent-foreground" : ""} ${optionDisabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-accent hover:text-accent-foreground"}`}
              >
                <img
                  src={resolveRoleImage(id, { skinPackId, seasonalEnabled, flexibleEnabled }).src}
                  alt=""
                  className="h-5 w-5 shrink-0 rounded object-cover"
                />
                <span className="min-w-0 flex-1 whitespace-normal break-words">{id}. {roleLabel(id)}</span>
                {selected && <Check aria-hidden="true" className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
};
