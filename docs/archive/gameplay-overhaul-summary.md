# Gameplay overhaul: decisions and failure modes

This compact history replaces the phase audits and implementation handoffs. Current behavior belongs in the [gameplay lifecycle contract](../gameplay-lifecycle.md), architecture/recovery in [development](../development.md), and database setup in the [database guide](../database.md). The owner physically accepted the overhaul, including Phases 8, 8B and 8C, before final consolidation. That acceptance is owner-reported; it is not a claim that this consolidation session performed physical-device tests. The [current roadmap](../ROADMAP.md) tracks only outstanding owner requirements; subsequent campaigns are summarized in [implementation history](implementation-campaigns.md).

## Architectural evolution

The app began as a GM-mediated browser companion. The overhaul made independent attempted/prevented/successful/saved/reverted attacks authoritative, added permanent-death/dependency receipts, separated actual objectives from powers and appearance, and attached independent effects, uses and information to their real source/allocation. Permanent owner rulings D01–D37 are preserved in the lifecycle contract, including later superseding Housemaid, Sister-conversion and Grave Robber decisions.

The authoritative command boundary is a GM-resolved staged operation followed by one durable checkpoint commit with related roster, phase, timer and action projections. Commands retain identity and resolved randomness through retry. Postgres and offline LAN have independent contracts. Storage originally enumerated gameplay details; this was superseded by a safe bounded `{ version, state }` envelope, with strict application decoding. Character and checkpoint changes consequently do not require backend gameplay-catalogue updates.

Application updates happen between games. Historical save formats and conversions are outside scope. The historical v11-to-v12 consolidation removed the old format reader. Same-version refresh/reconnect/sleep, uncertain writes, GM replacement and LAN restart remain required. The database envelope is independent of application version changes.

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

## Historical verification

The 7 December 2026 consolidation passed 958 tests in 84 files, strict TypeScript/lint, hosted/rulebook/portable-LAN builds, packaged runtime/checksum checks, and independent LAN/hosted continuous-game, browser and disposable database contracts. All 488 then-tracked artwork files were byte-identical. Permanent failure regressions remain in the test suite; detailed transient plans and environment output remain only in Git/PR history. These are dated outcomes, not the current test or asset count. The owner physically accepted the earlier overhaul. The latest pending physical checks are listed only in ROADMAP. Production databases, ACLs and migration histories were preserved.
