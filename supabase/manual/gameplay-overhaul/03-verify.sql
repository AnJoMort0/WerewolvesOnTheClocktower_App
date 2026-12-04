-- Table DML checks cover anon/authenticated application callers only.
-- service_role maintenance table privileges are optional and are preserved.
-- Manual hosted gameplay-overhaul upgrade pack, reviewed 2026-12-04.
-- See docs/hosted-gameplay-upgrade.md. Run in the intended project's SQL Editor as postgres.
-- Does NOT replay initial_schema.sql or modify Supabase migration history.
-- No room/player/checkpoint data is deleted or converted. No infrastructure objects are replaced.
-- READ ONLY. All rows must report PASS. No mutating RPCs, fixtures or game-row reads.
BEGIN READ ONLY;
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
),
function_checks AS (
  SELECT 'routine ' || e.signature AS check_name, coalesce((p.oid IS NOT NULL
    AND md5(replace(p.prosrc, chr(13), '')) = e.body_md5
    AND coalesce(to_jsonb(p.proargnames), 'null'::jsonb) = e.argnames_json::jsonb
    AND pg_get_function_result(p.oid) = e.result_type
    AND l.lanname = e.language AND p.provolatile::text = e.volatility
    AND NOT p.prosecdef AND NOT p.proisstrict AND NOT p.proleakproof
    AND NOT p.proretset AND p.prokind = 'f' AND p.proparallel = 'u'
    AND pg_get_expr(p.proargdefaults, 0) IS NOT DISTINCT FROM e.defaults
    AND 'search_path=""' = ANY(coalesce(p.proconfig, '{}'::text[]))),false) AS ok
  FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(e.signature)
  LEFT JOIN pg_language l ON l.oid=p.prolang
),
grant_checks AS (
  SELECT 'execute ' || r.role || ' ' || e.signature AS check_name,
    coalesce(has_function_privilege(r.role,to_regprocedure(e.signature),'EXECUTE'),false) AS ok
  FROM expected e CROSS JOIN (VALUES ('anon'),('authenticated'),('service_role')) r(role)
  WHERE e.name NOT IN ('get_server_time','transition_room_timer') OR r.role<>'service_role'
),
checks AS (
  SELECT * FROM function_checks UNION ALL SELECT * FROM grant_checks
  UNION ALL SELECT 'no unexpected RPC overloads', NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN (SELECT name FROM expected)
      AND NOT EXISTS (SELECT 1 FROM expected e WHERE p.oid=to_regprocedure(e.signature)))
  UNION ALL SELECT 'baseline column types', NOT EXISTS (
    SELECT 1 FROM (VALUES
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
    WHERE a.attname IS NULL OR format_type(a.atttypid,a.atttypmod)<>e.typ)
  UNION ALL SELECT 'no PUBLIC execute on restricted routines', NOT EXISTS (
    SELECT 1 FROM expected e JOIN pg_proc p ON p.oid=to_regprocedure(e.signature)
    CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
    WHERE e.name NOT IN ('get_server_time','transition_room_timer') AND a.grantee=0 AND a.privilege_type='EXECUTE')
  UNION ALL SELECT 'RLS enabled on all three app tables', count(*)=3 AND bool_and(relrowsecurity)
    FROM pg_class WHERE oid IN (to_regclass('public.rooms'),to_regclass('public.players'),to_regclass('public.gm_checkpoints'))
  UNION ALL SELECT 'minimum table and schema privileges', bool_and(
    has_schema_privilege(r.role,'public','USAGE') AND has_table_privilege(r.role,t.oid,'SELECT')
    AND has_table_privilege(r.role,t.oid,'INSERT') AND has_table_privilege(r.role,t.oid,'UPDATE')
    AND (t.name<>'players' OR has_table_privilege(r.role,t.oid,'DELETE')))
    FROM (VALUES ('rooms',to_regclass('public.rooms')),('players',to_regclass('public.players')),
      ('gm_checkpoints',to_regclass('public.gm_checkpoints'))) t(name,oid)
    CROSS JOIN (VALUES ('anon'),('authenticated')) r(role)
  UNION ALL SELECT 'checkpoint envelope constraint (NOT VALID is permitted)', EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.gm_checkpoints')
      AND conname='gm_checkpoints_checkpoint_check' AND contype='c'
      AND pg_get_expr(conbin,conrelid) IN ('is_gameplay_checkpoint(checkpoint)','public.is_gameplay_checkpoint(checkpoint)'))
  UNION ALL SELECT 'checkpoint primary key and cascading room foreign key',
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.gm_checkpoints')
      AND contype='p' AND conkey=ARRAY[(SELECT attnum FROM pg_attribute
        WHERE attrelid=to_regclass('public.gm_checkpoints') AND attname='room_id')])
    AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.gm_checkpoints')
      AND contype='f' AND confrelid=to_regclass('public.rooms') AND confdeltype='c'
      AND conkey=ARRAY[(SELECT attnum FROM pg_attribute
        WHERE attrelid=to_regclass('public.gm_checkpoints') AND attname='room_id')]
      AND confkey=ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid=to_regclass('public.rooms') AND attname='id')])
  UNION ALL SELECT 'checkpoint trusted access policies', count(DISTINCT cmd)=3
    FROM pg_policies WHERE schemaname='public' AND tablename='gm_checkpoints'
      AND permissive='PERMISSIVE' AND roles @> ARRAY['anon','authenticated']::name[]
      AND ((cmd='SELECT' AND qual='true') OR (cmd='INSERT' AND with_check='true')
        OR (cmd='UPDATE' AND qual='true' AND with_check='true'))
  UNION ALL SELECT 'no Traveller role whitelist', NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.players') AND conname='players_traveller_role_check')
  UNION ALL SELECT 'no superseded validators', to_regprocedure('public.is_death_ledger(jsonb,jsonb,text)') IS NULL
    AND to_regprocedure('public.is_death_value(jsonb,text)') IS NULL
    AND to_regprocedure('public.is_current_attack_ledger(jsonb)') IS NULL
  UNION ALL SELECT 'Realtime includes rooms/players and excludes GM checkpoint',
    (SELECT count(*) FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public'
      AND tablename IN ('rooms','players'))=2
    AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime'
      AND schemaname='public' AND tablename='gm_checkpoints')
  UNION ALL SELECT 'baseline cleanup RPC exists and is callable',
    to_regprocedure('public.cleanup_old_rooms(interval)') IS NOT NULL
    AND has_function_privilege('anon',to_regprocedure('public.cleanup_old_rooms(interval)'),'EXECUTE')
    AND has_function_privilege('authenticated',to_regprocedure('public.cleanup_old_rooms(interval)'),'EXECUTE')
  UNION ALL SELECT 'checkpoint accepts app v11 and future storage versions',
    public.is_gameplay_checkpoint('{"version":11,"state":{}}')
    AND public.is_gameplay_checkpoint('{"version":9007199254740991,"state":{"futureRole":{"uses":4}}}')
  UNION ALL SELECT 'checkpoint rejects invalid envelopes, unsafe keys, size and depth',
    NOT public.is_gameplay_checkpoint('{"version":0,"state":{}}')
    AND NOT public.is_gameplay_checkpoint('{"version":11.5,"state":{}}')
    AND NOT public.is_gameplay_checkpoint('{"version":9007199254740992,"state":{}}')
    AND NOT public.is_gameplay_checkpoint('{"version":11,"state":{},"extra":true}')
    AND NOT public.is_gameplay_checkpoint('{"version":11,"state":[]}')
    AND NOT public.is_gameplay_checkpoint('{"version":11,"state":{"constructor":{}}}')
    AND NOT public.is_gameplay_checkpoint('{"version":11,"state":{"x":1e309}}')
    AND NOT public.is_gameplay_checkpoint(jsonb_build_object('version',11,'state',jsonb_build_object('x',repeat('x',750001))))
    AND NOT public.is_checkpoint_json('null',65)
  UNION ALL SELECT 'player actions use structural role-prefixed kinds',
    public.player_action_role('future_role-custom-power')='future_role'
    AND public.player_action_role('v10-assassinate')='v10'
    AND public.player_action_role('constructor-action') IS NULL
    AND public.player_action_role('unknown') IS NULL
)
SELECT check_name, CASE WHEN coalesce(ok,false) THEN 'PASS' ELSE 'FAIL' END AS result FROM checks
UNION ALL SELECT 'OVERALL', CASE WHEN bool_and(coalesce(ok,false)) THEN 'PASS' ELSE 'FAIL' END FROM checks
ORDER BY check_name;
ROLLBACK;
