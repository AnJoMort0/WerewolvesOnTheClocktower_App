# Room Display corrections — 2026-12-23

## Confirmed causes and changes

Every private checkpoint commit must still increment the room revision so other
GMs recover authority. The display lifecycle previously set `loading` during
background recovery, and the public hook returned `null` whenever its snapshot
revision differed from the room notification. RoomDisplay's early return then
unmounted the circle, atmosphere and clock. This explains the visible updating
screen and restarted presentation. The hosted checkpoint trigger and LAN's
atomic save both emit this revision signal; neither needed to stop notifying GMs.

Background reads now keep the last accepted presentation mounted. Only matching
room/checkpoint revisions replace its public content; equal content retains its
identity, and the memoized circle ignores private revision changes. Public roster
comparison skips heartbeat, readiness and private character notifications. Wake,
reconnect and bounded-backoff recovery still reconcile missed events. Persistent
projection/channel failures show a connection warning and Retry without removing
the locally projected countdown. Confirmed Stop/Reset/deletion still closes the
original display immediately. No polling loop, new synchronization authority or
per-second write was introduced.

Production acceptance on the second site exposed an additional unchanged-write
loop after the Day transition: independent GM sessions alternated successful
checkpoint saves with no field-content changes, keeping command recovery busy.
The autosave/conflict signature used property-order-sensitive `JSON.stringify`.
JSONB recovery and client normalization can reorder objects without changing
their values. Signatures now sort object keys while retaining every array's
order. Persisted payloads, revisions, CAS and retry IDs are unchanged. A focused
property-order regression and an explicit idle-revision browser assertion protect
this boundary. Both prepared LAN and disposable hosted real-control workflows
pass with stable idle revisions and subsequent conclusion/reveal/Reset/Stop.

The final cast uses the existing deliberate `displayRoles` projection. The app
records frozen final identities at conclusion, including exiled Travellers.
Both display and GM controls use the conclusion-only setter, existing room lock,
checkpoint CAS and command identity. Display-only seat compaction includes exiled
participants, while an empty presentation death set removes death styling.
Persisted deaths, exile, Ghost eligibility, victory and logs remain unchanged.
Hiding roles restores ordinary public seating/death presentation. No stopwatch
means the translated phase label appears in the top-left toolbar.

Day death publication was missing because `reconcileChronicle` automatically
published only `dawn` and `execution` choices. It now also publishes newly eligible
confirmed `death` choices. The existing ledger retains the original Day phase
even when Tribunal confirms permanence. Pending Red Xs remain unpublished;
existing IDs, correction and retraction rules prevent duplicates or resurrection
of withdrawn headlines.

## Original Show Log behavior

The original Room Display GameLogModal was introduced in `2a471fc`. `d348055`
added share/withdraw controls, but `ffc2248` deliberately replaced them with the
on-demand shared Game Log on 30 November. `8d9c518` (21 December) restricted it to
the same-browser `gmDisplay=1` cache when adding independent displays. The button
was therefore absent on independent devices.

The correction restores that original on-demand content and GameLogModal.
Opening it requests only the existing log fields through a narrow projection;
it does not read the full checkpoint or grant GM commands. Closing it restores
the public display. The durable post-game snapshot retains runtime and final
log content. The obsolete companion cache/query flag is removed. No Chronicle
substitute or new share/withdraw mechanism was added, as clarified by the owner.

## Verification and visual evidence

Passed locally:

- 1,260 tests in 106 files; strict TypeScript and ESLint.
- Production, prepared-LAN and rulebook builds; all 306 artwork/source hashes.
- Independent LAN and disposable-hosted browser contexts for GM A/B, display A/B
  and two phones. Four actual private script changes and two first-night Cupid relationship
  changes retain identical circle/sky/scroller nodes, scrolling and zero circle
  DOM mutations on both displays. Private roster writes
  skip reads in a focused regression.
- Public phase/timer changes; a running countdown through emulated network loss,
  visible connection warning, online recovery and retained timer/circle nodes.
- Display-operated reveal, display-operated hide, GM-operated reveal, refresh,
  correct artwork/names for exiled Travellers, no death/grayscale/opacity/X
  treatments in the final cast, and Reset closure/cleared new projection.
- Day Red X withheld before Tribunal, then the original Day headline on both
  displays. Focused tests cover exactly-once publication, correction, withdrawal
  and durable checkpoint recovery.
- Original Game Log opened/closed directly on independent displays; full LAN
  shared-log isolation and gameplay smoke; GM status/presentation browser suite.
- Stop rollback/retry, stale/duplicate commands, independent GMs, sleeping phones,
  refresh/Join recovery on both transports, and LAN restart.
- Timer, player-action and checkpoint SQL contracts; new display SQL contract;
  hosted timer/phase browsers. Fresh-install and production-ACL-profile checks
  pass with unchanged table ACLs and the new invoker RPC.

Actual screenshots were inspected under
`.build/verification/conclusions/{,hosted/}`: `stable-display-a.png`,
`display-log.png` and `final-cast-a.png`/`final-cast-b.png`. They show the ordinary
Night layout, restored Game Log and complete final cast. Node/mutation assertions
support the flicker finding beyond screenshots alone. Captures remain ignored
generated artifacts. The optional `--display-corrections` room-management smoke
exercises real setup/native confirmations, two GMs/two displays, private changes,
public transition, Game Log, final reveal/hide, Reset and Stop without seeding
checkpoints; it supports the two explicitly allowed deployed origins.

Initial parallel broad smoke runs timed out at hosted startup and LAN timer
start; isolated reruns passed. Browser suites sharing a fixed hosted port are
subsequently run sequentially. The expanded deployment smoke waits for initial fonts/viewport seating before
measuring background mutations. A first-night private-status fixture uses Cupid
rather than an unavailable second-night Witch action. A test-only TypeScript `.at()` compatibility issue
was corrected and typecheck rerun successfully. No production SQL was executed
by Codex. The owner confirmed manual application and two all-true verification
rows on both hosted projects before frontend delivery; see [database rollout](../database.md).

## Delivery and limits

Production deployment/browser results are recorded on the delivery PR after
merge, including both Cloudflare sites and the GitHub Pages workflow. No artwork,
victory redesign, unrelated role balance or historical save conversion is part
of this change. Physical multi-device playtests and Safari/iOS checks were not
performed; Chromium network emulation is not physical phone-sleep validation.

React guidance shaped snapshot equality/memoized presentation; Supabase and
PostgreSQL guidance preserved the existing invoker transaction and consistent
room-first locking. Modern Web Guidance's HTML guide shaped native buttons,
accessible names/pressed state and keeping background updates from moving focus;
the existing shared modal retains its established focus/dismissal behavior.
