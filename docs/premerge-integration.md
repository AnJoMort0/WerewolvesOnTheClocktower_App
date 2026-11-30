# Cleanup integration and rollout

## Review and integration

Review `cleanup/repository-modernisation`. The verified application and browser tests are at `aace1df`. The completion report gives the final tip including the review documentation. Use these commands from a clean checkout to confirm the tip and inspect the proposed merge.

```sh
git rev-parse cleanup/repository-modernisation
git log --oneline main..cleanup/repository-modernisation
git diff --stat main...cleanup/repository-modernisation
git diff --check main...cleanup/repository-modernisation
git diff main...cleanup/repository-modernisation -- supabase/migrations server/lan config
```

Compare the candidate with your actual integration base and confirm the checks in the [cleanup audit](repository-cleanup-audit.md). When ready to integrate, use a reviewed pull request, or merge locally from the intended and current `main` with `git merge --no-ff cleanup/repository-modernisation`. Review branch protection and deployment triggers before publishing the result. A Pages production-branch push can start a deployment automatically, so the database step belongs before the triggering push, or while automatic deployment is paused.

## Hosted database and Pages order

1. Verify the destination project, migration history, and tested restore procedure. Keep an access-controlled backup from before the change. A schema-only export omits room and player data. Where managed backups are unavailable, export both schema and data through the approved project backup procedure. Keep active and saved GM state in its existing location until the game has finished, and schedule the change between games.
2. Confirm the existing project already has the rooms/player schema, playable Traveller fields, and the durable timer RPC from [`20261103000000_room_timer_transitions.sql`](../supabase/migrations/20261103000000_room_timer_transitions.sql). If the existing migration history differs from the checkout's consolidated baseline, verify the actual schema and reconcile it deliberately. The initial consolidated migration is for new projects.
3. Apply the one additive cleanup migration [`20261129235126_atomic_room_player_actions.sql`](../supabase/migrations/20261129235126_atomic_room_player_actions.sql). It defines `submit_room_player_action`, `resolve_room_player_action`, and `sync_room_player_actions` with explicit grants. It preserves existing columns, row policies and saved JSON. The currently deployed frontend can continue using its existing queries after this migration. Finish active games or refresh every participant before using the new frontend for the same room. Old whole-state writes can replace receipts produced by the new client.
4. Deploy the reviewed frontend only after that migration is confirmed. Use the repository root, `npm run build`, and output directory `.build/app`. The repository pins Node `26.13.1` through `.nvmrc`. Set `NODE_VERSION=26.13.1` in the Pages build environment if an existing override or older build image is selecting another version. The pinned Node distribution includes npm `11.20.0`. Verify the Pages build log. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` with the intended project and its publishable key. `VITE_PUBLIC_APP_URL` can set the fixed QR base. All `VITE_` values are publicly visible in the built app.
5. Verify the new build and refresh the GM, phones and display in a disposable hosted room. Confirm that joins, phase and timer recovery, and a GM-approved daytime action work. The independent rulebook still uses `npm run rulebook:build` and its configured Pages subpath.

For an application rollback, select the previous successful Pages deployment and refresh all game tabs. The additive RPC definitions can stay installed during the frontend rollback. The old client can replace the shared action-state JSON, so preserve current data, avoid rolling back in the middle of a game, and keep the old and new clients out of the same room. If database rollback is necessary, first restore to an isolated project, verify both data and history, and decide separately how to handle changes made after the backup. [Supabase backups](https://supabase.com/docs/guides/platform/backups) · [Cloudflare build image](https://developers.cloudflare.com/pages/configuration/build-image/) · [Cloudflare Pages rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/)

## Windows LAN and existing games

Use the exact Windows x64 Node executable pinned in `.nvmrc` with its bundled licence. From the reviewed checkout, run `npm ci`, `npm run assets:check`, and `npm run lan:release`. Verify the ZIP against its companion SHA-256 file and extract into a fresh folder. Run the packaged `Start LAN Game.cmd` and the physical checklist before publishing. The kit builds for LAN and bundles the runtime, with no Supabase credentials required. [Windows release guide](releasing-lan.md) · [Offline LAN and backups](offline-lan.md)

Preserve the entire previous LAN kit and its data directory before upgrading. Use the documented recovery steps to copy existing data to a fresh kit while both launchers are stopped. Keep the original kit and data available if you need to reopen a saved game with the earlier version. Current readers accept pre-revision action queues, legacy GM and phone snapshots, and old language or character metadata. The durable queue uses the same version with additive fields. A refresh on the original GM origin or a LAN backup is the existing private recovery path. Server-held GM takeover is proposed separately.

## Physical multi-device playtest

1. Disconnect WAN from a local router and start the Windows kit. Join from iPhone and Android using the GM QR. Check seat touch/drag, role delivery and an opaque private reveal.
2. Sleep one phone during a timer, reconnect it, and refresh a second phone in a pending action. Approve one limited-use action and check its single charge and intended consequence.
3. Play through dawn, Day, Tribunal and the following night. Restart the LAN host with a saved room and recover the GM, phones, timer and visible outcome.
4. Repeat the join, approval, sleep and recovery portion on an approved hosted test environment. Check the shared display from the intended audience's viewpoint. Record the devices, browser versions and any state discrepancies.

The repository verification uses automated browsers and a disposable local database. Physical playtesting and production rollout are owner steps.
