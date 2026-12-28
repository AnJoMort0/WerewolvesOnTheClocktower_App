# Database setup and maintenance

The rollout records below describe completed owner-applied installations. Do
not reapply them or repair migration history as a merge/release prerequisite.
For a genuinely new installation, use the fresh-install sequence below.

## Room Display post-game control rollout

The owner already applied and verified
[`20261223192545_room_display_reveal.sql`](../supabase/migrations/20261223192545_room_display_reveal.sql)
through each SQL Editor: `ahbkwclivorvwndnmblz` (`wotct.pages.dev`) and
`rpyvtgprvuuapywbwfiv` (`werewolvesontheclocktower.pages.dev`). For a read-only installation check, run
[`verify_room_display.sql`](../supabase/tests/verify_room_display.sql); expect two
rows with all checks true. Do not replay the baseline or alter migration records.

This adds one invoker RPC with execute grants for the existing browser roles.
It accepts only show/hide, expected revision and command identity; it rejects
rooms without a confirmed conclusion and the app's final-role projection. It
locks the room first, then reuses the existing checkpoint commit, duplicate
handling and revision signal. It grants no general GM operation and changes no
table privileges, scheduled jobs or unrelated infrastructure. Installation
changes no game data. The owner confirmed manual application to both projects
and two all-true verification rows in each on 2026-12-23, before dependent
frontend merge/deployment. Codex applied SQL only to disposable local storage.

The read-only verification checks installation and access, while
`supabase/tests/room_display.sql` covers behavior with rolled-back local fixtures.

## Delete Old Rooms rollout

The owner installed [the expiry transaction](../supabase/migrations/20261219100000_delete_expired_game_rooms.sql) through both SQL Editors and confirmed [the read-only verification](../supabase/tests/verify_expired_game_rooms.sql) passed for `anon` and `authenticated` with all three checks true before #36 deployed on 2026-12-20. Do not invoke cleanup for verification. Do not rerun Reset or the baseline.

The transaction installs a fixed 24-hour cutoff and an invoker function. It deletes nothing at installation and schedules no jobs. The hosted browser roles already have the table privilege. Fresh installations also receive it. Row-level security restricts the new policy to expired rows during the function call. The legacy button cannot use this policy. The GM confirmation is a user-interface safeguard in the trusted-table model. Both browser roles can call the new function directly.

Age is measured from creation, including rooms marked as playing. Deleting a room cascades to its players and checkpoint. The room ID argument only determines whether the caller should return home.

## Fresh-room Reset rollout

The owner applied [the Reset transaction](../supabase/migrations/20261219030000_reset_game_room.sql) and verified both hosted projects before #34 deployed. The transaction adds one invoker function and its execute grants. Do not run the baseline or change migration history.

Run [the read-only verification](../supabase/tests/verify_reset_game_room.sql) in each project. Expect one row each for `anon` and `authenticated` with all three checks true. Review any failed check before changing permissions. No service-role table DML is needed.

## Authoritative schema and production workflow

`supabase/migrations/20261205171508_baseline.sql` defines the initial schema. For a fresh installation, follow it with the remaining migrations in filename order. Apply it only to an empty Supabase project or disposable local database. It contains the final tables, constraints, indexes, activity triggers, functions, RLS policies, grants and Realtime membership, with no intermediate gameplay schemas or upgrade sequence. Supabase supplies the `anon`/`authenticated`/`service_role` roles and `supabase_realtime` publication.

The owner maintains two hosted databases and applies explicitly supplied changes manually through each Supabase SQL Editor. No production migrations run automatically, and the owner does not deploy production through Supabase CLI. Historical migration records are not a representation of the current schema: December gameplay SQL was applied manually. Leave both migration histories unchanged. No history repair or reconciliation is required for application merge, release or deployment. Never replay this fresh-install baseline on an existing database.

For a future real database change, provide the smallest reviewed SQL Editor transaction and read-only verification for both projects, preserving unrelated data and permissions. Verify it on disposable local databases first. Database-before-frontend ordering applies only when that actual change is a frontend prerequisite. Ordinary character fields and application checkpoint versions require no SQL change.

## Storage and application contracts

### Test-player removal rollout

The owner confirmed successful application of
[`20261228095413_remove_test_player.sql`](../supabase/migrations/20261228095413_remove_test_player.sql)
through both existing hosted databases' SQL Editors before dependent frontend delivery. This locally verified
transaction adds only the invoker `remove_test_player(uuid,jsonb)` function and
its explicit execute grants. It reuses `commit_gm_checkpoint` and the room lock;
the deletion, checkpoint and revision either commit together or roll back.
It changes no table, gameplay catalogue, existing table ACL or migration record.
Vigilante and the Doomsayer menu correction themselves require no production SQL.

Read-only verification after applying the transaction in each database:

```sql
SELECT to_regprocedure('public.remove_test_player(uuid,jsonb)') AS installed,
  has_function_privilege('anon','public.remove_test_player(uuid,jsonb)','EXECUTE') AS anon_execute,
  has_function_privilege('authenticated','public.remove_test_player(uuid,jsonb)','EXECUTE') AS authenticated_execute;
```

Expect the function signature and both execute checks true. Do not replay the
baseline, reconcile migration history or test removal against production games.
`npm run test:gm-checkpoint-local` includes independent hosted removal contracts;
the prepared LAN and hosted development-mode browser runs exercise the controls.

The application owns gameplay validation. Storage accepts only a safe, bounded `{ version, state }` envelope: a positive integral JavaScript-safe version, an object state, at most 750,000 bytes, depth at most 64, finite representable numbers, and no prototype-pollution keys. Storage does not enumerate roles, effects, uses, actions or frontend save versions. The frontend strictly accepts its current checkpoint version; current-version recovery is separate from historical-save compatibility.

The current application version is defined and strictly decoded in `src/lib/gmGameState.ts`; the storage predicate is independent of that version. Character-only checkpoint changes require **no production SQL change**. Historical function fingerprints and manual migration records are partial evidence, not a complete current production schema inventory.

The checkpoint RPC holds the same room lock as timer and player-action changes. It commits private checkpoint state with associated roster, phase, timer, approval and queue-use changes, preserving revision checks, command deduplication, failed-write rollback and unlisted concurrent requests. Realtime publishes `rooms` and `players`; it excludes `gm_checkpoints`. Stop, Reset and explicit expiry use their installed transactions described above.

## Permissions

### Checkpoint revision signal

The owner installed and verified the multi-GM checkpoint invalidation prerequisite
[`20261221213452_checkpoint_revision_signal.sql`](../supabase/migrations/20261221213452_checkpoint_revision_signal.sql)
in both existing databases before dependent frontend delivery. This is the complete owner-applied
transaction; do not replay the baseline or change migration history. It adds
`rooms.checkpoint_revision`, backfills it from the current checkpoint and installs
an invoker trigger that changes only that numeric signal when a checkpoint commits.
It preserves table ACLs and keeps private checkpoints outside Realtime. Room activity
timestamps may advance during the backfill through the existing activity trigger.

Run [`verify_checkpoint_revision_signal.sql`](../supabase/tests/verify_checkpoint_revision_signal.sql)
afterward: expect one non-null bigint column with default zero, zero mismatches,
one enabled invoker trigger with an empty search path, `rooms` in the publication
and `gm_checkpoints` absent. This read-only check changes no game data or history.
The application implements simultaneous GM recovery and command fencing; see [the authority contract](development.md#authority-and-current-game-recovery).


RLS is enabled on all three application tables. Table grants and RLS policies are separate requirements. The trusted physical-table application uses anonymous browser calls and `SECURITY INVOKER` RPCs; it has no service-role browser client.

The owner-supplied production ACL profile is identical in both projects:

| Tables | postgres | anon / authenticated | service_role |
| --- | --- | --- | --- |
| rooms, players | arwdDxtm | arwdDxtm | Dxtm |
| gm_checkpoints | arwdDxtm | arwDxtm | arwDxtm |

These are PostgreSQL ACL abbreviations, not RLS permissions. Missing service-role SELECT/INSERT/UPDATE/DELETE on rooms/players and DELETE on checkpoints are valid. Do not broaden production permissions to satisfy a test assumption. Fresh-install explicit grants preserve the preceding migration chain; optional maintenance grants on a new project do not create a requirement to add them in production. The local production-profile fixture verifies the browser contracts without changing its table ACLs.

## Historical baseline housekeeping definitions

Both supplied definition pairs were available in the historical SQL inspection output. Their exact `md5(pg_get_functiondef(...))` values match the owner's supplied hashes:

| Function | First definition | Second definition | Assessment |
| --- | --- | --- | --- |
| cleanup_old_rooms | c8d848346e90ff307fefb087cb1d3e07 | 12599cc51a509e9462a50927f9c00e7e | CRLF versus LF only. |
| touch_room_activity | 741a964fdcae779cac6488773a73a216 | 978c0b1e1e07ee36b36b13a6cdde3157 | Line endings and two blank lines only. |

There is no behavioral difference. Cleanup defaults to five days of inactivity regardless of room status; deleting rooms cascades to players/checkpoints. This baseline schedules no cleanup job. Activity updates a room's timestamp on room updates and player mutations, and sets completion time when the room becomes finished. Existing unrelated schedules and permissions are not altered. Anonymous room deletion remains constrained by the existing policy model; this initiative does not redesign Stop/Reset/Clear Old Rooms.

## Disposable local verification

Use the pinned Node runtime and a local Docker Supabase stack. The test runner connects only through `docker exec` to `supabase_db_<project_id>` from the selected local configuration; it accepts no hosted URL. It creates uniquely named disposable databases and removes only those databases when done. It does not reset the developer's database.

```sh
node scripts/test-database-baseline.mjs
```

Set `LOCAL_SUPABASE_WORKDIR` to the directory containing the intended disposable stack's `supabase/config.toml` when necessary. The runner applies the baseline to a fresh database, runs timer, player-action, checkpoint and housekeeping/cascade contracts, and repeats them with the supplied production ACL profile. After the baseline checks, the runner installs and tests Reset and expiry on both profiles and validates the owner verification query. All data fixtures roll back. To compare a future consolidated baseline with a retained local reference chain, pass that reference migration directory as the sole positional argument; it must contain SQL files in migration order.

`supabase/tests/catalog.sql` is a read-only catalog inspection query. The comparison covers columns/types/nullability/defaults, all constraints and their validation state, foreign keys/cascades, indexes, function definitions and execution grants, triggers, RLS policies, table privileges, replica identity and publication membership. Only CRLF/LF function text is normalized. A structural or permission discrepancy fails the comparison.

In the historical baseline consolidation, the complete original ten-migration chain and the fresh baseline were independently applied to disposable PostgreSQL 17.11 databases. Catalog comparison and all four SQL suites passed for both. The production ACL fixture also passed all four suites and retained identical table ACLs. The ten production function fingerprints matched after restoring CRLF in the SQL function bodies. Original source chains and raw investigation output are temporary ignored evidence, not a second maintained installation path.

For an optional read-only check in a SQL Editor, the owner may run:

```sql
BEGIN READ ONLY;
SELECT public.is_gameplay_checkpoint('{"version":12,"state":{"safe":true}}'::jsonb) AS accepts_envelope;
SELECT p.oid::regprocedure AS signature, md5(pg_get_functiondef(p.oid)) AS definition_hash
FROM pg_proc AS p
WHERE p.pronamespace = 'public'::regnamespace
ORDER BY signature::text;
COMMIT;
```

The verification does not alter migration history or game data. Different raw hashes alone require source comparison before inferring a behavioral change.
