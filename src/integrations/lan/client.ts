import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { getPlayerSession } from "@/lib/playerSession";
import { createRandomId } from "@/lib/randomId";
import { withLanRequestTimeout } from "./requestTimeout";

export type GameTransport = Pick<SupabaseClient<Database>, "from" | "rpc" | "channel" | "removeChannel">;
type Result = { data: unknown; error: { message: string; code?: string } | null };
type Query = {
  table: string; operation: string; values?: unknown; columns?: string;
  filters: ([string, unknown] | [string, readonly string[], "in"])[]; order?: string; cardinality?: string;
};
type Subscription = { type: string; filter: Record<string, string>; callback: (value: Record<string, unknown>) => void };
type WireEvent =
  | { type: "broadcast"; topic: string; event: string; payload: unknown }
  | { type: "postgres_changes"; table: string; eventType: string; new: Record<string, unknown>; old: Record<string, unknown> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function decodeWireEvent(value: unknown): WireEvent | null {
  if (!isRecord(value)) return null;
  if (value.type === "broadcast" && typeof value.topic === "string" && typeof value.event === "string") {
    return { type: value.type, topic: value.topic, event: value.event, payload: value.payload };
  }
  if (value.type === "postgres_changes" && typeof value.table === "string" && typeof value.eventType === "string"
    && isRecord(value.new) && isRecord(value.old)) {
    return { type: value.type, table: value.table, eventType: value.eventType, new: value.new, old: value.old };
  }
  return null;
}

/** The game's existing database/broadcast interface, implemented over a same-origin LAN server. */
export function createLanClient(): GameTransport {
  const clientId = createRandomId();
  const channels = new Set<LanChannel>();
  let source: EventSource | null = null;
  let ready = false;

  async function post(path: string, body: object): Promise<Result> {
    try {
      return await withLanRequestTimeout(async signal => {
        const response = await fetch(`/api/lan/${path}`, {
          method: "POST", headers: { "Content-Type": "application/json" }, signal,
          body: JSON.stringify({ ...body, player: getPlayerSession(), clientId }),
        });
        const result: unknown = await response.json().catch((error: unknown) => {
          if (signal.aborted) throw error;
          return undefined;
        });
        if (isRecord(result)) {
          if (response.ok && "data" in result && result.error === null) return { data: result.data, error: null };
          if (isRecord(result.error) && typeof result.error.message === "string") {
            return { data: null, error: { message: result.error.message,
              ...(typeof result.error.code === "string" ? { code: result.error.code } : {}) } };
          }
        }
        return { data: null, error: {
          message: response.ok ? "The LAN server returned an invalid response." : `LAN server returned ${response.status}`,
          code: "LAN_INVALID_RESPONSE",
        } };
      });
    } catch (error) {
      return { data: null, error: { message: error instanceof Error ? error.message : "LAN connection lost" } };
    }
  }

  class Builder implements PromiseLike<Result> {
    private result?: Promise<Result>;
    private query: Query;
    constructor(table: string) { this.query = { table, operation: "select", filters: [] }; }
    select(columns = "*") { this.query.columns = columns; return this; }
    eq(column: string, value: unknown) { this.query.filters.push([column, value]); return this; }
    in(column: string, values: readonly string[]) { this.query.filters.push([column, values, "in"]); return this; }
    order(column: string) { this.query.order = column; return this; }
    single() { this.query.cardinality = "single"; return this; }
    maybeSingle() { this.query.cardinality = "maybeSingle"; return this; }
    private mutate(operation: string, values?: unknown) {
      this.query.operation = operation;
      this.query.values = values;
      // Some existing callers deliberately discard builders. Defer until filters are chained,
      // and share one execution with await/then so mutations always run exactly once in LAN mode.
      queueMicrotask(() => { void this.execute(); });
      return this;
    }
    insert(values: unknown) { return this.mutate("insert", values); }
    update(values: unknown) { return this.mutate("update", values); }
    delete() { return this.mutate("delete"); }
    private execute() { return this.result ??= post("query", this.query); }
    then<TResult1 = Result, TResult2 = never>(
      fulfilled?: ((value: Result) => TResult1 | PromiseLike<TResult1>) | null,
      rejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ): Promise<TResult1 | TResult2> { return this.execute().then(fulfilled, rejected); }
  }

  function connect() {
    if (source) return;
    const connection = new EventSource(`/api/lan/events?clientId=${clientId}`);
    source = connection;
    connection.onopen = () => {
      if (source !== connection) return;
      ready = true;
      for (const channel of channels) channel.status?.("SUBSCRIBED");
    };
    connection.onerror = () => {
      if (source !== connection) return;
      ready = false;
      for (const channel of channels) channel.status?.("CHANNEL_ERROR");
    };
    connection.onmessage = ({ data }) => {
      if (source !== connection) return;
      let message: WireEvent | null;
      try { message = decodeWireEvent(JSON.parse(data)); }
      catch { message = null; }
      if (!message) {
        console.warn("The LAN server sent an invalid event.");
        return;
      }
      for (const channel of channels) channel.deliver(message);
    };
  }

  class LanChannel {
    get state() { return channels.has(this) && ready ? "joined" : "closed"; }
    readonly socket = { isConnected: () => ready };
    private subscriptions: Subscription[] = [];
    private broadcastCount = 0;
    status?: (status: string) => void;
    constructor(readonly topic: string) {}
    on(type: string, filter: Record<string, string>, callback: Subscription["callback"]) {
      this.subscriptions.push({ type, filter, callback }); return this;
    }
    subscribe(callback?: (status: string) => void) {
      this.status = callback;
      channels.add(this);
      const broadcastCount = this.broadcastCount;
      connect();
      if (ready) queueMicrotask(() => { if (channels.has(this)) this.status?.("SUBSCRIBED"); });
      // A channel can mount after the shared stream was opened, including after a phone refresh.
      void post("replay", { topic: this.topic }).then(({ data }) => {
        if (!channels.has(this) || this.broadcastCount !== broadcastCount) return;
        const message = decodeWireEvent(data);
        if (message?.type === "broadcast") this.deliver(message);
      });
      return this;
    }
    async send(message: { type: string; event: string; payload: unknown }) {
      const { error } = await post("broadcast", { topic: this.topic, ...message });
      return error ? "error" : "ok";
    }
    async httpSend(event: string, payload: unknown) {
      const result = await this.send({ type: "broadcast", event, payload });
      if (result !== "ok") throw new Error("LAN broadcast failed.");
      return { success: true as const };
    }
    deliver(message: WireEvent) {
      for (const { type, filter, callback } of this.subscriptions) {
        if (type === "broadcast" && message.type === "broadcast" && message.topic === this.topic && message.event === filter.event) {
          this.broadcastCount++;
          callback({ payload: message.payload });
        } else if (type === "postgres_changes" && message.type === "postgres_changes" && message.table === filter.table
          && (filter.event === "*" || filter.event === message.eventType)) {
          const match = filter.filter?.match(/^([a-z_]+)=eq\.(.+)$/);
          if (match && (message.new[match[1]] ?? message.old[match[1]]) !== match[2]) continue;
          callback({ eventType: message.eventType, new: message.new, old: message.old });
        }
      }
    }
  }

  return {
    from: (table: string) => new Builder(table),
    rpc: (name: string, args: unknown) => post("rpc", { name, args }),
    channel: (topic: string) => new LanChannel(topic),
    removeChannel: async (channel: LanChannel) => {
      channels.delete(channel);
      if (!channels.size) { source?.close(); source = null; ready = false; }
      return "ok";
    },
  } as unknown as GameTransport;
}
