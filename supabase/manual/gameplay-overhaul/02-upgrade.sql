-- Table DML checks cover anon/authenticated application callers only.
-- service_role maintenance table privileges are optional and are preserved.
-- Manual hosted gameplay-overhaul upgrade pack, reviewed 2026-12-04.
-- See docs/hosted-gameplay-upgrade.md. Run in the intended project's SQL Editor as postgres.
-- Does NOT replay initial_schema.sql or modify Supabase migration history.
-- No room/player/checkpoint data is deleted or converted. No infrastructure objects are replaced.
-- Run this WHOLE file once, after inspection/backup, before deploying the new app.
-- Transactional and rerunnable. A preflight failure changes nothing: do not bypass it.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- Require the existing app baseline. Unexpected schema/security differences need review,
-- not a replay of the fresh-project baseline or replacement of existing policies.
DO $preflight$
DECLARE issue text; t text; r text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon')
    OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated')
    OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
    RAISE EXCEPTION 'Expected Supabase roles are missing; inspect the target project.';
  END IF;
  SELECT string_agg(e.t || '.' || e.c || ' (' || e.typ || ')', ', ') INTO issue
  FROM (VALUES
      ('rooms', 'id', 'uuid'),
      ('rooms', 'code', 'text'),
      ('rooms', 'status', 'text'),
      ('rooms', 'gm_token', 'text'),
      ('rooms', 'created_at', 'timestamp with time zone'),
      ('rooms', 'language', 'text'),
      ('rooms', 'last_activity_at', 'timestamp with time zone'),
      ('rooms', 'completed_at', 'timestamp with time zone'),
      ('rooms', 'phase_state', 'jsonb'),
      ('rooms', 'timer_state', 'jsonb'),
      ('rooms', 'game_over_state', 'jsonb'),
      ('rooms', 'timer_defaults', 'jsonb'),
      ('rooms', 'player_action_state', 'jsonb'),
      ('players', 'id', 'uuid'),
      ('players', 'room_id', 'uuid'),
      ('players', 'name', 'text'),
      ('players', 'seat_position', 'integer'),
      ('players', 'character', 'text'),
      ('players', 'is_alive', 'boolean'),
      ('players', 'player_token', 'text'),
      ('players', 'created_at', 'timestamp with time zone'),
      ('players', 'is_ready', 'boolean'),
      ('players', 'last_seen_at', 'timestamp with time zone'),
      ('players', 'is_traveller', 'boolean'),
      ('players', 'traveller_state', 'text'),
      ('players', 'traveller_role', 'text'),
      ('players', 'traveller_alignment', 'text')
  ) e(t,c,typ)
  LEFT JOIN pg_class cl ON cl.oid=to_regclass('public.' || e.t) AND cl.relkind='r'
  LEFT JOIN pg_attribute a ON a.attrelid=cl.oid AND a.attname=e.c AND a.attnum>0 AND NOT a.attisdropped
  WHERE a.attname IS NULL OR format_type(a.atttypid,a.atttypmod)<>e.typ;
  IF issue IS NOT NULL THEN RAISE EXCEPTION 'Missing or incompatible app baseline columns: %',issue; END IF;
  FOREACH t IN ARRAY ARRAY['rooms','players'] LOOP
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid=to_regclass('public.' || t)) THEN
      RAISE EXCEPTION 'RLS is disabled on public.%; inspect existing policies before upgrading.', t;
    END IF;
    FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF NOT has_schema_privilege(r,'public','USAGE')
        OR NOT has_table_privilege(r,'public.' || t,'SELECT')
        OR NOT has_table_privilege(r,'public.' || t,'INSERT')
        OR NOT has_table_privilege(r,'public.' || t,'UPDATE')
        OR (t='players' AND NOT has_table_privilege(r,'public.players','DELETE')) THEN
        RAISE EXCEPTION 'Existing app privileges missing for % on public.%; inspect, do not reset unrelated ACLs.',r,t;
      END IF;
    END LOOP;
  END LOOP;
  IF to_regprocedure('public.cleanup_old_rooms(interval)') IS NULL THEN
    RAISE EXCEPTION 'Baseline cleanup_old_rooms(interval) is missing; inspect before upgrading.';
  END IF;
  IF (SELECT count(*) FROM pg_publication_tables WHERE pubname='supabase_realtime'
      AND schemaname='public' AND tablename IN ('rooms','players')) <> 2
    OR EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime'
      AND schemaname='public' AND tablename='gm_checkpoints')
    OR EXISTS (SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime' AND puballtables) THEN
    RAISE EXCEPTION 'Unexpected Realtime publication: require rooms/players, exclude gm_checkpoints. Inspect configuration.';
  END IF;
END;
$preflight$;

-- An unexpected overload can make PostgREST RPC dispatch ambiguous. Preserve it and stop.
DO $overload_preflight$
DECLARE issue text;
BEGIN
  WITH expected(name, signature, argnames_json, result_type, language, volatility, defaults, body_md5) AS (VALUES
  ('get_server_time', 'public.get_server_time()', 'null', 'bigint', 'sql', 'v', NULL, '0ab464bd2779eee841fa9b273715eb23'),
  ('transition_room_timer', 'public.transition_room_timer(uuid,text,bigint,text,text,integer,boolean,integer)', '["p_room_id", "p_action", "p_expected_revision", "p_mutation_id", "p_phase", "p_phase_number", "p_beginner_mode", "p_duration_seconds"]', 'jsonb', 'plpgsql', 'v', 'NULL::text, NULL::integer, NULL::boolean, NULL::integer', '7adc4f5406f813abc45cac4afc2f1ee7'),
  ('is_checkpoint_json', 'public.is_checkpoint_json(jsonb,integer)', '["p_value", "p_depth"]', 'boolean', 'plpgsql', 'i', '0', 'f7fe1052bb02611d5cb7cd0f73aefcaf'),
  ('is_gameplay_checkpoint', 'public.is_gameplay_checkpoint(jsonb)', '["p_checkpoint"]', 'boolean', 'plpgsql', 'i', NULL, 'c07eaa9bfb95dd620c32a2cfc335e023'),
  ('player_action_role', 'public.player_action_role(text)', '["p_kind"]', 'text', 'sql', 'i', NULL, '55cf99e9f94604938ea57393a9c66621'),
  ('submit_room_player_action', 'public.submit_room_player_action(uuid,jsonb)', '["p_room_id", "p_request"]', 'jsonb', 'plpgsql', 'v', NULL, '9a7430f4951330ede0cafd9300f10831'),
  ('resolve_room_player_action', 'public.resolve_room_player_action(uuid,text,text,boolean,integer)', '["p_room_id", "p_request_id", "p_mutation_id", "p_accepted", "p_power_uses"]', 'jsonb', 'plpgsql', 'v', 'NULL::integer', '0cf1a8773afe5b0f02cfca3413a3d3be'),
  ('sync_room_player_actions', 'public.sync_room_player_actions(uuid,bigint,text[],jsonb)', '["p_room_id", "p_expected_revision", "p_remove_request_ids", "p_power_uses"]', 'jsonb', 'plpgsql', 'v', 'NULL::text[], NULL::jsonb', 'd39a65c8fe33c9732bab1f38bbc2ccb5'),
  ('read_gm_checkpoint', 'public.read_gm_checkpoint(uuid)', '["p_room_id"]', 'jsonb', 'sql', 's', NULL, '133548483f21e8d6ed240121058c1135'),
  ('commit_gm_checkpoint', 'public.commit_gm_checkpoint(uuid,jsonb)', '["p_room_id", "p_command"]', 'jsonb', 'plpgsql', 'v', NULL, 'c6377dcadc19d4d546b03b3cfb121826')
)
  SELECT string_agg(p.oid::regprocedure::text,', ') INTO issue
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.proname IN (SELECT name FROM expected)
    AND NOT EXISTS (SELECT 1 FROM expected e WHERE p.oid=to_regprocedure(e.signature));
  IF issue IS NOT NULL THEN RAISE EXCEPTION 'Unexpected app routine overloads; inspect without dropping them: %',issue; END IF;
END;
$overload_preflight$;

-- Optional pre-overhaul compatibility repair, exactly the October migration.
ALTER TABLE public.players DROP CONSTRAINT IF EXISTS players_traveller_role_check;

-- Only bootstrap the dedicated checkpoint table if its earlier migration was never applied.
-- Existing tables, rows, ACLs and policies are preserved.
DO $checkpoint_table$
BEGIN
  IF to_regclass('public.gm_checkpoints') IS NULL THEN
    CREATE TABLE public.gm_checkpoints (
      room_id uuid PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
      revision bigint NOT NULL CHECK (revision > 0),
      command_id text NOT NULL CHECK (length(command_id) BETWEEN 1 AND 100),
      checkpoint jsonb NOT NULL
    );
    ALTER TABLE public.gm_checkpoints ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Trusted rooms can recover a GM checkpoint" ON public.gm_checkpoints
      FOR SELECT TO anon, authenticated USING (true);
    CREATE POLICY "Trusted rooms can create a GM checkpoint" ON public.gm_checkpoints
      FOR INSERT TO anon, authenticated WITH CHECK (true);
    CREATE POLICY "Trusted rooms can update a GM checkpoint" ON public.gm_checkpoints
      FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
    GRANT SELECT, INSERT, UPDATE ON public.gm_checkpoints TO anon, authenticated, service_role;
  END IF;
END;
$checkpoint_table$;

DO $checkpoint_preflight$
DECLARE issue text; r text;
BEGIN
  SELECT string_agg(e.c,', ') INTO issue
  FROM (VALUES ('room_id','uuid'),('revision','bigint'),('command_id','text'),('checkpoint','jsonb')) e(c,typ)
  LEFT JOIN pg_class cl ON cl.oid=to_regclass('public.gm_checkpoints') AND cl.relkind='r'
  LEFT JOIN pg_attribute a ON a.attrelid=cl.oid AND a.attname=e.c AND a.attnum>0 AND NOT a.attisdropped
  WHERE a.attname IS NULL OR NOT a.attnotnull OR format_type(a.atttypid,a.atttypmod)<>e.typ;
  IF issue IS NOT NULL THEN RAISE EXCEPTION 'Unexpected gm_checkpoints columns: %',issue; END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.gm_checkpoints'::regclass) THEN
    RAISE EXCEPTION 'Existing gm_checkpoints RLS is disabled; inspect before upgrading.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.gm_checkpoints'::regclass
    AND contype='p' AND conkey=ARRAY[(SELECT attnum FROM pg_attribute
      WHERE attrelid='public.gm_checkpoints'::regclass AND attname='room_id')])
    OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.gm_checkpoints'::regclass
      AND contype='f' AND confrelid='public.rooms'::regclass AND confdeltype='c'
      AND conkey=ARRAY[(SELECT attnum FROM pg_attribute
        WHERE attrelid='public.gm_checkpoints'::regclass AND attname='room_id')]
      AND confkey=ARRAY[(SELECT attnum FROM pg_attribute
        WHERE attrelid='public.rooms'::regclass AND attname='id')]) THEN
    RAISE EXCEPTION 'Unexpected gm_checkpoints primary/foreign key; inspect before upgrading.';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.gm_checkpoints'::regclass
      AND contype='c' AND (SELECT attnum FROM pg_attribute
        WHERE attrelid='public.gm_checkpoints'::regclass AND attname='checkpoint')=ANY(conkey)
      AND conname<>'gm_checkpoints_checkpoint_check') THEN
    RAISE EXCEPTION 'Nonstandard checkpoint constraint exists; inspect rather than removing it.';
  END IF;
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF NOT has_table_privilege(r,'public.gm_checkpoints','SELECT')
      OR NOT has_table_privilege(r,'public.gm_checkpoints','INSERT')
      OR NOT has_table_privilege(r,'public.gm_checkpoints','UPDATE') THEN
      RAISE EXCEPTION 'Existing checkpoint privileges missing for %; inspect before upgrading.',r;
    END IF;
  END LOOP;
  IF (SELECT count(DISTINCT cmd) FROM pg_policies WHERE schemaname='public' AND tablename='gm_checkpoints'
      AND permissive='PERMISSIVE' AND roles @> ARRAY['anon','authenticated']::name[]
      AND ((cmd='SELECT' AND qual='true') OR (cmd='INSERT' AND with_check='true')
        OR (cmd='UPDATE' AND qual='true' AND with_check='true'))) <> 3 THEN
    RAISE EXCEPTION 'Expected checkpoint access policies are missing; inspect existing policies, do not replace them blindly.';
  END IF;
END;
$checkpoint_preflight$;

-- Final definition from 20261103000000_room_timer_transitions.sql
-- Skip identical routines; replacement retains owner/ACL/dependents and restores unrelated SET options/cost.
DO $install$
DECLARE old_proc pg_proc%ROWTYPE; option_text text; option_name text;
BEGIN
  SELECT * INTO old_proc FROM pg_proc WHERE oid=to_regprocedure('public.get_server_time()');
  IF old_proc.oid IS NOT NULL AND (
    coalesce(to_jsonb(old_proc.proargnames),'null'::jsonb) IS DISTINCT FROM 'null'::jsonb
    OR pg_get_function_result(old_proc.oid) <> 'bigint' OR old_proc.prokind<>'f') THEN
    RAISE EXCEPTION 'Unexpected signature/argument names for public.get_server_time(); inspect instead of dropping it.';
  END IF;
  IF old_proc.oid IS NULL OR NOT (
    md5(replace(old_proc.prosrc,chr(13),'')) = '0ab464bd2779eee841fa9b273715eb23'
    AND (SELECT lanname FROM pg_language WHERE oid=old_proc.prolang) = 'sql'
    AND old_proc.provolatile = 'v'
    AND NOT old_proc.prosecdef AND NOT old_proc.proisstrict AND NOT old_proc.proleakproof
    AND NOT old_proc.proretset AND old_proc.proparallel='u'
    AND pg_get_expr(old_proc.proargdefaults,0) IS NOT DISTINCT FROM NULL
    AND 'search_path=""'=ANY(coalesce(old_proc.proconfig,'{}'::text[]))
  ) THEN
    EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.get_server_time()
RETURNS bigint
LANGUAGE sql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;
$$;
$definition$;
    IF old_proc.oid IS NOT NULL THEN
      FOREACH option_text IN ARRAY coalesce(old_proc.proconfig,'{}'::text[]) LOOP
        option_name := split_part(option_text,'=',1);
        IF option_name <> 'search_path' THEN
          EXECUTE format('ALTER FUNCTION public.get_server_time() SET %I TO %L',option_name,
            substr(option_text,length(option_name)+2));
        END IF;
      END LOOP;
      EXECUTE format('ALTER FUNCTION public.get_server_time() COST %s',old_proc.procost);
    END IF;
  END IF;
END;
$install$;

-- Final definition from 20261103000000_room_timer_transitions.sql
-- Skip identical routines; replacement retains owner/ACL/dependents and restores unrelated SET options/cost.
DO $install$
DECLARE old_proc pg_proc%ROWTYPE; option_text text; option_name text;
BEGIN
  SELECT * INTO old_proc FROM pg_proc WHERE oid=to_regprocedure('public.transition_room_timer(uuid,text,bigint,text,text,integer,boolean,integer)');
  IF old_proc.oid IS NOT NULL AND (
    coalesce(to_jsonb(old_proc.proargnames),'null'::jsonb) IS DISTINCT FROM '["p_room_id", "p_action", "p_expected_revision", "p_mutation_id", "p_phase", "p_phase_number", "p_beginner_mode", "p_duration_seconds"]'::jsonb
    OR pg_get_function_result(old_proc.oid) <> 'jsonb' OR old_proc.prokind<>'f') THEN
    RAISE EXCEPTION 'Unexpected signature/argument names for public.transition_room_timer(uuid,text,bigint,text,text,integer,boolean,integer); inspect instead of dropping it.';
  END IF;
  IF old_proc.oid IS NULL OR NOT (
    md5(replace(old_proc.prosrc,chr(13),'')) = '7adc4f5406f813abc45cac4afc2f1ee7'
    AND (SELECT lanname FROM pg_language WHERE oid=old_proc.prolang) = 'plpgsql'
    AND old_proc.provolatile = 'v'
    AND NOT old_proc.prosecdef AND NOT old_proc.proisstrict AND NOT old_proc.proleakproof
    AND NOT old_proc.proretset AND old_proc.proparallel='u'
    AND pg_get_expr(old_proc.proargdefaults,0) IS NOT DISTINCT FROM 'NULL::text, NULL::integer, NULL::boolean, NULL::integer'
    AND 'search_path=""'=ANY(coalesce(old_proc.proconfig,'{}'::text[]))
  ) THEN
    EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.transition_room_timer(
  p_room_id uuid,
  p_action text,
  p_expected_revision bigint,
  p_mutation_id text,
  p_phase text DEFAULT NULL,
  p_phase_number integer DEFAULT NULL,
  p_beginner_mode boolean DEFAULT NULL,
  p_duration_seconds integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
  v_phase jsonb;
  v_timer jsonb;
  v_defaults jsonb;
  v_revision bigint;
  v_now_ms bigint;
  v_deadline_ms bigint;
  v_remaining_ms bigint;
  v_default_seconds integer;
  v_phase_changed boolean := false;
  v_timer_changed boolean := false;
  v_changed boolean;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('set_phase', 'start', 'pause', 'reset', 'set_duration', 'complete')
    OR p_mutation_id IS NULL OR length(p_mutation_id) NOT BETWEEN 1 AND 100
    OR p_expected_revision IS NULL OR p_expected_revision < 0 THEN
    RAISE EXCEPTION 'TIMER_INVALID_COMMAND';
  END IF;

  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'TIMER_ROOM_NOT_FOUND'; END IF;

  v_phase := v_room.phase_state;
  v_timer := v_room.timer_state;
  v_defaults := coalesce(v_room.timer_defaults, '{}'::jsonb);
  IF v_timer IS NOT NULL AND (v_timer->>'version') IS DISTINCT FROM '2' THEN
    RAISE EXCEPTION 'TIMER_STATE_UNSUPPORTED';
  END IF;
  v_revision := coalesce((v_timer->>'revision')::bigint, 0);
  v_now_ms := floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;

  -- A lost response may cause the same request to arrive again. Never repeat its write.
  IF v_timer->>'lastMutationId' = p_mutation_id THEN
    RETURN jsonb_build_object('phaseState', v_phase, 'timerState', v_timer,
      'timerDefaults', v_defaults, 'serverNowMs', v_now_ms, 'changed', false);
  END IF;
  IF v_revision <> p_expected_revision THEN RAISE EXCEPTION 'TIMER_STALE_REVISION'; END IF;

  IF p_action = 'set_phase' THEN
    IF p_phase IS NULL OR p_phase NOT IN ('night', 'day', 'tribunal')
      OR p_phase_number IS NULL OR p_phase_number < 1 OR p_beginner_mode IS NULL THEN
      RAISE EXCEPTION 'TIMER_INVALID_PHASE';
    END IF;
    v_phase_changed := v_phase IS NULL OR (v_phase->>'phase') IS DISTINCT FROM p_phase
      OR (v_phase->>'number')::integer IS DISTINCT FROM p_phase_number;
    v_phase := jsonb_build_object('phase', p_phase, 'number', p_phase_number,
      'beginnerMode', p_beginner_mode);
    IF v_phase_changed OR v_timer IS NULL OR (v_timer->>'phase') IS DISTINCT FROM p_phase
      OR (v_timer->>'phaseNumber')::integer IS DISTINCT FROM p_phase_number THEN
      IF p_phase = 'night' THEN
        v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,
          'phase', 'night', 'phaseNumber', p_phase_number, 'status', 'inactive',
          'remainingMs', 0, 'deadlineAt', NULL, 'lastMutationId', p_mutation_id);
      ELSE
        v_default_seconds := coalesce((v_defaults->>p_phase)::integer,
          CASE p_phase WHEN 'day' THEN 300 ELSE 180 END);
        IF v_default_seconds NOT BETWEEN 1 AND 1859 THEN
          v_default_seconds := CASE p_phase WHEN 'day' THEN 300 ELSE 180 END;
        END IF;
        v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,
          'phase', p_phase, 'phaseNumber', p_phase_number, 'status', 'paused',
          'remainingMs', v_default_seconds * 1000, 'deadlineAt', NULL,
          'lastMutationId', p_mutation_id);
      END IF;
      v_timer_changed := true;
    ELSIF v_phase IS DISTINCT FROM v_room.phase_state THEN
      -- A mode-only phase edit still advances the revision, so an older edit cannot overwrite it.
      v_timer := v_timer || jsonb_build_object('revision', v_revision + 1,
        'lastMutationId', p_mutation_id);
      v_timer_changed := true;
    END IF;
  ELSE
    IF p_phase IS NULL OR p_phase NOT IN ('day', 'tribunal')
      OR p_phase_number IS NULL OR p_phase_number < 1
      OR (v_phase->>'phase') IS DISTINCT FROM p_phase
      OR (v_phase->>'number')::integer IS DISTINCT FROM p_phase_number
      OR v_timer IS NULL OR (v_timer->>'phase') IS DISTINCT FROM p_phase
      OR (v_timer->>'phaseNumber')::integer IS DISTINCT FROM p_phase_number THEN
      RAISE EXCEPTION 'TIMER_PHASE_MISMATCH';
    END IF;
    v_default_seconds := coalesce((v_defaults->>p_phase)::integer,
      CASE p_phase WHEN 'day' THEN 300 ELSE 180 END);
    IF v_default_seconds NOT BETWEEN 1 AND 1859 THEN
      v_default_seconds := CASE p_phase WHEN 'day' THEN 300 ELSE 180 END;
    END IF;
    IF p_action = 'set_duration' THEN
      IF p_duration_seconds IS NULL OR p_duration_seconds NOT BETWEEN 1 AND 1859 THEN
        RAISE EXCEPTION 'TIMER_INVALID_DURATION';
      END IF;
      v_defaults := jsonb_set(v_defaults, ARRAY[p_phase], to_jsonb(p_duration_seconds), true);
      IF v_timer->>'status' IS DISTINCT FROM 'paused'
        OR (v_timer->>'remainingMs')::bigint IS DISTINCT FROM p_duration_seconds::bigint * 1000 THEN
        v_remaining_ms := p_duration_seconds::bigint * 1000;
        v_timer_changed := true;
      ELSIF v_defaults IS DISTINCT FROM v_room.timer_defaults THEN
        -- A default-only edit must also invalidate commands based on the old revision.
        v_timer := v_timer || jsonb_build_object('revision', v_revision + 1,
          'lastMutationId', p_mutation_id);
      END IF;
    ELSIF p_action = 'reset' THEN
      IF v_timer->>'status' IS DISTINCT FROM 'paused'
        OR (v_timer->>'remainingMs')::bigint IS DISTINCT FROM v_default_seconds::bigint * 1000 THEN
        v_remaining_ms := v_default_seconds::bigint * 1000;
        v_timer_changed := true;
      END IF;
    ELSIF p_action = 'start' THEN
      IF v_timer->>'status' = 'running' THEN
        v_deadline_ms := floor(extract(epoch FROM (v_timer->>'deadlineAt')::timestamptz) * 1000)::bigint;
      END IF;
      IF v_timer->>'status' IS DISTINCT FROM 'running' OR v_deadline_ms <= v_now_ms THEN
        v_remaining_ms := CASE WHEN v_timer->>'status' = 'paused'
          AND (v_timer->>'remainingMs')::bigint > 0
          THEN (v_timer->>'remainingMs')::bigint ELSE v_default_seconds::bigint * 1000 END;
        v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,
          'phase', p_phase, 'phaseNumber', p_phase_number, 'status', 'running',
          'remainingMs', v_remaining_ms,
          'deadlineAt', to_timestamp((v_now_ms + v_remaining_ms) / 1000.0),
          'lastMutationId', p_mutation_id);
        v_timer_changed := true;
      END IF;
    ELSIF p_action IN ('pause', 'complete') AND v_timer->>'status' = 'running' THEN
      v_deadline_ms := floor(extract(epoch FROM (v_timer->>'deadlineAt')::timestamptz) * 1000)::bigint;
      v_remaining_ms := greatest(0, v_deadline_ms - v_now_ms);
      IF p_action = 'pause' OR v_remaining_ms = 0 THEN
        v_timer_changed := true;
      END IF;
    END IF;

    IF v_timer_changed AND p_action IN ('reset', 'set_duration', 'pause', 'complete') THEN
      v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,
        'phase', p_phase, 'phaseNumber', p_phase_number,
        'status', CASE WHEN v_remaining_ms = 0 THEN 'done' ELSE 'paused' END,
        'remainingMs', v_remaining_ms, 'deadlineAt', NULL,
        'lastMutationId', p_mutation_id);
    END IF;
  END IF;

  v_changed := v_phase IS DISTINCT FROM v_room.phase_state
    OR v_timer IS DISTINCT FROM v_room.timer_state
    OR v_defaults IS DISTINCT FROM v_room.timer_defaults;
  IF v_changed THEN
    UPDATE public.rooms SET phase_state = v_phase, timer_state = v_timer,
      timer_defaults = v_defaults WHERE id = p_room_id;
  END IF;
  RETURN jsonb_build_object('phaseState', v_phase, 'timerState', v_timer,
    'timerDefaults', v_defaults, 'serverNowMs', v_now_ms, 'changed', v_changed);
END;
$$;
$definition$;
    IF old_proc.oid IS NOT NULL THEN
      FOREACH option_text IN ARRAY coalesce(old_proc.proconfig,'{}'::text[]) LOOP
        option_name := split_part(option_text,'=',1);
        IF option_name <> 'search_path' THEN
          EXECUTE format('ALTER FUNCTION public.transition_room_timer(uuid,text,bigint,text,text,integer,boolean,integer) SET %I TO %L',option_name,
            substr(option_text,length(option_name)+2));
        END IF;
      END LOOP;
      EXECUTE format('ALTER FUNCTION public.transition_room_timer(uuid,text,bigint,text,text,integer,boolean,integer) COST %s',old_proc.procost);
    END IF;
  END IF;
END;
$install$;

-- Final definition from 20261202131429_checkpoint_storage_envelope.sql
-- Skip identical routines; replacement retains owner/ACL/dependents and restores unrelated SET options/cost.
DO $install$
DECLARE old_proc pg_proc%ROWTYPE; option_text text; option_name text;
BEGIN
  SELECT * INTO old_proc FROM pg_proc WHERE oid=to_regprocedure('public.is_checkpoint_json(jsonb,integer)');
  IF old_proc.oid IS NOT NULL AND (
    coalesce(to_jsonb(old_proc.proargnames),'null'::jsonb) IS DISTINCT FROM '["p_value", "p_depth"]'::jsonb
    OR pg_get_function_result(old_proc.oid) <> 'boolean' OR old_proc.prokind<>'f') THEN
    RAISE EXCEPTION 'Unexpected signature/argument names for public.is_checkpoint_json(jsonb,integer); inspect instead of dropping it.';
  END IF;
  IF old_proc.oid IS NULL OR NOT (
    md5(replace(old_proc.prosrc,chr(13),'')) = 'f7fe1052bb02611d5cb7cd0f73aefcaf'
    AND (SELECT lanname FROM pg_language WHERE oid=old_proc.prolang) = 'plpgsql'
    AND old_proc.provolatile = 'i'
    AND NOT old_proc.prosecdef AND NOT old_proc.proisstrict AND NOT old_proc.proleakproof
    AND NOT old_proc.proretset AND old_proc.proparallel='u'
    AND pg_get_expr(old_proc.proargdefaults,0) IS NOT DISTINCT FROM '0'
    AND 'search_path=""'=ANY(coalesce(old_proc.proconfig,'{}'::text[]))
  ) THEN
    EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.is_checkpoint_json(p_value jsonb, p_depth integer DEFAULT 0)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
DECLARE item jsonb; property record;
BEGIN
  IF p_value IS NULL OR p_depth IS NULL OR p_depth < 0 OR p_depth > 64 THEN RETURN false; END IF;
  CASE jsonb_typeof(p_value)
    WHEN 'object' THEN
      FOR property IN SELECT key, value FROM jsonb_each(p_value) LOOP
        IF property.key IN ('__proto__','constructor','prototype')
          OR NOT public.is_checkpoint_json(property.value, p_depth + 1) THEN RETURN false; END IF;
      END LOOP;
    WHEN 'array' THEN
      FOR item IN SELECT value FROM jsonb_array_elements(p_value) LOOP
        IF NOT public.is_checkpoint_json(item, p_depth + 1) THEN RETURN false; END IF;
      END LOOP;
    WHEN 'number' THEN
      IF abs((p_value#>>'{}')::numeric) > 1.7976931348623157e308 THEN RETURN false; END IF;
    ELSE NULL;
  END CASE;
  RETURN true;
END;
$$;
$definition$;
    IF old_proc.oid IS NOT NULL THEN
      FOREACH option_text IN ARRAY coalesce(old_proc.proconfig,'{}'::text[]) LOOP
        option_name := split_part(option_text,'=',1);
        IF option_name <> 'search_path' THEN
          EXECUTE format('ALTER FUNCTION public.is_checkpoint_json(jsonb,integer) SET %I TO %L',option_name,
            substr(option_text,length(option_name)+2));
        END IF;
      END LOOP;
      EXECUTE format('ALTER FUNCTION public.is_checkpoint_json(jsonb,integer) COST %s',old_proc.procost);
    END IF;
  END IF;
END;
$install$;

-- Final definition from 20261202131429_checkpoint_storage_envelope.sql
-- Skip identical routines; replacement retains owner/ACL/dependents and restores unrelated SET options/cost.
DO $install$
DECLARE old_proc pg_proc%ROWTYPE; option_text text; option_name text;
BEGIN
  SELECT * INTO old_proc FROM pg_proc WHERE oid=to_regprocedure('public.is_gameplay_checkpoint(jsonb)');
  IF old_proc.oid IS NOT NULL AND (
    coalesce(to_jsonb(old_proc.proargnames),'null'::jsonb) IS DISTINCT FROM '["p_checkpoint"]'::jsonb
    OR pg_get_function_result(old_proc.oid) <> 'boolean' OR old_proc.prokind<>'f') THEN
    RAISE EXCEPTION 'Unexpected signature/argument names for public.is_gameplay_checkpoint(jsonb); inspect instead of dropping it.';
  END IF;
  IF old_proc.oid IS NULL OR NOT (
    md5(replace(old_proc.prosrc,chr(13),'')) = 'c07eaa9bfb95dd620c32a2cfc335e023'
    AND (SELECT lanname FROM pg_language WHERE oid=old_proc.prolang) = 'plpgsql'
    AND old_proc.provolatile = 'i'
    AND NOT old_proc.prosecdef AND NOT old_proc.proisstrict AND NOT old_proc.proleakproof
    AND NOT old_proc.proretset AND old_proc.proparallel='u'
    AND pg_get_expr(old_proc.proargdefaults,0) IS NOT DISTINCT FROM NULL
    AND 'search_path=""'=ANY(coalesce(old_proc.proconfig,'{}'::text[]))
  ) THEN
    EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.is_gameplay_checkpoint(p_checkpoint jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF jsonb_typeof(p_checkpoint) IS DISTINCT FROM 'object'
    OR p_checkpoint - ARRAY['version','state'] <> '{}'::jsonb
    OR jsonb_typeof(p_checkpoint->'version') IS DISTINCT FROM 'number'
    OR (p_checkpoint->>'version')::numeric < 1
    OR (p_checkpoint->>'version')::numeric > 9007199254740991
    OR trunc((p_checkpoint->>'version')::numeric) <> (p_checkpoint->>'version')::numeric
    OR jsonb_typeof(p_checkpoint->'state') IS DISTINCT FROM 'object'
    OR octet_length(p_checkpoint::text) > 750000 THEN RETURN false; END IF;
  RETURN public.is_checkpoint_json(p_checkpoint);
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN false;
END;
$$;
$definition$;
    IF old_proc.oid IS NOT NULL THEN
      FOREACH option_text IN ARRAY coalesce(old_proc.proconfig,'{}'::text[]) LOOP
        option_name := split_part(option_text,'=',1);
        IF option_name <> 'search_path' THEN
          EXECUTE format('ALTER FUNCTION public.is_gameplay_checkpoint(jsonb) SET %I TO %L',option_name,
            substr(option_text,length(option_name)+2));
        END IF;
      END LOOP;
      EXECUTE format('ALTER FUNCTION public.is_gameplay_checkpoint(jsonb) COST %s',old_proc.procost);
    END IF;
  END IF;
END;
$install$;

-- Final definition from 20261202131429_checkpoint_storage_envelope.sql
-- Skip identical routines; replacement retains owner/ACL/dependents and restores unrelated SET options/cost.
DO $install$
DECLARE old_proc pg_proc%ROWTYPE; option_text text; option_name text;
BEGIN
  SELECT * INTO old_proc FROM pg_proc WHERE oid=to_regprocedure('public.player_action_role(text)');
  IF old_proc.oid IS NOT NULL AND (
    coalesce(to_jsonb(old_proc.proargnames),'null'::jsonb) IS DISTINCT FROM '["p_kind"]'::jsonb
    OR pg_get_function_result(old_proc.oid) <> 'text' OR old_proc.prokind<>'f') THEN
    RAISE EXCEPTION 'Unexpected signature/argument names for public.player_action_role(text); inspect instead of dropping it.';
  END IF;
  IF old_proc.oid IS NULL OR NOT (
    md5(replace(old_proc.prosrc,chr(13),'')) = '55cf99e9f94604938ea57393a9c66621'
    AND (SELECT lanname FROM pg_language WHERE oid=old_proc.prolang) = 'sql'
    AND old_proc.provolatile = 'i'
    AND NOT old_proc.prosecdef AND NOT old_proc.proisstrict AND NOT old_proc.proleakproof
    AND NOT old_proc.proretset AND old_proc.proparallel='u'
    AND pg_get_expr(old_proc.proargdefaults,0) IS NOT DISTINCT FROM NULL
    AND 'search_path=""'=ANY(coalesce(old_proc.proconfig,'{}'::text[]))
  ) THEN
    EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.player_action_role(p_kind text)
RETURNS text LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT CASE WHEN p_kind ~ '^([a-z][a-z0-9_]{0,63})-[a-z][a-z0-9_-]{0,63}$'
    AND split_part(p_kind,'-',1) NOT IN ('__proto__','constructor','prototype')
    THEN split_part(p_kind,'-',1) END;
$$;
$definition$;
    IF old_proc.oid IS NOT NULL THEN
      FOREACH option_text IN ARRAY coalesce(old_proc.proconfig,'{}'::text[]) LOOP
        option_name := split_part(option_text,'=',1);
        IF option_name <> 'search_path' THEN
          EXECUTE format('ALTER FUNCTION public.player_action_role(text) SET %I TO %L',option_name,
            substr(option_text,length(option_name)+2));
        END IF;
      END LOOP;
      EXECUTE format('ALTER FUNCTION public.player_action_role(text) COST %s',old_proc.procost);
    END IF;
  END IF;
END;
$install$;

-- Final definition from 20261202131429_checkpoint_storage_envelope.sql
-- Skip identical routines; replacement retains owner/ACL/dependents and restores unrelated SET options/cost.
DO $install$
DECLARE old_proc pg_proc%ROWTYPE; option_text text; option_name text;
BEGIN
  SELECT * INTO old_proc FROM pg_proc WHERE oid=to_regprocedure('public.submit_room_player_action(uuid,jsonb)');
  IF old_proc.oid IS NOT NULL AND (
    coalesce(to_jsonb(old_proc.proargnames),'null'::jsonb) IS DISTINCT FROM '["p_room_id", "p_request"]'::jsonb
    OR pg_get_function_result(old_proc.oid) <> 'jsonb' OR old_proc.prokind<>'f') THEN
    RAISE EXCEPTION 'Unexpected signature/argument names for public.submit_room_player_action(uuid,jsonb); inspect instead of dropping it.';
  END IF;
  IF old_proc.oid IS NULL OR NOT (
    md5(replace(old_proc.prosrc,chr(13),'')) = '9a7430f4951330ede0cafd9300f10831'
    AND (SELECT lanname FROM pg_language WHERE oid=old_proc.prolang) = 'plpgsql'
    AND old_proc.provolatile = 'v'
    AND NOT old_proc.prosecdef AND NOT old_proc.proisstrict AND NOT old_proc.proleakproof
    AND NOT old_proc.proretset AND old_proc.proparallel='u'
    AND pg_get_expr(old_proc.proargdefaults,0) IS NOT DISTINCT FROM NULL
    AND 'search_path=""'=ANY(coalesce(old_proc.proconfig,'{}'::text[]))
  ) THEN
    EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.submit_room_player_action(p_room_id uuid, p_request jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_state jsonb;
  v_id text := p_request->>'id';
  v_kind text := p_request->>'kind';
  v_actor text := p_request->>'actorPlayerId';
  v_target text := p_request->>'targetPlayerId';
  v_requests jsonb;
BEGIN
  IF jsonb_typeof(p_request) IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_request->'id') IS DISTINCT FROM 'string'
    OR length(btrim(v_id)) < 1 OR length(v_id) > 300
    OR public.player_action_role(v_kind) IS NULL
    OR jsonb_typeof(p_request->'actorPlayerId') IS DISTINCT FROM 'string'
    OR jsonb_typeof(p_request->'targetPlayerId') IS DISTINCT FROM 'string' THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_REQUEST';
  END IF;

  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{"version":1,"requests":[],"powerUses":{}}'::jsonb)
    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;
  IF v_state->'version' IS DISTINCT FROM '1'::jsonb
    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'
    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'
    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN
    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND id::text = v_actor) THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_ACTOR';
  END IF;
  IF v_kind = 't09-resurrect' THEN
    IF v_target !~ '^[a-z]{1,2}[0-9]{2}b?$' THEN RAISE EXCEPTION 'PLAYER_ACTION_INVALID_TARGET'; END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND id::text = v_target) THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_TARGET';
  END IF;

  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_state->'resolutions') AS r(entry) WHERE entry->>'requestId' = v_id) THEN
    RETURN jsonb_build_object('status', 'already-resolved', 'state', v_state);
  END IF;
  v_requests := v_state->'requests';
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_requests) AS r(entry)
      WHERE entry->>'id' = v_id OR (entry->>'actorPlayerId' = v_actor AND entry->>'kind' = v_kind)) THEN
    RETURN jsonb_build_object('status', 'already-pending', 'state', v_state);
  END IF;
  IF jsonb_array_length(v_requests) >= 200 THEN RAISE EXCEPTION 'PLAYER_ACTION_TOO_MANY_REQUESTS'; END IF;

  v_requests := v_requests || jsonb_build_array(jsonb_build_object('id', v_id, 'kind', v_kind,
    'actorPlayerId', v_actor, 'targetPlayerId', v_target,
    'requestedAt', floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint));
  v_state := v_state || jsonb_build_object('requests', v_requests,
    'revision', coalesce((v_state->>'revision')::bigint, 0) + 1);
  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;
  RETURN jsonb_build_object('status', 'submitted', 'state', v_state);
END;
$$;
$definition$;
    IF old_proc.oid IS NOT NULL THEN
      FOREACH option_text IN ARRAY coalesce(old_proc.proconfig,'{}'::text[]) LOOP
        option_name := split_part(option_text,'=',1);
        IF option_name <> 'search_path' THEN
          EXECUTE format('ALTER FUNCTION public.submit_room_player_action(uuid,jsonb) SET %I TO %L',option_name,
            substr(option_text,length(option_name)+2));
        END IF;
      END LOOP;
      EXECUTE format('ALTER FUNCTION public.submit_room_player_action(uuid,jsonb) COST %s',old_proc.procost);
    END IF;
  END IF;
END;
$install$;

-- Final definition from 20261202131429_checkpoint_storage_envelope.sql
-- Skip identical routines; replacement retains owner/ACL/dependents and restores unrelated SET options/cost.
DO $install$
DECLARE old_proc pg_proc%ROWTYPE; option_text text; option_name text;
BEGIN
  SELECT * INTO old_proc FROM pg_proc WHERE oid=to_regprocedure('public.resolve_room_player_action(uuid,text,text,boolean,integer)');
  IF old_proc.oid IS NOT NULL AND (
    coalesce(to_jsonb(old_proc.proargnames),'null'::jsonb) IS DISTINCT FROM '["p_room_id", "p_request_id", "p_mutation_id", "p_accepted", "p_power_uses"]'::jsonb
    OR pg_get_function_result(old_proc.oid) <> 'jsonb' OR old_proc.prokind<>'f') THEN
    RAISE EXCEPTION 'Unexpected signature/argument names for public.resolve_room_player_action(uuid,text,text,boolean,integer); inspect instead of dropping it.';
  END IF;
  IF old_proc.oid IS NULL OR NOT (
    md5(replace(old_proc.prosrc,chr(13),'')) = '0cf1a8773afe5b0f02cfca3413a3d3be'
    AND (SELECT lanname FROM pg_language WHERE oid=old_proc.prolang) = 'plpgsql'
    AND old_proc.provolatile = 'v'
    AND NOT old_proc.prosecdef AND NOT old_proc.proisstrict AND NOT old_proc.proleakproof
    AND NOT old_proc.proretset AND old_proc.proparallel='u'
    AND pg_get_expr(old_proc.proargdefaults,0) IS NOT DISTINCT FROM 'NULL::integer'
    AND 'search_path=""'=ANY(coalesce(old_proc.proconfig,'{}'::text[]))
  ) THEN
    EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.resolve_room_player_action(
  p_room_id uuid,
  p_request_id text,
  p_mutation_id text,
  p_accepted boolean,
  p_power_uses integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_state jsonb;
  v_request jsonb;
  v_resolutions jsonb;
  v_resolution jsonb;
  v_role text;
  v_actor text;
  v_power_uses jsonb;
  v_requests jsonb;
BEGIN
  IF p_request_id IS NULL OR length(btrim(p_request_id)) < 1 OR length(p_request_id) > 300
    OR p_mutation_id IS NULL OR length(btrim(p_mutation_id)) < 1 OR length(p_mutation_id) > 300
    OR p_accepted IS NULL OR (p_power_uses IS NOT NULL AND (NOT p_accepted OR p_power_uses < 0)) THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_RESOLUTION';
  END IF;

  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{"version":1,"requests":[],"powerUses":{}}'::jsonb)
    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;
  IF v_state->'version' IS DISTINCT FROM '1'::jsonb
    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'
    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'
    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN
    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';
  END IF;

  v_resolutions := coalesce(v_state->'resolutions', '[]'::jsonb);
  SELECT entry INTO v_resolution FROM jsonb_array_elements(v_resolutions) AS r(entry)
    WHERE entry->>'requestId' = p_request_id LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('status', 'already-resolved', 'state', v_state, 'resolution', v_resolution);
  END IF;

  SELECT entry INTO v_request FROM jsonb_array_elements(v_state->'requests') AS r(entry)
    WHERE entry->>'id' = p_request_id LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'missing', 'state', v_state); END IF;
  v_role := public.player_action_role(v_request->>'kind');
  v_actor := v_request->>'actorPlayerId';
  IF v_role IS NULL OR v_actor IS NULL THEN RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED'; END IF;

  v_resolution := jsonb_build_object('requestId', p_request_id, 'mutationId', p_mutation_id, 'accepted', p_accepted);
  v_power_uses := v_state->'powerUses';
  IF p_power_uses IS NOT NULL THEN
    v_resolution := v_resolution || jsonb_build_object('uses', p_power_uses);
    v_power_uses := jsonb_set(v_power_uses, ARRAY[v_role],
      coalesce(v_power_uses->v_role, '{}'::jsonb) || jsonb_build_object(v_actor, p_power_uses));
  END IF;
  v_resolutions := v_resolutions || jsonb_build_array(v_resolution);
  -- Bound the acknowledgement history included in each room update.
  WHILE jsonb_array_length(v_resolutions) > 32 LOOP v_resolutions := v_resolutions - 0; END LOOP;
  SELECT coalesce(jsonb_agg(entry ORDER BY position), '[]'::jsonb) INTO v_requests
    FROM jsonb_array_elements(v_state->'requests') WITH ORDINALITY AS r(entry, position)
    WHERE entry->>'id' IS DISTINCT FROM p_request_id;
  v_state := v_state || jsonb_build_object('requests', v_requests, 'powerUses', v_power_uses,
    'resolutions', v_resolutions, 'revision', coalesce((v_state->>'revision')::bigint, 0) + 1);
  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;
  RETURN jsonb_build_object('status', 'resolved', 'state', v_state, 'resolution', v_resolution);
END;
$$;
$definition$;
    IF old_proc.oid IS NOT NULL THEN
      FOREACH option_text IN ARRAY coalesce(old_proc.proconfig,'{}'::text[]) LOOP
        option_name := split_part(option_text,'=',1);
        IF option_name <> 'search_path' THEN
          EXECUTE format('ALTER FUNCTION public.resolve_room_player_action(uuid,text,text,boolean,integer) SET %I TO %L',option_name,
            substr(option_text,length(option_name)+2));
        END IF;
      END LOOP;
      EXECUTE format('ALTER FUNCTION public.resolve_room_player_action(uuid,text,text,boolean,integer) COST %s',old_proc.procost);
    END IF;
  END IF;
END;
$install$;

-- Final definition from 20261202131429_checkpoint_storage_envelope.sql
-- Skip identical routines; replacement retains owner/ACL/dependents and restores unrelated SET options/cost.
DO $install$
DECLARE old_proc pg_proc%ROWTYPE; option_text text; option_name text;
BEGIN
  SELECT * INTO old_proc FROM pg_proc WHERE oid=to_regprocedure('public.sync_room_player_actions(uuid,bigint,text[],jsonb)');
  IF old_proc.oid IS NOT NULL AND (
    coalesce(to_jsonb(old_proc.proargnames),'null'::jsonb) IS DISTINCT FROM '["p_room_id", "p_expected_revision", "p_remove_request_ids", "p_power_uses"]'::jsonb
    OR pg_get_function_result(old_proc.oid) <> 'jsonb' OR old_proc.prokind<>'f') THEN
    RAISE EXCEPTION 'Unexpected signature/argument names for public.sync_room_player_actions(uuid,bigint,text[],jsonb); inspect instead of dropping it.';
  END IF;
  IF old_proc.oid IS NULL OR NOT (
    md5(replace(old_proc.prosrc,chr(13),'')) = 'd39a65c8fe33c9732bab1f38bbc2ccb5'
    AND (SELECT lanname FROM pg_language WHERE oid=old_proc.prolang) = 'plpgsql'
    AND old_proc.provolatile = 'v'
    AND NOT old_proc.prosecdef AND NOT old_proc.proisstrict AND NOT old_proc.proleakproof
    AND NOT old_proc.proretset AND old_proc.proparallel='u'
    AND pg_get_expr(old_proc.proargdefaults,0) IS NOT DISTINCT FROM 'NULL::text[], NULL::jsonb'
    AND 'search_path=""'=ANY(coalesce(old_proc.proconfig,'{}'::text[]))
  ) THEN
    EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.sync_room_player_actions(
  p_room_id uuid,
  p_expected_revision bigint,
  p_remove_request_ids text[] DEFAULT NULL,
  p_power_uses jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_state jsonb;
  v_revision bigint;
  v_requests jsonb;
  v_power_uses jsonb;
  v_role text;
  v_uses_by_player jsonb;
BEGIN
  IF p_expected_revision IS NULL OR p_expected_revision < 0
    OR EXISTS (SELECT 1 FROM unnest(p_remove_request_ids) AS r(id) WHERE id IS NULL OR length(btrim(id)) < 1 OR length(id) > 300)
    OR (p_power_uses IS NOT NULL AND jsonb_typeof(p_power_uses) IS DISTINCT FROM 'object') THEN
    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';
  END IF;
  FOR v_role, v_uses_by_player IN SELECT key, value FROM jsonb_each(p_power_uses) LOOP
    IF v_role !~ '^[a-z][a-z0-9_]{0,63}$' OR v_role IN ('__proto__','constructor','prototype') OR jsonb_typeof(v_uses_by_player) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_each(v_uses_by_player) AS use_count
        WHERE jsonb_typeof(use_count.value) IS DISTINCT FROM 'number'
          OR use_count.value::numeric NOT BETWEEN 0 AND 2147483647
          OR trunc(use_count.value::numeric) <> use_count.value::numeric) THEN
      RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';
    END IF;
  END LOOP;

  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{"version":1,"requests":[],"powerUses":{}}'::jsonb)
    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;
  IF v_state->'version' IS DISTINCT FROM '1'::jsonb
    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'
    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'
    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN
    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';
  END IF;

  v_revision := coalesce((v_state->>'revision')::bigint, 0);
  IF v_revision <> p_expected_revision THEN RETURN jsonb_build_object('status', 'stale', 'state', v_state); END IF;
  SELECT coalesce(jsonb_agg(entry ORDER BY position), '[]'::jsonb) INTO v_requests
    FROM jsonb_array_elements(v_state->'requests') WITH ORDINALITY AS r(entry, position)
    WHERE NOT coalesce(entry->>'id' = ANY (p_remove_request_ids), false);
  v_power_uses := (v_state->'powerUses') || coalesce(p_power_uses, '{}'::jsonb);
  IF v_requests = v_state->'requests' AND v_power_uses = v_state->'powerUses' THEN
    RETURN jsonb_build_object('status', 'unchanged', 'state', v_state);
  END IF;
  v_state := v_state || jsonb_build_object('requests', v_requests, 'powerUses', v_power_uses, 'revision', v_revision + 1);
  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;
  RETURN jsonb_build_object('status', 'synced', 'state', v_state);
END;
$$;
$definition$;
    IF old_proc.oid IS NOT NULL THEN
      FOREACH option_text IN ARRAY coalesce(old_proc.proconfig,'{}'::text[]) LOOP
        option_name := split_part(option_text,'=',1);
        IF option_name <> 'search_path' THEN
          EXECUTE format('ALTER FUNCTION public.sync_room_player_actions(uuid,bigint,text[],jsonb) SET %I TO %L',option_name,
            substr(option_text,length(option_name)+2));
        END IF;
      END LOOP;
      EXECUTE format('ALTER FUNCTION public.sync_room_player_actions(uuid,bigint,text[],jsonb) COST %s',old_proc.procost);
    END IF;
  END IF;
END;
$install$;

-- Final definition from 20261130172440_durable_gm_checkpoint.sql
-- Skip identical routines; replacement retains owner/ACL/dependents and restores unrelated SET options/cost.
DO $install$
DECLARE old_proc pg_proc%ROWTYPE; option_text text; option_name text;
BEGIN
  SELECT * INTO old_proc FROM pg_proc WHERE oid=to_regprocedure('public.read_gm_checkpoint(uuid)');
  IF old_proc.oid IS NOT NULL AND (
    coalesce(to_jsonb(old_proc.proargnames),'null'::jsonb) IS DISTINCT FROM '["p_room_id"]'::jsonb
    OR pg_get_function_result(old_proc.oid) <> 'jsonb' OR old_proc.prokind<>'f') THEN
    RAISE EXCEPTION 'Unexpected signature/argument names for public.read_gm_checkpoint(uuid); inspect instead of dropping it.';
  END IF;
  IF old_proc.oid IS NULL OR NOT (
    md5(replace(old_proc.prosrc,chr(13),'')) = '133548483f21e8d6ed240121058c1135'
    AND (SELECT lanname FROM pg_language WHERE oid=old_proc.prolang) = 'sql'
    AND old_proc.provolatile = 's'
    AND NOT old_proc.prosecdef AND NOT old_proc.proisstrict AND NOT old_proc.proleakproof
    AND NOT old_proc.proretset AND old_proc.proparallel='u'
    AND pg_get_expr(old_proc.proargdefaults,0) IS NOT DISTINCT FROM NULL
    AND 'search_path=""'=ANY(coalesce(old_proc.proconfig,'{}'::text[]))
  ) THEN
    EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.read_gm_checkpoint(p_room_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'revision', coalesce(c.revision, 0),
    'commandId', c.command_id,
    'checkpoint', c.checkpoint,
    'phaseState', r.phase_state,
    'timerState', r.timer_state,
    'timerDefaults', r.timer_defaults,
    'playerActionState', r.player_action_state
  )
  FROM public.rooms AS r
  LEFT JOIN public.gm_checkpoints AS c ON c.room_id = r.id
  WHERE r.id = p_room_id
$$;
$definition$;
    IF old_proc.oid IS NOT NULL THEN
      FOREACH option_text IN ARRAY coalesce(old_proc.proconfig,'{}'::text[]) LOOP
        option_name := split_part(option_text,'=',1);
        IF option_name <> 'search_path' THEN
          EXECUTE format('ALTER FUNCTION public.read_gm_checkpoint(uuid) SET %I TO %L',option_name,
            substr(option_text,length(option_name)+2));
        END IF;
      END LOOP;
      EXECUTE format('ALTER FUNCTION public.read_gm_checkpoint(uuid) COST %s',old_proc.procost);
    END IF;
  END IF;
END;
$install$;

-- Final definition from 20261201225920_gameplay_action_identity.sql
-- Skip identical routines; replacement retains owner/ACL/dependents and restores unrelated SET options/cost.
DO $install$
DECLARE old_proc pg_proc%ROWTYPE; option_text text; option_name text;
BEGIN
  SELECT * INTO old_proc FROM pg_proc WHERE oid=to_regprocedure('public.commit_gm_checkpoint(uuid,jsonb)');
  IF old_proc.oid IS NOT NULL AND (
    coalesce(to_jsonb(old_proc.proargnames),'null'::jsonb) IS DISTINCT FROM '["p_room_id", "p_command"]'::jsonb
    OR pg_get_function_result(old_proc.oid) <> 'jsonb' OR old_proc.prokind<>'f') THEN
    RAISE EXCEPTION 'Unexpected signature/argument names for public.commit_gm_checkpoint(uuid,jsonb); inspect instead of dropping it.';
  END IF;
  IF old_proc.oid IS NULL OR NOT (
    md5(replace(old_proc.prosrc,chr(13),'')) = 'c6377dcadc19d4d546b03b3cfb121826'
    AND (SELECT lanname FROM pg_language WHERE oid=old_proc.prolang) = 'plpgsql'
    AND old_proc.provolatile = 'v'
    AND NOT old_proc.prosecdef AND NOT old_proc.proisstrict AND NOT old_proc.proleakproof
    AND NOT old_proc.proretset AND old_proc.proparallel='u'
    AND pg_get_expr(old_proc.proargdefaults,0) IS NOT DISTINCT FROM NULL
    AND 'search_path=""'=ANY(coalesce(old_proc.proconfig,'{}'::text[]))
  ) THEN
    EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.commit_gm_checkpoint(p_room_id uuid, p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
  v_saved public.gm_checkpoints%ROWTYPE;
  v_revision bigint;
  v_expected bigint;
  v_command_id text := p_command->>'id';
  v_checkpoint jsonb := p_command->'checkpoint';
  v_phase jsonb := p_command->'phase';
  v_action jsonb := p_command->'decision';
  v_players jsonb := coalesce(p_command->'players', '[]'::jsonb);
  v_patch jsonb;
  v_player_id uuid;
  v_action_result jsonb;
  v_timer_result jsonb;
  v_status text := p_command->>'roomStatus';
  v_game_over jsonb := p_command->'gameOver';
BEGIN
  IF jsonb_typeof(p_command) IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_command->'id') IS DISTINCT FROM 'string'
    OR length(btrim(v_command_id)) NOT BETWEEN 1 AND 100
    OR jsonb_typeof(p_command->'expectedRevision') IS DISTINCT FROM 'number'
    OR (p_command->>'expectedRevision') !~ '^[0-9]{1,16}$'
    OR jsonb_typeof(v_checkpoint) IS DISTINCT FROM 'object'
    OR NOT public.is_gameplay_checkpoint(v_checkpoint)
    OR jsonb_typeof(v_checkpoint->'state') IS DISTINCT FROM 'object'
    OR octet_length(v_checkpoint::text) > 750000
    OR jsonb_typeof(v_players) IS DISTINCT FROM 'array'
    OR (v_status IS NOT NULL AND v_status NOT IN ('playing', 'lobby', 'finished'))
    OR (v_game_over IS NOT NULL AND (v_status IS DISTINCT FROM 'finished'
      OR jsonb_typeof(v_game_over) IS DISTINCT FROM 'object')) THEN
    RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_COMMAND';
  END IF;
  IF jsonb_array_length(v_players) > 100 THEN RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ROSTER'; END IF;
  v_expected := (p_command->>'expectedRevision')::bigint;

  -- Use the same first lock as the timer and queue RPCs.
  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'GM_CHECKPOINT_ROOM_NOT_FOUND'; END IF;
  SELECT * INTO v_saved FROM public.gm_checkpoints WHERE room_id = p_room_id;
  v_revision := coalesce(v_saved.revision, 0);
  IF v_saved.command_id = v_command_id THEN
    RETURN jsonb_build_object('status', 'duplicate', 'revision', v_revision, 'commandId', v_command_id,
      'phaseState', v_room.phase_state, 'timerState', v_room.timer_state, 'timerDefaults', v_room.timer_defaults,
      'playerActionState', v_room.player_action_state);
  END IF;
  IF v_revision <> v_expected THEN
    RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);
  END IF;

  IF v_phase IS NOT NULL THEN
    IF jsonb_typeof(v_phase) IS DISTINCT FROM 'object'
      OR jsonb_typeof(v_phase->'expectedTimerRevision') IS DISTINCT FROM 'number'
      OR (v_phase->>'expectedTimerRevision') !~ '^[0-9]{1,16}$'
      OR jsonb_typeof(v_phase->'number') IS DISTINCT FROM 'number'
      OR (v_phase->>'number') !~ '^[0-9]{1,6}$'
      OR jsonb_typeof(v_phase->'beginnerMode') IS DISTINCT FROM 'boolean' THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_PHASE';
    END IF;
    IF coalesce((v_room.timer_state->>'revision')::bigint, 0) <> (v_phase->>'expectedTimerRevision')::bigint THEN
      RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);
    END IF;
  END IF;

  IF v_action IS NOT NULL THEN
    IF jsonb_typeof(v_action) IS DISTINCT FROM 'object'
      OR jsonb_typeof(v_action->'requestId') IS DISTINCT FROM 'string'
      OR jsonb_typeof(v_action->'accepted') IS DISTINCT FROM 'boolean'
      OR (v_action ? 'uses' AND (jsonb_typeof(v_action->'uses') IS DISTINCT FROM 'number'
        OR (v_action->>'uses') !~ '^[0-9]{1,9}$')) THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_DECISION';
    END IF;
    v_action_result := public.resolve_room_player_action(p_room_id, v_action->>'requestId',
      v_command_id, (v_action->>'accepted')::boolean, (v_action->>'uses')::integer);
    IF v_action_result->>'status' <> 'resolved' THEN
      RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);
    END IF;
  END IF;

  FOR v_patch IN SELECT value FROM jsonb_array_elements(v_players) LOOP
    IF jsonb_typeof(v_patch) IS DISTINCT FROM 'object' OR jsonb_typeof(v_patch->'id') IS DISTINCT FROM 'string'
      OR v_patch - ARRAY['id', 'is_alive', 'character', 'traveller_state'] <> '{}'::jsonb
      OR NOT (v_patch ? 'is_alive' OR v_patch ? 'character' OR v_patch ? 'traveller_state')
      OR (v_patch ? 'traveller_state' AND (
        jsonb_typeof(v_patch->'traveller_state') IS DISTINCT FROM 'string'
        OR v_patch->>'traveller_state' NOT IN ('placed', 'exiled')))
      OR (v_patch ? 'is_alive' AND jsonb_typeof(v_patch->'is_alive') IS DISTINCT FROM 'boolean')
      OR (v_patch ? 'character' AND jsonb_typeof(v_patch->'character') NOT IN ('string', 'null'))
      OR length(v_patch->>'character') > 4096 THEN
      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_PLAYER';
    END IF;
    v_player_id := (v_patch->>'id')::uuid;
    UPDATE public.players SET
      is_alive = CASE WHEN v_patch ? 'is_alive' THEN (v_patch->>'is_alive')::boolean ELSE is_alive END,
      character = CASE WHEN v_patch ? 'character' THEN v_patch->>'character' ELSE character END,
      traveller_state = CASE WHEN v_patch ? 'traveller_state' THEN v_patch->>'traveller_state' ELSE traveller_state END
    WHERE id = v_player_id AND room_id = p_room_id AND (NOT v_patch ? 'traveller_state' OR is_traveller);
    IF NOT FOUND THEN RAISE EXCEPTION 'GM_CHECKPOINT_PLAYER_NOT_FOUND'; END IF;
  END LOOP;

  IF v_phase IS NOT NULL THEN
    v_timer_result := public.transition_room_timer(p_room_id, 'set_phase',
      (v_phase->>'expectedTimerRevision')::bigint, v_command_id, v_phase->>'phase',
      (v_phase->>'number')::integer, (v_phase->>'beginnerMode')::boolean, NULL);
  END IF;
  IF v_status = 'lobby' THEN
    UPDATE public.players SET character = NULL, is_alive = true, is_ready = false,
      is_traveller = false, traveller_state = NULL, traveller_role = NULL, traveller_alignment = NULL,
      last_seen_at = now() WHERE room_id = p_room_id;
    UPDATE public.rooms SET status = v_status, phase_state = NULL, timer_state = NULL,
      player_action_state = NULL, game_over_state = NULL WHERE id = p_room_id;
  ELSIF v_status IS NOT NULL THEN
    UPDATE public.rooms SET status = v_status, game_over_state = coalesce(v_game_over, game_over_state)
    WHERE id = p_room_id;
  END IF;

  INSERT INTO public.gm_checkpoints(room_id, revision, command_id, checkpoint)
  VALUES (p_room_id, v_expected + 1, v_command_id, v_checkpoint)
  ON CONFLICT (room_id) DO UPDATE SET revision = excluded.revision, command_id = excluded.command_id,
    checkpoint = excluded.checkpoint;
  RETURN jsonb_build_object('status', 'saved', 'revision', v_expected + 1, 'commandId', v_command_id)
    || CASE WHEN v_timer_result IS NULL THEN '{}'::jsonb ELSE v_timer_result - 'changed' - 'serverNowMs' END
    || CASE WHEN v_action_result IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('playerActionState', v_action_result->'state') END;
END;
$$;
$definition$;
    IF old_proc.oid IS NOT NULL THEN
      FOREACH option_text IN ARRAY coalesce(old_proc.proconfig,'{}'::text[]) LOOP
        option_name := split_part(option_text,'=',1);
        IF option_name <> 'search_path' THEN
          EXECUTE format('ALTER FUNCTION public.commit_gm_checkpoint(uuid,jsonb) SET %I TO %L',option_name,
            substr(option_text,length(option_name)+2));
        END IF;
      END LOOP;
      EXECUTE format('ALTER FUNCTION public.commit_gm_checkpoint(uuid,jsonb) COST %s',old_proc.procost);
    END IF;
  END IF;
END;
$install$;

-- Final repository grants, including grants inherited from earlier migrations.
-- Keep unrelated explicit grantees. Timer routines retain their source PUBLIC default.
GRANT EXECUTE ON FUNCTION public.get_server_time() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_room_timer(uuid,text,bigint,text,text,integer,boolean,integer) TO anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_checkpoint_json(jsonb,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_checkpoint_json(jsonb,integer) TO anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.is_gameplay_checkpoint(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_gameplay_checkpoint(jsonb) TO anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.player_action_role(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.player_action_role(text) TO anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.submit_room_player_action(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_room_player_action(uuid,jsonb) TO anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.resolve_room_player_action(uuid,text,text,boolean,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_room_player_action(uuid,text,text,boolean,integer) TO anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.sync_room_player_actions(uuid,bigint,text[],jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_room_player_actions(uuid,bigint,text[],jsonb) TO anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.read_gm_checkpoint(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_gm_checkpoint(uuid) TO anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.commit_gm_checkpoint(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.commit_gm_checkpoint(uuid,jsonb) TO anon, authenticated, service_role;

-- Replace only the app-owned checkpoint envelope constraint, and only if needed.
-- NOT VALID matches the final migration: old rows are retained; every new/updated row is checked.
DO $checkpoint_constraint$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.gm_checkpoints'::regclass
      AND conname='gm_checkpoints_checkpoint_check' AND contype='c'
      AND pg_get_expr(conbin,conrelid) IN ('is_gameplay_checkpoint(checkpoint)','public.is_gameplay_checkpoint(checkpoint)')) THEN
    ALTER TABLE public.gm_checkpoints DROP CONSTRAINT IF EXISTS gm_checkpoints_checkpoint_check;
    ALTER TABLE public.gm_checkpoints ADD CONSTRAINT gm_checkpoints_checkpoint_check
      CHECK (public.is_gameplay_checkpoint(checkpoint)) NOT VALID;
  END IF;
END;
$checkpoint_constraint$;

-- No CASCADE: custom dependants cause rollback instead of being removed.
DROP FUNCTION IF EXISTS public.is_death_ledger(jsonb,jsonb,text);
DROP FUNCTION IF EXISTS public.is_death_value(jsonb,text);
DROP FUNCTION IF EXISTS public.is_current_attack_ledger(jsonb);

-- Reload PostgREST's RPC schema cache after this transaction commits.
NOTIFY pgrst, 'reload schema';
COMMIT;
