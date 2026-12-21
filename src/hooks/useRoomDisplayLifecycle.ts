import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { coerceLanguage, type Language } from "@/lib/i18n";
import { isRoomClosed } from "@/lib/roomClosure";

/** A display observes its original room; only player/GM flows follow Reset. */
export function useRoomDisplayLifecycle(roomId: string) {
  const [status, setStatus] = useState<"loading" | "ready" | "connection" | "closed">("loading");
  const [language, setLanguage] = useState<Language | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true, closed = false, fetching = false, dirty = false;
    const close = () => { closed = true; setStatus("closed"); };
    const recover = async (initial = false) => {
      if (!active || closed || (!initial && document.visibilityState === "hidden")) return;
      if (fetching) { dirty = true; return; }
      fetching = true;
      try {
        do {
          dirty = false;
          const { data, error } = await supabase.from("rooms").select("language, game_over_state")
            .eq("id", roomId).maybeSingle();
          if (!active || closed) return;
          if (error) { setStatus("connection"); return; }
          if (!data) { close(); return; }
          setLanguage(coerceLanguage(data.language));
          if (isRoomClosed(data.game_over_state)) { close(); return; }
          setStatus("ready");
        } while (dirty && active && !closed);
      } catch { if (active && !closed) setStatus("connection"); }
      finally { fetching = false; }
    };
    const wake = () => { void recover(); };
    const channel = supabase.channel(`display-${roomId}-lifecycle`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` }, payload => {
        if (!active || closed) return;
        if (payload.eventType === "DELETE" && payload.old.id === roomId) { close(); return; }
        if (payload.eventType === "UPDATE" && isRoomClosed(payload.new.game_over_state)) {
          setLanguage(coerceLanguage(payload.new.language)); close(); return;
        }
        if (payload.eventType === "UPDATE") setLanguage(coerceLanguage(payload.new.language));
      }).on("system", {}, (event: { extension?: string; status?: string }) => {
        if (event.extension === "postgres_changes" && event.status === "ok") void recover();
      }).subscribe(value => { if (value === "SUBSCRIBED") void recover(); });
    void recover(true);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      active = false;
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
      void supabase.removeChannel(channel);
    };
  }, [roomId, attempt]);
  return { status, language, retry: () => setAttempt(value => value + 1) };
}
