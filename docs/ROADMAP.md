# Roadmap

This file is intentionally human-owned. Codex can add items, reorganize items, or add notes, but only the human owner should remove items after real playtests or direct confirmation. Only human should add things to "Human Tests to Do", "Other changes Outside of the Repo" and "Future Plans".

Codex maintains implementation progress during development: tick an implementation entry only when its full requirement and subordinate clauses are implemented and verified. Leave partial or blocked work unchecked with a concise progress/pending note and evidence. Physical playtests and owner-controlled validation remain unchecked until confirmed by the owner. Revise affected requirements when the owner approves superseding decisions, synchronize the gameplay audit and implementation plan, and reopen completed entries when they no longer meet the agreed requirement. Report these tracking changes at each implementation handoff; proposed alternatives do not change the agreed requirements.

## Human Tests to Do

* [ ] Touch screen compatibility
* [ ] Find out what "Clear previous rooms" button does.
* [ ] Check if the disappearing timer fix worked

## Decisions

* [ ]

## Critical Fixes

* [ ]

## Fixes

* [ ]

## Balance Changes

* [x] Prevent every character from copying Traveller roles.
  * The Actor and Dog cannot select Travellers as copy targets; all other copying characters and indirect/nested copies must also exclude Traveller roles.
  * The Grave Robber may still exchange roles with a Traveller: this is a real role exchange, not a copy.
  * Implemented in [Phase 4B](gameplay-implementation-plan.md#4b-single-couple-and-copied-cupid-support), including selection, acquisition and regression coverage. Phase 4A's earlier copied-Traveller tests describe the previous rules and have been replaced with prohibited-copy and eligible-source coverage.
* [x] Travellers cannot be executed
* [x] Traveller's exile overides all types of the immunity
* [x] When randomly assigning roles, the evil team should never have more than a third (rounded up) of the players, since they already get one confirmed kill per night, plus can use social skills to kill again during the day. A White Werewolf in this case is not considered an evil being, even if considered an werewolf, because his existance also threatens the werewolves. Since Flexible characters are hard to balance, since it's player decision based, let's say we can add one Flexible above this limit. Traveller alignement should also be possible to be changed by the GM at the moment the Traveller originally joins, just in case the game is very unbalanced and in that case the GM doesn't want the Traveller siding with an overly winning team

## Additions

* [ ]

## Phase 8 — Physical Playtest Regression Closure

Owner-approved [requirements and implementation order](gameplay-phase-8.md), 4 December 2026. Supersedes conflicting historical completion notes; preserves all owner playtest notes. Physical acceptance remains separate.

* [x] Slice 1: Tribunal finalization, day-origin Tetanus timing, immediate Actor acquisition and Angel queued-return projection, including independent sources, corrections, recovery and hosted/offline verification.
  * [Focused handoff and actual checks](gameplay-phase-8.md#slice-1-implementation-handoff--4-december-2026): 841 tests, continuous ordinary-control LAN/hosted games, independent contracts and recovery browsers passed. Physical acceptance remains unchecked; stop before Slice 2.
* [x] Slice 2: selective alignment, conditional Clothes/Alert/night activity, repeated logging, protection feedback and authoritative usage controls.
  * [Focused handoff and actual checks](gameplay-phase-8.md#slice-2-implementation-handoff--4-december-2026): 852 tests; continuous ordinary-control LAN/hosted games; original/copied protection, observation, retry/recovery and log stability; independent hosted contracts, builds and simulated touch passed. Physical acceptance remains unchecked; stop before Slice 3.
* [x] Slice 3: complete action/session correction, current-action information reconciliation and removal of Replace this information.
  * [Focused handoff and actual checks](gameplay-phase-8.md#slice-3-implementation-handoff--5-december-2026): 884 tests; independent continuous ordinary-control LAN/hosted games, failed identical correction retry, private refresh/new attempts, offline recovery/information browsers, hosted contracts and builds passed. Hosted requires the additive atomic action-sync transaction migration before frontend rollout. Physical acceptance remains unchecked; stop before Slice 4.
* [x] Slice 4: shared victory existence/fulfillment/priority, preserving distinct objectives and supporters.
  * [Focused handoff and actual checks](gameplay-phase-8.md#slice-4-implementation-handoff--5-december-2026): 906 tests; independent continuous ordinary-control LAN/hosted games; red-X/permanent-death, failed identical Tribunal retry, declined-suggestion refresh/correction/reconsideration, shared display and personal conclusion recovery; identified living/dead supporters verified. No new migration; Slice 3's hosted prerequisite remains. Physical/balance acceptance remains unchecked; stop before Slice 5.
* [x] Slice 5: stable contextual apply/Revert slots, adjacent submenus, compact icons/labels, drag scrolling, Traveller/Gambler modal layout and interface emoji removal.
  * [Focused handoff and actual checks](gameplay-phase-8.md#slice-5-implementation-handoff--6-december-2026): 919 tests; independent continuous prepared-LAN/local-hosted games, stable submenu geometry, real script mouse/touch scrolling, source/allocation and objective Revert slots, private modal expansion/coverage and touch Gambler card/Confirm selection passed. Contextual/copy/support/recovery browsers, both app builds and rulebook/touch checks passed. No new migration; Slice 3's prerequisite remains. Physical acceptance stays unchecked; stop before Slice 6/integrated closure and the visual overhaul.
* [x] Slice 6: integrated automated regression closure through ordinary controls, independent prepared-LAN/hosted verification and a focused physical handoff.
  * [Focused handoff and actual checks](gameplay-phase-8.md#slice-6-implementation-handoff--6-december-2026): 919 tests; extended continuous games passed independently in prepared LAN/local hosted mode through three nights with seventeen player contexts, original/day Angel and copied queues, late acquired observer/private correction, repeated durable updates and log stability. Prior control/drag/conclusion sequences, independent SQL contracts, LAN/hosted recovery and touch checks passed. No new migration; Slice 3's prerequisite remains. Physical acceptance and broad audits stay unchecked. Stop at Slice 6; the separate visual overhaul remains unstarted.
* [ ] Physical acceptance for every reported regression in hosted and fully offline LAN, including outstanding ordinary Angel/Clothes/log/drag sequences.

## Phase 8B — Second Physical Playtest Regression Closure

Owner-requested focused follow-up, 6 December 2026. Preserve the completed Phase 8 mechanics and separate physical acceptance; the visual overhaul remains unstarted. [Investigation, implementation and verification handoff](gameplay-phase-8.md#phase-8b--second-physical-playtest-regression-closure).

* [x] Flexible alignment: mechanically neutral Thief/Spy before their legitimate choice; matching objective, overline, indicators, artwork and private projection after selection; refresh/checkpoint recovery and character-specific copied-power exceptions.
* [x] Contextual alignment: restore night-two Good/Evil controls and applicable Sister conversion/correction, retaining actual source identity and eligibility independent of neutral presentation.
* [x] Established actions: shared visible names and existing artwork throughout the contextual catalogue and named logs; concise Action – Character labels, necessary source disambiguation, stable Apply/Revert slots and the approved revert arrow. Record the convention in AGENTS.
* [x] Pointer preview: natural cursor anchoring before/during scrolling, actual browser geometry and pointer-aligned drops; retain wheel/trackpad scrolling, touchscreen behavior, cancellation and payload identity.
* [x] Log snapshots: reuse conditional original/acquired Clothes/Alert/activity visibility at action time, retain underlying observations and historical snapshots, and create no independent observation log rows.
* [x] Prevented actions: preserve named attack identity, existing artwork, EN/PT/FR terminology, outcome and protection explanation across success/prevention/save/override/correction and original/acquired powers.
* [x] Cupid usage: consistent visible dimensions, spacing and alignment in script/list/circle, with shared usage styling and coarse-pointer targets; retain independent grants, consumption and correction.
* [x] Gambler: include self and eligible Travellers in player/character selection on GM and phone, retain other restrictions, safe correct self-guess, incorrect results and current-action correction. Independently verify the extended ordinary-control browser in prepared LAN and disposable local hosted mode.

Progress, 6 December 2026: all eight focused implementation entries are verified. The full suite passed 930 tests; TypeScript, lint, hosted/prepared-LAN builds and all 242 assets passed. The extended nineteen-player continuous game passed independently in prepared LAN and disposable local hosted mode, with copied-Cupid geometry/touch targets, contextual controls, LAN recovery, hosted contracts/timer/phase and touch browsers also passing. See the linked handoff for demonstrated cases, draft failures and remaining limits. No new migration or gameplay ruling; all physical/balance items and owner notes remain unchanged. No existing requirement or checkbox was removed or reopened.

## Phase 8C — Further Physical Playtest Corrections

Owner-requested focused follow-up, 6–7 December 2026. The owner confirms successful physical retesting of Phase 8B; the new reports below have separate acceptance. Preserve all existing playtest notes. The visual overhaul remains unstarted. [Investigation and handoff](gameplay-phase-8c.md).

* [x] Gambler room lockup: establish the reported hosted failure's cause; independently verify repeated legitimate Traveller/Gambler opening/use/closing/reopening, unrelated commands, failed/uncertain writes and recovery on hosted and prepared LAN.
  * Confirmed cause: a legal four-player group produced a 241-character completion identity against the 200-character checkpoint limit independently on unchanged hosted source and prepared LAN. Local rejection retained the failed intent and blocked other commands without reaching the database. Shared bounded session identity fixes that reproduced failure; final ordinary-control regressions pass independently in both modes, including failed/lost replies and unrelated commands. No errors suppressed or atomic commands bypassed; physical confirmation of the owner's reported sequence remains separate.
* [x] Realtime delivery: inspect the installed API, replace unjoined send-only fallback with explicit HTTP, retain joined WebSocket delivery and reconnect recovery, and independently verify both modes without the warning.
* [x] Semantic contextual groups: killings, poison, protection, relationships, power blockers, clothing, votes and Spider; original/copied equivalents together, unrelated effects standalone, stable Apply/Revert and source identities; preserve floating geometry and mouse/keyboard/touch behavior.
* [x] Spied-on logging: fresh legitimate Spy power use only; retain passive history and status without projection/refresh/reconciliation rows, independent copies and source correction.
* [x] Scheduled modal authority: GM script opening/closing, no standalone/floating or player reopen controls; restore active authorized sessions without a new use, preserve correction/deduplication and independent daytime abilities.
* [x] Automated closure: full tests, typecheck, lint, hosted/prepared-LAN builds, affected ordinary-control/geometry/recovery browsers and independent transaction contracts; record actual results and outstanding physical acceptance.

Progress, 7 December 2026: all six focused implementation entries are verified. The full suite passed 948 tests in 84 files; app/Node typecheck, lint, hosted/prepared-LAN builds, 242 assets and independent checkpoint/player-action/timer contracts passed. Focused built-hosted/LAN regressions and the nineteen-player continuous game passed independently in both modes; affected recovery, contextual, information, relationship, objective, return, source-effect, hosted timer/phase and touch browsers also passed. The focused regressions emitted zero Realtime fallback warnings and bounded cached reopen/close to two checkpoint writes. The owner confirms all previous saves were deleted; no compatibility paths/tests for those saves are retained. The future diagnostic requirement below is unimplemented and unchecked. Physical/balance acceptance remains separate; existing owner notes remain. No SQL migration, dependency upgrade, production SQL, deployment, release, commit, push or merge was performed.

## Gameplay Fixes

Progress, 4 December 2026 ? hosted upgrade checks now require table DML for application caller roles only. Optional service-role maintenance privileges remain unchanged. Added a disposable production-ACL fixture; production and physical acceptance remain untouched.

Progress, 4 December 2026 — hosted database handoff: the [manual upgrade review and SQL pack](hosted-gameplay-upgrade.md) traces the pre-Phase-0 baseline through all four gameplay-overhaul migrations and the final Phase 7 application contracts. It provides read-only inspection, one consolidated upgrade transaction and read-only verification, with database-before-frontend deployment ordering. Six historical database states and the existing checkpoint/timer/player-action SQL suites passed locally; preservation and failed-transaction rollback were checked. Production SQL application, deployment and physical acceptance remain owner-controlled and not performed. No gameplay requirement or completion checkbox changed.

### Death, Attacks and Immunities

* [x] Support multiple independent attack sources against the same character during the same night, instead of retaining only one cause of death and one attacker.
  * Distinguish between an attempted attack, a successful attack, an attack prevented by immunity, an attack subsequently saved by another power, and an attack reverted by the GM.
  * Distinguish the collective Werewolf hunt from individual Werewolf powers, including the White Werewolf's individual assassination.
  * Multiple successful attacks against the same character should all contribute to their red-X status.
  * Reverting one successful attack should not remove the red-X if another successful attack remains.
  * The Little Girl should receive information about every successful killer, rather than only the last recorded killer.
  * If the Werewolves, Hunter and White Werewolf successfully attack the same character, the Little Girl should be able to see all three distinct sources.
  * Unsuccessful attacks should not appear as successful killers to the Little Girl.

* [x] Ensure that attacks prevented by immunity are still recorded as attempted attacks.
  * These attacks should remain relevant to characters such as the Bunny Tamer and Washerwoman, according to their respective rules.
  * The game log should correctly distinguish attempted, prevented and successful attacks.
  * Prevented attacks should not apply red-X or appear as successful kills to the Little Girl.

* [x] Verify the interaction between multiple attacks and one-time immunity.
  * The first applicable attack consumes the one-time immunity.
  * A subsequent attack can successfully kill the character, including an attack from the same character.
  * Reverting the attack that consumed the immunity should restore the immunity and reconcile any subsequent affected attacks.

* [x] Ensure that the Shaman removes the current red-X and saves the character from all successful attacks applied up to that moment.
  * Previous attack attempts remain recorded for characters whose powers depend on targeting or attempted attacks.
  * Saved attacks should no longer count as successful kills for the Little Girl.
  * A subsequent attack after the Shaman's intervention can apply a new red-X.
  * The Shaman does not remove Tetanus itself.

* [x] Verify that overlapping immunities are resolved according to their applicable conditions and durations.
  * An immunity should only protect against the types of attack covered by that immunity.
  * Verify whether one-time immunity is unnecessarily consumed when another applicable immunity already prevents the attack.
  * Verify interactions between Cupid, Shaman, Enemies, Big Bad Werewolf, Little Red Riding Hood, Saviour and other immunity-granting or death-preventing characters.
  * Request clarification where the priority between overlapping protections is not already defined.

* [ ] Verify that every death-triggered power respects the distinction between red-X and permanent death.
  * Characters marked with red-X remain able to act and interact during the night according to their rules.
  * Night victims become officially dead at dawn.
  * Character powers must distinguish between tonight's victims and permanently dead characters where appropriate.
  * Little Red Riding Hood's protection depends on whether the Hunter is permanently dead, rather than whether the Hunter currently has red-X.
  * Do not change this intentional gameplay behaviour.

### Resurrection and Death Corrections

* [x] Distinguish legitimate resurrection from reverting an erroneous death.
  * Resurrection is a gameplay event and does not erase the original death or its legitimate consequences.
  * Reverting a death means the original death should never have happened.
  * Reverting a death should remove or reconcile the dependent effects caused by that specific death.
  * Verify interactions with Hunter, Rusted Knight, Cupid, Colossus, Actor, Bone Collector, Grave Robber, Fortune Teller and other death-dependent characters.

* [x] Ensure that resurrecting a permanently dead character resets all their limited-use power charges and applicable power availability.
  * Apply this consistently to original characters and applicable copied powers.
  * Reverting red-X or an erroneous death must not grant a fresh set of charges.
  * Verify characters with disabled powers, consumed charges and once-per-game abilities.

* [x] Verify that resurrected characters retain their existing alignment and objective.
  * A character turned into a Werewolf must retain their turned status after resurrection.
  * A character whose objective was changed by the Harlot must retain that objective.
  * Resurrection should not automatically restore the character's original alignment.
  * Ensure that retained powers and changed objectives remain independent where required.

* [x] Verify Rusted Knight and Tetanus interactions.
  * Closed after Phase 8 Slice 1: originating-phase timing, Tribunal finalization, legitimate return versus cause correction and independent protection/recovery coverage verified; physical acceptance remains separate.
  * Reopened for owner-approved Phase 8: physical-playtest requirements are not yet fully verified; see the Phase 8 tracking above.
  * Tetanus is an intentionally delayed death.
  * The Shaman cannot remove the Tetanus effect.
  * Legitimately resurrecting the Rusted Knight does not remove previously applied Tetanus.
  * Tetanus can be prevented from killing its victim by an applicable immunity at the moment the delayed death is resolved.
  * Reverting an erroneous Rusted Knight death should also revert the Tetanus caused by that death.
  * Ensure that reverting one death does not remove unrelated Tetanus effects.

* [x] Verify Grave Robber role exchanges and subsequent resurrection.
  * The Grave Robber and the stolen character exchange roles.
  * The original dead character becomes the dead Grave Robber.
  * Resurrecting that player therefore resurrects a Grave Robber, not their former character.
  * Preserve the existing intended role-exchange behaviour.
  * Ensure that acquired powers, charges, objectives, phone information and night-script participation remain consistent with the exchange.
  * Reopened, 3 December 2026: focused P04 reproduction found duplicated roles for competing original/Mime exchanges and Actor/Collector selections awarded to the dead original Robber. The single-exchange/return evidence remains valid; source-correct exchanges and owner-approved competition handling remain pending. See the [focused closure review](gameplay-phase-7-closure-review.md#p04--three-acquiredcopied-cases).
  * Closed again after D37 implementation: copied exchanges give the victim the exchanger's actual current role and resolve in script order against preceding exchanges. The exact Mime → Bear Tamer → Grave Robber example, Actor/Collector/Dog attribution, valid red-X actions, allocations, source/death correction and return/recovery are verified. See the [implementation handoff](gameplay-phase-7-closure-review.md#implementation-handoff).

### Poison

* [x] Ensure that poison sources are independently tracked while the poisoned condition remains binary.
  * A character is either poisoned or not poisoned.
  * Multiple poison sources must not intensify the poisoned condition or cancel each other.
  * Removing one poison source should not remove the poisoned condition if another valid source remains.
  * Track the actual source player and power instance, including copied powers.
  * Ensure that poison expiry and removal follow the rules of the originating power.
  * Do not introduce a generic Manual Poison action.

* [x] Verify Gypsy interactions with multiple poison sources.
  * When the Gypsy successfully steals poison from a character, all active poison sources affecting that character should be transferred to the Gypsy.
  * The original character should no longer be poisoned.
  * The Gypsy remains subject to a single binary poisoned condition, regardless of how many sources were transferred.
  * Verify subsequent poison expiry, source changes and GM corrections.

* [x] Verify that poisoning never directly changes victory eligibility.
  * Poison affects character powers and information according to their rules.
  * Victory conditions must continue to use the applicable objectives and alive/permanently dead states.
  * A poisoned Evil Being remains relevant to Evil victory conditions.
  * A poisoned Solo character retains their Solo objective unless another legitimate power changes it.

* [ ] Verify poison interactions involving the Evil Witch, Vintner, Gypsy, Drunkard, Sisters, Harlot, Cupid and all applicable copied powers.
  * Check normal and poisoned power behaviour.
  * Check simultaneous poison sources.
  * Check poison removal, transfer and expiry.
  * Check that previously applied permanent effects are not unintentionally reverted when poison expires.

### Information and Illusions

* [x] Ensure that Illusionist-created information takes precedence over poisoned misinformation for every applicable information character.
  * An illusion should be presented as the Illusionist where the character's rules require it, even when the receiving character is poisoned.
  * For a poisoned Fortune Teller receiving information about multiple dead characters, illusions should appear as the Illusionist, while the remaining characters should receive the appropriate randomly generated incorrect identities.
  * Resolve each individual piece of information according to its applicable illusion and poison rules, rather than replacing an entire multi-character reveal indiscriminately.
  * Verify normal and copied versions of all applicable information powers.

* [x] Audit every information character's interaction with the Illusionist.
  * Ensure that illusions influence all applicable information powers, rather than only a predefined subset of characters.
  * Adapt the interaction to the information that each character normally receives.
  * Characters receiving character identities, such as the Little Girl, Fortune Teller, Spider Tamer, Monkey Tamer and Priest, should receive the Illusionist's identity where the relevant player is an illusion and the interaction calls for it.
  * Characters receiving comparisons, relationships, counts, alignments or other indirect information should have their results affected in a manner consistent with the Illusionist's power.
  * The Swan Tamer observes the village's adjacent Evil pairs; like Raven, only an illusion on a living Evil Being causes confusion. Non-Evil and dead illusion targets do not confuse this village-wide information.
  * The Priest should see the Illusionist when a confessing player is an illusion.
  * Verify other applicable information characters, including the Werewolf Seer, Lamplighter and Spy.
  * Do not assume that every information character should receive the same type of reveal or that every illusion interaction must be implemented identically.
  * Request clarification where a character's specific illusion interaction is not already established.
  * Ensure that the Illusionist's interactions also apply to copied information powers.

* [x] Verify that reopening or resending an information reveal does not unintentionally generate a different answer for the same resolved action.
  * Closed after Phase 8 Slice 3: affected current-night results reconcile from their own inputs/condition contributions; unrelated answers and random items stay stable, ordinary expiry preserves sampled information, and source correction can repair the answer after expiry. Original/legal-copy, allocation, retry, private refresh and independent transport evidence is in the focused handoff. Previous nights are not recalculated; physical acceptance remains separate.
  * Reopened for owner-approved Phase 8: physical-playtest requirements are not yet fully verified; see the Phase 8 tracking above.
  * Preserve the result of an already resolved information action.
  * Reconcile relevant current-action corrections; remove manual information replacement. Unchanged results stay stable and current state must not rewrite previous nights.
  * Correcting or resending information should not unnecessarily consume another power charge.
  * Ensure that different characters receiving information independently receive the appropriate result for their own power and poisoned condition.

* [x] Verify Housemaid's living-seat poison distances independently of illusions.
  * Report every poisoned player's shortest distance from Housemaid's seat, counting living players only; illusions neither hide poisoned players nor block a direction.
  * Keep equal distances for distinct people; count an opposite seat once.
  * Illusions do not affect healthy or poisoned Housemaid information; poisoned information must still be wrong.

* [x] Exclude Spy from a game containing every playable character identity, preserving its absent-card poisoned information.

* [x] Verify Washerwoman interactions with multiple attacks, immunity, poison transfers, copied powers and reverted actions.
  * Clothing effects should reflect the actual events that occurred according to the Washerwoman's rules.
  * Attacks prevented by immunity should still produce the appropriate clothing information.
  * Reverting an erroneous action should remove clothing effects caused exclusively by that action.
  * Clothing effects caused by other legitimate actions should remain.

* [x] Verify that the Bunny Tamer correctly receives information about applicable attack attempts and poisoning, including attacks prevented by immunity and attacks subsequently saved by the Shaman.

* [x] Ensure that the Little Girl's information distinguishes all applicable successful kill sources.
  * Collective Werewolf hunt.
  * Individual White Werewolf assassination.
  * Hunter and other individual assassinations.
  * Other applicable causes of death.
  * Exclude prevented, saved and reverted kills.
  * Preserve the character's intended poisoned misinformation and Illusionist interactions.

## Character Interactions

### Copied Powers

* [ ] Perform a complete gameplay audit of all characters capable of copying, inheriting, acquiring or replacing another character's powers.
  * Actor.
  * Mime.
  * Dog-Wolf.
  * Bone Collector.
  * Grave Robber.
  * Drunkard, where applicable to the inherited or perceived power.
  * Any other applicable characters.
  * Verify independent power charges where appropriate, valid targets, poisoned behaviour, persistent effects, objectives, power expiry, resurrection and GM corrections.

* [x] Verify that copied powers appear in the night script according to the copying character's intended rules.
  * The Dog is not independently called to wake up and instead wakes when its owner is called.
  * The Dog must nevertheless retain its own script line, guiding the GM through the Dog's independent action while its owner is awake.
  * Distinguish between a script line instructing a character to wake up and a script line guiding an already-awake character through an independent action.
  * The Actor cannot copy a living idol, so the Actor and their copied idol should not act simultaneously.
  * The Mime's copied action replaces the Mime's own script line and remains in the Mime's original script position.
  * The Bone Collector is called as the Bone Collector and resolves the copied power independently.
  * Preserve existing intentional behaviour where it already works correctly.
  * Do not introduce a universal script-placement rule that overrides character-specific mechanics.

* [ ] Verify that independent copied powers do not accidentally share charges, targets, disabled states or information results with the original character, except where explicitly required by the character's rules.

* [ ] Verify that losing a copied power removes or retains its previously applied effects according to the rules of that power.
  * Do not automatically remove all effects simply because the copying character loses access to the power.
  * Distinguish temporary effects, persistent effects, relationships and permanent objective changes.
  * Verify Actor, Mime, Dog-Wolf and Bone Collector interactions.

* [x] Verify that resurrecting an Actor's idol correctly removes the Actor's copied power where required.
  * Previously created persistent relationships or legitimate permanent effects should remain where appropriate.
  * Reverting the idol's erroneous death should restore the state that existed before that death.

* [x] Verify Bone Collector interactions when the copied character is resurrected, the copied power expires, or the copied character's original ability had already been consumed.

* [x] Verify Vampire Werewolf conversion involving characters with copied powers.
  * Respect the chosen option concerning whether the victim retains their power.
  * Preserve the converted objective and Werewolf status through resurrection.
  * Ensure that retained copied powers remain usable according to their rules.

### Harlot

* [x] Verify that the Harlot inherits or transfers the actual current objective of the relevant character, rather than incorrectly deriving the objective solely from their original or copied power.

* [x] Verify Harlot interactions with Solo objectives.
  * When inheriting the White Werewolf's objective, the Harlot supports that specific White Werewolf as the last required survivor; only that objective's optional supporters may coexist.
  * The Harlot does not become a second independent White Werewolf.
  * The Harlot may survive alongside that White Werewolf but does not need to survive; supporters of other objectives cannot coexist with this victory.
  * When inheriting the Lovers' objective, the Harlot supports the relevant couple's victory, similarly to Cupid.
  * The Harlot does not become an additional member of the couple.
  * Preserve the identity of the specific objective being inherited where different Solo objectives exist.

* [x] Verify the poisoned Harlot's behaviour using the same objective representation and alignment-changing mechanisms as the normal Harlot.

* [x] Ensure that the GM's Turn Evil, Turn Villager and Turn Solo controls remain consistent with the Harlot's actual power.
  * Display translated objective names instead of internal character IDs.
  * Distinguish between different instances of the same Solo objective where necessary.
  * Ensure that manual objective corrections do not unintentionally change character powers.

* [x] Ensure that the Dog continuously follows its owner's current objective.
  * If the Harlot changes the owner's objective, the Dog's objective should change accordingly.
  * Support multiple subsequent objective changes.
  * Continue following applicable objective changes after the owner's death.
  * Preserve the Dog's own power behaviour independently of its objective.

## Additions

### Cupid and the Single Lover Couple

* [x] Preserve exactly one Lover couple per game.
  * Every character copying Cupid inherits the existing couple; no copied Cupid creates another pair.
  * Actor, Dog and Bone Collector use their own independent protective arrow charges for that couple.
  * Show the couple's members on each applicable Cupid player's device.
  * Preserve the couple and its objective when a character loses access to copied Cupid power.

* [x] Keep Cupid protection, Lover deaths and Secret Lover replacement consistent for the single couple.
  * Protective arrows protect both members against all attacks and protect their identities from the Secret Lover.
  * Applicable immunity can prevent dependent Lover suicide.
  * Saving or reverting a death cancels only consequences caused exclusively by that death.
  * Independent legitimate attacks and effects remain.
  * Reverting a relationship action preserves unrelated legitimate actions.

* [x] Preserve Lover relationships when a Lover is resurrected.
  * Resurrect only the selected character; retain their Lover status.
  * An already-dead partner does not immediately retrigger suicide.
  * The couple cannot win unless both members are alive.

* [x] Evaluate one effective objective per character, with Solo objectives taking priority over faction objectives and couple objectives before single-survivor objectives.
  * Cupid and other supporters may, but need not, survive with their own supported objective.
  * Harlot supports the existing couple or the specific Solo character and partner, without gaining their powers.

### Contextual GM Status Controls

* [x] Expand the existing GM character status menu to support source-specific character actions and corrections.
  * Closed after Phase 8 Slice 5: circle/list share stable source-owned apply/Revert slots, adjacent/edge-flipped/narrow submenus, concise icons/labels and direct single choices; pointer, keyboard, simulated touch, source death/access loss, copies, refresh and failed identical retry are verified. Physical acceptance remains separate.
  * Reopened for owner-approved Phase 8: physical-playtest requirements are not yet fully verified; see the Phase 8 tracking above.
  * Retain the existing compact status menu as the primary interface.
  * Status categories with multiple available actions should display an arrow indicating an expandable submenu.
  * Submenus should open through hover or click on desktop and through tapping on touchscreens.
  * If a category has only one available action, display that action directly without an unnecessary submenu.
  * Dynamically populate actions according to the characters, copied powers and applicable effects currently in play.
  * Distinguish between multiple power instances belonging to different players.
  * Keep the interface consistent across the player circle, player list and other applicable GM views.
  * Avoid displaying irrelevant character-specific actions that cannot currently occur.
  * Keep applicable Revert actions available for existing current-cycle actions, even if their originating character subsequently dies, changes role or loses access to the power.

* [x] Introduce source-specific Kill actions.
  * Kill - Manual.
  * Kill - Werewolves.
  * Kill - Hunter.
  * Kill - White Werewolf.
  * Other applicable assassination sources.
  * Include copied powers where applicable.
  * Only display relevant sources according to the current game state.
  * Kill - Manual should respect applicable immunity.
  * When relevant immunities are present, provide Kill - Manual Override to deliberately bypass immunity.

* [x] Preserve distinct Perma-Kill controls within the shared killing group.
  * Perma-Kill - Manual.
  * Perma-Kill Override when applicable immunity needs to be bypassed.
  * Keep permanent death controls separate from ordinary red-X Kill actions.
  * Do not require a submenu when only one action is available.
  * Preserve the distinction between killing, executing, exiling and permanently killing a character.
  * Phase 8C's owner-approved semantic grouping supersedes the earlier separate-category requirement. These remain separate named operations within one killing submenu; no extra nested Perma-Kill category is required.

* [x] Introduce source-specific Poison actions.
  * Evil Witch.
  * Vintner.
  * Actor.
  * Dog.
  * Mime.
  * Bone Collector.
  * Other applicable poison sources.
  * Populate the available sources dynamically according to the current living roster and applicable copied powers.
  * Only include a copying character when their currently available power can actually apply poison.
  * Do not provide Manual Poison.
  * Allow individual poison sources to be applied and reverted without removing other active poison sources.

* [x] Introduce equivalent contextual controls for immunities, relationships and other applicable character effects.
  * Identify the originating character or copied power.
  * Identify the affected target or relationship.
  * Allow the GM to correct the relevant source, target or effect.
  * Preserve unrelated effects from other characters.
  * Do not introduce generic Manual actions for character-specific effects.
  * Generic Manual actions should remain limited to the intended Kill, Perma-Kill and Resurrect controls.

* [ ] Audit the existing status menu for every character to ensure that all applicable power outcomes can be manually applied or corrected by the GM.
  * Assassinations.
  * Poisoning.
  * Immunities.
  * Relationships.
  * Objective changes.
  * Adoption and ownership.
  * Curses and delayed deaths.
  * Copied powers.
  * Voting effects.
  * Information results.
  * Other persistent or temporary effects.
  * Reuse existing controls where they already provide the required functionality.
  * Avoid adding unnecessary controls for characters whose existing interface is sufficient.
  * Contextual controls should complement the existing night script, character actions and power usage controls rather than introduce separate, inconsistent gameplay mechanisms.

### Reverting Character Actions

* [x] Allow applicable character actions to be reverted during the current game cycle.
  * Phase 8 Slice 3 completes linked effects/use/session/result/log/checkpoint correction and new-attempt eligibility. Slice 5 now closes apply-to-Revert menu placement, including submenus/manual objectives, independent receipts/allocations and refresh/retry verification. No historical rollback is introduced; physical acceptance remains separate.
  * Reopened for owner-approved Phase 8: physical-playtest requirements are not yet fully verified; see the Phase 8 tracking above.
  * Once an action has been applied, its corresponding menu option should become a Revert action.
  * For example, Kill - Werewolves becomes Revert Kill - Werewolves.
  * Reverting an action should remove the specific action and its dependent effects.
  * Preserve unrelated legitimate actions and effects.
  * Recalculate affected statuses and gameplay information where necessary.
  * Ensure that multiple actions from the same source can be distinguished where necessary, including repeated attacks against the same character.
  * Reverting one action should not unintentionally revert every action originating from the same character.
  * Reopened, 3 December 2026: P07's repeated Paranoid reproduction preserves independent attacks, restores the corrected victim and refunds only its use, but Tribunal still announces the reverted victim as dead. The affected-gameplay-information clause remains incomplete; see the [focused closure review](gameplay-phase-7-closure-review.md#p07--six-timingmanual-cases).
  * Closed again after the focused implementation: Tribunal victims derive from supported original/copied attacks. LAN and local hosted runs announce A/B, then remove only B after its own Revert while retaining A, charge/log consistency and refresh recovery; independent finalized causes remain covered by the general LAN test. See the [implementation handoff](gameplay-phase-7-closure-review.md#implementation-handoff).

* [x] Allow unsuccessful attacks to be reverted.
  * An attack prevented by immunity should still have an applicable Revert Attack action.
  * Reverting the attack should remove the attempted attack from gameplay tracking.
  * Restore any immunity consumed exclusively by that attack.
  * Reconcile subsequent affected actions where necessary.
  * Remove associated clothing effects or other dependent information caused exclusively by that attack.

* [x] Synchronise contextual actions and reversions with the existing power usage checkboxes.
  * Closed after Phase 8 Slice 2: circle Paranoid/Angel counters restored; original/copied protection boxes use source-owned grants/refunds and share script/list/context state. Script completion/expiry commits with protection, including identical failed-write retry. Independent sources, allocation, recovery and both transports verified; physical acceptance remains separate.
  * Reopened for owner-approved Phase 8: physical-playtest requirements are not yet fully verified; see the Phase 8 tracking above.
  * Applying a limited-use power should automatically consume the appropriate charge or tick the corresponding usage checkbox.
  * Reverting the action should restore the appropriate charge or untick the corresponding checkbox.
  * Do not consume or restore unrelated charges.
  * Preserve independent charge tracking for copied powers.
  * Retain the existing manual power usage checkboxes where they already work as intended.
  * Ensure that actions resolved through the normal character interface and actions applied through contextual GM controls use the same authoritative power usage state.

* [x] Synchronise action reversions with the game log.
  * Closed after Phase 8 Slice 3: shared source/selection/information/session corrections remove their own and dependent linked rows, preserve independent original/acquired actions, and update corrected information details in the existing presenter. General prepared-LAN correction/recovery and continuous LAN/hosted retry/private-result/log-stability checks passed. Legitimate return/protection logs remain; physical acceptance is separate.
  * Reopened for owner-approved Phase 8: physical-playtest requirements are not yet fully verified; see the Phase 8 tracking above.
  * Reverting an erroneous action should remove its corresponding log entry.
  * Remove dependent log entries caused exclusively by the reverted action.
  * Preserve unrelated legitimate log entries.
  * Do not record an erroneous action as a legitimate gameplay event followed by an artificial reversal.
  * Legitimate resurrection, protection and other gameplay actions should continue to be recorded normally.

* [x] Limit direct action reversions to the current game cycle.
  * Do not introduce a historical rollback system for previous cycles.
  * Older mistakes can be corrected using existing GM controls, such as Manual Kill or Resurrect, and communicated verbally to the players.
  * Preserve the distinction between correcting a previous mistake and erasing a current-cycle action that should never have occurred.
  * Use a consistent definition of the current game cycle across all character actions and GM controls.
  * Confirm the exact cycle boundary with the owner if it is not already established.

* [x] Ensure that applying and reverting character actions remains consistent with durable GM recovery.
  * Persist the information required to identify actions, their sources and dependent effects.
  * Recover the same available Revert controls after refreshing or reopening the GM room.
  * Prevent duplicate application or duplicate charge consumption.
  * Apply gameplay effects, power usage and corresponding log changes consistently through the established durable gameplay mechanisms.
  * Maintain consistent behaviour in hosted and offline LAN modes.

## Gameplay Verification

### Victory Conditions

* [ ] Audit every automatic victory condition against the current rulebook and intended character interactions.
  * Phase 8 Slice 4 verifies shared objective existence/fulfillment/priority, unfulfilled Solo objectives versus Village, identified supporters, copies/conversion/correction/recovery and ordinary-control LAN/hosted conclusions. The broad all-character interaction audit and physical/owner cases remain partial; this entry stays unchecked. See the focused handoff above.
  * Distinguish character powers from victory objectives.
  * Account for Harlot objective changes.
  * Account for Werewolf conversions.
  * Account for copied powers and their applicable objectives.
  * Preserve the sole Lover couple; copied Cupid powers inherit it with independent protective arrow charges.
  * Account for characters supporting another character's Solo objective.
  * Account for Travellers according to their rules.
  * Use permanent death rather than red-X when determining whether a character is officially dead.
  * Ensure that poison never directly changes victory eligibility.

* [x] Verify that a lone surviving Lover cannot achieve the Lovers' victory without an eligible surviving partner.
  * Preserve the sole Lover couple; copied Cupid powers inherit it with independent protective arrow charges.
  * Preserve the sole Lover couple; copied Cupid powers inherit it with independent protective arrow charges.
  * Distinguish between surviving the death of one Lover and satisfying the actual Lovers' victory condition.

* [x] Verify that a character supporting the White Werewolf's objective can achieve that objective without surviving themselves.

* [x] Verify that automatic victory suggestions are reconsidered when relevant objectives, relationships, character roles or permanent death states change.

* [x] Verify that declining an automatic victory suggestion does not permanently suppress a later valid victory after the relevant game state changes.

* [ ] Verify simultaneous final deaths and situations where no characters remain alive against the intended game-ending rules.

### Complete Character Gameplay Audit

* [ ] Audit every playable character against their current rulebook entry and intended gameplay behaviour.
  * Normal power.
  * Poisoned power.
  * Valid targets.
  * Timing and night-script placement.
  * Power usage and charges.
  * Red-X and permanent death interactions.
  * Resurrection.
  * Immunities.
  * Persistent and temporary effects.
  * Copied and acquired powers.
  * Objective and alignment changes.
  * Information received and displayed.
  * Interactions with the Illusionist where applicable.
  * Interactions with other relevant characters.
  * Available GM controls.
  * Current-cycle action reversions.
  * Game log entries.
  * Hosted and offline LAN behaviour.
  * Durable GM recovery.

* [ ] Identify concrete gameplay bugs and missing interactions discovered during the character audit.
  * Distinguish confirmed bugs from unverified scenarios.
  * Distinguish missing GM controls from intentionally unsupported actions.
  * Distinguish actual rule contradictions from intentionally vague or incomplete player-facing explanations.
  * Do not change intentional character mechanics simply because an alternative implementation appears more conventional.
  * Do not assume that an interaction is unintended merely because the rulebook does not explicitly describe it.
  * Request owner clarification when the intended interaction is ambiguous.
  * Add reproducible regression tests for confirmed gameplay defects.
  * Document newly discovered gameplay issues and unresolved decisions without automatically expanding the implementation scope.

* [ ] Verify that legitimate gameplay information is displayed only to its intended audience by default.
  * GM interface.
  * Individual player phones.
  * Shared display.
  * Character-specific information reveals.
  * Preserve the established trusted-group fair-play philosophy.
  * Do not introduce unnecessary anti-cheating or authentication infrastructure.

* [ ] Perform targeted physical playtesting of the new contextual GM controls and complex character interactions.
  * Desktop GM interface.
  * Touchscreen GM interface.
  * Multiple player phones.
  * Hosted mode.
  * Offline LAN mode.
  * Refresh and GM recovery during an active game.

## Decisions and Balance Changes

* [ ] Physically balance-test whether Lovers can achieve their objective sufficiently often when an unfulfilled Lovers objective does not block Village victory. The intended rule is unchanged.

* [x] Verify the single-couple protection and supporter rules.
  * Exactly one couple exists; copied Cupid powers inherit it with independent charges.
  * Supporters may survive but do not need to; they support only their own objective.
  * Cupid protection covers attacks and applicable suicides; the Secret Lover cannot discover protected Lovers.

* [ ] Playtest Cupid copies, Secret Lover replacement, Lover resurrection and optional supporter survival with the single couple.

* [ ] Confirm the exact intended behaviour when every character dies simultaneously, including any applicable Solo objectives.

## Documentation and Development Guidelines

### Internal Gameplay Documentation

* [x] Update AGENTS.md once the gameplay decisions and implementations are agreed and verified.
  * Document the distinction between red-X and permanent death.
  * Document the distinction between attempted, prevented, successful, saved and reverted attacks.
  * Document multiple independent attack sources and source-specific effects.
  * Document binary poisoning with independently tracked poison sources.
  * Document the priority of Illusionist information over poisoned misinformation.
  * Document the requirement to consider Illusionist interactions for every applicable information power.
  * Document the separation between character powers and victory objectives.
  * Document legitimate resurrection versus reverting erroneous deaths.
  * Document charge restoration on legitimate resurrection and action-specific charge restoration on reversion.
  * Document relationship-specific Lover objectives, protection and death interactions.
  * Preserve the sole Lover couple; copied Cupid powers inherit it with independent protective arrow charges.
  * Document the character-specific night-script behaviour of copied powers.
  * Document the distinction between waking a character and guiding an already-awake character through their independent action.
  * Document contextual GM controls and current-cycle action reversions.
  * Document game log correction behaviour.
  * Document the established trusted-group fair-play philosophy.
  * Document the intentional distinction between precise internal gameplay rules and deliberately concise player-facing rulebook descriptions.
  * Keep AGENTS.md focused on enduring gameplay invariants and implementation requirements, referencing appropriate internal documentation for extensive character-specific interaction details.

* [x] Establish a mandatory gameplay lifecycle for all future characters and character changes.
  * Define the character's normal and poisoned behaviour.
  * Define valid targets and action timing.
  * Define the originating power instance and affected targets.
  * Define power usage and charges.
  * Define successful, prevented and failed outcomes.
  * Define interactions with red-X, permanent death and resurrection.
  * Define applicable immunity and poison interactions.
  * Define applicable Illusionist interactions for information powers.
  * Define temporary and persistent effect durations.
  * Define copied-power behaviour.
  * Define objective and victory interactions.
  * Provide appropriate GM controls for applying and correcting outcomes.
  * Provide appropriate current-cycle action reversions.
  * Define game log behaviour.
  * Define intended information visibility.
  * Ensure durable recovery of gameplay state.
  * Include meaningful regression tests for relevant interactions.
  * Document detailed implementation rules internally without automatically exposing them in the player-facing rulebook.

### Player-Facing Rulebook Philosophy

* [ ] Preserve the existing player-facing rulebook's writing style, intentional ambiguity and emphasis on discovering gameplay interactions through play.
  * The rulebook is intended to introduce characters, their powers and objectives, not to serve as an exhaustive technical specification of every possible interaction.
  * Certain powers are deliberately described in broad or slightly vague terms.
  * Specific interactions, exceptions and consequences are intentionally left for players to discover during games.
  * This is particularly important for poisoned powers, misinformation, hidden relationships, copied powers and unexpected character combinations.
  * Do not treat the absence of a specific interaction from a character's rulebook entry as a documentation defect.
  * Do not automatically expand rulebook entries merely because the implementation or internal gameplay documentation becomes more detailed.
  * Preserve the owner's existing terminology, tone, conciseness and level of disclosure.
  * Do not remove intentional ambiguity simply to make the player-facing description resemble the implementation.

* [ ] Make only necessary and proportionate changes to player-facing rulebook entries.
  * Update an entry when its existing wording clearly contradicts an agreed gameplay rule enforced by the application.
  * Update an entry when an essential part of the character's power or objective is missing.
  * Update an entry when an agreed gameplay change makes its current description materially incorrect.
  * Update an entry when a character's defining mechanic requires a broader description of applicable interactions, such as the Illusionist's influence over different information powers.
  * Prefer minimal amendments to existing wording over complete rewrites.
  * Do not add detailed examples, exhaustive exceptions, resolution priorities, implementation details or specific interaction scenarios unless explicitly necessary or requested by the owner.
  * Do not automatically explain exactly how every poisoned power behaves.
  * Do not document speculative or unresolved mechanics as final rules.
  * When uncertain whether a detail is intentionally omitted or genuinely missing, preserve the existing wording and request owner clarification.

* [ ] Use concise, grouped descriptions when multiple character interactions share the same general outcome.
  * Avoid separately explaining every individual interaction when a broader description adequately communicates the character's power.
  * For example, the Illusionist's entry may group identity-revealing characters together with wording along the lines of: "The Little Girl, Fortune Teller, Spider and Monkey Tamer, and Priest will see the Illusionist if the relevant player is an illusion."
  * This general description can remain appropriate even when those characters obtain their information through fundamentally different actions or reveal mechanisms.
  * Other types of information affected by illusions may be described separately in similarly concise terms where necessary.
  * The exact implementation of each interaction should be documented internally and covered by regression tests, rather than exhaustively explained to players.
  * Treat example wording as guidance for the intended level of detail, not as mandatory final rulebook text.

* [ ] Keep the standalone rulebook and application rulebook content consistent across English, European Portuguese and French.
  * Apply the same minimal, necessary changes to all applicable languages.
  * Preserve equivalent meaning, tone and intentional ambiguity across translations.
  * Do not expand one language's description beyond the intended level of detail in the others.
  * Preserve the original artwork and established visual identity.
  * Keep detailed interaction specifications, poisoned outcomes, implementation notes and regression scenarios in appropriate internal documentation rather than automatically exposing them in the rulebook.

* [ ] Review proposed rulebook changes independently from gameplay implementation changes.
  * Identify which existing descriptions actually require amendment.
  * Explain why each proposed amendment is necessary.
  * Preserve descriptions that remain accurate despite intentionally omitting specific interactions.
  * Avoid unrelated editorial rewrites or expansions.
  * Request owner approval before introducing substantial changes to a character's player-facing explanation or revealing previously undisclosed gameplay interactions.

### Architecture and Implementation

Progress, 4 December 2026 — approved Phase 7 closure: D33–D37 resolve all outstanding gameplay questions and the owner requested implementation. [Focused implementation and verification](gameplay-phase-7-closure-review.md#implementation-handoff) deliver actual permanent original/copied Sister conversion, script-ordered current-role Grave Robber exchanges, dead-wolf poison exclusion, stable Drunkard identity, correct red-X White Wolf wording, derived Paranoid Tribunal announcements, no first-night Gambler call/action, and poisoned Secret Lover Tribunal prose. Compatible v11 correction receipts/checklist identities preserve recovery without SQL/protocol changes. Full suite: 78 files / 834 tests; typecheck/lint, both app builds, rulebook build/browser, focused independent LAN/hosted recovery scenarios, general LAN smoke, local hosted SQL/timer/phase contracts and 242-image inventory passed. Rechecked only the two reopened implementation entries (Grave Robber exchange/return and applicable current-cycle reversion); clarified copied-exchange requirements under D37. No owner item/note was removed. Physical H1–H4, balance checks and broad audits remain separately unchecked/partial; no release/deployment is included.

Owner follow-up, 3 December 2026 — [D33–D35 and remaining gameplay examples](gameplay-phase-7-closure-review.md#owner-decisions-and-remaining-examples): permanently dead wolves cannot suppress the pack; Gambler does not wake on the first night; a poisoned Secret Lover produces a betrayal announcement during Tribunal without requiring Lover membership. These rulings are recorded, not implemented. Only copied Sister conversion after access loss (Q2) and competing Grave Robber exchanges (Q3) still need owner clarification. No checkbox or physical requirement changes in this follow-up; implementation remains paused.

Progress, 3 December 2026 — focused Phase 7 follow-up: [P02/P04/P07 reproductions and gated closure plan](gameplay-phase-7-closure-review.md) identify five confirmed defect cases and five outstanding owner rulings. Twenty-one disposable prepared-LAN browser fixtures completed; seven focused existing suites passed 237 tests. Prior-poison Hunter/Soldier timing, ordinary source expiry and the narrated Priest flow behaved correctly within those checks. Reopened exactly two implementation entries: Grave Robber exchange/return consistency and applicable current-cycle action reversions (stale Paranoid announcement). No requirement text or owner decision was replaced, no completion box was newly ticked, and all physical/owner validation remains separately unchecked. This is investigation/documentation only; no application fix or further overhaul phase is implemented.

Progress, 3 December 2026 — Phase 7: [all 69 current role reviews and audit evidence](gameplay-phase-7-verification.md) now distinguish executable coverage, physical adjudication and pending P02/P04/P07 cases. B01–B26/R01/M01–M05 have explicit current source/test dispositions; the audit's baseline claims are labelled historical. New victory regressions verify poison-neutral suggestions/personal outcomes/signatures and simultaneous final deaths without adding automatic Tie. [Mandatory lifecycle guidance](gameplay-lifecycle.md) is linked from AGENTS. Nine narrow entries are newly checked: overlapping immunity; resurrection versus correction; retained alignment/objective on return; real Grave Robber exchange/return; poison-neutral victory; copy-specific script placement; sole-couple protection/support; AGENTS update; mandatory future lifecycle. Broad all-character/copy/poison/death/control/victory/audience/architecture audits remain partial for the register's integrated/owner/physical cases. All physical/balance tests and editorial owner-review entries stay unchecked. No existing requirement was revised/reopened/removed, no gameplay decision changed and no owner-controlled section was altered. See the [final handoff](gameplay-implementation-plan.md#3-december-2026--phase-7-verification-documentation-and-human-handoff) for actual check outcomes. **Stop at Phase 7's verification/documentation boundary; overall gameplay acceptance remains partial.**

Progress, 3 December 2026 - Phase 6: shared source-specific circle/list controls now provide compact hover/click/tap categories, direct single choices, protected Manual Kill and separate Perma-Kill/Overrides, source poison/protection/relationship/effect choices and retained current-cycle corrections. Dedicated selection receipts cover ownership, Idol/acquired copies, copied Enemy/parent choices and Archangel returns; correcting an Idol retains the Idol's legitimate death, and Servant save/sacrifice correct together. Original Enemy applications retain source/death provenance. Big Bad Wolf/Cupid usage boxes only track uses; their explicit actions and Revert share the authoritative charge state. Checkpoint v11 rejects older formats in the app; both backends retain the stable storage envelope. Eleven narrow control/reversion entries above are checked after automated verification. The every-character control/lifecycle audit and physical playtests remain unchecked for Phase 7; existing sufficient script/reveal/voting controls are identified in the [Phase 6 handoff](gameplay-implementation-plan.md#3-december-2026--phase-6-contextual-controls-and-current-cycle-corrections). No gameplay ruling changed or completed entry reopened. Concurrent owner ROADMAP edits were preserved; this phase removed no owner items or playtest notes. **Stop before Phase 7.**

Progress, 3 December 2026 - Housemaid follow-up (D32): removed all illusion interaction from Housemaid. Illusions neither hide poisoned players nor block distance scans, including when Housemaid herself is an illusion or poisoned. Living-seat distances, equal distances for distinct players, opposite-seat deduplication and wrong poisoned information remain. Removed Housemaid's illusion sentence from the EN/PT/FR Illusionist summary. Revised the approved requirement above; its completion remains verified, with no checkbox reopened or owner item removed. See the [follow-up handoff](gameplay-implementation-plan.md#3-december-2026--housemaid-ignores-illusions-follow-up). Stop before Phase 6.

Progress, 3 December 2026 - Swan follow-up (D31): narrowed Swan confusion to an illusion on a living Evil Being, matching Raven. Its village-wide count and independent poisoned results remain available for non-Evil/dead illusion targets; applicable Evil illusions retain precedence for original and copied powers. Updated the concise Illusionist summary in EN/PT/FR and the approved requirement above. Shared resolver and original/Mime/Actor/Dog script regressions passed. Existing implementation checkboxes remain complete; no checkbox reopened or owner item removed. See the [follow-up handoff](gameplay-implementation-plan.md#3-december-2026--swan-illusion-scope-follow-up). Stop before Phase 6.

Progress, 3 December 2026 - Phase 5 delivered: checkpoint v10 saves independent information receipts and resolved phone results; private player topics replace seven room-wide reveal subscriptions. Originals and copies share calculations; deliberate replacement revises information without another use, Spy history or Mime acquisition. D24-D30 implement Monkey's current-character false pool, Washerwoman confusion/Gypsy exemption, Housemaid's living half-circle scans blocked by illusions, living-target defaults, Spy catalogue eligibility, Traveller execution/exile, random Evil/Flexible limits and initial Traveller alignment override. Event contributions now drive Bunny alerts, activity and Washerwoman clothes/cleaning/correction. Preserved the owner's concise Monkey/Washerwoman wording; summaries belong on Illusionist/general/Traveller entries. Twelve implementation entries above are checked; added explicit Housemaid/Spy requirements and corrected Swan's selected-group wording. No checked entry reopened or owner item removed. Final full suite: 74 files / 770 tests; typecheck/lint, app/rulebook/LAN builds, rulebook/touch and private-information/relationship/LAN browsers, and independent local hosted SQL/browser checks passed. Physical playtests and broader character/contextual audits remain unchecked. See the [Phase 5 handoff](gameplay-implementation-plan.md#3-december-2026--phase-5-information-observations-and-approved-balance). **Stop before Phase 6.**

Progress, 3 December 2026 — Phase 4B: checkpoint v9 adds current-cycle relationship receipts, persistent Cupid support and the private cover information needed by a replaced Lover. D23 excludes Traveller targets/acquisitions across original and nested copies while preserving real Grave Robber exchanges, including the Actor-Dog exchange representation. Original and copied Cupid arrows use independent allocations and source-specific grants for both members of the sole pair. Phones identify the pair only for applicable Cupids; Secret Lover cannot discover protected identities, and the replaced Lover is not silently told about the replacement. Revert reconciles its own protection/use/log/dependent deaths, retains unrelated attacks/objective choices and requests GM review for an impossible third member. Support and membership survive legitimate access loss/return and night boundaries; both Lovers must survive to win. Five implementation entries are ticked above: Traveller-copy restriction; exactly one couple; protection/death/replacement consistency; relationship-preserving resurrection; lone-Lover victory exclusion. Broader character/information/contextual audits and every physical playtest remain unchecked. No checkbox reopened, item removed or new game rule chosen; concurrent owner Housemaid edits were preserved without implementing Phase 5. See the [Phase 4B handoff](gameplay-implementation-plan.md#3-december-2026--phase-4b-traveller-copy-eligibility-and-the-single-couple). **Stop before Phase 5.**

Progress, 3 December 2026 — Phase 4A: checkpoint v8 records identified Solo support and current-cycle objective actions. GM planning, private phones, Harlot, Dog and victory share one effective-objective selector independently of powers. Healthy/poisoned Harlot supports the particular White Werewolf, Secret Lover/partner or sole couple; supporters may be alive or dead, and cannot replace a dead supported character. Dog follows repeated owner changes after death except its independent transformation/override. Translated circle/list controls identify source players, and Revert restores only the applicable objective/use/log/effects while retaining unrelated choices. Declined suggestions are reconsidered after relevant source, role, relationship or permanent-life changes. Nine narrow implementation entries above are ticked with evidence in the [Phase 4A handoff](gameplay-implementation-plan.md#3-december-2026--phase-4a-one-effective-objective-and-identified-support); two stale Harlot subordinate clauses now match the already-approved optional-survival ruling. No requirement was newly decided by this implementation, no checkbox reopened and no item/playtest note removed; the owner-approved Traveller-copy prohibition and Grave Robber exchange exception remain unchecked and are scheduled for the start of Phase 4B. Superseded objective selectors and Harlot/use/log writers were removed; remaining relationship/protection/information writers keep distinct authority. Copied-Cupid protection/pair identification, broader lifecycle/audit and contextual coverage remain partial; physical playtests remain unchecked. **Stop before Phase 4B.**

Progress, 2 December 2026 — Phase 3B: checkpoint v7 replenishes original and independent limited uses only on legitimate revival, restores burned powers and retains the selected Lover's relationships, turned status and current objective. Angel approval queues one durable return at next night; Archangel remains immediate. Per-conversion Vampire retention replaces the global victim checkbox, survives return and uses the same current-cycle correction contract as its save/effect/use. Source return removes Actor/Collector access while preserving legitimate permanent effects and Collector activation. Collector-Dog inherits its owner with fresh charges; copied Brothers join their existing family. The limited-use renewal, Actor-idol return, Collector lifecycle and Vampire-copy entries are ticked with automated evidence in the [Phase 3B handoff](gameplay-implementation-plan.md#2-december-2026--phase-3b-uses-return-to-life-and-conversion). General objective/support identity, copied-Cupid, information and full contextual-control clauses remain partial; no human playtest is completed. Stop before Phase 4.

Progress, 2 December 2026 ? Phase 3A: checkpoint v6 records originating effect applications, expiry, transfers and correction dependencies. Poison is binary over independent sources; Vintner renews rather than toggles and expires both poison and immunity at next night start. Gypsy retains every transferred source's lifetime. Saviour and Collector-Saviour expiry preserves overlapping protection. Permanent burn survives source loss; erroneous acquisition/event correction withdraws only dependent effects, clothing, activity, catches and logs. Repeated Collectors now have player-keyed copies/uses/script/phone projection; Spy, Boy and Advocate histories are source-specific. Poisoned Evil Cupid still acts and replacement reads actual death history. The poison-source and Gypsy implementation entries are ticked with evidence in the [Phase 3A handoff](gameplay-implementation-plan.md#2-december-2026--phase-3a-source-effects-and-expiry).

General charge replenishment, queued Angel revival, Vampire retention, objectives/Cupid support, durable information for other powers and complete contextual controls remain unchecked for Phases 3B?6. Migrated poison/illusion/source-effect toggle and role-inferred expiry writers, poison/visit/burn clothing observers and shared Spy-history writers were removed; their maps are projections. Unmigrated relationship, information and manual usage controls retain their existing authority. No gameplay requirement was rewritten or reopened; concurrent owner UI-planning edits and all physical-playtest checkboxes are preserved. **Stop before Phase 3B.**

Progress, 2 December 2026 — owner-requested storage maintenance follow-up: hosted and LAN persistence now validate a stable checkpoint envelope and transport metadata, while the app owns gameplay versions, roles, statuses and mechanics. New characters, vote/status flags, ordinary charge/state fields and player-targeted phone approvals no longer require copied SQL/LAN allowlists or a migration merely to register them. One local-only migration establishes this boundary; future migrations are for actual database/permission/server-protocol changes. Transaction checks, revisions, approval decisions and retry/recovery remain in place. See the [storage contract](development.md#checkpoint-storage-and-migration-criteria) and [maintenance handoff](gameplay-implementation-plan.md#2-december-2026--storage-maintenance-follow-up). This is separate from Phase 3 and implements no new character or vote rule. No implementation or physical-playtest checkbox changed in this follow-up; existing owner edits are preserved.

Progress, 2 December 2026 — Phase 2B: checkpoint v5 identifies actual death instances and their independent attack causes. Direct permanent death, dawn and next-night settlement share finalization; current-cycle correction reconciles Lover suicide, Knight triggers/delayed attacks, retaliation, death observations, inheritance and role exchanges without recording a false resurrection. Knight targeting includes turned Werewolves retaining their Villager powers; poisoned execution chooses another living player, and daytime Tetanus waits for the following day's Tribunal. Knight/Tetanus implementation is ticked with unit, independent persistence and browser evidence in the [Phase 2B handoff](gameplay-implementation-plan.md#2-december-2026--phase-2b-death-events-and-dependent-effects).

The broader resurrection/death-correction, copied-power, Grave Robber, observation, charge, log, recovery and architecture entries remain partial: Phases 3–6 still own general source effects, replenishment, repeated-copy stores, objectives, durable information and complete contextual coverage. Superseded permanent-status, phase-death, singleton Knight and copy-acquisition/access writers were removed from migrated callers; new-game reset and the explicitly deferred effect/usage/information paths remain. No existing requirement was rewritten, reopened or removed. Owner UI-planning edits made during this work were preserved; all physical playtests remain unchecked. Stop before Phase 3.

Progress, 2 December 2026: Phase 2A implements independent pending attacks, protection consumption/replay, Shaman saves and source-specific correction through checkpoint v4 in hosted and prepared LAN modes. The independent-attacks, one-time-immunity and Shaman requirements above are ticked with automated regression evidence. Attempt-based observations/logs and overlapping protection are implemented for migrated attacks, while general observation provenance and source-specific expiry remain partial; those broader entries stay unchecked. Finalized-death/dependent correction and the remaining lifecycle/copy/information phases are pending. Superseded pending-death, fire and immunity writers were removed; permanent-death/resurrection and phase-settlement writers remain for Phase 2B. See the [dated handoff](gameplay-implementation-plan.md#2-december-2026--phase-2a-independent-attempts-and-protection) for actual checks, format limits and physical tests not performed. No human-playtest checkbox is completed.

Progress, 1 December 2026: [Phase 0 baseline and 69-role scenario inventory](gameplay-phase-0-baseline.md) established on Node 26.13.1/npm 11.20.0 (32 files, 405 baseline tests). Phase 1 adds checkpoint v3 identities and a transactional original-Paranoid slice covering drag/script and approved day requests, with retained failed intent and linked logs. The superseded original charge increment was removed from the general drag branch, and its later diff-log writes are suppressed. Copied Paranoid paths and all other attack producers still await migration; independent attacks, action-specific reversion, dependent-death reconciliation and full lifecycle requirements remain incomplete. See the [dated implementation handoff](gameplay-implementation-plan.md#phase-handoffs) for actual verification. No implementation or human-playtest checkbox is completed by this foundation slice.

* [ ] Preserve the architectural improvements established during the repository modernisation.
  * Reuse existing authoritative gameplay mechanisms.
  * Avoid separate implementations for normal, copied and manually applied versions of the same power where their behaviour is equivalent.
  * Ensure that character actions, contextual GM controls, power usage, reversions and game log entries operate consistently on the same underlying gameplay state.
  * Keep hosted and offline LAN gameplay consistent.
  * Preserve durable GM recovery and established transactional gameplay behaviour.
  * Do not restart general repository cleanup as part of the gameplay audit.
  * Only perform architectural changes necessary to support the agreed gameplay requirements.
  * Do not introduce speculative abstractions or infrastructure for interactions that are not required.
  * Preserve all original artwork.
  * Continue following the established development and verification requirements in AGENTS.md.

## Visual and User Experience Overhaul

* [ ] Complete a comprehensive visual and usability overhaul of the application after the gameplay improvements and corrections have been implemented.
  * Preserve the application's existing dark fantasy aesthetic, identity, original artwork and character skins.
  * Establish a consistent visual language throughout the application without unnecessarily redesigning elements that already work well.
  * Prioritise the different purposes of each interface:
    * **GM:** Readability, efficiency, information density and precise gameplay control.
    * **Player character page:** Clear personal character information, with restrained atmospheric styling.
    * **Player action modals:** Functional, stable interfaces for performing actions.
    * **Player hidden screen:** An immersive mobile public display, suitable for showing to other players without revealing private information.
    * **Shared Display:** Atmosphere, collective gameplay experience and presentation of public information.
    * **Rulebook:** Comfortable reading, navigation and discovery.
  * Perform the visual audit using actual browser rendering and interaction, rather than relying exclusively on source code inspection.
  * Identify additional visual and usability issues beyond those explicitly listed below.
  * Separate functional changes from purely visual improvements where appropriate.

### Room Lifecycle Corrections

* [ ] Verify and correct the functionality of the Stop, Reset and Delete Old Rooms controls, including their interaction with the database, connected devices, saved gameplay state and offline LAN storage.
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
    * Verify how the age of a room is determined and clarify the handling of an active room older than 24 hours before implementing the deletion behaviour.
  * Verify these operations through actual room creation, gameplay, reset, closure, reconnection and storage inspection.
  * Treat these as functional lifecycle changes rather than merely restyling the existing buttons.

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

* [ ] Reorganise the home screen around its two primary actions:
  * **Create a Room**
  * **Join a Room**
  * These should be the two dominant visual elements on the page.
  * Use an appropriate confirmation or entry icon for joining a room, such as a checkmark or an arrow entering a square.
* [ ] Group the secondary application options into a row or appropriately responsive arrangement of recognisable buttons containing icons and text:
  * Language
  * Skins
  * Rulebook
* [ ] Add a smaller **Create Beginner Room** button.
  * Consider using the existing baby icon.
  * Open the normal room creation flow with Beginner Mode already enabled.
  * Do not create a separate room creation implementation.
* [ ] Present **Generate Character Setup** as a separate, more discreet but clearly identifiable button.
  * Retain its existing purpose of generating a balanced random character selection for games played without the application's gameplay assistance.
  * Keep the button label concise.
* [ ] Improve the presentation and behaviour of **Rejoin as GM**.
  * Only display the option once a room code of the expected valid format has been entered.
  * Present it as a discreet secondary button, clearly subordinate to joining normally.
  * When selected, display a confirmation dialog explaining its intended purpose, with wording along the lines of:
    * “This option is intended to reopen the game as the Narrator after the Narrator's device has experienced a technical issue. Are you sure?”
  * Provide clear confirmation and cancellation options.
  * Preserve the existing GM recovery mechanism.

### Rulebook Interface

* [ ] Ensure that opening the rulebook initially positions it at the very top of the page.
  * The top navigation bar must be visible rather than being hidden by an incorrect initial scroll position.
  * Preserve intentional navigation to specific characters or sections when applicable.
* [ ] Improve the appearance of the Beginner Mode control within the rulebook.
  * Make it clearly recognisable as an interactive button or toggle.
  * Preserve its existing functionality.
* [ ] Review the overall rulebook interface for visual consistency, readability, navigation, spacing and responsive behaviour.
  * Preserve the existing player-facing rulebook philosophy.
  * Do not use the visual overhaul as an opportunity to expand character descriptions or reveal deliberately undisclosed gameplay interactions.

### GM Waiting Room

* [ ] Improve the presentation and placement of the Beginner Mode and Advanced Mode controls.
  * Rename Advanced Mode to **Advanced Characters**, including appropriate translations.
  * Advanced Characters unlocks the advanced character group; it is not a disclosure for additional configuration options.
  * Beginner Mode and Advanced Characters are mutually exclusive.
  * Present them as game configuration controls, with visual styles and descriptions appropriate to their respective purposes.
  * Relocate them away from the area between adding a player and the player list.
  * Ensure that their selected and unselected states are clear.
* [ ] Improve the visual distinction between occupied seats, empty seats and temporary insertion points.
  * Empty seats should be clearly visible and recognisable as legitimate seats.
  * Temporary insertion points should only appear between adjacent occupied seats.
  * Insertion points must never replace or obscure legitimate empty seats.
  * Only display the temporary insertion points while a player is being moved.
  * Keep the seating arrangement visually clean during normal use.
* [ ] Add clear visual feedback when rearranging seated players.
  * Introduce a short, smooth animation showing seats and players shifting into their new positions.
  * Make it apparent that the requested movement has successfully occurred.
  * Preserve responsive and precise drag-and-drop behaviour on desktop and touchscreen devices.
  * Avoid animations that delay further interactions or make seating changes feel sluggish.

### Individual Beginner Players and Character Assignment

* [ ] Add an individual Beginner Player toggle beside each player in the GM waiting room roster.
  * Use a baby icon with clearly distinguishable enabled and disabled states.
  * Hide the individual toggles when room-wide Beginner Mode is enabled; preserve the existing independent room-wide Beginner Mode rules.
  * Allow individual Beginner Players in ordinary rooms and rooms with Advanced Characters enabled.
  * Preserve the setting through seating changes, reconnection, GM recovery and room resets with the same players.
  * Apply the restriction to automatic character assignment, not to legitimate character changes during gameplay.
  * Allow the GM to manually assign a character outside the eligible list, with a discreet warning.
* [ ] Establish a centrally maintained, owner-editable Beginner Player eligibility array with the following initial character identifiers (map to canonical repository identifiers where necessary):

  ```text
  [
    "e.1", "e.2", "e.3", "e.4",
    "f.1", "f.2",
    "l.1", "l.2", "l.3", "l.4", "l.5", "l.6",
    "m.1", "m.2", "m.4", "m.5", "m.6", "m.8",
    "s.2",
    "v.1", "v.2", "v.3", "v.5", "v.7", "v.8",
    "v.08b", "v.10", "v.11", "v.13", "v.14",
    "v.17", "v.18", "v.19", "v.20", "v.21",
    "v.22", "v.23", "v.24", "v.26", "v.27",
    "v.28", "v.29",
    "t.1", "t.3", "t.4", "t.6", "t.7", "t.8", "t.9"
  ]
  ```

  * The owner maintains eligibility arrays for Beginner Players, room-wide Beginner Mode, Mime-copyable characters and similar character categories. Implementations must automatically respect edits to the relevant arrays without requiring changes to assignment logic or duplicated lists.
  * Do not infer eligibility from character names, difficulty or newly added characters independently of the owner-maintained arrays.
* [ ] Integrate individual beginner eligibility into balanced roster generation and automatic assignment.
  * Treat beginner eligibility as a hard constraint for marked players while preserving existing balance, compatibility and room configuration rules.
  * Generate enough eligible characters for the marked players and ensure that the resulting roster can actually be assigned under all applicable constraints.
  * For manually selected rosters that cannot satisfy the restrictions, explain the conflict and prevent automatic assignment until it is resolved.
  * Allow the GM to resolve conflicts by changing the roster, changing beginner settings or manually assigning characters.
  * Never silently relax eligibility or balance rules to complete automatic generation or assignment.
* [ ] Support Beginner Players joining as Travellers during gameplay.
  * Add the baby toggle next to the automatically assigned Traveller character in the GM interface.
  * When enabled, retain the assigned character if eligible; otherwise reroll to an eligible Traveller character.
  * Prefer eligible Traveller characters not already in play, following the existing Traveller selection rules.
  * If all eligible Beginner Traveller characters are already in play, randomly repeat an eligible Beginner Traveller character.
  * Preserve the GM's ability to manually override the assignment with a discreet warning.
  * Apply this to the Traveller assignment flow, not to subsequent gameplay-driven character changes.
* [ ] Add an **Add Preferred Role** control in the GM waiting room.
  * Open a dropdown or equivalent selection interface listing all characters and allow the GM to select multiple preferred characters.
  * Display the selected preferences and allow their removal before generation.
  * Attempt to include preferred characters in randomly generated balanced rosters where compatible with existing rules, room configuration and individual beginner restrictions.
  * Treat preferences as optional, never as forced inclusions or exceptions to balance and eligibility rules.
  * Preserve randomness among valid alternatives and avoid unnecessary generation failures merely because a preference cannot be satisfied.
* [ ] Add a **Reroll** control after automatic character assignment and before assignments are sent to players.
  * Allow the GM to generate another result if dissatisfied with the current assignment.
  * Respect the current room configuration, beginner restrictions, preferred characters and existing generation rules.
  * Do not send character information, start gameplay or modify already confirmed assignments when rerolling.
  * Clarify whether rerolling regenerates the character selection as well as the player-to-character mapping, particularly for manually selected rosters.
* [ ] Verify the new assignment features independently of the visual changes, including mixed-experience rooms, manually selected rosters, preferred character conflicts, repeated rerolls, Traveller exhaustion, recovery and both hosted and LAN modes.

### Development Mode

* [ ] When development mode is enabled, offer optional diagnostic visibility for otherwise conditionally hidden GM effects/status indicators and contextual presentation.
  * Future work only: implement proportionately only if existing observations/effects are retained and presentation is systematically filtered; reuse those data and selectors.
  * Do not add a parallel effect system, fabricate state, activate unavailable powers or calculate extra gameplay effects for diagnostics.
  * Visibility must not change mechanical eligibility, objectives, consumption, player information or Shared Display information.
  * An unavailable contextual action exposed for inspection must remain unable to authorize an invalid operation.
  * If the architecture cannot support this proportionately, leave it unimplemented and document why. Phase 8C adds this requirement only; it does not implement the diagnostic option or begin the visual overhaul.

* [ ] Introduce a discreet development mode for development and gameplay testing utilities.
  * Provide an activation mechanism that works on both keyboard-equipped and touchscreen-only devices.
  * Consider a hidden interaction involving repeated presses on an existing application icon, such as the Villager icon.
  * A keyboard shortcut may additionally be supported, but must not be the only activation mechanism.
  * Choose an activation method that is unlikely to be triggered accidentally during ordinary gameplay.
  * Make development mode easy to deactivate.
  * Establish a simple reusable location or mechanism for additional development utilities that may be introduced in the future.
  * Do not introduce unnecessary authentication or a separate development administration system.
* [ ] Move the existing test-player generation control behind development mode.
  * Rename or present it as **+8 Test Players**.
  * Each activation should add eight additional test players rather than replacing the existing roster or limiting the room to eight players.
  * Repeated activation should allow convenient testing of larger rooms.
  * Reuse the existing test-player generation and seating behaviour where appropriate.
  * Keep the control visually discreet while clearly indicating its purpose.

* [ ] Add a **See Player's Device** option to the GM player popover when development mode is enabled.
  * Open a separate window or tab displaying the selected player's actual responsive interface, including for test players without a connected device.
  * Prefer reusing the existing player interface and player identity routing rather than maintaining a separate visual simulation.
  * Reflect the selected player's current gameplay state and information using the existing mechanisms.
  * Preserve normal player connection identity, reconnection and recovery through an existing URL or rejoining with the previous name.
  * Opening or closing a development preview must not displace a real player, create a duplicate player, change seating or invalidate their recovery link.
  * The preview should permit submitting real player actions, and verify the behaviour with both connected and disconnected players.
  * Keep this utility behind development mode without introducing a separate authentication system.

### GM Controls

* [ ] Reorganise and restyle the GM control buttons into consistent, logically grouped categories.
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

* [ ] Improve the presentation of pending character assignment changes.
  * Remove the unnecessary persistent explanatory box and text currently displayed during gameplay, such as “Partie en Cours — Modifie les rôles ci-dessus et confirme pour envoyer”.
  * Only display the character assignment confirmation button when unconfirmed changes exist.
  * Add a small, clearly recognisable warning indicator near the player list when character assignment changes remain unconfirmed.
  * Ensure that the GM can easily recognise that changes have not yet been sent before performing another gameplay action.
  * Preserve the existing confirmation and assignment mechanisms.
  * Do not introduce additional gameplay restrictions unless required by the existing rules.

* [ ] Establish a consistent presentation order for player status icons.
  * Analyse the complete implemented gameplay effect system and determine a meaningful order based on the importance of each condition to the GM during gameplay.
  * Consider alignment and objectives, inability to act, curses, sleep, burned powers, illusions, poison, immunities, relationships and other relevant mechanical conditions.
  * Do not simply adopt an arbitrary order based on the sequence in which effects were implemented.
  * Use consistent positioning and ordering across applicable player representations.
  * Ensure that the GM knows where to look for a particular type of information without having to search through differently arranged icons for each character.
  * Establish a shared presentation mechanism rather than maintaining independent effect orders throughout the application.
  * Keep visual presentation priority separate from actual gameplay resolution priority.

* [ ] Separate power consumption controls from player status indicators.
  * Consider aligning power usage checkboxes to the left of the player list.
  * Reserve a consistent separate area for status and effect icons.
  * Preserve the authoritative usage state and contextual gameplay operations established during the gameplay overhaul.
  * Ensure that characters with different numbers of limited powers do not create unnecessarily inconsistent layouts.

### Gameplay Effect Presentation

* [ ] Establish a consistent visual language for impactful gameplay effects within the GM interface.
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

* [ ] Support the simultaneous presentation of multiple gameplay effect glows.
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

* [ ] Improve poisoned character presentation within the night script.
  * Use a clearly visible green background tint for poisoned script lines.
  * Poison is particularly important for the GM to recognise while reading and performing the night script.
  * Do not apply this full green background tint to the player list or seating circle.
  * The poison glow and status icon should provide the relevant information in those representations.
  * Script lines should not inherit the character perimeter glow system.

* [ ] Ensure that effect presentation respects character activity and death state.
  * Characters marked for pending death with a red-X remain eligible for the appropriate effect glows while they can still act.
  * Permanently dead characters should generally lose their effect glows because those effects no longer affect their ordinary gameplay actions.
  * Retain applicable glows for permanently dead characters who remain mechanically capable of acting, including relevant Hunter, Soldier, Prophet, Ankou and copied-power scenarios.
  * Determine this from actual gameplay eligibility and timing rather than a fixed list of character names.
  * Do not remove underlying gameplay effects merely because their visual glow is no longer displayed.
  * Restore appropriate visual indicators when a character legitimately returns to life.
  * Restrict the gameplay effect glow system to the GM interface.
  * Do not introduce additional effect disclosures to player devices or the Shared Display.

### Player Interface Presentation

* [ ] Distinguish the three existing player interface contexts according to their purposes.
  * **Character page:** Keep the character card, personal information and action controls clear and comparatively sober. Apply phase-dependent styling primarily to the surrounding page background while preserving the readability of the character information box.
  * **Action modals:** Prioritise functional interaction, clear instructions, target selection and confirmation. Keep modal styling stable and avoid unnecessary decorative effects or animations.
  * **Hidden screen:** Develop this into a mobile counterpart of the Shared Display, with the public seating circle, timer, Village Chronicle, phase atmosphere and appropriate ambient effects.
  * Allow vertical scrolling on player devices; do not force all public information into a single viewport at the expense of readability.
  * Keep the hidden screen free of private character information, character-specific notifications and other private indicators so players can freely show it to one another.
  * Preserve the existing separation between public and private information and the ordinary screen-switching flow.
* [ ] Reduce accidental character reveals when leaving the hidden screen.
  * Require a short press-and-hold of approximately 1.5–2 seconds on the reveal character control before switching to the private character page.
  * Provide continuous visual feedback during the hold, such as a progress ring or filling button and a slight enlargement of the control.
  * Cancel and reset progress if the hold is interrupted before completion; do not reveal private information prematurely.
  * Support touchscreen and pointer interaction and ensure ordinary scrolling does not accidentally reveal the character.
  * Keep switching into the hidden screen immediate and avoid unnecessary friction.
  * Treat this as accidental-disclosure prevention, not an authentication or security boundary.

### Dynamic Phase Atmosphere

* [ ] Introduce phase-dependent atmospheric presentation for the player interfaces and Shared Display.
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

* [ ] Keep the GM interface primarily stable and practical throughout the different phases.
  * Allow the existing phase indicator and timer to reflect the full atmospheric variations.
  * Avoid changing the entire GM gameplay interface according to the current atmosphere.
  * Preserve consistent gameplay effect colours and status presentation regardless of the current phase.

* [ ] Introduce smooth atmospheric transitions where technically appropriate.
  * Prefer short, natural colour fades rather than abrupt changes where they improve the experience.
  * Avoid distracting, sluggish or visibly awkward transitions.
  * Ensure that transitions do not interfere with gameplay controls, timer accuracy or phase changes.
  * Prefer a clean instantaneous transition over a poorly implemented animation.

* [ ] Establish a simple, extensible atmospheric presentation mechanism.
  * Allow future public gameplay events to modify the atmosphere without requiring a redesign of the phase theme system.
  * Keep atmosphere separate from authoritative gameplay mechanics.
  * Do not introduce unnecessary weather simulation or a complex visual effects engine.
  * Atmospheric changes must only depend on information that has already become public to the relevant audience.
  * Never allow the atmosphere to reveal hidden deaths, character actions or other secret information before the Narrator has announced them.
  * Ensure that reconnecting devices recover the correct current atmosphere.
  * Preserve the possibility of incorporating dedicated artist-created background artwork in the future, particularly for the Shared Display.
  * Dedicated phase artwork is not currently required.

### Shared Display and Player Hidden Screen Overhaul

* [ ] Transform the Shared Display into an atmospheric public presentation of the ongoing game rather than simply displaying the player circle and timer.
  * Retain the seating circle and other existing useful public gameplay information.
  * Establish a coherent visual identity appropriate for a medieval or dark fantasy village.
  * Consider the presentation of a village square, town noticeboard, village chronicle or clocktower.
  * Give Codex creative freedom to explore suitable layouts and visual treatments using the existing application aesthetic.
  * Ensure that the display remains readable from a distance, including when displayed on a television.
  * Adapt the layout appropriately to different screen sizes and orientations.
  * Avoid overcrowding the display with information that is not useful to the players.
  * Adapt the same public presentation to the player hidden screen, using vertical scrolling and responsive layout where appropriate.
  * Share public event projection, timer presentation and atmospheric mechanisms between the two interfaces rather than maintaining divergent implementations.

* [ ] Improve the visual presentation of the Shared Display timer.
  * Make the timer a prominent and atmospheric element of the display.
  * Explore a village clock or clocktower-inspired presentation rather than treating the timer exclusively as a numerical countdown.
  * Consider gradients, progress indicators and changing accents as the remaining time decreases.
  * Make the timer more visually impactful during the Tribunal to reinforce the tension and urgency of the phase.
  * Consider increasing its visual prominence or size during the Tribunal.
  * Ensure that the remaining time remains immediately understandable.
  * Preserve the existing authoritative timer behaviour, synchronisation, pause and recovery mechanisms.
  * Visual effects must not introduce timer drift or additional unnecessary network traffic.

* [ ] Introduce a public village news board or chronicle alongside the player circle.
  * Consider a newspaper, parchment, town noticeboard or similar thematic presentation.
  * Display a curated summary of relevant recent public gameplay events, such as:
    * Deaths announced following the previous night.
    * Deaths publicly announced during the day.
    * Recent public executions.
    * Travellers joining or leaving the village.
    * Other meaningful public events where appropriate.
  * Organise information clearly by relevance, recency or gameplay phase.
  * Avoid displaying an unfiltered chronological dump of the entire game log.
  * Ensure that older information does not accumulate indefinitely and overwhelm the presentation.
  * Determine an appropriate presentation and retention policy during the visual audit.
  * Use authoritative public gameplay events rather than inferring secret information from private GM state.
  * Only display information once it has legitimately become public.
  * Ensure that corrected or reverted events are reflected appropriately without exposing private correction details.
  * Preserve the existing separate GM-controlled shared game log functionality.
  * Make the same curated public chronicle available on the player hidden screen, with a mobile-friendly layout.

* [ ] Give the Shared Display the strongest atmospheric presentation, with most of its whimsical features also available on the player hidden screen and restrained styling on the character page.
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

* [ ] After the base phase atmosphere and Shared Display overhaul have been implemented and verified, introduce additional atmospheric modifiers based on public gameplay events.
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

### Victory and Game Conclusion Presentation

* [ ] Review and improve the functional presentation of game conclusions independently of the final victory artwork.
  * Ensure that all supported victory conditions are presented correctly.
  * Individual player devices should clearly indicate whether that particular player won or lost.
  * Player devices should display the winning objective and the player's personal result, without introducing an additional list revealing every winning player's name and character.
  * The GM and Shared Display should present the winning objective rather than an individual win or loss message.
  * Account for supported objectives, manual victory decisions, Tie and other legitimate conclusion scenarios.
  * Ensure that victory presentations remain open until manually dismissed.
  * Do not introduce an automatic dismissal timeout.
  * Preserve the ability to review and conclude the game appropriately.
  * Functional corrections may be implemented before the dedicated victory artwork becomes available.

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

### Overall Visual and Usability Verification

* [ ] Perform an overall visual review of the complete application after the individual improvements have been implemented.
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
  * Verify that visual improvements do not introduce gameplay regressions, unintended information disclosures or unnecessary performance and network costs.

### Implementation and Delivery Guidelines

* [ ] Perform a visual and usability audit and establish an implementation plan before beginning the overhaul.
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
  * Functional changes affecting room identity, persistence or active gameplay state require appropriate verification and safe deployment boundaries.
  * Do not assume that a visual change is harmless merely because it does not intentionally alter gameplay mechanics.
  * Preserve the existing hosted and fully offline LAN functionality.

* [ ] Update relevant internal documentation once the visual conventions and implementation mechanisms have been established and verified.
  * Document enduring visual conventions, including alignment indicators, gameplay effect presentation, status icon ordering, atmospheric presentation and public information boundaries.
  * Update AGENTS.md with relevant permanent development guidance where appropriate.
  * Keep detailed implementation-specific information in suitable internal documentation rather than unnecessarily expanding AGENTS.md.
  * Preserve creative flexibility for future artwork, atmospheric improvements and additional gameplay features.
  * Document the owner-maintained character eligibility arrays and ensure future implementations consume their current contents without duplicating or independently redefining them.
  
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
