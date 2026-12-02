-- New games use v3. Existing saved games are retained, never reinterpreted/deleted.
-- Validate the new identity envelope independently of the LAN implementation.
CREATE FUNCTION public.is_gameplay_checkpoint(p_checkpoint jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  g jsonb := p_checkpoint#>'{state,gameplay}';
  a jsonb;
  p jsonb;
  field_name text;
  previous_order bigint := 0;
  action_ids text[] := '{}';
  request_ids text[] := '{}';
  result_ids text[] := '{}';
BEGIN
  IF jsonb_typeof(p_checkpoint) IS DISTINCT FROM 'object'
    OR p_checkpoint->'version' IS DISTINCT FROM '3'::jsonb
    OR jsonb_typeof(p_checkpoint->'state') IS DISTINCT FROM 'object'
    OR jsonb_typeof(g) IS DISTINCT FROM 'object'
    OR jsonb_typeof(g->'cycle') IS DISTINCT FROM 'object'
    OR jsonb_typeof(g#>'{cycle,id}') IS DISTINCT FROM 'string'
    OR length(g#>>'{cycle,id}') NOT BETWEEN 1 AND 200
    OR jsonb_typeof(g#>'{cycle,nightNumber}') IS DISTINCT FROM 'number'
    OR (g#>>'{cycle,nightNumber}') !~ '^[1-9][0-9]{0,15}$'
    OR (g#>>'{cycle,nightNumber}')::numeric > 9007199254740991
    OR g#>'{cycle,nightNumber}' IS DISTINCT FROM p_checkpoint#>'{state,nightNumber}'
    OR jsonb_typeof(g->'nextOrder') IS DISTINCT FROM 'number'
    OR (g->>'nextOrder') !~ '^[1-9][0-9]{0,15}$'
    OR (g->>'nextOrder')::numeric > 9007199254740991
    OR jsonb_typeof(g->'powerInstances') IS DISTINCT FROM 'object'
    OR jsonb_typeof(g->'actions') IS DISTINCT FROM 'array' THEN RETURN false; END IF;

  IF EXISTS (SELECT 1 FROM jsonb_each(g->'powerInstances') e WHERE e.key IS DISTINCT FROM e.value->>'playerId') THEN
    RETURN false;
  END IF;
  FOR p IN SELECT value FROM jsonb_each(g->'powerInstances')
    UNION ALL SELECT value->'power' FROM jsonb_array_elements(g->'actions')
  LOOP
    IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR p->>'roleId' IS DISTINCT FROM 'v10'
      OR p->>'provenance' IS DISTINCT FROM 'original' THEN RETURN false; END IF;
    FOREACH field_name IN ARRAY ARRAY['id','playerId','acquisitionId','lifeId'] LOOP
      IF jsonb_typeof(p->field_name) IS DISTINCT FROM 'string'
        OR length(p->>field_name) NOT BETWEEN 1 AND 200 THEN RETURN false; END IF;
    END LOOP;
  END LOOP;

  FOR a IN SELECT value FROM jsonb_array_elements(g->'actions') LOOP
    IF jsonb_typeof(a) IS DISTINCT FROM 'object'
      OR jsonb_typeof(a->'id') IS DISTINCT FROM 'string' OR length(a->>'id') NOT BETWEEN 1 AND 200
      OR a->>'id' = ANY(action_ids) OR a->>'kind' IS DISTINCT FROM 'paranoid-assassination'
      OR a->'cycleId' IS DISTINCT FROM g#>'{cycle,id}'
      OR jsonb_typeof(a->'order') IS DISTINCT FROM 'number' OR (a->>'order') !~ '^[1-9][0-9]{0,15}$'
      OR (a->>'order')::numeric <= previous_order OR (a->>'order')::numeric >= (g->>'nextOrder')::numeric
      OR (a->'requestId' IS DISTINCT FROM 'null'::jsonb AND (jsonb_typeof(a->'requestId') IS DISTINCT FROM 'string'
        OR length(a->>'requestId') NOT BETWEEN 1 AND 200 OR a->>'requestId' = ANY(request_ids)))
      OR jsonb_typeof(a->'use') IS DISTINCT FROM 'object' OR a#>>'{use,field}' IS DISTINCT FROM 'paranoidCharges'
      OR a#>'{use,before}' NOT IN ('0'::jsonb, '1'::jsonb)
      OR a#>'{use,before}' IS NULL OR a#>'{use,after}' IS NULL
      OR a#>'{use,after}' IS DISTINCT FROM to_jsonb((a#>>'{use,before}')::integer + 1)
      OR jsonb_typeof(a->'result') IS DISTINCT FROM 'object'
      OR jsonb_typeof(a#>'{result,id}') IS DISTINCT FROM 'string' OR length(a#>>'{result,id}') NOT BETWEEN 1 AND 200
      OR a#>>'{result,id}' = ANY(result_ids) OR a#>'{result,revision}' IS DISTINCT FROM '1'::jsonb
      OR coalesce(a#>>'{result,outcome}', '') NOT IN ('successful', 'prevented') THEN RETURN false; END IF;
    FOREACH field_name IN ARRAY ARRAY['selectedTargetIds','resolvedTargetIds','randomChoices','dependencyIds','logIds'] LOOP
      IF jsonb_typeof(a->field_name) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
      IF EXISTS (SELECT 1 FROM jsonb_array_elements(a->field_name) item
        WHERE jsonb_typeof(item) IS DISTINCT FROM 'string' OR length(item#>>'{}') NOT BETWEEN 1 AND 200) THEN RETURN false; END IF;
    END LOOP;
    IF jsonb_array_length(a->'selectedTargetIds') <> 1 OR jsonb_array_length(a->'resolvedTargetIds') <> 1
      OR jsonb_array_length(a->'randomChoices') > 1
      OR (jsonb_array_length(a->'randomChoices') = 1 AND a#>'{randomChoices,0}' IS DISTINCT FROM a#>'{resolvedTargetIds,0}')
      OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(a->'dependencyIds') d WHERE NOT d = ANY(action_ids)) THEN RETURN false; END IF;
    action_ids := array_append(action_ids, a->>'id');
    result_ids := array_append(result_ids, a#>>'{result,id}');
    IF a->'requestId' <> 'null'::jsonb THEN request_ids := array_append(request_ids, a->>'requestId'); END IF;
    previous_order := (a->>'order')::bigint;
  END LOOP;
  RETURN true;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_gameplay_checkpoint(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_gameplay_checkpoint(jsonb) TO anon, authenticated, service_role;

ALTER TABLE public.gm_checkpoints DROP CONSTRAINT gm_checkpoints_checkpoint_check;
ALTER TABLE public.gm_checkpoints ADD CONSTRAINT gm_checkpoints_checkpoint_check
  CHECK (public.is_gameplay_checkpoint(checkpoint)) NOT VALID;
CREATE OR REPLACE FUNCTION public.commit_gm_checkpoint(p_room_id uuid, p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
  v_saved public.gm_checkpoints%ROWTYPE;
  v_revision bigint;
  v_expected bigint;
  v_command_id text := p_command->>'id';
  v_checkpoint jsonb := p_command->'checkpoint';
  v_phase jsonb := p_command->'phase';
  v_action jsonb := p_command->'decision';
  v_players jsonb := coalesce(p_command->'players', '[]'::jsonb);
  v_patch jsonb;
  v_player_id uuid;
  v_action_result jsonb;
  v_timer_result jsonb;
  v_status text := p_command->>'roomStatus';
  v_game_over jsonb := p_command->'gameOver';
BEGIN
  IF jsonb_typeof(p_command) IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_command->'id') IS DISTINCT FROM 'string'
    OR length(btrim(v_command_id)) NOT BETWEEN 1 AND 100
    OR jsonb_typeof(p_command->'expectedRevision') IS DISTINCT FROM 'number'
    OR (p_command->>'expectedRevision') !~ '^[0-9]{1,16}$'
    OR jsonb_typeof(v_checkpoint) IS DISTINCT FROM 'object'
    OR NOT public.is_gameplay_checkpoint(v_checkpoint)
    OR jsonb_typeof(v_checkpoint->'state') IS DISTINCT FROM 'object'
    OR octet_length(v_checkpoint::text) > 750000
    OR jsonb_typeof(v_players) IS DISTINCT FROM 'array'
    OR (v_status IS NOT NULL AND v_status NOT IN ('playing', 'lobby', 'finished'))
    OR (v_game_over IS NOT NULL AND (v_status IS DISTINCT FROM 'finished'
      OR jsonb_typeof(v_game_over) IS DISTINCT FROM 'object')) THEN
    RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_COMMAND';
  END IF;
  IF jsonb_array_length(v_players) > 100 THEN RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ROSTER'; END IF;
  v_expected := (p_command->>'expectedRevision')::bigint;

  -- Use the same first lock as the timer and queue RPCs.
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'GM_CHECKPOINT_ROOM_NOT_FOUND'; END IF;
  SELECT * INTO v_saved FROM public.gm_checkpoints WHERE room_id = p_room_id;
  v_revision := coalesce(v_saved.revision, 0);
  IF v_saved.command_id = v_command_id THEN
    RETURN jsonb_build_object('status', 'duplicate', 'revision', v_revision, 'commandId', v_command_id,
      'phaseState', v_room.phase_state, 'timerState', v_room.timer_state, 'timerDefaults', v_room.timer_defaults,
      'playerActionState', v_room.player_action_state);
  END IF;
  IF v_revision <> v_expected THEN
    RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);
  END IF;

  IF v_phase IS NOT NULL THEN
    IF jsonb_typeof(v_phase) IS DISTINCT FROM 'object'
      OR jsonb_typeof(v_phase->'expectedTimerRevision') IS DISTINCT FROM 'number'
      OR (v_phase->>'expectedTimerRevision') !~ '^[0-9]{1,16}$'
      OR jsonb_typeof(v_phase->'number') IS DISTINCT FROM 'number'
      OR (v_phase->>'number') !~ '^[0-9]{1,6}$'
      OR jsonb_typeof(v_phase->'beginnerMode') IS DISTINCT FROM 'boolean' THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_PHASE';
    END IF;
    IF coalesce((v_room.timer_state->>'revision')::bigint, 0) <> (v_phase->>'expectedTimerRevision')::bigint THEN
      RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);
    END IF;
  END IF;

  IF v_action IS NOT NULL THEN
    IF jsonb_typeof(v_action) IS DISTINCT FROM 'object'
      OR jsonb_typeof(v_action->'requestId') IS DISTINCT FROM 'string'
      OR jsonb_typeof(v_action->'accepted') IS DISTINCT FROM 'boolean'
      OR (v_action ? 'uses' AND (jsonb_typeof(v_action->'uses') IS DISTINCT FROM 'number'
        OR (v_action->>'uses') !~ '^[0-9]{1,9}$')) THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_DECISION';
    END IF;
    v_action_result := public.resolve_room_player_action(p_room_id, v_action->>'requestId',
      v_command_id, (v_action->>'accepted')::boolean, (v_action->>'uses')::integer);
    IF v_action_result->>'status' <> 'resolved' THEN
      RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);
    END IF;
  END IF;

  FOR v_patch IN SELECT value FROM jsonb_array_elements(v_players) LOOP
    IF jsonb_typeof(v_patch) IS DISTINCT FROM 'object' OR jsonb_typeof(v_patch->'id') IS DISTINCT FROM 'string'
      OR v_patch - ARRAY['id', 'is_alive', 'character', 'traveller_state'] <> '{}'::jsonb
      OR NOT (v_patch ? 'is_alive' OR v_patch ? 'character' OR v_patch ? 'traveller_state')
      OR (v_patch ? 'traveller_state' AND (
        jsonb_typeof(v_patch->'traveller_state') IS DISTINCT FROM 'string'
        OR v_patch->>'traveller_state' NOT IN ('placed', 'exiled')))
      OR (v_patch ? 'is_alive' AND jsonb_typeof(v_patch->'is_alive') IS DISTINCT FROM 'boolean')
      OR (v_patch ? 'character' AND jsonb_typeof(v_patch->'character') NOT IN ('string', 'null'))
      OR length(v_patch->>'character') > 4096 THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_PLAYER';
    END IF;
    v_player_id := (v_patch->>'id')::uuid;
    UPDATE public.players SET
      is_alive = CASE WHEN v_patch ? 'is_alive' THEN (v_patch->>'is_alive')::boolean ELSE is_alive END,
      character = CASE WHEN v_patch ? 'character' THEN v_patch->>'character' ELSE character END,
      traveller_state = CASE WHEN v_patch ? 'traveller_state' THEN v_patch->>'traveller_state' ELSE traveller_state END
    WHERE id = v_player_id AND room_id = p_room_id AND (NOT v_patch ? 'traveller_state' OR is_traveller);
    IF NOT FOUND THEN RAISE EXCEPTION 'GM_CHECKPOINT_PLAYER_NOT_FOUND'; END IF;
  END LOOP;

  IF v_phase IS NOT NULL THEN
    v_timer_result := public.transition_room_timer(p_room_id, 'set_phase',
      (v_phase->>'expectedTimerRevision')::bigint, v_command_id, v_phase->>'phase',
      (v_phase->>'number')::integer, (v_phase->>'beginnerMode')::boolean, NULL);
  END IF;
  IF v_status = 'lobby' THEN
    UPDATE public.players SET character = NULL, is_alive = true, is_ready = false,
      is_traveller = false, traveller_state = NULL, traveller_role = NULL, traveller_alignment = NULL,
      last_seen_at = now() WHERE room_id = p_room_id;
    UPDATE public.rooms SET status = v_status, phase_state = NULL, timer_state = NULL,
      player_action_state = NULL, game_over_state = NULL WHERE id = p_room_id;
  ELSIF v_status IS NOT NULL THEN
    UPDATE public.rooms SET status = v_status, game_over_state = coalesce(v_game_over, game_over_state)
    WHERE id = p_room_id;
  END IF;

  INSERT INTO public.gm_checkpoints(room_id, revision, command_id, checkpoint)
  VALUES (p_room_id, v_expected + 1, v_command_id, v_checkpoint)
  ON CONFLICT (room_id) DO UPDATE SET revision = excluded.revision, command_id = excluded.command_id,
    checkpoint = excluded.checkpoint;
  RETURN jsonb_build_object('status', 'saved', 'revision', v_expected + 1, 'commandId', v_command_id)
    || CASE WHEN v_timer_result IS NULL THEN '{}'::jsonb ELSE v_timer_result - 'changed' - 'serverNowMs' END
    || CASE WHEN v_action_result IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('playerActionState', v_action_result->'state') END;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.read_gm_checkpoint(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.commit_gm_checkpoint(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_gm_checkpoint(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.commit_gm_checkpoint(uuid, jsonb) TO anon, authenticated, service_role;

