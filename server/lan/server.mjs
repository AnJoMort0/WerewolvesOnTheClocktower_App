// Offline backend: Node built-ins only. No database, npm runtime packages, or internet required.
import { createServer } from "node:http";
import { isCheckpointEnvelope } from "./checkpoint-envelope.mjs";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { resolveRoomPlayerAction, submitRoomPlayerAction, syncRoomPlayerActions } from "./player-actions.mjs";

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff" };
const ROOM_FIELDS = new Set(["code", "language", "status", "phase_state", "timer_state", "timer_defaults", "game_over_state", "player_action_state"]);
const PLAYER_FIELDS = new Set(["name", "room_id", "seat_position", "character", "is_alive", "is_ready", "last_seen_at", "is_traveller", "traveller_state", "traveller_role", "traveller_alignment"]);
const SNAPSHOT_KEY = /^wotct_(phone_|runtime_)/;
const TOPICS = ["phone-", "player-action-modes-", "player-sync-", "fortune-teller-reveal-", "little-girl-reveal-", "lamplighter-reveal-", "werewolf-seer-reveal-", "spider-reveal-", "spy-reveal-", "mime-reveal-", "room-phase-", "room-timer-", "game-over-", "player-actions-"];
const DEFAULT_TIMER_SECONDS = { day: 300, tribunal: 180 };
const failure = (message, code = "LAN_ERROR", status = 400) => Object.assign(new Error(message), { code, status });
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const loopback = address => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address);

export function createLanServer({ distDir, dataDir, joinBaseUrl, pin = String(Math.floor(100000 + Math.random() * 900000)), localHostAccess = true }) {
  distDir = resolve(distDir);
  dataDir = resolve(dataDir);
  mkdirSync(dataDir, { recursive: true });
  const databaseFile = resolve(dataDir, "games.json");
  let state = { version: 1, rooms: [], players: [], snapshots: {}, broadcasts: {}, gmCheckpoints: {} };
  if (existsSync(databaseFile)) {
    state = JSON.parse(readFileSync(databaseFile, "utf8"));
    if (state.version !== 1 || !Array.isArray(state.rooms) || !Array.isArray(state.players) || !state.snapshots || !state.broadcasts) {
      throw new Error(`Unrecognised LAN data in ${databaseFile}. Restore a backup; existing data was not overwritten.`);
    }
    state.players = state.players.map(player => ({
      is_traveller: false,
      traveller_state: null,
      traveller_role: null,
      traveller_alignment: null,
      ...player,
    }));
    state.gmCheckpoints ??= {};
  }
  const sessions = new Map();
  const streams = new Set();
  let broadcastSaveTimer;
  const save = (nextState = state) => {
    try {
      writeFileSync(`${databaseFile}.tmp`, JSON.stringify(nextState), { mode: 0o600 });
      renameSync(`${databaseFile}.tmp`, databaseFile);
    } catch (error) {
      console.error("LAN data could not be saved (%s). Check the data folder and available disk space.", error.code ?? error.name);
      throw failure("Could not save the game locally. Check the host's server window.", "LAN_PERSISTENCE", 503);
    }
    clearTimeout(broadcastSaveTimer);
    broadcastSaveTimer = undefined;
    state = nextState;
  };
  const scheduleSave = () => {
    broadcastSaveTimer ??= setTimeout(() => {
      broadcastSaveTimer = undefined;
      try { save(); }
      catch { /* save reports the failure. The next change or shutdown retries the cached broadcasts. */ }
    }, 250);
  };
  const send = (response, status, value, type = "application/json") => {
    response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    response.end(type === "application/json" ? JSON.stringify(value) : value);
  };

  function sessionFor(request, response) {
    const cookie = request.headers.cookie?.match(/(?:^|;\s*)wotct_lan=([a-f0-9]+)/)?.[1];
    let session = cookie && sessions.get(cookie);
    if (!session) {
      const token = randomBytes(24).toString("hex");
      session = { host: false, rooms: new Set(), players: new Set(), lastSeen: Date.now(), pinAttempts: 0 };
      sessions.set(token, session);
      response.setHeader("Set-Cookie", `wotct_lan=${token}; HttpOnly; SameSite=Strict; Path=/`);
    }
    if (localHostAccess && loopback(request.socket.remoteAddress)) session.host = true;
    session.lastSeen = Date.now();
    return session;
  }

  function claimPlayer(session, credentials) {
    if (!credentials?.playerId || !credentials.playerToken) return;
    const player = state.players.find(player => player.id === credentials.playerId && player.player_token === credentials.playerToken);
    if (player) { session.players.add(player.id); session.rooms.add(player.room_id); }
  }

  function canReceive(session, roomId, message) {
    if (session.host) return true;
    if (!session.rooms.has(roomId)) return false;
    // Avoid sending every private action view to every phone: each view contains a full player circle.
    return !message.topic?.startsWith(`phone-${roomId}-`) || [...session.players].some(id => message.topic === `phone-${roomId}-${id}`);
  }

  function emit(roomId, message, sourceClientId) {
    const wire = `data: ${JSON.stringify({ ...message, roomId })}\n\n`;
    for (const stream of streams) {
      if (stream.clientId === sourceClientId || !canReceive(stream.session, roomId, message)) continue;
      if (stream.response.writableLength > 2_000_000) { stream.response.destroy(); continue; }
      stream.response.write(wire);
    }
  }

  function change(table, eventType, row, previous = {}) {
    const roomId = table === "rooms" ? row.id : row.room_id;
    emit(roomId, { type: "postgres_changes", table, eventType, new: eventType === "DELETE" ? {} : row, old: previous });
  }

  async function bodyFor(request) {
    const origin = request.headers.origin;
    if (origin && origin !== `http://${request.headers.host}`) throw failure("Use this server's own address.", "ORIGIN", 403);
    if (!request.headers["content-type"]?.startsWith("application/json")) throw failure("JSON content required.");
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 4_000_000) throw failure("Request is too large.", "LIMIT", 413);
      chunks.push(chunk);
    }
    try {
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Not an object");
      return body;
    }
    catch { throw failure("Invalid JSON request."); }
  }

  function hostOnly(session) { if (!session.host) throw failure("GM access required. Enter the PIN displayed by the LAN launcher.", "HOST_REQUIRED", 403); }
  function roomFor(id) {
    const room = state.rooms.find(room => room.id === id);
    if (!room) throw failure("Room not found.", "NOT_FOUND", 404);
    return room;
  }
  function validateValues(table, values) {
    if (!values || typeof values !== "object" || Array.isArray(values)) throw failure("Invalid row values.");
    const fields = table === "rooms" ? ROOM_FIELDS : PLAYER_FIELDS;
    for (const key of Object.keys(values)) if (!fields.has(key)) throw failure(`Unsupported field: ${key}`);
    if ("status" in values && !["lobby", "assigning", "playing", "finished"].includes(values.status)) throw failure("Invalid room status.");
    if ("name" in values && (typeof values.name !== "string" || !values.name.trim() || values.name.length > 100)) throw failure("Use a name between 1 and 100 characters.");
    if ("code" in values && !/^[A-Z0-9]{4,8}$/.test(values.code)) throw failure("Invalid room code.");
    for (const key of ["is_ready", "is_alive"]) if (key in values && typeof values[key] !== "boolean") throw failure(`Invalid ${key}`);
    if ("is_traveller" in values && typeof values.is_traveller !== "boolean") throw failure("Invalid is_traveller");
    if ("traveller_state" in values && values.traveller_state !== null && !["requested", "assigning", "revealing", "ready", "placed", "denied", "exiled"].includes(values.traveller_state)) throw failure("Invalid traveller_state");
    if ("traveller_role" in values && values.traveller_role !== null
      && (typeof values.traveller_role !== "string" || !values.traveller_role.trim() || values.traveller_role.length > 100)) {
      throw failure("Invalid traveller_role");
    }
    if ("traveller_alignment" in values && values.traveller_alignment !== null && !["villager", "evil"].includes(values.traveller_alignment)) throw failure("Invalid traveller_alignment");
  }

  // Merge a phone's additions into the latest state, so simultaneous day actions cannot overwrite each other.
  function mergePlayerRequests(session, room, submitted) {
    if (!submitted || !Array.isArray(submitted.requests)) throw failure("Invalid action state.");
    let current = room.player_action_state ?? { version: 1, requests: [], powerUses: {} };
    for (const action of submitted.requests) {
      // Older clients send other actors' existing requests alongside the new request.
      if (current.requests.some(existing => existing.id === action?.id)
        || current.resolutions?.some(existing => existing.requestId === action?.id)) continue;
      current = submitAction(session, room, current, action).state;
    }
    return current;
  }

  function submitAction(session, room, current, request) {
    return submitRoomPlayerAction(current, request, state.players.filter(player => player.room_id === room.id),
      actorId => session.host || session.players.has(actorId));
  }

  function updateRoom(previous, room) {
    const broadcasts = !equal(previous.phase_state, room.phase_state)
      ? withoutRevealBroadcasts(state.broadcasts, room.id) : state.broadcasts;
    save({ ...state, rooms: state.rooms.map(candidate => candidate.id === room.id ? room : candidate), broadcasts });
    change("rooms", "UPDATE", room, previous);
  }

  function mutatePlayerActions(session, name, args) {
    if (name !== "submit_room_player_action") hostOnly(session);
    if (!args || typeof args !== "object" || Array.isArray(args)) throw failure("Player action arguments are required.");
    const room = roomFor(args.p_room_id);
    const current = room.player_action_state;
    const result = name === "submit_room_player_action" ? submitAction(session, room, current, args.p_request)
      : name === "resolve_room_player_action" ? resolveRoomPlayerAction(current, args)
      : syncRoomPlayerActions(current, args);
    if (["submitted", "resolved", "synced"].includes(result.status)) {
      updateRoom(room, { ...room, player_action_state: result.state, last_activity_at: new Date().toISOString() });
    }
    return { data: result, error: null };
  }

  function updateRows(session, table, rows, requestedValues) {
    const changes = rows.map(row => {
      let values = requestedValues;
      if (!session.host && table === "players") {
        const acknowledgesTraveller = row.is_traveller
          && row.traveller_state === "revealing"
          && values.traveller_state === "ready"
          && Object.keys(values).length === 1;
        const heartbeat = Object.keys(values).every(key => ["is_ready", "last_seen_at"].includes(key));
        if (!session.players.has(row.id) || (!heartbeat && !acknowledgesTraveller)) throw failure("Only the GM can change another player's game state.", "FORBIDDEN", 403);
      } else if (!session.host) {
        if (Object.keys(values).length !== 1 || !("player_action_state" in values) || !session.rooms.has(row.id)) throw failure("Only the GM can change room state.", "FORBIDDEN", 403);
        values = { player_action_state: mergePlayerRequests(session, row, values.player_action_state) };
      }
      if (Object.entries(values).every(([key, value]) => equal(row[key], value))) return { row, previous: row };
      const next = { ...row, ...values };
      if (table === "rooms") {
        next.last_activity_at = new Date().toISOString();
        next.completed_at = next.status === "finished" ? (next.completed_at ?? next.last_activity_at) : null;
      }
      return { row: next, previous: row };
    });
    const changed = changes.filter(({ row, previous }) => row !== previous);
    if (changed.length) {
      const updated = new Map(changed.map(({ row }) => [row.id, row]));
      const broadcasts = table === "rooms" ? changed.reduce((current, { row, previous }) => (
        equal(previous.phase_state, row.phase_state) ? current : withoutRevealBroadcasts(current, row.id)
      ), state.broadcasts) : state.broadcasts;
      save({ ...state, [table]: state[table].map(row => updated.get(row.id) ?? row), broadcasts });
      for (const { row, previous } of changed) change(table, "UPDATE", row, previous);
    }
    return changes.map(({ row }) => row);
  }

  function query(session, query) {
    const { table, operation = "select", filters = [], columns = "*", cardinality, order } = query;
    // Match the hosted JSON projection without granting phone access to the GM save.
    if (table === "gm_checkpoints") {
      const roomId = filters?.[0]?.[1];
      const logColumns = "events:checkpoint->state->gameLogEvents,roles:checkpoint->state->roleAssignments,statuses:checkpoint->state->playerStatuses,dead:checkpoint->state->permanentlyDead,effects:checkpoint->state->playerEffects,poison:checkpoint->state->poisonTargetsBySource,illusion:checkpoint->state->illusionTargetsBySource";
      if (operation !== "select" || !["revision,chronicle:checkpoint->state->chronicle", "revision,chronicle:checkpoint->state->chronicle,displayRoles:checkpoint->state->displayRoles", "revision,chronicle:checkpoint->state->chronicle,displayRoles:checkpoint->state->displayRoles," + logColumns].includes(columns)
        || cardinality !== "maybeSingle" || !Array.isArray(filters) || filters.length !== 1
        || !Array.isArray(filters[0]) || filters[0].length !== 2 || filters[0][0] !== "room_id"
        || typeof roomId !== "string" || !session.rooms.has(roomId)) throw failure("Invalid projection.", "FORBIDDEN", 403);
      const saved = state.gmCheckpoints[roomId];
      return { data: saved ? { revision: saved.revision, chronicle: saved.checkpoint.state.chronicle,
        ...(columns.endsWith(logColumns) && Object.fromEntries(logColumns.split(",").map(column => {
          const [alias, path] = column.split(":"); return [alias, saved.checkpoint.state[path.split("->").at(-1)]];
        }))),
        ...(columns.includes(",displayRoles:") && { displayRoles: saved.checkpoint.state.displayRoles }) } : null, error: null };
    }
    if (!["rooms", "players"].includes(table) || !["select", "insert", "update", "delete"].includes(operation)) throw failure("Unsupported query.");
    const fields = new Set(["id", "created_at", ...(table === "rooms" ? ["gm_token", "last_activity_at", "completed_at", "checkpoint_revision", ...ROOM_FIELDS] : ["player_token", ...PLAYER_FIELDS])]);
    if (!Array.isArray(filters) || filters.some(filter => {
      if (!Array.isArray(filter) || !fields.has(filter[0])) return true;
      if (filter.length === 2) return false;
      return !(filter.length === 3 && filter[2] === "in" && table === "players" && filter[0] === "id"
        && Array.isArray(filter[1]) && filter[1].length >= 1 && filter[1].length <= 100
        && filter[1].every(id => typeof id === "string"));
    })) throw failure("Invalid filters.");
    if (filters.some(filter => filter[2] === "in")) hostOnly(session);
    if (order && !fields.has(order)) throw failure("Invalid ordering.");
    if (typeof columns !== "string") throw failure("Invalid selected columns.");
    if (cardinality !== undefined && !["single", "maybeSingle"].includes(cardinality)) throw failure("Invalid cardinality.");
    const projection = columns === "*" ? null : columns.split(",").map(column => column.trim());
    if (projection?.some(column => !fields.has(column))) throw failure("Invalid selected columns.");
    const matches = row => filters.every(([key, value, operator]) => operator === "in" ? value.includes(row[key]) : row[key] === value);
    let rows = state[table].filter(matches);
    const checkCardinality = count => {
      if ((cardinality === "single" && count !== 1) || (cardinality === "maybeSingle" && count > 1)) {
        throw failure("Expected one row.", "PGRST116", 406);
      }
    };

    if (operation === "select") {
      // This is a trusted-table game, like the hosted app: knowing a room code allows name-based rejoining.
      if (!session.host && !filters.some(([key]) => table === "rooms" ? ["id", "code"].includes(key) : ["id", "room_id"].includes(key))) throw failure("Select a specific room or player.", "FORBIDDEN", 403);
      for (const row of rows) session.rooms.add(table === "rooms" ? row.id : row.room_id);
    } else if (operation === "insert") {
      const entries = Array.isArray(query.values) ? query.values : [query.values];
      if (!entries.length || entries.length > 100) throw failure("Invalid insert size.");
      checkCardinality(entries.length);
      // Validate the entire batch before changing data.
      for (const values of entries) {
        if (table === "players" && "id" in values) {
          hostOnly(session);
          if (typeof values.id !== "string" || !/^7e57c0de-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(values.id)
            || state.players.some(player => player.id === values.id) || entries.filter(entry => entry.id === values.id).length > 1) throw failure("Invalid test player identity.");
          validateValues(table, Object.fromEntries(Object.entries(values).filter(([key]) => key !== "id")));
        } else validateValues(table, values);
        if (table === "rooms") {
          hostOnly(session);
          if (!values.code) throw failure("Room code required.");
          if (state.rooms.some(room => room.code === values.code) || entries.filter(entry => entry.code === values.code).length > 1) throw failure("Room code already exists.", "23505", 409);
        } else {
          const room = roomFor(values.room_id);
          const travellerRequest = room.status === "playing"
            && values.is_traveller === true
            && values.traveller_state === "requested"
            && Object.keys(values).every(key => ["name", "room_id", "is_traveller", "traveller_state"].includes(key));
          const lobbyJoin = room.status === "lobby" && Object.keys(values).every(key => ["name", "room_id"].includes(key));
          if (!session.host && !lobbyJoin && !travellerRequest) throw failure("Joining is unavailable for this room.", "FORBIDDEN", 403);
          if (state.players.filter(player => player.room_id === room.id).length + entries.length > 100) throw failure("A LAN room supports up to 100 players.");
        }
      }
      rows = entries.map(values => {
        const now = new Date().toISOString();
        return table === "rooms"
          ? newLobby(values, now)
          : { id: randomUUID(), player_token: randomBytes(24).toString("hex"), created_at: now, name: values.name.trim(), room_id: values.room_id, seat_position: null, character: null, is_alive: true, is_ready: false, is_traveller: false, traveller_state: null, traveller_role: null, traveller_alignment: null, last_seen_at: now, ...values };
      });
      save({ ...state, [table]: [...state[table], ...rows] });
      for (const row of rows) {
        session.rooms.add(table === "rooms" ? row.id : row.room_id);
        if (table === "players" && !session.host) session.players.add(row.id);
        change(table, "INSERT", row);
      }
    } else {
      if (!filters.length) throw failure("Mutation needs a filter.");
      if (operation === "delete") hostOnly(session);
      if (operation === "update") {
        validateValues(table, query.values);
        if (table === "players" && "room_id" in query.values) throw failure("A player cannot change rooms.");
      }
      checkCardinality(rows.length);
      if (operation === "delete") {
        if (table === "rooms") deleteRooms(rows);
        else if (rows.length) {
          save({ ...state, players: state.players.filter(player => !matches(player)) });
          for (const row of rows) change(table, "DELETE", row, row);
        }
      } else rows = updateRows(session, table, rows, query.values);
    }
    if (order) rows.sort((a, b) => String(a[order] ?? "").localeCompare(String(b[order] ?? "")));
    const data = rows.map(row => projection ? Object.fromEntries(projection.map(key => [key, row[key]])) : row);
    checkCardinality(data.length);
    return { data: cardinality ? data[0] ?? null : data, error: null };
  }

  function transitionRoomTimer(session, args) {
    hostOnly(session);
    const room = roomFor(args?.p_room_id);
    const planned = planRoomTimer(room, args);
    if (planned.room !== room) updateRoom(room, planned.room);
    return { data: planned.result, error: null };
  }

  function planRoomTimer(room, args) {
    const { p_action: action, p_expected_revision: expectedRevision,
      p_mutation_id: mutationId, p_phase: phase, p_phase_number: phaseNumber,
      p_beginner_mode: beginnerMode, p_duration_seconds: durationSeconds } = args ?? {};
    if (!["set_phase", "start", "pause", "reset", "set_duration", "complete"].includes(action)
      || typeof mutationId !== "string" || mutationId.length < 1 || mutationId.length > 100
      || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw failure("TIMER_INVALID_COMMAND");
    const current = room.timer_state;
    if (current && (current.version !== 2 || !Number.isSafeInteger(current.revision))) throw failure("TIMER_STATE_UNSUPPORTED");
    const revision = current?.revision ?? 0;
    const now = Date.now();
    const result = (changed, phaseState, timerState, defaults) => ({
      phaseState, timerState, timerDefaults: defaults, serverNowMs: now, changed,
    });
    if (current?.lastMutationId === mutationId) return { room, result: result(false, room.phase_state, current, room.timer_defaults) };
    if (expectedRevision !== revision) throw failure("TIMER_STALE_REVISION", "TIMER_STALE_REVISION", 409);

    let phaseState = room.phase_state;
    let timerState = current;
    let defaults = room.timer_defaults ?? {};
    const defaultSeconds = timerPhase => {
      const configured = defaults[timerPhase];
      return Number.isSafeInteger(configured) && configured >= 1 && configured <= 1859
        ? configured : DEFAULT_TIMER_SECONDS[timerPhase];
    };
    const nextTimer = (timerPhase, number, status, remainingMs, deadlineAt = null) => ({
      version: 2, revision: revision + 1, phase: timerPhase, phaseNumber: number,
      status, remainingMs, deadlineAt, lastMutationId: mutationId,
    });

    if (action === "set_phase") {
      if (!["night", "day", "tribunal"].includes(phase) || !Number.isSafeInteger(phaseNumber)
        || phaseNumber < 1 || typeof beginnerMode !== "boolean") throw failure("TIMER_INVALID_PHASE");
      const phaseChanged = phaseState?.phase !== phase || phaseState?.number !== phaseNumber;
      phaseState = { phase, number: phaseNumber, beginnerMode };
      if (phaseChanged || !current || current.phase !== phase || current.phaseNumber !== phaseNumber) {
        timerState = phase === "night"
          ? nextTimer(phase, phaseNumber, "inactive", 0)
          : nextTimer(phase, phaseNumber, "paused", defaultSeconds(phase) * 1000);
      } else if (!equal(phaseState, room.phase_state)) {
        timerState = { ...current, revision: revision + 1, lastMutationId: mutationId };
      }
    } else {
      if (!["day", "tribunal"].includes(phase) || !Number.isSafeInteger(phaseNumber) || phaseNumber < 1
        || phaseState?.phase !== phase || phaseState?.number !== phaseNumber
        || !current || current.phase !== phase || current.phaseNumber !== phaseNumber) throw failure("TIMER_PHASE_MISMATCH");
      const configuredMs = defaultSeconds(phase) * 1000;
      if (action === "set_duration") {
        if (!Number.isSafeInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 1859) throw failure("TIMER_INVALID_DURATION");
        defaults = { ...defaults, [phase]: durationSeconds };
        if (current.status !== "paused" || current.remainingMs !== durationSeconds * 1000) {
          timerState = nextTimer(phase, phaseNumber, "paused", durationSeconds * 1000);
        } else if (!equal(defaults, room.timer_defaults)) {
          timerState = { ...current, revision: revision + 1, lastMutationId: mutationId };
        }
      } else if (action === "reset") {
        if (current.status !== "paused" || current.remainingMs !== configuredMs) {
          timerState = nextTimer(phase, phaseNumber, "paused", configuredMs);
        }
      } else if (action === "start") {
        if (current.status !== "running" || Date.parse(current.deadlineAt) <= now) {
          const remainingMs = current.status === "paused" && current.remainingMs > 0 ? current.remainingMs : configuredMs;
          timerState = nextTimer(phase, phaseNumber, "running", remainingMs, new Date(now + remainingMs).toISOString());
        }
      } else if ((action === "pause" || action === "complete") && current.status === "running") {
        const remainingMs = Math.max(0, Date.parse(current.deadlineAt) - now);
        if (action === "pause" || remainingMs === 0) {
          timerState = nextTimer(phase, phaseNumber, remainingMs === 0 ? "done" : "paused", remainingMs);
        }
      }
    }

    const changed = !equal(phaseState, room.phase_state) || !equal(timerState, room.timer_state)
      || !equal(defaults, room.timer_defaults);
    return {
      room: changed ? { ...room, phase_state: phaseState, timer_state: timerState, timer_defaults: defaults,
        last_activity_at: new Date(now).toISOString() } : room,
      result: result(changed, phaseState, timerState, defaults),
    };
  }

  function readGMCheckpoint(room) {
    return {
      revision: 0, commandId: null, checkpoint: null,
      ...state.gmCheckpoints[room.id],
      phaseState: room.phase_state, timerState: room.timer_state, timerDefaults: room.timer_defaults,
      playerActionState: room.player_action_state,
    };
  }

  function newLobby(values, now) {
    return { id: randomUUID(), code: values.code, language: "pt", status: "lobby", gm_token: randomBytes(24).toString("hex"), created_at: now, last_activity_at: now, completed_at: null, checkpoint_revision: 0, phase_state: null, timer_state: null, game_over_state: null, player_action_state: null, timer_defaults: { ...DEFAULT_TIMER_SECONDS }, ...values };
  }

  function commitGMCheckpoint(room, command, reset = false, removeTestPlayer = false) {
    if (!isObject(command)) throw failure("GM_CHECKPOINT_INVALID_COMMAND");
    const { id, expectedRevision, checkpoint, phase, decision, actionSync, players = [], roomStatus, gameOver } = command;
    if (typeof id !== "string" || !id.trim() || id.trim().length > 100
      || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0
      || !isCheckpointEnvelope(checkpoint)
      || !Array.isArray(players) || players.length > 100
      || (roomStatus !== undefined && !["lobby", "playing", "finished"].includes(roomStatus))
      || (gameOver !== undefined && (roomStatus !== "finished" || !isObject(gameOver)))) {
      throw failure("GM_CHECKPOINT_INVALID_COMMAND");
    }
    if (reset && (!/^[a-f0-9]{32}$/.test(id) || typeof command.resetCode !== "string"
      || !/^[A-HJ-NP-Z2-9]{5}$/.test(command.resetCode) || players.length
      || Object.keys(command).some(key => !["id", "expectedRevision", "checkpoint", "resetCode", "players"].includes(key)))) {
      throw failure("INVALID_ROOM_RESET");
    }
    const saved = state.gmCheckpoints[room.id];
    const revision = saved?.revision ?? 0;
    if (saved?.commandId === id) {
      const { phaseState, timerState, timerDefaults, playerActionState } = readGMCheckpoint(room);
      return { status: "duplicate", revision, commandId: id, phaseState, timerState, timerDefaults, playerActionState };
    }
    const stale = { status: "stale", revision };
    if (revision !== expectedRevision) return stale;

    let removed;
    if (removeTestPlayer) {
      if (room.status !== "lobby" || typeof command.removeTestPlayerId !== "string"
        || !/^7e57c0de-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(command.removeTestPlayerId)
        || players.length || Object.keys(command).some(key => !["id", "expectedRevision", "checkpoint", "players", "removeTestPlayerId"].includes(key))) {
        throw failure("INVALID_TEST_PLAYER_REMOVAL");
      }
      removed = state.players.find(player => player.room_id === room.id && player.id === command.removeTestPlayerId && player.character === null);
      if (!removed) throw failure("TEST_PLAYER_NOT_FOUND");
    }

    let nextRoom = room;
    let timer;
    let action;
    if (phase !== undefined) {
      if (!isObject(phase) || !Number.isSafeInteger(phase.expectedTimerRevision) || phase.expectedTimerRevision < 0) {
        throw failure("GM_CHECKPOINT_INVALID_PHASE");
      }
      if ((room.timer_state?.revision ?? 0) !== phase.expectedTimerRevision) return stale;
      timer = planRoomTimer(room, { p_action: "set_phase", p_mutation_id: id,
        p_expected_revision: phase.expectedTimerRevision, p_phase: phase.phase,
        p_phase_number: phase.number, p_beginner_mode: phase.beginnerMode });
      nextRoom = timer.room;
    }
    if (decision !== undefined) {
      if (!isObject(decision) || (decision.uses !== undefined
        && (!Number.isSafeInteger(decision.uses) || decision.uses < 0 || decision.uses > 999999999))) {
        throw failure("GM_CHECKPOINT_INVALID_DECISION");
      }
      action = resolveRoomPlayerAction(room.player_action_state, {
        p_request_id: decision.requestId, p_mutation_id: id, p_accepted: decision.accepted, p_power_uses: decision.uses,
      });
      if (action.status !== "resolved") return stale;
      nextRoom = { ...nextRoom, player_action_state: action.state };
    }
    if (actionSync !== undefined) {
      if (!isObject(actionSync) || !Array.isArray(actionSync.removeRequestIds) || actionSync.removeRequestIds.length > 200
        || !isObject(actionSync.powerUses) || Object.keys(actionSync.powerUses).length > 100
        || Object.values(actionSync.powerUses).some(uses => !isObject(uses) || Object.keys(uses).length > 100
          || Object.keys(uses).some(actorId => !state.players.some(player => player.id === actorId && player.room_id === room.id)))) {
        throw failure("GM_CHECKPOINT_INVALID_ACTION_SYNC");
      }
      action = syncRoomPlayerActions(nextRoom.player_action_state, {
        p_expected_revision: nextRoom.player_action_state?.revision ?? 0,
        p_remove_request_ids: actionSync.removeRequestIds, p_power_uses: actionSync.powerUses,
      });
      nextRoom = { ...nextRoom, player_action_state: action.state };
    }
    const changes = new Map();
    for (const patch of players) {
      if (!isObject(patch) || typeof patch.id !== "string" || changes.has(patch.id)
        || Object.keys(patch).some(key => !["id", "is_alive", "character", "traveller_state"].includes(key))
        || (!("is_alive" in patch) && !("character" in patch) && !("traveller_state" in patch))
        || ("traveller_state" in patch && !["placed", "exiled"].includes(patch.traveller_state))
        || ("is_alive" in patch && typeof patch.is_alive !== "boolean")
        || ("character" in patch && patch.character !== null && (typeof patch.character !== "string" || patch.character.length > 4096))) {
        throw failure("GM_CHECKPOINT_INVALID_PLAYER");
      }
      const previous = state.players.find(player => player.id === patch.id && player.room_id === room.id);
      if (!previous) throw failure("GM_CHECKPOINT_PLAYER_NOT_FOUND");
      if (patch.traveller_state && !previous.is_traveller) throw failure("GM_CHECKPOINT_INVALID_PLAYER");
      changes.set(patch.id, { previous, next: { ...previous, ...patch } });
    }
    let successor;
    if (roomStatus === "lobby" || reset) {
      const now = new Date().toISOString();
      if (reset) {
        if (room.game_over_state?.closed) throw failure("ROOM_CLOSED");
        const destination = id.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5");
        if (state.rooms.some(row => row.code === command.resetCode || row.id === destination)) throw failure("Room already exists.", "23505");
        successor = newLobby({ id: destination, code: command.resetCode, language: room.language, timer_defaults: room.timer_defaults }, now);
      }
      for (const previous of state.players.filter(player => player.room_id === room.id)) {
        changes.set(previous.id, { previous, next: { ...previous, character: null, is_alive: true,
          is_ready: false, is_traveller: false, traveller_state: null, traveller_role: null,
          traveller_alignment: null, ...(successor ? { room_id: successor.id } : { last_seen_at: now }) } });
      }
      nextRoom = { ...nextRoom, status: successor ? "finished" : roomStatus, phase_state: null, timer_state: null,
        player_action_state: null, game_over_state: successor ? { closed: true, successor: successor.id } : null };
    } else if (roomStatus !== undefined) nextRoom = { ...nextRoom, status: roomStatus,
      ...(gameOver !== undefined && { game_over_state: gameOver }) };
    // Persist and notify in the same save, including private-only commands.
    // Duplicate/stale commands return above without producing another signal.
    nextRoom = { ...nextRoom, checkpoint_revision: revision + 1 };
    if (successor) successor = { ...successor, checkpoint_revision: 1 };
    const hasRoomChanges = nextRoom !== room;
    if (hasRoomChanges) nextRoom = { ...nextRoom, last_activity_at: new Date().toISOString() };
    save({
      ...state,
      rooms: hasRoomChanges ? state.rooms.map(row => row.id === room.id ? nextRoom : row).concat(successor ?? []) : state.rooms,
      players: removed ? state.players.filter(row => row.id !== removed.id)
        : changes.size ? state.players.map(row => changes.get(row.id)?.next ?? row) : state.players,
      gmCheckpoints: { ...state.gmCheckpoints, [room.id]: { revision: revision + 1, commandId: id, checkpoint },
        ...(successor && { [successor.id]: { revision: 1, commandId: id, checkpoint } }) },
      broadcasts: successor ? Object.fromEntries(Object.entries(state.broadcasts).filter(([, message]) => message.roomId !== room.id))
        : equal(room.phase_state, nextRoom.phase_state)
        ? state.broadcasts : withoutRevealBroadcasts(state.broadcasts, room.id),
    });
    for (const { next, previous } of changes.values()) {
      if (!equal(next, previous)) change("players", "UPDATE", next, previous);
    }
    if (removed) change("players", "DELETE", removed, removed);
    if (hasRoomChanges) change("rooms", "UPDATE", nextRoom, room);
    return { status: "saved", revision: revision + 1, commandId: id,
      ...(timer && { phaseState: nextRoom.phase_state, timerState: nextRoom.timer_state, timerDefaults: nextRoom.timer_defaults }),
      ...(action && { playerActionState: nextRoom.player_action_state }) };
  }

  function withoutRevealBroadcasts(broadcasts, roomId) {
    return Object.fromEntries(Object.entries(broadcasts).filter(([key, message]) => message.roomId !== roomId || !key.includes("reveal-")));
  }

  function deleteRooms(rooms) {
    if (!rooms.length) return;
    const ids = new Set(rooms.map(room => room.id));
    const players = state.players.filter(player => ids.has(player.room_id));
    save({ ...state,
      rooms: state.rooms.filter(room => !ids.has(room.id)),
      players: state.players.filter(player => !ids.has(player.room_id)),
      snapshots: Object.fromEntries(Object.entries(state.snapshots).filter(([key]) => !ids.has(key.split("_").at(-1)))),
      gmCheckpoints: Object.fromEntries(Object.entries(state.gmCheckpoints).filter(([id]) => !ids.has(id))),
      broadcasts: Object.fromEntries(Object.entries(state.broadcasts).filter(([, message]) => !ids.has(message.roomId))),
    });
    for (const player of players) change("players", "DELETE", player, player);
    for (const room of rooms) change("rooms", "DELETE", room, room);
  }

  const server = createServer(async (request, response) => {
    try {
      // Reject foreign Host headers (including DNS rebinding). Allow only the printed address and literal local IPs.
      const url = new URL(request.url, `http://${request.headers.host}`);
      const publicHost = new URL(typeof joinBaseUrl === "function" ? joinBaseUrl() : joinBaseUrl).hostname;
      if (!["localhost", "127.0.0.1", "[::1]", publicHost].includes(url.hostname) && !/^\d{1,3}(\.\d{1,3}){3}$/.test(url.hostname)) throw failure("Unrecognised server address.", "HOST", 403);
      if (url.pathname.startsWith("/api/lan/")) {
        const session = sessionFor(request, response);
        if (url.pathname === "/api/lan/config.js" && request.method === "GET") {
          const config = { joinBaseUrl: typeof joinBaseUrl === "function" ? joinBaseUrl() : joinBaseUrl, host: session.host };
          send(response, 200, `window.__WOTCT_LAN__=${JSON.stringify(config).replaceAll("<", "\\u003c")};`, "text/javascript"); return;
        }
        if (url.pathname === "/api/lan/events" && request.method === "GET") {
          const clientId = url.searchParams.get("clientId");
          if (!/^[a-f0-9]{32}$/.test(clientId ?? "")) throw failure("Invalid connection ID.");
          // Replace a reconnecting stream without interrupting other tabs/devices.
          for (const stream of streams) if (stream.session === session && stream.clientId === clientId) stream.response.destroy();
          response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "Connection": "keep-alive", "X-Accel-Buffering": "no" });
          response.write(": connected\n\n");
          const stream = { session, clientId, response };
          streams.add(stream);
          for (const message of Object.values(state.broadcasts)) {
            if (canReceive(session, message.roomId, message)) response.write(`data: ${JSON.stringify(message)}\n\n`);
          }
          request.on("close", () => streams.delete(stream)); return;
        }
        if (url.pathname === "/api/lan/snapshots" && request.method === "GET") {
          hostOnly(session); send(response, 200, state.snapshots); return;
        }
        if (request.method !== "POST") throw failure("Endpoint not found.", "NOT_FOUND", 404);
        const body = await bodyFor(request);
        claimPlayer(session, body.player);
        let result = { data: null, error: null };
        switch (url.pathname) {
          case "/api/lan/host":
            if (session.pinAttempts >= 10) throw failure("Too many PIN attempts. Restart the server to try again.", "PIN_LIMIT", 429);
            if (body.pin !== pin) { session.pinAttempts++; throw failure("Incorrect GM PIN.", "PIN", 403); }
            session.host = true; break;
          case "/api/lan/query": result = query(session, body); break;
          case "/api/lan/replay": {
            const message = state.broadcasts[body.topic];
            if (message && canReceive(session, message.roomId, message)) result.data = message;
            break;
          }
          case "/api/lan/broadcast": {
            if (typeof body.topic !== "string" || body.topic.length > 200) throw failure("Invalid channel.");
            const room = state.rooms.find(room => TOPICS.some(prefix => body.topic === `${prefix}${room.id}` || (prefix === "phone-" && body.topic.startsWith(`${prefix}${room.id}-`))));
            if (!room || typeof body.event !== "string" || body.event.length > 100) throw failure("Unknown channel.");
            if (!session.host) {
              if (!session.rooms.has(room.id)) throw failure("Join this room first.", "FORBIDDEN", 403);
              const ownPhone = body.event === "request" && [...session.players].some(id => body.topic === `phone-${room.id}-${id}` && state.players.some(player => player.id === id && player.room_id === room.id));
              const ownMirror = body.topic === `player-action-modes-${room.id}` && body.event === "player-action-mode" && session.players.has(body.payload?.actorPlayerId)
                && state.players.some(player => player.id === body.payload.actorPlayerId && player.room_id === room.id);
              if (!ownPhone && !ownMirror) throw failure("This broadcast requires GM access.", "FORBIDDEN", 403);
            }
            const message = { type: "broadcast", topic: body.topic, event: body.event, payload: body.payload, roomId: room.id };
            if (session.host && !["sync", "player-action-resolved", "player-action-mode-closed"].includes(body.event)) {
              state.broadcasts[body.topic] = message;
              scheduleSave();
            }
            emit(room.id, message, body.clientId); break;
          }
          case "/api/lan/snapshots": {
            hostOnly(session);
            const snapshots = { ...state.snapshots };
            for (const [key, value] of Object.entries(body)) {
              if (SNAPSHOT_KEY.test(key) && typeof value === "string" && state.rooms.some(room => key.endsWith(room.id))) snapshots[key] = value;
            }
            if (!equal(snapshots, state.snapshots)) save({ ...state, snapshots });
            break;
          }
          case "/api/lan/rpc": {
            if (body.name === "get_server_time") {
              result.data = Date.now();
              break;
            }
            if (body.name === "transition_room_timer") {
              result = transitionRoomTimer(session, body.args);
              break;
            }
            if (["submit_room_player_action", "resolve_room_player_action", "sync_room_player_actions"].includes(body.name)) {
              result = mutatePlayerActions(session, body.name, body.args);
              break;
            }
            if (body.name === "set_room_display_roles") {
              const args = body.args;
              const room = roomFor(args?.p_room_id);
              if (!session.rooms.has(room.id) || room.status !== "finished" || room.game_over_state?.closed === true
                || typeof room.game_over_state?.kind !== "string" || !isObject(room.game_over_state.finalRoles)
                || typeof args.p_enabled !== "boolean") throw failure("Invalid final disclosure.", "FORBIDDEN", 403);
              const saved = state.gmCheckpoints[room.id];
              if (!saved) throw failure("Missing final projection.");
              result.data = commitGMCheckpoint(room, { id: args.p_command_id, expectedRevision: args.p_expected_revision,
                checkpoint: { ...saved.checkpoint, state: { ...saved.checkpoint.state,
                  displayRoles: args.p_enabled ? room.game_over_state.finalRoles : null } } });
              break;
            }
            hostOnly(session);
            if (["read_gm_checkpoint", "commit_gm_checkpoint", "reset_game_room", "remove_test_player"].includes(body.name)) {
              const room = roomFor(body.args?.p_room_id);
              result.data = body.name === "read_gm_checkpoint" ? readGMCheckpoint(room) : commitGMCheckpoint(room, body.args.p_command, body.name === "reset_game_room", body.name === "remove_test_player");
              break;
            }
            if (body.name !== "delete_expired_game_rooms") throw failure("Unknown procedure.");
            const cutoff = Date.now() - 86400000;
            const oldRooms = state.rooms.filter(room => Date.parse(room.created_at) < cutoff);
            deleteRooms(oldRooms);
            result.data = [{ deleted_count: oldRooms.length, current_deleted: oldRooms.some(room => room.id === body.args?.p_room_id) }];
            break;
          }
          default: throw failure("Endpoint not found.", "NOT_FOUND", 404);
        }
        send(response, 200, result); return;
      }
      if (!["GET", "HEAD"].includes(request.method)) throw failure("Method not allowed.", "METHOD", 405);
      const pathname = decodeURIComponent(url.pathname);
      let file = resolve(distDir, `.${pathname}`);
      if (file !== distDir && !file.startsWith(distDir + sep)) throw failure("Invalid file path.", "FORBIDDEN", 403);
      if (!extname(pathname) || pathname === "/index.html") file = resolve(distDir, "index.html");
      const info = await stat(file);
      if (!info.isFile()) throw failure("File not found.", "NOT_FOUND", 404);
      let contents = await readFile(file);
      if (file === resolve(distDir, "index.html")) {
        const session = sessionFor(request, response);
        const config = { joinBaseUrl: typeof joinBaseUrl === "function" ? joinBaseUrl() : joinBaseUrl, host: session.host };
        // Embed mode before any module loads: a failed config request must never fall back to the cloud.
        const bootstrap = `<script>window.__WOTCT_LAN__=${JSON.stringify(config).replaceAll("<", "\\u003c")};</script>`;
        contents = Buffer.from(contents.toString().replace("<head>", `<head>${bootstrap}`));
      }
      response.writeHead(200, { "Content-Type": MIME[extname(file)] ?? "application/octet-stream", "Cache-Control": extname(file) === ".html" ? "no-store" : "public, max-age=3600", "X-Content-Type-Options": "nosniff" });
      response.end(request.method === "HEAD" ? undefined : contents);
    } catch (error) {
      if (response.headersSent) { response.destroy(); return; }
      const status = error.status ?? (error.code === "ENOENT" ? 404 : 500);
      if (status >= 500 && error.code !== "LAN_PERSISTENCE") console.error("LAN server error (%s).", error.code ?? error.name);
      const message = status >= 500 && error.code !== "LAN_PERSISTENCE" ? "Local server error. Check the host's server window." : error.message;
      send(response, status, { data: null, error: { message, code: error.code ?? "LAN_ERROR" } });
    }
  });
  const heartbeat = setInterval(() => {
    for (const { response } of streams) response.write(": keep-alive\n\n");
    for (const [key, session] of sessions) if (Date.now() - session.lastSeen > 86400000 && ![...streams].some(stream => stream.session === session)) sessions.delete(key);
  }, 15000);
  heartbeat.unref();
  return {
    server, pin, databaseFile,
    async close() {
      clearInterval(heartbeat);
      try { save(); }
      finally {
        clearTimeout(broadcastSaveTimer);
        for (const { response } of streams) response.end();
        await new Promise((done, reject) => {
          server.close(error => error ? reject(error) : done());
          // Phones can leave an incomplete request open. Save first, stop accepting
          // connections, then disconnect all HTTP clients so shutdown cannot hang.
          server.closeAllConnections();
        });
      }
    },
  };
}
