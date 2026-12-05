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
  IF to_regprocedure('public.is_death_ledger(jsonb,jsonb,text)') IS NOT NULL
    OR to_regprocedure('public.is_death_value(jsonb,text)') IS NOT NULL
    OR to_regprocedure('public.is_current_attack_ledger(jsonb)') IS NOT NULL THEN
    RAISE EXCEPTION 'Superseded gameplay storage validators remain installed.';
  END IF;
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
  private_state := jsonb_set(private_state,'{gameplay,deaths}',jsonb_build_object(
    'records',jsonb_build_array(jsonb_build_object('id','death','playerId',victim,'cycleId','cycle-2','nightNumber',2,
      'attackIds',jsonb_build_array('attempt'),'role','v01','ability','v01','effects','[]'::jsonb,
      'finalized',true,'returned',false,'revoked',false,'exile',false,'knightResolved',false,'loverResolved',false)),
    'tetanus',jsonb_build_array(jsonb_build_object('id','trigger','deathId','death','targetId',actor,'dueNightNumber',2,
      'source',jsonb_build_object('kind','player','playerId',victim,'powerId','knight','mechanicalRole','v07','label','v07'),'attackId',null)),
    'consequences',jsonb_build_array(jsonb_build_object('id','copy','deathIds',jsonb_build_array('death'),'kind','inheritance',
      'mutations',jsonb_build_array(jsonb_build_object('field','actorCopiedRole','key',null,'before',null,'after','v01')),
      'logIds','[]'::jsonb,'reverted',false)), 'corrections','[]'::jsonb));
  planned := jsonb_build_object(
    'id','operation','expectedRevision',0,
    'checkpoint',jsonb_build_object('version',5,'state',private_state),
    'players',jsonb_build_array(jsonb_build_object('id',victim,'is_alive',false,'character','v10'),
      jsonb_build_object('id',actor,'character','a05')),
    'phase',jsonb_build_object('phase','night','number',2,'beginnerMode',false,'expectedTimerRevision',0),
    'decision',jsonb_build_object('requestId','request','accepted',true,'uses',1));

  IF public.is_gameplay_checkpoint(NULL)
    OR public.is_gameplay_checkpoint('{}'::jsonb)
    OR public.is_gameplay_checkpoint('{"version":0,"state":{}}'::jsonb)
    OR public.is_gameplay_checkpoint('{"version":1.5,"state":{}}'::jsonb)
    OR public.is_gameplay_checkpoint('{"version":"5","state":{}}'::jsonb)
    OR public.is_gameplay_checkpoint('{"version":5,"state":[]}'::jsonb)
    OR public.is_gameplay_checkpoint('{"version":5,"state":null}'::jsonb)
    OR public.is_gameplay_checkpoint('{"version":5,"state":{},"extra":true}'::jsonb)
    OR public.is_gameplay_checkpoint('{"version":5,"state":{"__proto__":{"polluted":true}}}'::jsonb)
    OR public.is_gameplay_checkpoint(jsonb_build_object('version',5,'state',jsonb_build_object('data',repeat('x',750000)))) THEN
    RAISE EXCEPTION 'Malformed or oversized checkpoint envelopes were accepted.';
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
    'checkpoint',jsonb_build_object('version',5,'state',private_state || '{"lastEvent":"game_over"}'::jsonb)));
  IF reply->>'revision' IS DISTINCT FROM '2'
    OR (SELECT status FROM public.rooms WHERE id=r) IS DISTINCT FROM 'finished'
    OR (SELECT game_over_state->>'kind' FROM public.rooms WHERE id=r) IS DISTINCT FROM 'villagers'
    OR public.read_gm_checkpoint(r)#>>'{checkpoint,state,lastEvent}' IS DISTINCT FROM 'game_over' THEN
    RAISE EXCEPTION 'Game over and the final checkpoint were not saved together.';
  END IF;
END;
$$;

-- Opaque gameplay evolves without updating role/status/action allowlists in SQL.
DO $$
DECLARE r uuid; actor uuid; payload jsonb; reply jsonb; nested jsonb := '{}'::jsonb;
BEGIN
  payload := '{"version":6,"state":{"roleAssignments":{"player":"future_role"},"playerEffects":{"player":["future_votes_triple"]},"revealed":{"player":true},"voteMultipliers":{"player":3},"newMechanicField":{"independentCharges":2,"resolvedResult":[true,null,"private result"]}}}'::jsonb;
  INSERT INTO public.rooms(code) VALUES ('FE' || left(gen_random_uuid()::text,5)) RETURNING id INTO r;
  INSERT INTO public.players(room_id,name) VALUES(r,'Future actor') RETURNING id INTO actor;
  PERFORM public.submit_room_player_action(r,jsonb_build_object('id','future-request','kind','future_role-reveal',
    'actorPlayerId',actor,'targetPlayerId',actor));
  reply := public.commit_gm_checkpoint(r,jsonb_build_object('id','future-gameplay','expectedRevision',0,'checkpoint',payload,
    'decision',jsonb_build_object('requestId','future-request','accepted',true,'uses',1)));
  IF reply#>>ARRAY['playerActionState','powerUses','future_role',actor::text] IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'A future request namespace could not resolve through the existing atomic queue.';
  END IF;
  IF reply->>'status' IS DISTINCT FROM 'saved' OR public.read_gm_checkpoint(r)->'checkpoint' IS DISTINCT FROM payload THEN
    RAISE EXCEPTION 'Future gameplay required a storage schema change or did not recover intact.';
  END IF;
  reply := public.sync_room_player_actions(r,(reply#>>'{playerActionState,revision}')::bigint,NULL,
    jsonb_build_object('future_role',jsonb_build_object(actor::text,2)));
  IF reply#>>ARRAY['state','powerUses','future_role',actor::text] IS DISTINCT FROM '2' THEN
    RAISE EXCEPTION 'Future role usage could not be synchronized.';
  END IF;
  IF NOT public.is_gameplay_checkpoint('{"version":4,"state":{}}'::jsonb) THEN
    RAISE EXCEPTION 'Storage imposed the frontend gameplay compatibility policy.';
  END IF;
  IF NOT public.is_gameplay_checkpoint('{"version":6.0,"state":{}}'::jsonb)
    OR NOT public.is_gameplay_checkpoint('{"version":6e0,"state":{}}'::jsonb) THEN
    RAISE EXCEPTION 'Integral JSON numbers were mistaken for incompatible application versions.';
  END IF;
  IF public.player_action_role('constructor-reveal') IS NOT NULL OR public.player_action_role('unknown') IS NOT NULL
    OR public.player_action_role('v10--request') IS NOT NULL THEN RAISE EXCEPTION 'Malformed request namespaces were accepted.'; END IF;
  FOR i IN 1..70 LOOP nested := jsonb_build_object('child',nested); END LOOP;
  IF public.is_gameplay_checkpoint(jsonb_build_object('version',5,'state',nested)) THEN
    RAISE EXCEPTION 'Excessive checkpoint nesting was accepted.';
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
    'checkpoint',jsonb_build_object('version',5,'state',jsonb_build_object('nightNumber',1,'gameplay',
      jsonb_build_object('cycle',jsonb_build_object('id','cycle','nightNumber',1),'nextOrder',1,'powerInstances','{}'::jsonb,'actions','[]'::jsonb,'deaths','{"records":[],"tetanus":[],"consequences":[],"corrections":[]}'::jsonb,'completedPhoneActionIds','[]'::jsonb,'attacks','{"events":[],"observationBaseline":[],"finalizedIds":[]}'::jsonb))),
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

-- Phase 8: queue corrections share the checkpoint/decision/roster transaction.
SET LOCAL ROLE anon;
DO $$
DECLARE
  r uuid; other_room uuid; actor uuid; victim uuid; outsider uuid; command jsonb; reply jsonb; failed boolean := false;
BEGIN
  INSERT INTO public.rooms(code,language) VALUES ('P8FIX','en') RETURNING id INTO r;
  INSERT INTO public.rooms(code,language) VALUES ('P8OUT','en') RETURNING id INTO other_room;
  INSERT INTO public.players(room_id,name) VALUES (r,'Actor') RETURNING id INTO actor;
  INSERT INTO public.players(room_id,name) VALUES (r,'Victim') RETURNING id INTO victim;
  INSERT INTO public.players(room_id,name) VALUES (other_room,'Outsider') RETURNING id INTO outsider;
  PERFORM public.submit_room_player_action(r,jsonb_build_object('id','old','kind','v10-assassinate','actorPlayerId',actor,'targetPlayerId',victim));
  PERFORM public.submit_room_player_action(r,jsonb_build_object('id','concurrent','kind','v10-assassinate','actorPlayerId',victim,'targetPlayerId',actor));
  command := jsonb_build_object('id','correction','expectedRevision',0,'checkpoint','{"version":11,"state":{"corrected":true}}'::jsonb,
    'decision',jsonb_build_object('requestId','old','accepted',true,'uses',2),
    'players',jsonb_build_array(jsonb_build_object('id',victim,'is_alive',false)),
    'actionSync',jsonb_build_object('removeRequestIds','[]'::jsonb,'powerUses',jsonb_build_object('v10',jsonb_build_object(actor::text,1))));
  BEGIN
    PERFORM public.commit_gm_checkpoint(r,jsonb_set(command,'{actionSync,powerUses}',jsonb_build_object('v10',jsonb_build_object(outsider::text,1))));
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'GM_CHECKPOINT_INVALID_ACTION_SYNC' THEN RAISE; END IF;
    failed := true;
  END;
  IF NOT failed OR public.read_gm_checkpoint(r)->>'revision' <> '0'
    OR (SELECT NOT is_alive FROM public.players WHERE id=victim)
    OR (SELECT jsonb_array_length(player_action_state->'requests') FROM public.rooms WHERE id=r) <> 2 THEN
    RAISE EXCEPTION 'Invalid action sync did not roll back the whole command.';
  END IF;
  reply := public.commit_gm_checkpoint(r,command);
  IF reply->>'status' <> 'saved' OR reply#>>ARRAY['playerActionState','powerUses','v10',actor::text] <> '1'
    OR reply#>>'{playerActionState,requests,0,id}' <> 'concurrent'
    OR jsonb_array_length(reply#>'{playerActionState,requests}') <> 1 THEN RAISE EXCEPTION 'Atomic action sync lost the concurrent request or corrected uses.'; END IF;
  IF public.commit_gm_checkpoint(r,command)->>'status' <> 'duplicate' THEN RAISE EXCEPTION 'Atomic correction retry was not idempotent.'; END IF;
END;
$$;

ROLLBACK;
