import { supabase } from "@/integrations/supabase/client";

type Channel = ReturnType<typeof supabase.channel>;

/** Joined subscriptions recover by publishing/requesting again on SUBSCRIBED. */
export function canBroadcast(channel: Channel): boolean {
  return channel.state === "joined" && channel.socket.isConnected();
}

export async function broadcastOnSubscription(channel: Channel, event: string, payload: object): Promise<boolean> {
  if (!canBroadcast(channel)) return false;
  return channel.send({ type: "broadcast", event, payload }).then(result => result === "ok", () => false);
}

/** Mirror open/close notices must also reach an already-connected peer during recovery. */
export async function broadcastMirror(channel: Channel, event: string, payload: object): Promise<boolean> {
  if (canBroadcast(channel)) return broadcastOnSubscription(channel, event, payload);
  try { return (await channel.httpSend(event, payload)).success; }
  catch { return false; }
}

/** Send-only notices deliberately use HTTP; durable state remains the recovery source. */
export async function broadcastNotification(topic: string, event: string, payload: object): Promise<boolean> {
  const channel = supabase.channel(topic);
  try { return (await channel.httpSend(event, payload)).success; }
  catch { return false; }
  finally { await supabase.removeChannel(channel); }
}
