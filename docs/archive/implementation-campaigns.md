# Completed implementation campaigns

This archive consolidates the former slice handoffs, asset/interface/hygiene
reports and individual correction reports. It records historical evidence, not
instructions to resume old plans. Current rules live in the
[lifecycle contract](../gameplay-lifecycle.md), architecture and test commands in
[development](../development.md), database installation in
[database](../database.md), and outstanding work in [ROADMAP](../ROADMAP.md).
Detailed diffs, logs and delivery discussion remain in Git history and merged PRs.

## Gameplay, assignment and recovery

The earlier overhaul established source-specific attacks/effects, death and
correction receipts, independent copied uses and durable information results.
Its lasting rulings D01–D37 remain authoritative in the lifecycle contract;
[overhaul history](gameplay-overhaul-summary.md) retains the important failure
modes. The owner physically accepted that earlier campaign. The owner has also
accepted the preceding implementation work; old automated reports saying
physical tests were not performed are not outstanding playtest requirements.
The latest three campaigns below still require physical validation.

PRs [#41](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/41),
[#42](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/42),
[#43](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/43) and
[#44](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/44)
corrected ally capture (including non-waking Ankou), Shepherd's two uses,
poisoned-hunt clothing, protected/saved Seer choices, immediate execution,
exiled-Traveller Ghost exclusion and maximum-compatible assignment preferences.
Chronicle records retain the actual death phase and correction/retraction.
The historical milestone passed 1,145 tests plus independent LAN/hosted browser
and SQL contracts, production/LAN/rulebook builds and three-language rulebook
checks. Those counts describe that milestone, not today's suite.

PRs [#49](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/49),
[#50](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/50) and
[#51](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/51)
delivered revision-only invalidation, independent public displays, deliberate
final-role disclosure and simultaneous GM management. Checkpoint preflight,
CAS, wake/read fencing and uncertain-write reconciliation preserve command
identity. Partial phone progress is durable before acknowledgement; snapshots
use checkpoint revisions rather than GM clocks. Independent GM/display/phone
browsers passed concurrent approvals, lost response/offline writer, one effect,
cross-GM correction, refresh, Stop/Reset and LAN restart on both transports.
The owner installed and verified the revision prerequisite in both hosted
databases before frontend delivery. Old continuation branches, stop instructions,
missing-artwork gates and developer-local stack paths are superseded.

## Interface, assets and repository maintenance

PRs [#51](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/51)
through [#58](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/58)
delivered seasonal/flexible skin resolution, clothing controls, compact script
uses, modal minimization, hidden-role pending actions and phase presentation.
Skin preferences are independent and persisted; seasonal art precedes the
selected pack's flexible/base variant and default fallback. Valentine's season
is February 7–21 inclusive. Owner source images remain byte-identical.
The deterministic asset inventory records source/output hashes and recipe,
not timestamps. A no-op optimizer does not regenerate unchanged files.

Hidden screens disclose only pending actions; completed private information
uses the deliberate 500ms hold. Holds cancel on interruption. Phase atmosphere
uses existing public data without extra subscriptions or timer writes. Historical
verification reached 1,251 tests, with LAN/hosted browser checks for action
privacy, interruption/reconnect, minimization, public phases and responsive
EN/PT/FR layouts, plus all builds and rulebook browser checks.

The maintenance cleanup verified merged ancestry and stash contents before
removing superseded worktrees, branches and scratch outputs. Artwork stash
content matched the approved seasonal moves; owner collection memberships and
unfinished ROADMAP requirements were retained. Remote branch deletion used
exact-tip leases. Release tags, history, environment configuration and agent
skills were preserved. This is historical evidence, not permission for future
destructive cleanup.

## Latest campaigns awaiting physical validation

### GM visual corrections and skin selectors

PR [#61](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/61)
delivered floating Secret Mode indication, compact blue source-owned use
controls, aligned script controls, Washerwoman-dependent clothes editing and
shared themed skin menus/rulebook artwork previews. Rendered acceptance covered
320/390/1440px and EN/PT/FR, keyboard/touch emulation, independent preferences,
charge correction, role assignment, refresh and Reset. Captures were inspected
under the GM visual, skin selector and home/rulebook verification outputs.

PRs [#59](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/59)
and [#60](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/60)
also fixed and recorded native-confirmation recovery and responsive seating.
Browser confirm focus could queue recovery between command acquisition and
write submission; the acquired command now reaches its existing revision check,
then queued recovery runs. Responsive `calc(...)` coordinates must be resolved
by the browser before animation; parsing authored CSS caused NaN keyframes.
Real native dialogs and finite-frame assertions now protect both regressions.
Both live Cloudflare sites passed actual 16-player and eight-player/phone flows,
including Reroll, manual roles, independent GM recovery, Night 1, Reset and Stop.
Expected concurrent timer-initialization `TIMER_STALE_REVISION` conflicts
recovered; arbitrary P0001 errors are not treated as acceptable.

### Room Display and public information

PRs [#62](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/62)
and [#63](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/63)
retain the last accepted display during background synchronization. Matching
revisions gate replacement, equal public content retains node identity, and
private/heartbeat changes do not animate the public circle. Genuine failures
show recovery controls while the local countdown continues. Autosave signatures
ignore object-key order but preserve arrays, preventing unchanged JSONB
checkpoint write loops between GMs.

Show Log restores the established on-demand GameLogModal (introduced in
`2a471fc`, deliberate shared-log behavior in `ffc2248`, independent-display
regression in `8d9c518`) through a narrow projection, not the private checkpoint.
Show all roles uses a conclusion-only synchronized frozen final cast, including
dead players and exiled Travellers without death styling. Reset closes the old
display and clears the successor's reveal. Day Red X deaths publish once when
permanence is confirmed at Tribunal while retaining the Day headline.

Two independent GMs, two displays and phones passed private-change node/mutation
checks, public phase/timer transitions, emulated network loss, recovery,
log/reveal/hide, final cast, Day headlines and Reset on LAN and disposable hosted
storage. The historical milestone passed 1,260 tests, strict checks, all builds,
rulebook browser and independent SQL contracts. The owner manually installed and
verified the display RPC on both hosted projects on 2026-12-23. Production
delivery is recorded in the PRs; no migration-history repair was required.

### Character corrections and paired Dog/owner interactions

PR [#64](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/64)
made Washerwoman logs use the saved delivered answer (including zero/poison),
kept Santa's list/gift classification GM-only, retained Secret Lover's nightly
call after success without further action or information, and ended only a
Mother's own curses at permanent death. Pending Red X/saves retain curses;
death correction restores its consequences, legitimate return does not replay
an old curse. Spider poison retains count and perception restrictions. The
owner's final exhaustion priority is distinct eligible wrong in-play identities,
then distinct absent identities, then duplicates only after both pools exhaust.
Correct identities never serve as a shortage fallback; the lifecycle contract
owns the detailed current rule.

PR [#65](https://github.com/AnJoMort0/WerewolvesOnTheClocktower_App/pull/65)
authorizes independent Dog/owner receipts in one existing checkpoint transaction.
Both hidden phones get their own action; both GMs get responsive named panels
with independent drafts, minimize/restore, close and completion. Recovery uses
authoritative session IDs; remote correction/phase expiry cannot restore stale
panels or lose another source's selection/effects. Grouped script lines retain
controls, poison and copied-action order, including deferred Grave Robber
settlement. Contextual Santa/Monkey targets resolve atomically with stable retry
identity instead of an asynchronous open/confirm race.

Nine redundant Dog status originals and nine generated copies were explicitly
removed: `adoptive_dad_dog`, `caught_dog`, `devil_advocate_used_dog`, `dug_up_dog`,
`enemy_dog`, `idol_dog`, `vote_accused_dog`, `vote_accused_last_tribunal_dog`,
`webbed_dog`. Logical source/effect identities remain; canonical artwork aliases
replace the duplicates. All 297 remaining source/display inventory hashes were
unchanged. Dog character cards, skins and distinct Mime artwork remain.

The milestone passed 1,287 tests in 108 files, type/lint checks, hosted/LAN/
rulebook builds, asset verification, rulebook browser and disposable checkpoint
SQL. Actual four-context GM A/B + hidden Dog/owner browsers passed both response
orders/disconnections, refresh, independent drafts/minimization, duplicate taps,
remote completion/correction and expiry on LAN and disposable hosted Supabase.
Dedicated paired Washerwoman checks matched delivered zero/Clean Clothes,
receipts and source-linked logs. EN/PT/FR desktop, portrait and phone screenshots
were inspected. Both Cloudflare production sites and EN/PT/FR GitHub Pages
passed read-only deployed browser/artwork checks at merged `b74da0c`.

## Limits and future maintenance

The final closure implements the owner's complete Spider priority through
100-player catalogue exhaustion and stores candidate roster inputs once per
result so that large results remain recoverable within checkpoint bounds.
The milestone passed 1,288 tests, type/lint checks, all 297 asset entries,
hosted/LAN/rulebook builds, EN/PT/FR rulebook browser and integrated offline LAN
restart/recovery. The audited baseline checkout, four merged branches and 53
redundant scratch files were removed; unique owner edits and environment data
were preserved. Detailed release evidence belongs to the published release and
its tagged workflow rather than another continuation report.

Physical multi-device, real sleep/network behavior and Safari/iOS validation for
the latest three campaigns remain in the concise ROADMAP checklist. Automated
browser emulation is separate from owner physical acceptance. The excluded
balancing, Beginner roster, small-table, Miller's Hollow and artwork-gated
victory projects remain outstanding; this archive does not authorize them.

The separate Supabase Preview integration's historical migration-record
mismatch is not a schema inventory or release prerequisite. Do not repair its
history, replay the fresh-install baseline or broaden unrelated ACLs. The
[database guide](../database.md) owns the current manual production SQL process.
