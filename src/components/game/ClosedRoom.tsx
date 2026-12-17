import type { ReactNode } from "react";
import { DoorClosed } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { t, type Language } from "@/lib/i18n";

export function ClosedRoom({ language, children }: { language: Language; children?: ReactNode }) {
  const navigate = useNavigate();
  return <main className="flex min-h-screen items-center justify-center p-4">
    <div className="max-w-sm space-y-4 text-center">
      <DoorClosed aria-hidden className="mx-auto h-12 w-12 text-muted-foreground" />
      <h1 className="font-display text-2xl">{t("sessionEnded", language)}</h1>
      <p>{t("roomClosed", language)}</p>
      {children}
      <Button type="button" variant="secondary" onClick={() => navigate("/")}>{t("backHome", language)}</Button>
    </div>
  </main>;
}
