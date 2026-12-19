-- Read only. Both rows should show true in every check.
SELECT client,
       coalesce(NOT p.prosecdef AND p.proconfig @> ARRAY['search_path=""']
         AND md5(replace(p.prosrc,chr(13),'')) = '1cbbdbe0a3f167b55da00c062b5d9fd1',false) AS expected_function,
       coalesce(has_function_privilege(client,p.oid,'EXECUTE') AND
         has_function_privilege(client,to_regprocedure('public.commit_gm_checkpoint(uuid,jsonb)'),'EXECUTE'),false) AS rpc_access,
       (SELECT bool_and(has_table_privilege(client,relation,permission))
        FROM unnest(ARRAY['public.rooms','public.players','public.gm_checkpoints']) AS relation
        CROSS JOIN unnest(ARRAY['SELECT','UPDATE','INSERT']) AS permission) AS table_access
FROM unnest(ARRAY['anon','authenticated']) AS client
LEFT JOIN pg_proc p ON p.oid = to_regprocedure('public.reset_game_room(uuid,jsonb)');
