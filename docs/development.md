# Development and Maintenance Guide

This document is for the project owner and maintainers. It collects the technical information needed to understand, run, test, deploy, and maintain the companion while keeping the public README focused on the game itself.

## Contents

- [Project scope](#project-scope)
- [Technology](#technology)
- [Repository structure](#repository-structure)
- [Requirements](#requirements)
- [First-time setup](#first-time-setup)
- [Commands and local development](#commands-and-local-development)
- [Publishing the Windows LAN download](#publishing-the-windows-lan-download)
- [Publishing the standalone rulebook](#publishing-the-standalone-rulebook)
- [Application routes](#application-routes)
- [Supabase](#supabase)
- [Hosted deployment](#hosted-deployment)
- [Troubleshooting](#troubleshooting)
- [Smoke test](#smoke-test)
- [Known limitations](#known-limitations)
- [Cleanup and security](#cleanup-and-security)

## Project scope

The application is a private, non-commercial companion for a custom hidden-role party game. One Game Master runs the session while players join from their phones.

The GM interface supports room creation, room-code and QR sharing, seating, role assignment, role distribution, night-script progression, status tracking, role-specific information reveals, and movement through day, Tribunal, and night phases.

The player interface is intentionally narrower. During normal play, a player should see only their own role, public table state, phase and timer information, and reveal popups explicitly sent to them by the GM.

### Session flow

**GM flow:** create a room, share its code or QR link, seat players, assign and send roles, run the night/day/Tribunal flow, trigger private reveals, and finish the game.

**Player flow:** join through a room code or QR link, enter a display name, keep the same browser available for the session, and use the phone interface for private role information and public game state.

Returning players can use **Return to my player** on the room's name-entry screen when browser storage is unavailable in a different browser context. The existing case-insensitive name lookup reuses the original ID/token; an explicit confirmation precedes navigation to private information. Recovery mode never inserts a player for an unknown name, rejects ambiguous matches, and rechecks the room and identity when confirmed. It does not rotate tokens or mutate gameplay. Existing saved-session navigation remains automatic. Reset moves the actual players; storage-independent recovery uses their original names with the new room code. Run `node src/test/e2e/player-device-preview.smoke.mjs` and `node src/test/e2e/stop-room.smoke.mjs --reset` after LAN preparation; both accept `--hosted` for disposable local Supabase. Physical iPhone Camera/browser handoff still requires device verification.

### Implementation history

The project began in Lovable and is now maintained directly from this repository with local code changes. Lovable is not required to build, run, deploy, or maintain the application.

AI-assisted development has been used for implementation, first through Lovable and later through Codex. The game mechanics, role interactions, priorities, corrections, and creative direction remain human-led. All visual assets are human-created.

## Technology

See [operational guidance](#traffic-capacity-and-diagnostics) for traffic and recovery constraints. Historical capacity calculations are dated evidence, not current service guarantees.

- Frontend: React, TypeScript, Vite, Tailwind CSS, and shadcn/ui
- Package manager: npm with `package-lock.json`
- Backend and shared data: Supabase Cloud
- Realtime synchronization: Supabase Realtime
- Hosted deployment: Cloudflare Pages connected to GitHub
- Local development: Vite dev server on the GM computer

The normal Vite development/preview servers use Supabase Cloud and require internet. For fully offline games, use `npm run lan` after preparing the app, or the portable Windows launcher. See the [offline LAN guide](offline-lan.md) for detailed instructions.

`npm run lan:prepare` builds with Vite's `lan` mode and uses the local transport without the hosted Supabase SDK. The LAN preparation and hosted build share `.build/app`, so prepare the offline app again after a hosted build when running the local server from source.

## Repository structure

- `src/pages/Index.tsx`: create a room or enter a room code
- `src/pages/GMRoom.tsx`: Game Master interface
- `src/pages/JoinRoom.tsx`: player name entry
- `src/pages/PlayerView.tsx`: player phone interface
- `src/components/game`: game-specific interface components
- `src/components/game/GameModal.tsx`: shared reveal dialog shell, heading, scrolling body, and fixed footer
- `src/components/game/RevealCardGallery.tsx`: shared single-card and multiple-card layout, artwork, role links, copied-card badges, and charge markers
- `src/components/game/PhoneRevealSelection.tsx`: common phone and GM target picker and reveal controls
- `src/lib`: roles, localisation, night script, rulebook content, and join URL helpers
- `src/lib/roles.ts` owns playable roles, eligibility and prerequisites. `src/lib/rolePresentation.ts` owns their rulebook presentation metadata.
- `src/lib/nightScript.ts` owns digital step order and metadata. Use the named step keys in the three locale files for wording. The analogue script remains in `src/lib/i18n/rulebookContent.ts`.
- `src/test`: automated tests grouped to mirror the application folders, plus shared test setup
- `scripts`: maintenance scripts, including artwork optimisation
- `server/lan`: offline room storage, event relay, and static app server
- `docs`: development and maintenance documentation
- `src/integrations/supabase`: Supabase client and generated types
- `src/assets/roles`: editable original character artwork
- `src/assets/display`: generated 512px WebP cards/skins and 128px icons used by the application
- `src/assets/extras`: extra rulebook card artwork used by the in-app reference
- `supabase/migrations`: reproducible database migrations
- `public/_redirects`: Cloudflare Pages single-page-app fallback
- `docs/README.md`: player-facing description and launch instructions; GitHub displays it on the repository homepage
- `docs/ROADMAP.md`: owner-maintained roadmap and playtest notes
- `config`: Vite, Vitest, ESLint, Tailwind, PostCSS, and application/tool TypeScript configuration
- `.build`: ignored generated application, standalone rulebook, portable LAN kit, release ZIP, and downloaded runtime

The root retains npm's manifests, the editor's `tsconfig.json`, shadcn's `components.json`, application `index.html`, environment/version settings, and the double-click launcher. These files serve their tools' standard discovery or the player's launch flow. Original artwork stays available for editing. The game and rulebook import the checked-in display assets. `node_modules` remains ignored in the location npm requires.

Room and player routes scope recovery to the current game. The GM browser resolves mechanics and random outcomes. The versioned GM checkpoint is saved by Supabase or the LAN server. Commands can commit the checkpoint alongside related roster, phase, timer and day-action changes. `src/lib/gmCheckpointClient.ts` describes the save, retry and revision contract. Phones continue reading public phase, assignment and action projections through their existing interfaces. The display has a public seating projection and a log button on the shared display. See [authority and current-game recovery](#authority-and-current-game-recovery).

## Requirements

- Node.js 26 LTS. Use the exact version in `.nvmrc` for the portable kit.
- npm 11.20.0 or a later npm 11 release. The pinned Node distribution includes npm.
- Docker Desktop for optional local Supabase migration tests. The Supabase CLI is included in development dependencies.

## First-time setup

1. Install Node.js from <https://nodejs.org/>.
2. Open a terminal in the project folder.
3. Install dependencies:

   ```sh
   npm ci
   ```

4. Copy `.env.example` to `.env` and provide the Supabase values:

   ```sh
   VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
   ```

5. For hosted deployments or a fixed base URL in generated QR codes, optionally set:

   ```sh
   VITE_PUBLIC_APP_URL=https://your-hosted-app.example
   ```

## Commands and local development

Common verification commands:

```sh
npm ci
npm test
npm run build
```

After adding, editing or reorganizing owner-provided PNG/JPG/JPEG artwork under `src/assets`, run
`npm run assets:optimize`, then `npm run assets:check`. Commit originals, matching WebP files and
`src/assets/display/inventory.json` together. The inventory records source/output content hashes and
the conversion recipe; timestamps are irrelevant. Unchanged images are skipped, including after a
Git checkout. `--force` explicitly rebuilds everything. Missing or stale copies list their paths and
the regeneration command; CI checks the inventory without processing images. For a directory move,
remove the obsolete display paths alongside the old source paths. Originals are never rewritten.
If Sharp cannot load, run `npm ci` with the pinned Node/npm versions. On Windows, close this
repository's dev/build processes if npm reports a locked `esbuild.exe`, then retry installation.
Development, tests and all three builds read checked-in display copies.
The app and README use the optimised copies. The optimiser preserves
aspect ratios and transparency, avoids enlarging small images, and caps each
edge at 512 pixels for cards and 128 pixels for icons. No image processing runs in a player's browser.

### Automated tests

Tests are for everyone maintaining the app. They check game rules and interface behaviour and help catch regressions after changes. They are run by Vitest with `npm test`; they are not part of the player-facing application.

All test files live under `src/test`, mirroring the source folders:

```text
src/test/
  components/game/  # Game interface tests
  hooks/            # Hook and realtime coordination tests
  lib/              # Game rules and utility tests
    i18n/           # Localisation tests
  pages/            # Page tests
  setup.ts          # Shared browser test setup
```

For example, `src/lib/colossus.ts` is tested by `src/test/lib/colossus.test.ts`. Add new `.test.ts` or `.test.tsx` files in the corresponding test folder. Use `@/` imports to refer to application code so imports stay clear and independent of the test directory depth.

Run a single file with `npm test -- src/test/lib/colossus.test.ts`, or use `npm run test:watch` while making changes.

### Development utilities

In a GM room, press the Villager emblem beside the Narrator heading seven times within five seconds to enable development mode. The same native button works with mouse, touch, Enter or Space. The development-tools strip includes **Turn off** and, before assignments, **+8 Test Players**. Each activation adds eight new seated players using unused names and the first available seats; existing players and seats remain intact. Additions use the ordinary player table in either transport, with one insert per batch and no automatic retries after an uncertain response.

Development mode belongs to the current browser tab and survives refresh and GM recovery in that tab. It is not part of the GM checkpoint or room configuration. New utilities should reuse `DevelopmentTools` and the GM's `useDevelopmentMode` state. No development UI is added to player or Shared Display routes.

Generated test players have durable UUIDs in the `7e57c0de` namespace; names do
not identify them. In the unassigned lobby, development mode shows a labelled
Lucide Minus button beside each seated or unseated generated player. It removes
only that row and its individual beginner flag, leaves other seats/configuration
unchanged, and releases the seat for subsequent additions. `remove_test_player`
commits the deletion and GM checkpoint/revision together, using the existing
checkpoint retry/recovery contract. Hosted and LAN validate room membership,
unassigned player rows, lobby status and the generated identity; LAN accepts
explicit generated IDs only from a GM. Ordinary joined/manual players have no
new removal control. See the [manual database prerequisite](database.md#test-player-removal-rollout).

During gameplay, development mode adds **See Player's Device** to the circle and roster player popovers. This opens the existing `/play/:playerId` interface in a separate tab, including for a test player without a device. It uses the ordinary presence heartbeat, targeted phone sessions, action submissions and GM approval/correction. Actions are real. Opening a preview does not join again, rotate a player token or change seating; closing it does not disconnect another view. The real player's saved URL and same-name rejoin remain valid. Turning development mode off hides the option; an already opened tab remains an ordinary player view until closed.

After `npm run lan:prepare`, `node src/test/e2e/development-mode.smoke.mjs` verifies the rendered tools and roster behavior. Add `--hosted` with `LOCAL_SUPABASE_WORKDIR` pointing to a disposable local stack to check the hosted transport; this refuses remote APIs through the existing local-only helper.

`node src/test/e2e/player-device-preview.smoke.mjs` verifies actual preview tabs, concurrent real/preview submissions, night/day actions and corrections, unchanged player identity/seating/recovery, refresh/rejoin and GM recovery. It also checks LAN server restart; `--hosted` runs the matching hosted flow against the disposable local stack.

### Computer-only development

```sh
npm run dev
```

Open:

```text
http://localhost:8080
```

### Local Wi-Fi playtest with phones

This development command still uses the hosted Supabase backend. For a game with no internet, use the [offline LAN setup](offline-lan.md).

```sh
npm run dev:lan
```

Use the `Network` URL printed by Vite rather than `localhost`. Keep the terminal open for the duration of the session.

When a phone cannot open the page, confirm that:

- the phone and computer are connected to the same Wi-Fi network;
- the phone is not silently using mobile data;
- Node or Vite is allowed through the computer firewall; and
- the Wi-Fi network does not isolate connected devices from one another.

### Production preview on the local network

```sh
npm run build
npm run preview:lan
```

## Publishing the Windows LAN download

For the short, step-by-step publishing checklist, see [Publishing a LAN game release](releasing-lan.md). The details below explain the packaging system and its alternatives.

Generated outputs belong under the ignored `.build` directory: `app`, `rulebook`, `lan-kit`, `release`, and `runtime`. Saved games in `.lan` and legacy `.lan-runtime` caches are also ignored. None of these belongs in source control. GitHub releases distribute the ready-to-play binary separately from the source history, as recommended in [GitHub's large-file guidance](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github).

### Build a ZIP locally

On Windows, use the x64 Node version pinned in `.nvmrc` with its bundled `LICENSE` beside `node.exe`.

```sh
npm ci
npm run lan:release
```

This builds `.build/lan-kit` and creates `.build/release/WerewolvesOnTheClocktower-LAN-Windows-x64.zip` plus its `.sha256` checksum. The ZIP contains a portable Node runtime, the app, server, double-click launcher, illustrated player guide, LAN instructions, and licences. It excludes saved games and runtime caches. The build clears the owner's hosted URL and Supabase configuration, and replaces the kit's generated `dist` so obsolete bundles cannot enter a new release. Packaging refuses to replace a kit containing `.lan`; move that used kit to a backup location first.

On GitHub, open **Releases → Draft a new release**, choose a new tag such as `lan-v0.1.0`, add a short description, and attach the ZIP and checksum before publishing. The README links to the releases page and names this exact ZIP. GitHub's automatically supplied **Source code** downloads use the first-time setup launcher instead.

### Let GitHub build and attach it

After committing and pushing `.github/workflows/lan-release.yml` together with the application changes:

1. Open **Releases → Draft a new release**, choose a new tag targeting that commit, describe the changes, and publish it.
2. The **Windows LAN download** workflow installs the pinned Node version on a Windows runner, runs the automated tests and TypeScript check, and builds the ZIP.
3. When the workflow succeeds, it attaches the ZIP and checksum to that release. Until then, the release has only GitHub's source archives; their first-time launcher setup is explained in the offline LAN guide.

Alternatively, open **Actions → Windows LAN download → Run workflow** to build without publishing. Download the **Windows-LAN-download** artifact after success and extract that artifact to obtain the game ZIP. This manual run does not create or change a release. Only the release-upload job receives repository write permission; the build uses read permission. No account tokens need to be added to the project.

Before recommending a release, extract its game ZIP into a new folder and double-click the launcher, then test a phone joining on the intended network. Never include a used kit's game data in a public download.

## Publishing the standalone rulebook

The rulebook has its own HTML and React entry in `src/rulebook`. It uses the shared rules, translations, artwork, skin previews, and lore explanations. Its build includes no game lobby, GM/player screens, database client, LAN server, service worker, or hosted game link. Readers can choose English, Portuguese, or French without downloading or joining a game.

### Enable GitHub Pages once

1. Commit and push the application and `.github/workflows/rulebook-pages.yml` to the repository's `main` branch.
2. On GitHub, open **Settings → Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**. Do not select the `docs` folder as a branch publishing source; this rulebook requires its own build.
3. Open **Actions → Publish rulebook → Run workflow**, select `main`, and run it. Later pushes to `main` rebuild and publish automatically. If the default branch has another name, update the workflow's `branches` setting.
4. When the deployment succeeds, open the URL shown by the workflow's **github-pages** environment. For this repository it is **<https://anjomort0.github.io/WerewolvesOnTheClocktower_App/>**. The player README already links to this address with `?lang=en`.

Use `?lang=pt` or `?lang=fr` for the other languages. Character links use ordinary page anchors, for example `?lang=en#v27`; they survive refreshes without SPA route redirects. Only the `.build/rulebook` artifact is published. No Supabase secrets, Node server, custom domain, or other website configuration is required. The workflow uses the Pages base path reported by GitHub, so assets work at the repository subpath. GitHub Pages must be available for the repository under the owner's plan and visibility settings.

These steps follow [GitHub's Pages publishing-source guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [custom workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). Moving the README into `docs` still allows GitHub to show it on the repository homepage, as described in [GitHub's README guide](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes).

### Preview before publishing

```sh
npm ci
npm run rulebook:build
npm run rulebook:preview
```

Open the preview URL with `/WerewolvesOnTheClocktower_App/` appended and `?lang=en`. The output is `.build/rulebook`; normal app builds use `.build/app`. On another repository or domain, set `RULEBOOK_BASE_PATH` to its URL path, including leading and trailing slashes, when building and previewing. The Pages workflow handles this automatically. Changes to rulebook wording require editing only the shared content and rebuilding.

After building, `npm run test:rulebook-browser` checks the real artifact under the Pages subpath in headless Edge: character anchors and refresh, three languages, lore, artwork, and fonts, with external app requests blocked. It requires the project Node runtime and an installed Chromium browser. Set `LAN_BROWSER` to its executable if Edge is not at the default Windows location. It shares the browser helper with the LAN smoke test and leaves no test data behind.

## Application routes

- `/`: create a room or enter a room code
- `/host`: alias for the home/create screen
- `/host/:roomId`: GM room alias
- `/gm/:roomId`: GM room route
- `/join?room=ROOMCODE`: QR-friendly player join route
- `/join/:code`: player join route
- `/play/:playerId`: player interface

Direct refreshes on deployed routes are supported by `public/_redirects`.

## Supabase

The [database guide](database.md) describes the authoritative fresh-install baseline, disposable local verification, existing production evidence and manual SQL Editor workflow. The owner maintains two hosted databases. Neither is deployed through the Supabase CLI, and no application workflow applies production migrations automatically. Do not replay the baseline against either existing database or change their historical migration records.

### Checkpoint storage and migration criteria

Gameplay schemas and checkpoint versions belong to the application. Hosted and LAN storage validate only the stable `{ version, state }` envelope, safe JSON, resource bounds and transaction metadata. Ordinary character/effect/checkpoint fields and structurally valid role-prefixed action identifiers need no database migration. Schema, permission or transaction/protocol changes require the affected backend contracts and a genuine database change. Keep room/actor/target checks, revisions, deduplication, locking and atomic commits.

The app strictly decodes the current application checkpoint version defined in `src/lib/gmGameState.ts`. Updates happen between games, so there are no historical gameplay-save readers or conversions. Current-version reconnect, refresh, GM recovery, uncertain-write handling and LAN server restart recovery remain required. An incompatible save is rejected without deleting unrelated browser preferences or user data.

The focused character expansion browser checks are `npm run test:characters-lan` (after `npm run lan:prepare`) and `npm run test:characters-hosted-local` (against the disposable local Supabase configured through `LOCAL_SUPABASE_WORKDIR`). They seed a fixed roster, then exercise the ordinary GM and phone action controls, private results, failed-write retry, Dawn, current-poison announcements, Medium participation and recovery. They do not access production databases or replace physical multi-device acceptance.

### Test the baseline locally

Use Docker Desktop and the repository-pinned Supabase CLI in an isolated local work directory/project. Preserve existing development stacks and their saved rooms. Never run a reset against a linked production project. Follow [database verification](database.md) for fresh-baseline and reference-schema comparison, the production-ACL fixture and independent timer/player-action/checkpoint contracts.

### Hosted configuration

Use a project URL and matching publishable key (`sb_publishable_...`) for the browser. Never use `sb_secret_...` or a service-role secret in Vite: `VITE_` values are public build inputs. This trusted-table app does not sign players in with Supabase Auth. Its application calls use anon/authenticated privileges and SECURITY INVOKER RPCs; service-role table DML is not a prerequisite.

Production SQL changes, when actually necessary, are supplied as minimal SQL for the owner to execute manually in both SQL Editors, with read-only verification. Apply necessary database changes before deploying dependent frontend code. Repository baseline consolidation and application-only checkpoint changes do not themselves require production SQL. Unrelated ACLs, infrastructure and historical migration records stay intact.

## Hosted deployment

Assume development, merges, releases and deployments happen between games unless the owner explicitly states otherwise. Do not request routine confirmation that no game is active. After required verification and any expressly requested review, continue authorized merges and deployments automatically, subject to repository protection and the existing production SQL restrictions. If the owner states that a game is active, defer changes affecting the running application. Do not add active-game detection, deployment locks, maintenance scheduling or compatibility mechanisms solely to deploy during gameplay.

The production branch is `main`. Cloudflare Pages builds the Vite app and publishes its static output. The dashboard labels below were checked against the current Cloudflare and Supabase documentation on 2026-10-03.

### Create the Pages project

1. Push the repository and the `main` branch to GitHub. Cloudflare needs at least one pushed branch to select as the production branch.
2. In the Cloudflare dashboard, open **Workers & Pages → Create application → Pages → Connect to Git**.
3. Connect/authorize GitHub, choose this repository, and select **Begin setup**.
4. Set the project name and choose `main` as the **Production branch**. Other branches and pull requests can produce preview deployments.

### Set the build configuration

Use the following values in **Set up builds and deployments**. Leave the root directory at the repository root.

```text
Framework preset: Vite
Production branch: main
Build command: npm run build
Build output directory: .build/app
```

The Vite preset may suggest `dist`; override it with `.build/app`, which is the output configured in `config/vite.config.ts`. Pages installs dependencies from the repository's `package-lock.json`. Cloudflare Pages can read the version from `.nvmrc`. If its build log shows a different runtime, set `NODE_VERSION` to the exact value in that file in the Pages build environment.

This is a static Pages deployment: Pages uploads the build output after the build succeeds. No `wrangler deploy` command, Worker entry point, or Pages Function is needed. If the dashboard asks for a Worker script or a deploy command, return to **Pages → Connect to Git** rather than creating a Worker.

### Set build environment variables

In the Cloudflare dashboard, open **Workers & Pages → your Pages project → Settings → Environment variables**. Add these for **Production**:

```text
VITE_SUPABASE_URL=https://ahbkwclivorvwndnmblz.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=the project's sb_publishable_ key
```

`VITE_PUBLIC_APP_URL` is optional. Leave it unset to use the current site origin for generated join/QR links. Set it only when you want a fixed public base URL; use the same canonical origin as the deployed app.

Cloudflare builds separate **Production** and **Preview** environments. Preview deployments are public by default. If you use them, configure the Preview values to point to a separate Supabase project; otherwise preview builds can read and modify production game data. Do not put a Supabase secret/service-role key in either environment. After adding or changing build variables, trigger a fresh deployment because Vite embeds them during the build.

Select **Save and Deploy** to start the first build. Cloudflare shows build logs, deployment status, and the generated `https://<project-name>.pages.dev` address in the project. Push to `main` to update production; non-production branches create previews. Restrict preview access with Cloudflare Access if the preview itself should not be public.

### Add a custom domain (optional)

Open **Workers & Pages → your Pages project → Custom domains → Set up a domain** and follow the dashboard prompts. Add the domain to the Pages project before creating a DNS record manually. Apex domains must use Cloudflare DNS; a subdomain can use a CNAME to the project's `pages.dev` hostname. See [Cloudflare custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/) for DNS details.

## Troubleshooting

### Build succeeds but the deployment is missing or shows a 404

Confirm the build output directory is `.build/app`, not the Vite default `dist`. `public/_redirects` is copied into the build and provides the single-page-app fallback for direct route refreshes. Check the deployment's build log and **View build** details in the Pages project.

If the screen you are configuring asks for a Worker script or a `wrangler deploy` command, it is the Workers flow, not this repository's static Pages flow. Pages publishes the generated output automatically.

### The app reports missing Supabase configuration

Check that `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are set for the environment that produced the deployment (Production or Preview), and that the URL and key belong to the same Supabase project. Redeploy after changing them.

### Hosted room creation returns `401 (Unauthorized)`

Likely causes include:

- the publishable key does not match the configured Supabase URL;
- a deployment was built before the environment variables were changed; or
- the selected Supabase project is missing the app's tables, grants, or row-level security policies.

Inspect the failed request body in the browser Network panel:

- `Invalid API key`: the key is wrong, disabled, or belongs to a different project.
- `permission denied for table rooms`: required grants are missing.
- `new row violates row-level security policy`: the live insert policy is missing or incorrect.

### Realtime updates do not arrive

Confirm that:

- `rooms` and `players` are included in the `supabase_realtime` publication;
- the browser can reach Supabase;
- the configured Supabase URL and publishable key are from the same project; and
- free-tier limits have not been exhausted by accumulated test rooms or excessive connections.

For a fresh project, the baseline adds both tables to the publication and excludes private checkpoints. For an existing project, inspect live publication membership through the database guide; do not replay the baseline or repair historical migration records.

### Official references

- [Cloudflare Pages Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/)
- [Cloudflare Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)
- [Cloudflare Pages build image and Node versions](https://developers.cloudflare.com/pages/configuration/build-image/)
- [Cloudflare Pages preview deployments](https://developers.cloudflare.com/pages/configuration/preview-deployments/)
- [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Supabase database migrations](https://supabase.com/docs/guides/deployment/database-migrations)

## Smoke test

Run this checklist before a release or an important play session:

- Create a room.
- Join from a phone or private browser window through `/join?room=CODE`.
- Confirm the player appears in the GM lobby and is shown as ready and connected.
- Assign and send roles.
- Confirm each player receives only their own role during normal play.
- Refresh the GM page and confirm the authoritative checkpoint restores the running state.
- Refresh a player phone and confirm it rejoins the same player.
- Open the QR popup on short and tall screens and confirm it is not cropped.
- Trigger Vidente/Menina/Faroleiro/Lobisomem Vidente/Spider/Spy reveal popups and confirm only the intended player screens receive them.
- Use the GM manual game-over flow and confirm players receive the correct victory or defeat popup.
- Run `npm test`.
- Run `npm run build`.

## Known limitations

- Many role actions are still mediated manually by the GM.
- Complete backend validation is intentionally limited for this private, trusted-group use case.
- Latest physical-device validation and the explicitly deferred projects remain on the roadmap.
- Players should normally keep the same browser available throughout a session so the stored player identity can be reused after a refresh.

Track active priorities and playtest findings in [ROADMAP.md](ROADMAP.md).

## Cleanup and security

Delete Old Rooms uses the explicit expiry transaction and fixed 24-hour creation-age cutoff, including rooms marked as playing; it cascades to players/checkpoints and is never invoked for routine verification. The older activity-age housekeeping helper remains in the baseline without a scheduled job. Stop and Reset retain their records. See [database maintenance](database.md#delete-old-rooms-rollout); do not change cleanup behavior or production permissions as part of ordinary maintenance.

Never commit or paste any of the following into the repository:

- database passwords;
- private Supabase keys;
- Cloudflare API keys;
- GitHub personal access tokens;
- account passwords; or
- generated production backups containing private data.

## Authority and current-game recovery

The GM resolves mechanics and randomness once in the browser. `useGMGameState.planChanges` stages the checkpoint, related roster/phase/timer/action projections and linked logs; `useGMCheckpoint.execute`/`runGameCommand` persists the resolved command before publishing or acknowledging it. Postgres serializes transactions behind the room lock; LAN durably replaces its save before sending events. Read the confirmed checkpoint revision and command identity to reconcile an uncertain response before retrying the same payload. An older GM tab cannot silently overwrite newer progress.

The checkpoint revision signal adds `rooms.checkpoint_revision` as a revision-only
invalidation signal on the existing room subscription. Every successful checkpoint,
including private-only changes, updates it in the same transaction/save; duplicates,
stale commands and failed writes produce no new signal. Reset signals both rooms.
No checkpoint payload enters Realtime. Consumers must recover the authoritative
checkpoint rather than infer gameplay from the notification. The owner applied
the prerequisite SQL to both hosted databases; see `docs/database.md` for its
manual SQL and read-only verification.

Multiple GM devices use the same checkpoint authority. Room revision notifications,
channel rejoin and visible wake recover the checkpoint and room/roster projections;
a second checkpoint read fences a roster read that crosses a gameplay commit.
Recovery waits for an in-flight save/command and retains a wake that arrives during
an unfinished read. Gameplay controls remain gated until recovery completes.
An already acquired command may finish its atomic revision check when native-dialog
focus requests recovery during preflight; queued recovery follows that command.
`npm run test:room-management-browser` exercises native dialogs and ordinary setup
on prepared LAN; add `-- --hosted` for disposable hosted storage. See the
[historical regression evidence](archive/implementation-campaigns.md#gm-visual-corrections-and-skin-selectors).
The mounted GM screen, open rulebook, menus and scrolling remain device-local.
Commands check the current revision before planning, then use storage's existing
compare-and-swap transaction. A conflicting intent is rejected and the newest
state is loaded with a notice; the GM may deliberately try the action again.
An uncertain command retains its resolved payload and identity until reconciled.
Autosave/conflict signatures compare JSON content independently of object-key
order, while preserving array order. JSONB recovery must not start unchanged
writes alternating between GM tabs; the display-corrections browser smoke checks
that idle independent GMs retain the same durable revision.
Timer/action conflicts also discard a rejected draft when the checkpoint revision
itself has not advanced. Role selection uses the same durable command boundary.

Definitive gameplay-validation and storage-validation rejections discard their
unexecutable drafts. Recovery of the same durable revision releases the corresponding
phone authorization too; it does not require another GM to commit first. Transient
failures and uncertain writes retain their identical resolved command and randomness.
Safe diagnostics distinguish invalid checkpoints, rejected plans and storage validation
without exposing game state or backend messages. This is separate from PR #59's
native-dialog preflight race. See [the hotfix regression evidence](verification/room-update-hotfix.md).

Phone authorizations and partial interactions are checkpoint state, saved before
acknowledgement. A recovered GM restores them without relying on its local phone
cache. Phone snapshots carry the durable checkpoint revision so device clock
differences cannot make an older GM view replace a newer accepted view. Only a
ready GM publishes views or accepts phone commands. Add `--multi-gm` to
`player-device-preview.smoke.mjs` and `conclusions.smoke.mjs`, optionally with
`--hosted`, for independent GM recovery, approval/phase races, a lost approval
response with a disconnected writer, cross-GM correction, local rulebook scrolling
and public display/reveal recovery. `stop-room.smoke.mjs` also recovers an independent
GM before Stop/Reset. These automated browser checks do not replace physical devices.

Phones read their own intended information and public phase/roster projections. GM checkpoint contents stay outside ordinary room/player Realtime subscriptions. Refresh, visible wake, reconnect and server restart recover current-version state. The countdown projects durable deadlines locally rather than broadcasting per-second state. A regular timer operation may update only the timer; commands that change private state and public projections commit them together.

The player's public hidden screen withholds private information, character cards, Traveller alignment and personal outcomes. An unfinished nighttime action is the narrow exception: it opens its action modal immediately over the public screen, without revealing the underlying role card. Completion or local dismissal returns to the hidden public screen; unrelated results and ally reveals never override it. The existing phone hook retains authoritative session progress, acknowledgement, duplicate prevention and correction/recovery behavior. Explicit Hide Role also dismisses the current action locally. A deliberate 0.5-second hold requests one explicit sync before displaying current private session content; disconnected or unreconciled session views remain withheld. No checkpoint or backend write is created by switching screens or dismissing the local overlay. Hiding removes private content immediately, including exit animations. Mouse, touch and Enter/Space holds reset on release, movement, cancellation, scrolling, additional touches, blur or browser interruption, while ordinary scrolling and pinch zoom remain available.

Run `npm run test:hidden-screen-browser` after `npm run lan:prepare` for real Chromium checks against disposable offline storage. Run `npm run test:hidden-screen-hosted-local` with `LOCAL_SUPABASE_WORKDIR` pointing at an isolated current-baseline local Supabase stack for the equivalent hosted checks. The hosted check builds into `.build/privacy-hosted-app` and accepts only a loopback API. Both cover private actions/results, GM closure/resolution/correction, disclosure reconciliation, refresh/reconnect, public phase/timer/seating, interrupted mouse/touch/keyboard holds and EN/PT-PT/FR layout. They do not replace physical multi-device playtests.

The waiting-room game-mode selector keeps drag positions and elastic deformation in local Motion values. Only completed native radio selections or drag releases update the existing `beginnerMode`/`advancedEnabled` fields; animation frames and cancellations do not save configuration. Delayed lobby phase responses must not replace a newer completed mode choice. Run `npm run test:game-mode-browser` after LAN preparation, or `npm run test:game-mode-hosted-local` against an isolated local Supabase stack, to verify interactions, write counts, delayed responses, current-version recovery and EN/PT-PT/FR layouts. Both save rendered screenshots, animation measurements and a GIF under `.build/verification/waiting-room-mode-selector` (hosted captures in `hosted/`). The selector's ball uses flat primary red; its movement supplies the squash, stretch and rebound. Reduced motion removes deformation and bounce, including when the preference changes while the app is open.

The shared display exposes public seating, deaths, phase/timer and announcements. Independent displays enter by room code beside Recover as GM; they create no player or GM identity. Ordinary presentation reads only the public roster and narrow Chronicle/final-role projection. Show Log restores the established on-demand Game Log: opening it requests only the existing log fields, not the full GM checkpoint, phone sessions, unreleased information results or command authority. Closing it returns to the public circle. The modal and its content remain the existing GameLogModal; no Chronicle substitute or share/withdraw control is introduced. The obsolete same-browser companion cache is removed. This restores the behavior established in ffc2248 and lost for independent displays in 8d9c518. The trusted physical table remains the privacy boundary for deliberate log sharing. Infrastructure credentials remain secret and private dialogs remain opaque.

The display checks its original room before showing gameplay. A persisted Stop/Reset closure or confirmed missing/deleted room replaces that content with the localized closed-room screen and a home link. It never follows a Reset successor. Normal conclusions stay open. Room Realtime, channel recovery and visible wake/online events refresh lifecycle information without polling or reading again for ordinary heartbeat updates. A temporary read failure offers retry and is not treated as closure. `useRoomDisplayLifecycle` latches confirmed closure so an older in-flight read cannot reopen it. `usePublicRoomDisplay` accepts only matching checkpoint revisions, but retains its last valid mounted public view while reads run. Equal public content preserves snapshot identity; a memoized circle ignores private revisions. Roster heartbeats/readiness/private character changes skip redundant reads. Visible wake and channel recovery recover missed events. Bounded-backoff retries recover both projection and room revision; persistent read/channel failures show a connection warning and Retry while the local countdown keeps advancing. Confirmed closure still immediately replaces gameplay. The `stop-room.smoke.mjs` checks (with `--reset` and/or `--hosted`) cover display refresh/reconnect alongside GM/player lifecycle; `room-expiry.smoke.mjs` covers deletion and refresh on LAN.

After a confirmed conclusion, Show all roles saves the final effective identities to the checkpoint's `displayRoles`. It is null by default, and the GM can disable it without changing outcomes or running mechanics. Displays require both the confirmed room conclusion and the matching checkpoint revision before rendering this map through PlayerCircle's existing neutral public role/artwork path. Fresh start/lobby commands and Reset clear it. `conclusions.smoke.mjs` (also `--hosted`) exercises two independent displays, two phones, hidden-by-default roles, synchronized reveal/disable, refresh without a GM and post-reveal Reset. Personal phone outcomes and logs keep their separate existing behavior.

## Traffic, capacity and diagnostics

Preserve view/acknowledgement deduplication, targeted explicit sync and retry responses. Backgrounded/offline browser documents suspend polling; focus, visibility restoration, online events and channel joins request recovery. The application's public hidden screen keeps its ordinary subscriptions and recovery cadence. Timers use local countdown projection. Do not add high-frequency polling, per-second broadcasts, extra subscriptions or a room-wide heartbeat without a demonstrated need.

Historical free-tier estimates predated durable timers and atomic GM recovery. Their quota totals and old per-second fan-out calculations are not current measurements. Recheck actual code paths and current provider limits when changing traffic; measure representative hosted dashboard usage rather than claiming a physical-load or billing result from fake timers. Static Cloudflare Pages hosting does not itself require Worker invocations. Independent games still share their project’s quotas; this remains a private trusted-table application.

Useful diagnostics include browser Network/console inspection, current revision and retry checks in the existing test harnesses, and loopback-only hosted contract tests. Keep credentials, private roles and resolved secrets out of errors and shared diagnostics. The existing development-mode observation toggle is described below; it does not change mechanics or public information.

## Optional repository maintenance audits

Use these pinned tools proportionately for a broad cleanup, installed in a temporary directory with `--ignore-scripts`, without adding application dependencies: `knip@6.49.0`, `jscpd@5.4.3`, `dependency-cruiser@18.9.0`. Keep raw reports under ignored `.build` output. Reports are candidates for review, not deletion instructions.

- Knip: use `config/knip.json` and `--tsConfig config/tsconfig.app.json`. On Windows allocation failure use its supported `KNIP_DISABLE_RAW_TRANSFER=1` parser path. Check CSS/dynamic imports, workflows, registries, launchers and generated Supabase types before removing reported exports or dependencies.
- jscpd: scan `src scripts server config public supabase .github` with `--min-lines 10 --min-tokens 70 --reporters json --ignore "**/assets/**,**/.temp/**"`; compare using consistent versions. Similar mechanics can require distinct backend or character-specific evidence.
- Dependency-cruiser: scan `src server scripts config public` with `--no-config --ts-config config/tsconfig.app.json --ts-pre-compilation-deps --exclude '^node_modules' --output-type json`. For a temporary external install set task-scoped `NODE_PATH` to this checkout’s `node_modules`; verify TSX and type-only edges are included. The actual lint/typecheck determine tooling import validity.

Keep original and display artwork byte-identical unless the owner changes art. Follow [AGENTS.md](../AGENTS.md) for change-proportionate checks, task-specific skills and delivery authorization. The [gameplay overhaul summary](archive/gameplay-overhaul-summary.md) preserves important historical failure modes; current behavior is specified here and in the [lifecycle contract](gameplay-lifecycle.md).

### Responsive game presentation

The GM roster and circle use `getCharacterAffiliation` and `CHARACTER_ACCENT` in `src/lib/characterAccent.ts` for the current objective and alignment. Green indicates villagers, rose indicates Evil, amber indicates independent objectives and neutral styling covers unknown information. Keep alignment separate from active effect glows and preserve labelled status icons. Never carry these private accents into a public seat or a role reveal.

For the Shared Display and hidden phone, start with a public projection. Keep names readable at TV distance, wrap them on narrow screens and let phones scroll vertically. Reserve the strongest scenery for the display. Keep private cards and action surfaces stable and opaque. Test real label and control bounds in all three languages, including portrait, landscape, reduced motion and forced colours.

Only an actual public announcement or public movement may feed a public event view. A pending death, private script entry, checked instruction or GM diagnostic cannot authorize publication. Apply corrections to the same event and recover the latest public state on rejoin. Limit visible entries separately from saved history. The shared log remains a separate GM choice. Keep personal results off hidden phones until the player completes the reveal hold.

`PhaseAtmosphere` supplies the shared Night/Day/Tribunal presentation shell. Supply only the screen's existing public phase projection; an absent phase keeps the ordinary background. Scoped `--phase-accent`/`--phase-wash` tokens style phase indicators without overriding gameplay, card or dialog tokens. Decorative layers fade using opacity for 320ms and switch immediately for reduced motion; there is no animation loop, listener or transport. Run `node src/test/e2e/phase-atmosphere-foundation.smoke.mjs` for isolated real-browser palette, sizing and motion checks. Captures are saved under `.build/verification/phase-atmosphere/foundation`.

The public atmosphere reads the full current cycle of published Chronicle entries, independently of the eight visible headlines. Day counts announced dawn and daytime deaths. Tribunal counts published executions. Intensities increase at one, two and three events, then stay capped. Night clears the modifier. The display has the strongest sky, phones reduce it further on private cards, and the GM uses only existing phase indicator and timer colours. No extra subscriptions or timer writes are needed.

The Shared Display and hidden phone render `VillageClock` from the existing `TimerProjection`. Its rim represents seconds remaining in the final minute and is full above 60 seconds. The last 30 seconds get an urgency accent. The timer never samples time, starts a second interval or requests state. Keep countdown values numeric and visible when gradients are suppressed.

The public variant adds static moonlight/stars, a warm horizon or dusk; hidden phones use the same scenery at lower intensity. Shared Display consumes its existing GM-published snapshot, and phones consume their recovered public room phase. GM screens only supply phase tokens to their existing indicators/timers. Forced colours remove the scenery and use system colours for those indicators; their names/icons remain available independently of colour.

After `npm run lan:prepare`, run `node src/test/e2e/phase-atmosphere.smoke.mjs` for actual character-route phase changes, card/panel stability, translations, responsive layouts, refresh/reconnect and disclosure interactions. Add `--hosted` with `LOCAL_SUPABASE_WORKDIR` pointing to an isolated current-baseline local stack to check the independent hosted transport. `--interactions-only` skips the language/width capture matrix during diagnosis. Both modes use disposable rooms and save captures under `.build/verification/phase-atmosphere/{lan,hosted}`; neither replaces physical-device testing.

Add `--public` to include GM indicators, Shared Display and hidden phones: public information boundaries, stable GM background/roster colours, public phase recovery, internal scroll bounds, 1920px TV layouts, phase-label contrast, reduced motion and forced colours. The LAN run also restarts its disposable server and checks public recovery. Foreground each tested browser page before geometry checks/captures so background-tab throttling does not suspend its existing ResizeObserver or seating animation.

Use the existing theme tokens, Button variants and GameModal/GamePanel shells. Action labels may wrap; shared dialogs stay within the dynamic viewport and scroll vertically. Keep private reveal backdrops opaque and browser zoom enabled.

PlayerCircle measures its container and uses a taller, evenly spaced oval on narrow screens; full-width desktop geometry and authoritative seat order are unchanged. GM roster rows wrap controls and preserve names. Script prose and its left-aligned power uses share one column. The action buttons and completion checkbox form a horizontally aligned group at the right edge. Empty power-use rows collapse. The shared power-use checkbox has a 12px blue square with 3px between adjacent squares on desktop; coarse pointers get 24px-wide touch targets with 21px visible squares. Ordinary script completion retains its own styling.

`effectPresentation` owns the GM reading order: changed alignment/objective, power blockers, death/delayed danger, poison/illusion, protection, relationships/acquired powers, Tribunal conditions, observations and queued changes. Copied variants sit beside the original effect. This ordering never selects attack protection or changes resolution priority. Death remains anchored on the portrait; the roster and circle share `PlayerEffectIcons` for the remaining conditions, including poison and illusion. Historical log badges use the same order on their captured observations. Limited-use controls occupy a reserved left roster column and a separate area below circle identities; existing callbacks own all charges and Apply/Revert synchronization.

After preparing the LAN app, `node src/test/e2e/gm-status-presentation.smoke.mjs` verifies simultaneous conditions, original/copied use ownership, contextual correction, touch/keyboard controls, EN/PT-PT/FR layouts from 320–1440px and refresh recovery. Screenshots are saved under `.build/verification/gm-effect-script-integration`; the check uses disposable storage and blocks external requests.

The contextual clothing editor uses the existing Washerwoman presence check, including a dead assigned Washerwoman. The GM circle and roster share this visibility rule. Source-specific correction and clothing observations retain their existing mechanics. After LAN preparation, `node src/test/e2e/gm-visual-corrections.smoke.mjs` captures the populated GM circle, roster, night script and skin menus at desktop and phone widths in all three languages. It checks charge correction, clothing visibility and current-room recovery using disposable storage. Captures are saved under `.build/verification/gm-visual-corrections`.

`gmEffectGlows` projects active poison, illusion, blockers and applicable protection into a stable, deduplicated GM-only order. `GMEffectGlow` draws equal SVG perimeter segments around portraits, reserves their margin and preserves the affiliation border and individually labelled icons. Poison is green, illusion magenta, blockers amber, full/one-time immunity white, Cupid protection pink, execution protection beige and werewolf protection muted red. Alignment alone has no effect glow. Protection choice reuses `chooseAttackProtection` and `hasIntrinsicProtection`, including continuing intrinsic protection before one-time use. With no known attack scope, show the possible highest applicable categories across individual/group-hunt/execution scopes; this neither selects nor consumes a protection. The GM circle measures its rendered character blocks to keep conditions, labels, controls and perimeter effects apart; ordinary/public circles retain their geometry. The browser check also checks actual painted segment colours, dense-circle bounds and pending-death presentation.

Red-X retains active glows. Ordinary permanent death suppresses them without changing effects; actual rendered script participants, current Prophet power retention and Tribunal/Ghost participation selectors supply the exceptional dead actors. Script participation is an ephemeral projection tagged with its current night, rebuilt after refresh; it never authorizes an action or enters the checkpoint. Eligible dead actors retain coloured glows around a grayscale portrait, and legitimate return restores the current presentation automatically. Poisoned digital script lines have a distinct green background even with a concurrent curse; the tint is scoped to script lines, and scripts never receive portrait glows. The roster, public phones and Shared Display receive no new tint or private disclosures. GM role labels wrap within the compact character width, and measured edge space keeps dense narrow circles apart even with a scrollbar. The browser regression covers a 20-character fixture, correction, Dawn, Tribunal, original/copied retaliation, Prophet retention/expiry, execution, resurrection and public/private views; physical-device testing remains separate.

After `npm run lan:prepare`, `npm run test:responsive-browser` checks 320-1440px layouts, eight/24-player rooms, EN/PT/FR, control bounds, script separation, keyboard seating and single/double touch seating. Check the actual name and removal button bounds with a long unbroken name, since a clipped container can mask overflow at the document level. This emulation complements physical device playtests.

Activate an unseated player with the keyboard or double-click/double-tap their name to use the next free seat. A single pointer tap leaves the roster unchanged. Seat 1 starts at the bottom nearest the Narrator; ascending seat numbers travel left, over the top and down the right. `src/lib/circleLayout.ts` owns this presentation geometry and equal arc spacing on narrow ellipses. It never changes authoritative seat positions or neighbours. Empty numbered seats remain visible; insertion gaps appear only during a player drag between consecutive occupied numbered seats, including the last/first pair. Player nodes retain their identity through rearrangement and Traveller insertion, with a 200ms movement animation cancelled at drag start and skipped for reduced motion.

After preparing the LAN app, `npm run test:seating-browser` checks waiting-room, GM gameplay, Shared Display and hidden-phone geometry with odd/even, sparse/full and 24/25-player fixtures, EN/PT-PT/FR at 320–1440px, mouse quick seating/rearrangement, touch Traveller insertion, retained player nodes and reduced motion. Screenshots are written to `.build/verification/seating-improvements`. The test uses disposable local storage and blocks external requests; physical device and Safari/iOS playtests remain separate.

### Conclusion audiences

The existing finish command saves the GM’s game-over event and the room outcome together. The event carries the objective and any Tie selections for GM recovery and the display. The phone reads its own resolved result from the room outcome through the same decoder on refresh, Realtime and broadcast. No role-based fallback or roster goes into the conclusion dialog. The existing log remains separately accessible for review. Dismissal is local to that screen and the recovered personal result remains private while the phone is hidden. Run `node src/test/e2e/conclusions.smoke.mjs` and `node src/test/e2e/objectives.smoke.mjs` after preparing LAN.

Public timers disappear when the game concludes: the phone (including its hidden screen) and Room Display stop projecting the countdown. The phone retains an accepted conclusion for that room so a delayed pre-conclusion room event cannot restore its timer or alarm. Refresh and wake recover the durable conclusion; Reset mounts a new room session. GM timer controls retain their existing behavior. The conclusion browser check starts with a visible Day timer and verifies its absence on phones and the display after conclusion and refresh.

### Eligibility and room lifecycle

Read the owner's current collections at the point of use. Display names, rulebook ordering and preferences do not confer eligibility. Avoid parallel lists in controls, generators, translations and storage.

| Decision | Authoritative source |
| --- | --- |
| Room-wide Beginner Mode | `BEGINNER_ROLE_SET` in `src/lib/roles.ts` for the generator, selector and rulebook filter |
| Individual beginner eligibility | `BEGINNER_PLAYER_ROLES` via `beginnerEligible` in `src/lib/beginnerPlayers.ts`. The matcher reserves eligible copies by player ID and reports insufficient supply. Traveller draws filter the Traveller pool before considering repeats. |
| Mime copy candidates | `MIME_COPY_ROLES` in `src/lib/roles.ts`, subject to the existing character-specific conditions |

Keep the GM's assignment checkpoint separate from sending characters to players. A preference can influence a draw only after eligibility checks. An unsatisfied hard constraint must stay visible to the GM. A manual choice cannot silently relax a later automatic draw.

A conclusion records an outcome. Stop closes the room and retains its records. Reset saves the original room’s closure and successor, moves player rows and seeds a new lobby in one LAN save or one hosted transaction. The command ID determines the destination UUID, so a lost reply can be reconciled against the old checkpoint. GM tabs follow the successor. A returning phone also reads its player row to recover the current room after missed moves. Identity, seating, language, timer defaults, mode and individual beginner flags survive. The new checkpoint starts without gameplay history. Neither operation deletes rooms.

Run `node src/test/e2e/stop-room.smoke.mjs --reset` against prepared LAN and repeat with `--hosted` against disposable local Supabase with the Reset migration installed. Omit `--reset` to exercise Stop. See [database rollout](database.md#fresh-room-reset-rollout) before deployment.

### Preferred roles

Both setup screens and Reroll pass explicit preferences separately from seasonal artwork weights to the same roster generator. It reserves a maximum number of distinct compatible choices, including prerequisites, whole families and an information role. Ties can vary. Unselected Lame characters remain fallback draws. Seasonal artwork affects odds only. A selected seasonal character must be in season. Travellers never enter the starting draw. The GM checkpoint stores preferences and the resulting assignments. Reroll still requires confirmation before replacing manual changes and sending remains explicit.

Analog setup reuses the GM mode selector and preference picker. Card titles open the role selector. Message previews and copy operations use the same payloads. Its night list stays sourced from the localized analogue instructions and selected roles. A check clears with Clear checks, a lock persists until unlocked or a new deal is generated. Run `node src/test/e2e/preferences.smoke.mjs` on a prepared LAN build for setup, editing, test clipboard payloads, phase navigation, checks and locks.

### Related night interactions

Related Dog/owner night interactions use the existing phone-session checkpoint map.
`useGMPhoneActions.toggleGroup` authorizes the independent sessions in one ordinary
checkpoint command, then publishes each player's projection on the existing channel.
Replies route by session ID. Individual progress, close, completion and correction
preserve the other pending sessions. Group IDs/order are application metadata inside
the existing validated envelope; no transport, SQL schema or separate coordinator is
needed. Contextual target actions resolve in one command and retain the same resolved
receipt through a failed-write retry.

`GMInteractionWorkspace` arranges the existing `GameModal` shells as named panels
inside one accessible dialog. Wide landscape layouts use two columns; narrower or
portrait layouts stack and scroll in DOM order. Each panel minimizes/restores and
closes independently. Per-session drafts/minimization use device-local session
storage, while only the authoritative current checkpoint can restore an interaction.
No local draft grants a power, publishes a player selection or survives as an active
modal after its authoritative receipt is withdrawn.

After LAN preparation, `node src/test/e2e/paired-dog-owner.smoke.mjs` checks four
independent browser contexts: GM A, GM B, Dog and owner. Repeat with `--hosted` and
`LOCAL_SUPABASE_WORKDIR` pointing at disposable local Supabase. The campaign covers
hidden phones, response order, disconnection, recovery, drafts, remote completion/
correction, phase expiry, duplicate prevention, independent source effects, and
EN/PT/FR script/panel captures at desktop and phone widths. See
[historical verification evidence](archive/implementation-campaigns.md#character-corrections-and-paired-dogowner-interactions).

### GM observation diagnostics

Development mode can show retained observations even without their usual observer roles. Only the GM roster and circle icon strips consume the diagnostic variant of `gmDisplayEffects`. The toggle starts off and clears when development mode is disabled. Keep action construction, ordinary logs, post-game snapshots and public views independent of this local option. The GM status browser check compares the saved state and display log across the toggle.

### Individual beginner assignment

The GM checkpoint stores the marked player IDs. Room-wide Beginner Mode hides and suspends individual flags. The generator reserves enough eligible slots including complete families, then matches marked IDs before distributing the remaining cards. The analog generator passes no individual restrictions. The GM may edit the resulting assignments and receives an inline warning for out-of-list overrides. Existing gameplay transformations do not use this restriction. Traveller setup stages a pending role in the GM checkpoint alongside the beginner flag. Confirmation writes the selected role and corresponding encoded character together on the Traveller row. Only assigning Travellers read the pending choice.

Run `node src/test/e2e/preferences.smoke.mjs` after preparing LAN. Repeat with `--hosted` against an isolated current-baseline local Supabase stack. The test checks the saved assignment, a manual override, reload and the pending and confirmed Traveller records.

### Village Chronicle

Successful public executions and confirmed night deaths publish automatically in the same GM checkpoint command. Each death retains its phase of occurrence. The Narrator can retract or republish a headline independently of the Tribunal checklist. Retraction persists through other commands and recovery. Correcting a death removes its headline. Traveller arrival and exile retain their existing publication paths.

The current checkpoint retains the public records independently from the shared log. Phones request only revision and the chronicle JSON path on the existing checkpoint table. The LAN query adapter accepts only this narrow read for a joined room. A post-commit notice on the player sync channel prompts a fresh read. Subscription, wake, reconnect and hidden phase changes also recover the projection. Run the character expansion browser suite on LAN and disposable hosted storage to test publication and withdrawal.

### Closing a room

Stop records `{ closed: true }` in the existing terminal result field through `commit_gm_checkpoint`. The status, marker and checkpoint share the existing atomic boundary and retry identity. Room and player records remain until the explicit owner-approved expiry operation. Player refresh/Realtime, Join and GM entry check closure before presenting gameplay.

Run `node src/test/e2e/stop-room.smoke.mjs` after LAN preparation. For the independent hosted run, set `LOCAL_SUPABASE_WORKDIR` to the isolated local stack and run `node src/test/e2e/stop-room.smoke.mjs --hosted`. The hosted path uses the existing loopback-only helper. Both modes exercise a rejected transaction, interrupted request, lost successful response, revision and command identity, stale and duplicate requests, Join, GM tabs and disconnected phones. Only LAN restarts the server.

### Device skin preferences

Seasonal artwork has no warning popup. The device selector and per-character rulebook previews remain available in every supported mode.

The private GM circle and roster derive the Tamer's Appears Good reminder from the current character. It is presentation only. Script modal controls share the Lucide Smartphone icon, the default for modal-opening and phone interaction controls throughout the interface. Secret Mode has a fixed EyeOff status indicator independent of its toolbar control.

Default and Miller's Hollow are the two packs. Seasonals and Flexible alignment are independent,
enabled-by-default device preferences and synchronize across tabs. The shared local calendar includes
Valentine's Day on February 7–21 inclusive. Artwork resolves per character: active seasonal art,
then the selected pack's applicable Good/Evil/Solo flexible art, then its base art, then default
flexible/base artwork when that pack has no art. Public views supply no private alignment context.
Seasonal originals live under `roles/skin_packs/seasonals/<event>`; pack flexible art lives under
`roles/skin_packs/thiercelieux/dynamic_flexibles`. Add matching owner files and optimize; no
catalogue edit is needed for supported characters/variants. Rulebook previews can deliberately show
any available base, seasonal or pack-specific flexible artwork independently of device preferences.
The per-character rulebook picker uses the same styled selector as application menus and identifies
the pack of each flexible variant. Its current-skin option follows device settings. Explicit previews
stay selected while changing the device pack or language, update the role card and quick index,
and do not change persisted preferences. The in-app modal and standalone page share this picker.

All device skin menus use the same styled popover, selection component and labelled preference
checkboxes. Selected and available packs show their base Fortune Teller artwork regardless of
seasonal or flexible overrides. The selector and popover avoid viewport edges and support keyboard
and touch interaction.


### Room Display corrections verification

After preparing LAN, run `node src/test/e2e/conclusions.smoke.mjs --multi-gm`; add `--hosted` against disposable local Supabase for the independent hosted contract. The browser check uses separate GM A/B, display A/B and phone contexts. It measures retained circle/sky nodes and zero circle mutations across private script changes, tests a running clock through genuine network emulation and recovery, confirms Day deaths at Tribunal, and captures final dead/exiled participants, display/GM reveal controls, on-demand Game Log, refresh and Reset. Evidence and limits are recorded in [the consolidated history](archive/implementation-campaigns.md#room-display-and-public-information).

A confirmed conclusion stores the app's frozen final identity map in the existing result envelope. Both GM and display controls use `set_room_display_roles`, a conclusion-only setter reusing the atomic checkpoint transaction and command identity. `displayRoles` remains the synchronized disclosure projection. Final-cast seats are compacted for presentation, including historical exiled Travellers; death indicators are omitted only in that presentation. Hiding roles restores ordinary public seating/death treatments. Reset closes the original display and clears the new game's projection. The [database rollout](database.md#room-display-post-game-control-rollout) must precede dependent frontend deployment.
