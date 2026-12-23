BEGIN;
SET LOCAL ROLE anon;
DO $$
DECLARE r uuid; reply jsonb; rejected boolean := false; original jsonb;
BEGIN
  INSERT INTO public.rooms(code) VALUES ('DSP' || left(gen_random_uuid()::text, 5)) RETURNING id INTO r;
  original := '{"version":18,"state":{"private":"retained","displayRoles":null}}';
  PERFORM public.commit_gm_checkpoint(r, jsonb_build_object('id','setup','expectedRevision',0,'checkpoint',original));
  BEGIN
    PERFORM public.set_room_display_roles(r,true,1,'early');
  EXCEPTION WHEN raise_exception THEN rejected := true; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Premature disclosure accepted'; END IF;
  UPDATE public.rooms SET status='finished', game_over_state='{"kind":"village","finalRoles":{"participant":"t01"}}' WHERE id=r;
  reply := public.set_room_display_roles(r,true,1,'reveal');
  IF reply->>'status' <> 'saved' OR reply->>'revision' <> '2'
    OR public.read_gm_checkpoint(r)#>'{checkpoint,state,displayRoles}' <> '{"participant":"t01"}'::jsonb
    OR public.read_gm_checkpoint(r)#>>'{checkpoint,state,private}' <> 'retained'
    OR (SELECT checkpoint_revision FROM public.rooms WHERE id=r) <> 2 THEN
    RAISE EXCEPTION 'Reveal changed authority or failed to signal revision';
  END IF;
  reply := public.set_room_display_roles(r,true,1,'reveal');
  IF reply->>'status' <> 'duplicate' THEN RAISE EXCEPTION 'Retry failed: %', reply; END IF;
  reply := public.set_room_display_roles(r,false,1,'stale');
  IF reply->>'status' <> 'stale' THEN RAISE EXCEPTION 'Stale intent failed: %', reply; END IF;
  reply := public.set_room_display_roles(r,false,2,'hide');
  IF reply->>'status' <> 'saved' THEN RAISE EXCEPTION 'Hide failed: %', reply; END IF;
  IF public.read_gm_checkpoint(r)#>'{checkpoint,state,displayRoles}' <> 'null'::jsonb THEN RAISE EXCEPTION 'Hide persistence failed'; END IF;
  UPDATE public.rooms SET game_over_state='{"closed":true}' WHERE id=r;
  rejected := false;
  BEGIN
    PERFORM public.set_room_display_roles(r,true,3,'closed');
  EXCEPTION WHEN raise_exception THEN rejected := true; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Closed disclosure accepted'; END IF;
END;
$$;
ROLLBACK;
