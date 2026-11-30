import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { RoleId } from "@/lib/roles";
import { normalizePlayerActionState, type PlayerActionRequest, type PlayerActionState } from "@/lib/playerActions";

type Resolution = { mutationId: string; accepted: boolean; uses?: number };

function parseStateResult<Status extends string>(data: Json, statuses: readonly Status[]) {
  if (!data || typeof data !== "object" || Array.isArray(data) || !data.state
    || typeof data.state !== "object" || Array.isArray(data.state) || data.state.version !== 1) return null;
  const status = statuses.find((value) => value === data.status);
  return status ? { status, state: normalizePlayerActionState(data.state) } : null;
}

export async function submitRoomPlayerAction(roomId: string, request: PlayerActionRequest) {
  const { data, error } = await supabase.rpc("submit_room_player_action", { p_room_id: roomId, p_request: request });
  return error ? null : parseStateResult(data, ["submitted", "already-pending", "already-resolved"] as const);
}

export async function synchronizeRoomPlayerActions(
  roomId: string,
  state: PlayerActionState,
  removeRequestIds: string[],
  powerUses: Partial<Record<RoleId, Record<string, number>>>,
) {
  const { data, error } = await supabase.rpc("sync_room_player_actions", {
    p_room_id: roomId,
    p_expected_revision: state.revision ?? 0,
    p_remove_request_ids: removeRequestIds,
    p_power_uses: powerUses,
  });
  return error ? null : parseStateResult(data, ["synced", "unchanged", "stale"] as const);
}

export async function resolveRoomPlayerAction(roomId: string, requestId: string, decision: Resolution) {
  const args = {
    p_room_id: roomId,
    p_request_id: requestId,
    p_mutation_id: decision.mutationId,
    p_accepted: decision.accepted,
    ...(decision.uses === undefined ? {} : { p_power_uses: decision.uses }),
  };
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { data, error } = await supabase.rpc("resolve_room_player_action", args);
    if (error) continue;
    const result = parseStateResult(data, ["resolved", "already-resolved", "missing"] as const);
    if (!result) return null;
    if (result.status === "missing") return { ...result, resolution: null };
    const resolution = data && typeof data === "object" && !Array.isArray(data) ? data.resolution : null;
    if (!resolution || typeof resolution !== "object" || Array.isArray(resolution)
      || typeof resolution.mutationId !== "string" || typeof resolution.accepted !== "boolean") return null;
    return { ...result, resolution: {
      mutationId: resolution.mutationId,
      accepted: resolution.accepted,
      uses: typeof resolution.uses === "number" ? resolution.uses : undefined,
    } };
  }
  return null;
}
