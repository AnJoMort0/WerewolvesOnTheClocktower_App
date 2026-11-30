# Trusted-group gameplay and durable GM recovery

The application accompanies a physical, GM-led social deduction game. Trusted participants agree to play fairly. Gameplay privacy is a presentation contract for ordinary play. The GM sees all information needed to run the game, phones show their intended information, and the shared display exposes only what the GM decides to show.

## Scope and implementation plan

1. Add a versioned GM checkpoint saved by the backend, with one per room and a monotonic revision. Keep it out of the ordinary room and player subscriptions. Read it when the GM opens or recovers the room. Preserve the existing room and LAN host concepts, with the room code or GM room link as the recovery entry point.
2. Make approval and phase changes transactional. The GM resolves mechanics and any random targets once. The operation carries the resulting checkpoint, roster changes and, when applicable, a request decision and the next phase. Postgres commits behind a room lock. LAN validates the same operation and publishes after replacing its saved state. Request and revision checks protect against duplicate clicks, lost responses and an older GM tab.
3. Coalesce ordinary checkpoint saves for meaningful GM state such as roles, effects and script progress. Keep the timer's projection, dialogs and personal preferences outside recurring saves. Use explicit recovery on ambiguous write results and retain the last confirmed revision.
4. Keep display disclosure under an explicit GM control. The shared display uses a public projection when disclosure is off. Closing or changing rooms clears the active presentation, and the disclosure starts off in a newly opened GM session. Character-specific reveal mechanics retain their existing phone presentation.
5. Explain infeasible Generator drafts in terms of the seat shortfall and competing role groups. Keep the draft editable and warn on deliberate custom choices. Reject obsolete session formats explicitly and leave unrelated preferences and files intact.
6. Verify the commit contract independently in Postgres and LAN, including storage failure, retries, revision conflicts, roster changes, and checkpoint recovery. Exercise normal player/display presentation and GM recovery through local browser tests. Repeat builds, artwork inventory and Windows package checks on the final code.

## Persistence model

The checkpoint holds the GM game state. Shared phase, timer revision, roster and player-action state remain queryable projections for the existing phones. A command that changes both private state and public projections updates them in the same transaction. A regular timer command can still update the timer alone. The countdown remains local between authoritative updates.

The checkpoint records the last durable revision and operation identity. A repeated operation can recover from the saved result and an older revision cannot silently overwrite new progress. On a stale conflict, the GM reloads the current room before making another decision. Both backends use the same command semantics and keep the GM-led rule evaluation in the browser.

The existing trusted-group model governs access. The app uses backend input validation, room-scoped operations, and the existing LAN GM PIN or host access. Supabase infrastructure secrets stay outside the browser. The project does not require anti-cheating infrastructure for deliberate developer-tool manipulation.

## Shared display

Ordinary seating, visible deaths, phase, timer and existing public announcements remain available. The GM explicitly shows or hides the full live log. The control explains that sharing the full log may reveal hidden roles and effects. This is a presentation setting and needs no independent admission flow.

## Rollout boundary

Compatibility with obsolete or mixed-version active games is outside the cutover. Keep historical migrations and apply the new additive migration in the agreed database-before-frontend order. Verify on a disposable local database. Existing unrelated browser preferences, original art, display copies and the owner’s ROADMAP remain protected.
