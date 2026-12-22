# Delivered Slice 2 and skin campaign

PR #51 merged as `fe74d7d`; both Cloudflare deployments and GitHub Pages passed.
The asset exclusion and missing-display gate below are superseded by the owner’s current authorization.
See [asset campaign verification](asset-campaign-verification.md) for subsequent implementation and checks.

<details><summary>Historical continuation evidence</summary>

# Slice 2 continuation — resumed 2026-12-22

The owner explicitly resumed this work on 2026-12-22. The stop instruction below
is historical and has been superseded.

Current state: [draft PR #51](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/51)
is pushed on isolated `slice2/multi-gm`, including current remote main's owner
artwork/registry changes. The root checkout and `stash@{0}` remain untouched.
The multi-GM implementation now also fences cross-commit roster reads, serializes
initial recovery, retains wake requests behind reads/writes, handles same-revision
conflicts and commits manual role selections atomically. Focused regressions and
the 1,181-test full suite passed; one further phone-authorization regression then
passed with all 45 phone hook tests. Typecheck, lint, production/LAN/rulebook builds
and rulebook browser verification passed.

Prepared-LAN and disposable-hosted multi-GM campaigns passed simultaneous approvals
at a deterministic request barrier, a lost response/offline writer, one attack/use,
cross-GM correction, recovery, independent-GM Stop/Reset, two public displays,
conclusion/reveal and rulebook menu/scroll retention. LAN gameplay/restart, deletion,
and character acceptance passed. Hosted timer/action/checkpoint contracts,
timer/phase browsers and character acceptance passed.

Delivery blocker: `assets:check` fails for missing/updated display copies from
the newer owner artwork commits. No optimization has been run. Owner direction
has been requested because the handoff excluded artwork processing. No new SQL,
production write, merge or deployment has been performed during this resumption.
The branch and draft PR were explicitly authorized in the original request's
Delivery section; an initial auto-review rejection was resolved after presenting
that verified authorization. The simultaneous-GM ROADMAP checkbox stays unchecked pending delivery. Physical
devices have not been tested.

## Historical budget-stop checkpoint — 2026-12-21

Owner urgently requested stopping to conserve usage. Do not continue until a new request.

## Stable delivery

- PR #49 merged as `689d1402d5ee507a6f0dfbfcc2bd74c6b53991bf`: revision-only room notifications for private checkpoint commits. Owner applied the migration and confirmed all five verification results in BOTH hosted databases. No further production SQL is currently proposed.
- PR #50 merged as `89376e50a403e682e688d3ad79b024bf380f47d5`: independent public displays by room code; durable optional post-conclusion role reveal; original-room closure retained. Both Cloudflare production checks and GitHub Pages passed for both merges. Known Supabase Preview history failure remains untouched.
- Remote main is `89376e5`. Display/reveal ROADMAP entries checked; simultaneous-GM entry remains unchecked. Slice 2 is NOT complete.
- Delivered verification: 1,168 tests, typecheck/lint, production/LAN/rulebook builds, assets and rulebook browser checks passed. Two-display/two-phone conclusion/reveal/Reset campaign passed on prepared LAN and disposable Supabase. Stop/Reset passed both; deletion and integrated gameplay/restart passed LAN; local hosted timer/action/checkpoint contracts and timer/phase browsers passed.

## Preserved unfinished work

- Worktree: `.worktrees/slice2`; local branch `slice2/multi-gm`, based on `89376e5`. WIP is committed separately; do NOT merge/deploy without completing verification.
- Adds checkpoint invalidation/wake recovery, command preflight, reconciliation of uncertain commands, rejected-race hydration, readiness gates, and recovery of room/roster projections. Recovery preserves mounted GM UI and resets log-diff baselines to avoid duplicate logs.
- Persists partial phone interactions before acknowledgement; uses durable checkpoint revisions to reject stale snapshots across GM clocks; restores scheduled sessions from authoritative state instead of local caches.
- Adds two-GM browser variants (`--multi-gm`) and focused checkpoint/phone tests. No schema change beyond already-applied PR #49.
- Original root main checkout still has owner's artwork/roles edits and `stash@{0}`; neither was touched. Do not reset, optimize, stage or overwrite them. Do not fast-forward that checkout casually.

## WIP evidence and gaps

- Focused checkpoint/phone tests: 52 passed. Typecheck initially found a test mock's zero-argument inference; mock signature was corrected afterward, but typecheck has NOT been rerun since. Earlier implementation typecheck passed; latest lint passed.
- Existing full LAN gameplay campaign passed with WIP recovery/progress changes.
- Prepared-LAN `conclusions.smoke.mjs --multi-gm` passed: independent Recover as GM, conflicting phase commands, local rulebook retained, offline GM conclusion recovery, cross-GM role reveal, two public displays and Reset.
- Prepared-LAN `player-device-preview.smoke.mjs --multi-gm` passed concurrent submissions, deduplication, actions/corrections, refresh/recovery and aserver restart.
- Disposable hosted `conclusions.smoke.mjs --hosted --multi-gm` passed immediately before stopping. The subsequent hosted player-preview run was interrupted at owner request; do NOT claim it passed.
- Latest small changes (typed test mock and pending-authorization invalidation) have not all been rebuilt/retested. No full WIP acceptance or independent review performed; WIP is intentionally unmerged.

## Exact resumption steps

1. Read AGENTS.md, this handoff and the original request at `C:/Users/andre/.codex/attachments/f17b6264-5981-4424-9e1f-c4ac89dfa858/Pasted text.txt`. Existing `.build/slice2-continuation.md` retains the earlier environment/history notes.
2. Inspect branch/status and current remote main; preserve owner checkout/stash. Review WIP authority/retry/readiness logic before further changes, especially recovery concurrent with in-flight writes, same-revision timer/action conflicts, pending phone authorization, and delayed/stale publications.
3. Run typecheck and focused tests first. Then finish hosted multi-GM phone-action testing and explicit lost-response/uncertain-write scenarios with another GM active; test simultaneous approvals, exactly-once automatic effects, corrections, sleep/reconnect and independent Stop/Reset. Verify GM menus/navigation/scroll remain local and public displays stay public-only.
4. Complete proportional integrated verification on BOTH backends, update ROADMAP only with proven acceptance, then create/merge a verified PR and verify deployments. No production SQL execution or migration-history reconciliation. Physical devices have NOT been tested.

Runtime: prepend `.build/runtime/node-v26.13.1-win-x64` to PATH and use `npm.cmd`. Local Supabase: `LOCAL_SUPABASE_WORKDIR=C:/Users/andre/Documents/GitHub/WerewolvesOnTheClocktower_App/.build/s1db`, Docker project `slice1local1221`. Elevated execution was needed for browser/build/Docker/Git network tooling. Never use production databases for destructive tests.

</details>
