BEGIN;
SET LOCAL ROLE anon;

DO $$
DECLARE
  r uuid;
  actor uuid;
  victim uuid;
  reply jsonb;
  planned jsonb;
  private_state jsonb;
  failures integer := 0;
BEGIN
  INSERT INTO public.rooms(code) VALUES ('CK' || left(gen_random_uuid()::text, 5)) RETURNING id INTO r;
  INSERT INTO public.players(room_id, name, character) VALUES (r, 'Actor', 'v10') RETURNING id INTO actor;
  INSERT INTO public.players(room_id, name, character) VALUES (r, 'Victim', 'a05') RETURNING id INTO victim;
  PERFORM public.submit_room_player_action(r, jsonb_build_object('id','request','kind','v10-assassinate',
    'actorPlayerId',actor,'targetPlayerId',victim));
  private_state := jsonb_build_object('resolvedTarget',victim,'nightNumber',2,'gameplay',jsonb_build_object(
    'cycle',jsonb_build_object('id','cycle-2','nightNumber',2), 'nextOrder',2,
    'powerInstances',jsonb_build_object(actor::text,jsonb_build_object('id','power','playerId',actor,'roleId','v10',
      'provenance','original','acquisitionId','acquisition','lifeId','life')),
    'actions',jsonb_build_array(jsonb_build_object('id','action','cycleId','cycle-2','order',1,'kind','paranoid-assassination',
      'power',jsonb_build_object('id','power','playerId',actor,'roleId','v10','provenance','original','acquisitionId','acquisition','lifeId','life'),
      'requestId','request','selectedTargetIds',jsonb_build_array(victim),'resolvedTargetIds',jsonb_build_array(victim),
      'randomChoices','[]'::jsonb,'use',jsonb_build_object('field','paranoidCharges','before',0,'after',1),
      'dependencyIds','[]'::jsonb,'logIds',jsonb_build_array('linked-log'),'result',jsonb_build_object('id','result','revision',1,'outcome','successful')))));
  private_state := jsonb_set(private_state,'{gameplay,completedPhoneActionIds}','[]'::jsonb);
  private_state := jsonb_set(private_state,'{gameplay,attacks}','{"events":[],"observationBaseline":[],"finalizedIds":[]}'::jsonb);
  private_state := jsonb_set(private_state,'{gameplay,attacks,events}',jsonb_build_array(
    jsonb_build_object('id','ward','kind','protection','targetId',victim,'reverted',false,'shields',jsonb_build_array('immunity_onetime'),'changed',jsonb_build_array('immunity_onetime')),
    jsonb_build_object('id','attempt','kind','attack','attackKind','individual','targetId',victim,'selectedTargetId',victim,
      'source',jsonb_build_object('kind','player','playerId',actor,'powerId','power','mechanicalRole','v10','label','v10'),
      'reverted',false,'blocked',false,'intrinsicProtection',false,'bypassProtection',false,
      'observations',jsonb_build_array(jsonb_build_object('playerId',victim,'effect','clothes_damaged')),
      'costs',jsonb_build_array(jsonb_build_object('path',jsonb_build_array('paranoidCharges'),'before',0,'after',1)),'logIds','[]'::jsonb)));
  planned := jsonb_build_object(
    'id','operation','expectedRevision',0,
    'checkpoint',jsonb_build_object('version',4,'state',private_state),
    'players',jsonb_build_array(jsonb_build_object('id',victim,'is_alive',false,'character','v10'),
      jsonb_build_object('id',actor,'character','a05')),
    'phase',jsonb_build_object('phase','night','number',2,'beginnerMode',false,'expectedTimerRevision',0),
    'decision',jsonb_build_object('requestId','request','accepted',true,'uses',1));

  IF public.is_gameplay_checkpoint(jsonb_set(planned->'checkpoint','{version}','3'))
    OR public.is_gameplay_checkpoint(jsonb_set(planned->'checkpoint','{state,gameplay,attacks,events,1,dependencyIds}','["future"]'))
    OR public.is_gameplay_checkpoint(jsonb_set(planned->'checkpoint','{state,gameplay,attacks,events,1,attackKind}','"not-an-attack"'))
    OR public.is_gameplay_checkpoint(jsonb_set(planned->'checkpoint','{state,gameplay,attacks,events,1,reverted}','null'))
    OR public.is_gameplay_checkpoint(jsonb_set(planned->'checkpoint','{state,gameplay,actions,0,power,lifeId}','null'))
    OR public.is_gameplay_checkpoint(jsonb_set(planned->'checkpoint','{state,gameplay,actions,0,cycleId}','"other"'))
    OR public.is_gameplay_checkpoint(jsonb_set(planned->'checkpoint','{state,gameplay,actions,0,use,after}','2'))
    OR public.is_gameplay_checkpoint(jsonb_set(planned->'checkpoint','{state,gameplay,actions,0,dependencyIds}','["future"]'))
    OR public.is_gameplay_checkpoint(jsonb_set(planned->'checkpoint','{state,gameplay,actions}',
      (private_state#>'{gameplay,actions}') || (private_state#>'{gameplay,actions}'))) THEN
    RAISE EXCEPTION 'Malformed action identities were accepted.';
  END IF;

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
  IF public.read_gm_checkpoint(r)#>'{checkpoint,state,gameplay}' IS DISTINCT FROM private_state->'gameplay' THEN
    RAISE EXCEPTION 'Recovery changed an action, source, use, log or result identity.';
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
  IF public.commit_gm_checkpoint(r, (planned - 'phase') || '{"id":"reordered-request","expectedRevision":1}'::jsonb)->>'status' IS DISTINCT FROM 'stale' THEN
    RAISE EXCEPTION 'A reordered request duplicated an approved operation.';
  END IF;
  reply := public.commit_gm_checkpoint(r, jsonb_build_object(
    'id','finish','expectedRevision',1,'roomStatus','finished','gameOver',jsonb_build_object('kind','villagers'),
    'checkpoint',jsonb_build_object('version',4,'state',private_state || '{"lastEvent":"game_over"}'::jsonb)));
  IF reply->>'revision' IS DISTINCT FROM '2'
    OR (SELECT status FROM public.rooms WHERE id=r) IS DISTINCT FROM 'finished'
    OR (SELECT game_over_state->>'kind' FROM public.rooms WHERE id=r) IS DISTINCT FROM 'villagers'
    OR public.read_gm_checkpoint(r)#>>'{checkpoint,state,lastEvent}' IS DISTINCT FROM 'game_over' THEN
    RAISE EXCEPTION 'Game over and the final checkpoint were not saved together.';
  END IF;
END;
$$;

-- A storage-layer error happens after queue/roster/phase planning, and must roll
-- the entire command back. This test-only trigger disappears with this transaction.
RESET ROLE;
CREATE FUNCTION pg_temp.fail_checkpoint_storage() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_setting('wotct.test_storage_failure',true) = 'on' THEN
    RAISE EXCEPTION 'TEST_CHECKPOINT_STORAGE_FAILURE';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER test_checkpoint_storage_failure BEFORE INSERT OR UPDATE ON public.gm_checkpoints
  FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_checkpoint_storage();
SET LOCAL ROLE anon;
DO $$
DECLARE r uuid; actor uuid; victim uuid; planned jsonb; reply jsonb; failed boolean := false;
BEGIN
  INSERT INTO public.rooms(code) VALUES ('SF' || left(gen_random_uuid()::text,5)) RETURNING id INTO r;
  INSERT INTO public.players(room_id,name) VALUES(r,'Storage victim') RETURNING id INTO victim;
  INSERT INTO public.players(room_id,name,character) VALUES(r,'Storage actor','v10') RETURNING id INTO actor;
  PERFORM public.submit_room_player_action(r,jsonb_build_object('id','storage-request','kind','v10-assassinate',
    'actorPlayerId',actor,'targetPlayerId',victim));
  planned := jsonb_build_object('id','storage-failure','expectedRevision',0,
    'checkpoint',jsonb_build_object('version',4,'state',jsonb_build_object('nightNumber',1,'gameplay',
      jsonb_build_object('cycle',jsonb_build_object('id','cycle','nightNumber',1),'nextOrder',1,'powerInstances','{}'::jsonb,'actions','[]'::jsonb,'completedPhoneActionIds','[]'::jsonb,'attacks','{"events":[],"observationBaseline":[],"finalizedIds":[]}'::jsonb))),
    'players',jsonb_build_array(jsonb_build_object('id',victim,'is_alive',false)),
    'decision',jsonb_build_object('requestId','storage-request','accepted',true,'uses',1),
    'phase',jsonb_build_object('phase','day','number',1,'beginnerMode',false,'expectedTimerRevision',0));
  PERFORM set_config('wotct.test_storage_failure','on',true);
  BEGIN PERFORM public.commit_gm_checkpoint(r,planned);
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'TEST_CHECKPOINT_STORAGE_FAILURE' THEN RAISE; END IF;
    failed := true;
  END;
  IF NOT failed OR (SELECT NOT is_alive FROM public.players WHERE id=victim)
    OR public.read_gm_checkpoint(r)->>'revision' IS DISTINCT FROM '0'
    OR (SELECT player_action_state#>>'{requests,0,id}' FROM public.rooms WHERE id=r) IS DISTINCT FROM 'storage-request'
    OR (SELECT player_action_state#>'{powerUses,v10}' FROM public.rooms WHERE id=r) IS NOT NULL
    OR (SELECT phase_state IS NOT NULL OR timer_state IS NOT NULL FROM public.rooms WHERE id=r) THEN
    RAISE EXCEPTION 'Storage failure changed the private checkpoint, roster or phase.';
  END IF;
  PERFORM set_config('wotct.test_storage_failure','off',true);
  reply := public.commit_gm_checkpoint(r,planned);
  IF reply->>'status' IS DISTINCT FROM 'saved' THEN RAISE EXCEPTION 'The storage retry was not saved: %',reply->>'status'; END IF;
  reply := public.commit_gm_checkpoint(r,planned);
  IF reply->>'status' IS DISTINCT FROM 'duplicate' THEN RAISE EXCEPTION 'The storage retry was not idempotent.'; END IF;
  IF public.read_gm_checkpoint(r)->>'revision' IS DISTINCT FROM '1'
    OR (SELECT player_action_state->'powerUses'->'v10'->>actor::text FROM public.rooms WHERE id=r) IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'The retried storage-failure intent did not commit exactly once.';
  END IF;
END;
$$;

ROLLBACK;
