BEGIN;
SET LOCAL ROLE anon;
DO $$
DECLARE r uuid; reply jsonb; command jsonb;
BEGIN
  INSERT INTO public.rooms(code) VALUES ('RS' || left(gen_random_uuid()::text,5)) RETURNING id INTO r;
  IF (SELECT checkpoint_revision FROM public.rooms WHERE id=r) <> 0 THEN
    RAISE EXCEPTION 'New room revision was not zero';
  END IF;
  command := '{"id":"private-only","expectedRevision":0,"checkpoint":{"version":1,"state":{"private":"never broadcast"}}}'::jsonb;
  reply := public.commit_gm_checkpoint(r,command);
  IF reply->>'status' <> 'saved' OR (SELECT checkpoint_revision FROM public.rooms WHERE id=r) <> 1
    OR (SELECT phase_state IS NOT NULL FROM public.rooms WHERE id=r) THEN
    RAISE EXCEPTION 'Private-only commit did not signal its durable revision';
  END IF;
  IF public.commit_gm_checkpoint(r,command)->>'status' <> 'duplicate'
    OR public.commit_gm_checkpoint(r,command || '{"id":"conflict"}'::jsonb)->>'status' <> 'stale'
    OR (SELECT checkpoint_revision FROM public.rooms WHERE id=r) <> 1 THEN
    RAISE EXCEPTION 'Duplicate or stale command changed the signal';
  END IF;
  BEGIN
    PERFORM public.commit_gm_checkpoint(r,command || '{"id":"rolled-back","expectedRevision":1}'::jsonb);
    RAISE EXCEPTION 'rollback fixture' USING ERRCODE = 'P0002';
  EXCEPTION WHEN no_data_found THEN NULL;
  END;
  IF (SELECT checkpoint_revision FROM public.rooms WHERE id=r) <> 1
    OR public.read_gm_checkpoint(r)->>'revision' <> '1' THEN
    RAISE EXCEPTION 'Signal escaped a rolled back checkpoint';
  END IF;
  reply := public.reset_game_room(r,jsonb_build_object('id',replace(gen_random_uuid()::text,'-',''),'expectedRevision',1,
    'resetCode','RS234','checkpoint',command->'checkpoint'));
  IF reply->>'status' <> 'saved'
    OR (SELECT checkpoint_revision FROM public.rooms WHERE id=r) <> 2
    OR (SELECT checkpoint_revision FROM public.rooms WHERE id=(SELECT (game_over_state->>'successor')::uuid FROM public.rooms WHERE id=r)) <> 1 THEN
    RAISE EXCEPTION 'Reset did not signal both original and fresh room';
  END IF;
END;
$$;
RESET ROLE;
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='gm_checkpoints') THEN
    RAISE EXCEPTION 'Private checkpoints entered Realtime';
  END IF;
END;
$$;
ROLLBACK;
