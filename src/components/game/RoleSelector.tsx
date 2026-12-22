import { BEGINNER_ROLE_SET, ROLES, ALL_ROLE_IDS, TRAVELLER_ROLES, isRoleId, type RoleId } from "@/lib/roles";
import { useRoleLabel, useT } from "@/lib/i18n";
import { ROLE_DISPLAY_ORDER } from "@/lib/rolePresentation";
import { resolveRoleImage } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const RULEBOOK_ORDERED_ROLE_IDS = [
  ...ROLE_DISPLAY_ORDER,
  ...ALL_ROLE_IDS.filter((id) => !ROLE_DISPLAY_ORDER.includes(id)),
];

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
}

export const RoleSelector = ({ value, preferences, cardTitle, onChange, advancedEnabled = true, travellerOnly = false, beginnerMode = false, accentTextClass, disabled = false }: RoleSelectorProps) => {
  const roleLabel = useRoleLabel();
  const t = useT();
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const filteredIds = preferences ? RULEBOOK_ORDERED_ROLE_IDS : travellerOnly
    ? RULEBOOK_ORDERED_ROLE_IDS.filter((id) => TRAVELLER_ROLES.includes(id))
    : RULEBOOK_ORDERED_ROLE_IDS.filter((id) => (
      (!TRAVELLER_ROLES.includes(id) || id === value)
      && (!beginnerMode || BEGINNER_ROLE_SET.has(id) || id === value)
      && (advancedEnabled || ROLES[id].category !== "a" || id === value)
    ));

  return (
    <Select value={value} disabled={disabled} onValueChange={(roleId) => { if (isRoleId(roleId)) onChange(roleId); }}>
      <SelectTrigger aria-label={preferences ? t("addPreferredRole") : undefined}
        className={`max-w-full min-w-0 h-auto min-h-8 font-display ${cardTitle ? "w-full gap-2 text-left text-base [&>span]:line-clamp-none [overflow-wrap:anywhere]" : preferences ? "w-full text-xs" : "w-[190px] text-xs"} ${accentTextClass ?? ""}`}>
        {cardTitle ? <SelectValue>{value}. {roleLabel(value)}</SelectValue>
          : <SelectValue placeholder={preferences ? t("addPreferredRole") : undefined} />}
      </SelectTrigger>
      <SelectContent className={preferences || cardTitle ? "max-h-[min(24rem,var(--radix-select-content-available-height))] max-w-[calc(100vw-1rem)]" : undefined}>
        {filteredIds.map((id) => (
          <SelectItem key={id} value={id} disabled={preferences && (preferences.includes(id) || TRAVELLER_ROLES.includes(id))}
            className="text-xs font-display">
            <div className="flex min-w-0 items-center gap-2 text-left">
              <img src={resolveRoleImage(id, { skinPackId, seasonalEnabled, flexibleEnabled }).src} alt="" className="w-5 h-5 shrink-0 rounded" />
              <span className="whitespace-normal break-words">{id}. {roleLabel(id)}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
