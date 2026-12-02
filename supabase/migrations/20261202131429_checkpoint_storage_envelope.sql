-- Checkpoint state is an opaque application payload. Storage must not enumerate
-- roles, effects, action kinds, charge fields or supported gameplay versions.
CREATE OR REPLACE FUNCTION public.is_checkpoint_json(p_value jsonb, p_depth integer DEFAULT 0)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
DECLARE item jsonb; property record;
BEGIN
  IF p_value IS NULL OR p_depth IS NULL OR p_depth < 0 OR p_depth > 64 THEN RETURN false; END IF;
  CASE jsonb_typeof(p_value)
    WHEN 'object' THEN
      FOR property IN SELECT key, value FROM jsonb_each(p_value) LOOP
        IF property.key IN ('__proto__','constructor','prototype')
          OR NOT public.is_checkpoint_json(property.value, p_depth + 1) THEN RETURN false; END IF;
      END LOOP;
    WHEN 'array' THEN
      FOR item IN SELECT value FROM jsonb_array_elements(p_value) LOOP
        IF NOT public.is_checkpoint_json(item, p_depth + 1) THEN RETURN false; END IF;
      END LOOP;
    WHEN 'number' THEN
      IF abs((p_value#>>'{}')::numeric) > 1.7976931348623157e308 THEN RETURN false; END IF;
    ELSE NULL;
  END CASE;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.is_checkpoint_json(jsonb,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_checkpoint_json(jsonb,integer) TO anon, authenticated, service_role;

-- Retain the predicate name used by the existing CHECK and atomic commit RPC.
-- Its responsibility is now the stable storage envelope, not game mechanics.
CREATE OR REPLACE FUNCTION public.is_gameplay_checkpoint(p_checkpoint jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF jsonb_typeof(p_checkpoint) IS DISTINCT FROM 'object'
    OR p_checkpoint - ARRAY['version','state'] <> '{}'::jsonb
    OR jsonb_typeof(p_checkpoint->'version') IS DISTINCT FROM 'number'
    OR (p_checkpoint->>'version')::numeric < 1
    OR (p_checkpoint->>'version')::numeric > 9007199254740991
    OR trunc((p_checkpoint->>'version')::numeric) <> (p_checkpoint->>'version')::numeric
    OR jsonb_typeof(p_checkpoint->'state') IS DISTINCT FROM 'object'
    OR octet_length(p_checkpoint::text) > 750000 THEN RETURN false; END IF;
  RETURN public.is_checkpoint_json(p_checkpoint);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END;
$$;

-- Obsolete gameplay validators are no longer part of the persistence boundary.
-- Historical migration files remain intact; no saved row/file is rewritten.
DROP FUNCTION IF EXISTS public.is_death_ledger(jsonb,jsonb,text);
DROP FUNCTION IF EXISTS public.is_death_value(jsonb,text);
DROP FUNCTION IF EXISTS public.is_current_attack_ledger(jsonb);

ALTER TABLE public.gm_checkpoints DROP CONSTRAINT gm_checkpoints_checkpoint_check;
ALTER TABLE public.gm_checkpoints ADD CONSTRAINT gm_checkpoints_checkpoint_check
  CHECK (public.is_gameplay_checkpoint(checkpoint)) NOT VALID;

-- The approval queue validates transport metadata; the app owns power semantics.
-- Preserve t09's existing role-card target variant and all room/transaction checks.
CREATE OR REPLACE FUNCTION public.player_action_role(p_kind text)
RETURNS text LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT CASE WHEN p_kind ~ '^([a-z][a-z0-9_]{0,63})-[a-z][a-z0-9_-]{0,63}$'
    AND split_part(p_kind,'-',1) NOT IN ('__proto__','constructor','prototype')
    THEN split_part(p_kind,'-',1) END;
$$;
REVOKE EXECUTE ON FUNCTION public.player_action_role(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.player_action_role(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_room_player_action(p_room_id uuid, p_request jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_state jsonb;
  v_id text := p_request->>'id';
  v_kind text := p_request->>'kind';
  v_actor text := p_request->>'actorPlayerId';
  v_target text := p_request->>'targetPlayerId';
  v_requests jsonb;
BEGIN
  IF jsonb_typeof(p_request) IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_request->'id') IS DISTINCT FROM 'string'
    OR length(btrim(v_id)) < 1 OR length(v_id) > 300
    OR public.player_action_role(v_kind) IS NULL
    OR jsonb_typeof(p_request->'actorPlayerId') IS DISTINCT FROM 'string'
    OR jsonb_typeof(p_request->'targetPlayerId') IS DISTINCT FROM 'string' THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_REQUEST';
  END IF;

  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{"version":1,"requests":[],"powerUses":{}}'::jsonb)
    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;
  IF v_state->'version' IS DISTINCT FROM '1'::jsonb
    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'
    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'
    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN
    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND id::text = v_actor) THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_ACTOR';
  END IF;
  IF v_kind = 't09-resurrect' THEN
    IF v_target !~ '^[a-z]{1,2}[0-9]{2}b?$' THEN RAISE EXCEPTION 'PLAYER_ACTION_INVALID_TARGET'; END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND id::text = v_target) THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_TARGET';
  END IF;

  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_state->'resolutions') AS r(entry) WHERE entry->>'requestId' = v_id) THEN
    RETURN jsonb_build_object('status', 'already-resolved', 'state', v_state);
  END IF;
  v_requests := v_state->'requests';
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_requests) AS r(entry)
      WHERE entry->>'id' = v_id OR (entry->>'actorPlayerId' = v_actor AND entry->>'kind' = v_kind)) THEN
    RETURN jsonb_build_object('status', 'already-pending', 'state', v_state);
  END IF;
  IF jsonb_array_length(v_requests) >= 200 THEN RAISE EXCEPTION 'PLAYER_ACTION_TOO_MANY_REQUESTS'; END IF;

  v_requests := v_requests || jsonb_build_array(jsonb_build_object('id', v_id, 'kind', v_kind,
    'actorPlayerId', v_actor, 'targetPlayerId', v_target,
    'requestedAt', floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint));
  v_state := v_state || jsonb_build_object('requests', v_requests,
    'revision', coalesce((v_state->>'revision')::bigint, 0) + 1);
  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;
  RETURN jsonb_build_object('status', 'submitted', 'state', v_state);
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_room_player_action(
  p_room_id uuid,
  p_request_id text,
  p_mutation_id text,
  p_accepted boolean,
  p_power_uses integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_state jsonb;
  v_request jsonb;
  v_resolutions jsonb;
  v_resolution jsonb;
  v_role text;
  v_actor text;
  v_power_uses jsonb;
  v_requests jsonb;
BEGIN
  IF p_request_id IS NULL OR length(btrim(p_request_id)) < 1 OR length(p_request_id) > 300
    OR p_mutation_id IS NULL OR length(btrim(p_mutation_id)) < 1 OR length(p_mutation_id) > 300
    OR p_accepted IS NULL OR (p_power_uses IS NOT NULL AND (NOT p_accepted OR p_power_uses < 0)) THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_RESOLUTION';
  END IF;

  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{"version":1,"requests":[],"powerUses":{}}'::jsonb)
    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;
  IF v_state->'version' IS DISTINCT FROM '1'::jsonb
    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'
    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'
    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN
    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';
  END IF;

  v_resolutions := coalesce(v_state->'resolutions', '[]'::jsonb);
  SELECT entry INTO v_resolution FROM jsonb_array_elements(v_resolutions) AS r(entry)
    WHERE entry->>'requestId' = p_request_id LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('status', 'already-resolved', 'state', v_state, 'resolution', v_resolution);
  END IF;

  SELECT entry INTO v_request FROM jsonb_array_elements(v_state->'requests') AS r(entry)
    WHERE entry->>'id' = p_request_id LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'missing', 'state', v_state); END IF;
  v_role := public.player_action_role(v_request->>'kind');
  v_actor := v_request->>'actorPlayerId';
  IF v_role IS NULL OR v_actor IS NULL THEN RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED'; END IF;

  v_resolution := jsonb_build_object('requestId', p_request_id, 'mutationId', p_mutation_id, 'accepted', p_accepted);
  v_power_uses := v_state->'powerUses';
  IF p_power_uses IS NOT NULL THEN
    v_resolution := v_resolution || jsonb_build_object('uses', p_power_uses);
    v_power_uses := jsonb_set(v_power_uses, ARRAY[v_role],
      coalesce(v_power_uses->v_role, '{}'::jsonb) || jsonb_build_object(v_actor, p_power_uses));
  END IF;
  v_resolutions := v_resolutions || jsonb_build_array(v_resolution);
  -- Bound the acknowledgement history included in each room update.
  WHILE jsonb_array_length(v_resolutions) > 32 LOOP v_resolutions := v_resolutions - 0; END LOOP;
  SELECT coalesce(jsonb_agg(entry ORDER BY position), '[]'::jsonb) INTO v_requests
    FROM jsonb_array_elements(v_state->'requests') WITH ORDINALITY AS r(entry, position)
    WHERE entry->>'id' IS DISTINCT FROM p_request_id;
  v_state := v_state || jsonb_build_object('requests', v_requests, 'powerUses', v_power_uses,
    'resolutions', v_resolutions, 'revision', coalesce((v_state->>'revision')::bigint, 0) + 1);
  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;
  RETURN jsonb_build_object('status', 'resolved', 'state', v_state, 'resolution', v_resolution);
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_room_player_actions(
  p_room_id uuid,
  p_expected_revision bigint,
  p_remove_request_ids text[] DEFAULT NULL,
  p_power_uses jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_state jsonb;
  v_revision bigint;
  v_requests jsonb;
  v_power_uses jsonb;
  v_role text;
  v_uses_by_player jsonb;
BEGIN
  IF p_expected_revision IS NULL OR p_expected_revision < 0
    OR EXISTS (SELECT 1 FROM unnest(p_remove_request_ids) AS r(id) WHERE id IS NULL OR length(btrim(id)) < 1 OR length(id) > 300)
    OR (p_power_uses IS NOT NULL AND jsonb_typeof(p_power_uses) IS DISTINCT FROM 'object') THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';
  END IF;
  FOR v_role, v_uses_by_player IN SELECT key, value FROM jsonb_each(p_power_uses) LOOP
    IF v_role !~ '^[a-z][a-z0-9_]{0,63}$' OR v_role IN ('__proto__','constructor','prototype') OR jsonb_typeof(v_uses_by_player) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_each(v_uses_by_player) AS use_count
        WHERE jsonb_typeof(use_count.value) IS DISTINCT FROM 'number'
          OR use_count.value::numeric NOT BETWEEN 0 AND 2147483647
          OR trunc(use_count.value::numeric) <> use_count.value::numeric) THEN
      RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';
    END IF;
  END LOOP;

  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{"version":1,"requests":[],"powerUses":{}}'::jsonb)
    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;
  IF v_state->'version' IS DISTINCT FROM '1'::jsonb
    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'
    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'
    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN
    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';
  END IF;

  v_revision := coalesce((v_state->>'revision')::bigint, 0);
  IF v_revision <> p_expected_revision THEN RETURN jsonb_build_object('status', 'stale', 'state', v_state); END IF;
  SELECT coalesce(jsonb_agg(entry ORDER BY position), '[]'::jsonb) INTO v_requests
    FROM jsonb_array_elements(v_state->'requests') WITH ORDINALITY AS r(entry, position)
    WHERE NOT coalesce(entry->>'id' = ANY (p_remove_request_ids), false);
  v_power_uses := (v_state->'powerUses') || coalesce(p_power_uses, '{}'::jsonb);
  IF v_requests = v_state->'requests' AND v_power_uses = v_state->'powerUses' THEN
    RETURN jsonb_build_object('status', 'unchanged', 'state', v_state);
  END IF;
  v_state := v_state || jsonb_build_object('requests', v_requests, 'powerUses', v_power_uses, 'revision', v_revision + 1);
  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;
  RETURN jsonb_build_object('status', 'synced', 'state', v_state);
END;
$$;

