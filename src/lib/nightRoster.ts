import { supabase } from "@/integrations/supabase/client";

/** One idempotent roster write. Read back only when its result is uncertain. */
export async function persistNightDeaths(roomId: string, playerIds: readonly string[]): Promise<boolean> {
  if (playerIds.length === 0) return true;
  const deadIds = new Set(playerIds);
  const allConfirmed = (rows: { id: string; is_alive: boolean }[] | null) => {
    const confirmed = new Set(rows?.filter(row => row.is_alive === false).map(row => row.id));
    return [...deadIds].every(id => confirmed.has(id));
  };
  try {
    const updated = await supabase.from("players").update({ is_alive: false })
      .eq("room_id", roomId).eq("is_alive", true).in("id", [...deadIds]).select("id,is_alive");
    if (!updated.error && allConfirmed(updated.data)) return true;
  } catch {
    // The write may have completed even if the browser lost its response.
  }
  try {
    const current = await supabase.from("players").select("id,is_alive").eq("room_id", roomId).in("id", [...deadIds]);
    return !current.error && allConfirmed(current.data);
  } catch {
    return false;
  }
}
