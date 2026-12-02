-- New games only. Keep legacy saved rows, but reject v3 at every new write.
CREATE OR REPLACE FUNCTION public.is_current_attack_ledger(g jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  e jsonb; o jsonb; c jsonb; p jsonb; a jsonb; field_name text;
  seen text[] := '{}'; attacks text[] := '{}';
BEGIN
  IF jsonb_typeof(g) IS DISTINCT FROM 'object'
    OR jsonb_typeof(g->'events') IS DISTINCT FROM 'array'
    OR jsonb_typeof(g->'observationBaseline') IS DISTINCT FROM 'array'
    OR jsonb_typeof(g->'finalizedIds') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  FOR o IN SELECT value FROM jsonb_array_elements(g->'observationBaseline')
    UNION ALL SELECT observation FROM jsonb_array_elements(g->'events') event
      CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(event->'observations') = 'array' THEN event->'observations' ELSE '[]'::jsonb END) observation
  LOOP
    IF jsonb_typeof(o) IS DISTINCT FROM 'object' OR jsonb_typeof(o->'playerId') IS DISTINCT FROM 'string'
      OR length(o->>'playerId') NOT BETWEEN 1 AND 200
      OR coalesce(o->>'effect','') NOT IN ('targeted','clothes_damaged','clothes_bloodied','clothes_stained','clothes_charred','alert')
      OR (o ? 'requiresSuccess' AND jsonb_typeof(o->'requiresSuccess') IS DISTINCT FROM 'boolean') THEN RETURN false; END IF;
  END LOOP;
  FOR e IN SELECT value FROM jsonb_array_elements(g->'events') LOOP
    IF jsonb_typeof(e) IS DISTINCT FROM 'object' OR jsonb_typeof(e->'id') IS DISTINCT FROM 'string'
      OR length(e->>'id') NOT BETWEEN 1 AND 200 OR e->>'id' = ANY(seen)
      OR jsonb_typeof(e->'reverted') IS DISTINCT FROM 'boolean' OR jsonb_typeof(e->'targetId') IS DISTINCT FROM 'string'
      OR length(e->>'targetId') NOT BETWEEN 1 AND 200 THEN RETURN false; END IF;
    seen := array_append(seen,e->>'id');
    IF e->>'kind' = 'protection' THEN
      IF jsonb_typeof(e->'shields') IS DISTINCT FROM 'array' OR jsonb_typeof(e->'changed') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
      IF EXISTS (SELECT 1 FROM jsonb_array_elements((e->'shields') || (e->'changed')) s WHERE jsonb_typeof(s) <> 'string'
        OR s#>>'{}' NOT IN ('immunity_full','immunity_cupid','immunity_werewolf','immunity_execution','immunity_onetime')) THEN RETURN false; END IF;
      CONTINUE;
    END IF;
    p := e->'source';
    IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR coalesce(p->>'kind','') NOT IN ('pack','player','manual')
      OR (p->'playerId' IS DISTINCT FROM 'null'::jsonb AND (jsonb_typeof(p->'playerId') IS DISTINCT FROM 'string'
        OR length(p->>'playerId') NOT BETWEEN 1 AND 200)) THEN RETURN false; END IF;
    FOREACH field_name IN ARRAY ARRAY['powerId','mechanicalRole','label'] LOOP
      IF jsonb_typeof(p->field_name) IS DISTINCT FROM 'string' OR length(p->>field_name) NOT BETWEEN 1 AND 200 THEN RETURN false; END IF;
    END LOOP;
    IF jsonb_typeof(e->'logIds') IS DISTINCT FROM 'array' OR jsonb_typeof(e->'costs') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(e->'logIds') l WHERE jsonb_typeof(l) <> 'string' OR length(l#>>'{}') NOT BETWEEN 1 AND 200) THEN RETURN false; END IF;
    FOR c IN SELECT value FROM jsonb_array_elements(e->'costs') LOOP
      IF jsonb_typeof(c) IS DISTINCT FROM 'object' OR jsonb_typeof(c->'path') IS DISTINCT FROM 'array'
        OR jsonb_array_length(c->'path') NOT BETWEEN 1 AND 4 THEN RETURN false; END IF;
      IF EXISTS (SELECT 1 FROM jsonb_array_elements(c->'path') x WHERE jsonb_typeof(x) <> 'string' OR length(x#>>'{}') NOT BETWEEN 1 AND 200) THEN RETURN false; END IF;
      IF NOT (
        (jsonb_array_length(c->'path') = 1 AND c#>>'{path,0}' IN ('paranoidCharges','shamanCharges'))
        OR (jsonb_array_length(c->'path') = 2 AND c#>>'{path,0}' IN ('actorPowerState','mimePowerState','boneCollectorPowerState','drunkardPowerState')
          AND c#>>'{path,1}' IN ('paranoidCharges','shamanCharges'))
        OR (jsonb_array_length(c->'path') = 2 AND c#>>'{path,0}' IN ('colossusUsedPlayerIds','usedTravellerPowerIds'))
        OR (jsonb_array_length(c->'path') = 4 AND c#>>'{path,0}' = 'dogWolfStates' AND c#>>'{path,2}' = 'powerState'
          AND c#>>'{path,3}' IN ('paranoidCharges','shamanCharges'))
      ) THEN RETURN false; END IF;

      FOREACH field_name IN ARRAY ARRAY['before','after'] LOOP
        a := c->field_name;
        IF jsonb_typeof(a) = 'boolean' THEN CONTINUE; END IF;
        IF jsonb_typeof(a) IS DISTINCT FROM 'number' OR a#>>'{}' !~ '^(0|[1-9][0-9]{0,15})$'
          OR (a#>>'{}')::numeric > 9007199254740991 THEN RETURN false; END IF;
      END LOOP;
    END LOOP;
    IF e->>'kind' = 'save' THEN
      IF jsonb_typeof(e->'attackIds') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
      IF EXISTS (SELECT 1 FROM jsonb_array_elements(e->'attackIds') x WHERE jsonb_typeof(x) <> 'string' OR NOT x#>>'{}' = ANY(attacks)) THEN RETURN false; END IF;
    ELSIF e->>'kind' = 'attack' THEN
      IF coalesce(e->>'attackKind','') NOT IN ('group-hunt','individual','fire','tetanus','suicide','execution','manual','override','permanent')
        OR jsonb_typeof(e->'selectedTargetId') IS DISTINCT FROM 'string' OR length(e->>'selectedTargetId') NOT BETWEEN 1 AND 200
        OR jsonb_typeof(e->'observations') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
      FOREACH field_name IN ARRAY ARRAY['blocked','intrinsicProtection','bypassProtection'] LOOP
        IF jsonb_typeof(e->field_name) IS DISTINCT FROM 'boolean' THEN RETURN false; END IF;
      END LOOP;
      IF e ? 'dependencyIds' THEN
        IF jsonb_typeof(e->'dependencyIds') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
        IF EXISTS (SELECT 1 FROM jsonb_array_elements(e->'dependencyIds') x WHERE jsonb_typeof(x) <> 'string' OR NOT x#>>'{}' = ANY(attacks)) THEN RETURN false; END IF;
      END IF;
      attacks := array_append(attacks,e->>'id');
    ELSE RETURN false;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(g->'finalizedIds') x WHERE jsonb_typeof(x) <> 'string' OR NOT x#>>'{}' = ANY(attacks))
    OR (SELECT count(*) <> count(DISTINCT x) FROM jsonb_array_elements(g->'finalizedIds') x) THEN RETURN false; END IF;
  RETURN true;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.is_current_attack_ledger(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_current_attack_ledger(jsonb) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_gameplay_checkpoint(p_checkpoint jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  g jsonb := p_checkpoint#>'{state,gameplay}';
  a jsonb;
  p jsonb;
  field_name text;
  previous_order bigint := 0;
  action_ids text[] := '{}';
  request_ids text[] := '{}';
  result_ids text[] := '{}';
BEGIN
  IF jsonb_typeof(p_checkpoint) IS DISTINCT FROM 'object'
    OR p_checkpoint->'version' IS DISTINCT FROM '4'::jsonb
    OR jsonb_typeof(p_checkpoint->'state') IS DISTINCT FROM 'object'
    OR jsonb_typeof(g) IS DISTINCT FROM 'object'
    OR jsonb_typeof(g->'cycle') IS DISTINCT FROM 'object'
    OR jsonb_typeof(g#>'{cycle,id}') IS DISTINCT FROM 'string'
    OR length(g#>>'{cycle,id}') NOT BETWEEN 1 AND 200
    OR jsonb_typeof(g#>'{cycle,nightNumber}') IS DISTINCT FROM 'number'
    OR (g#>>'{cycle,nightNumber}') !~ '^[1-9][0-9]{0,15}$'
    OR (g#>>'{cycle,nightNumber}')::numeric > 9007199254740991
    OR g#>'{cycle,nightNumber}' IS DISTINCT FROM p_checkpoint#>'{state,nightNumber}'
    OR jsonb_typeof(g->'nextOrder') IS DISTINCT FROM 'number'
    OR (g->>'nextOrder') !~ '^[1-9][0-9]{0,15}$'
    OR (g->>'nextOrder')::numeric > 9007199254740991
    OR jsonb_typeof(g->'powerInstances') IS DISTINCT FROM 'object'
    OR jsonb_typeof(g->'actions') IS DISTINCT FROM 'array'
    OR jsonb_typeof(g->'completedPhoneActionIds') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(g->'completedPhoneActionIds') x WHERE jsonb_typeof(x) <> 'string' OR length(x#>>'{}') NOT BETWEEN 1 AND 200)
    OR (SELECT count(*) <> count(DISTINCT x) FROM jsonb_array_elements(g->'completedPhoneActionIds') x) THEN RETURN false; END IF;

  IF EXISTS (SELECT 1 FROM jsonb_each(g->'powerInstances') e WHERE e.key IS DISTINCT FROM e.value->>'playerId') THEN
    RETURN false;
  END IF;
  FOR p IN SELECT value FROM jsonb_each(g->'powerInstances')
    UNION ALL SELECT value->'power' FROM jsonb_array_elements(g->'actions')
  LOOP
    IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR p->>'roleId' IS DISTINCT FROM 'v10'
      OR p->>'provenance' IS DISTINCT FROM 'original' THEN RETURN false; END IF;
    FOREACH field_name IN ARRAY ARRAY['id','playerId','acquisitionId','lifeId'] LOOP
      IF jsonb_typeof(p->field_name) IS DISTINCT FROM 'string'
        OR length(p->>field_name) NOT BETWEEN 1 AND 200 THEN RETURN false; END IF;
    END LOOP;
  END LOOP;

  FOR a IN SELECT value FROM jsonb_array_elements(g->'actions') LOOP
    IF jsonb_typeof(a) IS DISTINCT FROM 'object'
      OR jsonb_typeof(a->'id') IS DISTINCT FROM 'string' OR length(a->>'id') NOT BETWEEN 1 AND 200
      OR a->>'id' = ANY(action_ids) OR a->>'kind' IS DISTINCT FROM 'paranoid-assassination'
      OR a->'cycleId' IS DISTINCT FROM g#>'{cycle,id}'
      OR jsonb_typeof(a->'order') IS DISTINCT FROM 'number' OR (a->>'order') !~ '^[1-9][0-9]{0,15}$'
      OR (a->>'order')::numeric <= previous_order OR (a->>'order')::numeric >= (g->>'nextOrder')::numeric
      OR (a->'requestId' IS DISTINCT FROM 'null'::jsonb AND (jsonb_typeof(a->'requestId') IS DISTINCT FROM 'string'
        OR length(a->>'requestId') NOT BETWEEN 1 AND 200 OR a->>'requestId' = ANY(request_ids)))
      OR jsonb_typeof(a->'use') IS DISTINCT FROM 'object' OR a#>>'{use,field}' IS DISTINCT FROM 'paranoidCharges'
      OR a#>'{use,before}' NOT IN ('0'::jsonb, '1'::jsonb)
      OR a#>'{use,before}' IS NULL OR a#>'{use,after}' IS NULL
      OR a#>'{use,after}' IS DISTINCT FROM to_jsonb((a#>>'{use,before}')::integer + 1)
      OR jsonb_typeof(a->'result') IS DISTINCT FROM 'object'
      OR jsonb_typeof(a#>'{result,id}') IS DISTINCT FROM 'string' OR length(a#>>'{result,id}') NOT BETWEEN 1 AND 200
      OR a#>>'{result,id}' = ANY(result_ids) OR a#>'{result,revision}' IS DISTINCT FROM '1'::jsonb
      OR coalesce(a#>>'{result,outcome}', '') NOT IN ('successful', 'prevented') THEN RETURN false; END IF;
    FOREACH field_name IN ARRAY ARRAY['selectedTargetIds','resolvedTargetIds','randomChoices','dependencyIds','logIds'] LOOP
      IF jsonb_typeof(a->field_name) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
      IF EXISTS (SELECT 1 FROM jsonb_array_elements(a->field_name) item
        WHERE jsonb_typeof(item) IS DISTINCT FROM 'string' OR length(item#>>'{}') NOT BETWEEN 1 AND 200) THEN RETURN false; END IF;
    END LOOP;
    IF jsonb_array_length(a->'selectedTargetIds') <> 1 OR jsonb_array_length(a->'resolvedTargetIds') <> 1
      OR jsonb_array_length(a->'randomChoices') > 1
      OR (jsonb_array_length(a->'randomChoices') = 1 AND a#>'{randomChoices,0}' IS DISTINCT FROM a#>'{resolvedTargetIds,0}')
      OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(a->'dependencyIds') d WHERE NOT d = ANY(action_ids)) THEN RETURN false; END IF;
    action_ids := array_append(action_ids, a->>'id');
    result_ids := array_append(result_ids, a#>>'{result,id}');
    IF a->'requestId' <> 'null'::jsonb THEN request_ids := array_append(request_ids, a->>'requestId'); END IF;
    previous_order := (a->>'order')::bigint;
  END LOOP;
  RETURN public.is_current_attack_ledger(g->'attacks');
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END;
$$;

ALTER TABLE public.gm_checkpoints DROP CONSTRAINT gm_checkpoints_checkpoint_check;
ALTER TABLE public.gm_checkpoints ADD CONSTRAINT gm_checkpoints_checkpoint_check
  CHECK (public.is_gameplay_checkpoint(checkpoint)) NOT VALID;
