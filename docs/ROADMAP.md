# Roadmap

This file is intentionally human-owned. AI can add items, reorganize items, or add notes, but only the human owner should remove items after real playtests or direct confirmation. Only human should add things to "Human Tests to Do", "Other changes Outside of the Repo" and "Future Plans".

AI maintains implementation progress during development: tick an implementation entry only when its full requirement and subordinate clauses are implemented and verified. Leave partial or blocked work unchecked with a concise progress/pending note and evidence. Physical playtests and owner-controlled validation remain unchecked until confirmed by the owner. Revise affected requirements when the owner approves superseding decisions, synchronize the current lifecycle documentation, and reopen completed entries when they no longer meet the agreed requirement. Report these tracking changes at each implementation handoff; proposed alternatives do not change the agreed requirements.

## Disguiser Werewolf

* [x] Complete Disguiser Werewolf / Lobisomem Disfarçador / Loup-garou Masqué playable Evil Werewolf integration.
  * Implemented: `m10` registered in `EVIL_ROLES`, `WEREWOLF_ROLES`, and `SPECIAL_WEREWOLVES` after `m08` and before `m04` in `ROLE_DISPLAY_ORDER` (excluded from `BEGINNER_ROLE_SET`, `BEGINNER_PLAYER_ROLES`, `MIME_COPY_ROLES`, `LIMITED_USE_ROLES`, `INFO_ROLES`, `WEB_IMMUNE_ROLES`, and `NO_UNCONDITIONAL_SCRIPT_ROLES`), `m10.png` optimized to `m10.webp` (310-image inventory), EN/PT-PT/FR rulebook copy ("target" wording, no lore), `TOS` (`Town of Salem`) origin constant shared by `m10` (`Disguiser`/`Disfarçador`/`Masqué`) and `m09` (`Jester`/`Bufão`/`Bouffon`), checkpoint v22 `disguiser` stack tracking unblocked group-hunt targets (including protected/saved targets, excluding poisoned/blocked hunts, Cub second-hunt replacement, hunt-revert rollback, role snapshot across resurrection/swaps, night-boundary compaction), GM-only `disguise` popover toggle on living and dead players (`Disguise – Disguiser Werewolf`), card-reveal replacement across `e04`/`f02`/`v26` (power kept)/`v25` (living & Ghost)/`v23`/`m02`/`t02`, Boy (`v22`) check via `appearsAsWerewolfToBoy`, Spider Tamer (`v23`) group-hunt disguise substitution when Webbed target is hunted, `v21` exclusion, Illusion > Poison > Disguise precedence, Coal/Burn suppression (Poison on `m10` does not suppress), and `InformationConditions.disguise` reconciliation. Playtest follow-up also fixed `(Were)wolf Tamer` (`m06`) GM icon (`appears_good.webp`), Boy (`NO`) and Santa (`immunity_full`, Illusion/Solo override) interactions, and neutral Santa modal confirmation (no Nice/Naughty label or artwork on player or GM modal). No database schema change.
  * Verified: 1,370/1,370 unit/integration tests across 115 files (including `disguiser.test.ts` 14/14, `NightScript.test.tsx` 85/85, `PhoneActionScreen.test.tsx` 32/32, `PlayerCircle.test.tsx` 24/24, `butler.test.ts` 12/12), strict typecheck, lint (0 errors/warnings), 310-image asset inventory, app/LAN builds, `rulebook.smoke.mjs` (PASS), `playtest-corrections.smoke.mjs` (PASS, neutral Santa modal EN/PT/FR), and `disguiser.smoke.mjs` on prepared LAN (PASS, zero errors/external requests). Local Docker Supabase DB stack tests were not run because the Docker Desktop daemon was not running on this machine. Physical multi-device playtest remains open under Human Tests to Do.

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
  * Progress (Phase A on `feat/assignment-modes-rebalance`, pending Phases B–D and physical playtest): updated `BEGINNER_ROLE_SET`, `BEGINNER_PLAYER_ROLES`, `EIGHT_TO_ELEVEN_ROLE_SET`, `INFO_ROLES`, `LAMPLIGHTER_VISIBLE_ROLES`, `LAMPLIGHTER_ASSIGNMENT_ROLES`, `EXTRA_DEATH_ROLES`, `MIME_COPY_ROLES`, `SPIDER_PERCEIVABLE_ROLES`, `DRUNKARD_REPLACEMENT_CANDIDATE_IDS`, automatic `<12` exclusions (`a04`/`a05` mutual exclusion, `v02` push), 12+ 50/50% `+1` werewolf roll (`s02`/`v06` rules), `e02` exclusion from Evil Being count, `[1, max(1, floor(pack/3))]` allies+flexibles RNG, and `a03 >= 5` / `v01 >= 3` / `v21 >= 3` assignment thresholds.
  * Progress (Phase B on `feat/assignment-modes-rebalance`, pending Phases C–D and physical playtest): migrated Illusionist `a06 -> m11` (assets, code, tests, docs), archived & removed Bureaucrat `t06` (assets removed, `bureaucratUsesByPlayer` removed in checkpoint v23, full reference in `docs/archive/bureaucrat-archived-functionality.md`), updated Spider Tamer (`v23`) poison to in-game `SPIDER_PERCEIVABLE_ROLES` with shortage/0-wakeup, implemented `m10`+`a05` disguise clear, `v22`+Illusion innocent (`NO`), `v30`+Illusion confused, `v25`+Dog unanimous shared confession, `a03`+`a04` dual copy, `v21` 20-role checkboxes (`t11` Doomsayer confirmed, `t10` Medium excluded), `f02` shared `spied_on`, `v22`+Dog shared `accused`, `as01b` `lover` transfer, and `m03`/`t05` Washerwoman clothing triggers.
  * Progress (Phase C on `feat/assignment-modes-rebalance`, pending Phase D and physical playtest): fixed Lamplighter `t10 -> t11`, widened GM circle horizontal-first before vertical stretching (`circleLayout.ts`), gave Execute/Exile its own top-level popover line separate from Kill, replaced `RoleSelector` with an accessible searchable combobox across all dropdowns, added `8-11 Players` toggle and language switcher buttons to `RulebookPage` (both in-app and standalone GitHub Pages) plus auto-adapting `RulebookModal`, and mapped script/modal/log icons to provided artwork (`assassinate.webp`, `mime_modal.webp`, `inspect.webp`, `point.webp`, `dug_up.webp`, etc.).
  * Progress (Phase D on `feat/assignment-modes-rebalance`, pending physical playtest): kept Room Display phase badge always in top-left header (removed duplicate above `VillageClock`), verified post-game role reveal (including exiled Travellers without dead styling), anti-flicker snapshot stability, and Washerwoman Game Log accuracy; added character search to `GamblerGuessModal`; updated Village Chronicles auto-publish rules (`t03`/`t07` Tribunal public assassinations immediate, `v10`/`t11` Tribunal Red X on manual perma-death, executions and Day Red X → Tribunal finalization automatic, direct manual Perma-Kill manual); revamped Village Chronicle as an aged broadsheet gazette with section rubrics and phase+cycle ink stamps.
  * Progress (Playtest fixes on `feat/assignment-modes-rebalance`, pending physical playtest): added `"exile"` Game Log entries (Village actor + `ghost_exiled.webp`), upgraded Secret Mode floating icon + generic pending-request bell, hid Dog's owner badges and power-usage controls in Secret Mode, embedded Room Display timer inside `PlayerCircle` (replacing player count) and made circles more compact without overlap/cliff oscillation, removed `e04` from `SPIDER_PERCEIVABLE_ROLES` (38 roles) and wired live-state Spider Tamer catches for `v12`/`v29`/`v04`/`a07`, ensured simultaneous paired Dog+Owner modals for `v26`/`m02`/`m03` with clearer shared script box and wider landscape grid, restricted roster status popover to the `⋯` trigger (preventing clash with role dropdown), and made Rulebook `Beginner` and `8-11` independent combinable toggles (auto-set together in 8–11 Beginner games).
* [ ] Make a Miller's Hollow version of the app
  * Default to Miller's Hollow skin automatically while that mode is on
  * Only Miller's Hollow's characters.
  * Miller's Hollow's rules
  * Miller's Hollow's script.
  * Miller's Hollow's adapted in-app actions.

Completed campaign history is consolidated in [the archive](archive/implementation-campaigns.md).
