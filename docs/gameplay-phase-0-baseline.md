# Gameplay foundation baseline — 1 December 2026

Implementation authorized by the owner's request to begin Phases 0 and 1 of the [implementation plan](gameplay-implementation-plan.md). Decisions D01–D22 and the approved copy rules in that plan govern this inventory. This is a scenario inventory and preservation contract, not a claim that all 69 character lifecycles have passed verification.

## Shared scenario contract

Every row below expands into these dimensions; exceptions are recorded in the row and the [original character evidence](gameplay-audit.md#character-by-character-findings):

- **Source/targets/timing:** use the actual acting player and applicable power, not a singleton role lookup. Exercise the stated legal target and excluded/self/Ghost/red-X targets as relevant. Follow `nightScript.ts` and the digital `phoneActions.ts` contract; physical consent and votes stay GM-adjudicated. Do not replace analogue narration with automation.
- **Normal/poison:** run both conditions, including applicable earlier poison for Hunter/Soldier. D10 preserves the full redirected Vintner power, D11 preserves powers described as unaffected by poison, D16 preserves the family-wide Brothers gate. Information is wrong when poisoned, with Drunkard inversion and applicable illusion precedence.
- **Uses/lifetime:** spend the actual source's use once, including a prevented attack where the power spends a use. Repeat, skip a night, change source power, refresh and retry. Do not erase an independent source. The row's duration is a scenario to verify, not a claim that current expiry is correct.
- **Death/return:** red-X still participates at night; permanent death is distinct. Test legitimate revival separately from erroneous-death correction. Revival retains relationships/objective/alignment and legitimate delayed consequences, restores applicable uses/burned powers; a correction reconciles only causally dependent consequences. These requirements remain pending in Phases 2–4.
- **Copy eligibility:** only legally available Actor, Dog, Mime, Collector, Drunkard or Grave Robber acquisition scenarios apply. Do not infer universal eligibility. Actor needs a dead idol; Mime retains its script position/limited-use exception; Dog retains an independent guiding line; Collector acts independently as Collector. Approved Cupid/Brother/Dog/Evil Cupid/Wild Child acquisition rules remain as stated in the plan. Repeated same-role Travellers use separate actual players.
- **Objective:** one effective objective under D19–D20. Baseline card teams come from `rolePresentation.ts`, not the mechanical power's team. Explicit changes, the sole couple, specific supported objectives and optional supporter survival take precedence. Poison alone never changes eligibility. Preserve Tie.
- **Visibility:** GM sees mechanics; only intended phone recipients receive private results. Traveller cards are public and factions private. Shared log starts closed and opens at GM discretion; player log is ordinarily post-game. Reconnect/sleep/room changes must preserve that scope.
- **Correction:** identify the current night-start-through-next-night-start cycle. Direct reversions must preserve unrelated causes, uses, random choices, observations and logs. Older mistakes use ordinary GM corrections. Source-specific attack reversion/replay is Phase 2, not implemented by Phase 1's immutable operation receipts.

## Decision-linked regression groups

| Case | Decisions | Concrete acceptance scenarios / phase |
| --- | --- | --- |
| F01 Identity/recovery | D01, D09, D21 | Same source acts twice: distinct actions; lost reply retries identical command/action/random target; refresh restores source/result/log IDs. Day and Tribunal retain cycle; next night replaces it. Phase 1. |
| F02 Protection/attacks | D02, D03, D18 | Non-one-time shield precedes one-time; two independent attacks; undo shield-consuming attack then reconcile later attacks; couple/Servant/Gambler suicide protection. Phase 2. |
| F03 Death/return | D08, D09, D12, D17 | Angel approved by day returns at next night; Hunter/Soldier prior poison; Knight poisoned execution redirects; legitimate revival retains Tetanus and restores burned power. Phases 2–3. |
| F04 Poison | D10, D11, D16 | Gypsy moves two sources; Vintner's redirected poison plus immunity expires correctly; poisoned Evil Cupid acts; one poisoned Brother disables rescue. Phase 3. |
| F05 Information | D04, D14, D15, D22 | Mixed illusion/poison per card; Housemaid nearest poison and no illusion; Raven only Evil illusion; repeated reveal stable; false result excludes truth. Phase 5. |
| F06 Objectives | D03, D05, D06, D07, D19, D20 | Sole couple; copies' independent arrows; Harlot supports identified characters; lone Lover cannot win; optional supporters; all permanently dead is Tie. Phase 4. |
| F07 Event observations | D13, D21 | Bunny sees group-hunt/copied Witch attempts, not individual White Wolf/Vintner; source-specific clothes/activity/catches; repeated Travellers don't overwrite one another. Phases 2–5. |

Potential findings remain hypotheses until their full paths are tested: P01 original/copied information (F05); P02 pack suppression/poison (F02/F04); P03 clothing/alerts after transfer/save (F07); P04 acquisitions/shared histories (F01/F05/F06); P05 failed/uncertain transactions (F01); P06 recipient/reconnect changes (F05/visibility contract); P07 timing/manual lifecycle (F03/F07). The owner decisions supersede the older Brothers, Housemaid and Angel questions. No new gameplay decision is required for the Phase 1 receipt slice.

## Inventory: all 69 playable roles

Each `S-<role>` row includes the shared death/return, legal-copy, effective-objective, visibility and correction scenarios above. The power/target/timing column records the individual scenario; the final column highlights uses, duration and interactions requiring distinct coverage. Read the audit's corresponding normal/poison row alongside it. Rulebook-only extra cards are excluded.

| Scenario / role | Power, legal target and timing; normal/poison comparison | Uses, lifetime and distinct lifecycle scenario |
| --- | --- | --- |
| S-e01 Werewolf | Pack consensus chooses hunt victim at night; poisoned pack attempts without assassination. | Each hunt independent of individual wolf attacks; second-hunt distinct source kind. |
| S-e02 Evil Witch | Source chooses night poison target, including self; poisoned Witch's attack immunity tested. | One source's active target; two sources on A, remove one, retain poison. |
| S-e03 Shaman | Choose pending victim; poison fails save. | Two saves; save all prior successful attacks, preserve attempts and Tetanus; later attack can kill. |
| S-e04 Fortune Teller | Next night reveal prior permanent victims; poisoned false identities, per-card illusion priority. | Durable per-receiver result; role exchange/death-time information and intentional replacement. |
| S-v01 Little Girl | End-night successful killers; poison supplies wrong source information. | All successful unsaved sources, no prevented/saved kills; independent hunt/White Wolf/Hunter. |
| S-v02 Bear Tamer | Living nearest neighbors; poison reverses ordinary signal. | Applicable illusion confuses first; red-X neighbor remains eligible; copied source condition. |
| S-v03 Raven Tamer | Living Evil count; poison must give wrong count. | D15 only an Evil illusion confuses; same durable count on resend. |
| S-v28 Swan Tamer | Passive adjacent Evil pair count around living circle; poisoned wrong count. | No selected-group mechanic; applicable illusion confuses before poison. |
| S-v04 Fox Tamer | Select living three-seat group; poisoned inverse result; illusion confusion. | First-night exception, later exhaustion; revive exhausted original/copy; stable result. |
| S-v05 Bunny Tamer | Self/living-neighbor signal; poisoned inverse signal. | Group hunt and acting-as-Witch attempts only; save/prevention retain observation. |
| S-v26 Monkey Tamer | Select card including self/Ghost; poisoned wrong in-play identity. | Night-two exhaustion; revive exhausted copy; preserve approved result; illusion priority. |
| S-v06 Puppeteer | Apparent pack participant; poisoned cannot participate. | No real Werewolf objective; suppressed pack and clothing scenarios. |
| S-v07 Rusted Knight | Actual death selects closest actual Werewolf; poisoned death/execution redirects. | Delayed Tetanus survives legitimate revival, not erroneous-death correction; converted wolf eligibility. |
| S-v08 Hunter | Following-night retaliation after permanent death; poison evaluated in pre-applier order. | Separate causal death/retaliation; Little Red execution trigger; pending red-X target case in Phase 2. |
| S-v08b Little Red | Wolf attack protection while Hunter is not permanently dead; poison removes applicable protection. | Hunter red-X retains protection; permanent death removes it; execution exception separately scoped. |
| S-v09 Captain | Night Soldier appointment; poisoned redirect; former Soldier death action before new appointment. | Source-specific Soldier history and causal retaliation; prior poison preserved. |
| S-v27 Colossus | Wolf victim retaliates against eligible actor tonight; poisoned other eligible target. | One retaliation per relevant lifecycle; failed redirect/use and death correction support. |
| S-v10 Paranoid | Day assassination of another eligible living player; poisoned different eligible target. | Two charges. Phase 1 migrates original inputs; prevented attack spends use; no alternate target spends none. |
| S-v11 Village Elder | Night target receives vote marker; poison changes voting effect. | Following Tribunal; same target and changing poison branch; no digital vote capture. |
| S-v12 Gypsy | Selected living trio detects poison; transfer actual chosen poisoned target's sources. | Transfer all active sources, retain each origin expiry; binary poison; copied independent action. |
| S-v13 Judge | Physical Tribunal cancellation; poisoned cancellation ineffective. | Two manual uses/once-day adjudication; legitimate revival reset pending Phase 3. |
| S-v14 Accuser | Physical forced execution; poisoned request ineffective. | Two manual uses/once-day adjudication; revival and correction cannot restore unrelated use. |
| S-v15 Pyromaniac | Acquittal mark, next-night house fire; poisoned wrong house. | Permanent burn persists after source death/copy loss; revival restores power; proper attack immunity. |
| S-v16 Sleepwalker | Early night host visit; applicable prior poison redirects. | Temporary host/source identity; blood propagation and correction preserve independent stains. |
| S-v17 Saviour | Night full-immunity target, self allowed; poison redirects to wrong player. | Preserve night-only rule; expire original/Collector/copy protection at dawn without clearing another source. |
| S-v18 Angel | Approve a permanent Ghost by day; poisoned wrong eligible Ghost. | Two uses; queue until next night, retry/refresh completes once. Do not reuse Archangel timing. |
| S-v19 Prophet | Late night mark preserves eligible Ghost power following day/night; poison fails. | Temporary source mark; correct phone/reveal eligibility after permanent death. |
| S-v20 Housemaid | Nearest poison distance in living seat order; poisoned distance always wrong. | No illusion interaction; independent copied conditions and durable result. |
| S-v21 Lamplighter | Random living finite-power card and uses; poison falsifies usage. | Stable chosen card/usage; independent store; illusion priority; applicable Traveller powers. |
| S-v29 Private Investigator | Three neighboring living seats and performed actions; poison wrong count. | Event-derived activity; applicable illusion confuses; correction removes only own contribution. |
| S-v22 Boy | Physical nominations, following-night wolf answers; poisoned inverse ordinary answer. | Per-source accusation history; illusion first; no repeated target beyond source's rule. |
| S-v23 Spider Tamer | Initial web/free death replacement/day move; poison false caught roles. | Once-game paid day move; per-source catches/history; preserve free replacement and correct illusion. |
| S-v24 Vintner | Night optional combined poison/immunity; poisoned redirects both. | Repeat/skip same target; origin-specific expiry; Gypsy transfer preserves poison lifetime. |
| S-v25 Priest | GM approves another living/Ghost confessor; poisoned cannot wake. | Confession cleans clothes; healthy illusion card preserved; reciprocal physical reveal remains GM-led. |
| S-m01 Big Bad Wolf | Pack plus limited disguise; pack poison distinct from disguise conditions. | Two disguise uses; expiry and overlaps; Little Red nomination context for execution exception. |
| S-m02 Werewolf Seer | Select pending hunt victim to save/reveal; poisoned information case. | Per-night use; source-specific save; illusion priority; resend same result. |
| S-m03 Vampire Wolf | Convert pending hunt victim; poisoned use blocked. | Once-game conversion, own keep-power choice per target; reset target uses; retain on revival. |
| S-m04 Ankou | No hunt; executed Ghost's physical voting benefit. | Poison has no effect (D11); retain/correct actual execution cause. |
| S-m05 Evil Cupid | Choose Enemy relationship, later replacement after actual death. | Poison has no effect (D11); Enemy one-time protection and copied inherited relationship. |
| S-m06 (Were)wolf Tamer | Real pack participation but hidden information alignment. | Pack poison applies; real objective stays distinct from apparent/detectable identity. |
| S-m07 Mother | Initial/replacement curse and free move; poisoned cannot curse. | Source-specific temporary suppression, accusation correction, copied use and overlapping sources. |
| S-m08 Werewolf Cub | Permanent night/day death enables following-night second hunt. | Causal death identity; resurrection versus corrected death; separate second hunt target. |
| S-s01 Cupid | Sole pair setup and both-member protection; poison prevents protection. | Two arrows per independent source; dawn expiry; copied Cupid inherits existing pair and phone information. |
| S-s02 White Werewolf | Pack and every-third-night individual assassination; poisoned optional second victim. | Independent attacks; actual wolf identity versus sole-wolf eligibility; Solo objective survives poison. |
| S-as01b Secret Lover | Night discovery of sole couple; poison fails replacement. | Cupid identity shield; inherited existing pair; Harlot supports identified Secret Lover/partner. |
| S-f01 Thief | Second-night physical faction choice, recurring vote revocation; poison prevents revocation. | Night boundary expiry; per-source marker retained with another valid source. |
| S-f02 Spy | Second-night faction choice; unseen non-public card each night; poison absent-role answer. | Per-source seen history, stable result; illusion priority; resend doesn't advance history. |
| S-a01 Drunkard | Hidden information replacement; ordinary misinformation, poison restores truth. | Inversion and nested copies; retain assigned replacement/result through refresh. |
| S-a02 Wolf-Dog | Second-night owner or wolf fallback; own action while owner is awake. | Own guiding line/state; follows owner's objective even after death; no new Cupid couple. |
| S-a03 Mime | Random applicable copy at Mime position; poison acts through copied power. | No spending ordinary copied limited uses; resend never reacquires/resets; own temporary expiry. |
| S-a04 Actor | Living idol selection; only inherits after permanent death and at intended next-night point. | Two idol changes; prior effects survive valid access loss; inherit Enemy/parent and sole Cupid couple. |
| S-a05 Grave Robber | Mark pending victim without learning card; poison blocks. | Exchange roles on actual death; dead former victim revives as Grave Robber; retain dependent objectives. |
| S-a06 Illusionist | Night target, including self; poisoned action fails. | Multiple originating players; applicable information per item; source expiry/correction. |
| S-a07 Washerwoman | Living target/three-seat choice, four clothing properties; poison wrong combination. | Stable result; independent attack/visit/cleaning/burn contributions and source-specific correction. |
| S-l01 Townsfolk | No power; ordinary village objective. | Still affected by death, poison, relationships, conversion and objectives; no invented charge. |
| S-l02 Wild Child | Second-night parent, transformation after parent's actual death; poisoned conversion scenario. | Actor inherits parent; copy state and permanent transformation preserved beyond poison expiry. |
| S-l03 Sisters | Introduction and physical revenge faction; poisoned Evil original transforms. | Permanent legitimate conversion never undone by poison removal; copy scenarios kept case-specific. |
| S-l04 Brothers | Dawn family rescue when enough survive; any poisoned Brother disables all rescue. | Copied Brother joins family; red-X/permanent distinction; D16 gate preserved. |
| S-l05 Astronomer | Permanent night/day death affects following night's pack; poison at death suppresses trigger. | Delayed causal trigger retained through legitimate revival, removed on erroneous-death correction. |
| S-l06 Servant | Save pending other victim then self-sacrifice; poison fails. | Separate successful save/prevented suicide; applicable immunity; Lover reconciliation. |
| S-t01 Lawyer | Physical Tribunal power and secret Traveller faction. | Once-game per actual player; poisoned opposite result; no voting subsystem. |
| S-t02 Gambler | Optional group including Ghost cards, role guess; poisoned cannot wake. | Wrong guess suicide with applicable immunity; illusion can satisfy guess; first-night case remains P07. |
| S-t03 Gunslinger | After physical voting, GM-selected target; poison redirects to other eligible target. | Once-game per actual Traveller; charge/attempt/protection/log/correction together. |
| S-t04 Devil's Advocate | Per-night target; poison changes execution protection into execution instruction. | Cannot repeat target per source; distinguish narrated nomination outcome; copied histories independent. |
| S-t05 Collector | Day latest-death copy until following night end; copied poisoned behavior. | Once-game activation distinct from fresh copied charges; copy Dog inherits owner or chooses early-night owner; repeated Collectors independent. |
| S-t06 Bureaucrat | Physical anonymous Tribunal request; poisoned ineffective instruction. | Two per-player uses; revival and action correction; no digital anonymous ballot. |
| S-t07 Gangster | Before Tribunal, neighboring target with physical other-neighbor consent. | Once/day adjudication; poisoned other neighbor; preserve actual source/attempt/immunity. |
| S-t08 Harlot | Once-game living target; poisoned changes self instead. | Follow the particular objective; optional survival; never a second White Wolf/Secret Lover power. |
| S-t09 Archangel | Select role; random matching Ghost or failure; poisoned any Ghost. | Two uses per player, independent copies; same resolved randomness on retry; distinct from Angel queue. |

## Preservation evidence

Baseline rerun: **32 files / 405 tests passed**, Node **26.13.1**, npm **11.20.0**. The selection is the two commands in the audit's verification section. Sandboxed startup hit `spawn EPERM`; rerun outside that subprocess restriction passed. No gameplay edits preceded this baseline.

| Preserve | Evidence and limits |
| --- | --- |
| Drunkard inversion | `drunkard.test.ts`, `NightScript.test.tsx` original and acquired information cases. |
| Little Red ignores Hunter red-X | `phoneActions.test.ts`/`NightScript.test.tsx` participation and `GMRoom.applyPlayerStatusChange` permanent-Hunter check. Direct complete protection path remains a Phase 2 characterization target. |
| Knight revival retains Tetanus | Source trace: `applyPlayerStatusChange` only clears the Knight's link on revival; no Tetanus removal. Full dependent correction regression belongs to Phase 2. |
| Gypsy transfers all sources | Source trace: `applyDragAction` reassigns every poison source targeting the selected victim, with Mime metadata handling. `phoneActions.test.ts` protects private trio selection; full multi-source lifecycle remains Phase 3. |
| Grave Robber exchanges roles | Source trace: permanent-death branch swaps both assignments/roster patches. `gmCheckpointClient` and LAN contract tests cover atomic two-player role patches, not the complete role mechanic. Phase 2 lifecycle regression pending. |
| Mime position, Dog independent line/no new pair, Collector as Collector | `NightScript.test.tsx`, `dogWolf.test.ts`, `actor.test.ts` preserve dedicated acquisition/placement paths. |
| Lone Lover cannot win; poison alone doesn't change victory | `victory.test.ts` plus unchanged `victory.ts` input contract. Objective/supporter changes remain Phase 4. |
| Shared log GM-opened; correct phone recipients | Prepared LAN browser smoke covers closed/open log, room isolation and private reveal recipient separation. Physical sharing/sleep/network playtests not performed. |
| Repeated day approval does not duplicate | Independent LAN/Postgres queue/checkpoint contracts, `playerActions.test.ts`, checkpoint client/hook tests; browser failure/retry and refresh strengthened for original Paranoid in Phase 1. |

No untouched mechanics were rewritten just to add characterization tests. Source-only evidence above is explicitly not promoted to executed behavior coverage.

## New-game checkpoint and operation contract

- Wire format is **v3**. Require `state.gameplay` with cycle ID/night, monotonic action order, original power references and immutable resolved-operation receipts. Both backend boundaries validate the new fields; frontend decoding also requires the rest of GM state. v1/v2 saves are explicitly incompatible; no adapters, file deletion or active-game migration.
- Power references carry player, mechanical role, provenance, acquisition ID and life ID. The migrated accessor uses the existing `paranoidCharges`; no second charge store. Changing the original role retires its active reference, preserving old receipt references; permanent-dead-to-alive changes life identity without implementing Phase 3 use reset.
- Actions carry their own ID independently of the checkpoint command ID, cycle/order, source, selected/resolved targets, resolved random choice, use before/after, dependency/log references, request ID when applicable, and result ID/revision/initial outcome. Receipts describe the original resolution, not a current attack ledger; current statuses/kill sources remain authoritative until Phase 2 migration.
- `useGMGameState.planChanges` stages the operation; `useGMCheckpoint.execute` saves checkpoint, queue decision, use and related roster/phase patches before publishing state/notifications. `commitGMCheckpoint` keeps the same resolved command through retries and reconciles lost replies. A confirmed failed migrated intent retains its command/plan in memory for an identical retry and cannot be overtaken by another intent. Refresh of committed state reads the durable checkpoint. Uncertain/stale writers block and recover through the existing reload path.
- The single Paranoid action log and newly added effect rows carry `actionId` and commit with the action. The state-diff observer is suppressed only for these already recorded transitions. Log retention is independent of receipt retention; next night retires current-cycle receipts, not the game log. No full historical event store.
- The dated free-tier audit was consulted: no polling, new subscriptions or new gameplay tables were added. Existing 240 ms incidental save batching and event-driven command writes remain; action/log/charge commit together rather than requiring a later log save. No current quota assumptions or 50-phone capacity claim are made.

## Chosen slice and explicit boundary

Original Paranoid drag/script input and accepted day-request input share one original-power operation. Copy paths remain separate; no copy eligibility/lifecycle, attack replay, dependent-death correction, objective or information rules were changed. All other attack producers, copied Paranoid powers, six cached phone information modes and broadcast-only information paths remain identified in the implementation plan's migration table and Phases 2–5.

The removed superseded writer is the original Paranoid charge increment in `GMRoom.applyDragAction`'s general role branch; that branch now accepts only independent copies/Mime. `finishParanoidAction` is the original operation's charge/receipt/log writer, and `applyPlayerStatusChange` remains its sole attack/status authority. The diff observer no longer duplicates this operation's status/effect log rows. Manual usage boxes and legitimate reset operations are intentional independent adjustments, not action application or reversion. General attack/death consolidation and Revert controls are **not complete** and are not claimed here.
