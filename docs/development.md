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

### Implementation history

The project began in Lovable and is now maintained directly from this repository with local code changes. Lovable is not required to build, run, deploy, or maintain the application.

AI-assisted development has been used for implementation, first through Lovable and later through Codex. The game mechanics, role interactions, priorities, corrections, and creative direction remain human-led. All visual assets are human-created.

## Technology

For measured asset/database sizes, Realtime message estimates, free-tier capacity, and outstanding reliability work, see the [free-tier audit](free-tier-audit.md).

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
- `src/lib/nightScript.ts` owns digital step order and metadata. Use the named step keys in the three locale files for wording. The analogue script remains in `src/lib/rulebookContent.ts`.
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

Room and player routes scope recovery to the current game. The GM browser resolves mechanics and random outcomes. The versioned GM checkpoint is saved by Supabase or the LAN server. Commands can commit the checkpoint alongside related roster, phase, timer and day-action changes. `src/lib/gmCheckpointClient.ts` describes the save, retry and revision contract. Phones continue reading public phase, assignment and action projections through their existing interfaces. The display has a public seating projection and a log button on the shared display. See the [trusted-group recovery design](privacy-and-gm-recovery-proposal.md).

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

After adding or editing owner-provided PNG/JPG/JPEG artwork under `src/assets`, run
`npm run assets:optimize`. Use `npm run assets:optimize -- --force` if timestamps do not
reflect the change. Commit the matching WebP files under `src/assets/display` with the
originals. Development, tests, and builds for the app, rulebook, and LAN read the checked-in
copies. `npm run assets:check` reports missing copies and path collisions without writing files.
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

The hosted app connects from each browser directly to Supabase. Cloudflare Pages serves the static Vite build; it does not host the database or require a Pages Function or Worker. A normal Pages deployment does not change the database schema.

The current production project reference is:

```text
ahbkwclivorvwndnmblz
```

### Checkpoint storage and migration criteria

Phase 8 Slice 3 adds optional `actionSync: { removeRequestIds, powerUses }` to the checkpoint command. The server merges these explicit changes into the latest locked action queue, after any approval decision, in the same transaction as checkpoint/roster/phase changes. Unlisted concurrent requests and resolution deduplication remain intact. The app derives eligibility and original/copied use counts; storage validates bounded transport data and room membership without a gameplay catalogue. Hosted requires [`20261205171508_atomic_checkpoint_action_sync.sql`](../supabase/migrations/20261205171508_atomic_checkpoint_action_sync.sql) before deploying this frontend. LAN implements the matching contract in its existing atomic save. This is a transaction-protocol migration; the optional information/session/cleaning receipt fields remain application-owned checkpoint v11 data.

Checkpoint storage is deliberately independent of the gameplay catalogue. `gm_checkpoints.checkpoint` contains `{ version, state }`: `version` is a positive safe-integer **application save-format version**, and `state` is the application's JSON object. Supabase and LAN store this payload without inspecting character IDs, statuses, action kinds, charges or death/attack schemas. Their stable envelope validators reject malformed envelopes, unsafe object keys (`__proto__`, `constructor`, `prototype`), excessive nesting (more than 64 levels) and payloads exceeding the existing 750,000-byte limit. Exact byte accounting follows each backend's JSON serialization. The application decoder owns known-role/effect checks, mechanical references and supported save versions. `commitGMCheckpoint` validates the resolved payload with that same decoder before sending any write; an invalid local plan cannot replace the last usable checkpoint. Storage accepting a version does not make it compatible with the running app; incompatible saves are rejected before gameplay uses them.

Phone approval requests use bounded `<role-identifier>-<action-identifier>` namespaces. A role identifier starts with a lowercase letter and contains up to 64 lowercase letters, digits or underscores; an action identifier has the same limit and may also contain hyphens. Reserved unsafe object-key names are excluded as role identifiers. Storage derives the usage-counter namespace from this prefix, without a list of implemented powers. The application still owns which actions exist, legal timing/targets and charge limits. Backend checks still enforce room-scoped actors/targets, explicit approval decisions, request identity, queue bounds, revisions and atomic persistence. The existing `t09-resurrect` role-card target variant remains explicit; this change does not redefine it.

Adding a playable role, a status such as a persistent vote multiplier, ordinary charge/state fields, an application save version or a player-targeted phone approval within this protocol needs application code/tests, **not a SQL migration**. A migration remains appropriate when changing database tables/columns/indexes, permissions, constraints on the storage envelope, server queries/transactions or the request/target protocol. Adding new rows or new keys within existing JSON state is not itself a schema change. Keep the app's role/effect registries authoritative; do not generate or copy their current lists into database/LAN validators. Future gameplay phases should use this boundary instead of adding a database validator for every new mechanic.

`20261202131429_checkpoint_storage_envelope.sql` establishes this boundary and removes the superseded SQL attack/death validators. Older migration files remain historical upgrade steps and may still contain lists; those functions are replaced/dropped by the final migration. The atomic checkpoint RPC and table CHECK call `is_gameplay_checkpoint`, whose retained name now means **storage-envelope validation**. LAN uses `server/lan/checkpoint-envelope.mjs`. Frontend gameplay format remains v5; this maintenance change adds no compatibility adapter, game rule, character or status.

The existing JSONB column suits this evolving application payload; see [Supabase's guidance on variable JSON schemas](https://supabase.com/docs/guides/database/json#when-to-use-jsonjsonb). Shared roster, timer and request transactions retain their own structured validation.

### Test migrations locally

With Docker Desktop running, install dependencies and start the local Supabase stack from the repository root:

```sh
npm ci
npx --no-install supabase start
```

The CLI applies the committed migrations to the local database when it starts. To replay them in a disposable **local** database after editing a migration, run `npx --no-install supabase db reset --local --no-seed`. Run `npm run test:timer-local`, `npm run test:player-actions-local` and `npm run test:gm-checkpoint-local` for the timer, atomic player-action and GM checkpoint contracts as the `anon` database role. These suites use the local Docker database container and roll back their test rooms. Also run `npm run test:hosted-timer-local` and `npm run test:hosted-phase-local` for the real browser against local Supabase. All five scripts accept `LOCAL_SUPABASE_WORKDIR` pointing to a separate Supabase CLI working directory, with its own `supabase/config.toml`, project ID and ports, for isolated disposable verification without resetting an existing local database. Run the focused unit and LAN tests with:

```sh
npm test -- src/test/lib/timerState.test.ts src/test/lib/timerAlarm.test.ts src/test/server/lan.test.ts src/test/integrations/lanClient.test.ts
```

Use `npx --no-install supabase migration list --local` to inspect the local migration history. These commands require no production credentials and do not use the linked project. Keep any keys printed by `supabase start` out of commits.

Hosted deployment of the atomic day-action client requires the additive `20261129235126_atomic_room_player_actions.sql` migration first. Its submit, resolve, and sync functions preserve unrelated requests. Reload old game tabs before playing with the rebuilt client so every active participant uses the same request contract. Test the SQL and hosted browser paths locally before coordinating a production rollout.

The [cleanup integration guide](premerge-integration.md) lists rollout order, backup and rollback considerations, saved-game compatibility, and the physical checklist.

### Reuse the current production backend

For a new Cloudflare Pages site that should use the existing game data:

1. Open the current project in the [Supabase Dashboard](https://supabase.com/dashboard/projects) and open its **Connect** dialog. Copy the project URL and a **publishable key**.
2. If the project does not yet have a publishable key, create one under **Project Settings → API Keys**. Supabase is deprecating the legacy `anon` key by the end of 2026; prefer a key beginning with `sb_publishable_`.
3. Add those two values to the Pages **Production** environment as shown in [Hosted deployment](#hosted-deployment).

Do not use a secret key (`sb_secret_...`) or legacy `service_role` key in this Vite app. Variables prefixed with `VITE_` are compiled into browser code and are public. A publishable key is expected to be public; it does not protect data by itself. This app does not sign players in with Supabase Auth, and the current table policies allow public game operations. Anyone who can reach a deployed app can use its configured backend within those policies.

For an existing hosted project that has not received the gameplay-overhaul migrations, use the [manual hosted gameplay upgrade](hosted-gameplay-upgrade.md). It provides read-only inspection, one consolidated SQL Editor upgrade transaction and read-only verification; it must be applied before deploying the completed gameplay app. Do not substitute the fresh-project baseline below.

### Create a separate Supabase backend

Use a separate project when you need an isolated test/preview backend or a new independent game deployment:

1. Create a project in the Supabase Dashboard and wait until its database is ready.
2. Get the new project's URL and publishable key from **Connect** or **Project Settings → API Keys**.
3. From the repository root, install/use the Supabase CLI and apply the committed migration to this new, empty project:

```sh
supabase login
supabase link --project-ref NEW_PROJECT_REF
supabase migration list
supabase db push
```

The initial migration creates the `rooms` and `players` tables, grants and row-level security policies, activity tracking, and the Realtime publication entries. It also defines `cleanup_old_rooms(retention interval)`; it does not schedule automatic cleanup.

When a future migration creates another `public` table for the app, include explicit Data API `GRANT` statements in that same migration for the roles that need access (`anon`, `authenticated`, and/or `service_role`). Supabase no longer guarantees automatic grants for newly created tables. Keep row-level security and its policies separate from these table grants; both are needed for browser access. The initial migration already grants the app's existing tables.

### Remove the legacy Traveller role whitelist

`players.traveller_role` is text. It must not have a SQL `CHECK` constraint enumerating role IDs: the application owns the available role list, and adding a Traveller should not require a schema deployment. Existing Supabase projects may still have the old `players_traveller_role_check` constraint, which rejected newer roles and could leave a Traveller configured only in the GM's local state.

Apply `supabase/migrations/20261003000000_remove_traveller_role_whitelist.sql` once to each existing project. Because the consolidated initial migration is for fresh projects only, do not blindly run `supabase db push` on the existing production project. If its migration history has not been reconciled, open the correct project in the Supabase Dashboard, go to **SQL Editor → New query**, and run:

```sql
ALTER TABLE public.players
   DROP CONSTRAINT IF EXISTS players_traveller_role_check;
```

This removes only the role-ID whitelist and does not change player rows. Keep the migration file in version control. Future Traveller additions require application changes, but no further database migration for `traveller_role`.

**Do not run `supabase db push` against the existing production project as part of a Pages deploy.** `supabase/migrations/20260929231441_initial_schema.sql` is a consolidated baseline marked for new projects only. Its history must be deliberately reconciled with an existing database before using it there. For an existing project, inspect `supabase migration list` and take a backup before any schema operation. Do not repair migration history or apply this baseline just to make the frontend deploy.

Useful inspection/backup commands for a deliberately linked project:

```sh
supabase migration list
supabase db diff --linked
supabase db dump --linked --file supabase-backup.sql
```

## Hosted deployment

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

For a fresh project, the committed initial migration adds both tables to the publication. For an existing project, verify its live schema and migration history rather than pushing the fresh-project baseline blindly.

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
- Refresh the GM page and confirm the local GM snapshot restores the running state.
- Refresh a player phone and confirm it rejoins the same player.
- Open the QR popup on short and tall screens and confirm it is not cropped.
- Trigger Vidente/Menina/Faroleiro/Lobisomem Vidente/Spider/Spy reveal popups and confirm only the intended player screens receive them.
- Use the GM manual game-over flow and confirm players receive the correct victory or defeat popup.
- Run `npm test`.
- Run `npm run build`.

## Known limitations

- Many role actions are still mediated manually by the GM.
- Complete backend validation is intentionally limited for this private, trusted-group use case.
- Some advanced recovery, automation, and rules-interaction features remain on the roadmap.
- Players should normally keep the same browser available throughout a session so the stored player identity can be reused after a refresh.

Track active priorities and playtest findings in [ROADMAP.md](ROADMAP.md).

## Cleanup and security

The GM screen includes a manual cleanup action for old lobby and finished rooms. The underlying helper can also be called from the Supabase SQL editor:

```sql
select public.cleanup_old_rooms('24 hours');
```

Never commit or paste any of the following into the repository:

- database passwords;
- private Supabase keys;
- Cloudflare API keys;
- GitHub personal access tokens;
- account passwords; or
- generated production backups containing private data.
