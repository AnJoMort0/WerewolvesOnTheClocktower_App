# Gameplay overhaul: decisions and failure modes

This compact history replaces the phase audits and implementation handoffs. Current behavior belongs in the [gameplay lifecycle contract](../gameplay-lifecycle.md), architecture/recovery in [development](../development.md), and database setup in the [database guide](../database.md). The owner physically accepted the overhaul, including Phases 8, 8B and 8C, before final consolidation. That acceptance is owner-reported; it is not a claim that this consolidation session performed physical-device tests. Outstanding broad audits and balancing questions remain in [ROADMAP](../ROADMAP.md).

## Architectural evolution

The app began as a GM-mediated browser companion. The overhaul made independent attempted/prevented/successful/saved/reverted attacks authoritative, added permanent-death/dependency receipts, separated actual objectives from powers and appearance, and attached independent effects, uses and information to their real source/allocation. Permanent owner rulings D01–D37 are preserved in the lifecycle contract, including later superseding Housemaid, Sister-conversion and Grave Robber decisions.

The authoritative command boundary is a GM-resolved staged operation followed by one durable checkpoint commit with related roster, phase, timer and action projections. Commands retain identity and resolved randomness through retry. Postgres and offline LAN have independent contracts. Storage originally enumerated gameplay details; this was superseded by a safe bounded `{ version, state }` envelope, with strict application decoding. Character and checkpoint changes consequently do not require backend gameplay-catalogue updates.

Application updates happen between games. Historical save formats and conversions are outside scope. Checkpoint v12 replaces the final v11 application format without a historical reader, while same-version refresh/reconnect/sleep, uncertain writes, GM replacement and LAN restart remain required. The database envelope is independent of this application version change.

## Failures worth remembering

- Red-X is night-active; premature permanent-death logic disabled legitimate actions and protections. Finalization and dependent retaliation must share the death boundary. Correcting one cause must retain independent attacks and consequences.
- Resurrection is distinct from correcting a mistaken death. Legitimate return keeps relationships/objectives/consequences and creates a fresh applicable use allocation; an old receipt must never refund into that allocation.
- Original and acquired powers cannot share singleton charges, selections or histories. Actor permanent-death inheritance, Dog’s independent action, Mime’s script/use exception and Collector’s separate call remain distinct.
- Ordinary expiry preserves the poison/illusion facts sampled for a saved answer. Explicit correction can revise the affected result without rerolling unaffected items, targets or identities. Gypsy must read before its own transfer; information reconciliation must not undo a result through its own legitimate effect.
- A protection checkbox’s script click-capture once started a separate expiry command before protection. Completion/expiry, protection, use and logs must stage in the same command; the browser regression retains the actual interaction.
- Phase 8 required ordinary-control continuous games because prepared fixtures missed real setup, copied acquisition, private projection and contextual eligibility sequences. Fixture tests remain useful for independent failure boundaries.
- Derived Clothes/Alert/activity and source projection produced repeated logs or filtered historical information using today’s roster. Preserve raw contributions, capture conditional presentation at event time, and never log observations merely because a render/projection changed.
- A legal four-player Gambler group generated a 241-character completion identity against the 200-character checkpoint bound. That local validation failure retained the failed intent and blocked subsequent commands before any database write. Fixed-size session identity bounds completion keys independently of payload size; never loosen the bounds to accept payload-derived keys.
- An unjoined send-only Supabase channel caused fallback warnings. Joined channels use WebSocket delivery; deliberate HTTP sends use the explicit HTTP API. Recovery cannot rely on uninterrupted delivery.
- Scheduled private sessions need durable GM authorization/visibility. Refresh restores an active authorization without another use; player commands or passive restoration cannot reopen closed/corrected sessions. Completion must link its real effects and logs even when authorization was saved earlier.
- Generic Character Action and meaningful Spied-on rows came from separate writers for one result. Shared finalization must suppress only a redundant generic row, preserving distinct consequences and the sole record of an actual operation.
- Copied contextual labels must identify the actual acting character while mechanical action names/artwork and complete internal identities remain intact. Apply/Revert slots and floating geometry are observable behavior, not incidental markup.

## Database and operational lessons

The former manual hosted upgrade preflight incorrectly demanded service-role table DML. Both hosted databases use application anon/authenticated callers and SECURITY INVOKER RPCs. Their recorded service-role ACLs intentionally differ from a fresh local project; do not add production grants to satisfy a verification assumption. Preserve unrelated ACLs, policies and infrastructure.

The owner applies authorized SQL manually in two SQL Editors. Production migration records do not enumerate the manually applied December changes and are not an authoritative schema history. They remain untouched; the consolidated repository baseline is for fresh installation and reproducible local tests, never replay against an existing database. Production inventory/fingerprints are useful partial evidence, not a complete schema dump.

Older free-tier figures included per-second timer broadcasting and predated durable recovery. Timers now project deadlines locally, and views deduplicate broadcasts. Treat quota totals and fifty-phone fake-timer estimates as dated synthetic evidence rather than billing, device-load or current provider guarantees. Preserve bounded active recovery and targeted sync; avoid extra polling and room-wide heartbeat traffic.

## Evidence and remaining ownership

Historical handoffs reported growth from 526 tests after recovery work to 948 tests in 84 files at Phase 8C, plus independent local hosted and prepared-LAN browser/SQL checks. These counts record prior evidence only; final consolidation verification belongs in its own delivery handoff. Simulated touch input was never equivalent to a physical-device session.

The owner’s accepted overhaul does not complete broad all-character/privacy/victory audits, Lovers balancing, unrelated historical iPhone-browser reconnection/timer notes, room-lifecycle work or future features. The full Visual and User Experience Overhaul, including optional development-mode diagnostic visibility, remains unstarted by this initiative. Original artwork and checked-in display copies remain protected.

## Final consolidation verification — 7 December 2026

The final corrections remove redundant generic reveal-use logs only when a linked operation provides a meaningful record, expose newly confirmed Gambler answers in the existing scrolling body, identify actual acting characters in original/copied contextual labels, and use checkbox-only usage controls with accessible names. Checkpoint v12 removes historical aliases, script-index gaps, unsourced compatibility paths and completed-result descriptor adoption. Current-version recovery and atomic command identity remain intact. Rulebook content moved byte-identically to `src/lib/i18n/rulebookContent.ts`.

Two compatibility-only tests and obsolete alias assertions were removed; mixed fixtures retain canonical log/victory/recovery assertions. Repeated historical storage-version fixtures were simplified while preserving the opaque-envelope contract. Four phase-named test files now use behavior names without losing their distinct cases. Copied-source labels, result scrolling and linked logging gained permanent regressions. Unused internal exports and the superseded standalone client queue-sync writer were removed; the backend sync RPC and independent contracts remain. Twelve obsolete documents and the manual upgrade pack were replaced by current contracts, this summary and the database guide. ROADMAP removed 76 completed entries and accepted overhaul tasks; 71 unchecked requirements remain. The complete visual-overhaul section, Future Plans and unrelated human notes were checked against the original.

| Session verification | Result |
| --- | --- |
| Retained Vitest suite | 84 files / 958 tests passed; affected night-script/roster checks also passed after the final checkbox markup adjustment. |
| App/Node TypeScript and ESLint | Passed. |
| Hosted, standalone rulebook and prepared Windows LAN builds/package | Passed; existing Vite chunk-size advisories remain non-fatal. |
| Ordinary-control continuous game | Passed independently in prepared LAN and built hosted mode, including setup, copies, corrections, failed identical retries, refresh, phase boundaries and private conclusions. |
| Focused browsers | Session/Gambler/Spy checks passed independently in LAN and built hosted mode; LAN recovery, contextual, touch/drag, information, relationships, objectives, returns, source effects, status presentation and rulebook checks passed. Hosted timer/phase recovery passed. |
| Database | Fresh baseline versus original ten-migration catalog equivalence, four SQL contracts on both databases, production ACL-profile preservation, all ten supplied function fingerprints and actual v12 commit/read passed. No production SQL is required. |
| Preservation/repository | All 488 tracked artwork files byte-identical; all 242 display copies present; moved rulebook content identical; Markdown links/anchors, ZIP checksum/inventory/guide links, whitespace and intended-content review passed. |
| Packaged runtime | Extracted bundled Node 26.13.1, launcher preparation without downloads, hidden local server/app/config/bundle/query HTTP smoke and shutdown passed. |

The pinned unused-code scan retains only compiler-consumed LAN declarations and generated Supabase helpers. Browser harnesses now address current contextual IDs and wait for animated submenu disposal. Two dev-server hosted runs timed out during DevTools setup; the complete built-hosted scenario passed with unchanged assertions and timeouts. This is not evidence of a reproduced production gameplay defect. No physical devices or Safari/Firefox were independently tested during this session; the owner’s previously completed physical acceptance remains separate. Production databases, data and migration histories were untouched.
