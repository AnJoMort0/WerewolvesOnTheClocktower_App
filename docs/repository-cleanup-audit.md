# Repository cleanup audit

## Baseline

The audit started at `a45f7f5b8d6cf998dc9996eead18b11d9f70e502` on `main`, with no tracked working-tree changes. The untracked skill files belong to the owner. Implementation is on the local `cleanup/repository-modernisation` branch.

The starting architecture had two React entries. The game used Supabase in Cloudflare Pages builds and a lightweight adapter over the local Node server for fully offline LAN games. The standalone rulebook shared the domain and artwork and used its own Vite build. The Windows release bundled the prepared game, server, and runtime.

| Check | Before cleanup |
| --- | --- |
| Windows tooling | Node `22.23.2`, npm `10.9.8`, lockfile install passed |
| Vitest | 503 tests in 58 files passed |
| TypeScript and ESLint | Both passed with one Fast Refresh warning. Strict probe reported 9 diagnostics. Adding unchecked indexed access reported 218 and adding exact optional properties reported 87. |
| Builds and smoke tests | App, standalone rulebook, LAN preparation, and all three Edge smoke tests passed. Vite reported large chunks in both builds. |
| Windows package | ZIP and SHA-256 generated. The portable launcher accepted the packaged runtime in prepare-only mode. |
| Hosted local | SQL and hosted browser smoke tests blocked because the Docker Desktop Linux engine could not be reached. |
| Knip `6.49.0` | 23 unused export flags, 37 type flags, 1 declaration flag and 6 dependency flags. The declaration and five build, font or CLI dependencies had callers. |
| jscpd `5.4.3` | 22 clone pairs, 295 duplicated lines across 198 inputs, using 10 lines and 70 tokens. |
| dependency-cruiser `18.9.0` | 193 JavaScript and TypeScript modules and one cycle with a type-only edge between role definitions and beginner mode. |
| Modern Web Guidance `1.0.2` | 9 app findings across 114 eligible files. 7 were ES2023 collection API suggestions that require a browser compatibility check. Zero findings in the service worker. |
| npm registry audit | 20 reported entries, including 2 critical and 3 high. Omitting development dependencies reported 7. Counts include packages affected indirectly. |

The asset baseline had 242 source images and 242 corresponding display copies. The 249 protected non-display images under `src/assets`, `docs/images`, and `public` matched their Git blobs. The SHA-256 of the LF-delimited Git index inventory was `d30e77ed54dd6b8a9980961b3afd0c2b536846674b6499f84dece2c0445929cd`. Initial builds ran in a disposable copy because the Vite hook could write tracked display artwork.

## Findings and work order

| Severity | Confirmed baseline finding | Change |
| --- | --- | --- |
| High | A failed role, start, or end-game write could be announced as successful. A failed join lookup could fall through to creating a player. | Check the durable outcome at the operation boundary. Preserve the last usable state and present retryable failures. |
| High | Parallel player requests and GM approval could replace the same room JSON. The LAN allowlist omitted the Bone Collector copy action. | Add atomic request operations with stable request identity and mirror their contracts on LAN. Keep GM approval and use the effective decision. |
| High | LAN state could change in memory before persistence succeeded. GM and player routes could reuse state across identities. | Commit local storage before sending events. Scope restore, subscriptions, and async work to the active identity. |
| High | Legacy room events and data can carry more than the phone UI displays. The live shared display can open the full log. | Preserve the owner-selected trusted-group model. A separate privacy review must determine room membership, GM authority, recipient delivery, and the live display's audience. |
| Medium | Role definitions, translated names and digital script metadata had multiple sources. Generator auto-fix displaced satisfied requirements in feasible drafts. | Make mechanical metadata canonical. Keep the analogue script distinctions and fix feasible replacements with regression tests. |
| Medium | Six private reveal modes repeated snapshot lifecycle. Multiple role dialogs repeated the same selection shell. | Share cache and modal code with legacy reads and role-specific results. Verify actual selection and recovery. |
| Medium | Vite development and build hooks regenerated display assets in the source tree. | Use tracked display copies in all normal commands. Keep the explicit optimiser and check for missing copies without modifying files. |
| Medium | JavaScript entry points were outside lint. Browser scripts repeated setup and cleanup and could mask a test failure. | Check scripts with their actual environment globals. Use a shared Chromium driver that reports startup and disconnection failures. |

## Repeatable checks

Start with `npm ci`, `npm test`, `npm run typecheck`, `npm run lint`, and `npm run assets:check`. Build the hosted game, rulebook and LAN app independently. Use `npm audit` and `npm audit --omit=dev` with registry access. Verify advisory applicability with `npm explain` and the published ranges.

The maintenance audits are optional. Use pinned packages in a temporary directory with `--ignore-scripts` and leave them out of the application manifests. Install `knip@6.49.0`, `jscpd@5.4.3`, and `dependency-cruiser@18.9.0` there. Execute these tools from the checkout and put raw results in an ignored build folder.

- Knip uses `config/knip.json` and `--tsConfig config/tsconfig.app.json`. If its raw parser cannot allocate memory on Windows, set `KNIP_DISABLE_RAW_TRANSFER=1` to use Knip's supported parser path. Review reports against CSS imports, package and workflow commands, dynamic imports, asset and rule registries, migrations, SQL tests and launchers before removing anything.
- Run jscpd on `src scripts server config public supabase .github` with `--min-lines 10 --min-tokens 70 --reporters json --ignore "**/assets/**,**/.temp/**"`. Keep workload and tokenizer versions consistent across comparisons.
- Run dependency-cruiser on `src server scripts config public` with `--no-config --ts-config config/tsconfig.app.json --ts-pre-compilation-deps --exclude '^node_modules' --output-type json`. When installed outside the checkout, set `NODE_PATH` to the repository's absolute `node_modules` path to resolve TypeScript. Verify the graph contains the TSX entry points and includes type-only edges.
- Review Modern Web Guidance on `src` and `public` and check candidates against the shipped browser target. Run guardrails that already have clear findings, such as the asset inventory check and app typechecking, in the existing release workflow.

## Game and privacy decisions

The owner chose the trusted-group model and GM-controlled disclosure of the shared display log. The Generator keeps selected linked roles and families in feasible corrections. An impossible draft stays available for editing and offers the GM a choice of removing a group or adding enough seats. See the [trusted-group recovery design](privacy-and-gm-recovery-proposal.md) for the final authority and rollout decisions.

## Final architecture and review groups

| Responsibility | Authoritative implementation |
| --- | --- |
| Playable roles, limits, prerequisites and Beginner roster | [roles.ts](../src/lib/roles.ts). [roleValidation.ts](../src/lib/roleValidation.ts) applies those definitions to Generator drafts. |
| Playable order and teams in the rulebook | [rolePresentation.ts](../src/lib/rolePresentation.ts). [rulebookContent.ts](../src/lib/rulebookContent.ts) owns analogue scripts and prose. [nightScript.ts](../src/lib/nightScript.ts) owns digital order, readers and conditions. EN, PT and FR have typed translated copy. |
| Artwork and visual identity | [skinPacks.ts](../src/lib/skinPacks.ts) resolves variants. The app and rulebook import existing WebP display copies. The [asset script](../scripts/optimize-assets.mjs) only writes copies when explicitly asked to optimise. |
| Game surfaces and reveals | [PhoneRevealSelection.tsx](../src/components/game/PhoneRevealSelection.tsx) shares private selection behavior. [usePhoneActions.ts](../src/hooks/usePhoneActions.ts) shares synchronization and reveal recovery. Role-specific effects and content remain in the relevant gameplay code. |
| Shared timed phase and daytime requests | [playerActions.ts](../src/lib/playerActions.ts) and [playerActionClient.ts](../src/lib/playerActionClient.ts) define the daytime contract. The SQL migration and LAN server enforce the same revision and idempotency behavior in their own stores. Browser-local projections tick without repeating durable writes. |

Behaviour-preserving changes consolidate role metadata, night-step identity, reveal state, presentation and browser tooling. The cleanup removed the separate Beginner roster, redundant role labels from mechanical definitions, unused dialog and select wrappers, the unused Traveller exile calculator, and a test-only Dog-Wolf objective helper. The exile-only unit assertion was removed. Dog-Wolf assertions exercise the real assignment path, and the three-language translation completeness test supersedes the older narrow poison-text check.

Bug fixes cover feasible Generator drafts, false success after failed room or role writes, transient lookup errors, duplicate and stale daytime actions, missed or uncertain updates, malformed saved identities and backups, and persisted LAN changes that previously could become visible before a successful disk write. Diagnostics omit private game payloads. Active GM snapshots that fail recovery checks are retained for manual recovery and excluded from automatic LAN backup. The hosted service worker now caches app assets only, bypassing multiplayer endpoints.

Dependency and toolchain changes have separate review commits. The final versions are Node `26.13.1` with npm `11.20.0`, React Router `7.18.7` on React 18, Vite `7.3.8`, Vitest `5.1.2`, TypeScript `5.9.3`, typescript-eslint `8.74.0`, Node types `26.6.11`, PostCSS `8.5.34`, and Sharp `0.35.6`. The lockfile also resolves patched transitive packages, including `postcss-selector-parser` `6.1.6` inside Tailwind's existing range. The unused Tailwind typography plugin was removed. Vite retains the prior ES2020 and browser targets. Vite 8 would change the build toolchain, React Router 8 would broaden the React upgrade, and Vitest 5 passed the test suite on Node 26 after Vitest 4's storage setup failed. [Node release](https://nodejs.org/en/blog/release/v26.13.1) · [Vite migration](https://v7.vite.dev/guide/migration) · [Router releases](https://reactrouter.com/start/changelog) · [Vitest migration](https://vitest.dev/guide/migration/) · [Selector parser advisory](https://github.com/advisories/GHSA-rj75-hqrm-r3gf)

Strict TypeScript now checks the app and tests. ESLint covers JavaScript entry points, the service worker and browser smoke scripts, and restricts core rules from importing UI or transport modules. The existing release workflow runs lint and the asset inventory check. Optional maintenance scans remain reproducible without application dependencies. [AGENTS.md](../AGENTS.md), the [development guide](development.md), the [offline LAN guide](offline-lan.md) and the [free-tier audit](free-tier-audit.md) document the verified ownership boundaries, verification and rollout procedure.

## Second pass and verification

| Check | Before | Final |
| --- | --- | --- |
| Vitest | 503 tests in 58 files | 519 tests in 59 files |
| TypeScript and ESLint | 9 diagnostics in the strict probe and one lint warning | Strict typecheck and lint passed. Optional unchecked-index and exact-optional probes reported 214 and 79 diagnostics. These settings would require a wider compatibility pass. |
| Knip | 23 export flags, 37 type flags, 1 file flag and 6 dependency flags | 1 export and 4 type flags from generated Supabase definitions, and 1 file flag for the LAN server's TypeScript declaration. Retained both generated bindings and the compiler-used declaration. Zero remaining dependency flags. |
| jscpd | 22 clone pairs, 295 duplicated lines across 198 inputs | 16 clone pairs and 201 duplicated lines across 210 inputs. Remaining matches include generated types, SQL checks under row locks, role-specific UI, and fixtures. |
| dependency-cruiser | 1 cycle across 193 JS and TS modules | Zero cycles across 203 JS and TS modules, including type-only imports. |
| Modern Web Guidance | 9 app flags, zero in the service worker | 8 app flags across 121 files, zero in the service worker. Generator now uses native form submission. The remaining suggestions require runtime APIs outside the build's browser target. |
| npm registry audit | 20 entries overall and 7 with development dependencies omitted | Zero in both scopes. This is the registry result for the final lockfile. |

The parity pass compared 480 seeded drafts, all 225 localized digital night steps, 18 standalone rulebook renderings, and 4,140 skin resolutions with the original revision. Behaviour tests also exercise missed events, duplicate and stale requests, one-time charge spending, temporary persistence failure, corrupt backup exclusion, pending phone choices and private-reveal opacity.

| Verification | Result |
| --- | --- |
| Clean `npm ci`, tests, strict typecheck, lint and asset check | Passed on Windows with the pinned Node and npm. Install output included upstream jsdom dependency deprecations and warnings about SWC and esbuild lifecycle scripts. |
| `build`, `rulebook:build`, `lan:prepare` | Passed. The build retains the large-chunk warning. |
| LAN, touch and rulebook browser tests | Passed in Edge. The LAN run blocked external HTTP and reported zero external requests. The rulebook run exercised the GitHub Pages subpath, Beginner Mode, character anchors and refresh, all three languages, art, fonts and lore. |
| `test:timer-local` and `test:player-actions-local` | Passed in the disposable Supabase SQL database under the `anon` role. The suites roll back their fixtures. |
| `test:hosted-timer-local` and `test:hosted-phase-local` | Passed in Edge against the disposable Supabase API and Realtime. Checked missed events and recovery from a lost successful RPC response. Observed 3.2 seconds of countdown ticks with zero Supabase requests. The harness allows more time for first paint on a cold Vite start. Gameplay timeouts retain their original deadlines. |
| Windows portable release | `lan:release`, the packaged launcher's `-PrepareOnly` check, and ZIP SHA-256 verification passed. The 283 entries include the pinned Windows runtime and the LAN action implementation. The archive excludes environment files and saved games. |

The protected artwork audit rehashed all 249 original binaries against the Git baseline. The inventory SHA-256 is still `d30e77ed54dd6b8a9980961b3afd0c2b536846674b6499f84dece2c0445929cd`. All 242 source-to-display entries passed the read-only inventory check. The game and rulebook builds, offline preparation, tests and browser runs left tracked artwork unchanged.

## Remaining limits

- The daytime transaction covers the shared queue. The legacy multi-player night and phase flows still contain sequences of individually checked writes. A hard GM browser or process failure after a durable approval and before its local effect is applied still needs a recovery design.
- Server-enforced privacy, durable GM authority, the legacy hosted lifecycle heartbeat, and live display log visibility remain separate work. The hosted rollout needs the additive RPC migration first, with old tabs reloaded before play. Production verification and deployment require separate authorization.
- The Vite large-chunk warnings remain. Physical Wi-Fi, phone sleep, touch devices and representative event size need human rehearsal.

## Physical playtest checklist

1. Start the portable kit on Windows with WAN disconnected. Use the GM QR code to join from an iPhone and an Android device on the same network.
2. Assign roles, start a game, and confirm private reveals, touch seat changes, phone choice confirmation and a Traveller's approval with different phone and GM screens.
3. Sleep and wake one phone during a countdown. Refresh another during an active prompt. Compare paused and resumed deadlines and verify that an approved action consumes its charge once.
4. Restart the LAN launcher and rejoin the saved room. Run Day, Tribunal, vote and game-over. Repeat the reconnect and action flows on an approved hosted test environment when one is available.

## Targeted pre-merge review

The follow-up began at `fb76a79`, which includes the owner's AI skills commit. The technical scope was the previous audit's outstanding findings, compatibility, and production handoff. [Integration and rollout](premerge-integration.md) · [Player privacy and GM recovery proposal](privacy-and-gm-recovery-proposal.md) · [Character Generator choices](character-generator-constraints.md)

### Review of all 16 original jscpd matches

Locations refer to the pre-merge baseline. The reproduction command and tokenizer thresholds above apply to this list.

| # | Files and baseline lines | Responsibility and disposition |
| --- | --- | --- |
| 1 | `scripts/capture-presentation.mjs:70`, `src/test/e2e/lan.smoke.mjs:78` | Both restore deterministic roles and deliver them via the GM UI. Shared `deliverFixtureRoles` in the existing browser helper. The demonstration and test assertions stay with their callers. |
| 2 | `src/components/game/FortuneTellerRevealModal.tsx:53`, `src/pages/GMRoom.tsx:6445` | Same poisoned Fortune Teller misinformation. Shared the rule in `gameRules.ts`. It chooses distinct eligible false roles until the pool is exhausted, then permits repeats. |
| 3 | `src/components/game/GameOverModal.tsx:14`, `src/components/game/WinConfirmModal.tsx:27` | Same animation pattern on two overlays with distinct stacking, audiences, content, and actions. Both consume the authoritative backdrop hook. Kept the local layout. |
| 4 | `src/components/game/NightScript.tsx:88,318` | Overlapping type fields describe the Night Script's public controls and the line renderer's selected inputs. Kept the visible boundary around the renderer's required line-specific values. |
| 5 | `src/components/game/NightScript.tsx:801,856` | Same nearest-living-neighbour lookup, also used for phone selection. Shared the seat ordering in `gameRules.ts`. Bear, Bunny, and phone callers retain distinct selection eligibility and results. |
| 6 | `src/integrations/supabase/types.ts:221,246` | Generated types for separate RPCs have similar parameter shapes. Kept the generated interface intact. |
| 7 | `src/pages/GMRoom.tsx:2532,2571` | Reset and undo share local cleanup through existing helpers. Their durable writes, final status and allowed next screen differ. Kept the explicit operations and error boundaries. |
| 8 | `src/pages/GMRoom.tsx:3455,3653` | The Rusted Knight branches share tetanus and source bookkeeping. Shared that state change. Target selection, poisoning rules and execution wording stay in their own branches. |
| 9 | `src/pages/GMRoom.tsx:3862,4368` | Death finalization applies the same Prophecy marker and removes Enemy. Shared the effect settlement across the two boundaries. |
| 10 | `src/pages/GMRoom.tsx:7686,7884` | Identical independent-power controls on two GM layouts. Both call the same handler. |
| 11 | `src/test/components/game/NightScript.test.tsx:1041,1067` | Identical Actor and idol setup exercises distinct initial and later night behavior. Retained the explicit fixture inputs and expectations. |
| 12 | `src/test/components/game/NightScript.test.tsx:1377,1454` | Shared Dog-Wolf setup tests different copied roles and observable results. The fixture shows the condition each test needs. |
| 13 | `src/test/e2e/hosted-phase.smoke.mjs:3`, `src/test/e2e/hosted-timer.smoke.mjs:3` | Shared loopback credential validation and local REST behavior belong in the existing local Supabase helper. Temporary browser contexts and assertions stay per suite. |
| 14 | `src/test/e2e/hosted-phase.smoke.mjs:47`, `src/test/e2e/hosted-timer.smoke.mjs:52` | Same Vite subprocess startup, readiness, and shutdown. Shared the lifecycle in the local Supabase helper with the two existing ports. |
| 15 | `supabase/migrations/20261129235126_atomic_room_player_actions.sql:24,92` | Submit and resolve validate and lock the same shape before evaluating different requests. Kept the deployed migration's explicit transaction boundaries and SQL history. |
| 16 | `supabase/migrations/20261129235126_atomic_room_player_actions.sql:25,176` | The matching load/lock logic also protects compare-and-swap sync. Same state schema, distinct write intent. Kept the migration SQL unchanged. |

### Silent failures and deliberate recovery

- A room-scoped, idempotent death batch now runs before either local night boundary advances. The GM checks every target and re-reads on a lost or incomplete response. A failed batch leaves the current phase, red-X statuses and script progress available for retry. The shared timer RPC still owns the public phase and its revision. The roster batch and timer update have separate commits.
- The approval client checks the RPC envelope and preserves command identity after a rejected promise or an error response. Pre-revision no-op states remain supported. A successful-looking approval without a revision is rejected. Duplicate resolutions return the durable decision, while applying a private effect after the GM process closes still depends on the proposed authority change.
- GM join-link and Generator copying now share the clipboard helper. Copy failures display a localized status and rich copy can fall back to text. The Generator rejects fractional headcounts and keeps existing game-card policy. The browser's legacy text-copy path is intentional for LAN devices on plain HTTP.
- Reviewed remaining storage, timer, auth, event, UI and launcher fallbacks. Absent optional preferences, LAN clipboard/audio limitations, cancelled browser requests, cached static navigation after a disconnect, pre-revision queues and versioned saved snapshots retain their existing recovery paths. The LAN SDK cast adapts the supported game transport methods and the real-browser checks exercise that subset.
- Known residuals include multi-write dawn role changes, browser-only effect application and game log persistence, and permissive hosted room/player policies. A subset of an intended batch may already have changed if a roster target was removed concurrently. Verification keeps the GM in the current phase until targets reconcile. The cross-backend private checkpoint and public phase change require the design decision recorded in the [separate proposal](privacy-and-gm-recovery-proposal.md).

### Production JavaScript size

Sizes are decimal kB for minified output, with gzip in parentheses. Totals add all JavaScript chunks, including chunks users may never load. Use a configured hosted build for comparison. An empty hosted environment can let the compiler discard the client because startup will fail.

| Build | Before, all JS | Final, all JS | Final largest chunk |
| --- | ---: | ---: | ---: |
| Hosted main app | 1,673.8 (584.9) | 1,673.6 (584.9) | App, 542.4 (169.6) |
| Windows LAN | 1,674.6 (585.3) | 1,500.0 (539.5) | App, 368.9 (124.2) |
| Standalone rulebook | 603.1 (194.3) | 603.2 (194.4) | Rulebook entry, 603.2 (194.4) |

Rollup module attribution found the main App chunk's largest contributors in Supabase Auth and Storage, React Router, Tailwind Merge, Motion's projection engine and the select component. The standalone entry's largest contributions were the complete three-language rulebook content, React DOM, Router, Tailwind Merge, select and translations. The hosted and rulebook chunk warnings remain.

The LAN build now uses Vite's explicit `lan` mode and excludes the hosted SDK at compile time. An instrumented Rollup build found 32 Supabase SDK modules in a configured hosted build and none in LAN mode, even when the environment had a disposable hosted URL. The actual Windows preparation reduced emitted JavaScript by 174.7 kB and its total gzip size by 45.8 kB. The game and rulebook still use the existing browser target. Further splitting the large chunks would require measuring which code can truly be omitted for a visited route or language. A split solely to lower a warning redistributes the same bytes.

### Final targeted verification

| Check | Result |
| --- | --- |
| jscpd `5.4.3` | 8 matches and 97 duplicated lines across 213 inputs, down from 16 matches and 201 lines across 210 inputs. The eight retained pairs are items 3, 4, 6, 7, 11, 12, 15 and 16 above. |
| Knip `6.49.0` | One unused-export flag (`Constants`) and four unused-type flags (`Tables`, `TablesInsert`, `Enums`, `CompositeTypes`) all belong to generated Supabase bindings and are retained. The one unused-file flag is `server/lan/server.d.mts`, used by TypeScript for the Node server import. Zero unused dependencies and zero unresolved references. |
| dependency-cruiser `18.9.0` | 206 JavaScript and TypeScript modules. Zero cycles, including type-only imports. |
| npm advisories | Both the complete locked tree and production scope reported zero advisories. Dependency versions above still apply. Node was `26.13.1` with npm `11.20.0`. |
| TypeScript, ESLint and Vitest | Passed. 527 tests across 61 files. New coverage checks lost approval responses, the legacy no-revision response, incomplete or lost roster writes, duplicate clicks and LAN persistence failure. |
| Builds and browser tests | App, rulebook and LAN builds passed. LAN browser, touch and standalone rulebook browser checks passed. The LAN smoke interrupted the roster write, checked that the current phase and GM red X remained, and confirmed that a duplicate retry click advanced once. |
| Local Supabase | Both SQL suites and both browser suites passed on a disposable project. The SQL tests cover stale requests. The hosted timer smoke verified the roster death and recovery after a phase request failed. The hosted phase smoke initially timed out at browser navigation and passed on a separate rerun. |
| Windows packaging | The 283-entry archive, SHA-256, exclusions, and packaged `-PrepareOnly` launch passed. |
| Artwork | The 249 protected originals matched the recorded inventory hash. All 242 display images passed `assets:check`, and Git shows zero changes to either artwork tree. |

## Trusted-group recovery follow-up

The GM checkpoint is saved alongside related changes to the roster, phase, timer or action receipt. The GM computes outcomes in the browser and sends them with a revision and command ID. Postgres shares the existing room lock and LAN replaces its saved game file before sending updates. Reloading or opening the same room on a replacement GM device reads the latest confirmed state. The GM can explicitly show and withdraw the live log on the shared display.

- The pinned duplication scan found seven matches and 82 duplicated lines. These were all in the previously reviewed set. They cover distinct log and confirmation dialogs, night script rendering and test cases, generated Supabase types, and the historical SQL action functions. The GM snapshot and separate night-roster writers were removed.
- Knip retains the generated Supabase `Constants` export and four types, `Tables`, `TablesInsert`, `Enums` and `CompositeTypes`, and the LAN server's compiler-used `server.d.mts`. It found zero unused dependencies. Dependency-cruiser found zero cycles and one unresolved tooling import, `typescript-eslint` from the ESLint config. The actual lint command resolves that import and passes.
- No dependency versions changed during recovery work. The preceding full and runtime npm audits each reported zero advisories on the same lockfile. The hosted and LAN builds remain below the default JavaScript chunk warning threshold. The standalone rulebook still reports its 605.35 kB entry chunk, 195.26 kB compressed.
- Both artwork trees were checked byte for byte against Git. The 249 protected originals retain the inventory hash above and the 242 display copies passed the inventory check. The portable Windows ZIP passed the checksum, contents and packaged launcher checks.
- All 526 unit tests, strict typechecking and lint passed. The app, LAN and standalone rulebook builds passed. Offline Edge covered interruption and retry during approval and Next Night, a server restart, private phone reveals and shared-display withdrawal. Local Supabase passed all three SQL suites and both hosted Edge suites. The hosted timer suite verified recovery by room code in a fresh GM browser. The touch and standalone rulebook Edge suites passed.

Runtime elapsed time and transient phone presentation continue to use their separate storage. LAN can restore the periodic host backups for those fields. A replacement hosted GM device can recover durable roles, powers, outcomes and progress. It may need the GM to reopen a previously displayed phone card. A crash during the short background save window can lose ordinary edits that have yet to be confirmed. Physical multi-device playtesting remains an owner check.

Physical Android and iPhone testing and production rollout remain owner actions. The [integration guide](premerge-integration.md) contains a checklist.
