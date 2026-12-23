# Interface campaign — 2026-12-23

Boundary A restores all four existing clothing tags and Clean clothes in the GM
context picker. Corrections commit through the existing checkpoint command and
use the observation baseline/cleaning receipts. Effect-specific cleaning preserves
unrelated clothes, while later independent causes can dirty clothes again. Clothing
remains an observation in log snapshots rather than creating duplicate power events.

Secret Mode now displays a highlighted crossed-eye control while active. Visibility
remains local to each GM screen; this does not modify the shared game or checkpoint.
Faction-choice logs keep the existing icon and localized faction name without using
the internal objective ID as a misleading character subtitle. Actual character
participants keep their role labels.

Verification: 63 focused tests passed, followed by 41 source-effect/objective tests
including two additional faction-log cases. TypeScript and standard ESLint passed.
Lint configuration now excludes temporary `.worktrees/**` checkouts while retaining
all project source coverage. Prepared LAN built successfully. Real Chromium passed the new
`gm-interface.smoke.mjs` against both prepared offline LAN and disposable local
Supabase (`LOCAL_SUPABASE_WORKDIR=.build/s1db`), covering two GM screens, independent
clothing tags, remote correction, refresh and cleaning. No storage protocol or SQL
change was required. Physical devices were not tested.

All approved interface and phase-theme boundaries are implemented; physical-device
validation and the artwork-gated victory redesign remain pending.

Boundary B: blue compact script uses occupy a dedicated area beside the independently aligned completion control. Completed poisoned Group Hunt text now crosses out and restores on uncheck; all three translations omit parentheses and render role tokens through the standard parser. 74 script tests, TypeScript and standard lint passed. Shared analog/rulebook scripts do not use this poisoned digital-only alternate call. No mechanics or checkpoint fields changed.

Boundary C: the shared minimise context now covers scheduled GM phone sessions (generic role actions, Group Hunt, Priest, Monkey, Fox, Investigator, Washerwoman, Gypsy and Gambler), existing day mirrors and direct information reveals. Modal components remain mounted with their selections; reopening is tied to the current session/result identity, so remote closure and phase invalidation remove obsolete restore controls. Nice Kid uses blue positive styling and GM Group Hunt says Kill Manually in EN/PT/FR without changing confirmation or approval commands. All 63 modal-family tests and TypeScript/lint passed. Two-GM Chromium checks on prepared LAN and disposable Supabase verified minimise/restore with an unsubmitted selection, remote close and refresh. No physical-device tests performed.

Boundary D: a shared player action renderer supports embedded private actions and an isolated pending-action modal over the hidden public screen. Eligibility excludes completed/closed/result-only sessions and ally reveals; role visibility never changes during the override. Local dismissal sends no command, and explicit Hide Role still hides immediately. The hold is 500ms and sits above Village Chronicles. Player action headers omit the decorative corner icon while keeping map/result artwork. All 1,251 integrated tests passed, including 165 focused disclosure/player/phone tests. Prepared-LAN and disposable-Supabase Chromium passed mouse/touch/keyboard interruption, hidden action opening and refresh, dismissal, one explicit submission/one applied receipt, GM correction, missed closure, reconnect, phase expiry, public updates and LAN restart. TypeScript/lint passed. Physical devices remain untested.

Boundary E: inspected baseline and revised rendered GM, character, hidden-phone and independent Room Display screens. Night now uses charcoal with a cool pearl accent, Day muted parchment warmth, and Tribunal burgundy twilight. Replaced the partially obscured sun with horizon haze. The normal Tribunal dial follows its shared phase accent; its larger size and separate urgent-red state remain. Gameplay/status colours and opaque card/modal surfaces are unchanged.

Rendered acceptance passed Default and Miller's Hollow in EN/PT/FR at 320/390/768/1440px plus 1920px displays, all three phases, refresh and LAN restart. Final Default captures include the unified clock. Chromium also passed actual blue multi-charge script controls and aligned completion boxes at 320/1440px, public-event modifier strengths, reduced motion, forced colours, contrast, and hosted phase/action/reconnect checks against disposable Supabase. Screenshots were inspected locally under .build/verification/phase-atmosphere.

Final verification: all 1,251 tests passed in 106 files; TypeScript, standard lint, all 305 asset pairs, hosted build, prepared LAN, standalone rulebook build/browser and disposable hosted checkpoint transaction tests passed. No production SQL, original-artwork changes, new dependencies or physical-device checks. Both slices' implementation entries are checked; physical playtests and the artwork-gated victory redesign remain pending.

Skills: React guidance kept session ownership outside presentation components. Modern Web Guidance accessibility/color guidance informed named native controls, retained modal focus behavior, contrast checks and forced-colour fallbacks. Existing Radix shells and established HSL tokens remain in use.
