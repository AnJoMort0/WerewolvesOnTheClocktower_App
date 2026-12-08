# Codex instructions — Werewolves on the Clocktower

Applies to this repository. Keep work focused: inspect only the files and documentation relevant to the request; do not read the entire repository or run every test for a trivial edit.

## Project and architecture

This is a private, non-commercial React/TypeScript/Vite hidden-role game companion for one Game Master (GM) and players on phones. The GM manages rooms, roles, night scripts, day/Tribunal phases, timers, actions and private reveals. Preserve the GM-led rules and the narrow player view: players should only be shown information intended for them.

The game accompanies a physical game among trusted participants who agree to play fairly. Gameplay privacy means presenting the correct information during ordinary play, including after reconnecting, changing rooms, or sharing a display. Deliberate inspection or manipulation of the client is outside the project requirements. Any authentication or authorization infrastructure requires a demonstrated need and owner approval. Protect infrastructure credentials, validate backend operations, safeguard persistence and recovery, and keep the design proportionate to a trusted table.

Two multiplayer paths must remain usable:
- **Hosted:** Cloudflare Pages static frontend + Supabase database/Realtime (`src/integrations/supabase`, migrations).
- **Fully offline LAN:** local Node server (`server/lan`, `scripts/lan.mjs`) and prepared app, without Supabase or internet during play. `npm run dev:lan` is **not** offline mode.

See `docs/development.md` for architecture, commands and deployment, `docs/offline-lan.md` for LAN and recovery, and `docs/releasing-lan.md` for releases. See the operational guidance and optional maintenance checks in `docs/development.md` when changing traffic, persistence or permissions. `docs/database.md` owns the fresh-install baseline and manual hosted database workflow; `docs/archive/gameplay-overhaul-summary.md` retains concise historical context.

## Where to work

- `src/pages/GMRoom.tsx`, `PlayerView.tsx`, `JoinRoom.tsx`, `Index.tsx`: room and player flows.
- `src/components/game`: game screens, shared dialogs and reveals.
- `src/hooks`: runtime and GM/phone synchronization.
- `src/lib`: rules, role registry, phone action modes, game mechanics and translations.
- `src/lib/roles.ts` owns playable traits, prerequisites and Beginner Mode membership. `src/lib/rolePresentation.ts` owns playable rulebook presentation order and teams. `src/lib/phoneActionModes.ts` owns stable phone action identifiers.
- `src/lib/nightScript.ts` owns digital night order and step metadata. `src/lib/i18n/rulebookContent.ts` owns localized character names, analogue scripts, rulebook prose and the character-adding checklist.
- `src/lib/playerActions.ts` and `src/lib/playerActionClient.ts` define the day-action contract and its client operations. The LAN server and Supabase migrations have matching persistence behavior, covered independently.
- `src/lib/gmGameState.ts` defines the versioned GM checkpoint. `useGMGameState` stages resolved mechanics and `useGMCheckpoint` coordinates saves. `gmCheckpointClient.ts` defines the commit and retry contract. The LAN save and Supabase transaction persist the checkpoint with related roster, phase, timer and action changes. See the [authority and recovery contract](docs/development.md#authority-and-current-game-recovery).
- `src/lib/skinPacks.ts` resolves artwork and skin variants. `GameModal`, `GamePanel`, `RevealCardGallery` and `PhoneRevealSelection` are the shared shells for game panels and private reveals.
- `src/lib/i18n/{en,pt,fr}.ts`: in-app text and night scripts; preserve English, European Portuguese and French.
- `src/test`: Vitest tests mirroring source paths; `src/test/e2e`: optional browser smoke tests.

## Implementation rules

- Follow the [gameplay lifecycle contract](docs/gameplay-lifecycle.md) for every character/mechanical change: normal/poisoned behavior, timing/targets, actual source and allocation, independent effects/uses, death/return, copies, objective, information audience, GM apply/correct, logs and durable recovery. Red-X remains night-active; independent attempted/prevented/successful/saved/reverted attacks feed shared death finalization. Legitimate return retains consequences/objective/relationships and renews applicable uses; erroneous-action correction reconciles only its dependants and own allocation within the current night/day/Tribunal cycle.
- Preserve one Lover couple and independent copied Cupid arrows, identified optional supporters, binary poison over independent sources, and applicable continuing protection before one-time protection. Information applies applicable illusion before poisoned misinformation per item (Raven/Swan: living Evil illusion; Housemaid: no illusion interaction). Dog's independent action/guiding line, Actor's permanent-death inheritance, Mime's position/use exception and Collector's separate call remain character-specific. Keep detailed interactions internal and player-facing EN/PT/FR rulebook prose concise. See the lifecycle contract for authoritative operations, log correction and verification.
- Respect the human owner's game design. The ROADMAP describes ideas, **not** approval to choose between alternative mechanics, rebalance roles, or implement every proposed feature. When a choice affects rules, present options and request the owner's decision; proceed with noncontroversial analysis/tests if useful.
- For new playable roles, follow the checklist at the top of `src/lib/i18n/rulebookContent.ts`: unique ID, human-provided artwork and optimized asset, registry, all three translations, rulebook order/content, relevant analog and in-app night scripts, action/state implementation and tests. Do not invent artwork. Rulebook-only extra cards must not become playable roles by accident.
- Keep role identities, alignments, limited-use powers, night order, death/resurrection/poisoning effects and win conditions consistent. Preserve the distinction between analog rulebook text and implemented digital interactions; do not claim an action is automated when it is only narrated.
- Preserve phone secrecy and GM approval flows. On synchronization changes, test missed events, reconnection/refresh, phone sleep, duplicate actions, concurrent messages and different GM/player screens. Do not add high-frequency polling/broadcasts or assume one backend's behavior proves the other works.
- Application interface icons and decoration use provided artwork where suitable, otherwise Lucide. Do not use emojis as interface icons or decoration; preserve user-entered text and character names.
- Keep internal operation identities separate from established visible action names and icons. Contextual Apply/Revert and game logs share the action presentation catalogue; existing application action/effect artwork takes priority over Lucide. Decorative interface emojis remain forbidden.
- Use existing patterns and dependencies where possible; make the smallest maintainable change. Avoid unrelated refactors, new dependencies and speculative abstractions. In UI work, check phone/touch accessibility and keep private reveal dialogs fully opaque.
- Search for an existing implementation before writing a new one. Extend the authoritative implementation when callers share a responsibility. Use typed variants or composition for presentation, and retain dedicated logic for genuinely distinct mechanics. Remove superseded code and tests when their replacements are verified. Do not keep historical gameplay readers solely for old saves.
- Keep mechanical rules independent of React and transport. Decode or validate required external state at the boundary and reject invalid operations. Treat absent optional data, operational recovery and compatibility separately. Check persistence before reporting success, retain usable state through transient failures, and keep credentials and game secrets out of errors and diagnostics.
- Keep gameplay catalogues and checkpoint semantics in the application. Hosted and LAN storage validate the stable `{ version, state }` envelope, safe JSON and resource bounds; they must not enumerate playable roles, statuses, charge fields, action implementations or supported application save versions. Ordinary new characters/effects/checkpoint fields and role-prefixed phone approvals should not require SQL migrations. Add migrations only for actual database structure, permissions or server transaction/protocol changes; retain room/actor/target checks, revisions, deduplication and atomic commits. The app still strictly validates known gameplay state and rejects incompatible saves before use. See `docs/development.md` for the storage contract and migration criteria.
- For changes spanning the roster, phase or GM checkpoint, identify the commit boundary and the recovery source. Preserve command identity on retry and reconcile uncertain writes before repeating an effect.
- Maintain strict TypeScript and explicit switch handling. Fix the underlying types or narrow external data. Use lint for both browser and Node entry points. Tests should protect observable behavior and distinct backend contracts. Verify an existing test is redundant before removing it.
- Keep original artwork and full-resolution source images byte-identical unless the owner explicitly requests a change. Normal development, builds and tests consume checked-in display copies. When the owner changes artwork, run `npm run assets:optimize` explicitly and include the display copies. Run `npm run assets:check` to verify the inventory.
- Verify supported versions, peer requirements and advisory applicability before updating dependencies. Keep the lockfile reproducible and make upgrades independently verifiable. Use the pinned, temporary repository audit tools when a broad cleanup warrants them.
- No production Supabase writes, migrations pushed to live projects, deployments, published releases, destructive cleanup, git push or merge unless explicitly requested. Never commit secrets, `.env`, saved `.lan` data, or generated `.build` artifacts. Treat `VITE_` variables as public. Do not change original human artwork except when explicitly instructed.

## Updates, saved games and hosted databases

Assume development, application changes, merges, releases and deployments take place between games unless the owner explicitly states otherwise. Do not request routine confirmation that no game is active. Once the appropriate verification and any expressly requested review are complete, proceed with authorized merges and deployments automatically; existing authorization, repository protection and production SQL restrictions still apply. If the owner explicitly indicates that a game is active, defer changes affecting the running application. Do not introduce active-game detection, deployment locks, maintenance scheduling or compatibility mechanisms solely to support deployment during gameplay.

Games are not suspended for extended periods and resumed across application updates. New games use the current authoritative application state format. Historical saved-game compatibility, old checkpoint conversions and cross-version game recovery are not requirements unless the owner explicitly requests them. Do not retain obsolete representations, conversion branches, migrations or tests solely for historical gameplay saves.

Current-version recovery remains mandatory: refresh, reconnect, temporary sleep/disconnection, interrupted or uncertain writes, GM recovery and LAN server restart must preserve the running game. Preserve atomic writes, command/retry identity and stale-session protection. Historical save compatibility is separate from meaningful gameplay regression coverage; previously fixed defects still need their permanent tests.

The owner maintains two hosted Supabase databases and applies authorized production SQL manually through each SQL Editor. There are no automatic database migrations or Supabase CLI production migration deployments. Repository migrations define reproducible fresh installations and local tests. Existing production migration records are historical evidence, not an authoritative schema inventory: never repair, delete or reconcile them without an explicit new request, and never make reconciliation a release prerequisite. Never replay the fresh-install baseline against an existing database. If a real schema change is necessary, provide minimal manual SQL and read-only verification, identify database-before-frontend ordering, and await its application before dependent deployment. Preserve unrelated infrastructure and actual ACLs; service-role table DML is not an application requirement.

## ROADMAP ownership

`docs/ROADMAP.md` is human-owned. Codex may add notes, reorganize existing material or add entries in ordinary implementation sections when asked. **Never remove existing items or playtest notes without direct owner confirmation.** Only the human owner adds entries to `Human Tests to Do`, `Other changes Outside of the Repo`, and `Future Plans`.

The owner authorizes ongoing implementation tracking: update ROADMAP in each implementation handoff and tick implementation checkboxes when their full requirements, including subordinate clauses, are implemented and verified. Leave partial or blocked entries unchecked and add a concise progress/pending note with relevant evidence. Code and automated checks do not complete physical playtests or other owner-controlled validation; leave those unchecked until the owner confirms them. When the owner approves a superseding gameplay decision during development, revise affected ROADMAP requirements and their completion state to match it, and keep current gameplay documentation consistent. Reopen checked entries if they no longer satisfy the agreed requirement. Do not treat a proposed alternative as an approved decision. Report checkbox and requirement changes in the handoff.

## Scope, verification and handoff

For a clearly scoped task, implement and verify it without an elaborate planning phase. For ambiguous mechanics, cross-cutting architecture, schema/authority changes or risky sync work, inspect first and propose a short phased plan with acceptance criteria before making major changes; Plan Mode is appropriate. When the user asks for planning only, do not edit application code.

Inspect the available skills at the beginning of each task, use those relevant to the actual work, and state concisely which are being used and why. Do not substitute an improvised generic workflow for an applicable specialized skill, or invoke unrelated skills. Report material skill influence in the handoff.

Verification must be proportional to the change and its dependency/impact boundary. Prefer focused tests during implementation; expand when shared behavior, persistence, transaction contracts, dependencies or an observed failure justify it. Do not repeatedly run expensive unrelated suites after isolated changes. Reuse valid evidence from unchanged systems, explicitly identifying it as historical. Comprehensive integrated verification belongs at meaningful integration/release boundaries. This policy never excuses omitted checks of critical or affected systems.

Choose applicable checks:
- Focused test: `npm test -- src/test/<matching-path>.test.ts[x]`.
- Broad code changes use `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build` as appropriate.
- Rulebook changes: `npm run rulebook:build`; run `npm run test:rulebook-browser` when supported.
- LAN-sensitive changes: `npm run lan:prepare`, then relevant LAN/browser tests when supported; physical multi-device testing must be reported as **not performed** unless actually performed.
- Hosted persistence changes require `npm run test:timer-local`, `npm run test:player-actions-local`, `npm run test:hosted-timer-local` and `npm run test:hosted-phase-local` as applicable against disposable local Supabase. Treat blocked hosted verification as pending even when LAN passes.

Use `untangle-codebase` for repository-wide cleanup, `prune-tests` for reviewing test value, `modern-web-guidance` for browser behavior and accessibility, `react-best-practices` for component and hook work, and the Supabase skills for hosted data work. Project requirements govern gameplay, privacy and the supported modes.

At completion, briefly report: files changed, actual behavior, tests run with results, tests not run and why, remaining risks, and any human playtests needed. Never claim a test, deployment, physical-device check or bug fix succeeded without evidence.
