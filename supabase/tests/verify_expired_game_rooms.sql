-- Read only. Does not invoke the deletion function.
SELECT client,
       coalesce(NOT p.prosecdef AND p.proconfig @> ARRAY['search_path=""']
         AND md5(replace(p.prosrc,chr(13),'')) = 'b6e9269c25743638bdee1fd6cbbb2618',false) AS expected_function,
       coalesce(has_function_privilege(client,p.oid,'EXECUTE'),false) AS rpc_access,
       has_table_privilege(client,'public.rooms','DELETE') AND EXISTS (
         SELECT FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rooms' AND cmd = 'DELETE'
           AND policyname = 'delete_expired_game_rooms' AND client = ANY(roles)
           AND qual LIKE '%wotct.expiry_request%' AND qual LIKE '%created_at%'
       ) AS policy_access
FROM unnest(ARRAY['anon','authenticated']) AS client
LEFT JOIN pg_proc p ON p.oid = to_regprocedure('public.delete_expired_game_rooms(uuid)');
