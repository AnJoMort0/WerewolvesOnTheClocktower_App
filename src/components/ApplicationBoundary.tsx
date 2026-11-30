import { Component, type ReactNode } from "react";
import { coerceLanguage, t } from "@/lib/i18n";

export function StartupFailure() {
  const language = coerceLanguage(navigator.language.split("-")[0]);
  return <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
    <p role="alert" className="font-display text-foreground">{t("roomLoadError", language)}</p>
    <button type="button" className="rounded-md border border-border bg-secondary px-4 py-2 text-foreground"
      onClick={() => window.location.reload()}>{t("retry", language)}</button>
  </main>;
}

export class ApplicationBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <StartupFailure /> : this.props.children;
  }
}
