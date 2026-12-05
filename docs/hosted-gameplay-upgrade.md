# Hosted database upgrade after the gameplay overhaul

Reviewed 4 December 2026. This is a **manual SQL Editor upgrade for the existing Supabase project**, through the final Phase 7 focused closure. Nothing has been executed against production, and no deployment or migration-history repair is included.

**Phase 8 Slice 3 addendum, 5 December 2026:** this historical pack still targets Phase 7. The Slice 3 frontend additionally requires [`20261205171508_atomic_checkpoint_action_sync.sql`](../supabase/migrations/20261205171508_atomic_checkpoint_action_sync.sql), applied after this pack and before that frontend, when the owner authorizes production work. It extends the existing checkpoint transaction to synchronize corrected request/use state atomically; it adds no table, permission or gameplay catalogue. The pack's Phase 7 verification does not certify this additional protocol. The repository's checkpoint SQL contract now tests it independently on disposable local storage. Production SQL, deployment and physical acceptance remain unperformed and unauthorized.

The repository's pre-Phase-0 application baseline is `b91f3d534f44725850c2760150d5941373a59767` (the subsequent `a5c0db8` commit changes documentation only). Production's actual schema is not observable from Git: use the inspection query below, including when SQL was previously applied manually and Supabase's migration history is incomplete.

The deliverable is one consolidated upgrade transaction, plus separate read-only inspection and verification scripts. **Do not replay the fresh-project initial migration.** No existing games or players need to be deleted for this upgrade.

## SQL files and execution order

Open each linked file and copy its **entire contents** into a new query in the intended project's Supabase SQL Editor. Run as the project's database administrator, normally `postgres`. These files contain executable SQL, with no placeholders, includes, CLI commands or external dependencies.

1. [01-inspect.sql](../supabase/manual/gameplay-overhaul/01-inspect.sql) — read-only catalog inspection. Save the result before changing the database. Review the database identity, relevant tables, function definitions, final-definition matches, policies, ACLs and Realtime memberships. Missing timer/action/checkpoint routines or a missing checkpoint table are supported; missing or incompatible `rooms`/`players` baseline columns are not silently repaired.
2. Take the backup appropriate to this project, as described below, and end any active games. Keep GM and player clients closed during the upgrade/cutover.
3. [02-upgrade.sql](../supabase/manual/gameplay-overhaul/02-upgrade.sql) — **the complete, single consolidated upgrade script**. Execute the whole file in one run. It starts a transaction, checks the existing baseline, installs only final definitions, applies their repository grants, changes the checkpoint constraint, retires superseded validators, reloads PostgREST's schema cache and commits.
4. [03-verify.sql](../supabase/manual/gameplay-overhaul/03-verify.sql) — read-only verification. Every result, including `OVERALL`, must be `PASS`. A missing required routine may produce a SQL error instead; that is also a failed verification. Save the output.
5. Deploy the completed Cloudflare Pages application, reload all GM/player tabs, and start a **new** game. Perform the small hosted smoke check below before the next physical session.

No separate execution of the historical migration files is required when using this consolidated pack. Do not run selected fragments of the upgrade. If a preflight or dependency check fails, inspect the reported difference; do not remove the guard or use `CASCADE` to force it through. The transaction prevents partial installation. If the SQL Editor leaves a failed transaction open, issue `ROLLBACK;` before retrying the complete file.

The script is rerunnable. It skips routines that already match the final source, retains their object identities, and leaves an already-correct checkpoint constraint in place. It does not write entries into `supabase_migrations.schema_migrations`. A later move to CLI-managed deployment requires deliberate reconciliation of that history; do not blindly run `supabase db push` on this existing project.

## What changed across the overhaul

Five migration files already exist at the pre-Phase-0 repository baseline. They establish the schema and RPCs on which the overhaul builds:

| Migration | Relevance to the existing hosted database |
| --- | --- |
| `20260929231441_initial_schema.sql` | Fresh-project definition of `rooms`, `players`, their original policies/grants, activity triggers, cleanup helper and Realtime membership. **Not an upgrade script for production.** The pack requires these existing tables and preserves their configuration. |
| `20261003000000_remove_traveller_role_whitelist.sql` | Drops only `players_traveller_role_check`, if present. Included as a conditional compatibility repair, without changing player rows. |
| `20261103000000_room_timer_transitions.sql` | `get_server_time()` and atomic `transition_room_timer(...)`. Unchanged during the gameplay overhaul, but required by the completed app. The pack creates them if absent and skips them if already final. |
| `20261129235126_atomic_room_player_actions.sql` | Atomic submit/resolve/sync queue, acknowledgements, revisions and use counts. Its original role/action whitelist is superseded by the final storage-envelope migration. The pack installs the final bodies directly and carries forward the required grants. |
| `20261130172440_durable_gm_checkpoint.sql` | Checkpoint table, recovery RPC and atomic checkpoint/roster/phase/action commit. The old checkpoint and commit validation accepted application version 2 only. The pack bootstraps this table with its original RLS policies/grants only if absent, preserves an existing table, and installs the final RPCs/constraint. |

**Four additional migrations were introduced during the gameplay overhaul. All four were reviewed; the last one alone is insufficient for an untouched pre-overhaul database.**

| Migration / stage | Change | How the consolidated script handles it |
| --- | --- | --- |
| `20261201225920_gameplay_action_identity.sql` — Phase 1 | Introduced `is_gameplay_checkpoint(jsonb)`, updated the checkpoint constraint, and changed `commit_gm_checkpoint(uuid,jsonb)` to call that predicate instead of requiring version 2. | Uses this migration's final commit body, with the final predicate implementation and explicit grants. This RPC change must not be omitted. |
| `20261202012838_independent_attack_ledger.sql` — Phase 2A | Introduced the version-4 attack-ledger validator and updated checkpoint validation. | Its gameplay-specific validator is obsolete; installing that intermediate definition is unnecessary. |
| `20261202120549_death_instances_and_dependencies.sql` — Phase 2B | Introduced version-5 death/dependency validation and updated the same constraint. | Its death validators are obsolete; the pack removes only the three named superseded helpers, without `CASCADE`. |
| `20261202131429_checkpoint_storage_envelope.sql` — storage-boundary maintenance after Phase 2B | Replaced gameplay-specific SQL validation with a bounded, safe `{version,state}` envelope; introduced `is_checkpoint_json` and `player_action_role`; replaced all three player-action RPC bodies with structural role-prefixed validation. | Installs these final definitions, the final constraint and grants inherited from earlier migrations. |

Phases 3–6 and the final Phase 7 focused closure add application-owned gameplay/checkpoint behavior, **without another database migration**. That does not remove the four earlier migration requirements. Timer RPC signatures and the timer protocol did not change during the overhaul. The queue still uses version 1; the timer uses version 2; the completed application's GM checkpoint uses version 11. These are separate version domains.

The final SQL accepts positive safe-integer checkpoint versions, an object `state`, at most 750,000 bytes, bounded JSON depth, safe property names and finite JavaScript-range numbers. It does **not** enumerate roles, effects, charge fields or supported application save versions. The application strictly decodes the current version and validates gameplay semantics before using/sending a checkpoint. Do not change the SQL predicate to `version = 11`.

## Final application contract checked

The pack contains ten final routine definitions. Each body is copied from its authoritative migration, not redesigned. Verification compares normalized body fingerprints as well as argument names/defaults, return type, language, volatility, invoker security and empty `search_path`.

| Contract | Final source and behavior |
| --- | --- |
| `get_server_time()`, `transition_room_timer(uuid,text,bigint,text,text,integer,boolean,integer)` | Timer migration. Server-clock sampling, room lock, optimistic revision, mutation-ID deduplication and durable deadlines; no timer-tick database writes. |
| `read_gm_checkpoint(uuid)` | Durable-checkpoint migration. Checkpoint revision/identity plus room phase, timer/defaults and approval queue in one recovery response. |
| `commit_gm_checkpoint(uuid,jsonb)` | Phase 1 migration. Room lock; duplicate command handling; checkpoint/timer revision guards; room-scoped roster changes; optional action resolution and timer transition; checkpoint save in the same transaction. |
| `is_checkpoint_json(jsonb,integer)`, `is_gameplay_checkpoint(jsonb)` | Final envelope migration. Stable bounded storage validation, with the predicate shared by the constraint and commit RPC. |
| `player_action_role(text)`, `submit_room_player_action(uuid,jsonb)`, `resolve_room_player_action(uuid,text,text,boolean,integer)`, `sync_room_player_actions(uuid,bigint,text[],jsonb)` | Final envelope migration. Room/actor/target checks, bounded queue and resolution acknowledgements, idempotent request resolution and optimistic sync. Structural role-prefixed kinds replace the obsolete five-kind whitelist; the existing `t09-resurrect` role-card target exception remains. |

Callers reviewed: [gmCheckpointClient.ts](../src/lib/gmCheckpointClient.ts), [gmGameState.ts](../src/lib/gmGameState.ts), [playerActionClient.ts](../src/lib/playerActionClient.ts), [playerActions.ts](../src/lib/playerActions.ts), [useProjectedRoomTimer.ts](../src/hooks/useProjectedRoomTimer.ts), [GMRoom.tsx](../src/pages/GMRoom.tsx) and the [generated Supabase API types](../src/integrations/supabase/types.ts).

`cleanup_old_rooms(interval)` and `touch_room_activity()` are baseline helpers, not gameplay-overhaul changes. Inspection includes their definitions; the upgrade does not replace them, their triggers or any cleanup schedule. The app's existing manual cleanup call remains unchanged.

## Preservation and compatibility

The upgrade makes no data rewrites or deletions. It does not alter Auth, Storage, extensions, API keys, project settings, cron jobs, migration history, the existing room/player policies or their grants, or publication membership. Unrelated tables, columns, functions, policies, grants, triggers and publication members are preserved.

For the named app routines, it applies the repository's required `EXECUTE` grants and `PUBLIC` revocations, retaining unrelated explicit grantees and owners. Existing per-function settings other than the required empty `search_path`, and custom function costs, are restored when a body needs replacement. An unexpected app-function overload or incompatible signature stops the transaction instead of dropping it. The pack does not add authentication infrastructure or change the trusted-room access model.

If `gm_checkpoints` is missing, its four columns, primary key, cascading room foreign key, positive revision / bounded command-ID checks, three trusted-room RLS policies and table grants are created from the earlier migration. Existing checkpoint tables must already have the expected shape, access policies and privileges; the script stops on incompatible differences rather than replacing custom policies. Additional restrictive policies or triggers can still change runtime behavior: review the inspection output and complete the hosted smoke check.

The checkpoint envelope constraint is installed as **`NOT VALID`**, matching the final migration: every new/updated row is checked, but existing rows are not rewritten or retroactively certified. An already-correct validated constraint is retained. Either validation state is an expected verification result. Old saved gameplay is not converted into version 11. Since legacy games are not needed, use new rooms after deploying; no broad table cleanup is necessary.

`gm_checkpoints` must stay **outside** `supabase_realtime`; `rooms` and `players` remain included. The upgrade checks this configuration without rewriting it. A publication that includes every table is incompatible with this requirement and causes a preflight failure.

## Deployment, backup and rollback

Apply and verify the **database first**, then deploy the completed Cloudflare Pages application. The final SQL retains existing RPC signatures and the envelope accepts older positive checkpoint versions, allowing the pre-overhaul app to use new rooms during a brief database-first transition. Avoid active games or mixed old/new clients during cutover: older application builds cannot interpret the completed app's version-11 saves, and the completed app does not migrate old saves. No environment-variable or key change is required by this upgrade.

The transaction ends with `NOTIFY pgrst, 'reload schema'`, so PostgREST refreshes its RPC metadata after commit. This is the documented [PostgREST schema-cache reload](https://docs.postgrest.org/en/stable/references/schema_cache.html). A SQL verification pass alone does not test the HTTP API cache, browser recovery or Realtime delivery.

Before applying SQL, retain the inspection result (old function definitions, owners/ACLs, constraints, policies, triggers and publication membership) and a suitable database backup/export. Inspection is a schema record, **not a full database backup**. Use the Dashboard backup/export facilities available on the project's plan, or a native PostgreSQL logical backup through your normal database administration tools. No Supabase CLI is needed to apply this pack. Automatic daily backups are plan-dependent; Free projects need their own exports. Database backups also do not contain Storage file contents. See [Supabase's backup documentation](https://supabase.com/docs/guides/platform/backups).

Before commit, any SQL error rolls the entire upgrade back. The script uses a five-second lock timeout and a sixty-second statement timeout; contention therefore fails the upgrade instead of waiting indefinitely. Retry the whole script after resolving the cause. No external operation takes place inside the transaction.

After commit, there is no safe universal inverse script for an unknown starting database. Restore the recorded definitions, ACLs and constraints if an exact schema rollback is needed; remove a newly bootstrapped checkpoint table only if it truly did not exist before and its dependants/data have been considered. Do not restore the entire `public` schema or drop objects with `CASCADE` merely to undo this upgrade. A whole-project backup restore can affect unrelated data and configuration.

A frontend rollback can generally leave the expanded database in place **for new rooms**, since RPC signatures and storage compatibility are retained. It cannot make an old app understand a version-11 saved game. This is preferable to guessing which pre-overhaul database objects existed and dropping them.

## Validation evidence and remaining human checks

Validated locally on disposable Supabase PostgreSQL 17 databases, without querying production:

- Six starting states: initial baseline without the later RPC/checkpoint migrations; pre-Phase-0 (first five migrations); Phase 1; Phase 2A; Phase 2B; and all nine migrations already applied.
- Inspection, consolidated upgrade and read-only verification passed for each state. All three existing SQL suites (`gm_checkpoint.sql`, `timer_rpc.sql`, `player_actions_rpc.sql`) passed after each upgrade: **18 suite executions**. These suites exercise RPC writes as `anon` inside rolled-back local fixtures; the production inspection/verification files do not write fixtures or invoke mutating RPCs.
- Rerunning the upgrade retained routine, table, policy and constraint identities/definitions. Final routines match their migration-source fingerprints.
- Preservation fixtures retained unrelated rows/tables, an extra room column/check, policies, explicit grants, triggers, publication membership, a dependent view and custom function settings/costs.
- A custom view depending on a retired validator prevented its removal; the failed transaction left all function definitions, constraints and policies unchanged. No dependent object was cascaded away.
- Missing checkpoint INSERT/UPDATE policies stopped the upgrade and failed read-only verification, even with three separate SELECT policies present.

Local test transcripts are ignored development artifacts under `.build/hosted-upgrade-validation/`; they are not deployment inputs. Application tests/builds were not rerun for this SQL/documentation-only task; the existing Phase 7 [verification evidence](gameplay-phase-7-verification.md) and [focused closure handoff](gameplay-phase-7-closure-review.md) remain separate.

After the owner applies the SQL and deploys, check one disposable hosted room: join as GM/player, change/start/pause the timer, progress through night/day/Tribunal, apply a gameplay change, approve a phone request, and refresh/reconnect both views to confirm checkpoint/timer/queue recovery and the intended private information. If any RPC is missing through the Data API despite catalog verification, check the schema-cache reload and existing API schema exposure before changing SQL.

**Production application and physical multi-device testing have not been performed.** The physical acceptance requirements remain in the separate Phase 7 handoff; this database pack does not complete any physical playtest or owner acceptance checkbox.


Saved [01-inspect.sql](../supabase/manual/gameplay-overhaul/01-inspect.sql) result:
Main:
{
    "tables": [
        {
            "owner": "postgres",
            "relacl": [
                "postgres=arwdDxtm/postgres",
                "anon=arwDxtm/postgres",
                "authenticated=arwDxtm/postgres",
                "service_role=arwDxtm/postgres"
            ],
            "nspname": "public",
            "relname": "gm_checkpoints",
            "relrowsecurity": true,
            "relforcerowsecurity": false
        },
        {
            "owner": "postgres",
            "relacl": [
                "postgres=arwdDxtm/postgres",
                "anon=arwdDxtm/postgres",
                "authenticated=arwdDxtm/postgres",
                "service_role=Dxtm/postgres"
            ],
            "nspname": "public",
            "relname": "players",
            "relrowsecurity": true,
            "relforcerowsecurity": false
        },
        {
            "owner": "postgres",
            "relacl": [
                "postgres=arwdDxtm/postgres",
                "anon=arwdDxtm/postgres",
                "authenticated=arwdDxtm/postgres",
                "service_role=Dxtm/postgres"
            ],
            "nspname": "public",
            "relname": "rooms",
            "relrowsecurity": true,
            "relforcerowsecurity": false
        }
    ],
    "columns": [
        {
            "type": "uuid",
            "table": "gm_checkpoints",
            "column": "room_id",
            "default": null,
            "notNull": true
        },
        {
            "type": "bigint",
            "table": "gm_checkpoints",
            "column": "revision",
            "default": null,
            "notNull": true
        },
        {
            "type": "text",
            "table": "gm_checkpoints",
            "column": "command_id",
            "default": null,
            "notNull": true
        },
        {
            "type": "jsonb",
            "table": "gm_checkpoints",
            "column": "checkpoint",
            "default": null,
            "notNull": true
        },
        {
            "type": "uuid",
            "table": "players",
            "column": "id",
            "default": "gen_random_uuid()",
            "notNull": true
        },
        {
            "type": "uuid",
            "table": "players",
            "column": "room_id",
            "default": null,
            "notNull": true
        },
        {
            "type": "text",
            "table": "players",
            "column": "name",
            "default": null,
            "notNull": true
        },
        {
            "type": "integer",
            "table": "players",
            "column": "seat_position",
            "default": null,
            "notNull": false
        },
        {
            "type": "text",
            "table": "players",
            "column": "character",
            "default": null,
            "notNull": false
        },
        {
            "type": "boolean",
            "table": "players",
            "column": "is_alive",
            "default": "true",
            "notNull": true
        },
        {
            "type": "text",
            "table": "players",
            "column": "player_token",
            "default": "(gen_random_uuid())::text",
            "notNull": true
        },
        {
            "type": "timestamp with time zone",
            "table": "players",
            "column": "created_at",
            "default": "now()",
            "notNull": true
        },
        {
            "type": "boolean",
            "table": "players",
            "column": "is_ready",
            "default": "false",
            "notNull": true
        },
        {
            "type": "timestamp with time zone",
            "table": "players",
            "column": "last_seen_at",
            "default": "now()",
            "notNull": true
        },
        {
            "type": "boolean",
            "table": "players",
            "column": "is_traveller",
            "default": "false",
            "notNull": true
        },
        {
            "type": "text",
            "table": "players",
            "column": "traveller_state",
            "default": null,
            "notNull": false
        },
        {
            "type": "text",
            "table": "players",
            "column": "traveller_role",
            "default": null,
            "notNull": false
        },
        {
            "type": "text",
            "table": "players",
            "column": "traveller_alignment",
            "default": null,
            "notNull": false
        },
        {
            "type": "uuid",
            "table": "rooms",
            "column": "id",
            "default": "gen_random_uuid()",
            "notNull": true
        },
        {
            "type": "text",
            "table": "rooms",
            "column": "code",
            "default": null,
            "notNull": true
        },
        {
            "type": "text",
            "table": "rooms",
            "column": "status",
            "default": "'lobby'::text",
            "notNull": true
        },
        {
            "type": "text",
            "table": "rooms",
            "column": "gm_token",
            "default": "(gen_random_uuid())::text",
            "notNull": true
        },
        {
            "type": "timestamp with time zone",
            "table": "rooms",
            "column": "created_at",
            "default": "now()",
            "notNull": true
        },
        {
            "type": "text",
            "table": "rooms",
            "column": "language",
            "default": "'pt'::text",
            "notNull": true
        },
        {
            "type": "timestamp with time zone",
            "table": "rooms",
            "column": "last_activity_at",
            "default": "now()",
            "notNull": true
        },
        {
            "type": "timestamp with time zone",
            "table": "rooms",
            "column": "completed_at",
            "default": null,
            "notNull": false
        },
        {
            "type": "jsonb",
            "table": "rooms",
            "column": "phase_state",
            "default": null,
            "notNull": false
        },
        {
            "type": "jsonb",
            "table": "rooms",
            "column": "timer_state",
            "default": null,
            "notNull": false
        },
        {
            "type": "jsonb",
            "table": "rooms",
            "column": "game_over_state",
            "default": null,
            "notNull": false
        },
        {
            "type": "jsonb",
            "table": "rooms",
            "column": "timer_defaults",
            "default": "'{\"day\": 300, \"tribunal\": 180}'::jsonb",
            "notNull": true
        },
        {
            "type": "jsonb",
            "table": "rooms",
            "column": "player_action_state",
            "default": null,
            "notNull": false
        }
    ],
    "indexes": [
        {
            "name": "gm_checkpoints_pkey",
            "table": "gm_checkpoints",
            "definition": "CREATE UNIQUE INDEX gm_checkpoints_pkey ON public.gm_checkpoints USING btree (room_id)"
        },
        {
            "name": "players_pkey",
            "table": "players",
            "definition": "CREATE UNIQUE INDEX players_pkey ON public.players USING btree (id)"
        },
        {
            "name": "players_room_id_idx",
            "table": "players",
            "definition": "CREATE INDEX players_room_id_idx ON public.players USING btree (room_id)"
        },
        {
            "name": "players_room_id_name_idx",
            "table": "players",
            "definition": "CREATE INDEX players_room_id_name_idx ON public.players USING btree (room_id, lower(name))"
        },
        {
            "name": "players_room_traveller_state_idx",
            "table": "players",
            "definition": "CREATE INDEX players_room_traveller_state_idx ON public.players USING btree (room_id, traveller_state) WHERE is_traveller"
        },
        {
            "name": "rooms_pkey",
            "table": "rooms",
            "definition": "CREATE UNIQUE INDEX rooms_pkey ON public.rooms USING btree (id)"
        },
        {
            "name": "rooms_code_key",
            "table": "rooms",
            "definition": "CREATE UNIQUE INDEX rooms_code_key ON public.rooms USING btree (code)"
        },
        {
            "name": "rooms_code_idx",
            "table": "rooms",
            "definition": "CREATE INDEX rooms_code_idx ON public.rooms USING btree (code)"
        },
        {
            "name": "rooms_last_activity_idx",
            "table": "rooms",
            "definition": "CREATE INDEX rooms_last_activity_idx ON public.rooms USING btree (last_activity_at)"
        }
    ],
    "database": "postgres",
    "policies": [
        {
            "cmd": "INSERT",
            "qual": null,
            "roles": [
                "anon",
                "authenticated"
            ],
            "tablename": "gm_checkpoints",
            "permissive": "PERMISSIVE",
            "policyname": "Trusted rooms can create a GM checkpoint",
            "schemaname": "public",
            "with_check": "true"
        },
        {
            "cmd": "SELECT",
            "qual": "true",
            "roles": [
                "anon",
                "authenticated"
            ],
            "tablename": "gm_checkpoints",
            "permissive": "PERMISSIVE",
            "policyname": "Trusted rooms can recover a GM checkpoint",
            "schemaname": "public",
            "with_check": null
        },
        {
            "cmd": "UPDATE",
            "qual": "true",
            "roles": [
                "anon",
                "authenticated"
            ],
            "tablename": "gm_checkpoints",
            "permissive": "PERMISSIVE",
            "policyname": "Trusted rooms can update a GM checkpoint",
            "schemaname": "public",
            "with_check": "true"
        },
        {
            "cmd": "DELETE",
            "qual": "true",
            "roles": [
                "public"
            ],
            "tablename": "players",
            "permissive": "PERMISSIVE",
            "policyname": "Anyone can delete players",
            "schemaname": "public",
            "with_check": null
        },
        {
            "cmd": "INSERT",
            "qual": null,
            "roles": [
                "public"
            ],
            "tablename": "players",
            "permissive": "PERMISSIVE",
            "policyname": "Anyone can join",
            "schemaname": "public",
            "with_check": "true"
        },
        {
            "cmd": "SELECT",
            "qual": "true",
            "roles": [
                "public"
            ],
            "tablename": "players",
            "permissive": "PERMISSIVE",
            "policyname": "Anyone can read players",
            "schemaname": "public",
            "with_check": null
        },
        {
            "cmd": "UPDATE",
            "qual": "true",
            "roles": [
                "public"
            ],
            "tablename": "players",
            "permissive": "PERMISSIVE",
            "policyname": "Anyone can update players",
            "schemaname": "public",
            "with_check": null
        },
        {
            "cmd": "INSERT",
            "qual": null,
            "roles": [
                "public"
            ],
            "tablename": "rooms",
            "permissive": "PERMISSIVE",
            "policyname": "Anyone can create rooms",
            "schemaname": "public",
            "with_check": "true"
        },
        {
            "cmd": "SELECT",
            "qual": "true",
            "roles": [
                "public"
            ],
            "tablename": "rooms",
            "permissive": "PERMISSIVE",
            "policyname": "Anyone can read rooms",
            "schemaname": "public",
            "with_check": null
        },
        {
            "cmd": "UPDATE",
            "qual": "true",
            "roles": [
                "public"
            ],
            "tablename": "rooms",
            "permissive": "PERMISSIVE",
            "policyname": "GM can update rooms",
            "schemaname": "public",
            "with_check": null
        }
    ],
    "realtime": [
        {
            "pubname": "supabase_realtime",
            "attnames": [
                "id",
                "code",
                "status",
                "gm_token",
                "created_at",
                "language",
                "last_activity_at",
                "completed_at",
                "phase_state",
                "timer_state",
                "game_over_state",
                "timer_defaults",
                "player_action_state"
            ],
            "rowfilter": null,
            "tablename": "rooms",
            "schemaname": "public"
        },
        {
            "pubname": "supabase_realtime",
            "attnames": [
                "id",
                "room_id",
                "name",
                "seat_position",
                "character",
                "is_alive",
                "player_token",
                "created_at",
                "is_ready",
                "last_seen_at",
                "is_traveller",
                "traveller_state",
                "traveller_role",
                "traveller_alignment"
            ],
            "rowfilter": null,
            "tablename": "players",
            "schemaname": "public"
        }
    ],
    "triggers": [
        {
            "name": "touch_players_room_activity",
            "table": "players",
            "enabled": "O",
            "definition": "CREATE TRIGGER touch_players_room_activity AFTER INSERT OR DELETE OR UPDATE ON public.players FOR EACH ROW EXECUTE FUNCTION touch_room_activity()"
        },
        {
            "name": "touch_rooms_activity",
            "table": "rooms",
            "enabled": "O",
            "definition": "CREATE TRIGGER touch_rooms_activity BEFORE UPDATE ON public.rooms FOR EACH ROW EXECUTE FUNCTION touch_room_activity()"
        }
    ],
    "functions": [
        {
            "acl": [
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres",
                "service_role=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "6fec1fd920f79b62d8654af40fa15468",
            "signature": "submit_room_player_action(uuid,jsonb)",
            "definition": "CREATE OR REPLACE FUNCTION public.submit_room_player_action(p_room_id uuid, p_request jsonb)\n RETURNS jsonb\n LANGUAGE plpgsql\n SET search_path TO ''\nAS $function$\r\nDECLARE\r\n  v_state jsonb;\r\n  v_id text := p_request->>'id';\r\n  v_kind text := p_request->>'kind';\r\n  v_actor text := p_request->>'actorPlayerId';\r\n  v_target text := p_request->>'targetPlayerId';\r\n  v_requests jsonb;\r\nBEGIN\r\n  IF jsonb_typeof(p_request) IS DISTINCT FROM 'object'\r\n    OR jsonb_typeof(p_request->'id') IS DISTINCT FROM 'string'\r\n    OR length(btrim(v_id)) < 1 OR length(v_id) > 300\r\n    OR v_kind IS NULL OR v_kind NOT IN ('t05-copy', 't09-resurrect', 'v10-assassinate', 'v18-resurrect', 'v23-web')\r\n    OR jsonb_typeof(p_request->'actorPlayerId') IS DISTINCT FROM 'string'\r\n    OR jsonb_typeof(p_request->'targetPlayerId') IS DISTINCT FROM 'string' THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_REQUEST';\r\n  END IF;\r\n\r\n  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{\"version\":1,\"requests\":[],\"powerUses\":{}}'::jsonb)\r\n    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;\r\n  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;\r\n  IF v_state->'version' IS DISTINCT FROM '1'::jsonb\r\n    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'\r\n    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'\r\n    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';\r\n  END IF;\r\n\r\n  IF NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND id::text = v_actor) THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_ACTOR';\r\n  END IF;\r\n  IF v_kind = 't09-resurrect' THEN\r\n    IF v_target !~ '^[a-z]{1,2}[0-9]{2}b?$' THEN RAISE EXCEPTION 'PLAYER_ACTION_INVALID_TARGET'; END IF;\r\n  ELSIF NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND id::text = v_target) THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_TARGET';\r\n  END IF;\r\n\r\n  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_state->'resolutions') AS r(entry) WHERE entry->>'requestId' = v_id) THEN\r\n    RETURN jsonb_build_object('status', 'already-resolved', 'state', v_state);\r\n  END IF;\r\n  v_requests := v_state->'requests';\r\n  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_requests) AS r(entry)\r\n      WHERE entry->>'id' = v_id OR (entry->>'actorPlayerId' = v_actor AND entry->>'kind' = v_kind)) THEN\r\n    RETURN jsonb_build_object('status', 'already-pending', 'state', v_state);\r\n  END IF;\r\n  IF jsonb_array_length(v_requests) >= 200 THEN RAISE EXCEPTION 'PLAYER_ACTION_TOO_MANY_REQUESTS'; END IF;\r\n\r\n  v_requests := v_requests || jsonb_build_array(jsonb_build_object('id', v_id, 'kind', v_kind,\r\n    'actorPlayerId', v_actor, 'targetPlayerId', v_target,\r\n    'requestedAt', floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint));\r\n  v_state := v_state || jsonb_build_object('requests', v_requests,\r\n    'revision', coalesce((v_state->>'revision')::bigint, 0) + 1);\r\n  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;\r\n  RETURN jsonb_build_object('status', 'submitted', 'state', v_state);\r\nEND;\r\n$function$\n"
        },
        {
            "acl": [
                "=X/postgres",
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "7adc4f5406f813abc45cac4afc2f1ee7",
            "signature": "transition_room_timer(uuid,text,bigint,text,text,integer,boolean,integer)",
            "definition": "CREATE OR REPLACE FUNCTION public.transition_room_timer(p_room_id uuid, p_action text, p_expected_revision bigint, p_mutation_id text, p_phase text DEFAULT NULL::text, p_phase_number integer DEFAULT NULL::integer, p_beginner_mode boolean DEFAULT NULL::boolean, p_duration_seconds integer DEFAULT NULL::integer)\n RETURNS jsonb\n LANGUAGE plpgsql\n SET search_path TO ''\nAS $function$\r\nDECLARE\r\n  v_room public.rooms%ROWTYPE;\r\n  v_phase jsonb;\r\n  v_timer jsonb;\r\n  v_defaults jsonb;\r\n  v_revision bigint;\r\n  v_now_ms bigint;\r\n  v_deadline_ms bigint;\r\n  v_remaining_ms bigint;\r\n  v_default_seconds integer;\r\n  v_phase_changed boolean := false;\r\n  v_timer_changed boolean := false;\r\n  v_changed boolean;\r\nBEGIN\r\n  IF p_action IS NULL OR p_action NOT IN ('set_phase', 'start', 'pause', 'reset', 'set_duration', 'complete')\r\n    OR p_mutation_id IS NULL OR length(p_mutation_id) NOT BETWEEN 1 AND 100\r\n    OR p_expected_revision IS NULL OR p_expected_revision < 0 THEN\r\n    RAISE EXCEPTION 'TIMER_INVALID_COMMAND';\r\n  END IF;\r\n\r\n  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;\r\n  IF NOT FOUND THEN RAISE EXCEPTION 'TIMER_ROOM_NOT_FOUND'; END IF;\r\n\r\n  v_phase := v_room.phase_state;\r\n  v_timer := v_room.timer_state;\r\n  v_defaults := coalesce(v_room.timer_defaults, '{}'::jsonb);\r\n  IF v_timer IS NOT NULL AND (v_timer->>'version') IS DISTINCT FROM '2' THEN\r\n    RAISE EXCEPTION 'TIMER_STATE_UNSUPPORTED';\r\n  END IF;\r\n  v_revision := coalesce((v_timer->>'revision')::bigint, 0);\r\n  v_now_ms := floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;\r\n\r\n  -- A lost response may cause the same request to arrive again. Never repeat its write.\r\n  IF v_timer->>'lastMutationId' = p_mutation_id THEN\r\n    RETURN jsonb_build_object('phaseState', v_phase, 'timerState', v_timer,\r\n      'timerDefaults', v_defaults, 'serverNowMs', v_now_ms, 'changed', false);\r\n  END IF;\r\n  IF v_revision <> p_expected_revision THEN RAISE EXCEPTION 'TIMER_STALE_REVISION'; END IF;\r\n\r\n  IF p_action = 'set_phase' THEN\r\n    IF p_phase IS NULL OR p_phase NOT IN ('night', 'day', 'tribunal')\r\n      OR p_phase_number IS NULL OR p_phase_number < 1 OR p_beginner_mode IS NULL THEN\r\n      RAISE EXCEPTION 'TIMER_INVALID_PHASE';\r\n    END IF;\r\n    v_phase_changed := v_phase IS NULL OR (v_phase->>'phase') IS DISTINCT FROM p_phase\r\n      OR (v_phase->>'number')::integer IS DISTINCT FROM p_phase_number;\r\n    v_phase := jsonb_build_object('phase', p_phase, 'number', p_phase_number,\r\n      'beginnerMode', p_beginner_mode);\r\n    IF v_phase_changed OR v_timer IS NULL OR (v_timer->>'phase') IS DISTINCT FROM p_phase\r\n      OR (v_timer->>'phaseNumber')::integer IS DISTINCT FROM p_phase_number THEN\r\n      IF p_phase = 'night' THEN\r\n        v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,\r\n          'phase', 'night', 'phaseNumber', p_phase_number, 'status', 'inactive',\r\n          'remainingMs', 0, 'deadlineAt', NULL, 'lastMutationId', p_mutation_id);\r\n      ELSE\r\n        v_default_seconds := coalesce((v_defaults->>p_phase)::integer,\r\n          CASE p_phase WHEN 'day' THEN 300 ELSE 180 END);\r\n        IF v_default_seconds NOT BETWEEN 1 AND 1859 THEN\r\n          v_default_seconds := CASE p_phase WHEN 'day' THEN 300 ELSE 180 END;\r\n        END IF;\r\n        v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,\r\n          'phase', p_phase, 'phaseNumber', p_phase_number, 'status', 'paused',\r\n          'remainingMs', v_default_seconds * 1000, 'deadlineAt', NULL,\r\n          'lastMutationId', p_mutation_id);\r\n      END IF;\r\n      v_timer_changed := true;\r\n    ELSIF v_phase IS DISTINCT FROM v_room.phase_state THEN\r\n      -- A mode-only phase edit still advances the revision, so an older edit cannot overwrite it.\r\n      v_timer := v_timer || jsonb_build_object('revision', v_revision + 1,\r\n        'lastMutationId', p_mutation_id);\r\n      v_timer_changed := true;\r\n    END IF;\r\n  ELSE\r\n    IF p_phase IS NULL OR p_phase NOT IN ('day', 'tribunal')\r\n      OR p_phase_number IS NULL OR p_phase_number < 1\r\n      OR (v_phase->>'phase') IS DISTINCT FROM p_phase\r\n      OR (v_phase->>'number')::integer IS DISTINCT FROM p_phase_number\r\n      OR v_timer IS NULL OR (v_timer->>'phase') IS DISTINCT FROM p_phase\r\n      OR (v_timer->>'phaseNumber')::integer IS DISTINCT FROM p_phase_number THEN\r\n      RAISE EXCEPTION 'TIMER_PHASE_MISMATCH';\r\n    END IF;\r\n    v_default_seconds := coalesce((v_defaults->>p_phase)::integer,\r\n      CASE p_phase WHEN 'day' THEN 300 ELSE 180 END);\r\n    IF v_default_seconds NOT BETWEEN 1 AND 1859 THEN\r\n      v_default_seconds := CASE p_phase WHEN 'day' THEN 300 ELSE 180 END;\r\n    END IF;\r\n    IF p_action = 'set_duration' THEN\r\n      IF p_duration_seconds IS NULL OR p_duration_seconds NOT BETWEEN 1 AND 1859 THEN\r\n        RAISE EXCEPTION 'TIMER_INVALID_DURATION';\r\n      END IF;\r\n      v_defaults := jsonb_set(v_defaults, ARRAY[p_phase], to_jsonb(p_duration_seconds), true);\r\n      IF v_timer->>'status' IS DISTINCT FROM 'paused'\r\n        OR (v_timer->>'remainingMs')::bigint IS DISTINCT FROM p_duration_seconds::bigint * 1000 THEN\r\n        v_remaining_ms := p_duration_seconds::bigint * 1000;\r\n        v_timer_changed := true;\r\n      ELSIF v_defaults IS DISTINCT FROM v_room.timer_defaults THEN\r\n        -- A default-only edit must also invalidate commands based on the old revision.\r\n        v_timer := v_timer || jsonb_build_object('revision', v_revision + 1,\r\n          'lastMutationId', p_mutation_id);\r\n      END IF;\r\n    ELSIF p_action = 'reset' THEN\r\n      IF v_timer->>'status' IS DISTINCT FROM 'paused'\r\n        OR (v_timer->>'remainingMs')::bigint IS DISTINCT FROM v_default_seconds::bigint * 1000 THEN\r\n        v_remaining_ms := v_default_seconds::bigint * 1000;\r\n        v_timer_changed := true;\r\n      END IF;\r\n    ELSIF p_action = 'start' THEN\r\n      IF v_timer->>'status' = 'running' THEN\r\n        v_deadline_ms := floor(extract(epoch FROM (v_timer->>'deadlineAt')::timestamptz) * 1000)::bigint;\r\n      END IF;\r\n      IF v_timer->>'status' IS DISTINCT FROM 'running' OR v_deadline_ms <= v_now_ms THEN\r\n        v_remaining_ms := CASE WHEN v_timer->>'status' = 'paused'\r\n          AND (v_timer->>'remainingMs')::bigint > 0\r\n          THEN (v_timer->>'remainingMs')::bigint ELSE v_default_seconds::bigint * 1000 END;\r\n        v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,\r\n          'phase', p_phase, 'phaseNumber', p_phase_number, 'status', 'running',\r\n          'remainingMs', v_remaining_ms,\r\n          'deadlineAt', to_timestamp((v_now_ms + v_remaining_ms) / 1000.0),\r\n          'lastMutationId', p_mutation_id);\r\n        v_timer_changed := true;\r\n      END IF;\r\n    ELSIF p_action IN ('pause', 'complete') AND v_timer->>'status' = 'running' THEN\r\n      v_deadline_ms := floor(extract(epoch FROM (v_timer->>'deadlineAt')::timestamptz) * 1000)::bigint;\r\n      v_remaining_ms := greatest(0, v_deadline_ms - v_now_ms);\r\n      IF p_action = 'pause' OR v_remaining_ms = 0 THEN\r\n        v_timer_changed := true;\r\n      END IF;\r\n    END IF;\r\n\r\n    IF v_timer_changed AND p_action IN ('reset', 'set_duration', 'pause', 'complete') THEN\r\n      v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,\r\n        'phase', p_phase, 'phaseNumber', p_phase_number,\r\n        'status', CASE WHEN v_remaining_ms = 0 THEN 'done' ELSE 'paused' END,\r\n        'remainingMs', v_remaining_ms, 'deadlineAt', NULL,\r\n        'lastMutationId', p_mutation_id);\r\n    END IF;\r\n  END IF;\r\n\r\n  v_changed := v_phase IS DISTINCT FROM v_room.phase_state\r\n    OR v_timer IS DISTINCT FROM v_room.timer_state\r\n    OR v_defaults IS DISTINCT FROM v_room.timer_defaults;\r\n  IF v_changed THEN\r\n    UPDATE public.rooms SET phase_state = v_phase, timer_state = v_timer,\r\n      timer_defaults = v_defaults WHERE id = p_room_id;\r\n  END IF;\r\n  RETURN jsonb_build_object('phaseState', v_phase, 'timerState', v_timer,\r\n    'timerDefaults', v_defaults, 'serverNowMs', v_now_ms, 'changed', v_changed);\r\nEND;\r\n$function$\n"
        },
        {
            "acl": [
                "=X/postgres",
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "0ab464bd2779eee841fa9b273715eb23",
            "signature": "get_server_time()",
            "definition": "CREATE OR REPLACE FUNCTION public.get_server_time()\n RETURNS bigint\n LANGUAGE sql\n SET search_path TO ''\nAS $function$\r\n  SELECT floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;\r\n$function$\n"
        },
        {
            "acl": null,
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=public"
            ],
            "bodyMd5": "5c3ad786f64cd44bb11386a2189982f8",
            "signature": "touch_room_activity()",
            "definition": "CREATE OR REPLACE FUNCTION public.touch_room_activity()\n RETURNS trigger\n LANGUAGE plpgsql\n SET search_path TO 'public'\nAS $function$\nBEGIN\n  IF TG_TABLE_NAME = 'rooms' THEN\n    NEW.last_activity_at = now();\n    IF NEW.status = 'finished' AND OLD.status IS DISTINCT FROM NEW.status THEN\n      NEW.completed_at = now();\n    END IF;\n    RETURN NEW;\n  END IF;\n\n  UPDATE public.rooms\n  SET last_activity_at = now()\n  WHERE id = COALESCE(NEW.room_id, OLD.room_id);\n\n  RETURN COALESCE(NEW, OLD);\nEND;\n$function$\n"
        },
        {
            "acl": [
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres",
                "service_role=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "d69562a507027fe56653a332612095fb",
            "signature": "commit_gm_checkpoint(uuid,jsonb)",
            "definition": "CREATE OR REPLACE FUNCTION public.commit_gm_checkpoint(p_room_id uuid, p_command jsonb)\n RETURNS jsonb\n LANGUAGE plpgsql\n SET search_path TO ''\nAS $function$\r\nDECLARE\r\n  v_room public.rooms%ROWTYPE;\r\n  v_saved public.gm_checkpoints%ROWTYPE;\r\n  v_revision bigint;\r\n  v_expected bigint;\r\n  v_command_id text := p_command->>'id';\r\n  v_checkpoint jsonb := p_command->'checkpoint';\r\n  v_phase jsonb := p_command->'phase';\r\n  v_action jsonb := p_command->'decision';\r\n  v_players jsonb := coalesce(p_command->'players', '[]'::jsonb);\r\n  v_patch jsonb;\r\n  v_player_id uuid;\r\n  v_action_result jsonb;\r\n  v_timer_result jsonb;\r\n  v_status text := p_command->>'roomStatus';\r\n  v_game_over jsonb := p_command->'gameOver';\r\nBEGIN\r\n  IF jsonb_typeof(p_command) IS DISTINCT FROM 'object'\r\n    OR jsonb_typeof(p_command->'id') IS DISTINCT FROM 'string'\r\n    OR length(btrim(v_command_id)) NOT BETWEEN 1 AND 100\r\n    OR jsonb_typeof(p_command->'expectedRevision') IS DISTINCT FROM 'number'\r\n    OR (p_command->>'expectedRevision') !~ '^[0-9]{1,16}$'\r\n    OR jsonb_typeof(v_checkpoint) IS DISTINCT FROM 'object'\r\n    OR v_checkpoint->'version' IS DISTINCT FROM '2'::jsonb\r\n    OR jsonb_typeof(v_checkpoint->'state') IS DISTINCT FROM 'object'\r\n    OR octet_length(v_checkpoint::text) > 750000\r\n    OR jsonb_typeof(v_players) IS DISTINCT FROM 'array'\r\n    OR (v_status IS NOT NULL AND v_status NOT IN ('playing', 'lobby', 'finished'))\r\n    OR (v_game_over IS NOT NULL AND (v_status IS DISTINCT FROM 'finished'\r\n      OR jsonb_typeof(v_game_over) IS DISTINCT FROM 'object')) THEN\r\n    RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_COMMAND';\r\n  END IF;\r\n  IF jsonb_array_length(v_players) > 100 THEN RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ROSTER'; END IF;\r\n  v_expected := (p_command->>'expectedRevision')::bigint;\r\n\r\n  -- Use the same first lock as the timer and queue RPCs.\r\n  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;\r\n  IF NOT FOUND THEN RAISE EXCEPTION 'GM_CHECKPOINT_ROOM_NOT_FOUND'; END IF;\r\n  SELECT * INTO v_saved FROM public.gm_checkpoints WHERE room_id = p_room_id;\r\n  v_revision := coalesce(v_saved.revision, 0);\r\n  IF v_saved.command_id = v_command_id THEN\r\n    RETURN jsonb_build_object('status', 'duplicate', 'revision', v_revision, 'commandId', v_command_id,\r\n      'phaseState', v_room.phase_state, 'timerState', v_room.timer_state, 'timerDefaults', v_room.timer_defaults,\r\n      'playerActionState', v_room.player_action_state);\r\n  END IF;\r\n  IF v_revision <> v_expected THEN\r\n    RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);\r\n  END IF;\r\n\r\n  IF v_phase IS NOT NULL THEN\r\n    IF jsonb_typeof(v_phase) IS DISTINCT FROM 'object'\r\n      OR jsonb_typeof(v_phase->'expectedTimerRevision') IS DISTINCT FROM 'number'\r\n      OR (v_phase->>'expectedTimerRevision') !~ '^[0-9]{1,16}$'\r\n      OR jsonb_typeof(v_phase->'number') IS DISTINCT FROM 'number'\r\n      OR (v_phase->>'number') !~ '^[0-9]{1,6}$'\r\n      OR jsonb_typeof(v_phase->'beginnerMode') IS DISTINCT FROM 'boolean' THEN\r\n      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_PHASE';\r\n    END IF;\r\n    IF coalesce((v_room.timer_state->>'revision')::bigint, 0) <> (v_phase->>'expectedTimerRevision')::bigint THEN\r\n      RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);\r\n    END IF;\r\n  END IF;\r\n\r\n  IF v_action IS NOT NULL THEN\r\n    IF jsonb_typeof(v_action) IS DISTINCT FROM 'object'\r\n      OR jsonb_typeof(v_action->'requestId') IS DISTINCT FROM 'string'\r\n      OR jsonb_typeof(v_action->'accepted') IS DISTINCT FROM 'boolean'\r\n      OR (v_action ? 'uses' AND (jsonb_typeof(v_action->'uses') IS DISTINCT FROM 'number'\r\n        OR (v_action->>'uses') !~ '^[0-9]{1,9}$')) THEN\r\n      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_DECISION';\r\n    END IF;\r\n    v_action_result := public.resolve_room_player_action(p_room_id, v_action->>'requestId',\r\n      v_command_id, (v_action->>'accepted')::boolean, (v_action->>'uses')::integer);\r\n    IF v_action_result->>'status' <> 'resolved' THEN\r\n      RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);\r\n    END IF;\r\n  END IF;\r\n\r\n  FOR v_patch IN SELECT value FROM jsonb_array_elements(v_players) LOOP\r\n    IF jsonb_typeof(v_patch) IS DISTINCT FROM 'object' OR jsonb_typeof(v_patch->'id') IS DISTINCT FROM 'string'\r\n      OR v_patch - ARRAY['id', 'is_alive', 'character', 'traveller_state'] <> '{}'::jsonb\r\n      OR NOT (v_patch ? 'is_alive' OR v_patch ? 'character' OR v_patch ? 'traveller_state')\r\n      OR (v_patch ? 'traveller_state' AND (\r\n        jsonb_typeof(v_patch->'traveller_state') IS DISTINCT FROM 'string'\r\n        OR v_patch->>'traveller_state' NOT IN ('placed', 'exiled')))\r\n      OR (v_patch ? 'is_alive' AND jsonb_typeof(v_patch->'is_alive') IS DISTINCT FROM 'boolean')\r\n      OR (v_patch ? 'character' AND jsonb_typeof(v_patch->'character') NOT IN ('string', 'null'))\r\n      OR length(v_patch->>'character') > 4096 THEN\r\n      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_PLAYER';\r\n    END IF;\r\n    v_player_id := (v_patch->>'id')::uuid;\r\n    UPDATE public.players SET\r\n      is_alive = CASE WHEN v_patch ? 'is_alive' THEN (v_patch->>'is_alive')::boolean ELSE is_alive END,\r\n      character = CASE WHEN v_patch ? 'character' THEN v_patch->>'character' ELSE character END,\r\n      traveller_state = CASE WHEN v_patch ? 'traveller_state' THEN v_patch->>'traveller_state' ELSE traveller_state END\r\n    WHERE id = v_player_id AND room_id = p_room_id AND (NOT v_patch ? 'traveller_state' OR is_traveller);\r\n    IF NOT FOUND THEN RAISE EXCEPTION 'GM_CHECKPOINT_PLAYER_NOT_FOUND'; END IF;\r\n  END LOOP;\r\n\r\n  IF v_phase IS NOT NULL THEN\r\n    v_timer_result := public.transition_room_timer(p_room_id, 'set_phase',\r\n      (v_phase->>'expectedTimerRevision')::bigint, v_command_id, v_phase->>'phase',\r\n      (v_phase->>'number')::integer, (v_phase->>'beginnerMode')::boolean, NULL);\r\n  END IF;\r\n  IF v_status = 'lobby' THEN\r\n    UPDATE public.players SET character = NULL, is_alive = true, is_ready = false,\r\n      is_traveller = false, traveller_state = NULL, traveller_role = NULL, traveller_alignment = NULL,\r\n      last_seen_at = now() WHERE room_id = p_room_id;\r\n    UPDATE public.rooms SET status = v_status, phase_state = NULL, timer_state = NULL,\r\n      player_action_state = NULL, game_over_state = NULL WHERE id = p_room_id;\r\n  ELSIF v_status IS NOT NULL THEN\r\n    UPDATE public.rooms SET status = v_status, game_over_state = coalesce(v_game_over, game_over_state)\r\n    WHERE id = p_room_id;\r\n  END IF;\r\n\r\n  INSERT INTO public.gm_checkpoints(room_id, revision, command_id, checkpoint)\r\n  VALUES (p_room_id, v_expected + 1, v_command_id, v_checkpoint)\r\n  ON CONFLICT (room_id) DO UPDATE SET revision = excluded.revision, command_id = excluded.command_id,\r\n    checkpoint = excluded.checkpoint;\r\n  RETURN jsonb_build_object('status', 'saved', 'revision', v_expected + 1, 'commandId', v_command_id)\r\n    || CASE WHEN v_timer_result IS NULL THEN '{}'::jsonb ELSE v_timer_result - 'changed' - 'serverNowMs' END\r\n    || CASE WHEN v_action_result IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('playerActionState', v_action_result->'state') END;\r\nEND;\r\n$function$\n"
        },
        {
            "acl": [
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres",
                "service_role=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "8f3409ef8c2e7c6a3240be00849dca92",
            "signature": "resolve_room_player_action(uuid,text,text,boolean,integer)",
            "definition": "CREATE OR REPLACE FUNCTION public.resolve_room_player_action(p_room_id uuid, p_request_id text, p_mutation_id text, p_accepted boolean, p_power_uses integer DEFAULT NULL::integer)\n RETURNS jsonb\n LANGUAGE plpgsql\n SET search_path TO ''\nAS $function$\r\nDECLARE\r\n  v_state jsonb;\r\n  v_request jsonb;\r\n  v_resolutions jsonb;\r\n  v_resolution jsonb;\r\n  v_role text;\r\n  v_actor text;\r\n  v_power_uses jsonb;\r\n  v_requests jsonb;\r\nBEGIN\r\n  IF p_request_id IS NULL OR length(btrim(p_request_id)) < 1 OR length(p_request_id) > 300\r\n    OR p_mutation_id IS NULL OR length(btrim(p_mutation_id)) < 1 OR length(p_mutation_id) > 300\r\n    OR p_accepted IS NULL OR (p_power_uses IS NOT NULL AND (NOT p_accepted OR p_power_uses < 0)) THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_RESOLUTION';\r\n  END IF;\r\n\r\n  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{\"version\":1,\"requests\":[],\"powerUses\":{}}'::jsonb)\r\n    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;\r\n  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;\r\n  IF v_state->'version' IS DISTINCT FROM '1'::jsonb\r\n    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'\r\n    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'\r\n    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';\r\n  END IF;\r\n\r\n  v_resolutions := coalesce(v_state->'resolutions', '[]'::jsonb);\r\n  SELECT entry INTO v_resolution FROM jsonb_array_elements(v_resolutions) AS r(entry)\r\n    WHERE entry->>'requestId' = p_request_id LIMIT 1;\r\n  IF FOUND THEN\r\n    RETURN jsonb_build_object('status', 'already-resolved', 'state', v_state, 'resolution', v_resolution);\r\n  END IF;\r\n\r\n  SELECT entry INTO v_request FROM jsonb_array_elements(v_state->'requests') AS r(entry)\r\n    WHERE entry->>'id' = p_request_id LIMIT 1;\r\n  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'missing', 'state', v_state); END IF;\r\n  v_role := CASE v_request->>'kind'\r\n    WHEN 't05-copy' THEN 't05' WHEN 't09-resurrect' THEN 't09' WHEN 'v10-assassinate' THEN 'v10'\r\n    WHEN 'v18-resurrect' THEN 'v18' WHEN 'v23-web' THEN 'v23' END;\r\n  v_actor := v_request->>'actorPlayerId';\r\n  IF v_role IS NULL OR v_actor IS NULL THEN RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED'; END IF;\r\n\r\n  v_resolution := jsonb_build_object('requestId', p_request_id, 'mutationId', p_mutation_id, 'accepted', p_accepted);\r\n  v_power_uses := v_state->'powerUses';\r\n  IF p_power_uses IS NOT NULL THEN\r\n    v_resolution := v_resolution || jsonb_build_object('uses', p_power_uses);\r\n    v_power_uses := jsonb_set(v_power_uses, ARRAY[v_role],\r\n      coalesce(v_power_uses->v_role, '{}'::jsonb) || jsonb_build_object(v_actor, p_power_uses));\r\n  END IF;\r\n  v_resolutions := v_resolutions || jsonb_build_array(v_resolution);\r\n  -- Bound the acknowledgement history included in each room update.\r\n  WHILE jsonb_array_length(v_resolutions) > 32 LOOP v_resolutions := v_resolutions - 0; END LOOP;\r\n  SELECT coalesce(jsonb_agg(entry ORDER BY position), '[]'::jsonb) INTO v_requests\r\n    FROM jsonb_array_elements(v_state->'requests') WITH ORDINALITY AS r(entry, position)\r\n    WHERE entry->>'id' IS DISTINCT FROM p_request_id;\r\n  v_state := v_state || jsonb_build_object('requests', v_requests, 'powerUses', v_power_uses,\r\n    'resolutions', v_resolutions, 'revision', coalesce((v_state->>'revision')::bigint, 0) + 1);\r\n  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;\r\n  RETURN jsonb_build_object('status', 'resolved', 'state', v_state, 'resolution', v_resolution);\r\nEND;\r\n$function$\n"
        },
        {
            "acl": null,
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=public"
            ],
            "bodyMd5": "bf04e8bfc537df87048d7ddd874ddbda",
            "signature": "cleanup_old_rooms(interval)",
            "definition": "CREATE OR REPLACE FUNCTION public.cleanup_old_rooms(retention interval DEFAULT '5 days'::interval)\n RETURNS integer\n LANGUAGE plpgsql\n SET search_path TO 'public'\nAS $function$\r\nDECLARE\r\n  deleted_count integer;\r\nBEGIN\r\n  DELETE FROM public.rooms\r\n  WHERE last_activity_at < now() - retention;\r\n\r\n  GET DIAGNOSTICS deleted_count = ROW_COUNT;\r\n  RETURN deleted_count;\r\nEND;\r\n$function$\n"
        },
        {
            "acl": [
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres",
                "service_role=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "133548483f21e8d6ed240121058c1135",
            "signature": "read_gm_checkpoint(uuid)",
            "definition": "CREATE OR REPLACE FUNCTION public.read_gm_checkpoint(p_room_id uuid)\n RETURNS jsonb\n LANGUAGE sql\n STABLE\n SET search_path TO ''\nAS $function$\r\n  SELECT jsonb_build_object(\r\n    'revision', coalesce(c.revision, 0),\r\n    'commandId', c.command_id,\r\n    'checkpoint', c.checkpoint,\r\n    'phaseState', r.phase_state,\r\n    'timerState', r.timer_state,\r\n    'timerDefaults', r.timer_defaults,\r\n    'playerActionState', r.player_action_state\r\n  )\r\n  FROM public.rooms AS r\r\n  LEFT JOIN public.gm_checkpoints AS c ON c.room_id = r.id\r\n  WHERE r.id = p_room_id\r\n$function$\n"
        },
        {
            "acl": [
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres",
                "service_role=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "e8d503c23a0be775656ab5a934e282a1",
            "signature": "sync_room_player_actions(uuid,bigint,text[],jsonb)",
            "definition": "CREATE OR REPLACE FUNCTION public.sync_room_player_actions(p_room_id uuid, p_expected_revision bigint, p_remove_request_ids text[] DEFAULT NULL::text[], p_power_uses jsonb DEFAULT NULL::jsonb)\n RETURNS jsonb\n LANGUAGE plpgsql\n SET search_path TO ''\nAS $function$\r\nDECLARE\r\n  v_state jsonb;\r\n  v_revision bigint;\r\n  v_requests jsonb;\r\n  v_power_uses jsonb;\r\n  v_role text;\r\n  v_uses_by_player jsonb;\r\nBEGIN\r\n  IF p_expected_revision IS NULL OR p_expected_revision < 0\r\n    OR EXISTS (SELECT 1 FROM unnest(p_remove_request_ids) AS r(id) WHERE id IS NULL OR length(btrim(id)) < 1 OR length(id) > 300)\r\n    OR (p_power_uses IS NOT NULL AND jsonb_typeof(p_power_uses) IS DISTINCT FROM 'object') THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';\r\n  END IF;\r\n  FOR v_role, v_uses_by_player IN SELECT key, value FROM jsonb_each(p_power_uses) LOOP\r\n    IF v_role !~ '^[a-z]{1,2}[0-9]{2}b?$' OR jsonb_typeof(v_uses_by_player) IS DISTINCT FROM 'object' THEN\r\n      RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';\r\n    END IF;\r\n    IF EXISTS (SELECT 1 FROM jsonb_each(v_uses_by_player) AS use_count\r\n        WHERE jsonb_typeof(use_count.value) IS DISTINCT FROM 'number'\r\n          OR use_count.value::numeric NOT BETWEEN 0 AND 2147483647\r\n          OR trunc(use_count.value::numeric) <> use_count.value::numeric) THEN\r\n      RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';\r\n    END IF;\r\n  END LOOP;\r\n\r\n  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{\"version\":1,\"requests\":[],\"powerUses\":{}}'::jsonb)\r\n    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;\r\n  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;\r\n  IF v_state->'version' IS DISTINCT FROM '1'::jsonb\r\n    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'\r\n    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'\r\n    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';\r\n  END IF;\r\n\r\n  v_revision := coalesce((v_state->>'revision')::bigint, 0);\r\n  IF v_revision <> p_expected_revision THEN RETURN jsonb_build_object('status', 'stale', 'state', v_state); END IF;\r\n  SELECT coalesce(jsonb_agg(entry ORDER BY position), '[]'::jsonb) INTO v_requests\r\n    FROM jsonb_array_elements(v_state->'requests') WITH ORDINALITY AS r(entry, position)\r\n    WHERE NOT coalesce(entry->>'id' = ANY (p_remove_request_ids), false);\r\n  v_power_uses := (v_state->'powerUses') || coalesce(p_power_uses, '{}'::jsonb);\r\n  IF v_requests = v_state->'requests' AND v_power_uses = v_state->'powerUses' THEN\r\n    RETURN jsonb_build_object('status', 'unchanged', 'state', v_state);\r\n  END IF;\r\n  v_state := v_state || jsonb_build_object('requests', v_requests, 'powerUses', v_power_uses, 'revision', v_revision + 1);\r\n  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;\r\n  RETURN jsonb_build_object('status', 'synced', 'state', v_state);\r\nEND;\r\n$function$\n"
        }
    ],
    "constraints": [
        {
            "name": "gm_checkpoints_checkpoint_check",
            "table": "gm_checkpoints",
            "validated": true,
            "definition": "CHECK ((checkpoint -> 'version'::text) = '2'::jsonb)"
        },
        {
            "name": "gm_checkpoints_command_id_check",
            "table": "gm_checkpoints",
            "validated": true,
            "definition": "CHECK (length(command_id) >= 1 AND length(command_id) <= 100)"
        },
        {
            "name": "gm_checkpoints_pkey",
            "table": "gm_checkpoints",
            "validated": true,
            "definition": "PRIMARY KEY (room_id)"
        },
        {
            "name": "gm_checkpoints_revision_check",
            "table": "gm_checkpoints",
            "validated": true,
            "definition": "CHECK (revision > 0)"
        },
        {
            "name": "gm_checkpoints_room_id_fkey",
            "table": "gm_checkpoints",
            "validated": true,
            "definition": "FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE"
        },
        {
            "name": "players_pkey",
            "table": "players",
            "validated": true,
            "definition": "PRIMARY KEY (id)"
        },
        {
            "name": "players_room_id_fkey",
            "table": "players",
            "validated": true,
            "definition": "FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE"
        },
        {
            "name": "players_traveller_alignment_check",
            "table": "players",
            "validated": true,
            "definition": "CHECK (traveller_alignment IS NULL OR (traveller_alignment = ANY (ARRAY['villager'::text, 'evil'::text])))"
        },
        {
            "name": "players_traveller_fields_check",
            "table": "players",
            "validated": true,
            "definition": "CHECK (is_traveller AND traveller_state IS NOT NULL OR NOT is_traveller AND traveller_state IS NULL AND traveller_role IS NULL AND traveller_alignment IS NULL)"
        },
        {
            "name": "players_traveller_state_check",
            "table": "players",
            "validated": true,
            "definition": "CHECK (traveller_state IS NULL OR (traveller_state = ANY (ARRAY['requested'::text, 'assigning'::text, 'revealing'::text, 'ready'::text, 'placed'::text, 'denied'::text, 'exiled'::text])))"
        },
        {
            "name": "rooms_code_key",
            "table": "rooms",
            "validated": true,
            "definition": "UNIQUE (code)"
        },
        {
            "name": "rooms_pkey",
            "table": "rooms",
            "validated": true,
            "definition": "PRIMARY KEY (id)"
        },
        {
            "name": "rooms_status_check",
            "table": "rooms",
            "validated": true,
            "definition": "CHECK (status = ANY (ARRAY['lobby'::text, 'assigning'::text, 'playing'::text, 'finished'::text]))"
        }
    ],
    "schemaUsage": [
        {
            "role": "anon",
            "publicUsage": true
        },
        {
            "role": "authenticated",
            "publicUsage": true
        },
        {
            "role": "service_role",
            "publicUsage": true
        }
    ],
    "tableGrants": [
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "DELETE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "DELETE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "DELETE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "DELETE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "DELETE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "DELETE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "DELETE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        }
    ],
    "serverVersion": "17.11",
    "finalFunctionMatches": [
        {
            "exists": true,
            "signature": "public.get_server_time()",
            "matchesRepositoryFinal": true
        },
        {
            "exists": true,
            "signature": "public.transition_room_timer(uuid,text,bigint,text,text,integer,boolean,integer)",
            "matchesRepositoryFinal": true
        },
        {
            "exists": false,
            "signature": "public.is_checkpoint_json(jsonb,integer)",
            "matchesRepositoryFinal": false
        },
        {
            "exists": false,
            "signature": "public.is_gameplay_checkpoint(jsonb)",
            "matchesRepositoryFinal": false
        },
        {
            "exists": false,
            "signature": "public.player_action_role(text)",
            "matchesRepositoryFinal": false
        },
        {
            "exists": true,
            "signature": "public.submit_room_player_action(uuid,jsonb)",
            "matchesRepositoryFinal": false
        },
        {
            "exists": true,
            "signature": "public.resolve_room_player_action(uuid,text,text,boolean,integer)",
            "matchesRepositoryFinal": false
        },
        {
            "exists": true,
            "signature": "public.sync_room_player_actions(uuid,bigint,text[],jsonb)",
            "matchesRepositoryFinal": false
        },
        {
            "exists": true,
            "signature": "public.read_gm_checkpoint(uuid)",
            "matchesRepositoryFinal": true
        },
        {
            "exists": true,
            "signature": "public.commit_gm_checkpoint(uuid,jsonb)",
            "matchesRepositoryFinal": false
        }
    ],
    "migrationHistoryTableExists": true
}

Copy:
{
    "tables": [
        {
            "owner": "postgres",
            "relacl": [
                "postgres=arwdDxtm/postgres",
                "anon=arwDxtm/postgres",
                "authenticated=arwDxtm/postgres",
                "service_role=arwDxtm/postgres"
            ],
            "nspname": "public",
            "relname": "gm_checkpoints",
            "relrowsecurity": true,
            "relforcerowsecurity": false
        },
        {
            "owner": "postgres",
            "relacl": [
                "postgres=arwdDxtm/postgres",
                "anon=arwdDxtm/postgres",
                "authenticated=arwdDxtm/postgres",
                "service_role=Dxtm/postgres"
            ],
            "nspname": "public",
            "relname": "players",
            "relrowsecurity": true,
            "relforcerowsecurity": false
        },
        {
            "owner": "postgres",
            "relacl": [
                "postgres=arwdDxtm/postgres",
                "anon=arwDxtm/postgres",
                "authenticated=arwDxtm/postgres",
                "service_role=Dxtm/postgres"
            ],
            "nspname": "public",
            "relname": "rooms",
            "relrowsecurity": true,
            "relforcerowsecurity": false
        }
    ],
    "columns": [
        {
            "type": "uuid",
            "table": "gm_checkpoints",
            "column": "room_id",
            "default": null,
            "notNull": true
        },
        {
            "type": "bigint",
            "table": "gm_checkpoints",
            "column": "revision",
            "default": null,
            "notNull": true
        },
        {
            "type": "text",
            "table": "gm_checkpoints",
            "column": "command_id",
            "default": null,
            "notNull": true
        },
        {
            "type": "jsonb",
            "table": "gm_checkpoints",
            "column": "checkpoint",
            "default": null,
            "notNull": true
        },
        {
            "type": "uuid",
            "table": "players",
            "column": "id",
            "default": "gen_random_uuid()",
            "notNull": true
        },
        {
            "type": "uuid",
            "table": "players",
            "column": "room_id",
            "default": null,
            "notNull": true
        },
        {
            "type": "text",
            "table": "players",
            "column": "name",
            "default": null,
            "notNull": true
        },
        {
            "type": "integer",
            "table": "players",
            "column": "seat_position",
            "default": null,
            "notNull": false
        },
        {
            "type": "text",
            "table": "players",
            "column": "character",
            "default": null,
            "notNull": false
        },
        {
            "type": "boolean",
            "table": "players",
            "column": "is_alive",
            "default": "true",
            "notNull": true
        },
        {
            "type": "text",
            "table": "players",
            "column": "player_token",
            "default": "(gen_random_uuid())::text",
            "notNull": true
        },
        {
            "type": "timestamp with time zone",
            "table": "players",
            "column": "created_at",
            "default": "now()",
            "notNull": true
        },
        {
            "type": "boolean",
            "table": "players",
            "column": "is_ready",
            "default": "false",
            "notNull": true
        },
        {
            "type": "timestamp with time zone",
            "table": "players",
            "column": "last_seen_at",
            "default": "now()",
            "notNull": true
        },
        {
            "type": "boolean",
            "table": "players",
            "column": "is_traveller",
            "default": "false",
            "notNull": true
        },
        {
            "type": "text",
            "table": "players",
            "column": "traveller_state",
            "default": null,
            "notNull": false
        },
        {
            "type": "text",
            "table": "players",
            "column": "traveller_role",
            "default": null,
            "notNull": false
        },
        {
            "type": "text",
            "table": "players",
            "column": "traveller_alignment",
            "default": null,
            "notNull": false
        },
        {
            "type": "uuid",
            "table": "rooms",
            "column": "id",
            "default": "gen_random_uuid()",
            "notNull": true
        },
        {
            "type": "text",
            "table": "rooms",
            "column": "code",
            "default": null,
            "notNull": true
        },
        {
            "type": "text",
            "table": "rooms",
            "column": "status",
            "default": "'lobby'::text",
            "notNull": true
        },
        {
            "type": "text",
            "table": "rooms",
            "column": "gm_token",
            "default": "(gen_random_uuid())::text",
            "notNull": true
        },
        {
            "type": "timestamp with time zone",
            "table": "rooms",
            "column": "created_at",
            "default": "now()",
            "notNull": true
        },
        {
            "type": "text",
            "table": "rooms",
            "column": "language",
            "default": "'pt'::text",
            "notNull": true
        },
        {
            "type": "timestamp with time zone",
            "table": "rooms",
            "column": "last_activity_at",
            "default": "now()",
            "notNull": true
        },
        {
            "type": "timestamp with time zone",
            "table": "rooms",
            "column": "completed_at",
            "default": null,
            "notNull": false
        },
        {
            "type": "jsonb",
            "table": "rooms",
            "column": "phase_state",
            "default": null,
            "notNull": false
        },
        {
            "type": "jsonb",
            "table": "rooms",
            "column": "timer_state",
            "default": null,
            "notNull": false
        },
        {
            "type": "jsonb",
            "table": "rooms",
            "column": "game_over_state",
            "default": null,
            "notNull": false
        },
        {
            "type": "jsonb",
            "table": "rooms",
            "column": "timer_defaults",
            "default": "'{\"day\": 300, \"tribunal\": 180}'::jsonb",
            "notNull": true
        },
        {
            "type": "jsonb",
            "table": "rooms",
            "column": "player_action_state",
            "default": null,
            "notNull": false
        }
    ],
    "indexes": [
        {
            "name": "gm_checkpoints_pkey",
            "table": "gm_checkpoints",
            "definition": "CREATE UNIQUE INDEX gm_checkpoints_pkey ON public.gm_checkpoints USING btree (room_id)"
        },
        {
            "name": "players_pkey",
            "table": "players",
            "definition": "CREATE UNIQUE INDEX players_pkey ON public.players USING btree (id)"
        },
        {
            "name": "players_room_id_idx",
            "table": "players",
            "definition": "CREATE INDEX players_room_id_idx ON public.players USING btree (room_id)"
        },
        {
            "name": "players_room_id_name_idx",
            "table": "players",
            "definition": "CREATE INDEX players_room_id_name_idx ON public.players USING btree (room_id, lower(name))"
        },
        {
            "name": "players_room_traveller_state_idx",
            "table": "players",
            "definition": "CREATE INDEX players_room_traveller_state_idx ON public.players USING btree (room_id, traveller_state) WHERE is_traveller"
        },
        {
            "name": "rooms_pkey",
            "table": "rooms",
            "definition": "CREATE UNIQUE INDEX rooms_pkey ON public.rooms USING btree (id)"
        },
        {
            "name": "rooms_code_key",
            "table": "rooms",
            "definition": "CREATE UNIQUE INDEX rooms_code_key ON public.rooms USING btree (code)"
        },
        {
            "name": "rooms_last_activity_idx",
            "table": "rooms",
            "definition": "CREATE INDEX rooms_last_activity_idx ON public.rooms USING btree (last_activity_at)"
        }
    ],
    "database": "postgres",
    "policies": [
        {
            "cmd": "INSERT",
            "qual": null,
            "roles": [
                "anon",
                "authenticated"
            ],
            "tablename": "gm_checkpoints",
            "permissive": "PERMISSIVE",
            "policyname": "Trusted rooms can create a GM checkpoint",
            "schemaname": "public",
            "with_check": "true"
        },
        {
            "cmd": "SELECT",
            "qual": "true",
            "roles": [
                "anon",
                "authenticated"
            ],
            "tablename": "gm_checkpoints",
            "permissive": "PERMISSIVE",
            "policyname": "Trusted rooms can recover a GM checkpoint",
            "schemaname": "public",
            "with_check": null
        },
        {
            "cmd": "UPDATE",
            "qual": "true",
            "roles": [
                "anon",
                "authenticated"
            ],
            "tablename": "gm_checkpoints",
            "permissive": "PERMISSIVE",
            "policyname": "Trusted rooms can update a GM checkpoint",
            "schemaname": "public",
            "with_check": "true"
        },
        {
            "cmd": "DELETE",
            "qual": "true",
            "roles": [
                "public"
            ],
            "tablename": "players",
            "permissive": "PERMISSIVE",
            "policyname": "Anyone can delete players",
            "schemaname": "public",
            "with_check": null
        },
        {
            "cmd": "INSERT",
            "qual": null,
            "roles": [
                "public"
            ],
            "tablename": "players",
            "permissive": "PERMISSIVE",
            "policyname": "Anyone can join",
            "schemaname": "public",
            "with_check": "true"
        },
        {
            "cmd": "SELECT",
            "qual": "true",
            "roles": [
                "public"
            ],
            "tablename": "players",
            "permissive": "PERMISSIVE",
            "policyname": "Anyone can read players",
            "schemaname": "public",
            "with_check": null
        },
        {
            "cmd": "UPDATE",
            "qual": "true",
            "roles": [
                "public"
            ],
            "tablename": "players",
            "permissive": "PERMISSIVE",
            "policyname": "Anyone can update players",
            "schemaname": "public",
            "with_check": null
        },
        {
            "cmd": "INSERT",
            "qual": null,
            "roles": [
                "public"
            ],
            "tablename": "rooms",
            "permissive": "PERMISSIVE",
            "policyname": "Anyone can create rooms",
            "schemaname": "public",
            "with_check": "true"
        },
        {
            "cmd": "SELECT",
            "qual": "true",
            "roles": [
                "public"
            ],
            "tablename": "rooms",
            "permissive": "PERMISSIVE",
            "policyname": "Anyone can read rooms",
            "schemaname": "public",
            "with_check": null
        },
        {
            "cmd": "UPDATE",
            "qual": "true",
            "roles": [
                "public"
            ],
            "tablename": "rooms",
            "permissive": "PERMISSIVE",
            "policyname": "GM can update rooms",
            "schemaname": "public",
            "with_check": null
        }
    ],
    "realtime": [
        {
            "pubname": "supabase_realtime",
            "attnames": [
                "id",
                "code",
                "status",
                "gm_token",
                "created_at",
                "language",
                "last_activity_at",
                "completed_at",
                "phase_state",
                "timer_state",
                "game_over_state",
                "timer_defaults",
                "player_action_state"
            ],
            "rowfilter": null,
            "tablename": "rooms",
            "schemaname": "public"
        },
        {
            "pubname": "supabase_realtime",
            "attnames": [
                "id",
                "room_id",
                "name",
                "seat_position",
                "character",
                "is_alive",
                "player_token",
                "created_at",
                "is_ready",
                "last_seen_at",
                "is_traveller",
                "traveller_state",
                "traveller_role",
                "traveller_alignment"
            ],
            "rowfilter": null,
            "tablename": "players",
            "schemaname": "public"
        }
    ],
    "triggers": [
        {
            "name": "touch_players_room_activity",
            "table": "players",
            "enabled": "O",
            "definition": "CREATE TRIGGER touch_players_room_activity AFTER INSERT OR DELETE OR UPDATE ON public.players FOR EACH ROW EXECUTE FUNCTION touch_room_activity()"
        },
        {
            "name": "touch_rooms_activity",
            "table": "rooms",
            "enabled": "O",
            "definition": "CREATE TRIGGER touch_rooms_activity BEFORE UPDATE ON public.rooms FOR EACH ROW EXECUTE FUNCTION touch_room_activity()"
        }
    ],
    "functions": [
        {
            "acl": [
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres",
                "service_role=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "6fec1fd920f79b62d8654af40fa15468",
            "signature": "submit_room_player_action(uuid,jsonb)",
            "definition": "CREATE OR REPLACE FUNCTION public.submit_room_player_action(p_room_id uuid, p_request jsonb)\n RETURNS jsonb\n LANGUAGE plpgsql\n SET search_path TO ''\nAS $function$\r\nDECLARE\r\n  v_state jsonb;\r\n  v_id text := p_request->>'id';\r\n  v_kind text := p_request->>'kind';\r\n  v_actor text := p_request->>'actorPlayerId';\r\n  v_target text := p_request->>'targetPlayerId';\r\n  v_requests jsonb;\r\nBEGIN\r\n  IF jsonb_typeof(p_request) IS DISTINCT FROM 'object'\r\n    OR jsonb_typeof(p_request->'id') IS DISTINCT FROM 'string'\r\n    OR length(btrim(v_id)) < 1 OR length(v_id) > 300\r\n    OR v_kind IS NULL OR v_kind NOT IN ('t05-copy', 't09-resurrect', 'v10-assassinate', 'v18-resurrect', 'v23-web')\r\n    OR jsonb_typeof(p_request->'actorPlayerId') IS DISTINCT FROM 'string'\r\n    OR jsonb_typeof(p_request->'targetPlayerId') IS DISTINCT FROM 'string' THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_REQUEST';\r\n  END IF;\r\n\r\n  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{\"version\":1,\"requests\":[],\"powerUses\":{}}'::jsonb)\r\n    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;\r\n  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;\r\n  IF v_state->'version' IS DISTINCT FROM '1'::jsonb\r\n    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'\r\n    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'\r\n    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';\r\n  END IF;\r\n\r\n  IF NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND id::text = v_actor) THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_ACTOR';\r\n  END IF;\r\n  IF v_kind = 't09-resurrect' THEN\r\n    IF v_target !~ '^[a-z]{1,2}[0-9]{2}b?$' THEN RAISE EXCEPTION 'PLAYER_ACTION_INVALID_TARGET'; END IF;\r\n  ELSIF NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND id::text = v_target) THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_TARGET';\r\n  END IF;\r\n\r\n  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_state->'resolutions') AS r(entry) WHERE entry->>'requestId' = v_id) THEN\r\n    RETURN jsonb_build_object('status', 'already-resolved', 'state', v_state);\r\n  END IF;\r\n  v_requests := v_state->'requests';\r\n  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_requests) AS r(entry)\r\n      WHERE entry->>'id' = v_id OR (entry->>'actorPlayerId' = v_actor AND entry->>'kind' = v_kind)) THEN\r\n    RETURN jsonb_build_object('status', 'already-pending', 'state', v_state);\r\n  END IF;\r\n  IF jsonb_array_length(v_requests) >= 200 THEN RAISE EXCEPTION 'PLAYER_ACTION_TOO_MANY_REQUESTS'; END IF;\r\n\r\n  v_requests := v_requests || jsonb_build_array(jsonb_build_object('id', v_id, 'kind', v_kind,\r\n    'actorPlayerId', v_actor, 'targetPlayerId', v_target,\r\n    'requestedAt', floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint));\r\n  v_state := v_state || jsonb_build_object('requests', v_requests,\r\n    'revision', coalesce((v_state->>'revision')::bigint, 0) + 1);\r\n  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;\r\n  RETURN jsonb_build_object('status', 'submitted', 'state', v_state);\r\nEND;\r\n$function$\n"
        },
        {
            "acl": [
                "=X/postgres",
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "7adc4f5406f813abc45cac4afc2f1ee7",
            "signature": "transition_room_timer(uuid,text,bigint,text,text,integer,boolean,integer)",
            "definition": "CREATE OR REPLACE FUNCTION public.transition_room_timer(p_room_id uuid, p_action text, p_expected_revision bigint, p_mutation_id text, p_phase text DEFAULT NULL::text, p_phase_number integer DEFAULT NULL::integer, p_beginner_mode boolean DEFAULT NULL::boolean, p_duration_seconds integer DEFAULT NULL::integer)\n RETURNS jsonb\n LANGUAGE plpgsql\n SET search_path TO ''\nAS $function$\r\nDECLARE\r\n  v_room public.rooms%ROWTYPE;\r\n  v_phase jsonb;\r\n  v_timer jsonb;\r\n  v_defaults jsonb;\r\n  v_revision bigint;\r\n  v_now_ms bigint;\r\n  v_deadline_ms bigint;\r\n  v_remaining_ms bigint;\r\n  v_default_seconds integer;\r\n  v_phase_changed boolean := false;\r\n  v_timer_changed boolean := false;\r\n  v_changed boolean;\r\nBEGIN\r\n  IF p_action IS NULL OR p_action NOT IN ('set_phase', 'start', 'pause', 'reset', 'set_duration', 'complete')\r\n    OR p_mutation_id IS NULL OR length(p_mutation_id) NOT BETWEEN 1 AND 100\r\n    OR p_expected_revision IS NULL OR p_expected_revision < 0 THEN\r\n    RAISE EXCEPTION 'TIMER_INVALID_COMMAND';\r\n  END IF;\r\n\r\n  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;\r\n  IF NOT FOUND THEN RAISE EXCEPTION 'TIMER_ROOM_NOT_FOUND'; END IF;\r\n\r\n  v_phase := v_room.phase_state;\r\n  v_timer := v_room.timer_state;\r\n  v_defaults := coalesce(v_room.timer_defaults, '{}'::jsonb);\r\n  IF v_timer IS NOT NULL AND (v_timer->>'version') IS DISTINCT FROM '2' THEN\r\n    RAISE EXCEPTION 'TIMER_STATE_UNSUPPORTED';\r\n  END IF;\r\n  v_revision := coalesce((v_timer->>'revision')::bigint, 0);\r\n  v_now_ms := floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;\r\n\r\n  -- A lost response may cause the same request to arrive again. Never repeat its write.\r\n  IF v_timer->>'lastMutationId' = p_mutation_id THEN\r\n    RETURN jsonb_build_object('phaseState', v_phase, 'timerState', v_timer,\r\n      'timerDefaults', v_defaults, 'serverNowMs', v_now_ms, 'changed', false);\r\n  END IF;\r\n  IF v_revision <> p_expected_revision THEN RAISE EXCEPTION 'TIMER_STALE_REVISION'; END IF;\r\n\r\n  IF p_action = 'set_phase' THEN\r\n    IF p_phase IS NULL OR p_phase NOT IN ('night', 'day', 'tribunal')\r\n      OR p_phase_number IS NULL OR p_phase_number < 1 OR p_beginner_mode IS NULL THEN\r\n      RAISE EXCEPTION 'TIMER_INVALID_PHASE';\r\n    END IF;\r\n    v_phase_changed := v_phase IS NULL OR (v_phase->>'phase') IS DISTINCT FROM p_phase\r\n      OR (v_phase->>'number')::integer IS DISTINCT FROM p_phase_number;\r\n    v_phase := jsonb_build_object('phase', p_phase, 'number', p_phase_number,\r\n      'beginnerMode', p_beginner_mode);\r\n    IF v_phase_changed OR v_timer IS NULL OR (v_timer->>'phase') IS DISTINCT FROM p_phase\r\n      OR (v_timer->>'phaseNumber')::integer IS DISTINCT FROM p_phase_number THEN\r\n      IF p_phase = 'night' THEN\r\n        v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,\r\n          'phase', 'night', 'phaseNumber', p_phase_number, 'status', 'inactive',\r\n          'remainingMs', 0, 'deadlineAt', NULL, 'lastMutationId', p_mutation_id);\r\n      ELSE\r\n        v_default_seconds := coalesce((v_defaults->>p_phase)::integer,\r\n          CASE p_phase WHEN 'day' THEN 300 ELSE 180 END);\r\n        IF v_default_seconds NOT BETWEEN 1 AND 1859 THEN\r\n          v_default_seconds := CASE p_phase WHEN 'day' THEN 300 ELSE 180 END;\r\n        END IF;\r\n        v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,\r\n          'phase', p_phase, 'phaseNumber', p_phase_number, 'status', 'paused',\r\n          'remainingMs', v_default_seconds * 1000, 'deadlineAt', NULL,\r\n          'lastMutationId', p_mutation_id);\r\n      END IF;\r\n      v_timer_changed := true;\r\n    ELSIF v_phase IS DISTINCT FROM v_room.phase_state THEN\r\n      -- A mode-only phase edit still advances the revision, so an older edit cannot overwrite it.\r\n      v_timer := v_timer || jsonb_build_object('revision', v_revision + 1,\r\n        'lastMutationId', p_mutation_id);\r\n      v_timer_changed := true;\r\n    END IF;\r\n  ELSE\r\n    IF p_phase IS NULL OR p_phase NOT IN ('day', 'tribunal')\r\n      OR p_phase_number IS NULL OR p_phase_number < 1\r\n      OR (v_phase->>'phase') IS DISTINCT FROM p_phase\r\n      OR (v_phase->>'number')::integer IS DISTINCT FROM p_phase_number\r\n      OR v_timer IS NULL OR (v_timer->>'phase') IS DISTINCT FROM p_phase\r\n      OR (v_timer->>'phaseNumber')::integer IS DISTINCT FROM p_phase_number THEN\r\n      RAISE EXCEPTION 'TIMER_PHASE_MISMATCH';\r\n    END IF;\r\n    v_default_seconds := coalesce((v_defaults->>p_phase)::integer,\r\n      CASE p_phase WHEN 'day' THEN 300 ELSE 180 END);\r\n    IF v_default_seconds NOT BETWEEN 1 AND 1859 THEN\r\n      v_default_seconds := CASE p_phase WHEN 'day' THEN 300 ELSE 180 END;\r\n    END IF;\r\n    IF p_action = 'set_duration' THEN\r\n      IF p_duration_seconds IS NULL OR p_duration_seconds NOT BETWEEN 1 AND 1859 THEN\r\n        RAISE EXCEPTION 'TIMER_INVALID_DURATION';\r\n      END IF;\r\n      v_defaults := jsonb_set(v_defaults, ARRAY[p_phase], to_jsonb(p_duration_seconds), true);\r\n      IF v_timer->>'status' IS DISTINCT FROM 'paused'\r\n        OR (v_timer->>'remainingMs')::bigint IS DISTINCT FROM p_duration_seconds::bigint * 1000 THEN\r\n        v_remaining_ms := p_duration_seconds::bigint * 1000;\r\n        v_timer_changed := true;\r\n      ELSIF v_defaults IS DISTINCT FROM v_room.timer_defaults THEN\r\n        -- A default-only edit must also invalidate commands based on the old revision.\r\n        v_timer := v_timer || jsonb_build_object('revision', v_revision + 1,\r\n          'lastMutationId', p_mutation_id);\r\n      END IF;\r\n    ELSIF p_action = 'reset' THEN\r\n      IF v_timer->>'status' IS DISTINCT FROM 'paused'\r\n        OR (v_timer->>'remainingMs')::bigint IS DISTINCT FROM v_default_seconds::bigint * 1000 THEN\r\n        v_remaining_ms := v_default_seconds::bigint * 1000;\r\n        v_timer_changed := true;\r\n      END IF;\r\n    ELSIF p_action = 'start' THEN\r\n      IF v_timer->>'status' = 'running' THEN\r\n        v_deadline_ms := floor(extract(epoch FROM (v_timer->>'deadlineAt')::timestamptz) * 1000)::bigint;\r\n      END IF;\r\n      IF v_timer->>'status' IS DISTINCT FROM 'running' OR v_deadline_ms <= v_now_ms THEN\r\n        v_remaining_ms := CASE WHEN v_timer->>'status' = 'paused'\r\n          AND (v_timer->>'remainingMs')::bigint > 0\r\n          THEN (v_timer->>'remainingMs')::bigint ELSE v_default_seconds::bigint * 1000 END;\r\n        v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,\r\n          'phase', p_phase, 'phaseNumber', p_phase_number, 'status', 'running',\r\n          'remainingMs', v_remaining_ms,\r\n          'deadlineAt', to_timestamp((v_now_ms + v_remaining_ms) / 1000.0),\r\n          'lastMutationId', p_mutation_id);\r\n        v_timer_changed := true;\r\n      END IF;\r\n    ELSIF p_action IN ('pause', 'complete') AND v_timer->>'status' = 'running' THEN\r\n      v_deadline_ms := floor(extract(epoch FROM (v_timer->>'deadlineAt')::timestamptz) * 1000)::bigint;\r\n      v_remaining_ms := greatest(0, v_deadline_ms - v_now_ms);\r\n      IF p_action = 'pause' OR v_remaining_ms = 0 THEN\r\n        v_timer_changed := true;\r\n      END IF;\r\n    END IF;\r\n\r\n    IF v_timer_changed AND p_action IN ('reset', 'set_duration', 'pause', 'complete') THEN\r\n      v_timer := jsonb_build_object('version', 2, 'revision', v_revision + 1,\r\n        'phase', p_phase, 'phaseNumber', p_phase_number,\r\n        'status', CASE WHEN v_remaining_ms = 0 THEN 'done' ELSE 'paused' END,\r\n        'remainingMs', v_remaining_ms, 'deadlineAt', NULL,\r\n        'lastMutationId', p_mutation_id);\r\n    END IF;\r\n  END IF;\r\n\r\n  v_changed := v_phase IS DISTINCT FROM v_room.phase_state\r\n    OR v_timer IS DISTINCT FROM v_room.timer_state\r\n    OR v_defaults IS DISTINCT FROM v_room.timer_defaults;\r\n  IF v_changed THEN\r\n    UPDATE public.rooms SET phase_state = v_phase, timer_state = v_timer,\r\n      timer_defaults = v_defaults WHERE id = p_room_id;\r\n  END IF;\r\n  RETURN jsonb_build_object('phaseState', v_phase, 'timerState', v_timer,\r\n    'timerDefaults', v_defaults, 'serverNowMs', v_now_ms, 'changed', v_changed);\r\nEND;\r\n$function$\n"
        },
        {
            "acl": [
                "=X/postgres",
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "0ab464bd2779eee841fa9b273715eb23",
            "signature": "get_server_time()",
            "definition": "CREATE OR REPLACE FUNCTION public.get_server_time()\n RETURNS bigint\n LANGUAGE sql\n SET search_path TO ''\nAS $function$\r\n  SELECT floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;\r\n$function$\n"
        },
        {
            "acl": null,
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=public"
            ],
            "bodyMd5": "abdd4f9128bd3dc425bccd3e105a4a5e",
            "signature": "touch_room_activity()",
            "definition": "CREATE OR REPLACE FUNCTION public.touch_room_activity()\n RETURNS trigger\n LANGUAGE plpgsql\n SET search_path TO 'public'\nAS $function$\nBEGIN\n  IF TG_TABLE_NAME = 'rooms' THEN\n    NEW.last_activity_at = now();\n\n    IF NEW.status = 'finished' AND OLD.status IS DISTINCT FROM NEW.status THEN\n      NEW.completed_at = now();\n    END IF;\n\n    RETURN NEW;\n  END IF;\n\n  UPDATE public.rooms\n  SET last_activity_at = now()\n  WHERE id = COALESCE(NEW.room_id, OLD.room_id);\n\n  RETURN COALESCE(NEW, OLD);\nEND;\n$function$\n"
        },
        {
            "acl": [
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres",
                "service_role=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "d69562a507027fe56653a332612095fb",
            "signature": "commit_gm_checkpoint(uuid,jsonb)",
            "definition": "CREATE OR REPLACE FUNCTION public.commit_gm_checkpoint(p_room_id uuid, p_command jsonb)\n RETURNS jsonb\n LANGUAGE plpgsql\n SET search_path TO ''\nAS $function$\r\nDECLARE\r\n  v_room public.rooms%ROWTYPE;\r\n  v_saved public.gm_checkpoints%ROWTYPE;\r\n  v_revision bigint;\r\n  v_expected bigint;\r\n  v_command_id text := p_command->>'id';\r\n  v_checkpoint jsonb := p_command->'checkpoint';\r\n  v_phase jsonb := p_command->'phase';\r\n  v_action jsonb := p_command->'decision';\r\n  v_players jsonb := coalesce(p_command->'players', '[]'::jsonb);\r\n  v_patch jsonb;\r\n  v_player_id uuid;\r\n  v_action_result jsonb;\r\n  v_timer_result jsonb;\r\n  v_status text := p_command->>'roomStatus';\r\n  v_game_over jsonb := p_command->'gameOver';\r\nBEGIN\r\n  IF jsonb_typeof(p_command) IS DISTINCT FROM 'object'\r\n    OR jsonb_typeof(p_command->'id') IS DISTINCT FROM 'string'\r\n    OR length(btrim(v_command_id)) NOT BETWEEN 1 AND 100\r\n    OR jsonb_typeof(p_command->'expectedRevision') IS DISTINCT FROM 'number'\r\n    OR (p_command->>'expectedRevision') !~ '^[0-9]{1,16}$'\r\n    OR jsonb_typeof(v_checkpoint) IS DISTINCT FROM 'object'\r\n    OR v_checkpoint->'version' IS DISTINCT FROM '2'::jsonb\r\n    OR jsonb_typeof(v_checkpoint->'state') IS DISTINCT FROM 'object'\r\n    OR octet_length(v_checkpoint::text) > 750000\r\n    OR jsonb_typeof(v_players) IS DISTINCT FROM 'array'\r\n    OR (v_status IS NOT NULL AND v_status NOT IN ('playing', 'lobby', 'finished'))\r\n    OR (v_game_over IS NOT NULL AND (v_status IS DISTINCT FROM 'finished'\r\n      OR jsonb_typeof(v_game_over) IS DISTINCT FROM 'object')) THEN\r\n    RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_COMMAND';\r\n  END IF;\r\n  IF jsonb_array_length(v_players) > 100 THEN RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_ROSTER'; END IF;\r\n  v_expected := (p_command->>'expectedRevision')::bigint;\r\n\r\n  -- Use the same first lock as the timer and queue RPCs.\r\n  SELECT * INTO v_room FROM public.rooms WHERE id = p_room_id FOR UPDATE;\r\n  IF NOT FOUND THEN RAISE EXCEPTION 'GM_CHECKPOINT_ROOM_NOT_FOUND'; END IF;\r\n  SELECT * INTO v_saved FROM public.gm_checkpoints WHERE room_id = p_room_id;\r\n  v_revision := coalesce(v_saved.revision, 0);\r\n  IF v_saved.command_id = v_command_id THEN\r\n    RETURN jsonb_build_object('status', 'duplicate', 'revision', v_revision, 'commandId', v_command_id,\r\n      'phaseState', v_room.phase_state, 'timerState', v_room.timer_state, 'timerDefaults', v_room.timer_defaults,\r\n      'playerActionState', v_room.player_action_state);\r\n  END IF;\r\n  IF v_revision <> v_expected THEN\r\n    RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);\r\n  END IF;\r\n\r\n  IF v_phase IS NOT NULL THEN\r\n    IF jsonb_typeof(v_phase) IS DISTINCT FROM 'object'\r\n      OR jsonb_typeof(v_phase->'expectedTimerRevision') IS DISTINCT FROM 'number'\r\n      OR (v_phase->>'expectedTimerRevision') !~ '^[0-9]{1,16}$'\r\n      OR jsonb_typeof(v_phase->'number') IS DISTINCT FROM 'number'\r\n      OR (v_phase->>'number') !~ '^[0-9]{1,6}$'\r\n      OR jsonb_typeof(v_phase->'beginnerMode') IS DISTINCT FROM 'boolean' THEN\r\n      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_PHASE';\r\n    END IF;\r\n    IF coalesce((v_room.timer_state->>'revision')::bigint, 0) <> (v_phase->>'expectedTimerRevision')::bigint THEN\r\n      RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);\r\n    END IF;\r\n  END IF;\r\n\r\n  IF v_action IS NOT NULL THEN\r\n    IF jsonb_typeof(v_action) IS DISTINCT FROM 'object'\r\n      OR jsonb_typeof(v_action->'requestId') IS DISTINCT FROM 'string'\r\n      OR jsonb_typeof(v_action->'accepted') IS DISTINCT FROM 'boolean'\r\n      OR (v_action ? 'uses' AND (jsonb_typeof(v_action->'uses') IS DISTINCT FROM 'number'\r\n        OR (v_action->>'uses') !~ '^[0-9]{1,9}$')) THEN\r\n      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_DECISION';\r\n    END IF;\r\n    v_action_result := public.resolve_room_player_action(p_room_id, v_action->>'requestId',\r\n      v_command_id, (v_action->>'accepted')::boolean, (v_action->>'uses')::integer);\r\n    IF v_action_result->>'status' <> 'resolved' THEN\r\n      RETURN jsonb_build_object('status', 'stale', 'revision', v_revision);\r\n    END IF;\r\n  END IF;\r\n\r\n  FOR v_patch IN SELECT value FROM jsonb_array_elements(v_players) LOOP\r\n    IF jsonb_typeof(v_patch) IS DISTINCT FROM 'object' OR jsonb_typeof(v_patch->'id') IS DISTINCT FROM 'string'\r\n      OR v_patch - ARRAY['id', 'is_alive', 'character', 'traveller_state'] <> '{}'::jsonb\r\n      OR NOT (v_patch ? 'is_alive' OR v_patch ? 'character' OR v_patch ? 'traveller_state')\r\n      OR (v_patch ? 'traveller_state' AND (\r\n        jsonb_typeof(v_patch->'traveller_state') IS DISTINCT FROM 'string'\r\n        OR v_patch->>'traveller_state' NOT IN ('placed', 'exiled')))\r\n      OR (v_patch ? 'is_alive' AND jsonb_typeof(v_patch->'is_alive') IS DISTINCT FROM 'boolean')\r\n      OR (v_patch ? 'character' AND jsonb_typeof(v_patch->'character') NOT IN ('string', 'null'))\r\n      OR length(v_patch->>'character') > 4096 THEN\r\n      RAISE EXCEPTION 'GM_CHECKPOINT_INVALID_PLAYER';\r\n    END IF;\r\n    v_player_id := (v_patch->>'id')::uuid;\r\n    UPDATE public.players SET\r\n      is_alive = CASE WHEN v_patch ? 'is_alive' THEN (v_patch->>'is_alive')::boolean ELSE is_alive END,\r\n      character = CASE WHEN v_patch ? 'character' THEN v_patch->>'character' ELSE character END,\r\n      traveller_state = CASE WHEN v_patch ? 'traveller_state' THEN v_patch->>'traveller_state' ELSE traveller_state END\r\n    WHERE id = v_player_id AND room_id = p_room_id AND (NOT v_patch ? 'traveller_state' OR is_traveller);\r\n    IF NOT FOUND THEN RAISE EXCEPTION 'GM_CHECKPOINT_PLAYER_NOT_FOUND'; END IF;\r\n  END LOOP;\r\n\r\n  IF v_phase IS NOT NULL THEN\r\n    v_timer_result := public.transition_room_timer(p_room_id, 'set_phase',\r\n      (v_phase->>'expectedTimerRevision')::bigint, v_command_id, v_phase->>'phase',\r\n      (v_phase->>'number')::integer, (v_phase->>'beginnerMode')::boolean, NULL);\r\n  END IF;\r\n  IF v_status = 'lobby' THEN\r\n    UPDATE public.players SET character = NULL, is_alive = true, is_ready = false,\r\n      is_traveller = false, traveller_state = NULL, traveller_role = NULL, traveller_alignment = NULL,\r\n      last_seen_at = now() WHERE room_id = p_room_id;\r\n    UPDATE public.rooms SET status = v_status, phase_state = NULL, timer_state = NULL,\r\n      player_action_state = NULL, game_over_state = NULL WHERE id = p_room_id;\r\n  ELSIF v_status IS NOT NULL THEN\r\n    UPDATE public.rooms SET status = v_status, game_over_state = coalesce(v_game_over, game_over_state)\r\n    WHERE id = p_room_id;\r\n  END IF;\r\n\r\n  INSERT INTO public.gm_checkpoints(room_id, revision, command_id, checkpoint)\r\n  VALUES (p_room_id, v_expected + 1, v_command_id, v_checkpoint)\r\n  ON CONFLICT (room_id) DO UPDATE SET revision = excluded.revision, command_id = excluded.command_id,\r\n    checkpoint = excluded.checkpoint;\r\n  RETURN jsonb_build_object('status', 'saved', 'revision', v_expected + 1, 'commandId', v_command_id)\r\n    || CASE WHEN v_timer_result IS NULL THEN '{}'::jsonb ELSE v_timer_result - 'changed' - 'serverNowMs' END\r\n    || CASE WHEN v_action_result IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('playerActionState', v_action_result->'state') END;\r\nEND;\r\n$function$\n"
        },
        {
            "acl": [
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres",
                "service_role=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "8f3409ef8c2e7c6a3240be00849dca92",
            "signature": "resolve_room_player_action(uuid,text,text,boolean,integer)",
            "definition": "CREATE OR REPLACE FUNCTION public.resolve_room_player_action(p_room_id uuid, p_request_id text, p_mutation_id text, p_accepted boolean, p_power_uses integer DEFAULT NULL::integer)\n RETURNS jsonb\n LANGUAGE plpgsql\n SET search_path TO ''\nAS $function$\r\nDECLARE\r\n  v_state jsonb;\r\n  v_request jsonb;\r\n  v_resolutions jsonb;\r\n  v_resolution jsonb;\r\n  v_role text;\r\n  v_actor text;\r\n  v_power_uses jsonb;\r\n  v_requests jsonb;\r\nBEGIN\r\n  IF p_request_id IS NULL OR length(btrim(p_request_id)) < 1 OR length(p_request_id) > 300\r\n    OR p_mutation_id IS NULL OR length(btrim(p_mutation_id)) < 1 OR length(p_mutation_id) > 300\r\n    OR p_accepted IS NULL OR (p_power_uses IS NOT NULL AND (NOT p_accepted OR p_power_uses < 0)) THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_RESOLUTION';\r\n  END IF;\r\n\r\n  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{\"version\":1,\"requests\":[],\"powerUses\":{}}'::jsonb)\r\n    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;\r\n  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;\r\n  IF v_state->'version' IS DISTINCT FROM '1'::jsonb\r\n    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'\r\n    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'\r\n    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';\r\n  END IF;\r\n\r\n  v_resolutions := coalesce(v_state->'resolutions', '[]'::jsonb);\r\n  SELECT entry INTO v_resolution FROM jsonb_array_elements(v_resolutions) AS r(entry)\r\n    WHERE entry->>'requestId' = p_request_id LIMIT 1;\r\n  IF FOUND THEN\r\n    RETURN jsonb_build_object('status', 'already-resolved', 'state', v_state, 'resolution', v_resolution);\r\n  END IF;\r\n\r\n  SELECT entry INTO v_request FROM jsonb_array_elements(v_state->'requests') AS r(entry)\r\n    WHERE entry->>'id' = p_request_id LIMIT 1;\r\n  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'missing', 'state', v_state); END IF;\r\n  v_role := CASE v_request->>'kind'\r\n    WHEN 't05-copy' THEN 't05' WHEN 't09-resurrect' THEN 't09' WHEN 'v10-assassinate' THEN 'v10'\r\n    WHEN 'v18-resurrect' THEN 'v18' WHEN 'v23-web' THEN 'v23' END;\r\n  v_actor := v_request->>'actorPlayerId';\r\n  IF v_role IS NULL OR v_actor IS NULL THEN RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED'; END IF;\r\n\r\n  v_resolution := jsonb_build_object('requestId', p_request_id, 'mutationId', p_mutation_id, 'accepted', p_accepted);\r\n  v_power_uses := v_state->'powerUses';\r\n  IF p_power_uses IS NOT NULL THEN\r\n    v_resolution := v_resolution || jsonb_build_object('uses', p_power_uses);\r\n    v_power_uses := jsonb_set(v_power_uses, ARRAY[v_role],\r\n      coalesce(v_power_uses->v_role, '{}'::jsonb) || jsonb_build_object(v_actor, p_power_uses));\r\n  END IF;\r\n  v_resolutions := v_resolutions || jsonb_build_array(v_resolution);\r\n  -- Bound the acknowledgement history included in each room update.\r\n  WHILE jsonb_array_length(v_resolutions) > 32 LOOP v_resolutions := v_resolutions - 0; END LOOP;\r\n  SELECT coalesce(jsonb_agg(entry ORDER BY position), '[]'::jsonb) INTO v_requests\r\n    FROM jsonb_array_elements(v_state->'requests') WITH ORDINALITY AS r(entry, position)\r\n    WHERE entry->>'id' IS DISTINCT FROM p_request_id;\r\n  v_state := v_state || jsonb_build_object('requests', v_requests, 'powerUses', v_power_uses,\r\n    'resolutions', v_resolutions, 'revision', coalesce((v_state->>'revision')::bigint, 0) + 1);\r\n  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;\r\n  RETURN jsonb_build_object('status', 'resolved', 'state', v_state, 'resolution', v_resolution);\r\nEND;\r\n$function$\n"
        },
        {
            "acl": [
                "=X/postgres",
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=public"
            ],
            "bodyMd5": "bf04e8bfc537df87048d7ddd874ddbda",
            "signature": "cleanup_old_rooms(interval)",
            "definition": "CREATE OR REPLACE FUNCTION public.cleanup_old_rooms(retention interval DEFAULT '5 days'::interval)\n RETURNS integer\n LANGUAGE plpgsql\n SET search_path TO 'public'\nAS $function$\nDECLARE\n  deleted_count integer;\nBEGIN\n  DELETE FROM public.rooms\n  WHERE last_activity_at < now() - retention;\n\n  GET DIAGNOSTICS deleted_count = ROW_COUNT;\n  RETURN deleted_count;\nEND;\n$function$\n"
        },
        {
            "acl": [
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres",
                "service_role=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "133548483f21e8d6ed240121058c1135",
            "signature": "read_gm_checkpoint(uuid)",
            "definition": "CREATE OR REPLACE FUNCTION public.read_gm_checkpoint(p_room_id uuid)\n RETURNS jsonb\n LANGUAGE sql\n STABLE\n SET search_path TO ''\nAS $function$\r\n  SELECT jsonb_build_object(\r\n    'revision', coalesce(c.revision, 0),\r\n    'commandId', c.command_id,\r\n    'checkpoint', c.checkpoint,\r\n    'phaseState', r.phase_state,\r\n    'timerState', r.timer_state,\r\n    'timerDefaults', r.timer_defaults,\r\n    'playerActionState', r.player_action_state\r\n  )\r\n  FROM public.rooms AS r\r\n  LEFT JOIN public.gm_checkpoints AS c ON c.room_id = r.id\r\n  WHERE r.id = p_room_id\r\n$function$\n"
        },
        {
            "acl": [
                "postgres=X/postgres",
                "anon=X/postgres",
                "authenticated=X/postgres",
                "service_role=X/postgres"
            ],
            "cost": 100,
            "owner": "postgres",
            "config": [
                "search_path=\"\""
            ],
            "bodyMd5": "e8d503c23a0be775656ab5a934e282a1",
            "signature": "sync_room_player_actions(uuid,bigint,text[],jsonb)",
            "definition": "CREATE OR REPLACE FUNCTION public.sync_room_player_actions(p_room_id uuid, p_expected_revision bigint, p_remove_request_ids text[] DEFAULT NULL::text[], p_power_uses jsonb DEFAULT NULL::jsonb)\n RETURNS jsonb\n LANGUAGE plpgsql\n SET search_path TO ''\nAS $function$\r\nDECLARE\r\n  v_state jsonb;\r\n  v_revision bigint;\r\n  v_requests jsonb;\r\n  v_power_uses jsonb;\r\n  v_role text;\r\n  v_uses_by_player jsonb;\r\nBEGIN\r\n  IF p_expected_revision IS NULL OR p_expected_revision < 0\r\n    OR EXISTS (SELECT 1 FROM unnest(p_remove_request_ids) AS r(id) WHERE id IS NULL OR length(btrim(id)) < 1 OR length(id) > 300)\r\n    OR (p_power_uses IS NOT NULL AND jsonb_typeof(p_power_uses) IS DISTINCT FROM 'object') THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';\r\n  END IF;\r\n  FOR v_role, v_uses_by_player IN SELECT key, value FROM jsonb_each(p_power_uses) LOOP\r\n    IF v_role !~ '^[a-z]{1,2}[0-9]{2}b?$' OR jsonb_typeof(v_uses_by_player) IS DISTINCT FROM 'object' THEN\r\n      RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';\r\n    END IF;\r\n    IF EXISTS (SELECT 1 FROM jsonb_each(v_uses_by_player) AS use_count\r\n        WHERE jsonb_typeof(use_count.value) IS DISTINCT FROM 'number'\r\n          OR use_count.value::numeric NOT BETWEEN 0 AND 2147483647\r\n          OR trunc(use_count.value::numeric) <> use_count.value::numeric) THEN\r\n      RAISE EXCEPTION 'PLAYER_ACTION_INVALID_SYNC';\r\n    END IF;\r\n  END LOOP;\r\n\r\n  SELECT coalesce(nullif(player_action_state, 'null'::jsonb), '{\"version\":1,\"requests\":[],\"powerUses\":{}}'::jsonb)\r\n    INTO v_state FROM public.rooms WHERE id = p_room_id FOR UPDATE;\r\n  IF NOT FOUND THEN RAISE EXCEPTION 'PLAYER_ACTION_ROOM_NOT_FOUND'; END IF;\r\n  IF v_state->'version' IS DISTINCT FROM '1'::jsonb\r\n    OR jsonb_typeof(v_state->'requests') IS DISTINCT FROM 'array'\r\n    OR jsonb_typeof(v_state->'powerUses') IS DISTINCT FROM 'object'\r\n    OR (v_state ? 'resolutions' AND jsonb_typeof(v_state->'resolutions') IS DISTINCT FROM 'array') THEN\r\n    RAISE EXCEPTION 'PLAYER_ACTION_STATE_UNSUPPORTED';\r\n  END IF;\r\n\r\n  v_revision := coalesce((v_state->>'revision')::bigint, 0);\r\n  IF v_revision <> p_expected_revision THEN RETURN jsonb_build_object('status', 'stale', 'state', v_state); END IF;\r\n  SELECT coalesce(jsonb_agg(entry ORDER BY position), '[]'::jsonb) INTO v_requests\r\n    FROM jsonb_array_elements(v_state->'requests') WITH ORDINALITY AS r(entry, position)\r\n    WHERE NOT coalesce(entry->>'id' = ANY (p_remove_request_ids), false);\r\n  v_power_uses := (v_state->'powerUses') || coalesce(p_power_uses, '{}'::jsonb);\r\n  IF v_requests = v_state->'requests' AND v_power_uses = v_state->'powerUses' THEN\r\n    RETURN jsonb_build_object('status', 'unchanged', 'state', v_state);\r\n  END IF;\r\n  v_state := v_state || jsonb_build_object('requests', v_requests, 'powerUses', v_power_uses, 'revision', v_revision + 1);\r\n  UPDATE public.rooms SET player_action_state = v_state WHERE id = p_room_id;\r\n  RETURN jsonb_build_object('status', 'synced', 'state', v_state);\r\nEND;\r\n$function$\n"
        }
    ],
    "constraints": [
        {
            "name": "gm_checkpoints_checkpoint_check",
            "table": "gm_checkpoints",
            "validated": true,
            "definition": "CHECK ((checkpoint -> 'version'::text) = '2'::jsonb)"
        },
        {
            "name": "gm_checkpoints_command_id_check",
            "table": "gm_checkpoints",
            "validated": true,
            "definition": "CHECK (length(command_id) >= 1 AND length(command_id) <= 100)"
        },
        {
            "name": "gm_checkpoints_pkey",
            "table": "gm_checkpoints",
            "validated": true,
            "definition": "PRIMARY KEY (room_id)"
        },
        {
            "name": "gm_checkpoints_revision_check",
            "table": "gm_checkpoints",
            "validated": true,
            "definition": "CHECK (revision > 0)"
        },
        {
            "name": "gm_checkpoints_room_id_fkey",
            "table": "gm_checkpoints",
            "validated": true,
            "definition": "FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE"
        },
        {
            "name": "players_pkey",
            "table": "players",
            "validated": true,
            "definition": "PRIMARY KEY (id)"
        },
        {
            "name": "players_room_id_fkey",
            "table": "players",
            "validated": true,
            "definition": "FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE"
        },
        {
            "name": "players_traveller_alignment_check",
            "table": "players",
            "validated": true,
            "definition": "CHECK (traveller_alignment IS NULL OR (traveller_alignment = ANY (ARRAY['villager'::text, 'evil'::text])))"
        },
        {
            "name": "players_traveller_fields_check",
            "table": "players",
            "validated": true,
            "definition": "CHECK (is_traveller AND traveller_state IS NOT NULL OR NOT is_traveller AND traveller_state IS NULL AND traveller_role IS NULL AND traveller_alignment IS NULL)"
        },
        {
            "name": "players_traveller_state_check",
            "table": "players",
            "validated": true,
            "definition": "CHECK (traveller_state IS NULL OR (traveller_state = ANY (ARRAY['requested'::text, 'assigning'::text, 'revealing'::text, 'ready'::text, 'placed'::text, 'denied'::text, 'exiled'::text])))"
        },
        {
            "name": "rooms_code_key",
            "table": "rooms",
            "validated": true,
            "definition": "UNIQUE (code)"
        },
        {
            "name": "rooms_pkey",
            "table": "rooms",
            "validated": true,
            "definition": "PRIMARY KEY (id)"
        },
        {
            "name": "rooms_status_check",
            "table": "rooms",
            "validated": true,
            "definition": "CHECK (status = ANY (ARRAY['lobby'::text, 'assigning'::text, 'playing'::text, 'finished'::text]))"
        }
    ],
    "schemaUsage": [
        {
            "role": "anon",
            "publicUsage": true
        },
        {
            "role": "authenticated",
            "publicUsage": true
        },
        {
            "role": "service_role",
            "publicUsage": true
        }
    ],
    "tableGrants": [
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "DELETE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "rooms",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "DELETE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "DELETE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "DELETE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "players",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "DELETE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "postgres",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "YES",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "anon",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "authenticated",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "INSERT",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "SELECT",
            "with_hierarchy": "YES"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "UPDATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRUNCATE",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "REFERENCES",
            "with_hierarchy": "NO"
        },
        {
            "grantee": "service_role",
            "grantor": "postgres",
            "table_name": "gm_checkpoints",
            "is_grantable": "NO",
            "table_schema": "public",
            "table_catalog": "postgres",
            "privilege_type": "TRIGGER",
            "with_hierarchy": "NO"
        }
    ],
    "serverVersion": "17.11",
    "finalFunctionMatches": [
        {
            "exists": true,
            "signature": "public.get_server_time()",
            "matchesRepositoryFinal": true
        },
        {
            "exists": true,
            "signature": "public.transition_room_timer(uuid,text,bigint,text,text,integer,boolean,integer)",
            "matchesRepositoryFinal": true
        },
        {
            "exists": false,
            "signature": "public.is_checkpoint_json(jsonb,integer)",
            "matchesRepositoryFinal": false
        },
        {
            "exists": false,
            "signature": "public.is_gameplay_checkpoint(jsonb)",
            "matchesRepositoryFinal": false
        },
        {
            "exists": false,
            "signature": "public.player_action_role(text)",
            "matchesRepositoryFinal": false
        },
        {
            "exists": true,
            "signature": "public.submit_room_player_action(uuid,jsonb)",
            "matchesRepositoryFinal": false
        },
        {
            "exists": true,
            "signature": "public.resolve_room_player_action(uuid,text,text,boolean,integer)",
            "matchesRepositoryFinal": false
        },
        {
            "exists": true,
            "signature": "public.sync_room_player_actions(uuid,bigint,text[],jsonb)",
            "matchesRepositoryFinal": false
        },
        {
            "exists": true,
            "signature": "public.read_gm_checkpoint(uuid)",
            "matchesRepositoryFinal": true
        },
        {
            "exists": true,
            "signature": "public.commit_gm_checkpoint(uuid,jsonb)",
            "matchesRepositoryFinal": false
        }
    ],
    "migrationHistoryTableExists": true
}
## Production ACL correction, 4 December 2026

The supplied production privilege matrix has sufficient application privileges. The former preflight incorrectly required service_role table DML. Both table preflights and the table verification now require only anon/authenticated. Service-role EXECUTE grants on the named RPCs remain the repository contract; they do not imply a requirement for service-role table DML.

The initial migration grants service-role DML for optional privileged maintenance clients on fresh projects. No completed application caller uses a service-role client: the hosted adapter uses VITE_SUPABASE_PUBLISHABLE_KEY, and the checkpoint, timer and action RPCs are SECURITY INVOKER. No additional production grants are needed. Existing table ACLs, policies and infrastructure remain untouched. The checkpoint bootstrap still reproduces its original migration grants if the table is absent.

The supplied matrix also confirms schema USAGE and all required anon/authenticated table privileges. Missing DELETE on rooms and gm_checkpoints is expected and must not be added. Only the matrix was supplied in this follow-up; function bodies, constraints, policies, column definitions and publication memberships cannot be certified from it. Use the complete inspection result to assess those remaining guards; no other production discrepancy is established by the supplied evidence.

The disposable local fixture is `supabase/manual/gameplay-overhaul/test-production-acls.py`. It creates a uniquely named local database from the pre-overhaul migrations, reproduces Dxtm/arwDxtm service-role ACLs, checks upgrade and rerun success, asserts unchanged table ACLs, and runs all three existing anon RPC suites. It never connects to production.

Execution order remains: optional refreshed 01 inspection, backup, complete corrected 02 transaction, corrected 03 verification (all PASS), then Cloudflare deployment and fresh-game hosted smoke testing. After the previous failure, issue ROLLBACK first if the SQL Editor connection remains in an aborted transaction. No compensating grants are necessary.

Production-ACL fixture result: PASS on disposable PostgreSQL 17 (`acl_fixture_928014b0f8d5`): upgrade, rerun, verification, unchanged table ACLs and all three anonymous-caller SQL suites. No production query or write was performed.
