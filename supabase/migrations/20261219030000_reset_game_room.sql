-- Apply once to each existing database before enabling fresh-room Reset.
BEGIN;

CREATE OR REPLACE FUNCTION public.reset_game_room(p_room_id uuid, p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  previous public.rooms%ROWTYPE;
  destination uuid;
  code_input text := p_command->>'resetCode';
  result jsonb;
  fresh jsonb;
BEGIN
  IF jsonb_typeof(p_command->'resetCode') IS DISTINCT FROM 'string'
     OR code_input !~ '^[A-HJ-NP-Z2-9]{5}$'
     OR jsonb_typeof(p_command->'id') IS DISTINCT FROM 'string'
     OR (p_command->>'id') !~ '^[0-9a-f]{32}$'
     OR coalesce(p_command->'players', '[]'::jsonb) <> '[]'::jsonb
     OR (p_command - ARRAY['id','expectedRevision','checkpoint','resetCode','players']) <> '{}'::jsonb THEN
    RAISE EXCEPTION 'INVALID_ROOM_RESET';
  END IF;
  destination := (p_command->>'id')::uuid;
  SELECT * INTO previous FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'GM_CHECKPOINT_ROOM_NOT_FOUND'; END IF;
  IF previous.game_over_state @> '{"closed":true}'::jsonb
     AND previous.game_over_state->>'successor' IS DISTINCT FROM destination::text THEN
    RAISE EXCEPTION 'ROOM_CLOSED';
  END IF;

  -- The original room is the durable receipt if either response is lost.
  result := public.commit_gm_checkpoint(p_room_id, (p_command - 'resetCode') ||
    jsonb_build_object('roomStatus','finished','gameOver',jsonb_build_object('closed',true,'successor',destination)));
  IF result->>'status' <> 'saved' THEN RETURN result; END IF;
  UPDATE public.rooms SET phase_state = NULL, timer_state = NULL, player_action_state = NULL
    WHERE id = p_room_id;
  INSERT INTO public.rooms(id, code, language, timer_defaults)
    VALUES (destination, code_input, previous.language, previous.timer_defaults);
  UPDATE public.players SET room_id = destination, character = NULL, is_ready = false, is_alive = true,
    is_traveller = false, traveller_state = NULL, traveller_role = NULL, traveller_alignment = NULL
    WHERE room_id = p_room_id;
  fresh := public.commit_gm_checkpoint(destination, jsonb_build_object(
    'id', p_command->>'id', 'expectedRevision', 0, 'checkpoint', p_command->'checkpoint'));
  IF fresh->>'status' IS DISTINCT FROM 'saved' THEN RAISE EXCEPTION 'ROOM_RESET_FAILED'; END IF;
  RETURN result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reset_game_room(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reset_game_room(uuid,jsonb) TO anon, authenticated, service_role;

COMMIT;
