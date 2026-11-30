import type { Language } from "@/lib/i18n";
import { withLanRequestTimeout } from "@/integrations/lan/requestTimeout";

type LanConfig = { joinBaseUrl: string; host: boolean };
declare global {
  interface Window { __WOTCT_LAN__?: LanConfig }
}

export const getLanConfig = () => typeof window === "undefined" ? undefined : window.__WOTCT_LAN__;

export const lanText: Record<Language, { mode: string; start: string; pin: string; unlock: string; error: string }> = {
  en: { mode: "Offline LAN · same network", start: "Start LAN game", pin: "GM PIN shown in the server window", unlock: "Enable GM access", error: "Unable to connect or incorrect GM PIN." },
  fr: { mode: "LAN hors ligne · même réseau", start: "Démarrer une partie LAN", pin: "Code MJ affiché dans la fenêtre du serveur", unlock: "Activer l’accès MJ", error: "Connexion impossible ou code MJ incorrect." },
  pt: { mode: "LAN offline · mesma rede", start: "Iniciar jogo LAN", pin: "PIN do mestre mostrado na janela do servidor", unlock: "Ativar acesso de mestre", error: "Não foi possível ligar ou o PIN está incorreto." },
};

export async function unlockLanHost(pin: string) {
  const config = getLanConfig();
  if (!config) throw new Error("LAN host access requires an offline LAN session.");
  try {
    const response = await withLanRequestTimeout(signal => fetch("/api/lan/host", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }), signal,
    }));
    if (!response.ok) return false;
    config.host = true;
    return true;
  } catch {
    // An unavailable local server can be retried from the same PIN prompt.
    return false;
  }
}

const isGameStorageKey = (key: string) => /^wotct_(gm_snapshot_|phone_|runtime_)/.test(key);
const blockedSnapshotKeys = new Set<string>();

export function setLanSnapshotBackupBlocked(key: string, blocked: boolean) {
  if (blocked) blockedSnapshotKeys.add(key);
  else blockedSnapshotKeys.delete(key);
}

/** Restore host backups before hooks read localStorage. Player identities stay on their own devices. */
export async function prepareLanStorage() {
  if (!getLanConfig()?.host) return;
  try {
    const snapshots: unknown = await withLanRequestTimeout(async signal => {
      const response = await fetch("/api/lan/snapshots", { signal });
      if (!response.ok) throw new Error("The LAN server could not restore the backups.");
      return response.json();
    });
    if (!snapshots || typeof snapshots !== "object" || Array.isArray(snapshots)) {
      throw new Error("The LAN server returned an invalid backup format.");
    }
    const entries: [string, unknown][] = Object.entries(snapshots).filter(([key]) => isGameStorageKey(key));
    const validEntries = entries.filter((entry): entry is [string, string] => typeof entry[1] === "string");
    if (validEntries.length !== entries.length) throw new Error("The LAN server returned an invalid backup value.");
    for (const [key, value] of validEntries) {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }
  } catch {
    console.warn("Could not restore LAN backups. The app can continue with existing browser storage.");
  }

  let previous = "";
  let pending = false;
  let backupFailed = false;
  const backup = async () => {
    if (pending) return;
    const roomId = window.location.pathname.match(/^\/(?:gm|host)\/([^/]+)\/?$/)?.[1];
    if (!roomId) return;
    pending = true;
    try {
      const snapshots: Record<string, string> = {};
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (!key || !isGameStorageKey(key) || !key.endsWith(`_${roomId}`) || blockedSnapshotKeys.has(key)) continue;
        const value = localStorage.getItem(key);
        if (value !== null) snapshots[key] = value;
      }
      if (!Object.keys(snapshots).length) return;
      const body = JSON.stringify(snapshots);
      if (body === previous) return;
      const response = await withLanRequestTimeout(signal => fetch("/api/lan/snapshots", {
        method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: body.length < 60_000, signal,
      }));
      if (!response.ok) throw new Error("The LAN server could not save the backup.");
      previous = body;
      backupFailed = false;
    } catch {
      if (!backupFailed) console.warn("Could not save the LAN backup. The app will retry while the GM screen is open.");
      backupFailed = true;
    } finally {
      pending = false;
    }
  };
  window.setInterval(() => void backup(), 2000);
  window.addEventListener("pagehide", () => void backup());
}
