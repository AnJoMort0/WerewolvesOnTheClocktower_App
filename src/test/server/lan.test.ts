// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { connect } from "node:net";
import { once } from "node:events";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { createGMGameState, encodeGMCheckpoint } from "@/lib/gmGameState";
import { finishParanoidAction, planParanoidAction } from "@/lib/gameplayActions";
import { finalizeDeaths, collectDeadPower } from "@/lib/deathLifecycle";
import { applyAttack } from "@/lib/attackState";
import { createLanServer } from "../../../server/lan/server.mjs";

let root: string;
let lan: ReturnType<typeof createLanServer>;
let base: string;
const streams: AbortController[] = [];

async function start() {
  lan = createLanServer({ distDir: resolve(root, "dist"), dataDir: resolve(root, "data"), joinBaseUrl: () => base, pin: "123456", localHostAccess: false });
  await new Promise<void>(done => lan.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(lan.server.address() as { port: number }).port}`;
}

async function device(host = false) {
  const config = await fetch(`${base}/api/lan/config.js`);
  const cookie = config.headers.get("set-cookie")!.split(";")[0];
  const request = async (path: string, body: object) => {
    const response = await fetch(`${base}/api/lan/${path}`, { method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie, Origin: base }, body: JSON.stringify(body) });
    return { status: response.status, ...await response.json() };
  };
  if (host) expect((await request("host", { pin: "123456" })).status).toBe(200);
  return { cookie, request, query: (body: object) => request("query", body) };
}
const room = async (gm: Awaited<ReturnType<typeof device>>, code = "ABCDE") => (await gm.query({ table: "rooms", operation: "insert", values: { code, language: "en" }, cardinality: "single" })).data;
const player = async (phone: Awaited<ReturnType<typeof device>>, roomId: string, name: string) => (await phone.query({ table: "players", operation: "insert", values: { room_id: roomId, name }, cardinality: "single" })).data;

async function listen(phone: Awaited<ReturnType<typeof device>>, clientId: string) {
  const controller = new AbortController();
  streams.push(controller);
  const response = await fetch(`${base}/api/lan/events?clientId=${clientId}`, { headers: { Cookie: phone.cookie }, signal: controller.signal });
  expect(response.status).toBe(200);
  const reader = response.body!.getReader();
  const messages: Record<string, unknown>[] = [];
  let buffer = "";
  void (async () => {
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) return;
        buffer += new TextDecoder().decode(value);
        let end: number;
        while ((end = buffer.indexOf("\n\n")) !== -1) {
          const line = buffer.slice(0, end); buffer = buffer.slice(end + 2);
          if (line.startsWith("data: ")) messages.push(JSON.parse(line.slice(6)));
        }
      }
    } catch { /* Stream intentionally aborted during cleanup. */ }
  })();
  return messages;
}

beforeEach(async () => {
  root = mkdtempSync(resolve(tmpdir(), "wotct-lan-test-"));
  mkdirSync(resolve(root, "dist"));
  writeFileSync(resolve(root, "dist/index.html"), '<html><head></head><body><script type="module" src="/assets/app.js"></script></body></html>');
  await start();
});
afterEach(async () => {
  vi.restoreAllMocks();
  for (const stream of streams.splice(0)) stream.abort();
  await lan.close();
  if (!root.startsWith(resolve(tmpdir(), "wotct-lan-test-"))) throw new Error("Unexpected test directory");
  rmSync(root, { recursive: true, force: true });
});

it("atomically removes only a generated lobby player, preserves sparse seating and rejects stale/concurrent removals", async () => {
  const gm = await device(true), gm2 = await device(true), game = await room(gm);
  const seated = "7e57c0de-1234-4123-8123-123456789abc", unseated = "7e57c0de-1234-4123-8123-123456789abd";
  const real = await player(gm, game.id, "Teste1");
  await gm.query({ table: "players", operation: "insert", values: [
    { id: seated, room_id: game.id, name: "Renamed generated", seat_position: 4 },
    { id: unseated, room_id: game.id, name: "Generated", seat_position: null },
  ] });
  const checkpoint = encodeGMCheckpoint(createGMGameState());
  const remove = (client: typeof gm, id: string, expectedRevision: number, removeTestPlayerId: string) => client.request("rpc", {
    name: "remove_test_player", args: { p_room_id: game.id, p_command: { id, expectedRevision, checkpoint, removeTestPlayerId } },
  });
  expect((await remove(gm, "real", 0, real.id)).status).toBe(400);
  const concurrent = await Promise.all([remove(gm, "seated", 0, seated), remove(gm2, "unseated", 0, unseated)]);
  expect(concurrent.map(result => result.data.status).sort()).toEqual(["saved", "stale"]);
  const winner = concurrent[0].data.status === "saved" ? seated : unseated;
  const remaining = winner === seated ? unseated : seated;
  const retryId = winner === seated ? "seated" : "unseated";
  expect((await remove(gm2, retryId, 0, winner)).data.status).toBe("duplicate");
  const current = (await gm.query({ table: "players", filters: [["room_id", game.id]] })).data;
  expect(current).toHaveLength(2);
  expect(current.find((p: { id: string }) => p.id === real.id)).toMatchObject({ name: "Teste1", seat_position: null });
  expect(current.find((p: { id: string }) => p.id === remaining).seat_position).toBe(remaining === seated ? 4 : null);
  expect((await remove(gm, "second", 1, remaining)).data.status).toBe("saved");
  await lan.close(); await start();
  const recovered = await device(true);
  expect((await recovered.query({ table: "players", filters: [["room_id", game.id]] })).data).toEqual([real]);
  const saved = await recovered.request("rpc", { name: "read_gm_checkpoint", args: { p_room_id: game.id } });
  expect(saved.data.revision).toBe(2);
});

it("lets a display disclose only confirmed final roles without acquiring GM access", async () => {
  const gm = await device(true), display = await device();
  const game = await room(gm);
  await display.query({ table: "rooms", filters: [["id", game.id]] });
  const state = createGMGameState();
  const rpc = (name: string, args: object) => display.request("rpc", { name, args });
  const args = { p_room_id: game.id, p_enabled: true, p_expected_revision: 1, p_command_id: "display-reveal" };
  await gm.request("rpc", { name: "commit_gm_checkpoint", args: { p_room_id: game.id,
    p_command: { id: "initial", expectedRevision: 0, checkpoint: encodeGMCheckpoint(state) } } });
  expect((await rpc("set_room_display_roles", args)).status).toBe(403);
  expect((await rpc("read_gm_checkpoint", { p_room_id: game.id })).status).toBe(403);
  await gm.query({ table: "rooms", operation: "update", filters: [["id", game.id]], values: {
    status: "finished", game_over_state: { kind: "village", finalRoles: { exiled: "t01" } },
  } });
  expect((await rpc("set_room_display_roles", args)).data.status).toBe("saved");
  expect((await rpc("set_room_display_roles", args)).data.status).toBe("duplicate");
  expect((await rpc("set_room_display_roles", { ...args, p_command_id: "stale", p_enabled: false })).data.status).toBe("stale");
  expect((await rpc("set_room_display_roles", { ...args, p_command_id: "hide", p_enabled: false, p_expected_revision: 2 })).data.status).toBe("saved");
  expect((await rpc("read_gm_checkpoint", { p_room_id: game.id })).status).toBe(403);
  const saved = await gm.request("rpc", { name: "read_gm_checkpoint", args: { p_room_id: game.id } });
  expect(saved.data.checkpoint.state.displayRoles).toBeNull();
  expect(saved.data.revision).toBe(3);
});

describe("offline LAN server", () => {
  it("signals private-only commits to independent devices once, after durable storage", async () => {
    const gmA = await device(true), gmB = await device(true), display = await device();
    const game = await room(gmA);
    for (const client of [gmB, display]) await client.query({ table: "rooms", filters: [["id", game.id]] });
    const messages = await listen(display, "d".repeat(32));
    const command = { id: "private-only", expectedRevision: 0, checkpoint: { version: 1, state: { private: "never broadcast" } } };
    const commit = (sender = gmA, planned = command) => sender.request("rpc", {
      name: "commit_gm_checkpoint", args: { p_room_id: game.id, p_command: planned },
    });
    const temporaryFile = `${lan.databaseFile}.tmp`;
    mkdirSync(temporaryFile);
    try { expect((await commit()).status).toBe(503); }
    finally { rmdirSync(temporaryFile); }
    expect(messages).toHaveLength(0);
    const results = await Promise.all([commit(), commit(gmB, { ...command, id: "conflict" })]);
    expect(results.map(result => result.data.status).sort()).toEqual(["saved", "stale"]);
    await expect.poll(() => messages.length).toBe(1);
    expect(messages[0]).toMatchObject({ table: "rooms", eventType: "UPDATE", new: { checkpoint_revision: 1 } });
    expect(JSON.stringify(messages)).not.toContain("never broadcast");
    const winner = results[0].data.status === "saved" ? command : { ...command, id: "conflict" };
    expect((await commit(gmA, winner)).data.status).toBe("duplicate");
    expect(messages).toHaveLength(1);
    await lan.close();
    await start();
    const recovered = await device(true);
    expect((await recovered.query({ table: "rooms", columns: "checkpoint_revision", filters: [["id", game.id]], cardinality: "single" })).data)
      .toEqual({ checkpoint_revision: 1 });
  });

  it("deletes by creation time across all statuses, including associated offline state", async () => {
    const gm = await device(true), phone = await device();
    const games = [];
    for (const code of ["AAAAA","BBBBB","CCCCC","DDDDD"]) games.push(await room(gm,code));
    const old = games[0], keep = games[3];
    const alice = await player(phone, old.id, "Alice");
    await player(phone, keep.id, "Bob");
    await gm.request("broadcast", { topic: `phone-${old.id}-${alice.id}`, event: "state", payload: { revision: 1 } });
    await gm.request("snapshots", { [`wotct_runtime_${old.id}`]: "{}", [`wotct_runtime_${keep.id}`]: "{}" });
    for (const game of [old, keep]) {
      const saved = await gm.request("rpc", { name: "commit_gm_checkpoint", args: { p_room_id: game.id,
        p_command: { id: "setup", expectedRevision: 0, checkpoint: encodeGMCheckpoint(createGMGameState()) } } });
      expect(saved.data.status).toBe("saved");
    }
    const file = lan.databaseFile;
    await lan.close();
    const db = JSON.parse(readFileSync(file, "utf8"));
    expect(Object.keys(db.broadcasts)).toHaveLength(1);
    for (const [index, status] of ["playing", "lobby", "finished"].entries()) {
      db.rooms[index].status = status;
      db.rooms[index].created_at = new Date(Date.now() - 25 * 3600000).toISOString();
    }
    writeFileSync(file, JSON.stringify(db));
    await start();
    const host = await device(true);
    const operation = { name: "delete_expired_game_rooms", args: { p_room_id: old.id } };
    expect((await (await device()).request("rpc", operation)).status).toBe(403);
    expect((await host.request("rpc", operation)).data).toEqual([{ deleted_count: 3, current_deleted: true }]);
    expect((await host.request("rpc", operation)).data).toEqual([{ deleted_count: 0, current_deleted: false }]);
    const after = JSON.parse(readFileSync(file, "utf8"));
    expect(after.rooms).toMatchObject([{ id: keep.id }]);
    expect(after.players).toMatchObject([{ name: "Bob" }]);
    expect(Object.keys(after.gmCheckpoints)).toEqual([keep.id]);
    expect(Object.keys(after.snapshots)).toEqual([`wotct_runtime_${keep.id}`]);
    expect(after.broadcasts).toEqual({});
  });

  it("lets phones read server time but limits timer mutations to the GM", async () => {
    const gm = await device(true), phone = await device();
    const game = await room(gm);
    const clock = await phone.request("rpc", { name: "get_server_time" });
    expect(clock.status).toBe(200);
    expect(Math.abs(clock.data - Date.now())).toBeLessThan(5_000);
    const denied = await phone.request("rpc", { name: "transition_room_timer", args: {
      p_room_id: game.id, p_action: "set_phase", p_expected_revision: 0,
      p_mutation_id: "phase-1", p_phase: "day", p_phase_number: 1, p_beginner_mode: false,
    } });
    expect(denied.status).toBe(403);
    expect((await gm.query({ table: "rooms", filters: [["id", game.id]], cardinality: "single" })).data.timer_state).toBeNull();
  });

  it("writes phase and timer atomically, ignores duplicates, and rejects stale revisions", async () => {
    const gm = await device(true), phone = await device();
    const game = await room(gm);
    await player(phone, game.id, "Alice");
    const messages = await listen(phone, "f".repeat(32));
    const run = (args: object) => gm.request("rpc", { name: "transition_room_timer", args: { p_room_id: game.id, ...args } });
    const first = await run({ p_action: "set_phase", p_expected_revision: 0,
      p_mutation_id: "phase-day", p_phase: "day", p_phase_number: 1, p_beginner_mode: false });
    expect(first.data).toMatchObject({ changed: true, phaseState: { phase: "day", number: 1 },
      timerState: { version: 2, revision: 1, phase: "day", status: "paused", remainingMs: 300_000 } });
    await expect.poll(() => messages.length).toBe(1);
    expect(messages[0]).toMatchObject({ type: "postgres_changes", eventType: "UPDATE",
      new: { phase_state: { phase: "day", number: 1 }, timer_state: { phase: "day", revision: 1 } } });
    expect((await run({ p_action: "set_phase", p_expected_revision: 0,
      p_mutation_id: "phase-day", p_phase: "day", p_phase_number: 1, p_beginner_mode: false })).data.changed).toBe(false);
    expect((await run({ p_action: "set_phase", p_expected_revision: 0,
      p_mutation_id: "old-phase", p_phase: "tribunal", p_phase_number: 1, p_beginner_mode: false })).status).toBe(409);
    expect((await run({ p_action: "set_phase", p_expected_revision: 1,
      p_mutation_id: "same-phase", p_phase: "day", p_phase_number: 1, p_beginner_mode: false })).data.changed).toBe(false);
    expect(messages).toHaveLength(1);

    const mode = await run({ p_action: "set_phase", p_expected_revision: 1,
      p_mutation_id: "mode-on", p_phase: "day", p_phase_number: 1, p_beginner_mode: true });
    expect(mode.data).toMatchObject({ changed: true, phaseState: { beginnerMode: true },
      timerState: { phase: "day", revision: 2, status: "paused", remainingMs: 300_000 } });
    expect((await run({ p_action: "set_phase", p_expected_revision: 1,
      p_mutation_id: "mode-off-stale", p_phase: "day", p_phase_number: 1, p_beginner_mode: false })).status).toBe(409);
    const tribunal = await run({ p_action: "set_phase", p_expected_revision: 2,
      p_mutation_id: "tribunal", p_phase: "tribunal", p_phase_number: 1, p_beginner_mode: true });
    expect(tribunal.data).toMatchObject({ changed: true, phaseState: { phase: "tribunal" },
      timerState: { phase: "tribunal", revision: 3, status: "paused", remainingMs: 180_000 } });
    await expect.poll(() => messages.length).toBe(3);
    expect(messages[2]).toMatchObject({ new: { phase_state: { phase: "tribunal" }, timer_state: { phase: "tribunal" } } });
    expect((await gm.query({ table: "rooms", filters: [["id", game.id]], cardinality: "single" })).data.timer_state).toEqual(tribunal.data.timerState);
  });

  it("uses server deadlines for pause, resume and completion with no tick writes", async () => {
    const gm = await device(true), phone = await device();
    const game = await room(gm);
    await player(phone, game.id, "Alice");
    const messages = await listen(phone, "1".repeat(32));
    const run = (action: string, revision: number, id: string, extra: object = {}) => gm.request("rpc", {
      name: "transition_room_timer", args: { p_room_id: game.id, p_action: action,
        p_expected_revision: revision, p_mutation_id: id, p_phase: "day", p_phase_number: 1,
        p_beginner_mode: false, ...extra },
    });
    const clock = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    await run("set_phase", 0, "phase");
    const started = await run("start", 1, "start");
    expect(started.data).toMatchObject({ changed: true, serverNowMs: 1_000_000,
      timerState: { revision: 2, status: "running", remainingMs: 300_000,
        deadlineAt: new Date(1_300_000).toISOString() } });
    await expect.poll(() => messages.length).toBe(2);
    clock.mockReturnValue(1_006_500);
    expect((await run("complete", 2, "too-early")).data.changed).toBe(false);
    const paused = await run("pause", 2, "pause");
    expect(paused.data.timerState).toMatchObject({ revision: 3, status: "paused", remainingMs: 293_500, deadlineAt: null });
    clock.mockReturnValue(1_100_000);
    const resumed = await run("start", 3, "resume");
    expect(resumed.data.timerState).toMatchObject({ revision: 4, status: "running", remainingMs: 293_500,
      deadlineAt: new Date(1_393_500).toISOString() });
    clock.mockReturnValue(1_393_500);
    const completed = await run("complete", 4, "complete");
    expect(completed.data.timerState).toMatchObject({ revision: 5, status: "done", remainingMs: 0, deadlineAt: null });
    expect((await run("complete", 4, "complete")).data.changed).toBe(false);
    await expect.poll(() => messages.length).toBe(5);
    clock.mockReturnValue(1_500_000);
    expect((await gm.query({ table: "rooms", filters: [["id", game.id]], cardinality: "single" })).data.timer_state.status).toBe("done");
    expect(messages).toHaveLength(5);
    expect(JSON.parse(readFileSync(lan.databaseFile, "utf8")).rooms[0].timer_state.status).toBe("done");
  });

  it("updates duration and timer together, makes unchanged resets free, and serializes conflicting commands", async () => {
    const gm = await device(true);
    const game = await room(gm);
    const run = (action: string, revision: number, id: string, extra: object = {}) => gm.request("rpc", {
      name: "transition_room_timer", args: { p_room_id: game.id, p_action: action,
        p_expected_revision: revision, p_mutation_id: id, p_phase: "day", p_phase_number: 1,
        p_beginner_mode: false, ...extra },
    });
    expect(game.timer_defaults).toEqual({ day: 300, tribunal: 180 });
    // A saved room from an older LAN server can omit its configured defaults.
    await gm.query({ table: "rooms", operation: "update", filters: [["id", game.id]], values: { timer_defaults: {} } });
    await run("set_phase", 0, "phase");
    const defaultOnly = await run("set_duration", 1, "default-only", { p_duration_seconds: 300 });
    expect(defaultOnly.data).toMatchObject({ changed: true, timerDefaults: { day: 300 },
      timerState: { revision: 2, status: "paused", remainingMs: 300_000 } });
    expect((await run("start", 1, "stale-after-default")).status).toBe(409);
    const duration = await run("set_duration", 2, "duration", { p_duration_seconds: 90 });
    expect(duration.data).toMatchObject({ changed: true, timerDefaults: { day: 90 },
      timerState: { revision: 3, status: "paused", remainingMs: 90_000 } });
    expect((await run("reset", 3, "same-reset")).data.changed).toBe(false);
    expect((await run("set_duration", 3, "same-duration", { p_duration_seconds: 90 })).data.changed).toBe(false);
    const [first, second] = await Promise.all([run("start", 3, "start-a"), run("start", 3, "start-b")]);
    expect([first.status, second.status].sort()).toEqual([200, 409]);
    const saved = (await gm.query({ table: "rooms", filters: [["id", game.id]], cardinality: "single" })).data;
    expect(saved.timer_defaults.day).toBe(90);
    expect(saved.timer_state).toMatchObject({ revision: 4, status: "running" });
    expect((await run("pause", 4, "wrong-phase", { p_phase: "tribunal" })).error.message).toBe("TIMER_PHASE_MISMATCH");
    expect((await run("set_duration", 4, "bad-duration", { p_duration_seconds: 0 })).error.message).toBe("TIMER_INVALID_DURATION");
    const editedWhileRunning = await run("set_duration", 4, "shorter", { p_duration_seconds: 60 });
    expect(editedWhileRunning.data).toMatchObject({ timerDefaults: { day: 60 },
      timerState: { revision: 5, status: "paused", remainingMs: 60_000 } });
    await run("start", 5, "restart");
    expect((await run("reset", 6, "reset")).data.timerState).toMatchObject({
      revision: 7, status: "paused", remainingMs: 60_000,
    });
    const night = await run("set_phase", 7, "night", { p_phase: "night", p_phase_number: 2 });
    expect(night.data).toMatchObject({ phaseState: { phase: "night", number: 2 },
      timerState: { revision: 8, phase: "night", status: "inactive", remainingMs: 0 } });
    expect((await run("start", 8, "old-day")).error.message).toBe("TIMER_PHASE_MISMATCH");
  });

  it("keeps a running server deadline across a LAN server restart", async () => {
    const gm = await device(true);
    const game = await room(gm);
    const args = { p_room_id: game.id, p_phase: "day", p_phase_number: 1, p_beginner_mode: false };
    await gm.request("rpc", { name: "transition_room_timer", args: {
      ...args, p_action: "set_phase", p_expected_revision: 0, p_mutation_id: "phase",
    } });
    const running = await gm.request("rpc", { name: "transition_room_timer", args: {
      ...args, p_action: "start", p_expected_revision: 1, p_mutation_id: "start",
    } });
    await lan.close();
    await start();
    const restoredGM = await device(true);
    const restored = (await restoredGM.query({ table: "rooms", filters: [["id", game.id]], cardinality: "single" })).data;
    expect(restored.timer_state).toEqual(running.data.timerState);
    expect(Date.parse(restored.timer_state.deadlineAt)).toBeGreaterThan(Date.now());
  });
  it("stops with connected phones and an unfinished request, preserving the room for restart", async () => {
    const gm = await device(true), phone = await device();
    const game = await room(gm);
    await listen(phone, "e".repeat(32));
    const socket = connect((lan.server.address() as { port: number }).port, "127.0.0.1");
    socket.on("error", () => {});
    try {
      await once(socket, "connect");
      const received = once(lan.server, "request");
      socket.write("POST /api/lan/query HTTP/1.1\r\nHost: localhost\r\nContent-Length: 100\r\n\r\n{");
      await received;
      await lan.close();
    } finally { socket.destroy(); }
    await start();
    const restoredGM = await device(true);
    expect((await restoredGM.query({ table: "rooms", filters: [["id", game.id]], cardinality: "single" })).data.id).toBe(game.id);
  });

  it("serves direct routes with LAN configuration before the app, without a cloud account", async () => {
    const response = await fetch(`${base}/gm/room`);
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html.indexOf("window.__WOTCT_LAN__")).toBeGreaterThan(-1);
    expect(html.indexOf("window.__WOTCT_LAN__")).toBeLessThan(html.indexOf('type="module"'));
    expect((await fetch(`${base}/api/lan/config.js`)).headers.get("cache-control")).toBe("no-store");
  });

  it("requires GM access and protects game state while allowing joining and readiness", async () => {
    const gm = await device(true), phone = await device(), other = await device();
    expect((await phone.query({ table: "rooms", operation: "insert", values: { code: "ABCDE" } })).status).toBe(403);
    const game = await room(gm);
    expect((await gm.query({ table: "rooms", operation: "insert", values: { code: "ABCDE" } })).error.code).toBe("23505");
    const alice = await player(phone, game.id, "Alice");
    const bob = await player(other, game.id, "Bob");
    expect((await phone.query({ table: "players", operation: "update", filters: [["id", alice.id]], values: { is_ready: true } })).error).toBeNull();
    expect((await phone.query({ table: "players", operation: "update", filters: [["id", bob.id]], values: { is_alive: false } })).status).toBe(403);
    expect((await phone.query({ table: "rooms", operation: "update", filters: [["id", game.id]], values: { status: "finished" } })).status).toBe(403);
    expect((await gm.query({ table: "players", operation: "update", filters: [["id", alice.id]], values: { character: "v26", seat_position: 1 } })).error).toBeNull();
    const own = await phone.query({ table: "players", operation: "select", filters: [["id", alice.id]], columns: "character,is_ready", cardinality: "single" });
    expect(own.data).toEqual({ character: "v26", is_ready: true });
    await gm.query({ table: "rooms", operation: "update", filters: [["id", game.id]], values: { status: "playing" } });
    expect((await phone.query({ table: "players", operation: "insert", values: { room_id: game.id, name: "Late" } })).status).toBe(403);
    const late = (await phone.query({
      table: "players",
      operation: "insert",
      values: { room_id: game.id, name: "Late", is_traveller: true, traveller_state: "requested" },
      cardinality: "single",
    })).data;
    expect(late).toMatchObject({ is_traveller: true, traveller_state: "requested", traveller_role: null });
    expect((await phone.query({ table: "players", operation: "update", filters: [["id", late.id]], values: { traveller_state: "ready" } })).status).toBe(403);
    await gm.query({
      table: "players",
      operation: "update",
      filters: [["id", late.id]],
      values: { traveller_state: "revealing", traveller_role: "t04", traveller_alignment: "evil", character: "t04" },
    });
    expect((await phone.query({ table: "players", operation: "update", filters: [["id", late.id]], values: { traveller_state: "ready" } })).error).toBeNull();
    for (const role of ["t04", "t05", "t99"]) {
      expect((await gm.query({ table: "players", operation: "update", filters: [["id", late.id]], values: { traveller_role: role } })).error).toBeNull();
    }
    expect((await other.query({ table: "players", operation: "update", filters: [["id", late.id]], values: { traveller_state: "ready" } })).status).toBe(403);
    expect((await phone.query({ table: "players", operation: "select", filters: [["id", "missing"]], cardinality: "maybeSingle" })).data).toBeNull();
  });

  it("relays phone actions and reveals through room-scoped streams, skips the sender and blocks forged GM messages", async () => {
    const gm = await device(true), phone = await device(), outsider = await device();
    const game = await room(gm), anotherGame = await room(gm, "FGHIJ");
    const alice = await player(phone, game.id, "Alice");
    await player(outsider, anotherGame.id, "Other table");
    const gmId = "a".repeat(32), phoneId = "b".repeat(32);
    const gmMessages = await listen(gm, gmId), phoneMessages = await listen(phone, phoneId), outsiderMessages = await listen(outsider, "c".repeat(32));
    const topic = `phone-${game.id}-${alice.id}`;
    expect((await phone.request("broadcast", { topic, event: "request", payload: { type: "confirm" }, clientId: phoneId })).error).toBeNull();
    await expect.poll(() => gmMessages.filter(message => message.type === "broadcast").length).toBe(1);
    expect(phoneMessages).toHaveLength(0);
    expect(outsiderMessages).toHaveLength(0);
    expect((await phone.request("broadcast", { topic, event: "state", payload: {} })).status).toBe(403);
    const payload = { revision: 1, session: { mode: PHONE_MODE.MONKEY_TAMER_REVEAL, monkeyReveal: { roleId: "e01", evil: true } } };
    await gm.request("broadcast", { topic, event: "state", payload, clientId: gmId });
    await expect.poll(() => phoneMessages.length).toBe(1);
    expect(phoneMessages[0].payload).toEqual(payload);
    expect((await phone.request("replay", { topic })).data.payload).toEqual(payload);
    expect((await outsider.request("replay", { topic })).data).toBeNull();
  });

  it("accepts an Archangel character guess without requiring a player ID", async () => {
    const gm = await device(true), phone = await device();
    const game = await room(gm), actor = await player(phone, game.id, "Archangel");
    const result = await phone.query({ table: "rooms", operation: "update", filters: [["id", game.id]], values: {
      player_action_state: { version: 1, powerUses: {}, requests: [{
        id: "archangel-guess", kind: "t09-resurrect", actorPlayerId: actor.id, targetPlayerId: "v01",
      }] },
    } });
    expect(result.error).toBeNull();
    const saved = await gm.query({ table: "rooms", filters: [["id", game.id]], cardinality: "single" });
    expect(saved.data.player_action_state.requests[0].targetPlayerId).toBe("v01");
  });

  it("merges simultaneous day requests without losing another player's request or changing charge counts", async () => {
    const gm = await device(true), phone = await device(), other = await device();
    const game = await room(gm), alice = await player(phone, game.id, "Alice"), bob = await player(other, game.id, "Bob");
    const send = (sender: Awaited<ReturnType<typeof device>>, actor: string, id: string) => sender.query({ table: "rooms", operation: "update", filters: [["id", game.id]], values: { player_action_state: { version: 1, powerUses: { v10: { [actor]: 999 } }, requests: [{ id, kind: "v10-assassinate", actorPlayerId: actor, targetPlayerId: bob.id }] } } });
    const results = await Promise.all([send(phone, alice.id, "one"), send(other, bob.id, "two")]);
    expect(results.every(result => !result.error)).toBe(true);
    const latest = await gm.query({ table: "rooms", filters: [["id", game.id]], cardinality: "single" });
    expect(latest.data.player_action_state.requests.map((request: { id: string }) => request.id).sort()).toEqual(["one", "two"]);
    expect(latest.data.player_action_state.powerUses).toEqual({});
    await send(phone, alice.id, "one");
    expect((await gm.query({ table: "rooms", filters: [["id", game.id]], cardinality: "single" })).data.player_action_state.requests).toHaveLength(2);
  });

  it("accepts a Bone Collector phone request and resolves it without losing a concurrent request", async () => {
    const gm = await device(true), phone = await device(), other = await device();
    const game = await room(gm), boneCollector = await player(phone, game.id, "Bone Collector");
    const paranoid = await player(other, game.id, "Paranoid");
    const rpc = (sender: Awaited<ReturnType<typeof device>>, name: string, args: object) => (
      sender.request("rpc", { name, args: { p_room_id: game.id, ...args } })
    );
    const copy = { id: "copy", kind: "t05-copy", actorPlayerId: boneCollector.id, targetPlayerId: boneCollector.id };
    const submitCopy = () => rpc(phone, "submit_room_player_action", { p_request: copy });
    expect((await submitCopy()).data).toMatchObject({ status: "submitted", state: { version: 1, revision: 1, requests: [copy] } });
    expect((await submitCopy()).data).toMatchObject({ status: "already-pending", state: { revision: 1 } });

    const decision = { p_request_id: "copy", p_mutation_id: "gm-original", p_accepted: false };
    expect((await rpc(phone, "resolve_room_player_action", decision)).status).toBe(403);
    const paranoidRequest = { id: "assassinate", kind: "v10-assassinate", actorPlayerId: paranoid.id, targetPlayerId: boneCollector.id };
    const [resolution, submission] = await Promise.all([
      rpc(gm, "resolve_room_player_action", decision),
      rpc(other, "submit_room_player_action", { p_request: paranoidRequest }),
    ]);
    expect(resolution.data).toMatchObject({ status: "resolved", resolution: { mutationId: "gm-original", accepted: false } });
    expect(submission.data.status).toBe("submitted");
    expect((await rpc(gm, "resolve_room_player_action", { ...decision, p_mutation_id: "gm-retry", p_accepted: true })).data).toMatchObject({
      status: "already-resolved", resolution: { mutationId: "gm-original", accepted: false },
      state: { revision: 3, requests: [paranoidRequest] },
    });
    expect((await submitCopy()).data.status).toBe("already-resolved");

    const staleSync = await rpc(gm, "sync_room_player_actions", {
      p_expected_revision: 2, p_remove_request_ids: ["assassinate"], p_power_uses: { v10: { [paranoid.id]: 99 } },
    });
    expect(staleSync.data).toMatchObject({ status: "stale", state: { revision: 3, requests: [paranoidRequest], powerUses: {} } });
    const approved = await rpc(gm, "resolve_room_player_action", {
      p_request_id: "assassinate", p_mutation_id: "approve", p_accepted: true, p_power_uses: 1,
    });
    expect(approved.data).toMatchObject({ status: "resolved", resolution: { mutationId: "approve", accepted: true, uses: 1 },
      state: { revision: 4, requests: [], powerUses: { v10: { [paranoid.id]: 1 } } } });
    expect(JSON.parse(readFileSync(lan.databaseFile, "utf8")).rooms[0].player_action_state).toEqual(approved.data.state);

    const nextCopy = { ...copy, id: "new-copy" };
    expect((await rpc(phone, "submit_room_player_action", { p_request: nextCopy })).data.status).toBe("submitted");
    const synced = await rpc(gm, "sync_room_player_actions", {
      p_expected_revision: 5, p_remove_request_ids: [nextCopy.id], p_power_uses: { v18: { [paranoid.id]: 2 } },
    });
    expect(synced.data).toMatchObject({ status: "synced", state: { revision: 6, requests: [],
      powerUses: { v10: { [paranoid.id]: 1 }, v18: { [paranoid.id]: 2 } } } });
  });

  it("reports a failed LAN save without applying it or announcing a room change", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const gm = await device(true), phone = await device();
    const game = await room(gm);
    await player(phone, game.id, "Alice");
    const messages = await listen(phone, "c".repeat(32));
    const temporaryFile = `${lan.databaseFile}.tmp`;
    const args = {
      p_room_id: game.id, p_action: "set_phase", p_expected_revision: 0,
      p_mutation_id: "first-phase", p_phase: "night", p_phase_number: 1, p_beginner_mode: false,
    };
    // A directory at the temporary-file path makes the next replacement fail.
    mkdirSync(temporaryFile);
    try {
      const failed = await gm.request("rpc", { name: "transition_room_timer", args });
      expect(failed).toMatchObject({ status: 503, error: { code: "LAN_PERSISTENCE" } });
      const current = await gm.query({ table: "rooms", filters: [["id", game.id]], cardinality: "single" });
      expect(current.data).toMatchObject({ phase_state: null, timer_state: null });
      expect(JSON.parse(readFileSync(lan.databaseFile, "utf8")).rooms[0]).toMatchObject({ phase_state: null, timer_state: null });
      expect(messages).toEqual([]);
    } finally { rmdirSync(temporaryFile); }
    const retried = await gm.request("rpc", { name: "transition_room_timer", args });
    expect(retried.data).toMatchObject({ changed: true, timerState: { revision: 1 } });
    await expect.poll(() => messages.length).toBe(1);
  });

  it("atomically corrects queue uses with a checkpoint, preserves concurrent requests, and rolls back invalid operations", async () => {
    const gm = await device(true), phone = await device();
    const game = await room(gm), other = await room(gm, "OTHER");
    const actor = await player(phone, game.id, "Actor"), target = await player(phone, game.id, "Target"), outsider = await player(phone, other.id, "Outside");
    const rpc = (name: string, args: object = {}, sender = gm) => sender.request("rpc", { name, args: { p_room_id: game.id, ...args } });
    for (const id of ["old", "concurrent"]) expect((await rpc("submit_room_player_action", { p_request: { id, kind: "v10-assassinate", actorPlayerId: id === "old" ? actor.id : target.id, targetPlayerId: id === "old" ? target.id : actor.id } }, phone)).status).toBe(200);
    const checkpoint = { version: 12, state: { corrected: true } };
    const command = { id: "correction", expectedRevision: 0, checkpoint, players: [{ id: target.id, is_alive: false }],
      decision: { requestId: "old", accepted: true, uses: 2 }, actionSync: { removeRequestIds: [], powerUses: { v10: { [actor.id]: 1 } } } };
    const invalid = await rpc("commit_gm_checkpoint", { p_command: { ...command, actionSync: { ...command.actionSync, powerUses: { v10: { [outsider.id]: 1 } } } } });
    expect(invalid.status).toBe(400);
    expect((await rpc("read_gm_checkpoint")).data).toMatchObject({ revision: 0, checkpoint: null });
    expect((await gm.query({ table: "players", filters: [["id", target.id]], cardinality: "single" })).data.is_alive).toBe(true);
    const saved = await rpc("commit_gm_checkpoint", { p_command: command });
    expect(saved.data).toMatchObject({ status: "saved", playerActionState: { requests: [{ id: "concurrent" }], powerUses: { v10: { [actor.id]: 1 } } } });
    expect((await rpc("commit_gm_checkpoint", { p_command: command })).data.status).toBe("duplicate");
    await lan.close(); await start();
    const recoveredGM = await device(true);
    expect((await rpc("read_gm_checkpoint", {}, recoveredGM)).data).toMatchObject({ checkpoint, revision: 1,
      playerActionState: { powerUses: { v10: { [actor.id]: 1 } }, requests: [{ id: "concurrent" }] } });
  });

  it("commits approval, phase, roster and checkpoint once and recovers them after restart", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const gm = await device(true), phone = await device();
    const game = await room(gm), other = await room(gm, "OTHER");
    const alice = await player(phone, game.id, "Alice"), bob = await player(phone, game.id, "Bob");
    const outsider = await player(phone, other.id, "Outside");
    const rpc = (name: string, args: object = {}, sender = gm) =>
      sender.request("rpc", { name, args: { p_room_id: game.id, ...args } });
    const submitted = await rpc("submit_room_player_action", {
      p_request: { id: "request", kind: "v10-assassinate", actorPlayerId: alice.id, targetPlayerId: bob.id },
    }, phone);
    expect(submitted.data.status).toBe("submitted");
    const privateState = createGMGameState();
    privateState.chronicle = [{ id: "public", cycle: 1, name: "Guest", kind: "arrival" }];
    privateState.nightNumber = 2;
    privateState.gameplay.cycle.nightNumber = 2;
    privateState.roleAssignments[alice.id] = "v10";
    const action = planParanoidAction(privateState, { actorId: alice.id, targetId: bob.id, poisoned: false, randomTargetIds: [], requestId: "request" })!;
    action.result.outcome = "successful";
    const command = {
      id: "command", expectedRevision: 0,
      checkpoint: encodeGMCheckpoint(collectDeadPower(finalizeDeaths(finishParanoidAction(applyAttack(privateState, {
        id: action.id, attackKind: "individual", source: { kind: "player", playerId: alice.id, powerId: action.power.id, mechanicalRole: "v10", label: "v10" },
        targetId: bob.id, selectedTargetId: bob.id, blocked: false, intrinsicProtection: false, bypassProtection: false, observations: [],
      }).state, action, []), [bob.id]), "collector", bob.id, "v01")),
      players: [{ id: alice.id, character: "a05" }, { id: bob.id, is_alive: false, character: "v10" }],
      decision: { requestId: "request", accepted: true, uses: 1 },
      phase: { phase: "night", number: 2, beginnerMode: false, expectedTimerRevision: 0 },
    };
    const commit = (p_command: unknown = command) => rpc("commit_gm_checkpoint", { p_command });
    for (const checkpoint of [
      null, {}, { version: 0, state: {} }, { version: 1.5, state: {} }, { version: "5", state: {} },
      { version: 5, state: [] }, { version: 5, state: null }, { version: 5, state: {}, extra: true },
      { version: 5, state: { data: "x".repeat(750000) } },
      JSON.parse('{"version":5,"state":{"__proto__":{"polluted":true}}}'),
    ]) expect((await commit({ ...command, checkpoint })).status).toBe(400);
    expect((await commit({ ...command, players: [...command.players, { id: outsider.id, character: "v01" }] })).status).toBe(400);
    const temporaryFile = `${lan.databaseFile}.tmp`;
    mkdirSync(temporaryFile);
    try {
      expect((await commit()).status).toBe(503);
      expect((await rpc("read_gm_checkpoint")).data).toMatchObject({
        revision: 0, checkpoint: null, phaseState: null,
        playerActionState: { requests: [expect.objectContaining({ id: "request" })], powerUses: {} },
      });
      expect((await gm.query({ table: "players", filters: [["id", bob.id]], cardinality: "single" })).data.is_alive).toBe(true);
    } finally { rmdirSync(temporaryFile); }
    expect((await commit()).data).toMatchObject({ status: "saved", revision: 1, timerState: { phaseNumber: 2 } });
    expect((await commit()).data).toMatchObject({ status: "duplicate", revision: 1,
      playerActionState: { requests: [], powerUses: { v10: { [alice.id]: 1 } } } });
    expect((await commit({ ...command, id: "old-tab" })).data).toEqual({ status: "stale", revision: 1 });
    expect((await commit({ ...command, id: "old-timer", expectedRevision: 1 })).data).toEqual({ status: "stale", revision: 1 });
    expect((await commit({ ...command, id: "reordered-request", expectedRevision: 1, phase: undefined })).data)
      .toEqual({ status: "stale", revision: 1 });
    expect((await gm.query({ table: "players", filters: [["id", bob.id]], cardinality: "single" })).data)
      .toMatchObject({ is_alive: false, character: "v10" });
    expect((await gm.query({ table: "players", filters: [["id", alice.id]], cardinality: "single" })).data.character).toBe("a05");
    await lan.close();
    await start();
    const replacementGM = await device(true);
    expect((await rpc("read_gm_checkpoint", {}, replacementGM)).data).toMatchObject({
      revision: 1, checkpoint: command.checkpoint, phaseState: { number: 2 }, timerState: { phaseNumber: 2 },
    });
    expect((await replacementGM.query({ table: "players", filters: [["id", bob.id]], cardinality: "single" })).data.is_alive).toBe(false);
    const returning = await device();
    const projection = { table: "gm_checkpoints", columns: "revision,chronicle:checkpoint->state->chronicle",
      filters: [["room_id", game.id]], cardinality: "maybeSingle" };
    expect((await returning.query(projection)).status).toBe(403);
    await returning.query({ table: "rooms", columns: "id", filters: [["id", game.id]] });
    expect((await returning.query(projection)).data).toEqual({ revision: 1, chronicle: privateState.chronicle });
    expect((await returning.query({ ...projection, columns: "*" })).status).toBe(403);
    expect((await returning.query({ ...projection, operation: "update", values: {} })).status).toBe(403);
  });

  it("stores new roles, statuses, fields and gameplay versions without a backend registry update", async () => {
    const gm = await device(true), phone = await device();
    const game = await room(gm), alice = await player(phone, game.id, "Future character");
    const checkpoint = { version: 6, state: {
      roleAssignments: { [alice.id]: "future_role" }, playerEffects: { [alice.id]: ["future_votes_triple"] },
      revealed: { [alice.id]: true }, voteMultipliers: { [alice.id]: 3 },
      newMechanicField: { independentCharges: 2, resolvedResult: [true, null, "private result"] },
    } };
    const rpc = (name: string, args: object = {}) => gm.request("rpc", { name, args: { p_room_id: game.id, ...args } });
    const request = { id: "future-request", kind: "future_role-reveal", actorPlayerId: alice.id, targetPlayerId: alice.id };
    for (const kind of ["unknown", "constructor-reveal", "prototype-reveal", "v10--request", "__proto__-request"]) {
      expect((await rpc("submit_room_player_action", { p_request: { ...request, kind } })).status).toBe(400);
    }
    expect((await rpc("submit_room_player_action", { p_request: request })).data.status).toBe("submitted");
    expect((await rpc("submit_room_player_action", { p_request: request })).data.status).toBe("already-pending");
    const command = { id: "future-gameplay", expectedRevision: 0, checkpoint,
      decision: { requestId: request.id, accepted: true, uses: 1 } };
    const saved = await rpc("commit_gm_checkpoint", { p_command: command });
    expect(saved.data.status).toBe("saved");
    expect(saved.data.playerActionState.powerUses.future_role[alice.id]).toBe(1);
    expect((await rpc("commit_gm_checkpoint", { p_command: command })).data.status).toBe("duplicate");
    expect((await rpc("submit_room_player_action", { p_request: request })).data.status).toBe("already-resolved");
    await lan.close();
    await start();
    const replacementGM = await device(true);
    const recovered = await replacementGM.request("rpc", { name: "read_gm_checkpoint", args: { p_room_id: game.id } });
    expect(recovered.data.checkpoint).toEqual(checkpoint);
    const synchronized = await replacementGM.request("rpc", { name: "sync_room_player_actions", args: {
      p_room_id: game.id, p_expected_revision: recovered.data.playerActionState.revision,
      p_power_uses: { future_role: { [alice.id]: 2 } },
    } });
    expect(synchronized.data.status).toBe("synced");
    expect(synchronized.data.state.powerUses.future_role[alice.id]).toBe(2);
  });

  it("persists rooms, phone state and GM backups across a server restart and restores player permissions from their token", async () => {
    const gm = await device(true), phone = await device();
    const game = await room(gm), alice = await player(phone, game.id, "Alice");
    const topic = `phone-${game.id}-${alice.id}`;
    await gm.request("broadcast", { topic, event: "state", payload: { revision: 10, session: { mode: PHONE_MODE.WEREWOLF_HUNT } } });
    await gm.request("snapshots", { [`wotct_runtime_${game.id}`]: JSON.stringify({ version: 1 }), wotct_current_player_session: "never back this up" });
    await lan.close();
    await start();
    const restoredPhone = await device(), restoredGM = await device(true);
    const credentials = { playerId: alice.id, playerToken: alice.player_token };
    expect((await restoredPhone.query({ table: "players", operation: "update", filters: [["id", alice.id]], values: { is_ready: true }, player: credentials })).error).toBeNull();
    expect((await restoredPhone.request("replay", { topic, player: credentials })).data.payload.revision).toBe(10);
    const snapshots = await fetch(`${base}/api/lan/snapshots`, { headers: { Cookie: restoredGM.cookie } }).then(response => response.json());
    expect(Object.keys(snapshots)).toEqual([`wotct_runtime_${game.id}`]);
    expect(JSON.parse(readFileSync(lan.databaseFile, "utf8")).players).toHaveLength(1);
  });

  it("deletes players with complete old-row events and rejects foreign origins and path traversal", async () => {
    const gm = await device(true), phone = await device();
    const game = await room(gm), alice = await player(phone, game.id, "Alice");
    const messages = await listen(phone, "d".repeat(32));
    await gm.query({ table: "players", operation: "delete", filters: [["id", alice.id]] });
    await expect.poll(() => messages.length).toBe(1);
    expect(messages[0]).toMatchObject({ eventType: "DELETE", new: {}, old: { id: alice.id, room_id: game.id } });
    expect((await fetch(`${base}/api/lan/query`, { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://foreign.example" }, body: "{}" })).status).toBe(403);
    expect((await fetch(`${base}/..%2f..%2fpackage.json`)).status).toBe(403);
  });
});
