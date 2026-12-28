# Room update, Vigilante and Jester hotfix

Follow-up owner decision: Vote (Jester) is available during the day before execution, like the Pyromaniac's Acquitted status. Execution, cancellation and Ghost resolution preserve the GM's tracking marks; the next dawn clears them atomically. This supersedes the original execution-only availability and cleanup described in this historical hotfix report. Current behavior is specified in `docs/gameplay-lifecycle.md` and covered by the updated Jester browser/unit tests.

## Diagnosed paths

The owner reproduced the opening problem by skipping directly to Night 2 and
opening Vigilante without completing earlier script checkboxes. The application
incorrectly treated those UI checkboxes as phone-authorization prerequisites in
the script button, phone-world projection and command validator. Her call still
belongs last in the script, and Night 1/current-night successful-death restrictions
remain authoritative. Opening and completion revalidate those restrictions;
checkbox completion no longer prevents opening an otherwise eligible action.

A separate reproducible room-lock defect conflated an invalid checkpoint or
definitively rolled-back storage request with a retryable transport failure.
`useGMCheckpoint` retained the unexecutable intent and rejected every different
intent. The phone hook also retained its opening draft until a *newer revision*
arrived, so recovery at the unchanged revision could not release it. This was
not a recurrence of PR #59's native-confirmation preflight race.

The client now distinguishes definitive rejection from transient failure. It
discards only rejected drafts and recovers the authoritative room; a local
authority generation releases rejected phone authorization even when the revision
does not advance. Failed transient writes retain command identity/randomness;
uncertain writes still reconcile before another effect. Revision checks, backend
atomicity, ownership, deduplication and concurrent GM conflict handling remain.
Diagnostics log only fixed reason categories.

## Durable reproduction

`node src/test/e2e/room-update.smoke.mjs` uses real controls to create eight generated
players, assign Vigilante and start Night 1. It skips directly to Night 2 with
earlier entries unchecked. On local transports only, its request interceptor
changes the opening request's envelope version to zero, exercising the actual
backend validator without committing malformed gameplay. It checks that the
revision stays unchanged, then opens a different character modal, opens/declines
Vigilante and continues through dawn, day, Tribunal and Night 3. `--hosted` uses
disposable local Supabase. No mocked successful persistence response is used.

The untouched published LAN build (`da51e44`, `GMRoom-ChVNe5Ac.js`) failed the
new rejection regression after `--complete-earlier` passed its old checkbox gate:
the opening failed and the following Witch modal could not open. The repaired
LAN/local-hosted runs pass. Unit tests independently cover invalid local plans,
same-revision recovery, failed/uncertain retry identity and the existing native
dialog/preflight races. Extended Vigilante browsers cover healthy/poisoned/decline,
manual attribution/revert, unresolved refresh, phone reconnect, two GMs, later
ineligible progression and Night 5.

## Hosted investigation and limits

Authenticated Supabase MCP connections were already available for both owner
projects. Read-only inspection found matching definitions/arguments and anonymous
execution privileges for `read_gm_checkpoint`, `commit_gm_checkpoint` and the opaque
checkpoint validator. The latter checks safe bounded envelopes without gameplay
catalogues. Critical issue checks completed without findings; one bounded error
log query per project returned no matching entries in its available 24-hour window.
No room/player data outside the disposable test room was queried. No production
SQL or migration-history changes were needed or performed.

One eight-test-player production diagnostic room was created on
`werewolvesontheclocktower.pages.dev`, then recovered in the same room. The initial
modal click generated no authorization RPC; after recovery and waiting for
readiness, opening/decline and progression through Night 3 passed. All observed
RPC responses were successful. The room was stopped through the application.
This observed busy-control miss does not prove the exact cause of the owner's
original production lockup; the rejected-intent deadlock is established by the
independent local regression. If the owner still sees the error, the next diagnostic
is the first opening's fixed rejection category and its sanitized RPC status/code,
before refreshing, scoped to that affected room.

## Character corrections

Vigilante manual attribution had reused conditional scheduled-action registration.
Its ordinary Kill source is now independent of that condition and uses the existing
death artwork, labels, attack and correction path. A focused contract test derives
scheduled assassination roles from the existing phone catalogue and requires their
manual source/artwork registrations; non-assassins receive no kill option.

The Jester registration component, triggers, selection state and translations were
removed. Ordinary `vote_jester` statuses are authoritative. The owner confirmed
the same mark covers a qualifying non-voting Accuser. Execution identity, Ghost
timing, action-time poison, mandatory assassination, cancellation and repeated
execution remain. New execution/cancellation/expiry/resolution clear stale marks;
current-cycle action correction restores the consumed marks from its receipt.
Checkpoint version 20 is current; historical save conversion is not required.
Shared script opening controls use the requested Lucide Phone icon and retain
accessible names, titles, size, colour and interaction.

## Verification and delivery

Passed: all 1,338 unit/integration tests; strict TypeScript and browser/Node lint;
all 306 artwork/source hashes; hosted, prepared-LAN and standalone-rulebook builds;
three-language rulebook browser; timer/player-action/checkpoint SQL contracts;
hosted timer/phase browsers; full offline LAN smoke; continuous room-update and
extended Vigilante/Jester browsers independently on LAN and disposable local
Supabase; failed/lost-response session identity and recovery on both transports.
The latter legacy test now closes both independent Spy panels before expecting
no dialogs; its prior one-Close assertion contradicted the existing shared-panel
contract. Its hosted development-server run emitted font serving warnings because
the isolated worktree shares node_modules through a junction; the prepared builds
and standalone font/browser checks passed independently.

The final Jester correction guard was additionally checked with 103 focused
checkpoint/phone/context/Jester tests: correcting a previous life must not restore
its consumed marks into a newer execution. Production deployment and acceptance
receipts are recorded in the hotfix pull request and final handoff.
Physical multi-device testing has not been performed. ROADMAP retains those checks.
Butler files and unrelated owner edits remain untouched in the original worktree;
the hotfix is isolated in `.worktrees/room-hotfix`.
