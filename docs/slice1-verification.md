# Slice 1 verification

## Delivered changes

- PR #41, merge 0060e84. Living ally capture uses the effective objective even for non-waking Ankou. Dead players remain hidden. Shepherd has two ordinary uses across shared counters, copies, correction and validation. Mime retains its established exception. Both analogue night scripts and all three rulebook languages agree.
- PR #42, merge 124f910. Poisoned hunts contribute damaged wolf clothes and no target clothing. Independent contributions remain correctable. The Seer reads unblocked group choices through protection and saves. Vampire conversion retains its pending-victim rule.
- PR #43, merge 47a9162. Execution finalizes within the existing checkpoint and roster transaction. Exiled Travellers are excluded from Ghost powers through the shared eligibility distinction. Tribunal voting and administrative correction remain available.
- PR #44, merge 8649da9. Explicit preferences reserve the largest compatible set in the shared generator. Seasonal artwork retains weighted selection. Prerequisites, whole families, pack sizes, team limits, availability and separate Beginner restrictions remain enforced. Manual edits require confirmation before replacement.
- Chronicle work records the death phase, automatically publishes executions and dawn deaths, preserves manual retractions and removes corrected events. Lover suicide retains its named correction. Daytime Paranoid targeting is independent of night wake eligibility.

The owner excluded room-wide Beginner roster revisions and small-game rebalancing on 21 December 2026. These remain unchecked. Visual work, including Appears Good, remains outside this slice.

## Verification evidence

All checks use Node 26.13.1 and npm 11.20.0 with the checked-in lockfile.

- Integrated Vitest suite passed 1,145 tests in 101 files.
- TypeScript, browser and Node lint, production build and prepared offline LAN build passed.
- Generator simulations covered 8 through 100 seats, complete compatible preferences, conflicting preferences, dependencies, families, seasonal availability, marked Beginner seats and catalogue-wide choices.
- Preference browser checks passed on LAN and disposable local Supabase, including full-roster Reroll, cancelled manual replacement, reload and standalone generator controls.
- Character expansion browser checks passed on LAN and local Supabase, including Ankou, Shepherd correction, private results, failed writes, dawn, execution, automatic headlines, retractions and refresh.
- LAN browser smoke passed with internet requests blocked, including server restart, interrupted approval, command retry, correction and recovery.
- Hosted phase and timer browser checks passed. The timer scenario covers immediate execution, atomic roster death, one headline, uncertain phase writes and recovery on a fresh GM browser.
- Disposable Postgres timer, player-action and GM checkpoint transaction contracts passed.
- Information browser checks passed for private original/copied powers, stable saved results, poison/illusion, failed-write retry and GM/phone refresh.
- The continuous gameplay browser scenario passed through original/copied powers, clothing, immunity, poison, Tetanus, returns, corrections, failed retries, victory and private/shared recovery.
- Standalone rulebook build and browser checks passed for EN, PT-PT and FR. Asset inventory passed for all 251 checked-in display copies.

The Chronicle uses application checkpoint v17 to require the phase of death. Historical saves are not converted. Storage envelopes and transaction protocols are unchanged, so no SQL migration is required. Production databases were not modified.

Physical multi-device playtests were not performed. Automated browser devices and isolated sessions do not establish physical phone sleep or Wi-Fi behavior.

## Delivery notes

Each merged PR passed both Cloudflare production checks and GitHub Pages. The known Supabase Preview migration-history failure was left untouched. React, modern web guidance and Supabase skills informed presentation and local verification. The original checkout's artwork and unrelated role ordering edits were preserved.
