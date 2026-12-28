-- Apply to both existing hosted databases before deploying the removal control.
-- No table/role catalogue changes. Checkpoint, roster deletion and revision are atomic.
BEGIN;

CREATE OR REPLACE FUNCTION public.remove_test_player(p_room_id uuid, p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  previous public.rooms%ROWTYPE;
  result jsonb;
  player_id text := p_command->>'removeTestPlayerId';
BEGIN
  IF jsonb_typeof(p_command) IS DISTINCT FROM 'object'
     OR jsonb_typeof(p_command->'removeTestPlayerId') IS DISTINCT FROM 'string'
     OR player_id !~* '^7e57c0de-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
     OR coalesce(p_command->'players', '[]'::jsonb) <> '[]'::jsonb
     OR (p_command - ARRAY['id','expectedRevision','checkpoint','players','removeTestPlayerId']) <> '{}'::jsonb THEN
    RAISE EXCEPTION 'INVALID_TEST_PLAYER_REMOVAL';
  END IF;
  SELECT * INTO previous FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'GM_CHECKPOINT_ROOM_NOT_FOUND'; END IF;
  IF previous.status <> 'lobby' THEN RAISE EXCEPTION 'INVALID_TEST_PLAYER_REMOVAL'; END IF;

  result := public.commit_gm_checkpoint(p_room_id, p_command - 'removeTestPlayerId');
  IF result->>'status' IS DISTINCT FROM 'saved' THEN RETURN result; END IF;
  DELETE FROM public.players WHERE id = player_id::uuid AND room_id = p_room_id AND character IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'TEST_PLAYER_NOT_FOUND'; END IF;
  RETURN result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.remove_test_player(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.remove_test_player(uuid,jsonb) TO anon, authenticated, service_role;

COMMIT;
