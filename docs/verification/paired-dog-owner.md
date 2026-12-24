# Paired Dog/owner interactions

Delivery B follows merged PR #64 (`38d4230`), whose original baseline was latest
main `2599e39`. There is no database/RPC change or production SQL.

## Authority and presentation

The existing phone-session map holds separate receipts, participants, command
sequences, results and source allocations. Related independent actions authorize
in one checkpoint transaction before either phone is notified. Each completion
uses the existing command/revision/deduplication boundary. A slow/disconnected
phone leaves the other usable. Remote correction withdraws only its receipt;
reopening creates a new identity while a completed counterpart remains the same
receipt. Phase changes remove obsolete sessions and their restore controls.

One GM workspace/focus boundary contains the existing role-specific modal
content. Named panels are side by side at wide landscape sizes, stacked at
portrait/phone sizes, with independent selection, minimization, restore and
close controls. Local session-keyed drafts survive refresh but never authorize
an interaction or become player information. Actual saved results supersede
drafts. Both hidden-role phones retain private action access.

The script retains individual concise lines, completion/use controls, poison
indications and Lucide Phone controls in a compact enclosing box. Intervening
copies retain their original visible and mechanical order; Grave Robber
settlement still uses the existing ordered resolver. Standalone copied calls,
shared actions, timing, targeting and source-specific power rules remain owned
by their established implementations.

Contextual Santa/Monkey target actions now resolve through one durable command
instead of an asynchronous open followed immediately by confirm. Failed writes
retain the same resolved receipt and retry identity. Dedicated phone/result
components share the same explicit session routing.

## Authorized asset removal

The nine removed originals were Dog-labelled duplicates of existing canonical
status artwork, distinguished by the Dog overlay: `adoptive_dad_dog`,
`caught_dog`, `devil_advocate_used_dog`, `dug_up_dog`, `enemy_dog`, `idol_dog`,
`vote_accused_dog`, `vote_accused_last_tribunal_dog`, `webbed_dog`. Their nine
generated WebP copies were also removed. Original art was visually inspected
before removal; code/reference review covered status registries, source/action
ownership, skins, rulebook and inventory. Logical Dog effect identities remain
where they carry mechanical/source meaning, with canonical artwork aliases.
Dog character cards, skins and the distinct Mime artwork remain.

The deterministic optimizer changed no remaining display image. Inventory
comparison against `38d4230` confirms the source and display hashes of all 297
remaining entries are identical and the removed set is exactly those nine
icons. `assets:check` verifies all remaining files.

## Verification

`paired-dog-owner.smoke.mjs` passes against prepared offline LAN and disposable
local Supabase (`--hosted`, `LOCAL_SUPABASE_WORKDIR=.build/s1db`). It uses actual
independent Edge contexts for GM A, GM B, Dog and owner. Setup only assigns
deterministic roles; owner choice and subsequent actions use normal UI paths.

The campaign verifies simultaneous independent hidden-phone modals, both GM
panels, independent unsubmitted drafts, minimization/restore and refresh,
either player responding first, either phone disconnecting and recovering,
pending GM refresh, remote GM completion/correction, preserved other-source
effects, duplicate taps, new IDs after correction, retained completed receipts
and phase expiry without stale restoration. It checks panel bounds and layout
in EN/PT/FR at 1440×1000 and 390×844, plus the second GM at 800×1100.

The `--washer` variant also passes on both transports: paired dedicated
Washerwoman modals, one phone and one independent GM completing separate
sources, delivered zero values matching both authoritative receipts and logs,
remote closure and refresh. Hidden phones retain their established behavior:
pending actions interrupt the public screen; resolved private information needs
the normal hold-to-reveal gesture. No broader disclosure behavior was added.

Actual screenshots were inspected: paired desktop and portrait panels, French
phone-width panels, Portuguese grouped script, hidden Dog/owner actions, and
both Washerwoman zero/Clean Clothes result panels.
Captures are ignored artifacts under
`.build/verification/paired-dog-owner/{lan,hosted}`. UI waits track authoritative
interaction IDs and the existing Radix exit animation, avoiding stale-render
assertions.

The character-corrections LAN and hosted campaigns pass through the new workspace. The
focused historical `character-expansion.smoke.mjs --santa-sync` passes after its
obsolete player list-disclosure assertions were corrected. Rulebook build and
browser checks pass in all languages. The disposable checkpoint SQL suite
passes atomic writes, revisions and retry contracts. The final integrated
milestone passes 1,287 tests in 108 files, strict type checks and browser/Node
lint. Hosted production, prepared offline LAN and rulebook builds pass.

Physical multi-device, Safari/iOS and real phone sleep checks were not performed.
Unrelated owner Illusion-icon edits in the shared workspace are excluded from
this delivery. React guidance kept local drafts separate from authoritative
mechanics; Supabase guidance retained the existing storage contract. Modern Web
Guidance shaped one focus boundary and stable layout order (accessibility:
"Match ARIA implementations to actual behavior"; css-layout: "Don't use
`grid-auto-flow: dense` on interactive content.").
