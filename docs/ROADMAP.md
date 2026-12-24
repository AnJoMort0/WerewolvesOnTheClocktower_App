# Roadmap

This file is intentionally human-owned. Codex can add items, reorganize items, or add notes, but only the human owner should remove items after real playtests or direct confirmation. Only human should add things to "Human Tests to Do", "Other changes Outside of the Repo" and "Future Plans".

Codex maintains implementation progress during development: tick an implementation entry only when its full requirement and subordinate clauses are implemented and verified. Leave partial or blocked work unchecked with a concise progress/pending note and evidence. Physical playtests and owner-controlled validation remain unchecked until confirmed by the owner. Revise affected requirements when the owner approves superseding decisions, synchronize the current lifecycle documentation, and reopen completed entries when they no longer meet the agreed requirement. Report these tracking changes at each implementation handoff; proposed alternatives do not change the agreed requirements.

## Critical Fixes

* [x] Restore ordinary room commands after native confirmation dialogs, retaining multi-GM revision checks and recovery. Fix non-finite responsive seating keyframes separately. Reproduced on both Cloudflare sites and prepared LAN, then verified after PR #59 deployed: both live sites pass 16-test-player and eight-test-player/phone workflows, native Reroll/Reset/Stop, manual role changes, independent GM synchronization and Night 1 start with finite seating frames. Local hosted/LAN integrated recovery checks also pass; see `docs/verification/room-command-regression.md`. Physical devices remain untested.
* [x] Fix missing allies in the **Reveal Evil Beings** modal. Check Ankou and every other eligible Evil Being against the reveal rules, including visibility restrictions for dead players.
* [x] Verify in code that the Shepherd has two uses rather than three. Correct any discrepancies.

## Gameplay and Balance

* [x] Check the game logic to determine whether the Lamplighter remains dirty after visiting the Priest.

## Role Assignment

* [x] Trace why preferred roles appear to have no effect. Include every compatible preference whenever the whole set fits the balance rules, dependencies and Beginner restrictions. Apply the same logic to initial generation and full-roster Reroll in the app and standalone generator. Preserve confirmation before replacing manual edits.

## Card Interactions

* [ ] Character information/death corrections: authoritative Washerwoman delivered-value logs (including zero and poison); Spider Tamer eligible in-game wrong cards with unchanged count and an owner-approved absent-card fallback only for shortages; Santa list secrecy with private GM Nice Kid styling; source-specific Mother curse removal at permanent death. Delivered in PR #64 with two-GM prepared-LAN/disposable-hosted browser evidence; ordinary fixes, source-specific correction and resurrection behavior pass. Only the extreme Spider case that exhausts even the distinct eligible absent-card catalogue awaits the owner's duplicate-card decision. No duplicate/correct/reduced-count fallback is silently introduced. See `docs/verification/character-corrections.md`.
* [x] Continue Secret Lover calls after success without changing its objective, success or victory eligibility. Owner chose a call-only script line with no further modal, selection or information. EN/PT/FR script/rulebook text and focused regressions pass; two-GM prepared-LAN and disposable-hosted browsers verify success, subsequent calls, absent controls/information and refresh. See `docs/verification/character-corrections.md`. Physical devices remain untested.

* [x] When Group Hunt is poisoned, mark every Werewolf’s clothes as damaged but unbloodied. The hunt itself must leave the target’s clothes untouched. Preserve unrelated clothing effects.
* [x] Make manual Execution apply permanent death immediately, including in all connected views and after refresh.
* [x] Exclude exiled Travellers from Ghost eligibility for Angel, Archangel and every other power that checks for Ghosts. Share this rule with future abilities and update the rulebook in all languages. Keep ordinary Ghosts eligible under each power’s existing rules and preserve separate exile voting rules.
* [x] Use the new **Appears Good** icon for the (Were)wolf Tamer’s effect.
* [x] Allow the Werewolf Seer to use their power when the victim is immune, saved or both. Keep protection against the kill intact.

## GM Screen

* [x] Present Dog/owner source-owned actions together: atomic paired authorization, independent hidden-phone delivery and responsive GM panels, independent selections/minimization/closure, current-version recovery and simultaneous GM completion/correction. Group script lines with their own Lucide Phone, completion/use controls and poison indications; preserve copied-action order. Remove only the nine redundant Dog status originals and nine generated copies, aliasing canonical artwork while retaining source identities. Four-context prepared-LAN/disposable-hosted browsers and inspected EN/PT/FR screenshots pass. All 297 remaining original/display hashes are unchanged; see `docs/verification/paired-dog-owner.md`. Physical devices remain untested.

* [x] Keep a discreet floating Secret Mode EyeOff indicator visible while scrolling and remove it when disabled.
* [x] Show the current (Were)wolf Tamer's intrinsic Appears Good reminder in the private GM circle and roster without adding a mechanical effect.
* [x] Use Flexible artwork for Remove alignment change and Lucide Phone for all script modal openers.

* [x] Allow simultaneous GM sessions on multiple devices, reusing **Recover as GM** where possible. Joining must leave the first GM connected. Synchronize changes and prevent duplicate actions or stale overwrites when both devices act or reconnect.
  * Verified delivery (PR #51, 2026-12-22): simultaneous management now uses revision/wake recovery, command preflight and existing atomic commits; partial phone progress is durable and snapshots use checkpoint revisions across GM clocks. Prepared LAN and disposable hosted browsers passed simultaneous approvals with a lost response/disconnected writer, exactly one attack, cross-GM correction, player recovery, independent-GM Stop/Reset, retained rulebook scrolling during a remote phase transition, and synchronized public conclusion/reveal. LAN restart and integrated gameplay also passed. Owner artwork integrated; all 301 display copies verified, production/LAN/rulebook builds and rulebook browser rechecked. PR #49's prerequisite SQL is already owner-applied to both databases; no further SQL is proposed. Physical devices remain untested.
* [x] Add a discreet notification icon for Secret Mode that conveys no private details.

## Room Display

* [x] Add an independent, public-only Room Display entry beside **Recover as GM**. Let a projector device connect by room code without occupying a player seat or acquiring GM access. Prepared-LAN and disposable-Supabase Chromium checks use two independent display contexts and two phones; displays recover after refresh and without a GM tab. The ordinary circle reads only the public roster, chronicle and explicit final reveal. The restored explicit Show Log action requests the established shared Game Log through a narrow projection; no browser-local GM cache or general GM operation is copied to the display.
* [x] After Reset, show “Room closed” on the Room Display connected to the old room. Keep it on that message instead of following the GM to the new room. Verified original-room closure, refresh/reconnect and LAN restart in prepared-LAN and disposable-Supabase browser checks; Stop and confirmed deletion also close the display. Independent entry is implemented and verified above.
* [x] Offer an optional **Show all roles** control for the Room Display circle only after the game ends. Keep roles hidden by default and clear the reveal for the next game. Checkpoint v18 stores the deliberate final-identity projection; displays require a matching revision and confirmed conclusion. Post-playtest correction: both display and GM controls use a conclusion-only operation over the same final projection. Confirmed dead players and exiled Travellers appear normally in the final cast, without gameplay death styling or mechanical roster changes. Verified synchronized enable/disable and refresh on two independent displays on both transports; fresh state/Reset clears the projection. Individual phone outcomes and post-game logs remain separate.
* [x] Remove the stopwatch from both player screens and the Room Display when the game ends, including after refresh or reconnect. Verified visible/hidden phone conclusion, late timer events and recovery in focused tests, plus prepared-LAN conclusion/display refresh in Chromium.

* [x] Restore the original on-demand Show Log on independent Room Displays using the existing Game Log content/modal, without a Chronicle substitute or new disclosure mechanism. Git history identifies ffc2248's approved behavior and 8d9c518's independent-display regression.
* [x] Keep the last valid public display mounted during background synchronization; avoid visible updates for private-only commands, preserve animations/scroll/timer, and surface real connection failures. Both transports pass independent-browser node/mutation checks, running-timer disconnection/recovery, public transitions and closure.
* [x] Prevent unchanged checkpoint write loops between independent GMs when JSONB recovery changes object property order. Compare checkpoint content for autosave/conflict detection while retaining array order, payloads and command/retry identity. The production-acceptance finding has a focused regression; both local transports pass stable idle revisions and subsequent conclusion/Reset/Stop.
* [x] Move translated phase labels to the top left when no stopwatch is visible, retaining the existing phase/clock group while visible. Actual Night/final-cast screenshots inspected.

Implementation evidence: [Room Display corrections](verification/room-display-corrections.md). Owner confirmed the narrowly scoped SQL and all-true verification on both projects on 2026-12-23. Production deployment verification is tracked in that report. Physical multi-device and Safari/iOS playtests remain unperformed.

## Game Log

* [x] Use the new **Inspect** eye for inspection and information entries currently labelled “Character action”. Use the pointed hand only where it clarifies an actual pointing or targeting action.
* [x] Use the **Flexible** class hat for “Traveller Joined”.
* [x] Correct the Thief’s choice of Evil Being. Keep the icon and “Evil Being” label and remove the misleading “Evil Witch” subtitle unless that is the actual role.

## Village Chronicles

* [x] Automatically publish public executions and confirmed end-of-night deaths alongside automatic Traveller arrivals. Publish each event once, reflect corrections and keep pending or private information out of the Chronicle.
* [x] Record the Paranoid’s Tribunal victim as “Died during Tribunal” instead of “Died overnight”. Use the phase of death even if publication happens later.

* [x] Automatically publish a Day Red X death when permanent death is confirmed at the Tribunal transition. Preserve its Day headline, exactly-once publication, withdrawal/correction and checkpoint recovery. Focused lifecycle tests and two-GM/two-display browsers pass on prepared LAN and disposable hosted storage.

## Player Circle

* [x] Restore clothing states to the popover’s status effect picker only when the Washerwoman is in play, including when she is dead. Verified with the actual Washerwoman (a07), Housemaid without Washerwoman, role assignment, refresh and Reset in prepared LAN; two-GM clothing correction and cleaning also passed.
* [x] Show “Lover’s suicide” as the cause in the revert action when applicable, replacing the generic “Manual” label.
* [x] Offer **Paranoid** as a kill source in the popover when the character is in play.

## GM Script and Modals

* [x] Make all power-use checkboxes blue in both states, compact and closely grouped across the circle, roster and script. Put script uses below the prose, left-aligned, with action-modal icons immediately beside the aligned completion checkbox. Verified rendered 16-character GM rooms at 320, 390 and 1440px in EN/PT-PT/FR, with checked/unchecked synchronization, 12px desktop squares and 3px spacing, and larger compact touch targets. Before/after screenshots are in `.build/verification/gm-visual-corrections`; the GM status browser regression also passed.
* [x] Strike through checked poisoned lines and restore them when unchecked. Keep the poison indication visible.
* [x] Remove parentheses around the poisoned Group Hunt call because Werewolves still wake. Render **Werewolves** in blue without visible braces.
* [x] Provide a consistent minimise button on every GM modal opened from the script. Restore the same action and selections without submitting or dismissing it.
* [x] Rename **Confirm** to **Kill Manually** in the GM Group Hunt modal. Keep **Deny** and **Accept** distinct.
* [x] Show Washerwoman results as an icon and number only, without trailing punctuation or explanation. Show **Clean Clothes** for zero.
* [x] Give Santa’s **Nice Kid** text and result box the blue positive styling. Keep **Naughty Kid** visually distinct.

## Player Screen

* [x] Place **Hold to show role** above Village Chronicles and reduce the continuous hold to 0.5 seconds. Preserve cancellation on interruption and immediate hiding.
* [x] Remove the decorative top-left icon from player modals.
* [x] When a nighttime action arrives while the role is hidden, open the action modal immediately without exposing the role card. Return to the hidden screen on dismissal or completion. Keep unrelated private notifications and results hidden.

## Phase Themes

* [x] Bring Night colours into the main theme’s palette while maintaining readable text and controls.
* [x] Rework Day and Tribunal colours to match the app while keeping the phases distinct. Redesign or replace the awkward sun on the Room Display in both phases.

## Skin Selection and Assets

* [x] Remove seasonal skin warnings from character reception and rulebooks, including their dedicated state, translations and tests.
* [x] Remove the Sister rulebook clause about revealing to the Werewolves in EN/PT-PT/FR.

Verified in the skin/assets delivery: independent persisted toggles, per-pack Good/Evil/Solo resolution and fallbacks, seasonal precedence and Valentine boundaries, moved/new owner artwork, 305 content-hashed display copies, hosted/LAN/rulebook builds and Chromium rulebook/phone-notice checks. The optional pointed-hand icon remains unused; unrelated artwork remains reserved. Original artwork bytes are preserved. Physical-device validation was not performed.

* [x] Change the skin menu to instead have two packs: Default and Miller's Hollow, as well as two toggles activated by default: "seasonals" and "flexible alignement".
* [x] Redesign the shared skin settings popover with compact styled preference rows and a styled pack selector showing the selected and available base Fortune Teller artwork for both packs. Verified rendered home, GM and standalone rulebook menus, collapsed/expanded artwork previews, viewport bounds, EN/PT-PT/FR, keyboard dismissal, touch and independently persisted preferences. Screenshots are in `.build/verification/gm-visual-corrections`, `.build/verification/home-rulebook` and `.build/verification/skin-selector`.
* [x] Offer every available base, seasonal and pack-specific flexible artwork in each rulebook character's themed skin picker, independent of the active device skinpack and toggles. Preserve the current-device preview choice. Verified both packs' distinct Wolf-Dog variants, seasonal/base previews, persistent selection across pack and language changes, the quick index, and rendered standalone/GM-modal dropdowns at desktop and phone widths. Full 1,253-test suite passed. Captures are in `.build/verification/skin-selector` and `.build/verification/gm-visual-corrections/after`.
* [x] Update asset discovery and lookup for seasonal variants moved into the `seasonals` folder. Check both hosted and offline builds, including standalone rulebook artwork.
* [x] Add a recurring Valentine’s season from 7 through 21 February inclusive, using the shared calendar.
* [x] Resolve skins per character. An enabled, in-season variant takes priority over both Miller’s Hollow (Thiercelieux) and flexible variants. Otherwise, with Flex enabled, prefer the matching Good, Evil or Solo variant within the selected pack over that pack’s base skin.
* [x] Support Miller’s Hollow flexible artwork automatically. Fall back to the regular Miller’s Hollow skin where available. Preserve default-pack fallback for missing artwork and respect both toggles independently.
* [x] Limit new icon use to **Inspect**, the optional pointed hand, **Flexible**, **Appears Good** and the specified **Clean Clothes** result. Leave unrelated assets reserved for future characters.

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

Implementation evidence for the remaining interface campaign: [interface campaign verification](interface-campaign-verification.md). Physical validation remains pending.

Final delivery includes audited repository cleanup: [hygiene evidence](repository-hygiene.md). Original artwork, environment configuration, release tags and all owner requirements are preserved.
