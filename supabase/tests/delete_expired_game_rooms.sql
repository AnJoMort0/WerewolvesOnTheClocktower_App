BEGIN;
SET LOCAL ROLE anon;
DO $$
DECLARE
  active_id uuid;
  recent uuid;
  outcome record;
BEGIN
  INSERT INTO public.rooms(code,created_at,status) VALUES
    ('AAAAA',statement_timestamp()-interval '25 hours','lobby'),
    ('BBBBB',statement_timestamp()-interval '25 hours','finished');
  INSERT INTO public.rooms(code,created_at,status) VALUES
    ('CCCCC',statement_timestamp()-interval '24 hours 1 second','playing') RETURNING id INTO active_id;
  INSERT INTO public.rooms(code,created_at,status) VALUES
    ('DDDDD',statement_timestamp()-interval '24 hours','finished') RETURNING id INTO recent;
  INSERT INTO public.players(room_id,name) VALUES (active_id,'Old'), (recent,'Keep');
  INSERT INTO public.gm_checkpoints(room_id,revision,command_id,checkpoint)
    VALUES (active_id,1,'old','{"version":1,"state":{}}'), (recent,1,'new','{"version":1,"state":{}}');
  DELETE FROM public.rooms WHERE id = active_id;
  IF FOUND OR public.cleanup_old_rooms(interval '0 hours') <> 0
    THEN RAISE EXCEPTION 'unconfirmed path allowed deletion'; END IF;
  SELECT * INTO outcome FROM public.delete_expired_game_rooms(active_id);
  IF current_setting('wotct.expiry_request', true) = 'confirmed'
    THEN RAISE EXCEPTION 'policy setting escaped function'; END IF;
  IF outcome.deleted_count <> 3 OR NOT outcome.current_deleted
     OR EXISTS (SELECT FROM public.rooms WHERE id <> recent)
     OR EXISTS (SELECT FROM public.players WHERE room_id = active_id)
     OR EXISTS (SELECT FROM public.gm_checkpoints WHERE room_id = active_id)
     OR NOT EXISTS (SELECT FROM public.players WHERE room_id = recent)
     OR NOT EXISTS (SELECT FROM public.gm_checkpoints WHERE room_id = recent)
    THEN RAISE EXCEPTION 'creation cutoff or cascade failed'; END IF;
  SELECT * INTO outcome FROM public.delete_expired_game_rooms(recent);
  IF outcome.deleted_count <> 0 OR outcome.current_deleted THEN RAISE EXCEPTION 'repeat deletion'; END IF;
END;
$$;
ROLLBACK;
