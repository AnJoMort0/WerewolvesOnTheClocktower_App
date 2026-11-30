import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const source = readFileSync("public/sw.js", "utf8");
const origin = "https://game.example";

function serveWorker() {
  const handlers = new Map<string, (event: {
    request?: { method: string; mode: string; url: string };
    respondWith: (result: Promise<Response>) => void;
    waitUntil: (work: Promise<unknown>) => void;
  }) => void>();
  const cache = { match: vi.fn(), put: vi.fn() };
  const caches = {
    keys: vi.fn().mockResolvedValue(["werewolves-clocktower-shell-v1", "unrelated-cache"]),
    delete: vi.fn().mockResolvedValue(true),
    open: vi.fn().mockResolvedValue(cache),
  };
  const fetch = vi.fn();
  runInNewContext(source, {
    caches, fetch, Response, URL,
    self: {
      addEventListener: (name: string, handler: NonNullable<ReturnType<typeof handlers.get>>) => handlers.set(name, handler),
      location: { origin },
      clients: { claim: vi.fn() },
    },
  });
  const dispatch = (type: string, request?: { method: string; mode: string; url: string }) => {
    const event = { request, respondWith: vi.fn(), waitUntil: vi.fn() };
    const handler = handlers.get(type);
    if (!handler) throw new Error(`Missing service worker event handler for ${type}`);
    handler(event);
    return event;
  };
  return { cache, caches, dispatch, fetch };
}

describe("hosted app shell service worker", () => {
  it("cleans up only its previous cache versions", async () => {
    const worker = serveWorker();
    const event = worker.dispatch("activate");
    await event.waitUntil.mock.calls[0][0];
    expect(worker.caches.delete.mock.calls).toEqual([["werewolves-clocktower-shell-v1"]]);
  });

  it("leaves LAN API and other same-origin data requests to the network", () => {
    const worker = serveWorker();
    for (const path of ["/api/lan/events", "/data"]) {
      const event = worker.dispatch("fetch", { method: "GET", mode: "cors", url: `${origin}${path}` });
      expect(event.respondWith).not.toHaveBeenCalled();
    }
  });

  it("leaves a failed fetch out of the cache and serves the app shell on offline navigation", async () => {
    const worker = serveWorker();
    worker.fetch.mockResolvedValueOnce(new Response("missing", { status: 404 }));
    const asset = worker.dispatch("fetch", { method: "GET", mode: "cors", url: `${origin}/assets/script.js` });
    expect((await asset.respondWith.mock.calls[0][0]).status).toBe(404);
    expect(worker.cache.put).not.toHaveBeenCalled();

    worker.fetch.mockRejectedValueOnce(new TypeError("Offline"));
    const shell = new Response("app shell");
    worker.cache.match.mockResolvedValueOnce(shell);
    const navigation = worker.dispatch("fetch", { method: "GET", mode: "navigate", url: `${origin}/join/example` });
    expect(await navigation.respondWith.mock.calls[0][0]).toBe(shell);
    expect(worker.cache.match).toHaveBeenCalledWith("/index.html");
  });
});
