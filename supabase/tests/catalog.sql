-- Read-only catalog comparison for application-owned public objects.
SELECT jsonb_build_object(
  'columns', (SELECT jsonb_agg(jsonb_build_array(c.relname,a.attname,format_type(a.atttypid,a.atttypmod),a.attnotnull,
    pg_get_expr(d.adbin,d.adrelid)) ORDER BY c.relname,a.attnum)
    FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
    LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
    WHERE c.relnamespace='public'::regnamespace AND c.relkind='r'),
  'tables', (SELECT jsonb_agg(jsonb_build_array(relname,relrowsecurity,relforcerowsecurity,relreplident) ORDER BY relname)
    FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'),
  'constraints', (SELECT jsonb_agg(jsonb_build_array(c.relname,k.conname,pg_get_constraintdef(k.oid),k.convalidated) ORDER BY c.relname,k.conname)
    FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid WHERE c.relnamespace='public'::regnamespace),
  'indexes', (SELECT jsonb_agg(jsonb_build_array(tablename,indexname,indexdef) ORDER BY tablename,indexname)
    FROM pg_indexes WHERE schemaname='public'),
  'functions', (SELECT jsonb_agg(jsonb_build_array(proname,replace(pg_get_functiondef(oid),E'\r\n',E'\n'),obj_description(oid,'pg_proc')) ORDER BY proname,oid::regprocedure::text)
    FROM pg_proc WHERE pronamespace='public'::regnamespace),
  'triggers', (SELECT jsonb_agg(pg_get_triggerdef(t.oid) ORDER BY c.relname,t.tgname)
    FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal),
  'policies', (SELECT jsonb_agg(jsonb_build_array(tablename,policyname,permissive,roles,cmd,qual,with_check) ORDER BY tablename,policyname)
    FROM pg_policies WHERE schemaname='public'),
  'schemaPrivileges', (SELECT jsonb_agg(jsonb_build_array(coalesce(r.rolname,'PUBLIC'),a.privilege_type,a.is_grantable) ORDER BY r.rolname,a.privilege_type)
    FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a LEFT JOIN pg_roles r ON r.oid=a.grantee WHERE n.nspname='public'),
  'tablePrivileges', (SELECT jsonb_agg(jsonb_build_array(c.relname,r.rolname,a.privilege_type,a.is_grantable) ORDER BY c.relname,r.rolname,a.privilege_type)
    FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a JOIN pg_roles r ON r.oid=a.grantee
    WHERE c.relnamespace='public'::regnamespace AND c.relkind='r'),
  'functionPrivileges', (SELECT jsonb_agg(jsonb_build_array(p.oid::regprocedure::text,coalesce(r.rolname,'PUBLIC'),a.privilege_type,a.is_grantable)
    ORDER BY p.oid::regprocedure::text,r.rolname,a.privilege_type)
    FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a LEFT JOIN pg_roles r ON r.oid=a.grantee
    WHERE p.pronamespace='public'::regnamespace),
  'publication', (SELECT jsonb_agg(jsonb_build_array(pubname,schemaname,tablename,attnames,rowfilter) ORDER BY pubname,tablename)
    FROM pg_publication_tables WHERE schemaname='public')
);
