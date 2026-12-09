import type { ReactNode } from "react";
import { FlaskConical, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t, type Language } from "@/lib/i18n";

export function DevelopmentTools({ language, onDisable, children }: {
  language: Language;
  onDisable: () => void;
  children?: ReactNode;
}) {
  return (
    <aside aria-label={t("developmentMode", language)} data-development-tools
      className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 rounded-md border border-border px-3 py-2 text-xs text-muted-foreground">
      <span className="flex items-center gap-2 font-display">
        <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
        {t("developmentMode", language)}
      </span>
      {children}
      <Button type="button" variant="ghost" size="sm" onClick={onDisable} className="ml-auto text-xs">
        <X aria-hidden="true" />{t("disableDevelopmentMode", language)}
      </Button>
    </aside>
  );
}
