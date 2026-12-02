// Transport namespaces are bounded identifiers, not a list of implemented powers.
const actionRole = kind => {
  if (typeof kind !== "string") return undefined;
  const role = /^([a-z][a-z0-9_]{0,63})-[a-z][a-z0-9_-]{0,63}$/.exec(kind)?.[1];
  return role && !["__proto__", "constructor", "prototype"].includes(role) ? role : undefined;
};
const MAX_REQUESTS = 200;
const MAX_RESOLUTIONS = 32;

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const isId = value => typeof value === "string" && value.trim().length > 0 && value.length <= 300;
const isUseCount = value => Number.isSafeInteger(value) && value >= 0 && value <= 2_147_483_647;

function invalid(message, status = 400) {
  throw Object.assign(new Error(message), { code: "PLAYER_ACTION_INVALID", status });
}

function readState(value) {
  if (value == null) return { version: 1, requests: [], powerUses: {} };
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.requests) || !isRecord(value.powerUses)
    || (value.revision !== undefined && (!Number.isSafeInteger(value.revision) || value.revision < 0))
    || (value.resolutions !== undefined && !Array.isArray(value.resolutions))) invalid("Unsupported player action state.");
  return value;
}

function advance(state, changes) {
  return { ...state, ...changes, revision: (state.revision ?? 0) + 1 };
}

export function submitRoomPlayerAction(value, request, players, canActAs, now = Date.now()) {
  if (!isRecord(request) || !isId(request.id) || !actionRole(request.kind)
    || !isId(request.actorPlayerId) || !isId(request.targetPlayerId)) invalid("Invalid player action.");
  const { id, kind, actorPlayerId, targetPlayerId } = request;
  if (!canActAs(actorPlayerId) || !players.some(player => player.id === actorPlayerId)) {
    invalid("Invalid player action actor.", 403);
  }
  const targetExists = kind === "t09-resurrect"
    ? /^[a-z]{1,2}[0-9]{2}(?:b)?$/.test(targetPlayerId)
    : players.some(player => player.id === targetPlayerId);
  if (!targetExists) invalid("Invalid player action target.");

  const state = readState(value);
  if (state.resolutions?.some(resolution => resolution.requestId === id)) return { status: "already-resolved", state };
  if (state.requests.some(request => request.id === id || (request.actorPlayerId === actorPlayerId && request.kind === kind))) {
    return { status: "already-pending", state };
  }
  if (state.requests.length >= MAX_REQUESTS) invalid("Too many pending player actions.");
  const requests = [...state.requests, { id, kind, actorPlayerId, targetPlayerId, requestedAt: now }];
  return { status: "submitted", state: advance(state, { requests }) };
}

export function resolveRoomPlayerAction(value, { p_request_id: requestId, p_mutation_id: mutationId, p_accepted: accepted, p_power_uses: uses }) {
  if (!isId(requestId) || !isId(mutationId) || typeof accepted !== "boolean"
    || (uses != null && (!accepted || !isUseCount(uses)))) invalid("Invalid player action resolution.");
  const state = readState(value);
  const previous = state.resolutions?.find(resolution => resolution.requestId === requestId);
  if (previous) return { status: "already-resolved", state, resolution: previous };
  const request = state.requests.find(request => request.id === requestId);
  if (!request) return { status: "missing", state };
  const role = actionRole(request.kind);
  if (!role) invalid("Unsupported player action kind.");

  const resolution = { requestId, mutationId, accepted, ...(uses == null ? {} : { uses }) };
  const powerUses = uses == null ? state.powerUses : {
    ...state.powerUses,
    [role]: { ...state.powerUses[role], [request.actorPlayerId]: uses },
  };
  const requests = state.requests.filter(request => request.id !== requestId);
  const resolutions = [...(state.resolutions ?? []), resolution].slice(-MAX_RESOLUTIONS);
  return { status: "resolved", state: advance(state, { powerUses, requests, resolutions }), resolution };
}

export function syncRoomPlayerActions(value, { p_expected_revision: revision, p_remove_request_ids: removed, p_power_uses: powerUses }) {
  if (!Number.isSafeInteger(revision) || revision < 0 || (removed != null && (!Array.isArray(removed) || !removed.every(isId)))
    || (powerUses != null && (!isRecord(powerUses) || !Object.entries(powerUses).every(([role, uses]) => (
      /^[a-z][a-z0-9_]{0,63}$/.test(role) && !["__proto__", "constructor", "prototype"].includes(role) && isRecord(uses) && Object.values(uses).every(isUseCount)
    ))))) invalid("Invalid player action sync.");

  const state = readState(value);
  if ((state.revision ?? 0) !== revision) return { status: "stale", state };
  const removals = new Set(removed);
  const requests = state.requests.filter(request => !removals.has(request.id));
  const changedUses = powerUses && Object.entries(powerUses).some(([role, uses]) => {
    const previous = state.powerUses[role];
    return !previous || Object.keys(previous).length !== Object.keys(uses).length
      || Object.entries(uses).some(([id, count]) => previous[id] !== count);
  });
  if (requests.length === state.requests.length && !changedUses) return { status: "unchanged", state };
  return { status: "synced", state: advance(state, { requests, powerUses: { ...state.powerUses, ...powerUses } }) };
}
