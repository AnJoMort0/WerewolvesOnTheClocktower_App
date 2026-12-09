import { useRef, useState } from "react";

const STORAGE_KEY = "wotct_development_mode";

/** Tab-local tooling preference, deliberately separate from saved gameplay. */
export function useDevelopmentMode() {
  const [enabled, setEnabled] = useState(() => {
    try { return sessionStorage.getItem(STORAGE_KEY) === "enabled"; }
    catch { return false; }
  });
  const presses = useRef({ count: 0, startedAt: 0 });

  function setMode(value: boolean) {
    presses.current = { count: 0, startedAt: 0 };
    setEnabled(value);
    try {
      if (value) sessionStorage.setItem(STORAGE_KEY, "enabled");
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch { /* Tooling still works when browser storage is unavailable. */ }
  }

  function pressToEnable() {
    if (enabled) return;
    const now = Date.now();
    if (now - presses.current.startedAt > 5000 || presses.current.count === 0) {
      presses.current = { count: 0, startedAt: now };
    }
    if (++presses.current.count === 7) setMode(true);
  }

  return { enabled, pressToEnable, disable: () => setMode(false) };
}
