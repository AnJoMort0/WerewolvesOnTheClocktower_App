BEGIN READ ONLY;
SELECT role_name,
  to_regprocedure('public.set_room_display_roles(uuid,boolean,bigint,text)') IS NOT NULL AS function_exists,
  has_function_privilege(role_name, 'public.set_room_display_roles(uuid,boolean,bigint,text)', 'EXECUTE') AS can_execute,
  NOT p.prosecdef AS security_invoker,
  position('public.commit_gm_checkpoint' in pg_get_functiondef(p.oid)) > 0 AS uses_checkpoint_commit
FROM (VALUES ('anon'), ('authenticated')) AS roles(role_name)
JOIN pg_proc p ON p.oid = to_regprocedure('public.set_room_display_roles(uuid,boolean,bigint,text)');
COMMIT;
