BEGIN;
-- Existing housekeeping semantics: five-day default, all statuses, activity and completion.
DO $$
DECLARE active uuid; stale uuid; victim uuid; n integer;
BEGIN
  INSERT INTO public.rooms(code,last_activity_at) VALUES ('BASEACTIVE',now()-interval '1 day') RETURNING id INTO active;
  INSERT INTO public.players(room_id,name) VALUES(active,'Activity') RETURNING id INTO victim;
  INSERT INTO public.gm_checkpoints(room_id,revision,command_id,checkpoint) VALUES(active,1,'cascade-check','{"version":12,"state":{}}'::jsonb);
  UPDATE public.rooms SET status='finished' WHERE id=active;
  IF (SELECT completed_at IS NULL OR last_activity_at < transaction_timestamp() FROM public.rooms WHERE id=active) THEN
    RAISE EXCEPTION 'Activity/completion trigger did not update the room.';
  END IF;
  INSERT INTO public.rooms(code,status,last_activity_at) VALUES ('BASESTALE','playing',now()-interval '6 days') RETURNING id INTO stale;
  n := public.cleanup_old_rooms();
  IF n <> 1 OR EXISTS(SELECT 1 FROM public.rooms WHERE id=stale) OR NOT EXISTS(SELECT 1 FROM public.rooms WHERE id=active) THEN
    RAISE EXCEPTION 'Default cleanup changed its retention or status semantics.';
  END IF;
  DELETE FROM public.rooms WHERE id=active;
  IF EXISTS(SELECT 1 FROM public.players WHERE id=victim) OR EXISTS(SELECT 1 FROM public.gm_checkpoints WHERE room_id=active) THEN
    RAISE EXCEPTION 'Room deletion did not cascade.';
  END IF;
END;
$$;
ROLLBACK;
