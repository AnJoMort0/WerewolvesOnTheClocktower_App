-- Atomic checkpoint/queue correction. No gameplay catalogue or new permissions.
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
  v_sync jsonb := p_command->'actionSync';
  v_role_uses jsonb;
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

  -- Queue submissions may arrive after planning. Preserve every unlisted request
  -- and synchronize against the latest locked queue after any decision.
  IF v_sync IS NOT NULL THEN
    IF jsonb_typeof(v_sync) IS DISTINCT FROM 'object'
      OR jsonb_typeof(v_sync->'removeRequestIds') IS DISTINCT FROM 'array'
      OR jsonb_typeof(v_sync->'powerUses') IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ACTION_SYNC';
    END IF;
    IF jsonb_array_length(v_sync->'removeRequestIds') > 200
      OR (SELECT count(*) FROM jsonb_each(v_sync->'powerUses')) > 100
      OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_sync->'removeRequestIds') r WHERE jsonb_typeof(r) <> 'string') THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ACTION_SYNC';
    END IF;
    FOR v_role_uses IN SELECT value FROM jsonb_each(v_sync->'powerUses') LOOP
      IF jsonb_typeof(v_role_uses) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ACTION_SYNC'; END IF;
      IF (SELECT count(*) FROM jsonb_each(v_role_uses)) > 100 OR EXISTS (
        SELECT 1 FROM jsonb_each(v_role_uses) u
        WHERE NOT EXISTS (SELECT 1 FROM public.players p WHERE p.id::text = u.key AND p.room_id = p_room_id)
      ) THEN RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ACTION_SYNC'; END IF;
    END LOOP;
    SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id;
    v_action_result := public.sync_room_player_actions(p_room_id,
      coalesce((v_room.player_action_state->>'revision')::bigint, 0),
      ARRAY(SELECT jsonb_array_elements_text(v_sync->'removeRequestIds')), v_sync->'powerUses');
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

