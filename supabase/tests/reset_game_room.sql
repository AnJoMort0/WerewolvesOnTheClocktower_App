BEGIN;
SET LOCAL ROLE anon;
DO $$
DECLARE
  original uuid;
  target uuid := gen_random_uuid();
  member uuid;
  token text;
  cmd jsonb;
BEGIN
  INSERT INTO public.rooms(code, language) VALUES ('ABCDE','fr') RETURNING id INTO original;
  INSERT INTO public.players(room_id,name,seat_position,is_ready,is_alive,character)
    VALUES (original,'Guest',3,true,false,'assigned') RETURNING id, player_token INTO member, token;
  cmd := jsonb_build_object('id',replace(target::text,'-',''), 'expectedRevision',0,
    'checkpoint','{"version":1,"state":{}}'::jsonb,'resetCode','ABCDE');
  BEGIN
    PERFORM public.reset_game_room(original,cmd);
    RAISE EXCEPTION 'accepted duplicate code';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  IF EXISTS (SELECT FROM public.gm_checkpoints WHERE room_id = original)
     OR NOT EXISTS (SELECT FROM public.rooms WHERE id = original AND status = 'lobby')
     OR NOT EXISTS (SELECT FROM public.players WHERE id = member AND room_id = original AND is_ready)
    THEN RAISE EXCEPTION 'failed reset persisted'; END IF;
  cmd := cmd || '{"resetCode":"FGHJK"}'::jsonb;
  IF public.reset_game_room(original,cmd)->>'status' IS DISTINCT FROM 'saved'
    THEN RAISE EXCEPTION 'failed reset'; END IF;
  IF public.reset_game_room(original,cmd)->>'status' IS DISTINCT FROM 'duplicate'
    THEN RAISE EXCEPTION 'failed retry'; END IF;
  IF NOT EXISTS (SELECT FROM public.rooms WHERE id = original AND status = 'finished'
                 AND game_over_state->>'successor' = target::text)
     OR NOT EXISTS (SELECT FROM public.rooms WHERE id = target AND language = 'fr' AND status = 'lobby')
     OR NOT EXISTS (SELECT FROM public.players WHERE id = member AND room_id = target AND name = 'Guest'
                    AND seat_position = 3 AND player_token = token AND NOT is_ready AND is_alive AND character IS NULL)
     OR NOT EXISTS (SELECT FROM public.gm_checkpoints WHERE room_id = target AND revision = 1
                    AND checkpoint = cmd->'checkpoint')
    THEN RAISE EXCEPTION 'inconsistent reset'; END IF;
END;
$$;
ROLLBACK;
