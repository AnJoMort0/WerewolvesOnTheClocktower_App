import { useEffect, useMemo, useState, type ReactNode } from "react";
import { SKIN_PACK_STORAGE_KEY, isSkinPackId, type SkinPackId } from "@/lib/skinPacks";
import { SkinPackContext, type SkinPackContextValue } from "@/lib/skinPackContext";

const SEASONAL_KEY = "seasonal_skins_enabled";
const FLEXIBLE_KEY = "flexible_skins_enabled";
function readPreferences() {
  const stored = window.localStorage.getItem(SKIN_PACK_STORAGE_KEY);
  return {
    skinPackId: isSkinPackId(stored) ? stored : "default" as SkinPackId,
    seasonalEnabled: window.localStorage.getItem(SEASONAL_KEY) !== "false",
    flexibleEnabled: window.localStorage.getItem(FLEXIBLE_KEY) !== "false",
    isDeviceChoiceSaved: isSkinPackId(stored),
  };
}

export function SkinPackProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(readPreferences);
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || [SKIN_PACK_STORAGE_KEY, SEASONAL_KEY, FLEXIBLE_KEY].includes(event.key)) setPreferences(readPreferences());
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);
  const value = useMemo<SkinPackContextValue>(() => ({
    ...preferences,
    setSkinPackId: skinPackId => {
      window.localStorage.setItem(SKIN_PACK_STORAGE_KEY, skinPackId);
      setPreferences(current => ({ ...current, skinPackId, isDeviceChoiceSaved: true }));
    },
    setSeasonalEnabled: seasonalEnabled => {
      window.localStorage.setItem(SEASONAL_KEY, String(seasonalEnabled));
      setPreferences(current => ({ ...current, seasonalEnabled }));
    },
    setFlexibleEnabled: flexibleEnabled => {
      window.localStorage.setItem(FLEXIBLE_KEY, String(flexibleEnabled));
      setPreferences(current => ({ ...current, flexibleEnabled }));
    },
  }), [preferences]);
  return <SkinPackContext.Provider value={value}>{children}</SkinPackContext.Provider>;
}
