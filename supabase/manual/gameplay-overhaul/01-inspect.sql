-- Manual hosted gameplay-overhaul upgrade pack, reviewed 2026-12-04.
-- See docs/hosted-gameplay-upgrade.md. Run in the intended project's SQL Editor as postgres.
-- Does NOT replay initial_schema.sql or modify Supabase migration history.
-- No room/player/checkpoint data is deleted or converted. No infrastructure objects are replaced.
-- READ ONLY. Save the result before upgrading. It contains definitions, not game rows/tokens.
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
tables AS (
  SELECT c.oid, n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity,
    pg_get_userbyid(c.relowner) AS owner, c.relacl
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname IN ('rooms','players','gm_checkpoints')
),
routines AS (
  SELECT p.*, l.lanname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  JOIN pg_language l ON l.oid=p.prolang
  WHERE n.nspname='public' AND p.proname IN (SELECT name FROM expected UNION ALL
    SELECT unnest(ARRAY['cleanup_old_rooms','touch_room_activity','is_death_ledger','is_death_value','is_current_attack_ledger']))
)
SELECT jsonb_pretty(jsonb_build_object(
  'serverVersion', current_setting('server_version'),
  'database', current_database(),
  'schemaUsage', (SELECT jsonb_agg(jsonb_build_object('role',r,'publicUsage',has_schema_privilege(r,'public','USAGE')))
    FROM unnest(ARRAY['anon','authenticated','service_role']) r),
  'migrationHistoryTableExists', to_regclass('supabase_migrations.schema_migrations') IS NOT NULL,
  'tables', (SELECT jsonb_agg(to_jsonb(t) - 'oid') FROM tables t),
  'columns', (SELECT jsonb_agg(jsonb_build_object('table',t.relname,'column',a.attname,
    'type',format_type(a.atttypid,a.atttypmod),'notNull',a.attnotnull,
    'default',pg_get_expr(d.adbin,d.adrelid)) ORDER BY t.relname,a.attnum)
    FROM tables t JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum>0 AND NOT a.attisdropped
    LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum),
  'constraints', (SELECT jsonb_agg(jsonb_build_object('table',t.relname,'name',c.conname,
    'validated',c.convalidated,'definition',pg_get_constraintdef(c.oid,true)))
    FROM tables t JOIN pg_constraint c ON c.conrelid=t.oid),
  'indexes', (SELECT jsonb_agg(jsonb_build_object('table',tablename,'name',indexname,'definition',indexdef))
    FROM pg_indexes WHERE schemaname='public' AND tablename IN ('rooms','players','gm_checkpoints')),
  'policies', (SELECT jsonb_agg(to_jsonb(p)) FROM pg_policies p
    WHERE schemaname='public' AND tablename IN ('rooms','players','gm_checkpoints')),
  'tableGrants', (SELECT jsonb_agg(to_jsonb(g)) FROM information_schema.role_table_grants g
    WHERE table_schema='public' AND table_name IN ('rooms','players','gm_checkpoints')),
  'triggers', (SELECT jsonb_agg(jsonb_build_object('table',t.relname,'name',g.tgname,
    'enabled',g.tgenabled,'definition',pg_get_triggerdef(g.oid)))
    FROM tables t JOIN pg_trigger g ON g.tgrelid=t.oid AND NOT g.tgisinternal),
  'functions', (SELECT jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,
    'owner',pg_get_userbyid(p.proowner),'acl',p.proacl,'definition',pg_get_functiondef(p.oid),
    'bodyMd5',md5(replace(p.prosrc,chr(13),'')),'config',p.proconfig,'cost',p.procost)) FROM routines p),
  'finalFunctionMatches', (SELECT jsonb_agg(jsonb_build_object('signature',e.signature,'exists',p.oid IS NOT NULL,
    'matchesRepositoryFinal', coalesce((p.oid IS NOT NULL
    AND md5(replace(p.prosrc, chr(13), '')) = e.body_md5
    AND coalesce(to_jsonb(p.proargnames), 'null'::jsonb) = e.argnames_json::jsonb
    AND pg_get_function_result(p.oid) = e.result_type
    AND l.lanname = e.language AND p.provolatile::text = e.volatility
    AND NOT p.prosecdef AND NOT p.proisstrict AND NOT p.proleakproof
    AND NOT p.proretset AND p.prokind = 'f' AND p.proparallel = 'u'
    AND pg_get_expr(p.proargdefaults, 0) IS NOT DISTINCT FROM e.defaults
    AND 'search_path=""' = ANY(coalesce(p.proconfig, '{}'::text[]))),false)))
    FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(e.signature)
    LEFT JOIN pg_language l ON l.oid=p.prolang),
  'realtime', (SELECT jsonb_agg(to_jsonb(x)) FROM pg_publication_tables x
    WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename IN ('rooms','players','gm_checkpoints'))
)) AS inspection;
ROLLBACK;
