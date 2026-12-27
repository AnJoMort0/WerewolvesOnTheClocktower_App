import { isRoleId, type RoleId } from "@/lib/roles";

const PLAYER_ACTION_STATE_VERSION = 1;

const PLAYER_ACTION_ROLES = {
  "t11-assassinate": "t11",
  "t09-resurrect": "t09",
  "v10-assassinate": "v10",
  "v18-resurrect": "v18",
  "v23-web": "v23",
  "t05-copy": "t05",
} as const satisfies Record<string, RoleId>;

export type PlayerActionKind = keyof typeof PLAYER_ACTION_ROLES;

export function getPlayerActionRole(kind: PlayerActionKind) {
  return PLAYER_ACTION_ROLES[kind];
}
export type PlayerActionNotice = "request" | "complete" | "denied";
export type PlayerActionNoticeKey =
  | "gmT11AssassinationRequest"
  | "gmT11AssassinationComplete"
  | "gmT09ResurrectionRequest"
  | "gmT09ResurrectionComplete"
  | "gmV10AssassinationRequest"
  | "gmV18ResurrectionRequest"
  | "gmV23WebRequest"
  | "gmT05CopyRequest"
  | "gmV10AssassinationComplete"
  | "gmV18ResurrectionComplete"
  | "gmV23WebComplete"
  | "gmT05CopyComplete"
  | "gmPlayerActionDenied"
  | "gmT05CopyDenied";

export function getPlayerActionNoticeKey(kind: PlayerActionKind, notice: PlayerActionNotice): PlayerActionNoticeKey {
  if (kind === "t11-assassinate") return notice === "request" ? "gmT11AssassinationRequest" : notice === "complete" ? "gmT11AssassinationComplete" : "gmPlayerActionDenied";
  if (kind === "t09-resurrect") return notice === "request" ? "gmT09ResurrectionRequest" : notice === "complete" ? "gmT09ResurrectionComplete" : "gmPlayerActionDenied";
  if (notice === "denied") return kind === "t05-copy" ? "gmT05CopyDenied" : "gmPlayerActionDenied";
  if (kind === "t05-copy") return notice === "request" ? "gmT05CopyRequest" : "gmT05CopyComplete";
  if (kind === "v18-resurrect") return notice === "request" ? "gmV18ResurrectionRequest" : "gmV18ResurrectionComplete";
  if (kind === "v23-web") return notice === "request" ? "gmV23WebRequest" : "gmV23WebComplete";
  return notice === "request" ? "gmV10AssassinationRequest" : "gmV10AssassinationComplete";
}

export type PlayerActionRequest = {
  id: string;
  kind: PlayerActionKind;
  actorPlayerId: string;
  targetPlayerId: string;
  requestedAt: number;
};

export type PlayerActionState = {
  version: typeof PLAYER_ACTION_STATE_VERSION;
  revision?: number;
  requests: PlayerActionRequest[];
  powerUses: Partial<Record<RoleId, Record<string, number>>>;
};

const EMPTY_PLAYER_ACTION_STATE: PlayerActionState = {
  version: PLAYER_ACTION_STATE_VERSION,
  requests: [],
  powerUses: {},
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isPlayerActionKind(value: unknown): value is PlayerActionKind {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(PLAYER_ACTION_ROLES, value);
}

function normalizeRequests(value: unknown): PlayerActionRequest[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((request): PlayerActionRequest[] => {
    if (!isRecord(request)) return [];
    if (!isPlayerActionKind(request.kind)) return [];
    if (typeof request.actorPlayerId !== "string" || typeof request.targetPlayerId !== "string") return [];
    if (typeof request.requestedAt !== "number" || !Number.isFinite(request.requestedAt)) return [];
    if (typeof request.id !== "string" || !request.id.trim()) return [];
    return [{
      id: request.id,
      kind: request.kind,
      actorPlayerId: request.actorPlayerId,
      targetPlayerId: request.targetPlayerId,
      requestedAt: request.requestedAt,
    }];
  });
}

function normalizePowerUses(value: unknown): PlayerActionState["powerUses"] {
  if (!isRecord(value)) return {};
  const normalized: PlayerActionState["powerUses"] = {};
  for (const [roleId, usesByPlayer] of Object.entries(value)) {
    if (!isRoleId(roleId) || !isRecord(usesByPlayer)) continue;
    const entries = Object.entries(usesByPlayer)
      .flatMap(([playerId, uses]) => typeof uses === "number" && Number.isFinite(uses)
        ? [[playerId, Math.max(0, Math.floor(uses))] as const]
        : []);
    if (entries.length > 0) {
      normalized[roleId] = Object.fromEntries(entries);
    }
  }
  return normalized;
}

export function normalizePlayerActionState(value: unknown): PlayerActionState {
  if (!isRecord(value)) return { ...EMPTY_PLAYER_ACTION_STATE };
  const revision = typeof value.revision === "number" && Number.isSafeInteger(value.revision) && value.revision >= 0
    ? value.revision : undefined;
  return {
    version: PLAYER_ACTION_STATE_VERSION,
    ...(revision === undefined ? {} : { revision }),
    requests: normalizeRequests(value.requests),
    powerUses: normalizePowerUses(value.powerUses),
  };
}

export function createPlayerActionRequestId(actorPlayerId: string, targetPlayerId: string, requestedAt = Date.now()) {
  const random = Math.random().toString(36).slice(2, 8);
  return `${requestedAt}-${actorPlayerId}-${targetPlayerId}-${random}`;
}

export function createPlayerActionRequest(
  kind: PlayerActionKind,
  actorPlayerId: string,
  targetPlayerId: string,
  requestedAt = Date.now(),
): PlayerActionRequest {
  return {
    id: createPlayerActionRequestId(actorPlayerId, targetPlayerId, requestedAt),
    kind,
    actorPlayerId,
    targetPlayerId,
    requestedAt,
  };
}

export function upsertPowerUses(
  state: PlayerActionState,
  roleId: RoleId,
  usesByPlayerId: Record<string, number>,
): PlayerActionState {
  return {
    ...state,
    powerUses: {
      ...state.powerUses,
      [roleId]: Object.fromEntries(
        Object.entries(usesByPlayerId).map(([playerId, uses]) => [playerId, Math.max(0, Math.floor(uses))]),
      ),
    },
  };
}

export function removePlayerActionRequest(state: PlayerActionState, requestId: string): PlayerActionState {
  return {
    ...state,
    requests: state.requests.filter((request) => request.id !== requestId),
  };
}

export function getPowerUseChanges(current: PlayerActionState["powerUses"], desired: PlayerActionState["powerUses"]): PlayerActionState["powerUses"] {
  return Object.fromEntries(Object.entries(desired).filter(([role, uses]) => {
    const previous = current[role as RoleId] ?? {};
    const entries = Object.entries(uses);
    return Object.keys(previous).length !== entries.length || entries.some(([id, count]) => previous[id] !== count);
  }));
}
