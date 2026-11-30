BEGIN;
SET LOCAL ROLE anon;

DO $$
DECLARE
  r uuid;
  actor uuid;
  victim uuid;
  reply jsonb;
  planned jsonb;
  failures integer := 0;
BEGIN
  INSERT INTO public.rooms(code) VALUES ('CK' || left(gen_random_uuid()::text, 5)) RETURNING id INTO r;
  INSERT INTO public.players(room_id, name, character) VALUES (r, 'Actor', 'v10') RETURNING id INTO actor;
  INSERT INTO public.players(room_id, name, character) VALUES (r, 'Victim', 'a05') RETURNING id INTO victim;
  PERFORM public.submit_room_player_action(r, jsonb_build_object('id','request','kind','v10-assassinate',
    'actorPlayerId',actor,'targetPlayerId',victim));
  planned := jsonb_build_object(
    'id','operation','expectedRevision',0,
    'checkpoint',jsonb_build_object('version',2,'state',jsonb_build_object('resolvedTarget',victim,'nightNumber',2)),
    'players',jsonb_build_array(jsonb_build_object('id',victim,'is_alive',false,'character','v10'),
      jsonb_build_object('id',actor,'character','a05')),
    'phase',jsonb_build_object('phase','night','number',2,'beginnerMode',false,'expectedTimerRevision',0),
    'decision',jsonb_build_object('requestId','request','accepted',true,'uses',1));

  BEGIN
    PERFORM public.commit_gm_checkpoint(r, jsonb_set(planned,'{players,1,id}',to_jsonb(gen_random_uuid())));
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'GM_CHECKPOINT_PLAYER_NOT_FOUND' THEN RAISE; END IF;
    failures := failures + 1;
  END;
  IF failures <> 1 OR (SELECT NOT is_alive FROM public.players WHERE id=victim)
    OR public.read_gm_checkpoint(r)->'checkpoint' IS DISTINCT FROM 'null'::jsonb
    OR (SELECT player_action_state#>>'{requests,0,id}' FROM public.rooms WHERE id=r) IS DISTINCT FROM 'request'
    OR (SELECT phase_state IS NOT NULL FROM public.rooms WHERE id=r) THEN
    RAISE EXCEPTION 'The failed write changed a roster, queue, phase or checkpoint.';
  END IF;

  reply := public.commit_gm_checkpoint(r, planned);
  IF reply->>'status' IS DISTINCT FROM 'saved' OR reply->>'revision' IS DISTINCT FROM '1'
    OR reply#>>'{phaseState,number}' IS DISTINCT FROM '2'
    OR reply#>>'{timerState,phase}' IS DISTINCT FROM 'night'
    OR reply -> 'playerActionState' -> 'powerUses' -> 'v10' ->> actor::text IS DISTINCT FROM '1'
    OR (SELECT is_alive OR character <> 'v10' FROM public.players WHERE id=victim)
    OR (SELECT character FROM public.players WHERE id=actor) IS DISTINCT FROM 'a05' THEN
    RAISE EXCEPTION 'The approval, phase and two-player role swap were not committed together.';
  END IF;

  reply := public.commit_gm_checkpoint(r, planned);
  IF reply->>'status' IS DISTINCT FROM 'duplicate' OR reply->>'revision' IS DISTINCT FROM '1'
    OR reply#>>'{phaseState,number}' IS DISTINCT FROM '2'
    OR reply -> 'playerActionState' -> 'powerUses' -> 'v10' ->> actor::text IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'The duplicate approval changed the durable outcome.';
  END IF;
  IF public.commit_gm_checkpoint(r, planned || '{"id":"other"}'::jsonb)->>'status' IS DISTINCT FROM 'stale'
    OR public.commit_gm_checkpoint(r, planned || '{"id":"old-timer","expectedRevision":1}'::jsonb)->>'status' IS DISTINCT FROM 'stale'
    OR public.read_gm_checkpoint(r)#>>'{checkpoint,state,resolvedTarget}' IS DISTINCT FROM victim::text THEN
    RAISE EXCEPTION 'A stale writer replaced the recovered state.';
  END IF;
  reply := public.commit_gm_checkpoint(r, jsonb_build_object(
    'id','finish','expectedRevision',1,'roomStatus','finished','gameOver',jsonb_build_object('kind','villagers'),
    'checkpoint',jsonb_build_object('version',2,'state',jsonb_build_object('lastEvent','game_over'))));
  IF reply->>'revision' IS DISTINCT FROM '2'
    OR (SELECT status FROM public.rooms WHERE id=r) IS DISTINCT FROM 'finished'
    OR (SELECT game_over_state->>'kind' FROM public.rooms WHERE id=r) IS DISTINCT FROM 'villagers'
    OR public.read_gm_checkpoint(r)#>>'{checkpoint,state,lastEvent}' IS DISTINCT FROM 'game_over' THEN
    RAISE EXCEPTION 'Game over and the final checkpoint were not saved together.';
  END IF;
END;
$$;

ROLLBACK;
