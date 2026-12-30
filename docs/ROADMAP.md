# Roadmap

This file is intentionally human-owned. Codex can add items, reorganize items, or add notes, but only the human owner should remove items after real playtests or direct confirmation. Only human should add things to "Human Tests to Do", "Other changes Outside of the Repo" and "Future Plans".

Codex maintains implementation progress during development: tick an implementation entry only when its full requirement and subordinate clauses are implemented and verified. Leave partial or blocked work unchecked with a concise progress/pending note and evidence. Physical playtests and owner-controlled validation remain unchecked until confirmed by the owner. Revise affected requirements when the owner approves superseding decisions, synchronize the current lifecycle documentation, and reopen completed entries when they no longer meet the agreed requirement. Report these tracking changes at each implementation handoff; proposed alternatives do not change the agreed requirements.

## Doomsayer

* [x] Complete Doomsayer / Fatalista / Fataliste playable Traveller integration.
  * Implemented: canonical card and four alignment variants, EN/PT/FR rulebook, Beginner Traveller registration, two player-owned uses, player confirmation without target selection, GM approval, ordinary assassination/correction/recovery and Paranoid-style Tribunal announcements. Owner superseded the initial night-script request: no digital or analog night line. Verified with 1,298 unit/integration tests, typecheck, standard lint, asset inventory, all three builds, rulebook browser checks, hosted-local storage contracts and hosted/LAN browser activation including poisoned victims and concurrent GM approvals.
* [ ] Physical playtest on hosted and fully offline LAN: healthy/poisoned activations, two independent charges, protection, exile, phone sleep/reconnect, refresh and simultaneous GM devices.
  * Owner feedback: physically tested the Doomsayer and reports that its existing ability otherwise works as intended. The precise hosted/LAN and device matrix above was not individually confirmed. The newly identified missing manual Kill source is corrected in this campaign and still needs physical verification.

## Vigilante and playtesting corrections

* [x] Use Lucide Smartphone for all phone icons and as the default for modal-opening controls, preserving labels and behavior. The owner confirmed Smartphone supersedes Phone; the default is recorded in AGENTS.md. Verified with strict typecheck and the focused NightScript component suite.

* [x] Correct Vigilante checkbox authorization, rejected-command recovery and the Jester popover workflow independently of Butler.
  * Implemented: eligible Vigilante opening without prerequisite script checkboxes; definitive rejection discards invalid command/phone drafts through same-revision recovery; independent Vigilante manual attribution; ordinary Jester vote-status toggles (including the qualifying Accuser), fresh-execution cleanup and no registration modal. No database schema change.
  * Verified: 1,338 unit/integration tests, strict types/lint, 306-image inventory, all three builds, rulebook browser, local hosted storage/timer/phase contracts, full offline LAN smoke, independent LAN/hosted continuous room and Vigilante/Jester workflows, and failed/lost-response identity/recovery on both transports. The published LAN build fails the new rejected-opening/next-command regression. Deployment receipts belong to the merged PR/handoff. The exact original production first rejection was not captured; one approved production room progressed through Night 3 after recovery and was stopped. Physical checks below remain open.

* [x] Implement and verify individual generated-test-player removal, the Doomsayer manual Kill source and complete Vigilante / Justiceira / Justicière integration.
  * Implemented: durable generated identities and atomic roster/checkpoint removal; ordinary attributed Doomsayer attacks without charge consumption; repeatable conditional final-night Vigilante action, one poisoned substituted target, shared correction/recovery and supplied EN/PT/FR content/artwork. Owner confirmed Vigilante begins on Night 2, preserving setup Night 1, and confirmed removal SQL was applied successfully to both hosted databases.
  * Verified: 1,315 unit/integration tests; strict typecheck, browser/Node lint and 304-image inventory; hosted, prepared LAN and rulebook builds; hosted-local checkpoint/timer/player-action SQL and timer/phase browser contracts; independent hosted/LAN removal and Vigilante browser workflows (two GM views, concurrent resolution, hunt/save/correction eligibility, phone reconnect, refresh and dawn); EN/PT/FR standalone rulebook/artwork. No physical-device testing was performed in this campaign; the new human checks below remain open.

## Jester

* [x] Complete Jester / Bobo / Bouffon playable Evil Being integration.
  * Daytime-marking follow-up verified: 1,339 unit/integration tests, strict types/lint and independent prepared-LAN/local-hosted browsers cover marking before Tribunal/execution, persistence through refresh and resolution, Ghost targeting, simultaneous GMs and automatic next-day cleanup. Physical verification remains pending.
  * Implemented: execution-owned activation with individual Vote (Jester) popover marks for voters and the qualifying Accuser, qualifying Ghost call after Hunter/Soldier, action-time poison and stable single substituted victim, private status indicators, correction/return/repeated-execution handling, manual Ghost kill source, EN/PT/FR content and supplied default/Miller's Hollow artwork. The owner superseded the registration modal with ordinary status toggles, available during the day before execution and cleared automatically at the beginning of the next day. Execution and action resolution preserve that day's marks. No schema changes or independent victory condition.
  * Verified: 1,334 unit/integration tests, followed by 37 focused shared-picker tests after the final wording correction; strict typecheck, browser/Node lint, 306-image inventory and hosted/LAN/rulebook builds. Disposable hosted checkpoint/timer/player-action SQL and timer/phase browser contracts passed. Independent hosted/prepared-offline-LAN Jester browser workflows covered Tribunal/manual participants, non-voting Accuser, private circle/roster indicators and Shared Display exclusion, hidden-role Ghost phone refresh/reconnect, concurrent GM completion, stable poisoned victim, manual source/revert, return and a new execution; LAN also recovered the registration after server restart. Standalone EN/PT/FR Jester content, script order and both artwork variants passed browser inspection. No physical-device testing was performed; the following playtest stays open.
* [ ] Physical Jester playtest on hosted and fully offline LAN: daytime voter/Accuser marking before execution and automatic removal at the next day's beginning; circle/roster Vote (Jester) indicators; Ghost phone and script order; healthy/poisoned assassination with action-time poison and no call without living victims; return before/after resolution, subsequent execution and fresh participants; manual kill source, recovery and simultaneous GMs.

## Butler

* [x] Complete Butler / Mordomo / Majordome playable Villager integration using the owner's supplied character specification.
  * Implemented: `v33` registered immediately before `v20` in `ROLE_DISPLAY_ORDER` (excluded from `BEGINNER_ROLE_SET`, `BEGINNER_PLAYER_ROLES`, and `MIME_COPY_ROLES`), EN/PT-PT/FR rulebook copy with Traveller exclusion, lore, `Original character` origin, default/Thiercelieux/Carnival artwork optimized into display WebP copies, analog-only `normal-v33` reminder at the start of `normalNight`, dynamic Night 2+ `normalNight`-only Master assignment (ignoring Travellers, shared Dog+Owner lines counted once under primary owner only, mid-night exhaustion stability, cleared at dawn/night end/reset/stop), checkpoint v21 `butlerNight` + `conditions.butlerIds`, poison/Drunkard/illusion matrix without mutating genuine poison badges/sources, localized script accompaniment, and private GM `Master` icon in circle/roster only. No database schema change.
  * Verified: 1,355/1,355 unit/integration tests across 114 files (including `butler.test.ts` and `NightScript.butler.test.tsx`), strict typecheck, lint (0 errors/warnings), 309-image asset inventory, hosted/LAN/rulebook builds, rulebook browser check, disposable local Supabase SQL migrations/RPC suites (`test:timer-local`, `test:player-actions-local`, `test:gm-checkpoint-local`) and `butler.smoke.mjs --hosted` (assertions passed; `closeBrowser` cleanup bug in `finally` fixed immediately afterward), and `butler.smoke.mjs` on prepared LAN (exit 0). Physical multi-device playtest remains open under Human Tests to Do.

## Disguiser Werewolf

* [x] Complete Disguiser Werewolf / Lobisomem Disfarçador / Loup-garou Masqué playable Evil Werewolf integration.
  * Implemented: `m10` registered in `EVIL_ROLES`, `WEREWOLF_ROLES`, and `SPECIAL_WEREWOLVES` after `m08` and before `m04` in `ROLE_DISPLAY_ORDER` (excluded from `BEGINNER_ROLE_SET`, `BEGINNER_PLAYER_ROLES`, `MIME_COPY_ROLES`, `LIMITED_USE_ROLES`, `INFO_ROLES`, `WEB_IMMUNE_ROLES`, and `NO_UNCONDITIONAL_SCRIPT_ROLES`), `m10.png` optimized to `m10.webp` (310-image inventory), EN/PT-PT/FR rulebook copy ("target" wording, no lore), `TOS` (`Town of Salem`) origin constant shared by `m10` (`Disguiser`/`Disfarçador`/`Masqué`) and `m09` (`Jester`/`Bufão`/`Bouffon`), checkpoint v22 `disguiser` stack tracking unblocked group-hunt targets (including protected/saved targets, excluding poisoned/blocked hunts, Cub second-hunt replacement, hunt-revert rollback, role snapshot across resurrection/swaps, night-boundary compaction), GM-only `disguise` popover toggle on living and dead players (`Disguise – Disguiser Werewolf`), card-reveal replacement across `e04`/`f02`/`v26` (power kept)/`v25` (living & Ghost)/`v23`/`m02`/`t02`, `v21` exclusion, Illusion > Poison > Disguise precedence, Coal/Burn suppression (Poison on `m10` does not suppress), and `InformationConditions.disguise` reconciliation. No database schema change.
  * Verified: full Vitest suite (1,366/1,367 on first run; updated `butler.test.ts` checkpoint version expectation from `21` to `22` and re-ran `butler.test.ts` 12/12 + `disguiser.test.ts` 12/12), strict typecheck, lint (0 errors/warnings), 310-image asset inventory, app/rulebook/LAN builds, `rulebook.smoke.mjs` (PASS), and `disguiser.smoke.mjs` on prepared LAN (PASS, zero errors/external requests). Local Docker Supabase DB stack tests were not run because the Docker Desktop daemon was not running on this machine. Physical multi-device playtest remains open under Human Tests to Do.

## Victory and Game Conclusion Presentation

* [ ] Redesign the victory pop-ups and Shared Display conclusion presentation once the dedicated victory banner artwork has been added to the repository.
  * The artist will create a dedicated banner for each supported victory condition.
  * Do not implement the final visual redesign before the corresponding artwork is available.
  * Do not generate substitute artwork or establish a final visual design based on temporary placeholder illustrations.
  * Analyse each banner and use its colours, composition, atmosphere and visual identity to inform the corresponding victory presentation.
  * Give each victory condition a distinct and rewarding visual conclusion.
  * Make winning and losing feel like meaningful conclusions to the game rather than ordinary system notifications.
  * Give Codex creative freedom to introduce appropriate transitions, glowing accents, subtle animations or other visual treatments based on the artwork.
  * Preserve the original banner artwork without unnecessarily modifying or replacing it.
  * Keep the GM and player presentations appropriately sized and functional.
  * Give the Shared Display a more theatrical, potentially full-screen victory presentation.
  * Preserve correct personal victory and defeat messaging on player devices.
  * If the artwork is not yet available, leave the visual redesign pending and continue with unrelated visual improvements.

## Future projects

* [ ] Masive random role assignement rebalance
  * Go through every character in game and establish if they need a limited pool, condition, etc.
  * Revise the room-wide Beginner Mode roster to include all intended beginner characters and remove characters unsuitable for a small selection.
  * Heavily balance games with fewer than 12 players.
  * Review artificial odds values (advanced, lame in beginner mode, seasonals, dependables).
* [ ] Make a Miller's Hollow version of the app
  * Default to Miller's Hollow skin automatically while that mode is on
  * Only Miller's Hollow's characters.
  * Miller's Hollow's rules
  * Miller's Hollow's script.
  * Miller's Hollow's adapted in-app actions.

## Human Tests to Do

The owner accepted the preceding implementation campaign. The outstanding items below still need real-world validation; automated browser checks do not establish physical acceptance. Use actual GM/player devices on hosted and fully offline LAN, including Safari/iOS, disconnect/sleep, refresh and simultaneous GMs.

* [ ] GM visuals and skins: floating Secret Mode indication; compact blue power-use checkboxes, poison/completion styling and script layout; clothing controls only with a Washerwoman present (including dead); skinpack menu and per-character rulebook artwork selection.
* [ ] Room Display: stable circle/timer/scroll during GM actions; Show Log and synchronized Show all roles; final identities for dead players and exiled Travellers; Day victim announcements at Tribunal; refresh/reconnect and old-room closure after Reset.
* [ ] Character information/lifecycle: Washerwoman delivered numbers match logs (zero and poison); Spider wrong-card pool/count and exhaustion fallback; Santa cannot see the target's list; Secret Lover keeps call-only nights after success; Mother's source-specific curse ends only at permanent death.
* [ ] Dog/owner: both hidden phones receive independent actions together; both GM panels work side by side/stacked, minimize/restore independently and retain selections through refresh; either response order, disconnection, remote completion/correction and phase changes cause no lost/duplicate/stale actions.
* [ ] Individual test-player removal: seated/unseated and renamed generated players, released seats/counts, preserved real players/configuration, two GM devices, refresh and adding another batch on hosted and fully offline LAN.
* [ ] Doomsayer manual Kill source: localized menu/artwork, attributed assassination, ordinary protection/correction/recovery; verify the new popover correction separately from the owner's positive feedback on the existing ability.
* [ ] Vigilante: healthy choice/decline and one different poisoned victim; private GM selected/actual targets, hidden-phone secrecy, independent modals, sleep/reconnect, refresh and simultaneous GM resolution on hosted and fully offline LAN.
* [ ] Vigilante end-of-night scheduling: no Night 1 call; final ordinary character call from Night 2, earlier pending deaths versus prevention/save/correction, current-night-only eligibility, preserved completed action after her own kill, and no eligible unresolved call bypassed at dawn.
* [ ] Room-update hotfix on physical hosted/offline LAN devices: skip directly to Night 2 and open the eligible Vigilante modal with preceding checkboxes unchecked; complete/decline, continue through dawn/day/Tribunal and a later night, correct/retry and refresh; select and revert Kill – Vigilante. Mark/remove Vote (Jester) through ordinary player popovers, including a non-voting Accuser, then verify Ghost targeting, fresh-execution cleanup, recovery and simultaneous GMs.
* [ ] Butler on hosted and fully offline LAN: second actual eligible Villager call assignment, setup-night exclusion, eligible Ghost and Good Flexible calls, one count per shared script line, dynamic localized script wording, no independent Butler phone modal, private Master indicators in GM circle/roster, healthy/poisoned Butler outcomes while preserving genuine poison, illusion priority, nightly master reset, recovery and simultaneous GM consistency.
* [ ] Disguiser Werewolf on hosted and fully offline LAN: automatic Disguise mark on unblocked Werewolf group-hunt target (including saved/protected targets and excluding poisoned hunts), Cub second hunt replacement, manual Disguise popover toggle on living and dead players, GM-only Disguise indicator privacy, card-reveal replacement across Fortune Teller/Spy/Monkey (power kept)/Priest/Spider/Werewolf Seer/Gambler, Lamplighter exclusion, Illusion/poison precedence, Coal/Burn suppression, refresh and simultaneous GM recovery.

Completed campaign history is consolidated in [the archive](archive/implementation-campaigns.md).
