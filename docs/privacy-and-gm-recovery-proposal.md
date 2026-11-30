# Player privacy and server-held GM recovery

## Current exposure

| Surface | What an ordinary player session can currently receive |
| --- | --- |
| Hosted Data API | The baseline grants anonymous room and player reads with unconditional row policies. Room rows include phase, timers, the shared request queue, targets, counters and individual game-over outcomes. Player rows include names, seat and readiness, character and encoded role metadata, Traveller state and alignment, and the legacy player token. The GM token column is also on the broadly readable room row. |
| Hosted Realtime | Both tables are in the Realtime publication. Client-side filters help route updates to the UI. The public Broadcast channels include room-level legacy reveals, approval and mirror messages, and per-phone action channels. A channel name containing a player ID is routing information. The current client does not establish recipient-specific server authorization for those channels. |
| Offline LAN | The LAN server requires a scoped room or player query for ordinary sessions, but the trusted-table queries can still return broad columns from matching rows. A qualifying query also establishes room membership for LAN streams. Postgres-style events and room broadcasts are routed by room membership. Phone topics additionally check the claimed player. Some legacy reveal payloads contain results for several players in a single room message. Host backup endpoints are PIN or loopback restricted. |
| Shared display | The live display reads a same-origin GM snapshot in browser storage. The circle masks sensitive details in the UI, while the snapshot carries role and effect state and the display can open the full log. A separate display audience has no enforced projection today. |

Hosted players join by room code and name. The browser stores the returned player ID and player token for refresh and rejoin. Hosted GM routes use a room ID and rely on the permissive hosted policies. The nominal token on the hosted room row does not establish an authenticated GM. LAN uses a same-origin session cookie, local host access or the launcher PIN for GM privileges, and the returned player token to recover player permissions after a server restart. These entry points and persisted identifiers can form part of a migration. The current tokens and names alone are insufficient as proof of prior ownership. [Schema and policies](../supabase/migrations/20260929231441_initial_schema.sql) · [LAN server](../server/lan/server.mjs) · [Join flow](../src/pages/JoinRoom.tsx) · [Display](../src/pages/RoomDisplay.tsx)

## Why approval and night recovery share an authority decision

| Failure window | Current effect |
| --- | --- |
| Approval committed and response lost, GM tab still running | Retry uses the same mutation ID and the backend returns its original receipt. The existing tab can apply the effect once. |
| Approval committed and the GM tab or device crashes before the effect is applied | The receipt removes the request and may spend its durable charge. The privately held effect can be lost. The in-tab decision map and applied-ID set are gone, and the receipt carries neither a resolved target plan nor a private checkpoint. |
| Crash after one piece of an effect applied | The player row, private snapshot, counters and log can disagree. Replaying the handler blindly can apply a second effect, choose a different poisoned target, or repeat a charge or log entry. The current durable receipt deduplicates approvals, so this does not ordinarily imply a second automatic effect in a restarted browser. |
| Dawn or the next night interrupted | Player deaths, role swaps or conversions, phase and timer, and the browser’s script and effect changes have different write boundaries. In particular, dawn can apply a single side of a role swap, or progress the phase despite an independent character-write failure. |

The pre-merge roster fix confirms all applicable death updates before it advances local phase or clears the script. It uses a single statement or LAN save, reads back after an uncertain response, and ignores a repeat click while a phase handler is active. This positions confirmed roster changes before the next step. A crash can still occur before that next step, and dawn’s distinct character writes need the authority design below.

## Selected direction to plan

**Server-held GM recovery with a private, recoverable GM session** was chosen for planning. Gameplay remains GM-led. The GM browser can still compute mechanics, including random or narrated decisions, and sends the resulting explicit plan. Backend transactions validate and commit the plan, allowing a replacement GM browser to recover from the last authoritative checkpoint.

1. Establish room-scoped roles for GM, player and display. Use a room code to find a join surface. Issue durable membership after join or GM approval. Pair a replacement GM from a high-entropy recovery credential or an existing authorized GM device. Store hashes for revocable recovery credentials and never return them through room or player projections.
2. Store a versioned, private GM checkpoint beside a narrowly scoped public phase and roster projection. Store recipient-only role metadata, reveals and action prompts behind player membership. Save only public seating, public deaths and public phase or timer data to the display. The owner can choose a curated live log or a post-game disclosure. Both require an explicit allowlist of public fields.
3. On approval or phase change, use a command ID, expected current GM and room revisions, and a concrete effect plan. Include resolved random outcomes, target IDs, affected roster columns, charge changes, private checkpoint, script progress and timer state. Validate the entire command before writing. On Postgres, take the room lock and commit all durable changes in one transaction. On LAN, validate the same contract and write one replacement save before emitting changes.
4. Persist an outcome for each committed command until the active game ends. An exact duplicate returns the saved outcome. A stale revision returns the current revision and requires re-reading state before making a new choice. A command whose ID matches but whose payload differs is rejected. Realtime and SSE can signal a new revision after commit. Restore from authorized reads when a notification or response is lost.
5. Recover an existing checkpoint before enabling approval or phase controls on a replacement GM. Store versioned migrations for checkpoints and covered player projections. Secondary GMs require explicit assignment or takeover, with a fencing revision so an old tab cannot write after transfer.

### Hosted and LAN options

| Option | Trade-off |
| --- | --- |
| Supabase anonymous Auth with room-membership policies and private Realtime channels | Players join without email or passwords. Supabase supplies a session identity and refresh flow. Design must cover anonymous signup abuse, account cleanup, membership indexing, connection counts and free-tier traffic. Keep private checkpoints and credentials out of the public Data API and out of ordinary room-change events. |
| Room-specific capabilities exchanged by an Edge or server API | Keeps a short room-code flow and allows explicit cookie sessions and recovery-code rotation. Requires a scoped session service, rate limiting and a plan for authenticated notifications. Use short-lived scoped tokens or server-projected reads with wake-up signals. Maintenance and operational load are higher. |
| Equivalent LAN session and projection in the existing Node server | Keeps WAN-independent play. Scope the on-disk memberships and tokens to each room, and preserve them across server restart. Plain HTTP on the local network offers access separation at the application boundary. Protecting against observers on an untrusted Wi-Fi network requires transport encryption or a trusted isolated network. |

Implement hosted and LAN against one documented contract. Supabase client policies must prevent both direct reads and Realtime disclosure. LAN must enforce the same audience on query projections, broadcasts, replay and SSE. Use durable state reads on wake or reconnect and a revision notification without a private payload instead of frequent polling. [Supabase anonymous sign-in](https://supabase.com/docs/guides/auth/auth-anonymous) · [Row level security](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization)

### Migration and acceptance

- Introduce the private store and projections under separate authorization. Start with new disposable rooms. Complete active legacy games with the existing client. An opt-in legacy import can be performed by the GM, using an explicitly validated local checkpoint and issuing new credentials to the participants. Existing room IDs, display snapshots and broadly exposed tokens cannot prove membership.
- Test cross-room, cross-player and display access to every query, subscription and replay surface, including after device refresh and membership revocation. Verify that LAN can recover after a full server restart with external network access blocked.
- Interrupt each step before commit and immediately after commit. Exercise a duplicate approval, lost response, stale phase/timer, role-swap failure, superseded GM, and replacement-device recovery. On recovery the private checkpoint, public roster, phase, timer, script, effect and charge must agree. Roll out only after these tests pass independently on both backends.

This is a proposal for owner review. The cleanup branch retains the existing admission and authorization model.
