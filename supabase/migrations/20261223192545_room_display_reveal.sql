-- A public display can change only the already-confirmed final disclosure.
-- Reuse the existing room lock, checkpoint CAS, retry identity and revision signal.
CREATE FUNCTION public.set_room_display_roles(
  p_room_id uuid, p_enabled boolean, p_expected_revision bigint, p_command_id text
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  r public.rooms%ROWTYPE;
  c public.gm_checkpoints%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND OR r.status IS DISTINCT FROM 'finished'
    OR r.game_over_state->'closed' = 'true'::jsonb
    OR jsonb_typeof(r.game_over_state->'kind') IS DISTINCT FROM 'string'
    OR jsonb_typeof(r.game_over_state->'finalRoles') IS DISTINCT FROM 'object'
    OR p_enabled IS NULL THEN
    RAISE EXCEPTION 'Invalid final disclosure';
  END IF;
  SELECT * INTO c FROM public.gm_checkpoints WHERE room_id = p_room_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Missing final projection'; END IF;
  RETURN public.commit_gm_checkpoint(p_room_id, jsonb_build_object(
    'id', p_command_id, 'expectedRevision', p_expected_revision,
    'checkpoint', jsonb_set(c.checkpoint, '{state,displayRoles}',
      CASE WHEN p_enabled THEN r.game_over_state->'finalRoles' ELSE 'null'::jsonb END)));
END;
$$;
REVOKE ALL ON FUNCTION public.set_room_display_roles(uuid,boolean,bigint,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_room_display_roles(uuid,boolean,bigint,text) TO anon, authenticated;
