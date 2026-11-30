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

- Knip uses `config/knip.json` and `--tsConfig config/tsconfig.app.json`. Review reports against CSS imports, package and workflow commands, dynamic imports, asset and rule registries, migrations, SQL tests and launchers before removing anything.
- Run jscpd on `src scripts server config public supabase .github` with `--min-lines 10 --min-tokens 70 --reporters json --ignore "**/assets/**,**/.temp/**"`. Keep workload and tokenizer versions consistent across comparisons.
- Run dependency-cruiser on `src server scripts config public` with `--no-config --ts-config config/tsconfig.app.json --ts-pre-compilation-deps --exclude '^node_modules' --output-type json`. When installed outside the checkout, set `NODE_PATH` to the repository's absolute `node_modules` path to resolve TypeScript. Verify the graph contains the TSX entry points and includes type-only edges.
- Review Modern Web Guidance on `src` and `public` and check candidates against the shipped browser target. Run guardrails that already have clear findings, such as the asset inventory check and app typechecking, in the existing release workflow.

## Game and privacy decisions

Feasible Generator corrections should honor existing constraints. Scarce-seat priorities, and the audience for the live shared display log, remain owner decisions. Hosted table access, anonymous room joining, and network-level reveal privacy continue to use the existing trusted-group model. The separate access proposal should weigh restricted per-recipient data and durable GM credentials against browser rejoin, an active game's ability to recover, the offline launcher, and Supabase free-tier traffic.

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
