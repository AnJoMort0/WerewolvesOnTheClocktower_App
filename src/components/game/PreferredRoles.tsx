import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RoleSelector } from "@/components/game/RoleSelector";
import { useRoleLabel, useT } from "@/lib/i18n";
import type { RoleId } from "@/lib/roles";

export function PreferredRoles({ roles, onChange }: {
  roles: readonly RoleId[];
  onChange: (next: RoleId[]) => void;
}) {
  const t = useT();
  const label = useRoleLabel();
  return (
    <div data-preferred-roles className="min-w-0 space-y-2">
      <RoleSelector value="" preferences={roles} onChange={id => onChange([...roles, id])} />
      {roles.length > 0 && (
        <>
          <ul className="flex flex-wrap gap-1">
            {roles.map(id => (
              <li key={id} className="min-w-0 max-w-full">
                <Button type="button" variant="outline" size="sm" className="h-auto min-h-9 max-w-full gap-2 whitespace-normal px-2 text-left"
                  aria-label={t("removePrefix") + label(id)} onClick={() => onChange(roles.filter(role => role !== id))}>
                  <span className="[overflow-wrap:anywhere]">{label(id)}</span>
                  <X className="h-4 w-4 shrink-0" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">{t("preferredRoleHint")}</p>
        </>
      )}
    </div>
  );
}
