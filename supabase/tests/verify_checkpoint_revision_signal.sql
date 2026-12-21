-- Read-only SQL Editor verification after applying the revision-signal migration.
BEGIN READ ONLY;
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema='public' AND table_name='rooms' AND column_name='checkpoint_revision';
SELECT count(*) AS mismatched_revisions
FROM public.rooms AS r LEFT JOIN public.gm_checkpoints AS c ON c.room_id=r.id
WHERE r.checkpoint_revision IS DISTINCT FROM coalesce(c.revision,0);
SELECT t.tgname, t.tgenabled, pg_get_triggerdef(t.oid) AS definition,
  p.prosecdef AS security_definer, p.proconfig AS configuration
FROM pg_trigger AS t JOIN pg_proc AS p ON p.oid=t.tgfoid
WHERE t.tgrelid='public.gm_checkpoints'::regclass AND t.tgname='signal_gm_checkpoint_revision';
SELECT tablename FROM pg_publication_tables
WHERE pubname='supabase_realtime' AND schemaname='public' ORDER BY tablename;
COMMIT;
