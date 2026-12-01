-- Run only on a disposable local Supabase database. Fixtures are rolled back.
BEGIN;
SET LOCAL ROLE anon;

DO $$
DECLARE
  room_id uuid;
  bone_collector uuid;
  paranoid uuid;
  copy_request jsonb;
  other_request jsonb;
  result jsonb;
BEGIN
  INSERT INTO public.rooms (code) VALUES ('ATOMIC' || upper(left(gen_random_uuid()::text, 8)))
    RETURNING id INTO room_id;
  INSERT INTO public.players (room_id, name) VALUES (room_id, 'Bone Collector') RETURNING id INTO bone_collector;
  INSERT INTO public.players (room_id, name) VALUES (room_id, 'Paranoid') RETURNING id INTO paranoid;

  -- The existing v1 value has neither a revision nor a resolution ledger.
  UPDATE public.rooms SET player_action_state = '{"version":1,"requests":[],"powerUses":{}}'::jsonb WHERE id = room_id;
  copy_request := jsonb_build_object('id', 'copy', 'kind', 't05-copy',
    'actorPlayerId', bone_collector, 'targetPlayerId', bone_collector);
  result := public.submit_room_player_action(room_id, copy_request);
  IF result->>'status' IS DISTINCT FROM 'submitted' OR result#>>'{state,revision}' IS DISTINCT FROM '1'
    OR NOT (result#>'{state,requests,0}' @> copy_request) THEN
    RAISE EXCEPTION 'Bone Collector request was not saved';
  END IF;
  result := public.submit_room_player_action(room_id, copy_request);
  IF result->>'status' IS DISTINCT FROM 'already-pending' OR result#>>'{state,revision}' IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'Duplicate submission changed the room';
  END IF;

  other_request := jsonb_build_object('id', 'assassinate', 'kind', 'v10-assassinate',
    'actorPlayerId', paranoid, 'targetPlayerId', bone_collector);
  result := public.submit_room_player_action(room_id, other_request);
  IF result->>'status' IS DISTINCT FROM 'submitted' OR result#>>'{state,revision}' IS DISTINCT FROM '2' THEN
    RAISE EXCEPTION 'Second request was not saved';
  END IF;

  result := public.resolve_room_player_action(room_id, 'copy', 'gm-original', false);
  IF result->>'status' IS DISTINCT FROM 'resolved' OR result#>>'{resolution,accepted}' IS DISTINCT FROM 'false'
    OR result#>>'{state,revision}' IS DISTINCT FROM '3'
    OR jsonb_array_length(result#>'{state,requests}') IS DISTINCT FROM 1
    OR NOT (result#>'{state,requests,0}' @> other_request) THEN
    RAISE EXCEPTION 'Denial changed another request';
  END IF;
  result := public.resolve_room_player_action(room_id, 'copy', 'gm-retry', true);
  IF result->>'status' IS DISTINCT FROM 'already-resolved' OR result#>>'{resolution,accepted}' IS DISTINCT FROM 'false'
    OR result#>>'{resolution,mutationId}' IS DISTINCT FROM 'gm-original' THEN
    RAISE EXCEPTION 'Retried resolution did not return the original decision';
  END IF;
  IF public.submit_room_player_action(room_id, copy_request)->>'status' IS DISTINCT FROM 'already-resolved' THEN
    RAISE EXCEPTION 'Resolved request was resubmitted';
  END IF;

  result := public.sync_room_player_actions(room_id, 2, ARRAY['assassinate'],
    jsonb_build_object('v10', jsonb_build_object(paranoid::text, 99)));
  IF result->>'status' IS DISTINCT FROM 'stale' OR result#>'{state,powerUses}' IS DISTINCT FROM '{}'::jsonb
    OR NOT (result#>'{state,requests,0}' @> other_request) THEN
    RAISE EXCEPTION 'Stale request pruning overwrote the current state';
  END IF;
  result := public.resolve_room_player_action(room_id, 'assassinate', 'approve', true, 1);
  IF result->>'status' IS DISTINCT FROM 'resolved' OR result#>>'{resolution,uses}' IS DISTINCT FROM '1'
    OR result#>>'{state,revision}' IS DISTINCT FROM '4'
    OR result#>'{state,powerUses,v10}' IS DISTINCT FROM jsonb_build_object(paranoid::text, 1) THEN
    RAISE EXCEPTION 'Approval did not save the charge with the resolution';
  END IF;
  result := public.sync_room_player_actions(room_id, 4, NULL,
    jsonb_build_object('v10', jsonb_build_object(paranoid::text, 1)));
  IF result->>'status' IS DISTINCT FROM 'unchanged' OR result#>>'{state,revision}' IS DISTINCT FROM '4' THEN
    RAISE EXCEPTION 'Unchanged charge synchronization advanced the revision';
  END IF;

  result := public.submit_room_player_action(room_id, copy_request || '{"id":"new-copy"}'::jsonb);
  IF result->>'status' IS DISTINCT FROM 'submitted' THEN RAISE EXCEPTION 'A new request was not saved'; END IF;
  result := public.sync_room_player_actions(room_id, 5, ARRAY['new-copy'],
    jsonb_build_object('v18', jsonb_build_object(paranoid::text, 2)));
  IF result->>'status' IS DISTINCT FROM 'synced' OR result#>>'{state,revision}' IS DISTINCT FROM '6'
    OR result#>'{state,requests}' IS DISTINCT FROM '[]'::jsonb
    OR result#>'{state,powerUses,v10}' IS DISTINCT FROM jsonb_build_object(paranoid::text, 1)
    OR result#>'{state,powerUses,v18}' IS DISTINCT FROM jsonb_build_object(paranoid::text, 2) THEN
    RAISE EXCEPTION 'Synchronization pruned the wrong request or replaced unrelated charges';
  END IF;
END;
$$;

ROLLBACK;
