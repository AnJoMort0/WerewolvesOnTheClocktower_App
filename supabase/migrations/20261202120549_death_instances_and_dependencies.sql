-- New games only. Existing rows/files are retained; v1-v4 are incompatible.
-- These functions validate the wire format, not gameplay authority or rules.
CREATE OR REPLACE FUNCTION public.is_death_value(v jsonb, kind text)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
DECLARE k text; x jsonb;
BEGIN
  IF v IS NULL THEN RETURN false; END IF;
  IF kind = 'id' THEN RETURN jsonb_typeof(v) = 'string' AND length(v#>>'{}') BETWEEN 1 AND 200; END IF;
  IF kind = 'optional-id' THEN RETURN v = 'null'::jsonb OR public.is_death_value(v,'id'); END IF;
  IF kind = 'role' THEN RETURN v = 'null'::jsonb OR (jsonb_typeof(v) = 'string' AND v#>>'{}' IN ('e01','e02','e03','e04','v01','v02','v03','v28','v29','v04','v05','v26','v06','v07','v08','v08b','v09','v27','v10','v11','v12','v13','v14','v15','v16','v17','v18','v19','v20','v21','v22','v23','v24','v25','m01','m02','m03','m04','m05','m06','m08','m07','s01','s02','f01','f02','a01','a02','a03','a04','a05','a06','a07','as01b','l01','l02','l03','l04','l05','l06','t01','t02','t03','t04','t05','t08','t09','t07','t06')); END IF;
  IF kind = 'count' THEN RETURN jsonb_typeof(v) = 'number' AND v#>>'{}' ~ '^(0|[1-9][0-9]{0,15})$' AND (v#>>'{}')::numeric <= 9007199254740991; END IF;
  IF kind = 'optional-count' THEN RETURN v = 'null'::jsonb OR public.is_death_value(v,'count'); END IF;
  IF kind = 'boolean' THEN RETURN jsonb_typeof(v) = 'boolean'; END IF;
  IF kind IN ('ids','effects') THEN
    IF jsonb_typeof(v) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(v) a WHERE NOT public.is_death_value(a,'id')
      OR (kind = 'effects' AND a#>>'{}' NOT IN ('soldier','vote_against','vote_double','acquitted','host','immunity_full','prophecy','accused','accused_next','werewolf_turned','enemy','immunity_onetime','lover','immunity_cupid','villager_aligned','evil_being','vote_revoked','adoptive_dad','burned','immunity_werewolf','tetanus','webbed','cursed','caught','spied_on','acted_tonight','alert','accused_dog','accused_next_dog','clothes_bloodied','clothes_stained','clothes_charred','clothes_damaged','immunity_execution','devil_advocate_execution','devil_advocate_used','dug_up','idol','idol_dog','adoptive_dad_dog','enemy_dog','dug_up_dog','dug_up_mime','webbed_dog','caught_dog','devil_advocate_used_dog','owner'))) THEN RETURN false; END IF;
    RETURN (SELECT count(*) = count(DISTINCT a) FROM jsonb_array_elements(v) a);
  END IF;
  IF kind = 'safe-json' THEN
    IF jsonb_typeof(v) = 'array' THEN
      RETURN NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v) a WHERE NOT public.is_death_value(a,'safe-json'));
    ELSIF jsonb_typeof(v) = 'object' THEN
      RETURN NOT EXISTS (SELECT 1 FROM jsonb_each(v) a WHERE a.key IN ('__proto__','constructor','prototype') OR NOT public.is_death_value(a.value,'safe-json'));
    END IF;
    RETURN true;
  END IF;
  IF kind = 'dog' AND v = 'null'::jsonb THEN RETURN true; END IF;
  IF jsonb_typeof(v) IS DISTINCT FROM 'object' OR NOT public.is_death_value(v,'safe-json') THEN RETURN false; END IF;
  IF kind = 'power' THEN
    FOREACH k IN ARRAY ARRAY['shamanCharges','paranoidCharges','angelCharges','bigBadWolfCharges','cupidCharges','judgeCharges','accuserCharges'] LOOP
      IF NOT public.is_death_value(v->k,'count') THEN RETURN false; END IF;
    END LOOP;
    FOREACH k IN ARRAY ARRAY['foxDisabled','monkeyDisabled','werewolfSeerUsed','vampireWolfUsed','spiderDayChangeUsed','motherCurseChangeUsed'] LOOP
      IF NOT public.is_death_value(v->k,'boolean') THEN RETURN false; END IF;
    END LOOP;
    RETURN public.is_death_value(v->'saviourLastTarget','optional-id') AND public.is_death_value(v->'villageElderLastTarget','optional-id');
  ELSIF kind = 'dog' THEN
    FOREACH k IN ARRAY ARRAY['ownerPlayerId','actorIdolPlayerId','adoptiveDadPlayerId'] LOOP
      IF NOT public.is_death_value(v->k,'optional-id') THEN RETURN false; END IF;
    END LOOP;
    FOREACH k IN ARRAY ARRAY['independentRole','objectiveRoleOverride','actorCopiedRole'] LOOP
      IF NOT public.is_death_value(v->k,'role') THEN RETURN false; END IF;
    END LOOP;
    RETURN public.is_death_value(v->'powerState','power') AND public.is_death_value(v->'ownerSelectedNight','optional-count')
      AND public.is_death_value(v->'actorIdolUses','count') AND public.is_death_value(v->'actorModeActive','boolean') AND public.is_death_value(v->'enemyPlayerIds','ids');
  END IF;
  RETURN false;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_death_ledger(g jsonb, attacks jsonb, cycle_id text)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
DECLARE d jsonb; t jsonb; c jsonb; m jsonb; e jsonb; k text; value_kind text;
  seen text[] := '{}'; deaths text[] := '{}'; event_order integer := 0;
BEGIN
  IF jsonb_typeof(g) IS DISTINCT FROM 'object' OR jsonb_typeof(g->'records') IS DISTINCT FROM 'array'
    OR jsonb_typeof(g->'tetanus') IS DISTINCT FROM 'array' OR jsonb_typeof(g->'consequences') IS DISTINCT FROM 'array'
    OR NOT public.is_death_value(g->'corrections','ids') THEN RETURN false; END IF;
  FOR d IN SELECT value FROM jsonb_array_elements(g->'records') LOOP
    IF jsonb_typeof(d) IS DISTINCT FROM 'object' OR NOT public.is_death_value(d->'id','id') OR d->>'id' = ANY(seen)
      OR NOT public.is_death_value(d->'playerId','id') OR NOT public.is_death_value(d->'cycleId','id')
      OR NOT public.is_death_value(d->'role','id') OR NOT public.is_death_value(d->'ability','id')
      OR NOT public.is_death_value(d->'nightNumber','count') OR (d->>'nightNumber')::numeric < 1
      OR NOT public.is_death_value(d->'attackIds','ids') OR NOT public.is_death_value(d->'effects','ids') THEN RETURN false; END IF;
    FOREACH k IN ARRAY ARRAY['finalized','returned','revoked','exile','knightResolved','loverResolved'] LOOP
      IF NOT public.is_death_value(d->k,'boolean') THEN RETURN false; END IF;
    END LOOP;
    IF d->>'cycleId' = cycle_id AND d->'exile' = 'false'::jsonb THEN
      IF jsonb_array_length(d->'attackIds') = 0 OR EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(d->'attackIds') a WHERE NOT EXISTS (
          SELECT 1 FROM jsonb_array_elements(attacks->'events') attack_row WHERE attack_row->>'id' = a AND attack_row->>'kind' = 'attack' AND attack_row->>'targetId' = d->>'playerId'
        )) THEN RETURN false; END IF;
    END IF;
    seen := array_append(seen,d->>'id'); deaths := array_append(deaths,d->>'id');
  END LOOP;
  FOR t IN SELECT value FROM jsonb_array_elements(g->'tetanus') LOOP
    IF jsonb_typeof(t) IS DISTINCT FROM 'object' OR NOT public.is_death_value(t->'id','id') OR t->>'id' = ANY(seen)
      OR NOT coalesce(t->>'deathId','') = ANY(deaths) OR NOT public.is_death_value(t->'targetId','id')
      OR NOT public.is_death_value(t->'dueNightNumber','count') OR (t->>'dueNightNumber')::numeric < 1
      OR NOT public.is_death_value(t->'attackId','optional-id') OR jsonb_typeof(t->'source') IS DISTINCT FROM 'object'
      OR coalesce(t#>>'{source,kind}','') NOT IN ('pack','player','manual') OR NOT public.is_death_value(t#>'{source,playerId}','optional-id') THEN RETURN false; END IF;
    FOREACH k IN ARRAY ARRAY['powerId','mechanicalRole','label'] LOOP
      IF NOT public.is_death_value(t#>ARRAY['source',k],'id') THEN RETURN false; END IF;
    END LOOP;
    seen := array_append(seen,t->>'id');
  END LOOP;
  FOR c IN SELECT value FROM jsonb_array_elements(g->'consequences') LOOP
    IF jsonb_typeof(c) IS DISTINCT FROM 'object' OR NOT public.is_death_value(c->'id','id') OR c->>'id' = ANY(seen)
      OR NOT public.is_death_value(c->'deathIds','ids') OR jsonb_array_length(c->'deathIds') = 0
      OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(c->'deathIds') a WHERE NOT a = ANY(deaths))
      OR coalesce(c->>'kind','') NOT IN ('inheritance','grave-exchange','death-effect','knight-trigger')
      OR NOT public.is_death_value(c->'reverted','boolean') OR NOT public.is_death_value(c->'logIds','ids')
      OR jsonb_typeof(c->'mutations') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
    seen := array_append(seen,c->>'id');
    FOR m IN SELECT value FROM jsonb_array_elements(c->'mutations') LOOP
      IF jsonb_typeof(m) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
      k := coalesce(m->>'field','');
      IF k IN ('roleAssignments','dogWolfStates','prophecyDeadAtNight','playerEffects','usedTravellerPowerIds') THEN
        IF NOT public.is_death_value(m->'key','id') OR m->>'key' IN ('__proto__','constructor','prototype') THEN RETURN false; END IF;
      ELSIF m->'key' IS DISTINCT FROM 'null'::jsonb THEN RETURN false; END IF;
      value_kind := CASE
        WHEN k IN ('roleAssignments','actorCopiedRole','boneCollectorCopiedRole') THEN 'role'
        WHEN k IN ('actorCopyNoticeNight','boneCollectorCopyExpiresAfterNight','prophecyDeadAtNight') THEN 'optional-count'
        WHEN k = 'boneCollectorCopiedPlayerId' THEN 'optional-id'
        WHEN k IN ('actorPowerState','boneCollectorPowerState') THEN 'power'
        WHEN k = 'dogWolfStates' THEN 'dog'
        WHEN k = 'playerEffects' THEN 'effects'
        WHEN k IN ('usedTravellerPowerIds','werewolfSeerUsed','vampireWolfUsed','foxDisabled','monkeyDisabled','spiderDayChangeUsed','motherCurseChangeUsed') THEN 'boolean'
        WHEN k IN ('shamanCharges','paranoidCharges','angelCharges','bigBadWolfCharges','cupidCharges') THEN 'count'
        ELSE 'invalid' END;
      IF NOT public.is_death_value(m->'before',value_kind) OR NOT public.is_death_value(m->'after',value_kind) THEN RETURN false; END IF;
    END LOOP;
  END LOOP;
  FOR e IN SELECT value FROM jsonb_array_elements(attacks->'events') LOOP
    event_order := event_order + 1;
    IF e->>'kind' <> 'attack' THEN CONTINUE; END IF;
    IF e ? 'unsupported' AND (NOT public.is_death_value(e->'unsupported','boolean') OR (e->'unsupported' = 'true'::jsonb AND e->'reverted' <> 'true'::jsonb)) THEN RETURN false; END IF;
    FOREACH k IN ARRAY ARRAY['deathIds','requiredDeathIds'] LOOP
      IF e ? k AND (NOT public.is_death_value(e->k,'ids') OR EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(e->k) a WHERE NOT EXISTS (
          SELECT 1 FROM jsonb_array_elements(g->'records') death_row WHERE death_row->>'id' = a AND (
            death_row->>'cycleId' <> cycle_id OR EXISTS (
              SELECT 1 FROM jsonb_array_elements(attacks->'events') WITH ORDINALITY earlier(value,position)
              WHERE earlier.position < event_order AND death_row->'attackIds' ? (earlier.value->>'id')
            ))))) THEN RETURN false; END IF;
    END LOOP;
  END LOOP;
  RETURN true;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.is_death_value(jsonb,text), public.is_death_ledger(jsonb,jsonb,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_death_value(jsonb,text), public.is_death_ledger(jsonb,jsonb,text) TO anon, authenticated, service_role;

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
    OR p_checkpoint->'version' IS DISTINCT FROM '5'::jsonb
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
  RETURN public.is_current_attack_ledger(g->'attacks') AND public.is_death_ledger(g->'deaths', g->'attacks', g#>>'{cycle,id}');
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END;
$$;

ALTER TABLE public.gm_checkpoints DROP CONSTRAINT gm_checkpoints_checkpoint_check;
ALTER TABLE public.gm_checkpoints ADD CONSTRAINT gm_checkpoints_checkpoint_check
  CHECK (public.is_gameplay_checkpoint(checkpoint)) NOT VALID;
