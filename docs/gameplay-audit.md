# Gameplay audit and owner decisions

**Phase 8C, 7 December 2026:** [further physical-playtest investigation and handoff](gameplay-phase-8c.md) records the four-player Gambler completion-ID failure independently reproduced in unchanged hosted/LAN modes, explicit Realtime delivery, semantic contextual groups, action-only Spy logs and GM-authorized scheduled sessions. Verification passed: 948 tests, types/lint, both builds, independent transaction contracts, focused/continuous hosted and LAN games and affected browser regressions. Physical acceptance remains separate. The owner confirms that previous saves were deleted; this correction adds no compatibility paths for them. No visual overhaul or production rollout is authorized.

**Phase 8B, 6 December 2026:** the [second-playtest handoff](gameplay-phase-8.md#phase-8b--second-physical-playtest-regression-closure) records focused shared fixes for neutral faction choice, contextual identities/artwork, drag anchoring, action-time log projections, named attempts, Cupid sizing and Gambler Traveller guesses. Prior decisions and dated evidence below are retained. Physical acceptance remains separate; no visual overhaul or production rollout is authorized.

**Phase 8 authority, 4 December 2026:** the owner approved the [physical-playtest regression requirements and slice order](gameplay-phase-8.md). Those requirements supersede conflicting historical statements below about inline menus, counter-only Cupid protection, manual information replacement, delayed Actor acquisition and day-origin Tetanus. Information reconciliation is current-action scoped and proportionate; previous nights must not be rewritten from current state. Historical evidence is retained, not promoted to current acceptance.

**Phase 8 Slice 6:** the [integrated handoff](gameplay-phase-8.md#slice-6-implementation-handoff--6-december-2026) records automated closure with original/day Angel queues, independent Dog–Angel correction/recovery, late Actor observer access and revision-confirmed log stability. All 919 tests, both builds, independent prepared-LAN/local-hosted continuous games, SQL contracts and LAN/hosted recovery/touch browsers passed. Slices 1–5 and application mechanics are preserved. No new migration; Slice 3's prerequisite remains. Physical acceptance, broad audits and owner balance cases remain pending. Stop at Slice 6; the separate visual overhaul remains unstarted.

**Phase 8 Slice 5:** [focused handoff](gameplay-phase-8.md#slice-5-implementation-handoff--6-december-2026) records stable source/allocation/target apply-Revert slots, floating compact controls, shared mouse/touch drag scrolling and bounded expandable modal bodies. All 919 tests passed; continuous ordinary-control games passed independently in prepared LAN and disposable local hosted mode, including real script drags, Traveller expansion and touch Gambler selection. Contextual/copy/support/recovery and rulebook/touch browsers passed. Slices 1–4 are preserved. No new migration; Slice 3's hosted prerequisite remains. Stop before Slice 6/integrated closure; physical acceptance and the visual overhaul remain pending.

**Phase 8 Slice 4:** [focused handoff](gameplay-phase-8.md#slice-4-implementation-handoff--5-december-2026) separates existing objectives, fulfillment and victory priority in the shared evaluator. Unfulfilled Solo objectives no longer veto Village; exact supporters, distinct sources, personal outcomes and manual/Tie conditions remain. The full suite passed 906 tests and the continuous ordinary-control game passed independently in prepared LAN and disposable local hosted mode. Slices 1–3 are preserved. No new migration; Slice 3's hosted prerequisite remains. Stop before Slice 5; physical/balance acceptance and the visual overhaul remain pending.

**Phase 8 Slice 3:** [focused handoff](gameplay-phase-8.md#slice-3-implementation-handoff--5-december-2026) records action/session correction and current-night information reconciliation through the existing command boundary, removal of manual information replacement, and source-specific confession correction. Checkpoint v11 readers remain; hosted requires the additive atomic action-sync transaction migration. Slices 1-2 are preserved. Stop before Slice 4; physical acceptance and the visual overhaul remain pending.

**Phase 8 Slice 2:** [focused implementation and actual verification](gameplay-phase-8.md#slice-2-implementation-handoff--4-december-2026) complete selective GM projections, source-owned protection checkboxes, circle usage parity and derived-log stability. Slice 1 is preserved. Checkpoint v11 and the opaque storage envelope remain unchanged; no migration is needed. Stop before Slice 3; physical acceptance and later slices remain pending.

Focused follow-up, 3 December 2026: [P02/P04/P07 reproductions and implementation handoff](gameplay-phase-7-closure-review.md#implementation-handoff). D01–D32 are preserved; D33–D37 resolve all remaining questions and the owner explicitly authorized the focused changes. The handoff supersedes the original pending/failing descriptions for those cases only; physical acceptance remains separately pending.

**Current status, 3 December 2026 — Phase 7:** see the [final evidence register](gameplay-phase-7-verification.md) for all 69 current role reviews, B01–B26/R01/M01–M05 dispositions, P01–P07 evidence and pending reasons, independent backend checks and the physical handoff. Phases 0–6 have implemented the named baseline corrections; Phase 7 adds final regressions and lifecycle guidance. Checkpoint **v11** is current. P02/P04/P07 integrated/owner cases and actual physical playtests remain pending; broad audits remain partial. The original audit statements, code locations and earlier “pending phase” notes below are dated history, not current implementation claims. Owner decisions D01–D32 are preserved and authoritative. Stop at the Phase 7 boundary.

Audit date: **1 December 2026**. Implementation baseline: `b91f3d534f44725850c2760150d5941373a59767` (clean working tree before this document). Scope: all **69 playable roles**, the gameplay requirements in [ROADMAP.md](ROADMAP.md), character interactions, GM corrections, ordinary information privacy, and recovery in hosted and fully offline LAN games.

The implementation already supports many individual powers, independent copied-power state, binary poison derived from several source players, and durable GM checkpoints. The largest gaps are the absence of independent attack records and action reversions, relationship-specific Lovers and objectives, consistent effect lifetimes, and consistent information resolution. Several existing tests deliberately preserve behavior that the new roadmap or the owner decisions below now contradict. Passing those tests is not evidence that the new requirements are satisfied.

This is an audit, not implementation approval. Only this document was added. Application code, tests, migrations, artwork, AGENTS.md and ROADMAP.md were not changed. No roadmap checkbox or human playtest item was marked complete.

The governing repository instructions are [AGENTS.md](../AGENTS.md). Owner answers recorded below take precedence over earlier implementation assumptions and contradictory existing tests.

Implementation follow-up, 1 December 2026: the owner subsequently authorized Phases 0–1. The [new baseline/scenario inventory](gameplay-phase-0-baseline.md) records the supported-toolchain rerun and distinguishes tested preservation from source-only evidence. Original Paranoid drag/script and approved day-request actions now have v3 checkpoint cycle/power/action/result identities, retained failed-command intent and atomically linked logs. The old original charge increment and duplicate later diff logging were removed from that path; copied powers and other producers remain unmigrated. These are immutable initial-resolution receipts, **not** the independent attack ledger/reversion or lifecycle fixes in B01–B26. Historical findings and decisions below are retained; see the [phase handoff](gameplay-implementation-plan.md#phase-handoffs) for current verification and remaining boundaries.

## How to use this audit

Read the owner decisions first. Use the roadmap comparison to find the relevant requirement, then the findings and character tables for implementation evidence and regression scenarios. Recheck source before making changes: line numbers and findings describe the baseline above.

Status and confidence are separate:

| Label | Meaning |
| --- | --- |
| Satisfied | The stated behavior exists within the identified scope; this does not imply physical or live hosted verification. |
| Partial | Some clauses exist, but the complete requirement does not. |
| Missing | The requested capability has no equivalent implementation. This is a feature gap, not automatically a pre-existing bug. |
| Contradicted | Existing behavior directly conflicts with an explicit roadmap rule, rulebook rule, or owner decision. |
| Confirmed trace | The relevant branches and state transitions demonstrate the discrepancy; no full browser reproduction is claimed. |
| Reproduced | A read-only executable scenario demonstrated the current result. |
| Potential | Evidence suggests a problem, but intended rules or a full execution path still need verification. |
| Decision | A gameplay ruling is needed; do not silently choose one. |

The audit compares implemented mechanics with the English rulebook entries, shared character registry, digital script and applicable PT/FR content. Translation/parity tests were run; this is not a new independent literary review of every translated sentence. Concise or deliberately vague player-facing wording is not itself a defect. Physical votes, raised hands, nominations and spoken announcements remain GM-led unless the application explicitly implements them.

Implementation follow-up, 2 December 2026: Phase 2A now uses a v4 current-cycle attack/protection/save ledger for pending death producers. B01's independent contributions and Little Girl source list, B03's protection priority/replay, pending B04 saves, B16's contextual execution, B19's common fire/Tetanus protection and B25's poisoned other-neighbour shot have implementation/regression evidence in the [Phase 2A handoff](gameplay-implementation-plan.md#2-december-2026--phase-2a-independent-attempts-and-protection). Direct pending source/status writers, fire death loops, generic late immunity reconciliation and phone red-X skipping were removed. Broader observation/source-lifetime work remains partial. Finalized-death/dependency correction (including Knight triggers), copy lifecycles/objectives and stable information results remain pending; no historical finding below is erased or treated as a physical playtest. The old dated source traces remain baseline evidence.

Implementation follow-up, 2 December 2026 ? Phase 3A: the [source-effect handoff](gameplay-implementation-plan.md#2-december-2026--phase-3a-source-effects-and-expiry) records checkpoint v6's originating applications, independent expiry, Gypsy transfer/correction and per-player Collector stores. B07's Vintner renewal/skip defect and B08's role-inferred expiry are addressed for migrated effects. Saviour/Collector-Saviour expiry retains independent protection; B18's permanent burn survives source death/access loss. Attempt observations, visits/catches, clothing and activity retain source contributions through correction. B15's poisoned-action guard is removed under D11 and replacement uses death-time Enemy history. Spy/Boy/Advocate histories are independent of other sources; Spy's current-cycle resend reuses its committed result. General B05/B17/B21 return/reset/queue/conversion work remains for 3B; relationship/objective and broad information findings remain for Phases 4?5. This does not close the full character audit or any physical playtest. Historical traces and all D01?D22 rulings are retained.

## Owner decisions recorded during this audit

Implementation follow-up, 3 December 2026 — Phase 4B: the [single-couple handoff](gameplay-implementation-plan.md#3-december-2026--phase-4b-traveller-copy-eligibility-and-the-single-couple) records checkpoint v9's relationship receipts, compact Cupid support and source-specific arrows. D23 applies at selection/acquisition, nested projection and recovery, while actual Grave Robber/Traveller exchanges remain available. D03/D07/D18–D20 now share the sole pair across original/Actor/Dog/Mime/Collector charges, private pair identification, optional supporter victory, protected identity checks and Secret Lover replacement. Erroneous relationship/action/death correction withdraws only dependent consequences, with GM review for an impossible replacement; legitimate source return retains the pair, support and prior grants. A replaced Lover retains private cover information through refresh/night boundaries until a deliberate later objective change. Obsolete singleton arrow/relationship writers were removed, and the arrow checkbox's separate activity writer was removed after failed-write browser reproduction. Five narrow ROADMAP implementation entries are checked; information/full-contextual/all-character audits and physical playtests remain pending. Concurrent owner Housemaid edits are preserved for the unstarted Phase 5. No backend catalogue, SQL migration, live write or physical playtest is claimed.

Implementation follow-up, 3 December 2026 — Phase 4A: the [identified-objective handoff](gameplay-implementation-plan.md#3-december-2026--phase-4a-one-effective-objective-and-identified-support) records checkpoint v8's shared effective-objective selector and specific Solo support identity. B14/D19–D20 now use the actual current objective for healthy/poisoned Harlot, with optional living/dead supporters of only that successful White Werewolf, Secret Lover/partner or sole couple. Surviving support cannot replace a dead White Werewolf. Dog follows repeated owner changes, including after owner death, while retaining independent transformation/override and power behavior. Translated GM controls identify the supported source player; own-phone projection and personal outcomes share the selector.

B24's signature now includes objective/source/support, ability, permanent life and relationship inputs. Prepared-LAN browser verification covers reconsideration after declined suggestions and correct living/dead supporter outcomes. Objective actions commit/revert their own use/log/dependent effects through the checkpoint command, including erroneous copied-acquisition correction. Superseded Harlot/Dog/phone/victory selectors and duplicate objective/use/log writers were removed; natural transformations and remaining relationship/protection/information operations keep distinct authority. Nine narrow ROADMAP entries were ticked and two stale Harlot clauses aligned with existing D20. Historical traces and D01–D22 remain unchanged. Phase 4B copied-Cupid protection, relationship-action provenance/corrections and pair identification remain pending, alongside later phases and physical playtests. No backend catalogue, SQL migration or live write was added.

Implementation follow-up, 2 December 2026 — Phase 3B: the [uses and return handoff](gameplay-implementation-plan.md#2-december-2026--phase-3b-uses-return-to-life-and-conversion) records checkpoint v7's common original/independent use access and legitimate revival allocation, including Judge/Accuser, exhausted Fox/Monkey, burned powers, Actor/Dog/Collector/Drunkard/Mime and player-keyed Traveller tracking. B05/D12 are addressed at this boundary; red-X/death correction does not allocate fresh uses. Current-cycle cost refunds cannot spend from a revived source's new allocation. Death-dependent role exchanges journal their allocation changes so correction restores the original spent uses rather than granting a fresh pool.

B17/D08 now use a durable approved Angel queue, with selected/resolved target and death identity, one use and same-command next-night settlement. Refresh recovers pending/completed state; a corrected death withdraws its dependent approval. Archangel remains immediate and has distinct EN/PT/FR notices. A returned Lover retains membership without immediately repeating the partner's earlier suicide trigger. B21's first-victim/global retention assumption is removed: each Vampire conversion owns its target/power retention choice and use/save/effect correction. Copies and turned/objective state survive legitimate revival; correcting one conversion preserves independent attacks and other objective changes. Collector-Dog gets the existing owner or an early-night owner choice, with fresh independent charges; source return ends Actor/Collector access without undoing legitimate permanent effects or refunding Collector activation. Copied Brothers join the existing family and its confirmed poison gate.

This completes Phase 3B only. The broader character-copy audit, single objective/support identity, copied-Cupid integration, information resolution and comprehensive contextual controls remain in Phases 4–7. Historical source traces below remain dated evidence, and D01–D22 are unchanged. No backend migration/catalogue, live write or physical playtest is claimed.

Maintenance follow-up, 2 December 2026: the owner requested that ordinary character/status implementation stop requiring database catalogue migrations. The [storage maintenance handoff](gameplay-implementation-plan.md#2-december-2026--storage-maintenance-follow-up) supersedes the Phase 2B backend gameplay-validation arrangement: SQL/LAN store a bounded, safe, versioned application payload; strict gameplay decoding remains in the app. Phone request namespaces are structural metadata rather than a list of implemented powers. Old migration files remain historical, but their gameplay validator functions are removed by the new migration. This changes no D01–D22 rule, current character, charge allocation or objective; Phase 3 remains pending.

Implementation follow-up, 2 December 2026 — Phase 2B: the [death/dependency handoff](gameplay-implementation-plan.md#2-december-2026--phase-2b-death-events-and-dependent-effects) records shared permanent-death finalization and current-cycle erroneous-death correction in checkpoint v5. It covers B04/B06's dependent deaths, B23's direct permanent-death contract, B26's turned Knight targets, D17's poisoned execution, independent delayed Tetanus and linked retaliation/inheritance/exchange/observation consequences. Legitimate return retains the original death and its consequences; source return removes copied access without refunding Collector activation. B09's first-poisoned-player scalar was removed from the shared Grave Robber settlement path. Death records retain Enemy/role/ability history for subsequent phases, but this does not complete B15's replacement behavior, B05's replenishment, source lifetimes, objective identity or durable information correction. The earlier audit tables remain dated baseline evidence. Only ROADMAP's Knight/Tetanus implementation entry is newly ticked; no owner decision or physical-playtest status changed.

These answers are authoritative for follow-up work. Implementation status is recorded in the dated phase handoffs; the tables below retain the original rulings.

| ID | Decision | Consequence |
| --- | --- | --- |
| D01 | A cycle runs **from the start of a night to the start of the next night**, including the intervening day and Tribunal. | Current-cycle reversions must use this boundary, including after refresh. No historical rollback is requested. |
| D02 | Applicable **non-one-time immunity takes priority over one-time immunity**. | Do not spend an Enemy's one-time protection when another applicable protection already prevents the attack. |
| D03 | Cupid arrows protect both members of the sole couple against all attacks and applicable suicides. | Each copied Cupid inherits that couple with independent charges; preserve identity protection against Secret Lover discovery. |
| D04 | An illusion affecting applicable indirect information produces a **confused script line**, like the established Bear behavior. | Apply this to Swan, Raven, Private Investigator and applicable copied powers; do not invent substituted alignment or activity counts. Identity reveals still follow their identity-specific rules. |
| D05 | A Harlot inheriting the Secret Lover objective **supports the existing Secret Lover and that partner**. | It is not a new independent Secret Lover objective. Store the supported objective's identity. |
| D06 | If everyone is permanently dead, use **Tie**; the owner expects this to be rare. | Reuse the existing tie mechanism. Do not infer a new winning faction or automatic winner selection. |
| D07 | Secret Lover checks the sole couple and cannot discover protected Lovers. | There is no choice between partners from different couples. |
| D08 | Angel resurrects the selected player **at the beginning of the following night**. | A daytime approval must queue the resurrection; it must not immediately revive the target. |
| D09 | Hunter/Soldier act **before poison appliers**; the owner explains that their action is therefore already poisoned when they perform it. | Preserve the pre-poison-step retaliation order and the applicable existing poison. Do not automatically move retaliation after the Witch or introduce a different poison snapshot rule. See P07 for timing cases that still need a regression. |

Additional owner rulings received on 1 December 2026 (these refine D04 where applicable):

| ID | Decision | Audit consequence |
| --- | --- | --- |
| D10 | Poisoned Vintner applies the same complete power to another randomly assigned target: both poison and immunity. | Existing redirected combined outcome is correct; B07 renewal/expiry remains a discrepancy. |
| D11 | ?If poisoned: No effect? always means poison has no consequence for that character's power. | Evil Cupid must still act normally while poisoned. The poison guard in his action branch is a confirmed contradiction, not an unresolved wording question. Apply this interpretation consistently wherever that phrase occurs. |
| D12 | Legitimate resurrection restores powers lost to Pyromaniac fire. | B05 includes restoring burned victims' powers. This does not authorize restoring burn merely because the Pyromaniac dies or loses copied access (B18). |
| D13 | Bunny reacts only to the collective group hunt and characters acting as Evil Witch. | Individual White Werewolf attacks and Vintner poison do not qualify. Copied Witch powers qualify. Current broad targeting flags must be separated by actual power/action source. |
| D14 | Illusions do not affect Housemaid. | Lack of Housemaid illusion handling is correct. Multiple poison distances and guaranteed-wrong poisoned answers remain separate questions. |
| D15 | Raven is confused only when an Illusionist chooses an Evil Being. | Refines D04 for Raven: an illusion on a non-Evil player must not cause confusion. Preserve illusion-over-poison priority for an applicable Evil-target illusion and verify copied Raven powers. Current any-living-illusion test is too broad. |
| D16 | If any of the three Brothers is poisoned, the attacked Brother dies, including a healthy attacked Brother with two otherwise surviving Brothers. | Existing family-wide poison gate is intentional. Do not replace it with an individual-only exception. Copied-family membership remains a separate audit question. |
| D17 | A poisoned Rusted Knight's execution applies Tetanus to another random player. | The execution branch's missing poisoned redirection is a confirmed discrepancy. The owner did not restrict the wrong target to non-Werewolves; review the ordinary poisoned death branch's non-Werewolf-only pool as well. |

Further owner rulings received on 1 December 2026:

| ID | Decision | Audit consequence |
| --- | --- | --- |
| D18 | A Lover may survive the last partner's dependent suicide through applicable immunity without gaining a new partner. Full protection also covers Servant and Gambler suicide. | Survival does not itself satisfy the Lovers' victory condition. Servant self-sacrifice must respect applicable immunity; its direct red-X assignment currently bypasses that check. Preserve separate successful save and prevented suicide outcomes. |
| D19 | Each character has only one objective. Solo objectives take priority, with the couple objective before single-survivor objectives. | Resolve objective changes into one effective objective. A Lover pursues victory with their partner in the sole couple. |
| D20 | Supporting characters may survive, but do not need to survive, for their supported objective to win. This is a global rule, including Cupid and Harlot supporting White Werewolf. Cupid may survive alongside only its own pair, not an unrelated winning pair. | Separate optional supporter survival from the required survival of the supported characters. Anchor every supporter to its specific objective instance. Revise earlier last-survivor assumptions and victory tests accordingly; do not require a Harlot supporter to die. |
| D21 | Copied-power interactions require case-by-case scenarios. Repeated Traveller roles are allowed after all Traveller types are in use. | Keep Q04 open only for concrete copy cases. Multiple same-role Travellers are supported game states, so singleton Collector and other per-role ownership assumptions need targeted checks. |
| D22 | Housemaid reports the all poisoned players. Poisoned information must always be wrong. | With several poisoned players, report all applicable poisoned player's distance, not only the closest. Random misinformation must exclude the correct answer. This also governs applicable poisoned information powers; retain established illusion precedence and Drunkard inversion. |

Owner balance ruling received on 3 December 2026, after the Phase 4A handoff:

| ID | Decision | Audit consequence |
| --- | --- | --- |
| D23 | No character may copy a Traveller role. Actor and Dog cannot select Travellers as copy targets. Grave Robber may still exchange actual roles with a Traveller because an exchange is not copying. | Enforce target/acquisition eligibility across original, copied, random and nested copying paths. This restricts the copied role, not the copier: Collector may still copy eligible non-Traveller roles. Preserve real Grave Robber exchanges and their recovery/correction behavior. Implement as the first substep of Phase 4B; replace obsolete copied-Traveller tests with eligible-role coverage. |

Phase 4B implements this approved rule; see the [handoff](gameplay-implementation-plan.md#3-december-2026--phase-4b-traveller-copy-eligibility-and-the-single-couple). Earlier permissive source traces and Phase 4A's copied-Harlot regression describe the previous rules and must not override D23. Repeated Traveller assignment under D21 remains permitted. ROADMAP's separate balance checkbox is checked; no existing completed implementation requirement is reopened.

D03 and D07 deliberately distinguish attack protection from relationship discovery. A relationship model must represent both. D07 should not be reduced to “any shield makes the entire player undiscoverable.”

Remaining narrow decisions are listed at the end. Unanswered details are not permission to rebalance a character.

Owner follow-ups during Phase 5, 3 December 2026 (supersede conflicting baseline prose and tests):

| ID | Decision | Implementation consequence |
| --- | --- | --- |
| D24 | Poisoned Monkey receives another current character's identity, alive or dead. | Allow Evil false identities too; exclude the actual answer and preserve illusion priority. Do not expand its player-facing poisoned description. |
| D25 | Washerwoman is confused by an illusion; Gypsy ignores illusions. | Show confusion and the existing illusion icon, without the target's clothing. Keep Gypsy's real poison-transfer behavior. Summarize relevant illusion effects on the Illusionist card, not Washerwoman's. |
| D26 | Housemaid sees every poisoned player in each half-circle until the first illusion blocks that direction. Count only living seats, from Housemaid's seat. | Supersedes D14 and refines D22. Poison at clockwise distances 1, 2 and 4 with an illusion at 3 gives [1, 2]; without the illusion, [1, 2, 4]. Retain duplicate distances for distinct people and count an opposite seat once. No longer an illusion exemption. |
| D27 | Powers consider only living players unless the rulebook explicitly includes dead players. | Red-X remains alive. Keep explicit Ghost exceptions, including Priest confession and Fortune Teller information; restrict ordinary Monkey/Gambler selection, Spy observations and Mime acquisition. Preserve the explicit dead-or-alive Monkey misinformation pool. |
| D28 | Spy cannot be in a game containing every playable character identity. | Reject full-catalogue setup/delivery and late joins completing it while Spy is present; random eligibility and application recovery enforce the same rule. Retain its absent-card poisoned rule, without an invented fallback. |
| D29 | Travellers cannot be executed; exile overrides every immunity. | Retain the existing shared menu's execution exclusion and direct administrative exile, add guards to execution adapters, and verify shields are not consumed and death powers are not triggered by exile. |
| D30 | Random fixed Evil is capped at ceil(players / 3); Evil plus Flexible may exceed that by one Flexible slot only. White Werewolf is excluded from Evil. The GM can choose initial Traveller alignment. | Count printed Flexible/Villagers-Flexible roles and actual Evil, including the hidden Werewolf Tamer. Preserve other draft constraints and manual freedom. Edit Traveller alignment only during initial assignment, await persistence before confirmation, and retain the draft after refresh. |
| D31 | Swan shares Raven's illusion scope: only an illusion on a living Evil Being causes confusion. | Refines D04 for Swan. Non-Evil or dead illusion targets leave its village-wide adjacent-Evil-pair count usable. Applicable Evil illusions still precede poisoned misinformation, including copied Swan powers. |
| D32 | Housemaid ignores illusions completely: the Illusionist hides role information, not poison. | Supersedes D26's blocking rule and restores the Housemaid exemption in D14. Report all living poisoned players' distances irrespective of illusions on Housemaid, targets or intervening seats; preserve equal distances, opposite-seat deduplication and wrong poisoned information. Remove the interaction from the Illusionist summary in all languages. |

D32 supersedes D26's Housemaid blocking rule, restores D14's illusion exemption and retains D22's all-poison distances within D27's living-player domain. D26's examples and the original Phase 5 handoff describe superseded behavior. The owner's corrections to Monkey and Washerwoman rulebook wording are preserved. Phase 5 is implemented and verified; see the [information/observations/balance handoff](gameplay-implementation-plan.md#3-december-2026--phase-5-information-observations-and-approved-balance). B02 attempted-event observations, B10-B11 illusion handling, B12-B13 stable independent results and B18/P03 clothing contributions now have focused and browser evidence. The final full suite passed 74 files / 770 tests, with independent LAN/hosted recovery checks. Checkpoint v10 replaces per-eye transient/room-wide writers with saved private results; the application owns gameplay semantics without a backend catalogue. Full character/contextual audits remain pending for Phases 6-7. Stop before Phase 6. No physical playtest is implied.

Implementation follow-up, 3 December 2026: D31 is applied through the shared `resolveObservation` predicate for Raven and Swan. Original/Mime/Actor/Dog script tests cover non-Evil, living Evil and dead Evil illusions, independent poison and confusion priority. The concise EN/PT/FR Illusionist summary groups Raven with Swan; no Swan-card detail was added. See the [Swan follow-up](gameplay-implementation-plan.md#3-december-2026--swan-illusion-scope-follow-up). Earlier broad Swan-confusion wording is historical and superseded. Phase 6 remains unstarted.

Implementation follow-up, 3 December 2026: D32 removes Housemaid's illusion checks from shared `resolveObservation`, including receiver exclusion and directional stopping. Distances and poisoned misinformation now ignore illusions for originals and copies. Removed the three localized Illusionist-summary sentences without adding an unnecessary exemption line to Housemaid's card. See the [Housemaid follow-up](gameplay-implementation-plan.md#3-december-2026--housemaid-ignores-illusions-follow-up). Earlier blocking tests/requirements are superseded; Phase 6 remains unstarted.

Owner rulings after the focused Phase 7 review, 3 December 2026 (subsequently authorized for focused implementation):

| ID | Decision | Implementation consequence |
| --- | --- | --- |
| D33 | A permanently dead poisoned wolf does **not** suppress the collective hunt. | Exclude permanently dead wolves from pack poison contributions; retain red-X activity and distinct Dog/Mime handling. D27 already prohibits selecting a permanently dead player for fresh ordinary poison. Existing poison applied while alive may remain until its originating expiry; do not erase all dead players' poison and break applicable Ghost retaliation. |
| D34 | Gambler does **not wake on the first night**. | Remove the first-night wake/action from digital and analogue scripts and prevent first-night interaction through equivalent action paths. Do not introduce a first-night suicide exemption or change later-night Gambler behavior. |
| D35 | When Secret Lover is poisoned, a script line announcing betrayal appears during **Tribunal**. | Remove the current Lover-membership prerequisite and place the announcement in Tribunal rather than the night script. This announcement does not imply a successful discovery/replacement or reveal private identities. |

The owner subsequently resolved Q2/Q3 and explicitly authorized all focused closure changes:

| ID | Decision | Implementation consequence |
| --- | --- | --- |
| D36 | Poisoned Evil Sister conversion changes the character into an actual Werewolf, including a copying Bone Collector: the player is no longer the copying character, so the old power expiry no longer applies. | Replace original/copied Sister identity with `e01` and end that player's former Actor/Dog/Mime/Collector allocation. Keep legitimate permanent conversion through poison expiry, source return, night boundaries and resurrection; preserve independent relationships/objectives. Erroneous current-cycle causes remain correctable. |
| D37 | Grave Robber exchanges resolve sequentially in script order, using each player's current role at the moment of the exchange. Mime acts first in the example. | Ben/Mime first exchanges with Cara/Bear Tamer: Ben becomes Bear Tamer and Cara becomes Mime. Alice/Grave Robber then exchanges with Cara's current Mime role: Alice becomes Mime and Cara becomes Grave Robber. Preserve actual source identity, independent allocations and the existing Actor-Dog exchange representation. There is no first-claim exclusion or GM-selected winner rule. |

All Q1–Q5 are resolved. See the [focused implementation handoff](gameplay-phase-7-closure-review.md#implementation-handoff) for delivered behavior and actual checks. These decisions authorize the bounded closure slice, not a new comprehensive audit or release; physical acceptance remains separate.

## Evidence map

| Area | Main implementation evidence |
| --- | --- |
| Playable membership and traits | [roles.ts](../src/lib/roles.ts), [rolePresentation.ts](../src/lib/rolePresentation.ts), [rulebookContent.ts](../src/lib/rulebookContent.ts) |
| Durable mechanical state | [gmGameState.ts](../src/lib/gmGameState.ts), especially `createGMGameState`, `encodeGMCheckpoint`, `decodeGMCheckpoint` |
| Attack, death, resurrection | [GMRoom.tsx](../src/pages/GMRoom.tsx#L2725): `findClosestWerewolf`, `applyPlayerStatusChange`, `handleExecute`, `handleShamanDrop`, `settleEndOfNight`, `applyTribunalEffects`, `settleNextNight` |
| Immunity | [immunity.ts](../src/lib/immunity.ts), plus `isWerewolfAttackSource` and the separate fire/Tetanus paths in GMRoom |
| Effects and corrections | [GMRoom.tsx](../src/pages/GMRoom.tsx#L1153): `getAvailableEffects`, `toggleEffect`, `applySourcedEffect`, `clearEffectsFromDeadSources`, `applyDragAction`; [PlayerStatusPopover.tsx](../src/components/game/PlayerStatusPopover.tsx) |
| Copying and objectives | [actor.ts](../src/lib/actor.ts), [dogWolf.ts](../src/lib/dogWolf.ts), [drunkard.ts](../src/lib/drunkard.ts), [alignment.ts](../src/lib/alignment.ts), [harlot.ts](../src/lib/harlot.ts) |
| Script and information | [nightScript.ts](../src/lib/nightScript.ts), [NightScript.tsx](../src/components/game/NightScript.tsx), [phoneActions.ts](../src/lib/phoneActions.ts), [usePhoneActions.ts](../src/hooks/usePhoneActions.ts), GMRoom reveal builders at approximately lines 5742–6290 |
| Special mechanics | [colossus.ts](../src/lib/colossus.ts), [archangel.ts](../src/lib/archangel.ts), [prophecy.ts](../src/lib/prophecy.ts), [washerwoman.ts](../src/lib/washerwoman.ts), [gameRules.ts](../src/lib/gameRules.ts), [killerCard.ts](../src/lib/killerCard.ts) |
| Victory | [victory.ts](../src/lib/victory.ts); GMRoom `victoryPlayers` and automatic suggestion effect at approximately lines 6574–6630 |
| Recovery and backend boundary | [useGMGameState.ts](../src/hooks/useGMGameState.ts), [useGMCheckpoint.ts](../src/hooks/useGMCheckpoint.ts), [gmCheckpointClient.ts](../src/lib/gmCheckpointClient.ts), [gmRosterProjection.ts](../src/lib/gmRosterProjection.ts), [LAN commit](../server/lan/server.mjs#L402), [hosted migration](../supabase/migrations/20261130172440_durable_gm_checkpoint.sql) |
| Ordinary visibility | [PlayerView.tsx](../src/pages/PlayerView.tsx), [RoomDisplay.tsx](../src/pages/RoomDisplay.tsx), [RevealModal.tsx](../src/components/game/RevealModal.tsx), [privacy and recovery design](privacy-and-gm-recovery-proposal.md) |

## Roadmap requirement comparison

The first column identifies the corresponding top-level checkbox by its baseline ROADMAP line. Each row includes its subordinate requirements; “Partial” must not be treated as completion of those clauses.

### Death and resurrection

| ROADMAP line and requirement | Status | Evidence and outstanding behavior |
| --- | --- | --- |
| 35 Multiple independent attacks | Contradicted | One `killSources[victim]` and one `killSourcePlayerIds[victim]`; no per-attempt outcome records. Later attacks overwrite earlier causes. B01. |
| 44 Record immunity-prevented attempts | Partial | Night alert and damaged clothing can survive a prevented attempt, but no durable attack identity/outcome or matching game-log event exists. B01–B02. |
| 49 One-time immunity with repeated attacks | Partial / contradicted | A first attack consumes a shield and a later GM attack can kill; replay/reversion is absent and overlapping shields violate D02. B03. |
| 54 Shaman saves all attacks so far, preserves attempts and Tetanus | Partial | Clears the current red-X and leaves night targeting/Tetanus; a later attack can mark again. Independent saved attacks are unrepresentable and Lover suicides are not reliably reconciled. B04. |
| 60 Applicable overlapping immunities | Contradicted | Shared helper distinguishes full versus Werewolf-only, but priorities, fire and source-specific expiry are inconsistent. D02–D03, B03, B18–B19. |
| 66 Red-X versus permanent death | Partial | Dawn/next-night settlement and many script checks preserve the distinction; Little Red uses permanently dead Hunter. Several attack selectors reject red-X and cannot satisfy multi-attack requirements. B01; P07. |
| 75 Resurrection versus erroneous-death correction | Missing | Both use the same alive transition. No death instance or dependency reconciliation exists for Rusted Knight, Hunter, Actor, copying, Lovers or logs. B06; M01. |
| 81 Restore limited powers on resurrection | Contradicted | Angel/Archangel reset a subset; manual resurrection does not, and several original/copied state stores are omitted. B05. |
| 86 Retain turned status and changed objectives | Satisfied within current model | Alive transition retains effects and `alignmentOverrides`; it does not restore original alignment. Relationship/objective instance gaps remain separately. B14, B21. |
| 92 Rusted Knight and Tetanus | Partial | Delayed Tribunal death, Shaman preserving Tetanus, and legitimate Knight resurrection retaining it exist. No death-specific correction; multiple causes collapse and immunity paths differ. B06, B19. |
| 100 Grave Robber exchange and resurrection | Partial | Actual role swap exists: the dead victim becomes Grave Robber. Preserve this. Poison check, charges/objectives and competing copied swaps need work. B09; P04. |

### Poison and information

| ROADMAP line and requirement | Status | Evidence and outstanding behavior |
| --- | --- | --- |
| 109 Binary poison with independent sources; no Manual Poison | Partial / contradicted | `poisonTargetsBySource` and set of its values preserve binary overlap. Keys identify a player, not successive power instances. Generic `manual` application/removal exists. B07–B09; M02. |
| 117 Gypsy transfers all poison sources | Satisfied for transfer; partial overall | Loops through every matching source, preserving source keys and Mime expiry target metadata. Source-specific expiry and corrections remain incomplete. B07–B08. |
| 123 Poison does not change victory eligibility | Satisfied for direct checks | Victory evaluation never tests poison; objectives and permanent-alive projection drive it. Legitimate poison-triggered transformation remains a separate gameplay effect. |
| 129 Poison interactions across characters and copies | Partial | Drunkard inversion, Witch immunity, Sister transformation and Harlot direction exist. Vintner duration, source instances, copied state and corrections remain inconsistent. B07–B10; P01–P03. |
| 137 Illusion priority over poison | Contradicted | Fortune Teller, Little Girl, Monkey, Spider, Lamplighter, Werewolf Seer and Spy have poison-first or poison-overwrite paths. B10. |
| 143 Every applicable information power affected by illusions | Partial / contradicted | Priest, Gambler, Mime, Boy and several animal checks have handling. Swan and Investigator ignore illusions; existing Bear/Raven/Bunny poison branches override confusion. D04; B10–B11. |
| 155 Reopen/resend preserves resolved information; GM correction | Partial | Six phone reveal modes cache results locally. Several broadcast reveals regenerate, Spy advances history, Mime resets copied state, and no deliberate result replacement control exists. B12–B13; M05. |
| 161 Washerwoman events, immunity, transfer and corrections | Partial | Four clothing classes, multi-attributes, source poison stains, persistent char and confession cleaning exist. No event-specific removal; some paths bypass attack clothing. B02, B18; P03. |
| 167 Bunny attempted attacks and poison, even after saves | Partial | `nightTargetedPlayerIds` survives immunity and Shaman. It merges sources and also receives other events, so cannot enforce precisely scoped triggers/reversions. B02; P03. |
| 169 Little Girl every successful source, excluding saved/prevented/reverted | Contradicted | Distinct source labels exist, but only one cause is retained, phone hunt may skip an already-red-X target, and poison overrides illusion. B01, B10. |

### Copying and Harlot

| ROADMAP line and requirement | Status | Evidence and outstanding behavior |
| --- | --- | --- |
| 182 Complete copied-power audit | Partial implementation; audit recorded here | Separate Actor/Mime/Dog/Collector/Drunkard stores exist; no uniform guarantee for source effects, targets, objective identity, renewal or revival. Character tables and B05, B08, B13, B18, B20–B21. |
| 192 Character-specific script placement | Largely satisfied / partial | Dog retains independent lines with owner-specific wording; Mime substitutes at Mime's position; Actor inherits a dead idol; Collector gets separate lines. Do not replace these with one universal ordering rule. Exceptional acquired first-night powers remain incomplete. R01; P04. |
| 202 Independent charges, targets, disabled state, results | Partial | `ActorPowerState` and Dog states separate many charges. Spy visitation, Boy history and relationships still use shared effect markers; not all copied information gets independent results. B13, R01; P04. |
| 204 Retain/remove effects correctly when copy is lost | Partial | Relationships are not universally cleared, but cleanup is based on current role/source death rather than originating power lifetime. Permanent burn can be removed; some expired copy effects remain. B08, B18, B20. |
| 209 Idol resurrection removes Actor copy but retains legitimate effects | Partial | Alive transition clears Actor copy and its power state; no erroneous-death restoration or effect-lifetime reconciliation. B06, B18. |
| 213 Collector resurrection/expiry/spent power interactions | Partial | Fresh copied state, expiry and removal when copied player revives exist. Revival also clears the once-per-game used marker; intended reuse needs ruling. Copied Dog state can inherit spent charges. P04. |
| 215 Vampire converts copied-power character | Partial / contradicted | Turned status persists and powers can be retained. Keep-power uses one global flag/first victim and conversion does not reset target charges. B21. |
| 222 Harlot current objective, independent of power | Partial / contradicted | Reads objective projection, not only base power; a normal Lover's objective is still represented by `lover`, which this resolver does not inspect. B14. |
| 224 Harlot supports specific Solo objective | Contradicted | No supported person/couple identity. White Werewolf handling can award a surviving Harlot that objective after the real White Werewolf dies. D05, B14. |
| 232 Poisoned Harlot shares objective machinery | Satisfied structurally / partial semantically | Both directions use `resolveHarlotChange` and `applyPlayerAlignment`; both inherit objective-model limitations. B14. |
| 234 Turn Evil/Villager/Solo controls | Partial | Corrections preserve powers, but Solo labels contain `s01`, `s02`, `as01b`, and instances are absent. M04. |
| 239 Dog follows current owner objective repeatedly, after death | Satisfied for ordinary following / partial overall | Objective mapping recomputes without requiring a living owner. Independent transformations/overrides deliberately take precedence. Couple-specific support cannot be expressed yet. R01. |

### Lovers and contextual controls

| ROADMAP line and requirement | Status | Evidence and outstanding behavior |
| --- | --- | --- |
| 250 Single Lover couple | Satisfied for membership | Preserve the existing two-member pair. Multiple pairs and colored relationship hearts are not required. R01. |
| 256 Actor inherits Cupid couple | Partial | Independent arrow charges exist; inherit the existing couple and show its members on the applicable device. No new pair setup. R01. |
| 263 Dog supports owner's couple, own arrows, no new pair | Partial | Dedicated script behavior and independent charge state exist. Target/protection representation is global. Preserve the existing no-new-couple behavior. |
| 269 Single-couple membership | Satisfied for the two-member limit | Preserve the existing maximum of two Lovers. Copied Cupid inherits the pair rather than selecting additional Lovers. R01. |
| 277 Dependent Lover suicide | Partial | Reconcile the partner's dependent suicide when a death is saved or reverted; preserve independent attacks and applicable protection. B04. |
| 291 Secret Lover across the single couple | Single-couple scope | Preserve one pair; copied Cupid powers inherit it with independent charges and show its members on their devices. Source-specific corrections and supported-objective identity remain required. |
| 296 Couple supporters may survive with winning couple | Partial | Role `s01` supporters can coexist with the pair, including projected Dog/Actor/Harlot objectives. Ensure all supporters pursue the correct objective independently of their powers and may win while dead. B14, R01. |
| 302 Source-specific pair protection, correction and victory | Partial | Existing single-pair membership is sufficient; protection applications need their own source/action provenance so removing one does not clear another. Apply D03 and D07. |
| 310 Resurrection preserves relationship, revives selected only | Satisfied for settled pair / partial for pending deaths | Alive transition retains `lover`, does not revive partner, and settled dead partner alone does not retrigger suicide. Lone Lover is blocked from Lovers victory. Pending dependent deaths still need reconciliation. B04. |
| 322 Compact contextual menu, dynamic sources and submenus | Partial | Circle/list share the compact popover and some role-aware effects. No source/instance submenus or retained action-specific Revert entries. M01–M05. |
| 333 Source-specific Kill and Manual Override | Missing | Generic Kill and character drag/script actions exist; no unified source picker or deliberate immunity override. B01, M01. |
| 344 Separate Perma-Kill and Override | Partial / contradicted | Perma-death is only offered after red-X and directly bypasses ordinary attack checks. No separate live-target category or override distinction. B23. |
| 351 Source-specific Poison; no Manual Poison | Contradicted | Drag/phone knows source player; status popover applies generic `manual` and can remove all sources. M02. |
| 364 Source-specific immunity, relationship and other effects | Partial | `applySourcedEffect` retains some overlapping effects. Manual toggles have global/singleton behavior and cannot identify each originating power. B08, R01, M03. |
| 372 Every character's outcomes manually applicable/correctable | Partial | Many useful drag actions, markers and usage boxes already exist. Missing source correction, delayed queue, dependent rollback and deliberate information replacement are detailed below. |

### Reversions and victory

| ROADMAP line and requirement | Status | Evidence and outstanding behavior |
| --- | --- | --- |
| 390 Current-cycle action-specific reversions | Missing | State toggles do not identify the applied action or its dependants. M01. |
| 399 Revert unsuccessful attack and restore consumed shield | Missing | No attack record remains to select; alert/clothing are additive. B02–B03. |
| 406 Reversions and usage boxes share authoritative usage state | Partial | Normal actions and copied stores update many boxes; manual effects, resetting boxes and undoing effects are not one operation. B22. |
| 414 Erase erroneous action and dependent log rows | Missing | Log mostly records state differences and adds resurrection/effect events. No action dependency/removal contract. B02, B22. |
| 421 Reversion limited to consistent current cycle | Missing; decision resolved | D01 establishes the boundary; current state has no cycle-scoped action record. |
| 428 Durable applying/reverting, same hosted/LAN behavior | Partial | Existing checkpoint revision/idempotency contract is useful, but no reversion ledger exists. Phone session/cache and some log derivation remain outside atomic gameplay commits. P05. |
| 440 Every automatic victory | Single-couple scope | Preserve one pair; copied Cupid powers inherit it with independent charges and show its members on their devices. Source-specific corrections and supported-objective identity remain required. |
| 451 No lone Lover victory | Satisfied for single pair | Requires both members of the sole couple to remain alive; a lone resurrected or protected Lover cannot win alone. |
| 456 Dead White Werewolf supporter may win | Partial | A dead Harlot with role projection `s02` can belong to that winning group, but the actual supported White Werewolf is not anchored. B14. |
| 458 Reconsider suggestions on changed state | Partial | Memo/effect tracks current players/objectives/alive state. Signature omits some inputs that influence victory. B24. |
| 460 Decline must not suppress later valid victory | Partial | Decline is scoped by kind/signature rather than permanent. Missing signature fields can still suppress a changed valid state. B24. |
| 462 Simultaneous final deaths | Partial; decision resolved | Detector returns no suggestion for zero survivors; manual Tie with selectable winner groups already exists. D06: use Tie, not an invented faction winner. Automatic tie prompting is not implemented. |

### Audit, documentation and preservation requirements

| ROADMAP line and requirement | Status | Evidence and limit |
| --- | --- | --- |
| 466 Every playable character across full lifecycle | Audit documented; runtime verification partial | All 69 roles below, shared findings and backend limits. Not exhaustive execution of every combination or all physical devices. |
| 487 Concrete issues and regression tests | Partial | Reproductions and test targets documented. No test files added because this request explicitly forbids implementation changes. |
| 497 Correct intended information audience | Partial | Narrow phone projections and by-player reveals exist; ordinary roster omits other secret roles; shared display starts with log closed. Reveal recovery and target-eligibility leaks need checks. P06. |
| 505 Physical desktop/touch/multiphone playtests | Not performed | New contextual controls are not implemented. See verification queue. |
| 516 Lover protection | Single-couple scope | Preserve one pair; copied Cupid powers inherit it with independent charges and show its members on their devices. Source-specific corrections and supported-objective identity remain required. |
| 522 Harlot Secret Lover objective | Resolved | D05. |
| 527 Solo supporters with the single couple | Single-couple scope | Preserve one pair; copied Cupid powers inherit it with independent charges and show its members on their devices. Source-specific corrections and supported-objective identity remain required. |
| 533 Copied Cupid playtest | Single-couple scope | Preserve one pair; copied Cupid powers inherit it with independent charges and show its members on their devices. Source-specific corrections and supported-objective identity remain required. |
| 544 Everyone dies outcome | Resolved | D06. |
| 551 Update AGENTS after agreed, verified implementation | Deferred as required | Existing invariants remain; detailed audit lives here. No implementation verified for new rules, so no AGENTS rewrite. |
| 571 Mandatory full character lifecycle | Partial | Existing adding-character checklist covers registry, scripts, translations and tests; it does not specify all requested action/source/correction lifecycle requirements. |
| 593 Preserve player-facing style and ambiguity | Satisfied by this audit | No rulebook prose was rewritten or broadened. |
| 603 Minimal necessary player-facing amendments | Deferred | Candidate contradictions are identified; no editorial changes made. |
| 614 Group shared interaction wording concisely | Deferred | Keep exact mechanics here; no new public wording required for the audit. |
| 622 Standalone/app EN/PT/FR consistency | Satisfied structurally / verification partial | Shared `RULEBOOK_CHARACTERS` and localized script definitions; existing parity tests pass. No new text introduced. |
| 629 Review rulebook changes independently | Satisfied by scope | No player-facing rulebook changes proposed as automatic consequences of this audit. |
| 638 Preserve architecture, both modes, art and repo scope | Satisfied by scope | Documentation-only change; no cleanup, dependency update, infrastructure or artwork changes. |

## Confirmed gameplay discrepancies

The B01–B26 descriptions below record the **1 December baseline**. Their present-tense headings do not describe the final code. The [Phase 7 reconciliation table](gameplay-phase-7-verification.md#audit-discrepancy-reconciliation) supplies current authority/tests and separate pending limits; do not reintroduce an old writer or undo an approved fix based on these historical traces.

These entries give reproducible starting points and distinguish missing roadmap features from existing incorrect behavior. “Trace” means source inspection of the specified path; a physical or full browser reproduction is not implied.

### B01 Independent attacks are overwritten or never applied

**Confirmed trace; target eligibility reproduced.** GMRoom `applyPlayerStatusChange` overwrites the victim's source and attacker on every successful red-X application. `useGMPhoneActions.resolveHunt` and `sendGM` deliberately skip `onAction` when the chosen target already has red-X. Hunter/Soldier/White Werewolf phone targets reject red-X; White Werewolf helper input also treats pending victims as not alive.

Reproduction: mark A with a Hunter attack, then attack A through the GM hunt, Hunter or White Werewolf controls. Depending on the path, the later attack is skipped/rejected or replaces the first. Little Girl cannot report the three distinct successful sources. Reverting one source while preserving another is impossible. Keep pending-victim secrecy when fixing this; disabling a selectable seat can itself reveal a pending death.

Regression: three independent successful attacks on A; first prevented then successful repeated attack from the same power; save all attacks so far, attack again; revert one and retain the other; round-trip the records through a checkpoint.

### B02 Prevented attacks and their dependent information have no action record

**Confirmed trace.** Some attempts mark `nightTargetedPlayerIds` and damaged clothes before immunity returns. This is useful existing behavior. The log's death-diff observer only records a transition into red-X, so a prevented attack has no corresponding attack/outcome entry. A second successful attack on an existing red-X likewise need not produce a death-diff row. There is no specific attempt to revert or use as the cause of clothing/alert entries.

Regression: attack immune A; confirm no red-X, an attempted/prevented log outcome, correct Bunny/Washerwoman information, then revert that exact attempt without removing another legitimate attempt's information.

### B03 Overlapping protection spends one-time immunity unnecessarily

**Reproduced in `resolveProtectedDeaths`; also present in the direct attack path.** A victim with `immunity_full` and `immunity_onetime` is saved, but the one-time flag is deleted. D02 now explicitly rules this out. The current helper also cannot restore/replay subsequent attacks after reverting the consuming attempt.

Regression: each applicable full/Cupid/Werewolf-only protection combined with a one-time shield; only the first applicable protection should be used. Werewolf-only protection must not block a different uncovered attack. Reversion must reconcile later attempts.

### B04 Shaman does not reconcile the pending Lover suicide chain

**Confirmed trace.** `handleShamanDrop` uses the generic alive transition. That transition does not remove a partner's pending `s01-suicide`. The global Lover effect then sees that partner's red-X and can mark the newly saved Lover with suicide again. `resolveProtectedDeaths` cancels partner suicide only for a save it performed itself; it does not identify the Shaman save as the originating cause being removed.

Reproduction: attack Lover A, allow B's dependent red-X, then Shaman-save A. Inspect the pending suicide states before dawn. The required outcome is cancellation of consequences caused only by the saved attack, while any independent attack remains. Tetanus must remain; it is a different event.

### B05 Resurrection does not consistently replenish powers

**Confirmed trace.** `resetUsesForRoleId` omits Judge, Accuser, Actor idol changes and Traveller use stores. `resetUsesForRole` resets an active Actor copy, but not Dog, Collector, Drunkard and other independent stores consistently. Manual alive/resurrection does not call either reset helper. No general handling restores powers disabled by fire or resolves every “applicable power availability” case.

Reproduction: spend a Judge/Accuser's two uses, kill permanently, resurrect with Angel/Archangel; the count remains spent. Repeat with a Dog's copied Shaman charges and with manual resurrection. Separate legitimate resurrection from red-X correction: only the former gets a fresh full allocation. D12 confirms that resurrection also restores powers lost to fire; other disabled-power cases remain separate acceptance questions.

### B06 Death correction cannot undo Tetanus or other dependants

**Confirmed capability gap.** The alive transition intentionally leaves a Knight's existing Tetanus in place, which is correct for legitimate resurrection. There is no separate erroneous-death correction path that can remove just that death's Tetanus, Hunter trigger, Actor inheritance, Lover suicide or other dependent consequence. `tetanusSourcePlayerIds` is one source per target, not one death/power instance; `rustedKnightLinkedDeath` is a singleton.

Regression: two Knight power instances affect different targets or the same target. Correct one erroneous death while retaining unrelated Tetanus; legitimately resurrect the Knight and retain both valid earlier effects.

### B07 Vintner poison does not have a reliable one-day-one-night lifetime

**Confirmed trace.** `settleNextNight` removes Vintner `immunity_full`, but does not expire its poison source. Poison cleanup elsewhere primarily handles dead sources and Mime-Witch expiry. Skipping the Vintner next night can leave the previous poison active. Applying Vintner to the same target calls the poison/effect toggles again and removes existing poison/protection rather than renewing a new night's use.

Regression: Vintner selects A, next night declines; old poison and immunity expire at their intended boundary. Select A on consecutive nights: A remains poisoned/protected by the new use. Repeat through phone and GM drag, with another Witch source on A and after Gypsy transfers the poison.

### B08 Source-player tracking is not power-instance tracking

**Confirmed structural gap.** Poison/illusion maps use source player IDs; `sourcedEffectTargets[source][effect]` stores at most one target of an effect. There is no originating role instance, application time or expiry attached to most effects. An Actor changing copied powers, a Mime changing role, or a Collector expiring can leave an effect associated with a different current role. `clearEffectsFromDeadSources` infers cleanup from the source's current role or owner's role.

This is not a reason to delete all effects on copy loss: permanent objective changes, relationships and burns may remain legitimate. Regression must specify each originating power's lifetime and compare original, Actor, Dog, Mime and Collector application/removal independently.

### B09 Grave Robber settlement checks only the first poisoned player

**Confirmed trace.** The action branch correctly calls `isPlayerActingPoisoned(a05Id)`, but the permanent-death and dawn swap branches compare `poisonedPlayerId !== a05Id`. That variable is only the first value of the poison set.

Reproduction: Grave Robber chooses a pending victim while healthy; a later poison source poisons the Robber, with another player already first in `poisonTargetsBySource`. At dawn, the scalar test can still allow the swap. The same state with only the Robber poisoned behaves differently. Establish the intended settlement-time poison rule, then replace scalar checks with the appropriate source-aware condition; do not assume that original selection should automatically be erased by later poison.

### B10 Illusion loses to poisoned misinformation in several powers

**Confirmed trace; Monkey path reproduced.** Fortune Teller's modal prefers `fakeMap` over illusion per card. Little Girl and Spider take an entire poison branch before illusion handling. Lamplighter and Werewolf Seer use poison before `else if illusion`. Spy's poison branch does not select an underlying target to which illusion precedence could apply. Monkey starts with `a06` for an illusion, then replaces it with a non-evil false card when poisoned. Bear, Raven and Bunny script variants also check poison before confusion, including Dog/Mime variants.

Regression: a poisoned Fortune Teller sees two dead characters, only one an illusion; that card must be Illusionist and the other false. Repeat for original and copied powers, including identity and indirect information. Do not make a whole multi-card reveal uniformly Illusionist or uniformly false. Decide the underlying Spy target before evaluating its information rules.

### B11 Swan and Investigator do not react to illusions

**Confirmed trace; Investigator path reproduced.** `getSwanDynamicText` counts adjacent Evil pairs and applies poison, without consulting illusions. `resolveInvestigatorReveal` counts activity and applies poison, also without consulting illusions. Under D04 an applicable illusion must produce confusion, including in copied powers.

The Swan currently observes the village's adjacent Evil pairs, not a selected group. The roadmap's example about “selected players” must not silently turn Swan into a targeted power. Preserve its defined information scope while adding confusion.

### B12 Several reveal controls reroll or reapply on reopen

**Confirmed trace.** Fortune Teller regenerates fake roles; Little Girl rebuilds random misinformation; Lamplighter chooses a new character/answer; Spider rebuilds false cards; Spy consumes another unseen player; Mime selects a new role and resets `mimePowerState`. These handlers have no stable resolved-action lookup. In contrast, Monkey/Fox/Investigator/Washerwoman/Gypsy/Gambler phone sessions cache resolved results and support reopening during the same context.

Regression: resolve once, close, resend and refresh; keep the same result and charges. A separate intentional correction must replace the result without accidentally rerolling every recipient or restoring a consumed copy. Lost broadcasts must be recoverable without resolving a new action.

### B13 Spy and some copied histories are shared

**Confirmed trace.** Spy stores `spied_on` on the observed player globally. Any Spy power instance then excludes that player. Independent per-receiver information results do not give independent visitation history. Boy uses shared `accused`/`accused_next`, with a second shared set for Dogs rather than a set for each actual Boy power instance.

Reproduction: original Spy sees A, then an independent copied Spy tries to receive its first information; A is already excluded. Separate each power's history where the rules require independence. Do not reset one copy's history by clearing another's legitimate observations.

### B14 Harlot lacks the identity of the objective being supported

**Confirmed trace; White Werewolf outcomes reproduced.** `resolveHarlotChange` passes a role-shaped objective. A normal Lover still has its base role in `objectiveRoleAssignments`; the resolver does not inspect `lover` membership and can transfer its faction instead of its actual Lover objective. No value identifies a particular couple, Secret Lover/partner or original White Werewolf.

GMRoom sets `soloMustBeLast` for Harlot with `s02`. A living Harlot plus the original White Werewolf blocks the endgame; a Harlot alone can trigger White Werewolf victory even if the actual White Werewolf is dead. The roadmap instead requires supporting that specific White Werewolf's survival. A dead supporting Harlot already can belong to a White Werewolf winner group; preserve that aspect.

Regression: Harlot chooses an ordinary Lover; inherits Cupid's couple, White Werewolf, or Secret Lover objective while poisoned; changes a Dog owner's objective several times; real supported character dies, supporter survives; supporter dies, supported character achieves the objective. D05 forbids inventing a second Secret Lover.

### B15 Evil Cupid's replacement condition loses the dead Enemy

**Confirmed trace.** `settlePermanentDeathEffects` removes `enemy` from newly permanent-dead players. `conditionKeys.enemyDied` later searches players still carrying `enemy` and asks whether one is in `lastNightDeadPlayerIds`. The removed Enemy no longer qualifies, so the normal replacement script can be omitted. Dog has separate enemy history and a different path.

Regression: pair A/B, kill A permanently, begin next night; Evil Cupid must receive replacement for B. Correct the originating death separately from legitimately resurrecting A.

### B16 Big Bad Werewolf execution exception is too broad

**Confirmed trace; existing tests encode the broad exception.** `handleExecute` and `resolveProtectedDeaths` bypass immunity for Big Bad Werewolf whenever Little Red is anywhere in the game. The rulebook requires **Little Red to bring him to Tribunal**; Hunter voting then makes that particular execution automatic. Neither nomination source nor vote participation is part of this bypass.

The GM can judge nominations/votes physically, but the app's unconditional bypass still removes an ordinary protection without expressing the required context. Preserve manual adjudication or add an appropriately contextual control; do not make every execution bypass protection. Update the existing test expectation only after implementing the agreed narrower behavior.

### B17 Angel daytime approval resurrects too early

**Confirmed trace; D08 resolved the intended timing.** `resolvePlayerActionRequest` routes an accepted `v18-resurrect` request straight through `applyDragAction`, which immediately calls the alive transition and resets charges. There is no queue for the beginning of the next night.

Regression: approve during day/Tribunal; target remains a Ghost until next night begins, then revives once with fresh applicable charges and retained objective. Queue, source use and revival must recover together after refresh and must not duplicate after an uncertain commit. Keep Archangel timing separate; D08 addresses Angel.

### B18 Source cleanup can remove a permanent burn

**Confirmed trace.** A source-specific Pyromaniac burn is stored in `sourcedEffectTargets`. `clearEffectsFromDeadSources` removes every unretained sourced effect when that source is inactive and its current script position has passed, without distinguishing permanent burn from a temporary night effect. A burned non-Werewolf is supposed to permanently lose powers; the source dying should not restore them. Persistent charred clothing may survive even after `burned` is removed, producing another mismatch.

Regression: Pyromaniac burns A, then dies; next night A remains powerless. Repeat when a copied Pyromaniac loses the power; expiry of access alone must not reverse an already legitimate permanent effect.

### B19 Fire and delayed death use inconsistent immunity paths

**Confirmed trace for fire; Tetanus requires full-path regression.** The fire effect treats `immunity_werewolf` as protection against Pyromaniac fire and removes `burned` without consuming `immunity_onetime`. These checks bypass the common attack helper. A Werewolf-target-only shield should not automatically cover an unrelated fire attack. `applyTribunalEffects` explicitly tests only `immunity_full` before applying Tetanus red-X, while the later protection reconciler can handle other flags; source state and event ordering therefore matter.

Regression: each immunity against fire and Tetanus at resolution, individually and overlapping. Verify one-time consumption under D02 and preserved attempt information. Do not infer Tetanus is unpreventable merely because Shaman cannot remove the Tetanus effect.

### B20 Bone Collector's copied Saviour immunity can outlast dawn

**Confirmed trace.** Dawn removes Saviour protection by checking original `saviourLastTarget`, Actor, Mime and Dog targets. It does not include `boneCollectorPowerState.saviourLastTarget`. Vintner's day-long immunity is intentionally retained, but Collector-Saviour has no equivalent night-only cleanup in that list.

Reproduction: Collector copies Saviour, protects A at night, end night; inspect A's full-immunity flag during day. Repeat with another real protection source on A so only the expired source is removed.

### B21 Vampire conversion omits charge reset and uses global retention state

**Confirmed trace.** Conversion applies `werewolf_turned` and saves the pending victim, but does not call charge reset for the converted target. The rulebook explicitly restores limited uses on turning. `vampireVictimId` is the first turned player and `vampireVictimKeepsPower` is one global boolean, although copied Vampires can convert independently.

Regression: convert a spent Paranoid/Judge/Dog copy; reset the target's own power state, retain the chosen powers and objective independently. Convert two victims through different Vampire power instances, give them opposite keep-power choices, resurrect each and verify both choices/statuses remain independent.

### B22 Usage checkboxes and log events are not action reversions

**Confirmed capability gap.** Unticking Vampire usage can leave the target turned; changing Cupid/Big Bad Wolf usage can add/remove protection without identifying the particular effect or restoring dependent outcomes. Poison removal, effect removal and resurrection mostly operate on current state while the log observer adds events rather than removing erroneous action rows. There is no action ID linking use, random result, effect and log descendants.

Regression: apply limited power through script, phone and contextual control; each consumes the same source's charge once. Revert that action: restore that charge, remove that effect and only dependent log rows, preserve unrelated valid outcomes. Existing manual usage boxes remain useful and should remain available.

### B23 Manual permanent death bypasses the ordinary death contract

**Confirmed trace.** Generic `newStatus === "dead"` adds permanent death without attack immunity, ordinary killer attribution, clothing or Rusted Knight's attack/death branch. The menu only exposes it for an existing red-X victim. This is not the requested live-target Perma-Kill versus explicit Override distinction. Its broader trigger consequences need to use the same agreed death lifecycle rather than a bypass with no source.

Regression: Manual Kill and Perma-Kill against protected and unprotected targets; Override only when deliberately selected; Hunter/Rusted Knight/Actor and log consequences agree with the actual type of death. Exile remains a distinct Traveller operation.

### B24 Declined victory signature omits evaluated inputs

**Reproduced structural omission.** `getVictoryStateSignature` includes objective role, alive, selected effects and phase, but omits `characterRole` and `soloMustBeLast`, which `detectAutomaticVictory` evaluates. A changed mechanical Werewolf identity can therefore have the same signature. The existing declined-kind/signature comparison is a good foundation, but it is not a complete description of relevant state.

Regression: decline, change each victory-relevant role/objective/relationship/alive input, then reach a valid suggestion of the same kind. Changes that truly do not affect victory, including poison alone, should not create unnecessary prompts.

### B25 Gangster does not apply the poisoned target reversal

**Confirmed trace.** `applyDragAction`'s `t07` branch sends the selected target directly to `handlePlayerStatusChange` without consulting poison or identifying the other neighbor. The rulebook says the other neighbor is assassinated when the Gangster is poisoned. Physical consent and before-Tribunal timing can remain GM-adjudicated; applying the wrong victim is a separate missing mechanical outcome.

Regression: Gangster selects the left neighbor and the right neighbor agrees; healthy use attacks the selected player, poisoned use attacks the other neighbor. Preserve the actual source and immunity/attempt information, including when either neighbor already has red-X. Copied Gangster eligibility requires a separate legal-copy ruling.

### B26 Rusted Knight's nearest-Werewolf search omits converted wolves

**Confirmed trace.** `findClosestWerewolf` tests `WEREWOLF_ROLES.includes(abilityRoleAssignments[id])` without checking `werewolf_turned`. A Vampire-converted player who retained a Villager power is therefore skipped even though other mechanics recognize that player as a Werewolf. The poisoned Knight's non-Werewolf candidate filter has the same omission in reverse and can select that converted Werewolf as a supposedly non-Werewolf wrong target.

Regression: converted Villager-power player sits nearest the Knight, with a natural Werewolf farther away; healthy Knight death targets the converted wolf. Keep objective changes separate: a changed victory objective alone must not remove an actual Werewolf identity. Confirm red-X target eligibility separately rather than changing that rule implicitly.

## Single couple and copied Cupid support R01

Preserve the single Lover couple and its existing mechanics. All Cupid copies inherit it with independent charges; show the pair on their devices. Keep source-specific corrections and one supported objective per character.

Preserve the existing single-pair implementation wherever it satisfies this rule. Add only the source/action provenance necessary for independent protection, corrections and objective supporters. Losing copied access does not erase the pair. Legitimate resurrection retains the relationship and revives only the selected player; both partners must be alive for the couple to win. Supporters may, but need not, survive. Secret Lover replacement concerns the one existing pair and respects Cupid's identity protection.

Regression coverage: independent arrows protecting the same pair, couple information on every Cupid-capable phone, source-specific protection removal, saved/reverted dependent suicide, independent attacks, resurrection with dead partner, and Secret Lover replacement. Do not interpret synthetic four-Lover probe states as supported game configurations.

## Character-by-character findings

This is the historical normal/poisoned inventory. Use the [current 69-role lifecycle table](gameplay-phase-7-verification.md#all-69-role-lifecycle-rows) for final evidence, available GM interfaces and remaining cases. The original findings remain to explain the decisions and migrations.

All rows inherit B01–B08 and M01–M05 where applicable: there is currently no complete action-specific correction model, and common backend logic does not establish transport parity by itself. “No additional discrepancy” means no additional contradiction was confirmed in the inspected paths, not exhaustive interaction proof. Normal night participation generally excludes permanent death but preserves red-X; exceptions are identified above. Each active independent copy also needs its own targets, charges, results, effect lifetime and resurrection behavior.

### Essential characters

| Role | Normal behavior and existing GM support | Poison, interactions and audit result |
| --- | --- | --- |
| e01 Werewolf | Group hunt, pack consensus and GM approval; second-night allies; source-less collective hunt. | Poisoned pack fails assassination while attempted targeting is partly retained. B01–B03; dead-wolf poison scope P02; distinguish hunt from individual wolf powers. |
| e02 Evil Witch | Night source-specific poison drag/phone; self-target allowed; source's next target replaces its prior target. | Poison grants attack immunity in direct attack path. Binary multi-source condition exists; generic manual menu and source-instance expiry do not meet roadmap. B07–B10; P02. |
| e03 Shaman | Two saves tracked; pending victims only; phone/drag and independent copy charges. | Poison prevents save. Save keeps attempted-target tracking and Tetanus. B04 Lover reconciliation; no all-attack ledger; B05 revival and B22 corrections. |
| e04 Fortune Teller | Following-night identities from `lastNightDeadPlayerIds`; GM eye reveal/by-player broadcasts. | False map when poisoned; illusion priority wrong per card, reopening rerolls. Reveals read current role assignments rather than death-time snapshots, relevant to Grave Robber/Actor. B10, B12; P04/P06. |

### Village characters

| Role | Normal behavior and existing GM support | Poison, interactions and audit result |
| --- | --- | --- |
| v01 Little Girl | End-night cards for pending deaths with specialized source labels. | Wrong source cards when poisoned; illusion only on healthy path. One retained killer and omitted phone attacks are confirmed gaps. B01, B10, B12. |
| v02 Bear Tamer | Script computes nearest living neighbors; Evil markers/objectives; red-X neighbors stay eligible. | Poison reverses result before checking illusion; original/Dog/Mime variants need D04 precedence. B10. Retain hidden-Werewolf detection distinction. |
| v03 Raven Tamer | Script counts living Evil Beings; an illusion on a living player currently confuses healthy Raven even when the target is not Evil, contrary to D15. | Poison uses guaranteed wrong count before confusion. B10. Counts must remain information alignment rather than accidentally copying victory eligibility. |
| v28 Swan Tamer | Counts adjacent Evil pairs around living circle; passive script information; copied line support. | Guaranteed wrong poisoned count exists. Illusions ignored; D04 confusion required. B11. Does not select a group; preserve that scope. |
| v04 Fox Tamer | Selects living three-seat group; first night safe from exhaustion, later clear result disables power; own checkbox. | Poison inverts answer; target illusion already yields confused result before false-information interpretation. Cache preserves result; poison/illusion and exhaustion combinations still need physical check. |
| v05 Bunny Tamer | Own/living-neighbor alert markers; prevention and Shaman do not clear attempted targeting. | Poison reverses signal before confusion. Trigger set mixes poison, wolf-like attacks and other events without source evidence. B02, B10; P03. |
| v26 Monkey Tamer | Any player's card, including self/Ghost; loses power from night two on a revealed Evil card; own/copy disabled state. | Poison chooses wrong non-evil in-play card; no-safe-card outcome exists. Poison overrides Illusionist. Cached result/exhaustion retained; B05, B10. |
| v06 Puppeteer | Included in hunt as apparent wolf; separate false-pack identity and villager objective. | Poison suppresses participation; clothing tracks acting with pack. GM script and phone canWake checks exist. Interactions with blocked/sleeping pack need P02; do not turn into real wolf for victory. |
| v07 Rusted Knight | Death applies nearest-Werewolf Tetanus, resolves at Tribunal; delayed source marker. | Poisoned ordinary kill picks wrong nonwolf, but execution path omits poisoned redirect. Direct permanent-death path skips Tetanus; nearest-wolf search skips converted Villagers retaining powers. Legitimate revival retains Tetanus correctly. B06, B19, B23, B26; P07. |
| v08 Hunter | Following-night death retaliation and separate Little Red execution trigger; GM/phone assassination line. | Shot checks applicable poison at action; preserve pre-poison order D09. Red-X target blocked; no death-instance usage/correction identity. B01, B06; P07. |
| v08b Little Red Riding Hood | Werewolf attack immunity checks Hunter's permanent death, deliberately ignoring his red-X; execution trigger for Hunter. | Poison removes protection in direct rule path. Preserve this intentional alive distinction. Copied Hood/source-specific protection needs review; Big Bad Wolf exception is overbroad. B16. |
| v09 Captain | Night Soldier appointment; following-night Soldier death action before new appointment. | Poison redirects appointment; current Soldier state is a flag/sourced target, not full death-time instance. D09 order preserved; independent copied Soldier history and corrections P04/P07. |
| v27 Colossus | Pending Werewolf victim retaliates once, target must have acted; GM approves phone proposal; seeded post-hunt script placement. | Poison chooses different eligible target, no alternative fails; own used set. Later attack can overwrite wolf-death eligibility; red-X targets forbidden. B01; no death-specific rollback. |
| v10 Paranoid | Two daytime assassinations; request/approval, usage boxes and Tribunal announcement. | Poison redirects to different eligible living player; charge handling exists. Overlapping kills, second-announcement singleton, correction and revival gaps B01, B05, B22; P07. |
| v11 Village Elder | Night target gets +2 against or poisoned double-vote marker; script/drag and Tribunal guidance. | Independent state exists but same-target/poison-branch changes and global manual singleton need verification. Votes physically adjudicated. B08, M03. |
| v12 Gypsy | Three-seat selection, poison detection and transfer; all target source entries transferred; poisoned vote-double guidance. | Binary condition and transferred Mime expiry metadata supported. No independent event rollback; source expiry bugs inherited. B07–B08; P03 for clothes/alerts. |
| v13 Judge | Two manual usage boxes; GM physically applies Tribunal cancellation; nonexecution Ghost double-vote marker. | Poisoned cancellation narrated as ineffective; one-per-day rule is GM-adjudicated rather than locked. Resurrection fails to reset original charges. B05, B22. Do not add voting infrastructure just for enforcement. |
| v14 Accuser | Two manual usage boxes; GM adjudicates forced execution and once/day timing. | Poisoned execution ineffective by rule; no separate automatic forced-execution engine. B05 reset failure, B22 usage/correction. |
| v15 Pyromaniac | Acquitted target marker, next-night burn; wolves get red-X, other targets lose powers; permanent char clothing. | Poison chooses wrong house. Source death can remove permanent burn; fire shield scopes/consumption differ; acquitted list can be reduced to one target per source. B18–B19; P04. |
| v16 Sleepwalker | Early night visit, source-specific host suppresses target waking; clothes spread blood between host and visitor. | Applicable prior poison redirects visit. Multiple hosts/copies and post-cleaning clothes need P03/P07; no specific visit reversion. |
| v17 Saviour | Night target/full immunity, self allowed; original, Actor, Mime and Dog dawn cleanup. | Poison redirects to wrong player. Digital translation says following day too, but actual dawn cleanup and rulebook say night; preserve night rule unless owner changes it. Collector cleanup B20 and shared protection expiry B08. |
| v18 Angel | Two Ghost resurrections; request/GM approval and independent charge state. | Poison picks a different Ghost; limited reset incomplete. Daytime approval currently immediate, contradicting D08. B05, B17; pending queue/correction missing. |
| v19 Prophet | Late night mark, Ghost power retained for following day and next night; phase-aware helpers/projection. | Poison action fails. Marking is not itself constrained to a correct victim in generic drag. Copied information recipient filters can exclude eligible Ghost. P06/P07. |
| v20 Housemaid | Script distances to poisoned players in living seat order; multiple distances currently shown as intended. | Poisoned distances random and may accidentally equal truth, contradicting D22; original/copy implementations differ. No illusion effect is correct under D14; stable result handling remains incomplete. B12; P01. |
| v21 Lamplighter | Random living finite-power role and remaining-use boxes, using independent stores where available; charred clothing. | Poison flips one usage bit before illusion identity; candidate list omits some newer limited Traveller powers. Fresh reveal rerolls. B10, B12; P04. |
| v29 Private Investigator | Three neighboring living seats, count of actors; acted tracking and cached phone result. | Wrong count when poisoned; ignores illusion under D04. B11. Reverting action must remove only its contribution to activity. |
| v22 Boy | Nomination markers, next-night Werewolf answers and past-accusation history; illusion answer checked before poison. | Poison reverses ordinary answers. Histories shared across copies; current script exposes “illusion” wording to GM rather than a new role reveal. Hidden-Werewolf identification and actual nomination recording require P04/P07. |
| v23 Spider Tamer | First web, free replacement after death, once-game day move; catches keyed by source; reveal identities at night end. | Poison gives false caught roles before illusion. Global fallback markers and copied-source histories need review; delayed correction must retain web-change charge source. B05, B10, B12–B13; P04. |
| v24 Vintner | Night optional poison plus immunity, source-specific target; own and copied versions exist. | Poison redirects target; both poison and immunity currently applied to wrong target. D02 protection priority; repeated target toggles off and poison expiry missing. B07. D10 confirms both poison and immunity follow the redirected target. |
| v25 Priest | GM approves confession selection; living/Ghost other target; target illusion displays Illusionist; confession cleans clothes. | Poison prevents waking/selection. Healthy illusion behavior already satisfies that roadmap clause. Physical raised hand and target seeing Priest are GM-led; phone session only goes to Priest. P06/P07 for reciprocal reveal and repeat confession. |

### Evil and Solo characters

| Role | Normal behavior and existing GM support | Poison, interactions and audit result |
| --- | --- | --- |
| m01 Big Bad Werewolf | Two disguise uses, one-night/day full immunity; pack participation; checkbox adds shield. | Pack poison blocks hunt; independent disguise behavior should retain its own rules. Execution bypass currently only tests Little Red presence. B03, B16, B22; copied disguise expiry P04. |
| m02 Werewolf Seer | After hunt, choose pending pack victim, save and reveal role; per-night usage gating. | Poison path produces misinformation in reveal, separate drag path can refuse; illusion priority inconsistent. Shared save semantics and rereveal/recovery B01, B04, B10, B12. Clarify source conditions rather than treating it as generic conversion. |
| m03 Vampire Werewolf | Once-game conversion of hunt victim; turned effect and save; keep-power checkbox. | Poison use blocked in ordinary drag path. Target charge reset absent; first-target/global retention cannot support several Vampires. B21. Revival correctly retains turned effect. |
| m04 Ankou | Does not join hunt; executed Ghost gets continued/double voting, narrated in Tribunal. | Poison no effect as intended. Death cause retention/correction essential; generic current-state source can be overwritten. No new automatic voting engine required. |
| m05 Evil Cupid | First pair, later replacement; Enemy one-time shield manually assignable for execution success. | Poison no effect is described as no effective power change; current action stops choosing while poisoned, a confirmed contradiction under D11. Replacement trigger loses removed dead Enemy. B03, B15; independent relationship instance gap. |
| m06 (Were)wolf Tamer | Real pack wolf; absent from detectable Evil lists, still counts as Evil wolf for victory. | Pack poison blocks hunt. Distinguish disguise for information from real objective; Boy checks full Werewolf list, needs ruling/test P04. |
| m07 Mother of Werewolves | First/replacement curse, one free move; cursed source cannot perform night action but is still called; source-aware markers. | Poisoned Mother cannot apply curse; pack poison behavior separate. Charges/correction and overlapping source removal inherit B05/B08/B22. Physical accusation lifts curse through GM correction. |
| m08 Werewolf Cub | Following-night second hunt flag; second hunt excludes prior pack target; death at dawn or day settlement sets flag. | Pack poison blocks hunt. Cause overwritten/death corrected cannot reconcile flag; repeated/resurrected Cub events need action identity. B01, B06. |
| s01 Cupid | First single pair, two protective arrows, arrow expires at dawn; one global heart and immunity marker. | Poison prevents protection; copies have charge stores but global targets. D02–D03, B03/B04, R01. Preserve ordinary pair and Dog no-new-pair behavior. |
| s02 White Werewolf | Pack participation plus extra assassination every third night; target wolves unless alone; poisoned phone can select optional second target. | Red-X wolf counted as unavailable, changes solo-target eligibility; independent assassination classified broadly as wolf source. B01, B14; P07. Must retain own Solo objective even while poisoned. |
| as01b Secret Lover | Night check, Cupid identity shield, replacement of other global Lover; later script suppressed after joining pair. | Poisoned attempt does not replace; betrayal announcement currently conditional on already being Lover, needs ruling P07. No pair IDs; D05/D07, R01. Ordinary betrayed former partner is removed from global Lover state. |

### Flexible and advanced characters

| Role | Normal behavior and existing GM support | Poison, interactions and audit result |
| --- | --- | --- |
| f01 Thief | Second-night faction choice is GM marker; recurring source-aware vote revocation; does not hunt. | Poison prevents revocation. Night-start vote cleanup exists. Generic toggles can erase a copy's marker; no other new contradiction confirmed. B08, M03. |
| f02 Spy | Second-night faction choice, unseen card each night; excludes public Traveller cards; GM eye reveal. | Poison shows absent role; healthy illusion substitution exists. Shared observation history, reroll and poison precedence violate new requirements. B10, B12–B13. |
| a01 Drunkard | Hidden randomly chosen information replacement; original phone displays replacement, GM keeps true identity. | Binary poison inverts misinformation into correct behavior; nested Actor/Dog/Mime handling exists. Illusion priority and independent result/history issues inherited. Replacement can reroll when roster roles change: P04. |
| a02 Wolf-Dog | Second-night owner or fallback normal Werewolf; Dog follows owner power and objective separately, separate scripted action and charge state. | Poison uses copied power's poison behavior; Wolf branch joins pack. Owner death stops ordinary copied actions while objective continues. No independent new Cupid pair. B05, B08, B13; R01/P04. |
| a03 Mime | Random currently applicable in-play copy; substitutes silent action at original Mime position; own state reset on selection; objective stays village. | Uses poison effect; copying an illusion chooses Illusionist; Drunkard/Dog nested cases supported. Fully spent originals may still be copied without spending Mime limited charges: preserve existing intentional pattern. Rerunning selection resets state; effect expiry/source identity gaps B08/B12. |
| a04 Actor | Idol selection, two changes, copy begins night after permanent death; independent copied state; idol revival removes access. | Uses copied poison behavior, nested Drunkard/Dog supported. Copied Cupid must inherit the existing couple and identify it on the device, charges on revival incomplete and former effects lack event lifetime. B05–B06, B08, R01. |
| a05 Grave Robber | Marks pending victim without knowing role, swaps role on permanent death; victim becomes dead Grave Robber; phone projection updates. | Poison prevents selecting; settlement scalar check differs under multi-poison. Actual exchange is intentional and must be preserved. Competing copies/objective-state ownership P04; B05/B09. |
| a06 Illusionist | Night target including self; multiple source-player targets; target becomes illusion; does not hunt. | Poison prevents new illusion. Existing information consumers differ substantially; D04, B10–B11. No uniform generic reveal type should replace character-specific outputs. |
| a07 Washerwoman | Living target/three-seat-independent choice, four potentially simultaneous clothing attributes; cached phone result; confession cleans. | Poison returns a different clothing combination. Attempt and copy events partly tracked, but no per-action clothing provenance or rollback. B02/B18; P03. |

### Simple characters and Travellers

| Role | Normal behavior and existing GM support | Poison, interactions and audit result |
| --- | --- | --- |
| l01 Ordinary Townsfolk | No power; ordinary village objective and death controls. | No poison power to resolve. Can still acquire objectives, relationships, immunity or Vampire conversion; shared lifecycle findings apply. |
| l02 Wild Child | Second-night parent; parent death causes Werewolf role change; Dog has own parent state. | Poison applies turned effect. Normal role replacement versus effect conversion and copied parent ownership need consistency; persistence survives expiry rather than auto-reverting. P04. |
| l03 Sisters | Mutual introduction; revenge faction marker physically selected after execution; once-only pack introduction is GM-led. | Evil poisoned original Sister permanently changes to normal Werewolf through a checkpoint command. Copied versions rely on different paths; never undo legitimate conversion merely because poison ends. P04. |
| l04 Brothers | Dawn checks surviving brothers and rescues pending brother when at least two remain. | Any poisoned Brother disables rescue for all, correctly under D16; copied Brothers are omitted from some calculations. Preserve the family-wide poison rule. |
| l05 Astronomer | Following-night pack suppression based on previous night/day permanent death; manual narration and group interaction suppressed. | Poison at death suppresses effect as implemented. No event-specific rollback; legitimate resurrection versus corrected death must not be conflated. B06, P07. |
| l06 Devout Servant | Saves pending victim then self marks red-X; GM/phone action; no finite charges. | Poison fails save. Save shares Lover reconciliation problem; self-sacrifice bypasses common death/immunity helper, contrary to the suicide protection ruling D18. B04. |
| t01 Lawyer | Public Traveller role, secret random faction; once-game usage box and GM adjudicated Tribunal result. | Opposite poisoned result remains manual. Existing controls are sufficient to narrate ordinary use; no specific action rollback/result model. B22; do not invent automatic vote capture. |
| t02 Gambler | Optional group plus role guess, including Ghost cards; incorrect result self-red-X; each Traveller instance gets own script line/cache. | Poison prevents waking. Illusions replace target identity and can satisfy Illusionist guess; already works. First-night suicide versus “no deaths tonight” needs P07; applicable suicide immunity is confirmed by D18. |
| t03 Gunslinger | Once-game use tracked; GM drag chooses target after physical voting. | Poison redirects shot, original intended voter eligibility remains GM-adjudicated. App cannot know actual voters; no evidence that this needs a new voting subsystem. B01/B22. |
| t04 Devil's Advocate | Per-night source target, execution protection or poisoned immediate-execution marker; prior-target history. | Source histories use shared original/Dog flags, so copies can block each other. Nomination-triggered execution is presented as GM instruction, not automatically captured. B08/B13; P04. |
| t05 Bone Collector | Day request chooses latest dead, fresh copy until following night ends; source remains Collector objective; independent script lines. | Copy uses poisoned behavior. Source revival removes copy and also resets the used marker; copied Dog can inherit charges; generic “latest” fallback may be arbitrary. B20; P04/P05. Multiple Collectors unsupported by singleton owner lookup. |
| t06 Bureaucrat | Two per-player usage boxes, request for anonymous Tribunal physically handled; poisoned instruction shown. | Poison makes request ineffective. No digital anonymous ballot engine is promised. Resurrection use count not reset; B05/B22. |
| t07 Gangster | GM assassination drag; neighbor agreement, once/day and before-Tribunal timing physically adjudicated. | Drag implementation does not redirect to the other neighbor when poisoned. B25; GM can correct manually, but no source-aware replacement control exists. Include regression for poisoned target and actual consenting neighbor. |
| t08 Harlot | Once-game living target; normal target changes or poisoned self changes via same alignment API; script and phone. | Faction handling exists; actual Lover/supporting Solo objective identity does not. D05, B14; manual labels M04. |
| t09 Archangel | Two uses per player; selects character, randomly revives matching Ghost or fails; GM approval/request. | Poison randomly revives Ghost regardless of selected role; helper supports it. Target charge reset incomplete B05; copied Archangel source/store singleton assumptions P04. Distinct from D08 Angel queue. |

## GM controls audit

The table below is the **1 December baseline**, retained as historical evidence. Phase 6's current disposition is recorded immediately after it and in the [Phase 6 handoff](gameplay-implementation-plan.md#3-december-2026--phase-6-contextual-controls-and-current-cycle-corrections); it supersedes the missing-control claims within that verified boundary.

| ID | Existing useful controls | Missing or inconsistent controls |
| --- | --- | --- |
| M01 Death and attack correction | Generic Kill; red-X to permanent death; alive/resurrect; Execute; Traveller Exile; character/script assassinations. | No source-specific attack list; cannot attack/select some pending victims; no prevented-attack reversion; no Manual Override; no separate live-target Perma-Kill; alive conflates correction and revival. |
| M02 Poison | Source-aware Witch/Vintner/copy drag and phone; source map can preserve other poison sources. | Popover source-less apply uses `manual`; source-less removal deletes **every** source targeting that player. No source/instance picker, expiry correction or per-use revert. Do not add more generic Manual Poison. |
| M03 Protection, ownership and persistent effects | Effect markers, owner/adoptive-parent/idol selection, curse, Soldier, prophecy, burn, web, relationship markers; some sourced retention. | Source-less singleton toggles can clear unrelated copies; missing relationship IDs, immunity lifetime/source correction, delayed-death cause selection and dynamic retained Revert entries after source changes/death. Source-specific attack overrides must be explicit. |
| M04 Objectives | Turn Evil/Villager/Solo when Harlot capability is present; state update preserves powers; remove override. | Solo labels print internal IDs; no translated objective description/owner/pair choice; no specific Solo-support relationship. Corrections must not imply gaining the supported character's powers. |
| M05 Information, charges and lifecycle | Eye reveals, phone selection, cached results for several powers, independent usage boxes, exhausted power checkbox, stop-copying control. | No deliberate replace/correct resolved answer; several eye buttons reroll; no unified action/use/log revert; no queued Angel revival; no complete revival reset. Do not add controls for narrations the current interface already supports adequately. |

Circle and list reuse `PlayerStatusPopover`, which is a good starting point. The requested desktop hover/click and touch submenus do not yet exist; their usability and consistency require implementation and physical testing. This audit did not perform a CSS/browser accessibility review or introduce new UI patterns.

Implementation follow-up, **3 December 2026 — Phase 6**: shared `contextualIntents`/`PlayerStatusPopover` now supply compact source-specific categories to circle/list, with native buttons, hover/click/tap disclosure, direct single choices and keyboard/focus recovery. M01 has separate Manual Kill, protected live-target Perma-Kill, relevant Overrides, eligible collective/individual sources and retained prevented/finalized-attack Revert. M02 has actual Witch/Vintner/copied source choices, transferred-target correction and source-specific older-effect removal; no Manual Poison or blanket contextual poison removal remains. M03 has source protection/effects, the existing sole-pair/objective operations and saved dedicated Actor/Dog/Collector/Archangel selections; original Enemy markers now have source and target-death provenance. Reversion retains unrelated effects, lifetime allocations and legitimate deaths, or surfaces a later-choice conflict. Servant save/sacrifice correct as a single operation. M04's Phase 4 translated, identified objective/supporter controls remain sufficient and are grouped in the same popover. M05 retains Phase 5's saved private reveal/reopen/replacement controls and existing physical narration/usage interfaces; Big Bad Wolf/Cupid counters no longer silently apply protection, and actual Revert owns action/use/log correction.

Checkpoint **v11** validates these receipts/references in the app. Existing storage-envelope contracts need no migration or gameplay catalogue. New actions use the existing command, effect, attack/death, relationship and objective operations; no second contextual mechanics implementation was added. Removed the old generic availability list/menu writers and deferred Dog-owner log writer. The [handoff coverage table](gameplay-implementation-plan.md#3-december-2026--phase-6-contextual-controls-and-current-cycle-corrections) explicitly identifies sufficient existing controls for information, Gypsy/group selection, copy acquisition/retention, Knight-triggered delayed death and physical votes/consent. Eleven narrow ROADMAP implementation entries are checked; the all-69-role review, remaining P01–P07 evidence reconciliation and physical playtests stay pending for Phase 7. Historical findings and D01–D32 are preserved. No new gameplay decision, production write, deployment or physical-device result is implied.

Voting distinctions matter: Judge, Accuser, Lawyer, Bureaucrat, Sister revenge, Enemy execution credit, Gunslinger voters, Gangster consent and some nomination effects intentionally depend on the GM and physical table. Missing automatic enforcement is not automatically a bug. Missing a way to represent/correct an actual applicable outcome, or applying the wrong poisoned outcome, is a separate issue.

## Potential issues requiring targeted confirmation

The following P01–P07 hypotheses are retained as the original baseline. Current reproduction/source evidence, superseding decisions and explicit pending acceptance are in the [Phase 7 potential-issue register](gameplay-phase-7-verification.md#potential-issues-evidence-and-explicit-pending-reasons). In particular Housemaid ignores illusions under D32, copied Brothers join D16's family, and Angel queues under D08; those are no longer open rule questions.

| ID | Scenario and source evidence | Why not yet a confirmed full gameplay bug |
| --- | --- | --- |
| P01 Brothers and Housemaid | Dawn's `someIrmaoPoisoned` gates every Brother save; groups use effective rather than all ability assignments. Housemaid can randomly receive the correct poisoned distance and lacks an illusion rule. | D16 confirms the family-wide Brother poison gate and D14 excludes Housemaid from illusions. Copied-family membership remains open. D22 confirms that Housemaid must report all poison and poisoned information must be wrong; the current random-equal-truth path is a confirmed discrepancy. |
| P02 Pack poison and unavailable wolves | `werewolfPackPoisoned` and script poisoned-pack checks do not filter permanent-dead wolves; Dogs are deliberately excluded. | A dead poisoned wolf may block hunt until its poison expires/changes. Verify intended poison duration after death and whether copied wolves affect the shared pack or have independent hunts before changing this. |
| P03 Bunny and Washerwoman provenance | `nightTargetedPlayerIds` also receives fire, Gypsy and broadly wolf-classified attacks. Clothing is additive; a transferred poison does not necessarily mark the Gypsy as a new attempted target. Source-specific fire/sacrifice paths bypass parts of common clothing. | Need an event-by-event truth table. Bunny's rulebook specifically names Werewolves and Witch, whereas roadmap says applicable poisoning/attempts. Do not silently decide that every poison/kill source is equivalent. |
| P04 Copied and acquired edge cases | Single-couple scope | Preserve one pair; copied Cupid powers inherit it with independent charges and show its members on their devices. Source-specific corrections and supported-objective identity remain required. |
| P05 Phone action and durable checkpoint recovery | Phone hook stores completed session/ack locally before `onAction`; many phone effects then coalesce into a 240 ms checkpoint save. Derived log observers can run after a transaction. | A crash/write failure in that interval could recover a consumed session with missing effect/log, or vice versa. Need controlled injected-failure tests in both modes; source trace alone does not prove an observed production loss. |
| P06 Information audience/recovery | By-player broadcast reveals are recipient-gated; ordinary phones do not fetch other private role cards. Eye reveals have no common durable replay; `getRevealRecipientIds` excludes permanent-dead viewers even if Prophet retains power. Some selectors expose ineligibility of pending victims. | Test actual reconnect, source changes, sleep and mixed screens. Prophet-powered Ghost reveal exclusion is a clear code-path limitation, but each legal retained information interaction still needs a complete scenario. No adversarial client inspection/authentication work is requested. |
| P07 Timing and manual lifecycle | Hunter/Soldier D09, first-night Gambler suicide versus first-night no-deaths line, poisoned Knight execution, White Werewolf red-X solo test, multiple Paranoid announcements stored as one name, Secret Lover betrayal only when already Lover, copied Big Bad Wolf expiry, reciprocal Priest reveal. | Several observed branches are narrower than broad rule text; owner intent or a precise sequence is needed before changing established behavior. Angel timing is no longer in this group: D08 makes B17 confirmed. |

### Ordinary information privacy

The shared display deliberately starts with its full log closed. Opening that log exposes secret roles/events by the GM's choice; [the existing design](privacy-and-gm-recovery-proposal.md#shared-display) explicitly allows this. Do not report it as an unauthorized leak or remove it as part of gameplay fixes. Player game-log access is normally post-game. The ordinary seating projection strips secret characters, while public Traveller roles remain visible.

Role reveals use the shared opaque dialog surface. This audit confirmed the source pattern, not rendering on physical screens. Recipient maps, separate poison-sensitive recipients, and narrow phone views are useful protections for ordinary fair play. Recovering the same intended answer after missed broadcasts, and suppressing stale reveals after role/room changes, remain acceptance scenarios. Do not add authentication infrastructure to address deliberate client manipulation.

## Hosted and fully offline LAN audit

Most mechanics execute in the same GM browser code for both modes. Shared mechanics do **not** prove transport, persistence or recovery parity. Independent final evidence is recorded in the Phase 7 register and handoff.

Existing commit boundary: `useGMGameState.planChanges` stages private state and roster patches; `useGMCheckpoint.execute` commits before publishing the staged state and after-commit effects. `commitGMCheckpoint` retries the **same command ID and resolved payload**, then reads the durable command identity to resolve an uncertain response. LAN validates/replaces saved state and hosted Postgres commits under its room transaction. Preserve this boundary and recovery source.

Current checkpoint **v11** stores cycle/action/power/allocation identity, independent attacks/deaths/effects, selection/relationship/objective/return receipts, saved information and linked logs. The app validates/rejects incompatible gameplay data; LAN and SQL validate the stable storage envelope and transport transaction. Migrated actions commit effects/uses/results/logs and required roster/phase changes through `useGMCheckpoint.execute` before publication. Private saved results support resend/revision and retained Ghost recipients. Current-cycle Revert survives refresh and source loss; next-night compaction retains required persistent provenance. The earlier absence of these records was the 1 December baseline and has been superseded by Phases 1–6. P05 fault/recovery coverage and remaining physical limits are explicit in the Phase 7 register.

No live Supabase project, deployed schema, release or production write is part of this work. The original documentation-only audit did not run local Postgres/prepared browsers; subsequent phase handoffs and Phase 7 record actual independent SQL, local hosted browser and prepared-offline browser executions. Actual physical clients, OS sleep and real device networks remain untested. Earlier successful phase runs are historical evidence, not substitutes for the final execution record.

## Verification performed

This table is the **original 1 December audit run**. The [Phase 7 handoff](gameplay-implementation-plan.md#3-december-2026--phase-7-verification-documentation-and-human-handoff) records current supported-runtime executions and pending cases independently.

| Check | Actual result |
| --- | --- |
| Existing focused gameplay tests | **24 files, 345 tests passed**: game rules, immunity, victory, Actor, Dog, Drunkard, Harlot, Colossus, Archangel, prophecy, Washerwoman, phone actions, player actions/metadata, role validation/registry, game log/action tracking, NightScript, status popover, phone screen, GM state hook, phone hook, PlayerView. |
| Existing contract and content tests | **8 files, 60 tests passed**: LAN server, checkpoint client, alignment, Travellers, i18n, script parity, rulebook, runtime. |
| Read-only executable probes | **9 scenario checks passed**, demonstrating current overlapping-shield consumption; Harlot/White Werewolf outcomes; four global Lovers winning together; omitted victory-signature input; poison overriding Monkey illusion; Hunter rejecting red-X; Investigator ignoring illusion; ordinary Dog objective following; poison-neutral direct faction victory. |
| Registry coverage | 69 playable roles identified; each has a row above. Rulebook-only extra cards were not treated as playable characters. |
| Runtime used | Node **22.23.2**, npm **10.9.8**, below repository-declared Node `>=26.13.1 <27` / npm `>=11.20.0 <12`. Passing results do not replace rerunning on the supported toolchain before implementation handoff. |
| Initial test startup | Sandboxed Vitest failed before running tests with esbuild `spawn EPERM`; the same test selection subsequently passed outside the sandbox. No test failure was hidden or treated as a gameplay defect. |

The probes transpiled the actual TypeScript modules into a temporary in-memory CommonJS loader, substituting asset URL imports only. They made no source/test files or backend changes. An initial probe assertion over-specified which random false non-evil Monkey card would be chosen; it was corrected to assert the actual invariant (not Illusionist), and all nine checks were then rerun successfully. These observations are not regression tests of the desired future rules.

Re-run the existing targeted suites with:

```powershell
npm test -- src/test/lib/gameRules.test.ts src/test/lib/immunity.test.ts src/test/lib/victory.test.ts src/test/lib/actor.test.ts src/test/lib/dogWolf.test.ts src/test/lib/drunkard.test.ts src/test/lib/harlot.test.ts src/test/lib/colossus.test.ts src/test/lib/archangel.test.ts src/test/lib/prophecy.test.ts src/test/lib/washerwoman.test.ts src/test/lib/phoneActions.test.ts src/test/lib/playerActions.test.ts src/test/lib/playerCharacter.test.ts src/test/lib/roleValidation.test.ts src/test/lib/roles.test.ts src/test/lib/gameLog.test.ts src/test/lib/scriptActionTracking.test.ts src/test/components/game/NightScript.test.tsx src/test/components/game/PlayerStatusPopover.test.tsx src/test/components/game/PhoneActionScreen.test.tsx src/test/hooks/useGMGameState.test.tsx src/test/hooks/usePhoneActions.test.tsx src/test/pages/PlayerView.test.tsx

npm test -- src/test/server/lan.test.ts src/test/lib/gmCheckpointClient.test.ts src/test/lib/alignment.test.ts src/test/lib/travellers.test.ts src/test/lib/i18n/i18n.test.ts src/test/lib/i18n/nightScriptParity.test.ts src/test/lib/rulebook.test.ts src/test/lib/gameRuntime.test.ts
```

Not run: full test suite, typecheck/lint/build, rulebook build/browser tests, LAN preparation/browser smoke tests, local hosted timer/action/phase/checkpoint integration scripts, physical multi-device/touchscreen tests. No application/rulebook code changed, so builds and unrelated suites were not needed to validate this document. The interaction/recovery scenarios above remain pending rather than being inferred from passing unit tests.

## Copy rules and remaining acceptance cases

Apply D23 at the start of Phase 4B: no copied Traveller roles, including Actor/Dog target selection and any other acquisition path. Grave Robber's actual role exchange with a Traveller remains allowed. Earlier copied-Traveller expectations are superseded; the permitted non-Traveller copy cases below remain unchanged.

Collector inherits a copied Dog's owner if present; otherwise it chooses an owner through a script line at the beginning of the night. Collector uses independent charges. Actor inherits existing Evil Cupid enemies and Wild Child parent. Every Cupid copy inherits the sole existing couple, and the device identifies that couple. A copied Brother joins the family. Repeated Travellers remain legal after all types are in use.

Always produce wrong poisoned information. No special failure/out-of-pool misinformation rule is approved for a hypothetical impossible case; demonstrate an actual legal state before requesting an exception. Implementation happens between completed games, so active/saved legacy-game compatibility is not required.

Keep future copy questions case-specific. If needed, distinguish Collector's once-game activation from the independent charges of its copied power before inferring a refund on source resurrection. Other settled owner rules must not be asked again.

## Suggested implementation order after approval

1. Establish current-cycle action/source identities and attack outcomes, using the existing checkpoint commit contract. Acceptance: multiple attacks, prevented attacks, independent reversion, charge and log correction, same controls after refresh, independent LAN/Postgres contract tests.
2. Reconcile protection, Shaman saves, death correction versus resurrection, delayed effects, finite-use renewal and queued Angel resurrection. Acceptance: B03–B08/B17/B19–B23 scenarios, retaining turned/objective status and deliberate Knight Tetanus behavior.
3. Preserve the single couple and add supported objective identity, independent copied Cupid arrows and couple information on the applicable devices. Acceptance: R01 plus Harlot and Dog objective consistency.
4. Apply per-power information resolution and stable resolved results with deliberate GM correction. Acceptance: mixed poisoned/illusion multi-card answers, D04 confusion, independent copied recipients and observations, missed-broadcast recovery.
5. Extend the compact GM controls using those same operations; validate desktop and touchscreen use, then physical hosted and prepared offline LAN sessions. Review only necessary EN/PT/FR rulebook amendments separately.

Each phase needs a concrete proposal/acceptance review before major cross-cutting changes. This order is a recommendation for future conversations, not authorization to start implementation. Original artwork remains byte-identical; no authentication, voting subsystem, high-frequency polling, deployment or release is implied.

Every implementation progress report, phase report and final handoff must explicitly confirm whether obsolete writers were removed as their callers migrated. Identify the migrated callers, the remaining authoritative writer, the superseded writers removed and the checks used to verify removal. If an obsolete writer remains, name its remaining callers and explain why migration is incomplete. If no callers migrated in that slice, report this requirement as not applicable. Follow the same reporting requirement in [the implementation plan](gameplay-implementation-plan.md#instructions-for-the-next-conversation).

Maintain ROADMAP implementation checkboxes as work proceeds: tick fully implemented and verified requirements, including their subordinate clauses; leave partial or blocked work unchecked with a concise evidence/progress note. Physical playtests and owner-controlled validation require owner confirmation. Approved superseding decisions must be integrated directly into ROADMAP, this audit and the implementation plan, with completed entries reopened where necessary. Each handoff must report those tracking changes as well as obsolete-writer removal.
