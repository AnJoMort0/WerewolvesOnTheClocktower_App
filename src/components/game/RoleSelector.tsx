import { BEGINNER_ROLE_SET, ROLES, ALL_ROLE_IDS, TRAVELLER_ROLES, isRoleId, type RoleId } from "@/lib/roles";
import { useRoleLabel } from "@/lib/i18n";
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

interface RoleSelectorProps {
  value: RoleId;
  onChange: (role: RoleId) => void;
  advancedEnabled?: boolean;
  travellerOnly?: boolean;
  beginnerMode?: boolean;
  accentTextClass?: string;
  disabled?: boolean;
}

export const RoleSelector = ({ value, onChange, advancedEnabled = true, travellerOnly = false, beginnerMode = false, accentTextClass, disabled = false }: RoleSelectorProps) => {
  const roleLabel = useRoleLabel();
  const { skinPackId } = useSkinPack();
  const filteredIds = travellerOnly
    ? RULEBOOK_ORDERED_ROLE_IDS.filter((id) => TRAVELLER_ROLES.includes(id))
    : RULEBOOK_ORDERED_ROLE_IDS.filter((id) => (
      (!TRAVELLER_ROLES.includes(id) || id === value)
      && (!beginnerMode || BEGINNER_ROLE_SET.has(id) || id === value)
      && (advancedEnabled || ROLES[id].category !== "a" || id === value)
    ));

  return (
    <Select value={value} disabled={disabled} onValueChange={(roleId) => { if (isRoleId(roleId)) onChange(roleId); }}>
      <SelectTrigger className={`w-[190px] max-w-full min-w-0 h-auto min-h-8 text-xs font-display ${accentTextClass ?? ""}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {filteredIds.map((id) => (
          <SelectItem key={id} value={id} className="text-xs font-display">
            <div className="flex min-w-0 items-center gap-2 text-left">
              <img src={resolveRoleImage(id, { skinPackId }).src} alt={roleLabel(id)} className="w-5 h-5 shrink-0 rounded" />
              <span className="whitespace-normal break-words">{id}. {roleLabel(id)}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
