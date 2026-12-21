-- One result row: the SQL Editor otherwise shows only the last result set.
BEGIN READ ONLY;
SELECT
  EXISTS (SELECT FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rooms' AND column_name='checkpoint_revision'
      AND data_type='bigint' AND is_nullable='NO' AND column_default='0') AS column_ready,
  (SELECT count(*) FROM public.rooms AS r LEFT JOIN public.gm_checkpoints AS c ON c.room_id=r.id
    WHERE r.checkpoint_revision IS DISTINCT FROM coalesce(c.revision,0)) AS mismatched_revisions,
  EXISTS (SELECT FROM pg_trigger AS t JOIN pg_proc AS p ON p.oid=t.tgfoid
    WHERE t.tgrelid='public.gm_checkpoints'::regclass AND t.tgname='signal_gm_checkpoint_revision'
      AND t.tgenabled='O' AND NOT p.prosecdef AND p.proname='signal_gm_checkpoint_revision'
      AND p.proconfig @> ARRAY['search_path=""']) AS trigger_ready,
  EXISTS (SELECT FROM pg_publication_tables
    WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='rooms') AS rooms_published,
  NOT EXISTS (SELECT FROM pg_publication_tables
    WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='gm_checkpoints') AS checkpoints_private;
COMMIT;
