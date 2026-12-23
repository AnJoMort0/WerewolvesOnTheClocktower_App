import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { coerceLanguage, type Language } from "@/lib/i18n";
import { isRoomClosed } from "@/lib/roomClosure";
import type { Tables } from "@/integrations/supabase/types";
import { parseTimerState } from "@/lib/timerState";

export type DisplayRoom = Pick<Tables<"rooms">, "id" | "code" | "language" | "status" | "phase_state" | "timer_state" | "game_over_state" | "checkpoint_revision">;
const columns = "id,code,language,status,phase_state,timer_state,game_over_state,checkpoint_revision";
function acceptRoom(previous: DisplayRoom | null, next: DisplayRoom) {
  if (previous && (next.checkpoint_revision < previous.checkpoint_revision
    || next.checkpoint_revision === previous.checkpoint_revision
      && (parseTimerState(next.timer_state)?.revision ?? -1) < (parseTimerState(previous.timer_state)?.revision ?? -1))) return previous;
  return JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
}

/** A display observes its original room; only player/GM flows follow Reset. */
export function useRoomDisplayLifecycle(roomId: string) {
  const [status, setStatus] = useState<"loading" | "ready" | "connection" | "closed">("loading");
  const [language, setLanguage] = useState<Language | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [room, setRoom] = useState<DisplayRoom | null>(null);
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
          const { data, error } = await supabase.from("rooms").select(columns)
            .eq("id", roomId).maybeSingle();
          if (!active || closed) return;
          if (error) { setStatus("connection"); return; }
          if (!data) { close(); return; }
          setLanguage(coerceLanguage(data.language));
          if (isRoomClosed(data.game_over_state)) { close(); return; }
          setRoom(previous => acceptRoom(previous, data));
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
        if (payload.eventType === "UPDATE") {
          if (fetching) dirty = true;
          setLanguage(coerceLanguage(payload.new.language));
          setRoom(previous => {
            if (!previous) return previous;
            const next = { ...previous, ...Object.fromEntries(columns.split(",").filter(key => payload.new[key] !== undefined).map(key => [key, payload.new[key]])) };
            return acceptRoom(previous, next);
          });
        }
      }).on("system", {}, (event: { extension?: string; status?: string }) => {
        if (event.extension === "postgres_changes" && event.status === "ok") void recover();
      }).subscribe(value => {
        if (value === "SUBSCRIBED") void recover();
        else if (value === "CHANNEL_ERROR" || value === "TIMED_OUT" || value === "CLOSED") {
          if (active && !closed) setStatus("connection");
        }
      });
    void recover(true);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    const offline = () => { if (!closed) setStatus("connection"); };
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", wake);
    return () => {
      active = false;
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", wake);
      void supabase.removeChannel(channel);
    };
  }, [roomId, attempt]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return { status, language, room, retry };
}
