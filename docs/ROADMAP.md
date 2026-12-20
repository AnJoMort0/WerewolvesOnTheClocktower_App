# Roadmap

This file is intentionally human-owned. Codex can add items, reorganize items, or add notes, but only the human owner should remove items after real playtests or direct confirmation. Only human should add things to "Human Tests to Do", "Other changes Outside of the Repo" and "Future Plans".

Codex maintains implementation progress during development: tick an implementation entry only when its full requirement and subordinate clauses are implemented and verified. Leave partial or blocked work unchecked with a concise progress/pending note and evidence. Physical playtests and owner-controlled validation remain unchecked until confirmed by the owner. Revise affected requirements when the owner approves superseding decisions, synchronize the current lifecycle documentation, and reopen completed entries when they no longer meet the agreed requirement. Report these tracking changes at each implementation handoff; proposed alternatives do not change the agreed requirements.

## Human Tests to Do

* [ ] Check if the disappearing timer fix worked

## Decisions and Balance Changes

* [ ] Physically balance-test whether Lovers (and the future Cannibal) can achieve their objective sufficiently often when an unfulfilled Lovers objective does not block Village victory. The intended rule is unchanged.

## Critical Fixes

* [ ] Ankou and maybe other evil beings aren't showing in the allies list

## Fixes

* [ ] Update the Beginner Mode to include actually all beginner characters, remove characters that make no sense in such a small selection
* [ ] Rebalance the game heavily for very small games (under 12)

## Additions

* [ ]

## Visual and User Experience Overhaul

* [ ] Complete a comprehensive visual and usability overhaul of the application.
  * Preserve the application's existing dark fantasy aesthetic, identity, original artwork and character skins.
  * Establish a consistent visual language throughout the application without unnecessarily redesigning elements that already work well.
  * Prioritise the different purposes of each interface:
    * **GM:** Readability, efficiency, information density and precise gameplay control.
    * **Player character page:** Clear personal character information, with restrained atmospheric styling.
    * **Player action modals:** Functional, stable interfaces for performing actions.
    * **Player hidden screen:** An immersive mobile public display, suitable for showing to other players without revealing private information.
    * **Shared Display:** Atmosphere, collective gameplay experience and presentation of public information.
    * **Rulebook:** Comfortable reading, navigation and discovery. Fully compatible with the current GitHub pages setup.
  * Perform the visual audit using actual browser rendering and interaction, rather than relying exclusively on source code inspection.
  * Identify additional visual and usability issues beyond those explicitly listed below.
  * Separate functional changes from purely visual improvements where appropriate.

### Room Lifecycle Corrections

* [x] Verify and correct the functionality of the Stop, Reset and Delete Old Rooms controls, including their interaction with the database, connected devices, saved gameplay state and offline LAN storage.
  * **Stop:**
    * Consider the current game finished and close the room completely.
    * Return the GM to the home screen rather than returning to the waiting room under the same room number.
    * Connected player devices should display a message explaining that the Narrator has closed the room, with an option to return home.
    * Ensure that reconnecting devices cannot unintentionally resume the closed game.
  * **Reset:**
    * Start a fresh room with a new room identity.
    * Retain player names, device connections, seating positions, individual Beginner Player settings and room configuration.
    * Discard previous character assignments, gameplay progress, effects, action history, logs and other game-specific state.
    * Where possible, automatically migrate the GM and connected players to the new room without requiring everyone to manually rejoin.
    * Account for temporarily disconnected or sleeping devices when migrating the room.
    * Ensure that no previous gameplay state is accidentally inherited by the new room.
  * **Delete Old Rooms:**
    * Delete all rooms older than 24 hours and their associated saved data.
    * Perform the appropriate cleanup in both hosted Supabase and offline LAN modes.
    * Ensure that associated records and saved state are properly removed rather than leaving orphaned data.
    * Provide an appropriate confirmation before performing the operation.
    * Use creation time and include all statuses, even a room still marked as playing.
  * Verify these operations through actual room creation, gameplay, reset, closure, reconnection and storage inspection.
  * Treat these as functional lifecycle changes rather than merely restyling the existing buttons.

PR #36 delivered (2026-12-20, 0df2ef2). The owner installed and verified the expiry transaction in both projects before merge. Both Cloudflare checks passed and both production bundles use the new RPC. No production cleanup was exercised. Supabase Preview reported the historical migration mismatch. No history was changed.

Stop verified (2026-12-18) — Stop atomically closes the room, returns the GM home and shows a closure notice to players and Join. Prepared LAN and disposable local Supabase passed rollback, dropped request, lost response, duplicate and stale commands, reconnect, two GM tabs and direct entry. LAN also passed server restart. Cleanup remains open.

Reset delivered (2026-12-19, #34, 7561155) — The owner verified the transaction in both projects. Both Cloudflare deployments passed. LAN and disposable Supabase passed rollback, lost replies, duplicate and stale commands, two GM tabs, sleeping phone recovery and individual beginner retention. LAN passed restart. Cleanup remains pending rollout.

Delete Old Rooms verification (2026-12-19) — The GM confirms deletion of rooms created more than 24 hours ago across all statuses, including the current room. Prepared LAN and a disposable Supabase browser passed cancellation, deletion and return home. Local SQL fixtures covered exactly 24 hours, active rooms, fresh activity, cascades, repeat calls and the legacy path. LAN checked saved snapshots, broadcasts and checkpoints. See the [verified rollout](database.md#delete-old-rooms-rollout).

### Shared Visual Language

* [ ] Establish a consistent visual hierarchy and presentation system throughout the application.
  * Review the appearance, placement and behaviour of primary, secondary, destructive and discreet actions.
  * Ensure that interactive elements are recognisable as interactive elements.
  * Review icon sizes, meanings, colours, spacing, typography, alignment, grouping and feedback.
  * Establish consistent presentation for confirmation dialogs, cancellation, pending changes, successful actions and errors.
  * Avoid unnecessarily reducing information density in the GM interface for aesthetic reasons.
  * Reuse existing components and styling mechanisms where appropriate.
  * Avoid introducing unnecessary visual dependencies or replacing the application's identity with a generic dashboard aesthetic.

### Home Screen

Slice progress (2026-12-08, `visual/home-rulebook`, based on `c7640a2`): owner review reopened the menu composition requirements. The correction groups the smaller Beginner Room action beneath Create, removes the Join card/heading in favour of a compact code/labelled Join/QR row, gives analog play a dedicated heading/button/explanation, and places Language/Skins/Rulebook between Join and analog play. GM recovery retains valid-code gating and confirmation/cancellation. All 36 focused tests, typechecks, lint and app/rulebook builds pass. Corrected browser interactions pass at 320/390/768/844/1440px in all three languages, including creation/refresh, confirmed/cancelled recovery, native Join submission and generator navigation. Final hosted-menu geometry and screenshots pass at 320/390/720/1440px in EN/PT-PT/FR; phone and desktop renders were inspected. Owner approved the composition with settings moved between Join and analog play and subtle outlined GM recovery/Install buttons, and authorized commit, push and merge. The existing rulebook slice remains verified. Physical devices and hosted database integration suites were not run; storage/transaction contracts are unchanged. Hidden-screen privacy remains a separate functional slice.

* [x] Reorganise the home screen around its two primary actions:
  * **Create a Room**
  * **Join a Room**
  * These should be the two dominant visual elements on the page.
  * Use an appropriate confirmation or entry icon for joining a room, such as a checkmark or an arrow entering a square.
  * Present the room-code input, clearly labelled Join button and QR scanner as a compact horizontal interaction without an enclosing card or redundant heading.
* [x] Group the secondary application options into a row or appropriately responsive arrangement of recognisable buttons containing icons and text:
  * Language
  * Skins
  * Rulebook
  * Place these between Join and the analog gameplay section.
* [x] Add a smaller **Create Beginner Room** button.
  * Consider using the lucide's baby icon.
  * Open the normal room creation flow with Beginner Mode already enabled.
  * Do not create a separate room creation implementation.
  * Keep it a smaller secondary action directly beneath Create Room rather than a prominent full-width button.
* [x] Present **Generate Characters** as a clearly identifiable button in a dedicated **Play without devices** section.
  * Retain its existing purpose of generating a balanced random character selection for games played without the application's gameplay assistance.
  * Keep the button label concise.
  * Include a concise explanation, such as “Generate a balanced character setup for playing without the app”, in natural English, European Portuguese and French.
  * Use a subtle section divider and the shared visual language; avoid enclosing cards or excessive borders.
* [x] Improve the presentation and behaviour of **Rejoin as GM**.
  * Only display the option once a room code of the expected valid format has been entered.
  * Present it as a discreet secondary button, clearly subordinate to joining normally.
  * When selected, display a confirmation dialog explaining its intended purpose, with wording along the lines of:
    * “This option is intended to reopen the game as the Narrator after the Narrator's device has experienced a technical issue. Are you sure?”
  * Provide clear confirmation and cancellation options.
  * Preserve the existing GM recovery mechanism.

### Rulebook Interface

Slice progress (2026-12-08): ordinary entry scrolls to the document top with navigation visible; explicit character/section targets retain anchor scrolling. Beginner Mode has an outlined/active button with pressed state; toolbar controls wrap with space reserved for Close, and the floating index action has its existing localized navigation label. Shared rulebook prose and artwork are unchanged. Standalone Pages build/browser checks pass at phone/tablet/desktop and landscape sizes, including initial navigation visibility, character links/refresh, all three languages, Beginner Mode, artwork and backend-independent loading. App browser checks and focused rulebook tests pass. The comprehensive application-wide overhaul and owner playtests remain unchecked.

* [x] Ensure that opening the rulebook initially positions it at the very top of the page.
  * The top navigation bar must be visible rather than being hidden by an incorrect initial scroll position.
  * Preserve intentional navigation to specific characters or sections when applicable.
* [x] Improve the appearance of the Beginner Mode control within the rulebook.
  * Make it clearly recognisable as an interactive button or toggle.
  * Preserve its existing functionality.
* [x] Review the overall rulebook interface for visual consistency, readability, navigation, spacing and responsive behaviour.
  * Preserve the existing player-facing rulebook philosophy.
  * Do not use the visual overhaul as an opportunity to expand character descriptions or reveal deliberately undisclosed gameplay interactions.

### GM Responsive Layout and Mobile Usability

* [ ] Improve the responsiveness of the entire GM interface to support occasional gameplay management from a mobile phone.
  * Desktop and laptop devices remain the primary intended platforms for the GM interface.
  * Mobile GM gameplay is a secondary use case and does not require a separate interface or dedicated mobile application.
  * Ensure that all GM screens fit within the available horizontal viewport across desktop, tablet and mobile devices.
  * Allow vertical scrolling wherever necessary, without requiring horizontal scrolling to access gameplay information or controls.
  * Resolve horizontal overflow through appropriate responsive layouts, wrapping, repositioning, proportional sizing and compact presentation rather than simply hiding overflowing content.
  * Prioritise information density and gameplay efficiency, particularly on smaller screens.
  * Allow smaller typography, icons, buttons, checkboxes and spacing on mobile GM screens than would ordinarily be recommended by conventional accessibility and mobile design guidelines.
  * Avoid unnecessarily enlarging interactive elements at the expense of the amount of gameplay information that can be displayed simultaneously.
  * Preserve sufficient readability and interaction precision for practical gameplay management.
  * Preserve normal browser pinch-to-zoom functionality so that the GM can temporarily enlarge information or controls when necessary.
  * Adapt the seating circle, player roster, night script, Tribunal instructions, control groups, contextual popovers, feedback messages and modals to the available screen width.
  * Ensure that important gameplay controls remain accessible without being clipped or positioned outside the viewport.
  * Preserve the existing desktop layout and information density wherever they already work well.
  * Make effective use of the existing script-based actions and contextual controls, which allow gameplay to be managed without relying exclusively on drag-and-drop.
  * Preserve drag-and-drop functionality on both desktop and touchscreen devices, without making it the only available interaction for essential gameplay operations where suitable alternatives already exist.
  * Reuse the same underlying components, gameplay mechanisms and authoritative state across screen sizes.
  * Do not introduce a separate mobile gameplay implementation or duplicate GM controls unnecessarily.
  * Verify the resulting interface through actual browser interaction at representative phone, tablet and desktop sizes, including portrait and landscape orientations.
  * Focus on making occasional mobile GM gameplay practical rather than attempting to achieve an exhaustive mobile-first redesign.
  * Verified the waiting roster with an unbroken 20-character name at 320px. Keyboard quick seating, removal, touch and drag passed in the LAN browser checks. Broader GM coverage and physical playtests remain open.

### GM Waiting Room

* [x] Replace the Beginner Mode and Advanced Mode controls with an interactive three-position game mode selector.
  * Provide three mutually exclusive settings, arranged vertically in the following order:
    * Beginner Mode
    * Normal
    * Advanced Characters
  * Rename Advanced Mode to **Advanced Characters**, including appropriate translations and a translation for the new Normal label.
  * Advanced Characters unlocks the advanced character group; it is not a disclosure for additional configuration options.
  * Normal represents the standard game configuration, with neither Beginner Mode nor Advanced Characters enabled.
  * Use the supplied reference image as inspiration for the layout:
    * A vertical track containing three circular selection positions.
    * Labels positioned alongside their respective selection positions.
    * A single movable ball representing the currently selected setting.
    * Keep the ball a simple, solid circle in the existing primary red theme colour, without gradients, simulated lighting, bevels, shadows or glows; its jelly-like quality comes entirely from movement and deformation.
    * Keep the visible selector self-explanatory without an instructional hint or tooltip beneath it; retain accessible control names and keyboard operation.
    * A movable, rounded selection highlight encompassing both the selected position and its label.
    * Clearly distinguish between selected and unselected positions.
  * Support both clicking/tapping a setting and dragging the ball vertically between settings.
    * The ball and selection highlight should follow the user's drag movement naturally.
    * On release, they should snap to the nearest valid setting.
    * Clicking or tapping another setting should animate the ball travelling to that position rather than simply changing which circle is filled.
    * Avoid repeatedly applying configuration changes while dragging; commit the selection when the interaction is completed.
  * Give the selector a playful, tactile and noticeably bouncy animation using squash-and-stretch principles.
    * The ball should behave like a soft, elastic object rather than a rigid selection indicator.
    * As the ball accelerates towards another position, it should stretch vertically and become narrower horizontally.
    * Preserve the apparent volume of the ball as it deforms.
    * As it reaches its destination, it should squash vertically and expand horizontally, as though absorbing the impact of landing.
    * Allow the ball to overshoot, rebound and wobble slightly before settling back into its original circular shape.
    * Longer or faster movements may produce more pronounced stretching.
    * Dragging and releasing the ball should feel similarly elastic, with a satisfying spring-like snap into position.
    * The surrounding selection highlight should move in coordination with the ball, complementing its elastic movement without distracting from it.
    * Animations should be interruptible and respond naturally to rapid changes in selection.
    * Aim for a distinctly playful, jelly-like animation rather than a conventional rigid sliding transition, while keeping the interaction responsive.
  * Present the selector as a game configuration control rather than a collection of independent toggles.
  * Relocate it away from the area between adding a player and the player list, choosing a location that fits naturally within the existing layout.
  * Ensure the control is responsive, keyboard-accessible and works with both mouse and touch input.
  * Respect reduced-motion preferences by providing a simplified transition without exaggerated deformation or bouncing.
  * Preserve the existing game configuration behaviour and persistence mechanisms.

Slice progress (2026-12-08, `visual/waiting-room-mode-selector`, based on `6ffa4a2`): replaced the waiting-room toggles with a vertical Beginner Mode / Normal / Advanced Characters selector below the player roster. The ball uses solid primary-theme red, following the owner's visual correction, and the visible instructional hint has been removed; local Motion values provide volume-preserving stretch, arrival squash, overshoot, rebound and coordinated highlighting without new dependencies. Native radios support keyboard selection; a captured mouse/touch drag commits only on release, cancellation restores the selected setting, and reduced motion updates live. Existing role-assignment restrictions and checkpoint/phase persistence remain authoritative. A narrow response guard prevents an older lobby phase save from overwriting a newer mode choice. Focused configuration/checkpoint tests, strict typechecks, lint, production/LAN builds and the 251-image inventory pass. Rendered EN/PT-PT/FR checks at 320/390/768/844/1440px pass on prepared LAN and isolated local hosted storage, including write counts, rapid choices, delayed phase responses, refresh and GM recovery; LAN restart recovery also passes. Existing responsive/touch seating, local timer RPC and hosted timer/phase suites pass. Screenshots and GIFs are in `.build/verification/waiting-room-mode-selector` (hosted captures in `hosted/`). Owner approved the visual result with softer bounce, less overshoot and slower travel; those spring parameters were adjusted and the rendered selector verification repeated. The selector entry is complete; authorized delivery proceeds after verification. The permanent between-games convention is documented in AGENTS.md and development guidance. No production SQL, protocol changes or new gameplay mechanics. Physical devices and Safari/iOS were not tested. Seating orientation, empty seats, temporary insertion points and rearrangement animations remain the next slice; their checkboxes and other deferred features remain unchanged.

* [x] Preserve the existing quick seating interaction for unseated players in the GM waiting room.

  * Double-clicking or double-tapping an unseated player's name should automatically place that player in the next available numbered seat.
  * Fill available seats in ascending numerical order, starting with seat 1.
  * Allow the GM to quickly establish the seating arrangement by double-clicking or double-tapping player names in the order in which the players are physically seated.
  * If an earlier numbered seat becomes empty, use that seat before proceeding to later available seats.
  * Preserve the existing ability to manually place and rearrange players through drag-and-drop.
  * Keep single-click/single-tap from seating a player and distinguish double-click/double-tap from drag interactions to prevent accidental seating changes.
  * Ensure that the quick seating interaction does not interfere with player-specific controls, such as the individual Beginner Player toggle.
  * Reuse the existing seating assignment, persistence and visual feedback mechanisms rather than introducing a separate seating implementation.
  * Support this interaction on both desktop and touchscreen devices, with particular emphasis on simplifying room preparation when using a mobile phone.

* [x] Reorient the seating circle to reflect the physical perspective of the Narrator.

  * Position seat 1 at the bottom centre of the seating circle, corresponding to the Narrator's position at the edge of the physical player circle.
  * Arrange subsequent seats in ascending numerical order from the bottom centre towards the left side of the displayed circle around the circle.
  * From the Narrator's perspective, the seating order should progress from their left, around the physical circle of players, towards their right.
  * Preserve this orientation regardless of the number of players or available seats.
  * Apply the same seating order and orientation consistently to the waiting room, GM gameplay circle, Shared Display and player hidden screen.
  * Ensure that quick seating, drag-and-drop, temporary insertion points, seating rearrangement and Traveller insertion all respect the same authoritative seating order.
  * Preserve existing player identities, seating relationships and neighbour-dependent gameplay mechanics.
  * Treat this as a change to seating orientation and presentation, not a change to the underlying gameplay rules.
  * Verify the resulting arrangement with both odd and even player counts, empty seats and Travellers joining during gameplay.

* [x] Improve the visual distinction between occupied seats, empty seats and temporary insertion points.
  * Empty seats should be clearly visible and recognisable as legitimate seats.
  * Temporary insertion points should only appear between adjacent occupied seats.
  * Insertion points must never replace or obscure legitimate empty seats.
  * Only display the temporary insertion points while a player is being moved.
  * Keep the seating arrangement visually clean during normal use.
* [x] Add clear visual feedback when rearranging seated players.
  * Introduce a short, smooth animation showing seats and players shifting into their new positions.
  * Make it apparent that the requested movement has successfully occurred.
  * Preserve responsive and precise drag-and-drop behaviour on desktop and touchscreen devices.
  * This same feedback animation should be used during gameplay when a traveller is added to the player circle.
  * Avoid animations that delay further interactions or make seating changes feel sluggish.

Slice progress (2026-12-09, `visual/seating-improvements`, based on `9a89e17`, after merged PR #6): completed the four seating entries above. Shared seat-angle and ellipse geometry puts seat 1 at the bottom and ascending seats towards the displayed left across the waiting room, GM gameplay, Shared Display and hidden phone; action/Traveller reveal circles reuse the same orientation. Sparse circles retain actual numbered positions. The hidden phone circle grows vertically for larger rosters, with rendered assertions keeping player names from overlapping. Empty seats have stronger numbered outlines; smaller insertion markers with touch-sized drop areas exist only during a player drag between consecutive occupied numbered seats, including wraparound, and disappear on drop/cancel. Retained player nodes use the same interruptible 200ms independent-translate animation for rearrangement and Traveller joins; drag start cancels motion before hit testing, and reduced motion skips movement. Quick seating remains double-click/double-tap, single activation remains inert, and earlier vacancies are filled first. Existing seat writes, Traveller placement and neighbour mechanics are unchanged. All 111 focused regressions, strict typechecks, lint, production/offline builds and the 251-image inventory pass on pinned Node 26.13.1/npm 11.20.0. Prepared-LAN Chromium seating and existing responsive suites pass: 7/8 and 24/25 seats, sparse/full circles, empty gameplay seats, all four consumers, EN/PT-PT/FR at 320/390/768/844/1440px, real mouse rearrangement, single/double touch seating, precise 390px touch insertion, touch Traveller insertion, retained identity, actual animation frames and reduced motion; zero external requests. Screenshots are in `.build/verification/seating-improvements`. Modern Web Guidance informed independent transforms/reduced motion; React guidance informed stable identity and ref-based animation bookkeeping without pointer-move renders. Physical multi-device and Safari/iOS playtests were not performed. Hosted persistence suites and the unrelated full gameplay campaign were not rerun because no transport, persistence or mechanics changed; the adjusted general LAN smoke script was syntax-checked and Traveller placement was exercised by the focused browser suite. No production SQL, migration reconciliation, new dependencies or artwork changes. The existing owner skin-warning note is preserved (already committed on latest main); individual Beginner Players, preferences, room lifecycle and broader gameplay presentation remain deferred.

### Individual Beginner Players and Character Assignment

* [x] Add an individual Beginner Player toggle beside each player in the GM waiting room roster.
  * Use a baby icon with clearly distinguishable enabled and disabled states.
  * Hide the individual toggles when room-wide Beginner Mode is enabled; preserve the existing independent room-wide Beginner Mode rules.
  * Allow individual Beginner Players in ordinary rooms and rooms with Advanced Characters enabled.
  * Preserve the setting through seating changes, reconnection, GM recovery and room resets with the same players.
  * Apply the restriction to automatic character assignment, not to legitimate character changes during gameplay.
  * Allow the GM to manually assign a character outside the eligible list, with a discreet warning.
* [x] Establish a centrally maintained, owner-editable Beginner Player eligibility array with the following initial character identifiers (map to canonical repository identifiers where necessary):

  ```text
  [
    "e.01", "e.02", "e.03", "e.04",
    "f.01", "f.02",
    "l.01", "l.02", "l.03", "l.04", "l.05", "l.06",
    "m.01", "m.02", "m.04", "m.05", "m.06", "m.08",
    "s.02",
    "v.01", "v.02", "v.03", "v.05", "v.07", "v.08",
    "v.08b", "v.10", "v.11", "v.13", "v.14",
    "v.17", "v.18", "v.19", "v.20", "v.21",
    "v.22", "v.23", "v.24", "v.26", "v.27",
    "v.28", "v.29", "v30",
    "t.01", "t.03", "t.04", "t.06", "t.07", "t.08", "t.09"
  ]
  ```

  * The owner maintains eligibility arrays for Beginner Players, room-wide Beginner Mode, Mime-copyable characters and similar character categories. Implementations must automatically respect edits to the relevant arrays without requiring changes to assignment logic or duplicated lists.
  * Do not infer eligibility from character names, difficulty or newly added characters independently of the owner-maintained arrays.
Eligibility (2026-12-17) — All 50 identifiers map to canonical roles in `src/lib/beginnerPlayers.ts`. Matching and Traveller selection read that array. Focused tests cover insufficient manual rosters, repeated cards and Traveller exhaustion. GM integration and persistence are verified below.

* [x] Integrate individual beginner eligibility into balanced roster generation and automatic assignment.
  * Treat beginner eligibility as a hard constraint for marked players while preserving existing balance, compatibility and room configuration rules.
  * Generate enough eligible characters for the marked players and ensure that the resulting roster can actually be assigned under all applicable constraints.
  * For manually selected rosters that cannot satisfy the restrictions, explain the conflict and prevent automatic assignment until it is resolved.
  * Allow the GM to resolve conflicts by changing the roster, changing beginner settings or manually assigning characters.
  * Never silently relax eligibility or balance rules to complete automatic generation or assignment.
* [x] Support Beginner Players joining as Travellers during gameplay.
  * Add the baby toggle next to the automatically assigned Traveller character in the GM interface.
  * When enabled, retain the assigned character if eligible; otherwise reroll to an eligible Traveller character.
  * Prefer eligible Traveller characters not already in play, following the existing Traveller selection rules.
  * If all eligible Beginner Traveller characters are already in play, randomly repeat an eligible Beginner Traveller character.
  * Preserve the GM's ability to manually override the assignment with a discreet warning.
  * Apply this to the Traveller assignment flow, not to subsequent gameplay-driven character changes.
Individual assignment (2026-12-19) — Marked IDs and pending Traveller choices share the checkpoint. Automatic draws reserve eligible copies before matching. Manual overrides retain their warning. Prepared LAN and disposable Supabase verified saved flags, mode switching, preference conflicts, manual changes, replacement before delivery, confirmed Traveller roles and flag retention through the existing reset. Focused tests covered mixed and all-beginner groups of 8–100, insufficient manually chosen rosters and Traveller exhaustion. Fresh-room Reset and digital reroll remain separate.

* [x] Add an **Add Preferred Role** control in the GM waiting room.
  * Open a dropdown or equivalent selection interface listing all characters and allow the GM to select multiple preferred characters.
  * Display the selected preferences and allow their removal before generation.
  * Attempt to include preferred characters in randomly generated balanced rosters where compatible with existing rules, room configuration and individual beginner restrictions.
  * Treat preferences as optional, never as forced inclusions or exceptions to balance and eligibility rules.
  * Preserve randomness among valid alternatives and avoid unnecessary generation failures merely because a preference cannot be satisfied.
Preference progress (2026-12-17) — GM and analog generation now share a removable multi-role picker and the generator’s existing eligible-only weighting. Prepared LAN and analog browser checks covered multiple selections, duplicates, removal and an incompatible preference. Individual beginner integration and hosted checks passed with the shared assignment tests. The owner selected a fresh roster for each reroll.

* [x] Add a **Reroll** control after automatic character assignment and before assignments are sent to players.
  * Allow the GM to generate another result if dissatisfied with the current assignment.
  * Respect the current room configuration, beginner restrictions, preferred characters and existing generation rules.
  * Do not send character information, start gameplay or modify already confirmed assignments when rerolling.
  * Regenerate the full roster and redistribute it, replacing any manual edits after confirmation.
* [x] Verify the new assignment features independently of the visual changes, including mixed-experience rooms, manually selected rosters, preferred character conflicts, repeated rerolls, Traveller exhaustion, recovery and both hosted and LAN modes.

Reroll delivered (2026-12-19, #35, 0e19512) — LAN and local Supabase browsers cancelled a redraw, replaced a manual edit, repeated full draws through reloads and confirmed no character delivery before Send. Preferences and beginner flags survived. The existing per-player picker remains available for deliberate changes.

### Development Mode

* [ ] When development mode is enabled, offer optional diagnostic visibility for otherwise conditionally hidden GM effects/status indicators and contextual presentation.
  * Future work only: implement proportionately only if existing observations/effects are retained and presentation is systematically filtered; reuse those data and selectors.
  * Do not add a parallel effect system, fabricate state, activate unavailable powers or calculate extra gameplay effects for diagnostics.
  * Visibility must not change mechanical eligibility, objectives, consumption, player information or Shared Display information.
  * An unavailable contextual action exposed for inspection must remain unable to authorize an invalid operation.
  * If the architecture cannot support this proportionately, leave it unimplemented and document why. Phase 8C adds this requirement only; it does not implement the diagnostic option or begin the visual overhaul.

Diagnostics (2026-12-17) — optional GM-only inspection reveals retained clothing, alerts and night activity in roster and circle. Prepared LAN checks confirmed unchanged checkpoint and display log. Context menus build only the actions available under gameplay rules. No separate inventory of unavailable actions is retained, so that portion remains deferred.

* [x] Introduce a discreet development mode for development and gameplay testing utilities.
  * Provide an activation mechanism that works on both keyboard-equipped and touchscreen-only devices.
  * Consider a hidden interaction involving repeated presses on an existing application icon, such as the Villager icon.
  * A keyboard shortcut may additionally be supported, but must not be the only activation mechanism.
  * Choose an activation method that is unlikely to be triggered accidentally during ordinary gameplay.
  * Make development mode easy to deactivate.
  * Establish a simple reusable location or mechanism for additional development utilities that may be introduced in the future.
  * Do not introduce unnecessary authentication or a separate development administration system.
* [x] Move the existing test-player generation control behind development mode.
  * Rename or present it as **+8 Test Players**.
  * Each activation should add eight additional test players rather than replacing the existing roster or limiting the room to eight players.
  * Repeated activation should allow convenient testing of larger rooms.
  * Reuse the existing test-player generation and seating behaviour where appropriate.
  * Keep the control visually discreet while clearly indicating its purpose.

Slice progress (2026-12-09, `visual/development-mode`, based on merged PR #7 / `b6e156f`): seven presses within five seconds on the GM Villager emblem enable a tab-local development-tools strip; native keyboard and touch activation, refresh persistence and a visible off control are verified. The localized +8 Test Players control is hidden during ordinary play and after assignment. Each activation reads the saved roster, preserves existing identities/seats, fills free seats with eight unused Teste names and performs one ordinary batch insert; duplicate activation is guarded and failed writes report an error. Prepared-LAN and disposable local hosted Chromium checks pass for repeated additions to 26 players, sparse seats, duplicate clicks, failed insert/retry, mode changes, refresh and fresh GM recovery, with EN/PT-PT/FR layouts at 320/390/768/844/1440px. Phone/desktop screenshots were inspected. All 28 focused mode/generation/LAN/client regressions, typechecks, lint, production/offline builds and the 251-image inventory pass. The existing responsive/touch seating browser regression also passes. Physical devices and Safari/iOS were not tested; unrelated gameplay and hosted timer/transaction suites were not rerun because their contracts are unchanged. Player-device preview and optional diagnostic statuses remain unchecked and separate.

* [x] Add a **See Player's Device** option to the GM player popover when development mode is enabled.
  * Open a separate window or tab displaying the selected player's actual responsive interface, including for test players without a connected device.
  * Prefer reusing the existing player interface and player identity routing rather than maintaining a separate visual simulation.
  * Reflect the selected player's current gameplay state and information using the existing mechanisms.
  * Preserve normal player connection identity, reconnection and recovery through an existing URL or rejoining with the previous name.
  * Opening or closing a development preview must not displace a real player, create a duplicate player, change seating or invalidate their recovery link.
  * The preview should permit submitting real player actions, and verify the behaviour with both connected and disconnected players.
  * Keep this utility behind development mode without introducing a separate authentication system.

Slice progress (2026-12-09, `visual/player-device-preview`, based on merged PR #11 / `55c4e78`): development-only links in the existing circle and roster popovers open the selected `/play/:playerId` route in a separate tab with no opener. The ordinary phone UI, presence, targeted sessions, submissions and GM approval/correction remain authoritative; no Join, token rotation, simulator or transport/session changes were added. All 161 focused popover/circle/phone/action/recovery tests, typechecks, browser/Node lint and production/offline builds pass. Disposable local hosted player-action and checkpoint SQL contracts pass. Actual link-opened Chromium tabs pass on prepared LAN and disposable local hosted storage: connected real player and device-less test player, night action and active-session refresh, concurrent real/preview day submissions with one use spent, GM corrections and restored use, unchanged IDs/tokens/seats, temporary disconnection, refresh, original-name rejoin and GM recovery. LAN restart recovery also passes. EN/PT-PT/FR link labels pass on both transports; settled phone/desktop GM menus and the responsive player view were inspected, with no horizontal overflow. Physical devices and Safari/iOS were not tested. Unchanged hosted timer/phase suites and the full historical gameplay campaign were not rerun. Optional diagnostic status visibility remains unchecked and unimplemented.

### GM Controls

* [x] Reorganise and restyle the GM control buttons into consistent, logically grouped categories.
  * Use the following category order:
    * Stop / Reset / Delete Old Rooms
    * Display / Hide / Log
    * Manual Victory
    * Rulebook / Skins
  * Visually distinguish the categories without unnecessarily increasing the space occupied by the controls.
  * Use consistent button styles, icon sizes, labels and interaction feedback.
  * Clearly distinguish destructive room-management operations from ordinary gameplay and presentation controls.
  * Preserve existing functionality unless a functional correction has been explicitly requested.

### GM Gameplay Screen

* [x] Improve the presentation of pending character assignment changes.
  * Remove the unnecessary persistent explanatory box and text currently displayed during gameplay, such as “Partie en Cours — Modifie les rôles ci-dessus et confirme pour envoyer”.
  * Only display the character assignment confirmation button when unconfirmed changes exist.
  * Add a small, clearly recognisable warning indicator near the player list when character assignment changes remain unconfirmed.
  * Ensure that the GM can easily recognise that changes have not yet been sent before performing another gameplay action.
  * Preserve the existing confirmation and assignment mechanisms.
  * Do not introduce additional gameplay restrictions unless required by the existing rules.

Slice progress (2026-12-09, `visual/gm-controls`, based on merged PR #8 / `f5b4dcd`): compact wrapping groups follow Stop/Reset/Delete Old Rooms, Display/Hide/Log, Manual Victory, Rulebook/Skins. Room actions have destructive styling, presentation actions retain secondary styling, and victory has a restrained gold outline. Existing lifecycle handlers are unchanged. Removed the persistent gameplay explanation and its unused translations; the existing pending checkpoint flag drives a small localized warning beside Players and the compact confirmation button. Assignment, revision, correction and recovery logic is unchanged. Three localized callback tests, typechecks, browser/Node lint and production/offline builds pass. Prepared-LAN and disposable local hosted Chromium checks cover waiting/pending/confirmed states, unchanged phone assignment before confirmation, persisted warning through refresh, successful confirmation and fresh GM recovery, opening/dismissing Log/Victory/Rulebook, touch Hide, and EN/PT-PT/FR at 320/390/768/844/1440px. Phone/desktop renders were inspected; the existing responsive/touch seating regression passes. Physical devices and Safari/iOS were not tested. Unchanged mechanics and backend transaction suites were not rerun. The broader GM responsive and effect/status overhaul entries remain unchecked.

* [x] Establish a consistent presentation order for player status icons.
  * Analyse the complete implemented gameplay effect system and determine a meaningful order based on the importance of each condition to the GM during gameplay.
  * Consider alignment and objectives, inability to act, curses, sleep, burned powers, illusions, poison, immunities, relationships and other relevant mechanical conditions.
  * Do not simply adopt an arbitrary order based on the sequence in which effects were implemented.
  * Use consistent positioning and ordering across applicable player representations.
  * Ensure that the GM knows where to look for a particular type of information without having to search through differently arranged icons for each character.
  * Establish a shared presentation mechanism rather than maintaining independent effect orders throughout the application.
  * Keep visual presentation priority separate from actual gameplay resolution priority.

* [x] Separate power consumption controls from player status indicators.
  * Consider aligning power usage checkboxes to the left of the player list.
  * Reserve a consistent separate area for status and effect icons.
  * Preserve the authoritative usage state and contextual gameplay operations established during the gameplay overhaul.
  * Ensure that characters with different numbers of limited powers do not create unnecessarily inconsistent layouts.

Slice progress (2026-12-09, `visual/gm-status-layout`, based on merged PR #12 / `cebaf45`): the shared presentation catalogue orders changed alignment/objective, blockers, death/delayed danger, poison/illusion, protection, relationships/acquired powers, Tribunal conditions, observations and queued changes. Copied variants remain adjacent. The roster and circle share the ordered condition strip; death Xs stay on portraits and historical log badges use the same reading order. Usage controls have a reserved left roster column and a separate circle area, with compact labelled touch/keyboard targets and unchanged authoritative callbacks. All 78 focused status/circle/log/contextual regressions, strict typechecks, browser/Node lint, production/offline builds and the 251-image inventory pass. Prepared-LAN Chromium verifies concurrent curse/poison/illusion/immunity/Lovers, independent original/Dog charges, contextual Revert, touch and keyboard usage, refresh, unchanged saved gameplay and EN/PT-PT/FR at 320/390/768/844/1440px; the existing responsive/24-seat/touch regression also passes. Phone/desktop roster and circle screenshots were inspected in `.build/verification/gm-status-layout`. Original/Actor/Dog/Mime protection corrections retain their existing focused coverage. No gameplay, persistence, transport, player projection, dependencies or artwork changes. Hosted transaction suites were not rerun because those contracts are unchanged; physical devices and Safari/iOS were not tested. Effect glows and script/death integration remain separate unchecked slices.

### Gameplay Effect Presentation

* [x] Establish a consistent visual language for impactful gameplay effects within the GM interface.
  * Retain the existing alignment and objective overlines as the primary visual indicators of alignment.
  * Remove the existing red glow from Evil Beings.
  * Reserve character glows for meaningful active gameplay effects rather than duplicating alignment information.
  * Use the following general colour associations:
    * **Poison:** Radioactive green.
    * **Illusion:** Red-purple or magenta.
    * **Inability to act:** Amber or orange, shared by Burned Powers, Cursed and Asleep conditions.
    * **Full immunity:** White.
    * **Cupid protection:** Light pink.
    * **Execution immunity:** Light yellow or beige, consistent with existing vote-related visual elements.
    * **Werewolf immunity:** Muted light red or light grey.
  * Analyse other impactful gameplay effects and introduce additional glow categories only where they provide meaningful information to the GM.
  * Preserve individual effect icons so that conditions sharing a glow colour remain distinguishable.
  * Ensure that colours remain visually distinct within the existing application aesthetic.

* [x] Support the simultaneous presentation of multiple gameplay effect glows.
  * Where several different glow categories apply to the same character, divide the perimeter of the character representation into appropriately sized coloured glow segments.
  * For example, a poisoned and immune character could have half green and half white glow; a poisoned, immune and illusion-affected character could have three corresponding segments.
  * Avoid simply layering multiple glows into an indistinguishable blended colour.
  * Effects belonging to the same visual category should not unnecessarily create duplicate segments.
  * Maintain a consistent ordering of glow categories.
  * Where several immunities apply, display the immunity glow corresponding to the applicable protection that would take priority under the established gameplay immunity rules.
  * Continue displaying the individual immunity icons so that the GM can identify all available protections.
  * Use the existing authoritative immunity priority rather than establishing an independent mechanical priority in the presentation layer.
  * Account for situational immunity applicability where the relevant attack type is not yet known.
  * Ensure that the glow remains recognisable and does not interfere with neighbouring characters, status icons, overlines or interaction controls.

Slice progress (2026-12-09, `visual/gm-effect-glows`, based on merged PR #13 / `d748154`): GM portraits share equal, subtly separated SVG perimeter segments in stable poison-green, illusion-magenta, blocker-amber, full/one-time-white, Cupid-pink, execution-beige and werewolf-muted-red categories. Repeated categories deduplicate; individual condition/protection icons and affiliation borders remain. Removed the redundant Evil glow and superseded poison outline/illusion ring. Protection projection reuses actual applicability selectors and the attack replay's intrinsic-before-one-time behavior; unknown attack scope displays possible highest applicable categories without selecting or consuming a use. Measured GM character blocks reserve sufficient circle spacing when needed, including long translations and multi-use controls; public/ordinary geometry is unchanged. All 111 focused status/protection/source/copy/log/geometry regressions pass (updated geometry/circle cases repeated after the rendering adjustment), with strict typechecks, browser/Node lint, production/offline builds and the 251-image inventory. Prepared-LAN Chromium verifies simultaneous poison/illusion/curse/sleep/immunity/Lovers, deduplicated blockers, continuing-protection precedence, situational execution/werewolf categories, red-X glows, original/Dog charges, correction, touch/keyboard, refresh and unchanged saved mechanics. EN/PT-PT/FR pass at 320/390/768/844/1440px; actual pixel checks prove each segment is painted and geometry checks prevent overlapping character blocks. Phone/desktop screenshots were inspected under `.build/verification/gm-effect-glows`; the existing 24-seat responsive/touch regression passes. No gameplay, storage, transport, dependencies or artwork changes. Physical devices and Safari/iOS were not tested; unchanged hosted transaction suites were not rerun. Poisoned script tint and permanent-death/activity suppression remain unchecked for Slice 3.

* [x] Improve poisoned character presentation within the night script.
  * Use a clearly visible green background tint for poisoned script lines.
  * Poison is particularly important for the GM to recognise while reading and performing the night script.
  * Do not apply this full green background tint to the player list or seating circle.
  * The poison glow and status icon should provide the relevant information in those representations.
  * Script lines should not inherit the character perimeter glow system.

* [x] Ensure that effect presentation respects character activity and death state.
  * Characters marked for pending death with a red-X remain eligible for the appropriate effect glows while they can still act.
  * Permanently dead characters should generally lose their effect glows because those effects no longer affect their ordinary gameplay actions.
  * Retain applicable glows for permanently dead characters who remain mechanically capable of acting, including relevant Hunter, Soldier, Prophet, Ankou and copied-power scenarios.
  * Determine this from actual gameplay eligibility and timing rather than a fixed list of character names.
  * Do not remove underlying gameplay effects merely because their visual glow is no longer displayed.
  * Restore appropriate visual indicators when a character legitimately returns to life.
  * Restrict the gameplay effect glow system to the GM interface.
  * Do not introduce additional effect disclosures to player devices or the Shared Display.

Slice progress (2026-12-09, `visual/gm-effect-script-integration`, based on merged PR #14 / `53f2ef9`): poisoned digital script lines have a clearly visible green tint, including concurrent curses, without tinting the roster/circle or adding script perimeter glows. Red-X remains active; ordinary permanent death suppresses only glows. Actual script participant metadata (tagged with the current night), existing Prophet retention and Tribunal/Ghost selectors supply exceptional dead actors, including copied powers and Medium participation; there is no fixed character-name eligibility list or new saved authority. Eligible dead actors retain coloured glows around grayscale portraits; legitimate return restores presentation from current effects. Bounded GM role labels and measured edge space resolve a 20-character phone overlap with a scrollbar. All 209 focused presentation/script/geometry/retention/death/character regressions pass, including the updated circle cases, with strict typechecks, browser/Node lint, production/offline builds and the 251-image inventory. Prepared-LAN Chromium verifies EN/PT-PT/FR at 320/390/768/844/1440px, actual painted segments, poison/cursed script tint, independent usage/correction, red-X, permanent death, legitimate return, Dawn, Tribunal execution, original Hunter/Soldier and copied dead Actor actions, Prophet retention/expiry, refresh and GM-only rendering on actual phone/Shared Display routes. The fixture respects Vintner's next-night expiry and Witch poison's next-turn expiry. Phone/desktop tint and active-dead screenshots were inspected in `.build/verification/gm-effect-script-integration`. Existing responsive and comprehensive seating regressions pass through 24/25-player gameplay, sparse/full circles, all consumers, real mouse/touch seating and Traveller insertion, with zero external requests. Current effects/checkpoints, action authorization, charges, recovery contracts, translations and original artwork are unchanged. No SQL, migration-history reconciliation, dependencies or new transport behavior. Physical devices and Safari/iOS were not tested; unchanged hosted transaction suites and the full gameplay campaign were not rerun. The broader overhaul and owner playtests remain unchecked.

### Player Interface Presentation

Slice progress (2026-12-08, `visual/hidden-screen-privacy`, based on `c4d0d9e`): the public hidden screen now takes precedence over private phone actions, information results, Traveller alignment and personal outcomes. Hiding leaves authoritative sessions untouched and removes private views immediately; a deliberate 1.8-second reveal hold requests existing targeted sync before showing current private session content. Interrupted mouse/touch/keyboard holds reset, progress fills the control, reduced motion avoids enlargement, and scrolling/pinch zoom remain available. All 138 focused player/action/session tests, TypeScript, lint, production/offline builds and the 251-image inventory check pass on the pinned runtime. Real Chromium checks pass against both the prepared offline app and an isolated current-baseline local Supabase stack: incoming actions/results while hidden, GM closure/resolution/correction, applicable/closed/expired sessions on reveal, refresh, temporary disconnection/reconnect, GM recovery, public phase/timer/seating and EN/PT-PT/FR layouts at 320/390/768/844/1440px. The offline check also verifies hidden-screen, public timer/roster and expired-session behavior after LAN server restart. Switching screens submitted zero gameplay commands. Physical multi-device and Safari/iOS checks were not performed. No database/protocol changes or production SQL. The broader player/hidden-screen and Shared Display visual redesigns, Village Chronicle and atmosphere work remain unchecked and deferred.

* [x] Make it so the skin warning only appears when receiving a character or opening the rulebook. Not when opening the app automatically.
  * Standalone deployment follow-up (2026-12-09, `visual/player-interface-polish-rulebook`): live verification found the different Vite build root left the absolute skin-artwork glob empty. The source-relative glob now resolves the existing checked-in artwork in both builds. Expanded Pages artifact checks verify seasonal notice/dismissal, active seasonal artwork and Miller's Hollow artwork; all 19 skin regressions, typechecks, lint, production/rulebook/offline builds, the prepared-LAN warning browser check and the 251-image inventory pass. No image bytes changed. This corrects the standalone gap in the initial slice's verification; the requirement is restored to complete after these checks.
  * Verified (2026-12-09, `visual/player-interface-polish`, based on merged PR #9 / `6657b8d`): ordinary skin selectors no longer mount the seasonal notice. It appears on the private received-character screen after room/language recovery, and at modal or standalone rulebook entry. The modal uses the same notice inline inside its focus scope, with an accessible dismissal, rather than a portal behind the dialog. Existing seasonal conditions, EN/PT-PT/FR copy and session-scoped dismissal remain; hiding immediately removes the character notice, and hidden refresh remains public. All 39 affected component tests, typechecks, browser/Node lint and production/offline/rulebook builds pass. Prepared-LAN warning checks cover launch/waiting, receipt, both rulebook entries, dismissal/refresh and interrupted/completed 1.8-second holds in all three languages; phone warning/modal renders were inspected. The existing comprehensive LAN hidden-screen regression and standalone Pages browser check pass (the first Pages attempt had a transient unchanged lore-popover timeout; repeat passed). No gameplay, transport, persistence, preference system, dependencies or artwork changes. Hosted transaction suites were not rerun because their contracts are unchanged; physical devices and Safari/iOS were not tested. Broader player atmosphere and Shared Display work remains deferred.

* [x] Distinguish the three existing player interface contexts according to their purposes.
  * **Character page:** Keep the character card, personal information and action controls clear and comparatively sober. Apply phase-dependent styling primarily to the surrounding page background while preserving the readability of the character information box.
  * **Action modals:** Prioritise functional interaction, clear instructions, target selection and confirmation. Keep modal styling stable and avoid unnecessary decorative effects or animations.
  * **Hidden screen:** Develop this into a mobile counterpart of the Shared Display, with the public seating circle, timer, Village Chronicle, phase atmosphere and appropriate ambient effects.
  * Allow vertical scrolling on player devices; do not force all public information into a single viewport at the expense of readability.
  * [x] Keep the hidden screen free of private character information, character-specific notifications and other private indicators so players can freely show it to one another.
  * Preserve the existing separation between public and private information and the ordinary screen-switching flow.
* [x] Reduce accidental character reveals when leaving the hidden screen.
  * Require a short press-and-hold of approximately 1.5–2 seconds on the reveal character control before switching to the private character page.
  * Provide continuous visual feedback during the hold, such as a progress ring or filling button and a slight enlargement of the control.
  * Cancel and reset progress if the hold is interrupted before completion; do not reveal private information prematurely.
  * Support touchscreen and pointer interaction and ensure ordinary scrolling does not accidentally reveal the character.
  * Keep switching into the hidden screen immediate and avoid unnecessary friction.
  * Treat this as accidental-disclosure prevention, not an authentication or security boundary.

### Dynamic Phase Atmosphere

Slice C completion (2026-12-12, `visual/public-phase-atmosphere`, based on merged PR #17 / `acd1fad`): Shared Display and hidden phones now share static moonlight/stars, a warm horizon and dusk scenery; phone decoration is softer. Atmosphere reads only the existing public phase projections. GM backgrounds, roster, effect colours and script tints remain stable; existing phase indicators/timers consume the shared accents. Forced colours remove scenery and use system colours; reduced motion switches instantly. All 111 focused player/script/timer-panel/glow tests, strict typechecks, final lint, production/prepared-LAN builds and the 251-image inventory pass. Actual Chromium matrices pass independently on prepared LAN and isolated current-baseline local Supabase: all phases, EN/PT-PT/FR, two private cards, public/hidden screens at 320/390/768/1440px plus 1920px TV, live transitions, refresh, missed-event reconnect, stable GM palette, private-action boundaries and opaque controls. Final LAN checks cover measured label contrast, forced colours, reduced motion and server restart. Existing GM status/script and comprehensive hidden-screen browser regressions pass, including painted glow colours, poison tint, corrections, death/return, private information, interrupted holds, sync and zero phone gameplay commands on disclosure. Public/phone and visible GM indicator captures were inspected under `.build/verification/phase-atmosphere`. A/B were independently merged and verified on both Cloudflare sites before their successor branches. The four base Dynamic Phase Atmosphere requirements and the shared ambient-presentation requirement are now checked; the broader Shared Display composition, Village Chronicle, timer redesign and player-context overhaul remain unchecked. Physical devices, physical TVs and Safari/iOS need owner validation. Unchanged SQL/transaction suites and the full gameplay campaign were not rerun. No new transport, persistence, dependencies, artwork or production SQL; the pre-existing Supabase integration migration-history failure was compared with PR #15 and left untouched.

Slice B progress (2026-12-12, `visual/player-phase-atmosphere`, based on merged PR #16 / `4d18051`): the private character page now uses its recovered public room phase for the surrounding background and phase panel. Character artwork/card colours remain stable; direct, shared embedded and phone action panels are fully opaque. Existing recovery tests now assert atmosphere after rejoin, stale events and lobby reset. All 62 focused component/player tests pass (including 32 phone-action checks rerun after its opacity change), with final typechecks, lint and production/prepared-LAN builds. Full real Chromium matrices pass independently on prepared offline LAN and isolated current-baseline local Supabase: live phase changes, retained card DOM/palette, two cards, EN/PT-PT/FR at 320/390/768/1440px, refresh, missed-event reconnect, usable target selection, opaque action panels, immediate hiding and interrupted/completed 1.8s holds. Settled phone/desktop/action captures were inspected under `.build/verification/phase-atmosphere/{lan,hosted}`. The harness first checks an interrupted press before a completed hold because its initial raster frame can exceed the existing 250ms cancellation threshold; no disclosure logic changed. Public-screen atmosphere remains pending C; broader overhaul requirements remain unchecked. Physical devices/Safari were not tested. No gameplay, database, synchronization, dependencies or artwork changes.

Slice A progress (2026-12-12, `visual/phase-atmosphere-foundation`, based on PR #15 / `cc92152`): added the reusable `PhaseAtmosphere` shell and scoped Night/Day/Tribunal CSS vocabulary. Callers provide their existing public phase; no new state, subscriptions, gameplay or storage behavior. Decorative layers crossfade for 320ms, are hidden from assistive technology and ignore pointer input; reduced motion switches instantly. Existing card, modal, effect and status tokens remain stable. The focused component test, strict typechecks, browser/Node lint and production build pass. Actual Chromium renders pass at 320/768/1440px for all phases, including stable functional cards, no horizontal overflow, reduced motion and zero external requests; phone and desktop captures were inspected under `.build/verification/phase-atmosphere/foundation`. Builds/typechecks use pinned Node 26.13.1; the browser harness uses system Node 22 after the pinned runner timed out creating Chromium tabs. Screen integration and recovery checks follow in B/C, so the full mechanism and atmosphere requirements remain unchecked. Physical devices and Safari/iOS were not tested. No dependencies, artwork, SQL or production data changes.

* [x] Introduce phase-dependent atmospheric presentation for the player interfaces and Shared Display.
  * Preserve the application's existing dark fantasy aesthetic throughout the game.
  * Avoid switching to a conventional bright white light theme during the day.
  * Establish visually distinct atmospheres for the main gameplay phases:
    * **Night:** Dark, cool, mysterious and close to the existing application theme.
    * **Day:** Warmer, somewhat brighter and calmer while retaining the dark aesthetic.
    * **Tribunal:** Ominous, tense and reminiscent of twilight or the end of the day.
  * Use appropriate combinations of colours, backgrounds, gradients, accents and existing interface elements.
  * Preserve the structure, readability and functionality of the underlying interfaces.
  * The atmospheric presentation must not make player actions harder to understand or perform.
  * Apply the atmosphere primarily to the character page background, with stable functional action modals.
  * Give the hidden screen most of the immersive features of the Shared Display, adapted to mobile layout and performance.

* [x] Keep the GM interface primarily stable and practical throughout the different phases.
  * Allow the existing phase indicator and timer to reflect the full atmospheric variations.
  * Avoid changing the entire GM gameplay interface according to the current atmosphere.
  * Preserve consistent gameplay effect colours and status presentation regardless of the current phase.

* [x] Introduce smooth atmospheric transitions where technically appropriate.
  * Prefer short, natural colour fades rather than abrupt changes where they improve the experience.
  * Avoid distracting, sluggish or visibly awkward transitions.
  * Ensure that transitions do not interfere with gameplay controls, timer accuracy or phase changes.
  * Prefer a clean instantaneous transition over a poorly implemented animation.

* [x] Establish a simple, extensible atmospheric presentation mechanism.
  * Allow future public gameplay events to modify the atmosphere without requiring a redesign of the phase theme system.
  * Keep atmosphere separate from authoritative gameplay mechanics.
  * Do not introduce unnecessary weather simulation or a complex visual effects engine.
  * Atmospheric changes must only depend on information that has already become public to the relevant audience.
  * Never allow the atmosphere to reveal hidden deaths, character actions or other secret information before the Narrator has announced them.
  * Ensure that reconnecting devices recover the correct current atmosphere.
  * Preserve the possibility of incorporating dedicated artist-created background artwork in the future, particularly for the Shared Display.
  * Dedicated phase artwork is not currently required.

### Shared Display and Player Hidden Screen Overhaul

* [x] Transform the Shared Display into an atmospheric public presentation of the ongoing game rather than simply displaying the player circle and timer.
  * Retain the seating circle and other existing useful public gameplay information.
  * Establish a coherent visual identity appropriate for a medieval or dark fantasy village.
  * Consider the presentation of a village square, town noticeboard, village chronicle or clocktower.
  * Give Codex creative freedom to explore suitable layouts and visual treatments using the existing application aesthetic.
  * Ensure that the display remains readable from a distance, including when displayed on a television.
  * Adapt the layout appropriately to different screen sizes and orientations.
  * Avoid overcrowding the display with information that is not useful to the players.
  * Adapt the same public presentation to the player hidden screen, using vertical scrolling and responsive layout where appropriate.
  * Share public event projection, timer presentation and atmospheric mechanisms between the two interfaces rather than maintaining divergent implementations.

Public seating (2026-12-18) — Larger names and initials on spacious displays, wrapping public labels and measured spacing for dense ovals. The rendered 25-player case exposed overlapping names at the top. After correction, 40 focused tests and the full EN/PT/FR LAN seating matrix passed, including sparse and full circles, 320–1440px layouts, a 1920px display capture and real touch insertion. Chronicle integration is verified below. Physical TV review remains open.

* [x] Improve the visual presentation of the Shared Display timer.
  * Make the timer a prominent and atmospheric element of the display.
  * Explore a village clock or clocktower-inspired presentation rather than treating the timer exclusively as a numerical countdown.
  * Consider gradients, progress indicators and changing accents as the remaining time decreases.
  * Make the timer more visually impactful during the Tribunal to reinforce the tension and urgency of the phase.
  * Consider increasing its visual prominence or size during the Tribunal.
  * Ensure that the remaining time remains immediately understandable.
  * Preserve the existing authoritative timer behaviour, synchronisation, pause and recovery mechanisms.
  * Visual effects must not introduce timer drift or additional unnecessary network traffic.

Clock (2026-12-17) — Shared Display and hidden phones share the final-minute dial. Focused projection and player tests and prepared LAN browser checks passed in EN/PT/FR from 320 to 1920px, including reconnect and restart. No timer transport changes. The full village composition and Chronicle remain open.

* [x] Introduce a public village news board or chronicle alongside the player circle.
  * Consider a newspaper, parchment, town noticeboard or similar thematic presentation.
  * Display a curated summary of relevant recent public gameplay events, such as:
    * Deaths announced following the previous night.
    * Deaths publicly announced during the day.
    * Recent public executions.
    * Travellers joining or leaving the village.
    * Other meaningful public events where appropriate.
    * Appropriate public Narrator announcements, including Fraud and Secret Lover announcements, in Village Chronicles gossip.
  * Organise information clearly by relevance, recency or gameplay phase.
  * Avoid displaying an unfiltered chronological dump of the entire game log.
  * Ensure that older information does not accumulate indefinitely and overwhelm the presentation.
  * Initially show roughly six to eight entries from the current and previous cycle as display guidelines, not authoritative event-retention limits. Preserve event history needed for correction and recovery.
  * Use authoritative public gameplay events rather than inferring secret information from private GM state.
  * Only display information once it has legitimately become public.
  * Ensure that corrected or reverted events are reflected appropriately without exposing private correction details.
  * Preserve the existing separate GM-controlled shared game log functionality.
  * Make the same curated public chronicle available on the player hidden screen, with a mobile-friendly layout.

Chronicle verified (2026-12-18) — Shared Display and hidden phones pair the village clock and public seating with a parchment board. The GM publishes and retracts deaths, executions and anonymous Fraud or Secret Lover gossip. Placement and exile add Traveller notices. The eight-entry view uses this and the previous cycle, independently of checkpoint history and the shared log. Prepared LAN and disposable local Supabase verified execution privacy, publication, retraction, poison correction, offline recovery and Traveller arrival and departure. LAN also covered server restart. Rendered layouts covered EN/PT-PT/FR from 320 to 1920px. Physical TV and device playtests remain open.

Chronicle prerequisite (2026-12-17) — Tribunal checkmarks now follow the announcement and affected player within each cycle. Prepared LAN verified Fraud confirmation, reload and poison correction without transferring confirmation to Medium. Public publication and recovery were subsequently verified above.

* [x] Give the Shared Display the strongest atmospheric presentation, with most of its whimsical features also available on the player hidden screen and restrained styling on the character page.
  * Explore tasteful ambient visual elements appropriate to each phase, such as:
    * Twinkling stars or moonlit elements during the night.
    * A rising sun, warmer light or brighter accents during the day.
    * A setting sun, darkening sky or increasingly ominous atmosphere during the Tribunal.
  * Consider using existing Lucide icons, SVG elements, CSS and other lightweight visual mechanisms.
  * Introduce additional visual assets or dependencies only where genuinely justified.
  * Allow the display to feel like a living representation of the village rather than a static gameplay dashboard.
  * Keep ambient animations subordinate to the actual gameplay information.
  * Avoid distracting movement, excessive effects or unnecessary performance costs.
  * Preserve full functionality in offline LAN mode without relying on external visual resources.

### Atmospheric Modifiers

* [x] After the base phase atmosphere and Shared Display overhaul have been implemented and verified, introduce additional atmospheric modifiers based on public gameplay events.
  * Explore brighter, warmer and more peaceful mornings when no deaths have been announced.
  * Explore darker, more sombre or ominous mornings following announced deaths.
  * Consider stronger atmospheric variations following particularly deadly nights.
  * During the Tribunal, progressively amplify the tense or ominous atmosphere as more players are publicly executed by the village during that Tribunal.
  * Reset or transition the relevant modifiers appropriately when entering the next gameplay phase or cycle.
  * Give the Shared Display the strongest atmospheric responses, retain immersive modifiers on the player hidden screen, and keep the character page background variations comparatively restrained.
  * Allow the GM phase indicator and timer to reflect these variations without changing the rest of the GM interface.
  * Determine appropriate visual intensity and thresholds through actual visual testing.
  * Use only publicly available, authoritative gameplay events.
  * Ensure that corrected public events and reconnecting devices are handled consistently.
  * Keep the system extensible for future ideas, including weather, bloodied surroundings or dedicated artist-created atmospheric artwork.
  * Do not require additional artwork or implement every possible atmospheric variation during this initial overhaul.

Public atmosphere (2026-12-19) — Published current-cycle deaths cool the morning sky and published Tribunal executions deepen the dusk in three steps. Both local transports verified a private execution leaves the public screens untouched, publication and reload apply the accent, and withdrawal clears it. LAN also passed restart, forced colours and reduced motion. Browser comparisons used zero through three losses with stable card styling. Physical screens remain for playtesting.

### Victory and Game Conclusion Presentation

* [x] Review and improve the functional presentation of game conclusions independently of the final victory artwork.
  * Ensure that all supported victory conditions are presented correctly.
  * Individual player devices should clearly indicate whether that particular player won or lost.
  * Player devices should display the winning objective and the player's personal result, without introducing an additional list revealing every winning player's name and character.
  * The GM and Shared Display should present the winning objective rather than an individual win or loss message.
  * Account for supported objectives, manual victory decisions, Tie and other legitimate conclusion scenarios.
  * Ensure that victory presentations remain open until manually dismissed.
  * Do not introduce an automatic dismissal timeout.
  * Preserve the ability to review and conclude the game appropriately.
  * Functional corrections may be implemented before the dedicated victory artwork becomes available.

Functional conclusions (2026-12-17) — GM and display now show the objective, phones show the personal result privately, and Tie includes only selected objective labels. All outcome labels checked in EN/PT/FR. Prepared LAN browser checks covered automatic victory, manual Tie, dismissal and reload. Dedicated banners are absent, so the artwork-led redesign remains open.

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

### Analog Mode Visual Overhaul

* [x] Visually overhaul the analog character generation mode once the main application visual language and relevant shared presentation mechanisms have been established.
  * Treat analog mode as a legitimate alternative way of playing the game rather than an incidental character generation utility.
  * Preserve its purpose of assisting games played without connected player devices or the application's digital gameplay management.
  * Bring its visual presentation into alignment with the redesigned application and its existing dark fantasy aesthetic.
  * Review the complete analog workflow, including game configuration, character selection, balanced roster generation, generated results and the analog night script.
  * Reuse the visual improvements established for the corresponding digital GM interfaces wherever applicable.
  * Share CSS, theme tokens, components, buttons, icons, selection controls, character presentation and script styling rather than maintaining unnecessarily divergent implementations.
  * Reuse relevant character generation and configuration controls introduced during the overhaul, including preferred character selection and reroll functionality where applicable.
  * Adapt shared components to the specific needs of analog gameplay without introducing irrelevant digital gameplay controls, connected player management or room lifecycle functionality.
  * Preserve the distinction between analog script instructions and dynamically resolved digital gameplay instructions.
  * Ensure that the analog interface remains practical when used by a Narrator on a phone, tablet or desktop.
  * Preserve original character artwork, skins, translations and existing character generation rules.
  * Perform the visual overhaul towards the end of the initiative, once most relevant shared components and visual conventions have been implemented.
  * Verify the complete analog workflow through actual browser interaction in English, European Portuguese and French.
  * Avoid introducing a separate visual system or duplicating functionality that already exists elsewhere in the application.

Analog presentation (2026-12-17) — shared mode selector and preferences, editable cards with message previews, direct script navigation and distinct completion/lock controls. Prepared LAN browser checks covered EN/PT/FR at phone, tablet, landscape and desktop sizes, all three nights, manual editing, copy payloads and regeneration. Analog keeps its existing Generate again flow. Digital assignment Reroll remains undecided.

### Overall Visual and Usability Verification

Integrated LAN check (2026-12-17) — The end-to-end campaign now verifies that an already-hidden phone keeps its personal outcome private through an interrupted hold and shows it after a deliberate reveal. The prepared LAN run passed, including independent phones, Traveller placement, private actions, restart, timers, failed approval retry and death corrections. Physical checks remain open.

* [ ] Perform an overall visual review of the complete application after the individual improvements have been implemented.
  * Phone approval review (2026-12-20, after #39). The seasonal receipt appears inline below the toolbar and stays off daytime targeting screens. Prepared LAN Chromium verified the 320px request, GM approval, pending message and resolution. Restored the Traveller drag regression by checking the insertion marker after drag start. Reviewed the failed-write message and identical retry, and confirmed the skin receipt, dismissal and rulebook in EN/PT-PT/FR. Both production sites served #37, #38 and #39. Keep the overall review open for hardware, pinch zoom and the artwork-dependent conclusion review.
  * Dialog review (2026-12-20, after #38). Inspected the log, manual victory and rulebook at phone and landscape sizes. Log rows now wrap participant names, roles, status badges and action details. The final circle follows the dialog width. LAN Chromium passed the 20-character log case at 320/390/844/1440px and final-circle selection at 320px, GM recovery and confirmation, contextual touch and the responsive suite. All 46 focused checks, lint, types and both builds passed. Physical interaction and the full visual review remain open.
  * Phase and private action review (2026-12-20, after #37). Night section headings and the Tribunal execution threshold use the readable phase accent. Seasonal character notices no longer cover a private action or information reveal. Verified 107 focused tests, lint, types, production and LAN builds, GM controls and phase layouts in EN/PT-PT/FR, private action bounds at 320/390/844px, hidden phone and Shared Display privacy, interrupted reveals, recovery and seasonal dismissal. Remaining work includes narrow dialogs, transient feedback and physical devices.
  * Responsive seating (2026-12-20). The circle and seat centres now follow the available width during resize, before the next layout measurement. The 390px Chromium regression checks the first frame and taps both the focused roster trigger and Kill submenu without refreshing. The original displacement is fixed. Physical touch and zoom remain open.
  * Review the home screen, room creation, waiting room, GM gameplay interface, player interfaces, Shared Display, rulebook and game conclusion screens.
  * Identify awkward alignments, overlaps, inconsistent spacing, visual hierarchy problems, unclear interactions and other noticeable presentation issues.
  * Check that pages and their main content are appropriately centred and that text remains within its intended containers.
  * Resolve responsive and translation-related layout problems case by case, choosing appropriate text sizing, wrapping, container dimensions or spacing while preserving readability and visual hierarchy. Avoid blanket font-size reductions or rigid fixes that create problems in other languages or screen sizes.
  * Review the character page, action modals and hidden screen separately, including interrupted reveal holds and the public-only nature of the hidden screen.
  * Review the application at representative desktop, tablet and phone sizes, including relevant landscape layouts.
  * Verify actual touchscreen interactions, particularly seating rearrangement, contextual menus and important gameplay controls.
  * Check that English, European Portuguese and French text remains appropriately presented without unnecessary clipping or overflow.
  * Review loading, waiting, pending, submitted, confirmed, resolved and error states where applicable.
  * Verify that important information remains readable and recognisable during actual gameplay.
  * Focus on meaningful visual and usability improvements rather than exhaustive pixel-perfect adjustments.
  * Preserve the existing character skin system and artwork.
  * Character skins only change character artwork; exhaustive visual verification of every individual skin pack is not required.
  * Incorporate straightforward accessibility improvements where they arise naturally from the implementation.
  * A dedicated accessibility compliance audit or exhaustive accessibility testing is not part of the scope.

Responsive review (2026-12-19, based on `0e19512`) — Player names wrap below the toolbar, including a 20-character unbroken name. Increased contrast for secondary controls, credits and waiting instructions. Prepared LAN Chromium passed GM lobby and night control bounds and script layout at 320, 390, 768, 844 and 1440px in EN/PT-PT/FR, touch seating, hidden-screen interruptions and recovery, home, Join, rulebook and conclusion flows. Standalone rulebook checks passed. Remaining review includes Tribunal, narrow dialogs, pending and error states, and physical touch and pinch zoom. Overall review remains open.
  * Verify that visual improvements do not introduce gameplay regressions, unintended information disclosures or unnecessary performance and network costs.

### Implementation and Delivery Guidelines

* [x] Perform a visual and usability audit and establish an implementation plan before beginning the overhaul.
  * Phase 0 progress (2026-12-08, baseline `cc54888`): browser audit completed across desktop, tablet and phone layouts, including EN/PT/FR, seating, gameplay, player actions, hidden screen, Shared Display and rulebook. Offline LAN build, LAN/recovery browser smoke, touch smoke and standalone rulebook build/browser checks passed. Confirmed GM horizontal overflow, overlapping script controls, initial rulebook navigation scrolling off-screen and private actions pre-empting the hidden screen. Initial delivery plan approved; responsive foundations implemented and verified in the first slice (container-aware circles, wrapping controls/rosters, non-overlapping script actions, bounded dialogs and wrapping action labels). The broader visual/responsive and seating entries remain partial and unchecked. Hidden-screen private-action interruption is an early, separate functional privacy correction with stronger verification. The owner subsequently confirmed creation-based cleanup across all statuses and full-roster rerolls.
  * Use the completed gameplay implementation as the baseline.
  * Reuse suitable existing visual components and presentation mechanisms.
  * Identify shared visual foundations before independently redesigning multiple screens.
  * Implement coherent, independently verifiable improvements rather than attempting to redesign the entire application simultaneously.
  * Separate functional room-lifecycle changes, character generation and assignment features, and development preview behaviour from presentation-only work.
  * Implement the base phase atmosphere before additional atmospheric modifiers.
  * Defer artwork-dependent victory presentation until the corresponding artwork is available.
  * Allow unrelated improvements to proceed while artwork-dependent tasks remain pending.

* [ ] Support incremental delivery of the visual improvements.
  * Unlike the gameplay overhaul, the visual overhaul may be implemented and delivered progressively over several weeks while ordinary games continue to be played.
  * Keep each completed implementation slice functional and independently tested.
  * Do not require the entire visual overhaul to be completed before usable improvements can be delivered.
  * Avoid leaving partially implemented shared presentation mechanisms that introduce inconsistent behaviour.
  * Functional changes affecting room identity, persistence or active gameplay state require appropriate verification. Assume development, merges, releases and deployments happen between games unless the owner explicitly states otherwise; do not request routine no-active-game confirmation. Complete expressly requested visual review, then proceed with authorized delivery once verification passes. If the owner indicates a game is active, defer changes affecting the running application. Do not add deployment-during-gameplay mechanisms; repository protection and production SQL restrictions remain unchanged.
  * Do not assume that a visual change is harmless merely because it does not intentionally alter gameplay mechanics.
  * Preserve the existing hosted and fully offline LAN functionality.

* [x] Update relevant internal documentation once the visual conventions and implementation mechanisms have been established and verified.
  * Document enduring visual conventions, including alignment indicators, gameplay effect presentation, status icon ordering, atmospheric presentation and public information boundaries.
  * Update AGENTS.md with relevant permanent development guidance where appropriate.
  * Keep detailed implementation-specific information in suitable internal documentation rather than unnecessarily expanding AGENTS.md.
  * Preserve creative flexibility for future artwork, atmospheric improvements and additional gameplay features.
  * Document the owner-maintained character eligibility arrays and ensure future implementations consume their current contents without duplicating or independently redefining them.
  * Documented the shared conventions and distinct eligibility sources in AGENTS.md and docs/development.md. Verified the source references, 45 focused tests and 251 display images. Pending feature integrations retain their own checks.
  
## Future Plans

* [ ]

## Human Playtest Notes

Add playtest notes below. Do not delete old notes until the issue is clearly fixed and tested again.

* Date: 20.06.2026
  * App version: Still in the Lovable app
  * Player count: 14
  * Language: PT
  * What went well:
  * What broke or felt confusing:
    * Players did not always see the timer on their screens.
    * Some players who initially joined through the iPhone Camera app could not reconnect after disconnecting. The Camera app sometimes did not open the link in the default browser, so the reconnecting session did not have access to the original persistent `localStorage` data.
  * Follow-up items:
    * Verify that timer updates reliably reach every connected player.
    * Make player reconnection less dependent on browser-specific `localStorage`.
    * Consider a recoverable player token, reconnect code, or another method that works when the join link opens in a different browser context.

* Date:

  * App version:
  * Player count:
  * Language:
  * What went well:
  * What broke or felt confusing:
  * Follow-up items:
