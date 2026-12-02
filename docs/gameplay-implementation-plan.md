# Gameplay implementation plan

Prepared 1 December 2026 against commit `b91f3d534f44725850c2760150d5941373a59767`. The document was originally planning only; the owner subsequently authorized Phases 0–1, Phase 2A and then **Phase 2B**, sequentially. See [Phase handoffs](#phase-handoffs) and the [Phase 0 baseline](gameplay-phase-0-baseline.md) for implementation status and evidence. Phase 2B is delivered below; **stop before Phase 3. Phases 3–7 remain pending**. The original planning task added this plan alongside the audit without changing application code or the owner's roadmap.

Read [AGENTS.md](../AGENTS.md), [gameplay-audit.md](gameplay-audit.md) and [ROADMAP.md](ROADMAP.md) before starting a phase. The audit supplies the character inventory, source evidence, B01–B26 findings, potential issues P01–P07 and owner decisions D01–D22. The decisions take precedence over older audit prose, existing tests and the earlier suggested implementation order. In particular, Brothers' family-wide poison gate is intentional, Housemaid ignores illusions, and supporter survival is optional. Do not reopen those decisions.

Preserve the single Lover couple and its existing mechanics. All Cupid copies inherit it with independent charges; show the pair on their devices. Keep source-specific corrections and one supported objective per character.

## Required invariants

| Area | Requirement already decided |
| --- | --- |
| Cycle and correction | Night start through the following day and Tribunal, ending at next night start. Revert only current-cycle actions. Old mistakes use ordinary GM corrections; no historical rollback system. |
| Attack outcomes | Retain independent attempted, prevented, successful, saved and reverted attacks. Distinguish group hunt from individual wolf powers. Red-X derives from remaining successful unsaved attacks. |
| Protection | Applicable non-one-time protection precedes one-time protection. Cupid protects both members of its couple against all attacks. Applicable immunity can prevent Lover, Servant and Gambler suicide. |
| Death and revival | Red-X is not permanent death. Little Red checks Hunter's permanent death. Legitimate resurrection restores applicable uses and burned powers, retains alignment/objective and relationships, and does not erase legitimate consequences of the original death. Correcting an erroneous death does reconcile its dependent consequences. |
| Delayed actions | Angel approval queues revival for the beginning of the next night. Tetanus remains delayed, survives legitimate Knight revival and cannot be removed by Shaman; immunity is evaluated when its attack resolves. Poisoned Knight execution redirects Tetanus randomly. |
| Poison | Condition remains binary, with independent originating power sources. Gypsy transfers all active sources on the chosen target. Poison removal must not undo permanent legitimate effects. No Manual Poison. Poison alone never changes victory eligibility. |
| Character poison exceptions | Vintner redirects the full poison-plus-immunity power. “If poisoned: No effect” means poison does not alter the power. Any poisoned Brother disables family rescue. Preserve Hunter/Soldier before poison-applier order and applicable prior poison. |
| Information | Applicable illusion beats poisoned misinformation, evaluated per item. Indirect illusion information is confused; Raven only when the illusion target is Evil. Housemaid ignores illusions and reports closest poison. Poisoned information must be wrong. Preserve Drunkard's inverse condition. |
| Objectives | One effective objective per character: Solo before factions, the sole couple objective before single-survivor objectives. Every copied Cupid supports the existing pair with independent protective charges. |
| Supporters | A supporter may, but need not, survive; only supporters of the specific winning objective may coexist with it. Cupid supports its own pair. Harlot supports the particular White Werewolf, couple, or Secret Lover and partner; it does not become another instance of their power. |
| Copy placement | Dog acts independently while awake with owner and keeps its own guiding line; Actor cannot inherit a living idol; Mime substitutes at Mime's position; Collector is called independently as Collector. Retain intentional per-character acquisition rules. |
| Repeated Travellers | Same-role Travellers are legal after all Traveller types are in use; source identity cannot be a singleton role lookup. |
| Presentation and authority | GM adjudicates physical votes/consent. Phones show intended information only; shared log opens at GM discretion. Both hosted and prepared fully offline LAN remain supported. No new authentication or voting infrastructure. |

Tie already exists for everyone permanently dead. Preserve it; do not invent a winning faction or assume approval for additional automatic tie behavior.

## Dependency order and delivery boundaries

| Phase | Deliverable | Prerequisite | Independently reviewable completion |
| --- | --- | --- | --- |
| 0 | Decisions, characterization and new-game state contract | Owner approves implementation scope | Concrete regression scenarios, preservation list, new-game checkpoint contract; no mechanics changed yet. |
| 1 | Action/power identity and durable command integration | 0 | One existing action path uses the new records and transaction, survives retry/refresh; remaining callers explicitly identified. |
| 2 | Independent attacks, protection, death lifecycle and attack reversions | 1 | All death producers use the shared contract; existing single-pair behavior retained; attack regressions pass. |
| 3 | Source effects, uses, revival and approved copy lifecycles | 1; integrate with 2 for protection/death | Poison, temporary/permanent effects, charges and delayed revival have correct source and correction behavior. |
| 4 | Identifiable relationships, one objective and victory | 2 + 3; relevant decisions approved | The single pair, independent Cupid copies, supporters, Secret Lover and victory work together, including action reversions. |
| 5 | Stable information results and event-derived observations | 2 + 3; 4 for relationship information | Shared per-power resolution for originals/copies, guaranteed-wrong poison, correct illusion priority and durable resend/correction. |
| 6 | Contextual GM controls and complete reversion integration | 2–5 operations available | Compact source-specific menus invoke those same operations in circle/list; no second mechanics implementation. |
| 7 | Complete interaction verification, documentation and human handoff | 2–6 | Every audit/roadmap item has explicit evidence or a pending reason; both backend checks and physical playtest handoff recorded. |

Phases 2 and 3 may be split into smaller sequential changes. Parts of 5 can follow 3 before 4 if they do not depend on relationships. Basic source-specific controls may land with each completed operation; phase 6 finishes coverage and presentation. Do not make users wait for a separate final phase to get basic correction tests. Do not begin multiple foundational rewrites simultaneously.

Every functional slice must include application, charge use, log effects, repeat/retry behavior and applicable reversion. Foundational records alone do not complete a gameplay requirement. Conversely, do not replace working unrelated character logic merely because a new record type exists.

## Shared mechanisms to establish

These are responsibilities, not a commitment to a new generic framework or a large prescribed file tree. Implement small typed helpers under `src/lib` as callers actually migrate. React/transport code supplies intent, current state and context; mechanics produce a resolved plan for the existing checkpoint command.

| Mechanism | Minimum data and behavior | Existing implementation to extend |
| --- | --- | --- |
| Action identity | Stable action ID distinct from transport retry ID; cycle ID/order; actor or collective hunt; actual power instance; selected and resolved targets; resolved random choices; use consumed; dependency references and corresponding log IDs. Repeated valid actions from one source get distinct action IDs. | `gmGameState`, `useGMGameState.planChanges`, `gmCheckpointClient` command identity, `scriptActionTracking`. Script line completion remains distinct from action success. |
| Power instance | Player ID plus acquisition/life instance and mechanical power; original/copy provenance; access to the correct existing power state. Losing a copy does not erase its prior action identity. | Existing `ActorPowerState`, Dog state and role/ability projections. Add adapters before considering data-store migration. Key repeated Collector/Traveller state by actual player where necessary. |
| Attack resolution | Explicit attack kind, source, target, order, outcome, protection consumed and death-instance contribution. Derive pending death and successful killers rather than storing only the last source. | Extend `immunity.ts`; replace assignments to `killSources`/red-X in migrated producers. Keep source labels for presentation separate from attack applicability. |
| Source effects | An effect application has origin action/power, target or relationship, lifetime/expiry and causal support. Binary statuses project from active applications. Removal of one application preserves others. | Extend `sourcedEffectTargets`/poison-source behavior; retain `playerEffects` as a derived presentation interface where useful. Avoid both old and new stores remaining independently writable. |
| Usage lifecycle | Read/spend/restore a specific source's use; reset on legitimate revival/conversion according to its rules; manual checkbox adjustment remains available and does not pretend to revert the associated action. | Adapt original charge fields and independent stores through one accessor/reset path; preserve Mime's established limited-use exception. |
| Dependency reconciliation | Revert one current-cycle action and recompute affected protections, statuses, dependent actions, observations and logs. Preserve independent effects even if two causes contributed to the same flag. | Existing staged transaction; add action/effect references sufficient for the affected subsystem, not full-game time travel. |
| Relationships/objectives | Pair ID and members, originating Cupid instance, source-specific arrows; objective identity separate from powers; explicit supported objective reference; one effective objective selector. | `alignment.ts`, `harlot.ts`, `dogWolf.ts`, `victory.ts` and player-character projection. Existing effect icons become views of actual membership. |
| Resolved information | Action/receiver/power/result identity, typed result, resolved targets and random misinformation, revision for intentional correction. Reopen/resend reads existing result; deliberate correction replaces it without spending a new use. | Existing six-mode phone result cache and typed reveal results; extend durable storage and other eye reveals without replacing all reveals with one output format. |
| Contextual action availability | Given player, active power instances and current-cycle actions, list legal apply/revert operations and translated source names. Existing Revert entries remain even after source death/role change. | `PlayerStatusPopover`, `getAvailableEffects`, `ROLE_DRAG_ACTIONS`, phone-mode configuration. This is a presentation adapter over authoritative operations. |

### Reversion and persistence constraints

Persist enough resolved input and effect provenance to replay the **affected** current-cycle attack/effect sequence deterministically. For example, reverting the attack that spent a shield changes the protection available to subsequent attacks. A snapshot of the current red-X or an inverse toggle cannot resolve this. Re-evaluation reuses stored random choices; never silently reroll an unrelated action.

Differentiate dependent action invalidation from unrelated subsequent choices. A Hunter shot supported only by a corrected erroneous death loses that causal support; an independent Witch poison does not. An effect with another valid cause remains. Where reversion makes a stored target/choice impossible and no approved rule determines a replacement, surface a GM correction requirement instead of choosing a new target automatically.

Current-cycle actions can be discarded from the revertable list at the next night boundary, but persistent effects, queued triggers, relationships and their source identity must survive. Cross-boundary consequences need compact provenance even though their originating action can no longer be directly reverted. Player-visible log retention is separate from mechanical retention; its 500-event cap must not delete data needed for active effects. Do not build a complete historical event store or restore an entire old room snapshot.

Use `useGMCheckpoint.execute` for effect/use/log/result commits and roster/phase changes. Preserve the command's identity and resolved payload through retry and recovery. Phone acknowledgment/completion should reflect the durable result, including result-only actions, rather than consuming a local session before the effect commits. Keep existing uncertain-write reconciliation. No new gameplay table or server-authoritative rules engine is justified merely by adding checkpoint fields.

Implementation occurs only between finished games. No migration of active or saved legacy games, legacy gameplay adapters or preservation of an old gameplay structure is required. Version and validate the application checkpoint for new games; reject incompatible data explicitly without silently reinterpreting it. Following the owner's maintenance decision after Phase 2B, both backends validate a stable storage envelope rather than the current gameplay schema: new roles, effects, charges, action implementations and application save versions do not themselves require SQL migrations or copied LAN catalogues. Keep strict gameplay decoding in the app and transaction/room checks on the servers; migrations are for actual database or server-protocol changes. See [the storage contract](development.md#checkpoint-storage-and-migration-criteria). Do not delete saved files or perform destructive cleanup.

## Duplicates to consolidate as their callers migrate

These are verified overlapping responsibilities at the baseline, not a request for repository-wide cleanup.

| Duplicate/current divergence | Shared destination and migration | Intentionally retained differences |
| --- | --- | --- |
| GMRoom `applyPlayerStatusChange`, `handleExecute`, Pyromaniac effect/dawn loops, `applyTribunalEffects`, Servant self-red-X and both phase settlement paths | One attack/death entry contract with explicit variants, shared protection decision and contribution tracking. Migrate one producer at a time, then remove obsolete source/status writers. | Execution, exile, pending assassination, permanent death and Override retain different applicability/timing. Dawn and next-night settlement remain separate phase hooks calling shared finalization. |
| Direct immunity checks, `resolveProtectedDeaths`, fire shield checks and Tetanus checks | Extend `immunity.ts` to return the applicable protection/source and consumption; use it at initial resolution and reconciliation. | Attack scope, protection duration, explicit override, Big Bad Wolf nomination exception and protection granted after an attempt remain explicit. |
| `toggleEffect` singletons, `applySourcedEffect`, poison/illusion maps and cleanup based on source's current role | One source-application lifecycle and derived active flags for migrated effects; shared retain-if-another-source check and expiry entry point. | Permanent burn/objective changes, temporary poison/immunity, relationships and delayed Tetanus have different lifetimes; no blanket cleanup on source death/copy loss. |
| Original role charge counters, `resetUsesForRoleId`, Actor/Dog/Mime/Collector/Drunkard reset branches, conversion/revival use updates | Typed power-state access plus common spend/reset/restore helpers, initially adapting the existing stores. | Fresh copy versus inherited state is a per-character decision. Keep manual tracking and Mime exception; no universal fresh-copy rule. |
| GM drag/script actions, `applyPhoneAction`, day-request approval and generic contextual toggles | Thin input adapters into one operation per equivalent power; validate in mechanics, plan once, commit once. | Group consensus, GM approval, nominations and phone input flows remain distinct. Sharing an effect does not imply sharing target eligibility. |
| Original animal dynamic text, `getDogDynamicText`, `getCopiedDynamicText`, GMRoom Housemaid calculation | Source-parameterized per-power information calculation; translate/format the typed result for each existing presentation. | Dog wake wording, Mime silence/position, Raven-specific illusion scope, Housemaid exemption and receiver poison state. |
| GMRoom effective/ability/objective construction and `gmRosterProjection.projectGMCharacters`; separate faction checks in information/victory/phones | Extract shared character/power/objective selectors used by GM planning and phone projection; use one effective-objective resolver. | Actual Werewolf identity, apparent identity, detectable Evil status, objective and public card are distinct outputs; do not replace them with one `isEvil` boolean. |
| Broadcast eye reveal regeneration and cached phone reveal modes | Shared resolved-result lookup/persistence/delivery contract and deliberate correction revision. | Fortune Teller lists, role cards, counts, confusion, clothes and relationship checks retain typed results and dedicated rendering. |
| Log state-diff inference plus explicit action logs | For migrated operations, write linked log rows in the same plan as the action. Retire overlapping diff observers only after all their callers migrate. | Keep structural phase markers, legitimate resurrection logs and GM-opened shared log. Correction removes erroneous rows; legitimate events remain. |
| Circle/list status rendering | Continue using `PlayerStatusPopover`, supplying the same contextual action descriptors to both. | Layout and accessibility adaptations; no separate circle/list gameplay functions. |

Do not merge independent LAN and Postgres persistence implementations or their contract tests. They must implement the same command semantics but need independent verification. Do not merge Actor/Dog/Mime/Collector acquisition or script placement into a universal rule. Keep existing role registry, localized content, skin resolution, modal shells, phase/timer client and physical-table adjudication.

## Phase 0 — Confirm decisions and protect working behavior

Prepare a focused scenario inventory from all 69 audit character rows. For each relevant power, record legal source/targets/timing, healthy/poisoned behavior, charges, effect lifetime, death/return, copy eligibility, objective, visibility and correction. Add targeted characterization tests where they protect behavior being migrated; do not create exhaustive implementation-mirroring tests.

Protect existing correct behaviors explicitly: Gypsy transfers every source; Drunkard inversion; Little Red ignores Hunter red-X; legitimate Knight revival retains Tetanus; Grave Robber exchanges roles; Mime retains script position; Dog keeps an independent guiding line without creating a Cupid pair; Collector acts as Collector; lone Lover cannot win; poison does not directly change victory; shared log is GM-opened; repeated messages do not duplicate approved day actions.

Approve the decision cases below only for their dependent mechanics. Unanswered cases do not block pure source tracking or unrelated confirmed fixes. Use the repository-supported Node/npm versions and rerun affected baseline tests; the audit's 405 passing tests used an older toolchain and are historical evidence, not this plan's verification.

Exit: decisions linked to scenarios, new-game checkpoint format defined, preservation tests identified, and one next slice chosen. No production migration or deployment is part of this phase.

## Phase 1 — Establish identities and the durable operation boundary

Add the minimal action record, cycle identity, power-instance reference and resolved-result envelope. Keep role-specific power state in its existing store behind an accessor. Convert one representative existing attack input through planning/commit/logging; preserve its ordinary behavior while adding durable identity. A second attempt from the same source is a new action; retry of a lost response is the same action and command.

Extend checkpoint encoding/decoding and both backend boundaries for the approved format. Include any request resolution/result identity needed for phone completion. Do not persist every selection hover or dialog preference. Preserve timer independence and established traffic limits; consult the dated free-tier audit when changing persistence traffic and verify the resulting current behavior.

Acceptance: refresh recovers the same action/source; duplicate/reordered phone command cannot create another effect/use; lost commit response reconciles the same ID; failed write leaves usable prior state and retriable intent; an old GM tab cannot overwrite progress. Verify independent LAN and disposable hosted contracts for changed persistence, including storage failure. Test roster/phase patches with the private state in one commit. Do not proceed with a dual-authority attack store.

## Phase 2 — Attacks, protection and death correction

### 2A Independent attempts and protection

Migrate group hunt, Hunter/Soldier/White Werewolf, Colossus, Paranoid, Gunslinger/Gangster, fire, Tetanus, suicides and manual death producers into explicit attack/death variants. Complete source-aware attack reversion with each migration. Red-X selection must not reveal other night victims or prohibit the required independent attack. Preserve distinct group-hunt and individual power identities even if the actor is a Werewolf.

Consolidate immunity resolution, consumption and subsequent-attack reconciliation. Support deliberate Manual Override only where requested; ordinary Manual Kill respects applicable immunity. Narrow Big Bad Wolf execution exception using GM-supplied nomination/vote context; do not build vote capture. Servant save and suicide are distinguishable outcomes, so immunity can prevent the latter without silently undoing the former.

Acceptance: Werewolves, Hunter and White Werewolf all successfully attack A; only successful unsaved sources appear to Little Girl. First attack prevented, next succeeds, same source attacks twice, reverse first consuming attack and re-evaluate second, overlapping shields follow D02, Shaman saves all prior successes and a later attack kills again. Attempt-based observations survive prevention/save and disappear only on correction of their causes.

### 2B Death events and dependent effects

Finalize pending deaths through shared helpers at existing dawn/day-settlement boundaries. Identify actual death instances so dependent Hunter/Colossus/Cub/Astronomer/Actor/Collector/Grave Robber/Fortune Teller consequences can be traced. Preserve the single-pair membership model and reconcile the partner's dependent suicide. Phase 4 completes source-specific protection, copied Cupid support and objective handling for that same pair.

Separate legitimate resurrection, pending save and erroneous-death reversion. Correct Knight selection to include turned Werewolves retaining Villager powers; add poisoned execution redirection. Distinguish removing erroneous Tetanus from trying to heal legitimate Tetanus. Direct Perma-Kill must use the agreed death contract, with exile separate.

Acceptance: save/revert one Lover death without recreating its dependent suicide; another legitimate cause still maintains red-X; corrected Knight death removes only its Tetanus; legitimate Knight resurrection leaves prior Tetanus; applicable protection blocks delayed death at resolution; correcting death removes only unsupported retaliation/copy/trigger effects. Unchanged red-X remains night-active and permanently dead Hunter removes Little Red protection. Approved copy cases are tested through the same death contract.

Status, 2 December 2026: implemented and verified at this boundary; see the [Phase 2B handoff](#2-december-2026--phase-2b-death-events-and-dependent-effects). General charge replenishment, source lifetimes and the remaining copied-power lifecycle work belong to Phase 3; relationship/objective generalization and durable information results remain in Phases 4–5.

## Phase 3 — Source effects, charges and copied-power lifecycles

### 3A Effect identity and expiry

Migrate poison and protection first, then other effects requiring independent sources. Binary poison derives from active source applications. Repeated nightly use on the same target is a new application/renewal, not a toggle off. Preserve Gypsy's all-source transfer and the originating lifetime after transfer. Vintner poison and protection expire correctly; Mime-Witch's special expiry remains explicit. Source death/access loss does not automatically remove permanent burns, objectives or relationships.

Add action-specific apply/revert/expiry and provenance to curse, Soldier, visits, web/catches, delayed effects and clothing/activity contributions as needed. Do not move harmless presentation-only flags into a large generic engine. Correct Evil Cupid's poison guard under D11 and replacement trigger using death history, not a flag already removed at settlement. Use per-source histories for independent Spy/Boy/Advocate copies where confirmed by the accepted scenario. Repeated Travellers must not overwrite another player's uses or copied state.

Acceptance: two poison sources on A, remove one and remain poisoned; Gypsy transfers both and each expires independently; repeated same-target Vintner/skip-next-night; copied source changes role while prior effect expires by its originating power; Saviour and Collector-Saviour expire at dawn without clearing another active immunity; source death preserves permanent burn; reverted event removes only its own alert/clothing/activity contribution.

Status, 2 December 2026: implemented at the Phase 3A boundary; see the [source-effect handoff](#2-december-2026--phase-3a-source-effects-and-expiry). General replenishment and queued revival remain in 3B; copied Cupid relationship/support completion remains in 4B and general durable information remains in 5.

### 3B Uses, return to life and conversion

Unify charge access/reset for original and independent powers. Legitimate resurrection replenishes applicable limited uses and restores burned powers; red-X correction does not grant a new allocation. Restore only the selected Lover and retain their relationships, turned status and current objective. Queue Angel revival as one durable approved action due at the next night boundary; consume use once and recover pending/completed state through refresh. Do not apply Angel timing automatically to Archangel.

Vampire conversion resets target uses as required and records a keep-power choice per converted target/power instance. Remove the first-victim/global boolean assumption. Revert a conversion only through its own action and dependent effects, without erasing another objective change. Preserve approved copy state when powers are retained.

Acceptance: revive original Judge/Accuser, exhausted Fox/Monkey, burned player and approved independent copies; no refresh duplicates charges. Angel queued during day remains Ghost until next night, then returns once. Two Vampires convert different players with opposite retention choices; both survive resurrection with their own state. Grave Robber's dead former victim revives as Grave Robber. Copy access ends on idol/source revival where required, but legitimate persistent effects remain.

## Phase 4 — Relationships, objectives and victory

### 4A One effective objective with identified support

Extend the existing alignment/objective selectors to carry a faction or specific Solo objective reference independently of powers. A supported White Werewolf/Secret Lover/couple is an identified instance, not just `s02`/`as01b`/`s01`. Implement D19 priority once and use it for GM state, phone projection, Harlot, Dog and victory. Dog follows the owner's current objective repeatedly, including after owner death, except its legitimately independent transformation/override.

Supporters' survival is optional and permitted only alongside their own successful objective. Exclude the relevant permitted supporters when testing the supported characters' last-survivor requirement; do not award Harlot a win merely for surviving after the supported White Werewolf dies. Translate objective/source names and remove internal IDs from GM controls.

### 4B Single couple and copied Cupid support

Preserve the single Lover couple and its existing mechanics. All Cupid copies inherit it with independent charges; show the pair on their devices. Keep source-specific corrections and one supported objective per character.

Keep the existing pair representation where sufficient, adding only source/action provenance required for protection, corrections, objective support and Secret Lover replacement. Losing copied Cupid access does not erase the pair. Reconcile dependent suicide with independent attacks and protection; immunity may prevent suicide, and resurrection retains membership without immediately dying because the partner was already dead.

Acceptance: original Cupid and independent copies protect the same pair with separate charges; each device identifies the pair; save/revert cancels only dependent deaths; unrelated attacks remain; Secret Lover respects identity protection and replaces the partner in the single pair. Both Lovers must survive to win; their supporters may but need not survive. Harlot and Dog follow their identified supported objective. Correct victory suggestion signatures and preserve Tie.

Relationship actions, objectives, protection uses, dependent deaths and logs commit consistently through the established action contract.

## Phase 5 — Information resolution and consistent observations

Share per-power calculations across original, Actor, Dog, Mime, Collector and applicable Drunkard variants. Keep the correct information domain: Werewolf identity, apparent role, detectable Evil state and victory objective are different inputs. Do not turn Swan's village-wide pair count into a selected-group action.

Resolve applicable illusion per item before misinformation; Raven confusion only for an illusion on an Evil Being, Housemaid never confused. Housemaid shows nearest poison distance, not every poison distance. Wrong-information generation excludes the true answer; if an allowed candidate pool has no false result, demonstrate the concrete legal state to the owner before adding an exception; never silently return truth. Cache the resolved outcome per action and receiver so rerender/reopen/resend does not choose again. Deliberate correction increments result revision without another charge.

Read Little Girl killers, Bunny alerts, Washerwoman clothes, Spider catches and Investigator activity from the relevant resolved events/effect contributions. Bunny uses only group hunt and Witch-power attempts. Do not count individual White Werewolf attacks or Vintner poison. Preserve role-specific confusion, confession cleaning, persistent char and existing successful healthy Priest/Gambler/Mime illusion behavior.

Commit reveal result with any related exhaustion/use/target mutation, and deliver only intended recipients, including legally Prophet-retained Ghost powers. Reconnection recovers the same result. A gameplay correction may invalidate information that was already delivered; private replacement must be deliberate and cannot undo the players' knowledge. Do not publish a full mechanics payload to the shared display to make recovery easier.

Acceptance: mixed two-card poisoned Fortune Teller with one illusion; independent healthy/poisoned copy answers; every applicable role's illusion/poison test; Raven non-Evil illusion remains unconfused, Evil illusion confuses; nearest-poison Housemaid always-wrong poisoned result; preserved six-mode cached results; all eye reveals stable across refresh, intentional replacement and missed/duplicate broadcasts. Spy replay must not advance observation history. Mime resend must not reset acquired state or reroll its role.

## Phase 6 — Contextual controls and complete current-cycle reversions

Extend the shared compact status menu. Categories with several available actions use submenus, with hover/click on desktop and tap on touch; a single available action appears directly. Source labels distinguish player and copied power. Circle/list and other applicable views use the same action descriptors.

Provide Manual Kill, group hunt and relevant individual Kill sources; separate Perma-Kill and explicit relevant Overrides; Manual Resurrect. Character-specific poison, protection, relationship, objective, adoption/ownership, curse, delayed-death, copy, voting-effect and information correction actions identify their true sources. Do not provide Manual Poison or unrelated generic manual character effects. Hide irrelevant new actions, but retain Revert entries for current-cycle records even if the source no longer lives or has that power. Repeated attempts from a source must be individually identifiable.

Applying an action and its Revert use the same underlying operation/use state as scripts, drags and phones. Removing erroneous action/dependent log rows is not a legitimate resurrection log entry. Usage-box correction alone must not silently change the action history; expose the actual Revert when the GM needs to erase an action. Old-cycle corrections remain ordinary gameplay correction operations with the agreed historical limit.

Acceptance: every M01–M05 capability covered or explicitly marked sufficient through existing controls; original/copy source list eligibility; blocked/prevented attack has Revert; revert after source death/role loss; charges and logs consistent; same entries after refresh; no unrelated effects removed; desktop/touch/keyboard and opaque private reveals checked. Preserve GM adjudication of votes, raised hands, consent and spoken announcements.

## Phase 7 — Verification and documentation handoff

Run a final character lifecycle review for all 69 playable roles with an explicit evidence table, including every newly approved copy scenario and repeated Traveller case. Audit potential issues must be reproduced or explicitly retained as pending; do not convert a hypothesis into a fix without evidence. Update the audit's stale implementation claims and link tests/results, retaining the historical owner decisions.

For each functional slice, run focused meaningful tests. Broad shared-code changes require `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` as appropriate. LAN-sensitive slices require `npm run lan:prepare` and relevant LAN/browser tests. Changed hosted persistence requires applicable local timer, player-action, checkpoint, hosted-timer and hosted-phase checks against disposable Supabase; passing LAN does not satisfy hosted verification. Use failure injection for uncertain commits, stale GM state, lost replies and active-game recovery.

Physical handoff must cover desktop and touchscreen GM, several player phones, sleep/reconnect, refresh during applied/prevented/saved/reverted actions, sharing screens, hosted mode and prepared fully offline LAN without Supabase/internet. Report physical testing as not performed until actually done. Human balance/playtest checkboxes stay owner-controlled.

Review necessary player-facing rulebook edits separately. Keep concise EN/PT/FR meaning and shared standalone/app content; do not publish every internal interaction. Build the rulebook and run browser checks where supported if its content changes. Update AGENTS only with durable verified invariants and a link to detailed lifecycle guidance. Preserve original art, verify the asset inventory as required, and do not optimize or replace art for gameplay work.

No production migration, deployment, push, merge or release is authorized. Planning does not require those actions. Final slice handoff names files, behavior, tests run and pending, checkpoint format changes and remaining human tests.

## Coverage index

| Audit findings or additional owner ruling | Planned coverage |
| --- | --- |
| B01–B04 independent attacks, attempts, shields, Shaman/Lovers | 1, 2A/2B; 4B final relationship generalization; 5 observations; 6 controls. |
| B05–B06 revival reset and death correction | 2B, 3B; 4 relationship/objective retention. |
| B07–B09 poison lifetime, source instances, scalar poison checks | 1, 3A, 3B; 5 receiver conditions. |
| B10–B13 illusions, missing consumers, unstable results, shared history | 3A histories; 5 shared calculations/results. |
| B14 Harlot objective | 4A/4B and D19–D20 supporter correction, then 6. |
| B15 Evil Cupid replacement | 2B death identity, 3A; D11 also fixes poisoned-action guard. |
| B16 Big Bad Wolf execution | 2A contextual applicability; 6 GM context. |
| B17 Angel timing | 3B queue; 1 durable identity and 2B return contract. |
| B18–B20 permanent burn, fire/Tetanus protection, Collector Saviour | 2A/2B, 3A/3B; D12 restored burned powers only on legitimate revival. |
| B21–B23 Vampire state, use/log reversal, manual permanent death | 1, 2, 3B, 6. |
| B24 victory signature | 4A and final 4B relationship inputs. |
| B25–B26 Gangster poison and converted Knight targets | 2A/2B; actual source context preserved for copies. |
| R01 single-couple support | 4 preserves the existing pair and completes independent copied protection and couple information on applicable devices; 2 handles dependent suicide and 6 exposes source-specific controls. |
| M01–M05 GM control gaps | Operations in 2–5, integrated presentation and coverage in 6. |
| P01–P07 potential scenarios | Phase 0 scenario inventory, reproduce in their relevant phases, final evidence review in 7. Brothers/Housemaid/Angel decisions already resolved must supersede older potential wording. |
| D13 Bunny, D15 Raven, D22 Housemaid/always-wrong information | 2/3 event sources, then 5 resolution. |
| D18 suicide protection | 2A protection and Servant path, 4B Lover dependencies. |
| D19–D21 single objective, optional supporters, repeated Travellers | 1 source identity, 3 instance state, 4 objective/victory; approved copy scenarios only. |

Preserve the single Lover couple and its existing mechanics. All Cupid copies inherit it with independent charges; show the pair on their devices. Keep source-specific corrections and one supported objective per character.

## Approved copy and delivery rules

| Case | Implementation rule |
| --- | --- |
| Collector copies Dog | Inherit the Dog's owner when one exists. Otherwise provide a script line to choose an owner at the beginning of the night. Collector has its own separate power charges; do not inherit the original Dog's spent charges. |
| Collector charges | Keep Collector's charges independent in every case. Do not infer that source resurrection refunds its once-game activation; distinguish activation from copied-power charges if that distinction becomes relevant in a concrete scenario. |
| Actor acquires Evil Cupid or Wild Child | Inherit the existing Enemy relationship or adoptive parent. Do not create a new relationship/setup choice merely because the setup night has passed. |
| Any character copies Cupid | Inherit the sole existing couple, with independent arrow charges. Identify that couple on the applicable player's device. No new couples. |
| Copied Brother | Join the existing family and its survival/poison rules. |
| Secret Lover partner ambiguity | Not applicable: only one couple exists. |
| Poisoned information | Produce wrong information. No exceptional out-of-pool-card or failure mechanic is approved merely for a hypothetical impossible case. If an actual legal state has no valid false result, demonstrate that concrete state to the owner before selecting a rule. |
| Saved-game compatibility | Work happens between completed games. No support for active legacy games or old gameplay structures is required. |

These rules govern the phases. No speculative alternative authorizes a new mechanic. Remaining copy questions must use concrete legal scenarios, particularly if a future case distinguishes Collector activation usage from independent copied-power charges.

## Instructions for the next conversation

Resume only the next explicitly authorized slice. Phase 3A is the current delivered boundary; Phase 3B requires the next owner request. Follow the approved copy and delivery rules above. Implement only the approved slice, reread its current source, and add behavior tests for confirmed discrepancies. Use required skills when actually changing browser/React/Supabase code; this planning task has not run web modernization, cleanup or backend writes.

Every implementation progress report, phase report and final handoff must explicitly confirm whether obsolete writers were removed as their callers migrated. Name the migrated callers, the remaining authoritative writer and the superseded writers removed, with file/symbol references and the verification performed. If any obsolete writer remains, identify it and its remaining callers, explain why, and report the migration as incomplete; do not claim consolidation is complete while old and new paths can independently write the same gameplay state. If the slice migrates no callers, state that this requirement was not applicable to that slice.

Update ROADMAP at every implementation handoff. Tick implementation entries only when all their requirements and subordinate clauses are implemented and verified; leave partial or blocked entries unchecked with a concise evidence/progress note. Do not tick physical playtests or other owner-controlled validation until the owner confirms them. When the owner approves a superseding decision, rewrite the affected ROADMAP requirements directly, synchronize this plan and the audit, and reassess completion: reopen any checked entry that no longer satisfies the requirement. Proposed alternatives are not approved decisions. Every handoff must name the entries ticked, left partial, reopened or revised, alongside the explicit obsolete-writer confirmation.

At each handoff, append a dated phase entry stating: completed slice/commit, the explicit obsolete-writer confirmation above, actual verification and pending checks, new-game checkpoint format, remaining decision blockers and next safe slice. Keep this plan's phases pending until supported by evidence; automated checks cannot complete owner-controlled playtests. ROADMAP remains human-owned.

Verification of this planning deliverable: source locations and shared mechanisms inspected; local documentation links, finding coverage and Markdown structure checked. No application tests, build, browser or physical tests run for this documentation-only task. The audit's earlier test results are not claimed as new executions.

## Phase handoffs

### 1 December 2026 — Phases 0 and 1

**Status:** Phase 0 complete; Phase 1's representative original-Paranoid identity/transaction acceptance boundary verified. **Stop here: Phase 2 has not started.** Work is uncommitted; implementation baseline HEAD is `a5c0db8129c3c52a9d7f502fc3e953df92821f0d`. The older audit/source commit above remains historical evidence.

**Completed scope:** the [baseline](gameplay-phase-0-baseline.md) links all 69 playable role scenarios, preservation evidence and D01–D22. The original Paranoid's drag/script and approved day-request inputs now plan cycle/order, player/acquisition/life/power identity, selected/resolved target, resolved poisoned random choice, spent use, linked log IDs and result ID/revision/initial outcome. Repeated valid attempts get distinct action IDs. Retry retains the same command and resolved action; failed writes publish neither charge/effect nor completion. Stale/uncertain writers retain prior state and block; intervening local edits cannot be overwritten by a retained draft. The existing GM busy indication also covers queue synchronization, after hosted browser verification reproduced a phase click dropped during that synchronization.

**Obsolete-writer confirmation:** migrated callers are `GMRoom.applyDragAction`'s original `role-v10` path (including script drags) and `resolvePlayerActionRequest` for the original `v10-assassinate` request. `planParanoidAction`/`finishParanoidAction` use the existing `paranoidCharges`; the original increment in the general role branch was removed, and that branch now requires independent copy state or Mime. `applyPlayerStatusChange` remains the single attack/status authority for the slice; `finishParanoidAction` commits its use/receipt/linked logs. The later status/effect diff observer is suppressed for those already recorded transitions; browser verification asserts exactly one attack row, including rows without an action ID. Manual usage adjustments and reset writers intentionally remain distinct from applying/reverting an action.

**Remaining writers/callers:** copied Paranoid's dedicated charge branch remains in `applyDragAction`; all other attack producers, phase-settlement writers, protection reconciler and the generic log-diff observer for unmigrated operations remain authoritative for their existing callers. Their responsibility is not superseded by an immutable receipt. No second independently writable attack store was introduced. General attack/death consolidation, action-specific replay/reversion, copy-instance migration and automatic dependent consequences are **incomplete**, scheduled for Phases 2–3; no gameplay requirement for those systems is marked complete.

**Actual verification** (Node 26.13.1 / npm 11.20.0):

| Check | Result |
| --- | --- |
| Before-edit focused baseline | 32 files / 405 tests passed. |
| Final `npm test` | 64 files / 559 tests passed, including action identity, failed-intent retry/local-edit protection, cycle/life identity and independent LAN persistence tests. |
| `npm run typecheck`, `npm run lint` | Passed; no remaining lint warnings. |
| `npm run build`, `npm run lan:prepare` | Passed; workspace left with the prepared LAN artifact. |
| `npm run assets:check` | Passed: all 242 display images; artwork unchanged. |
| `npm run test:lan-browser` | Passed with external requests blocked: original-Paranoid failed-write retry uses byte-equivalent resolved commands, one linked attack log, restored action/source/result after refresh; existing phase/timer/role/reveal/restart flows pass. |
| `npm run test:gm-checkpoint-local` | Passed on isolated disposable Supabase/Postgres: new envelope rejection, atomic roster/phase/request/checkpoint, duplicate/reordered/stale commands, recovery identity and injected storage error rollback followed by successful identical retry exactly once. |
| `npm run test:timer-local`, `npm run test:player-actions-local` | Passed independently on the same disposable local stack; test transactions rolled back. |
| `npm run test:hosted-timer-local`, `npm run test:hosted-phase-local` | Passed against the isolated loopback API: missed-event reconnect, refresh, lost-response recovery, failed phase command, unchanged tick traffic and phase/timer variants. |
| Documentation/working-tree checks | 69 unique scenario rows match the playable registry; local links and `git diff --check` verified. |

Verification corrections were not hidden: initial sandboxed baseline could not spawn esbuild, so supported-runtime tests ran outside that restriction; an invalid fixture originally mutated a shared valid command and was corrected to clone it; LAN's added refresh assertion was corrected for uppercase phase text; hosted startup initially timed out, and a subsequent reproducible synchronization click race was fixed; SQL storage-retry reads were split into separate statements to observe prior writes. The reported results above are the subsequent successful executions.

**New-game format:** checkpoint **v3**, frontend and independent LAN/Postgres boundaries updated together. Existing v1/v2 saves are explicitly rejected by the app; prior database rows/files are retained without compatibility adapters or reinterpretation. PostgreSQL's new constraint is `NOT VALID` for existing rows, while enforcing v3 on new writes. No new table, polling or subscriptions. The migration was exercised only on a disposable local stack, not a live project.

**Tracking:** ROADMAP's Architecture and Implementation section has a dated partial-progress note. No checkbox was ticked, reopened or removed, and no gameplay requirement was revised. The audit has a dated implementation note retaining its historical decisions/findings. No decision blocker applies to this delivered slice; future copy questions still require concrete legal scenarios.

**Pending / next safe slice:** Phase 2A may next establish independent attacks, protection consumption and deterministic current-cycle correction through the existing status boundary, followed by death/dependency reconciliation in 2B. Do not treat these Phase 1 receipts as a replay ledger or expose a generic inverse-toggle Revert. No physical desktop/touchscreen/multi-phone/sleep/network playtests were performed; those remain an owner handoff across hosted and prepared fully offline LAN. Dedicated touch-drag and rulebook build/browser suites were not run because no drag geometry, artwork or rulebook content changed. No production migration, deployment, push, merge, release or commit was performed.

### 2 December 2026 — Phase 2A: independent attempts and protection

**Status:** Phase 2A implemented; stop before Phase 2B. Working-tree implementation against HEAD `a1f9eb03abf927eedf111aba7b375f3c66358b6e`; no commit, push, deployment or live migration. The Phase 0/1 entry above remains historical.

**Delivered behavior:** ordered current-cycle attack/protection/save records retain attempted, prevented, successful, saved and reverted outcomes independently. Pack hunts, individual Hunter/Soldier/White Werewolf/Colossus/Paranoid/Gunslinger/Gangster attacks, fire, delayed Tetanus, suicides and manual variants enter `applyAttack`. Public copied cards are separate from mechanical attack kind and actual actor. Original Paranoid retains its Phase 1 action/power identity. Red-X and compatibility killer labels are projections; Little Girl reads every remaining successful unsaved pending attack. Pending victims remain selectable without exposing another attack to phones. Same-source repeated valid attacks have independent IDs.

`immunity.chooseAttackProtection` applies persistent applicable shields before one-time immunity. Protection changes retain deltas so correcting an earlier shield-consuming attack also reconciles later attempts and unrelated shield changes. Fire no longer accepts Werewolf-only immunity; Tetanus evaluates applicable protection when its delayed attack resolves. Shaman saves prior successful contributions without removing attempts or Tetanus; later independent attacks can kill again. Servant's successful save and protected suicide are separate records. The sole pair retains basic pending-suicide cancellation without introducing another couple. Gangster poison resolves the other seated neighbour; physical consent/timing remain GM decisions. The Big Bad Wolf exception requires GM confirmation of Little Red's nomination and Hunter's opposing vote. Manual Kill respects protection; deliberate Manual Override bypasses it.

Circle and list reuse `PlayerStatusPopover` correction descriptors, with source, order and translated outcome. Reversion projects remaining attacks/protection, refunds the recorded use rather than resetting an allocation, and removes only linked erroneous logs/observations. Logs explicitly label prevented, successful and saved attacks. Phone actions acknowledge completion after a successful checkpoint command; failed writes retain the same resolved intent, and durable completed phone-action IDs prevent repetition after refresh before local acknowledgment.

**Acceptance boundary:** this slice corrects pending attack/save operations. Existing permanent-death/phase hooks still settle deaths. Settled attack IDs are frozen so legitimate revival cannot replay an old pending attack. Correction of finalized deaths is deliberately disabled until Phase 2B supplies death-instance and dependent-effect reconciliation. Knight trigger selection/redirection and correction, full Hunter/Colossus/Cub/Actor/Collector/Grave Robber dependencies, and general copied-power/lifetime renewal remain pending in their agreed phases. These are not claimed complete by attack replay.

**Obsolete-writer confirmation:** migrated callers are `GMRoom.applyPlayerStatusChange`'s pending attack branch, `handleExecute`, `applyTribunalEffects`, fire's former render/dawn loops, Servant's direct self-red-X, pending saves (Shaman, Seer, conversion and Brothers), and phone hunt's formerly skipped red-X target paths. `attackState.applyAttack`/`saveAttacks` plus `projectAttackState` are the remaining authority for pending attack/status/source/shield projections; `sealAttackCommand` stages use/log links in `useGMCheckpoint.execute`. Removed: direct pending-status/source assignments, generic late `resolveProtectedDeaths`, one-time toggle consumption, standalone fire death loops and phone red-X suppression. The old immunity tests were rewritten against the shared behavior, retaining the distinct scenarios. Deferred diff logging is suppressed for linked attack transitions/observations. Verification: symbol searches, TypeScript/lint, regression tests and the LAN browser's exactly-one attack-log and source-correction checks.

**Remaining writers:** reset, permanent-death/resurrection and dawn/next-night lifecycle setters remain for existing lifecycle callers, as do poison/effect/information observers outside this slice. They are not alternative pending-attack producers. Phase 2B must replace their death/dependency responsibilities; Phases 3/5 complete general source effects and observations. No repository-wide consolidation or complete lifecycle claim is made.

**New-game format:** checkpoint **v4**, with attack timeline, changed protection flags, frozen settled IDs, observation contributions, linked costs/logs and completed phone-action IDs. Browser decoder and independent LAN/Postgres validators reject v1–v3 and malformed/duplicate/future-reference records. Existing files/rows are retained. No gameplay table, auth infrastructure, voting capture, subscription or polling was added. The existing commit/retry/recovery boundary persists the resolved payload.

**Files:** mechanics in `src/lib/{attackResolution,attackState,immunity,gangster,gameplayActions,gmGameState,gameLog,colossus,phoneActions}.ts`; integration in `GMRoom.tsx`, `useGMGameState.ts` and `usePhoneActions.ts`; shared `PlayerStatusPopover`, `PlayerCircle` and `GameLogModal`; EN/PT/FR strings/types; independent LAN validator and `20261202012838_independent_attack_ledger.sql`; their focused unit/contract/browser tests; this plan, gameplay audit and ROADMAP.

**Actual verification** (Node 26.13.1 / npm 11.20.0):

| Check | Result |
| --- | --- |
| Final `npm test` | 65 files / **577 tests passed**. Includes independent sources/repeated attacks, shield priority/delta replay, saves, suicides, costs/log correction, settled contributions, phone privacy and failed durable phone completion. |
| `npm run typecheck`, `npm run lint` | Passed, no lint warnings. |
| `npm run build`, `npm run lan:prepare` | Passed; prepared LAN artifact retained. |
| `npm run assets:check` | Passed: 242 display images, artwork unchanged. |
| `npm run test:lan-browser` | Passed on the prepared build with external HTTP blocked. Includes byte-equivalent failed-approval retries, original action/power identity, exactly one attack log, source-specific refund/log removal while an independent attack maintains red-X, and refresh recovery. Existing timer/phase/restart/private-reveal/game-over flows pass. |
| `npm run test:gm-checkpoint-local` | Passed independently on disposable `wotct_phase2a`: v4 timeline validation/recovery, malformed/duplicate/future-reference rejection, atomic changes, stale/duplicate commands and injected storage-failure rollback/retry. |
| `npm run test:timer-local`, `npm run test:player-actions-local` | Passed on the same isolated stack, transactions rolled back. |
| `npm run test:hosted-timer-local` | Passed against isolated loopback Supabase: missed-event reconnect, refresh, lost reply, failed phase retry and no tick traffic. |
| `npm run test:hosted-phase-local` | Passed against isolated loopback Supabase: absent/null/invalid/legacy/mismatched timer variants preserve the intended player phase. |
| Repository checks | `git diff --check`, source-writer searches and changed-document local links checked. |

Earlier failed runs are not counted as successes: the process sandbox prevented esbuild startup; one CLI invocation could not write its telemetry; the first focused run had two superseded Colossus target expectations; hosted timer startup timed out while the frontend had a compile-time duplicate local declaration, corrected before its successful run. A final text review corrected console-encoding damage to the newly added French outcome labels and a separator. Automatic approval review once could not execute a hosted timer retry because its service hit a usage limit; normal review succeeded after the reset. Neither incident caused a live write.

**Tracking:** ROADMAP marks the independent-attacks, repeated/one-time-immunity and Shaman implementation requirements complete after their regressions; attempted-observation and overlapping-lifetime requirements remain partial. Architecture, death correction, broader copies/information and all physical playtests remain unchecked. No gameplay requirement was changed, no checked entry was reopened, and no owner item/playtest note was removed. Owner edits already present in ROADMAP on resumption were preserved.

**Next safe slice:** Phase 2B only when requested. No outstanding owner decision blocks the Phase 2A pending-attack contract. Physical desktop/touchscreen/multiphone/sleep/reconnect playtesting in hosted and fully offline LAN has **not been performed**. Rulebook build/browser and touch-drag geometry suites are not run for this slice because no rulebook text, artwork or drag geometry changed; UI verification uses the shared existing popover and automated browser flows.

### 2 December 2026 — Phase 2B: death events and dependent effects

**Status:** Phase 2B implemented and verified at its acceptance boundary. **Stop before Phase 3.** Work is uncommitted against HEAD `e8f298f2f8798d1b8493416b1bb54912954af64c`. The previous handoff was reviewed before implementation. No commit, push, merge, release, deployment or production migration was performed.

**Delivered behavior:** `deathLifecycle` identifies one life-ending instance supported by independent successful attacks, then finalizes it through the same operation at dawn, next-night settlement and direct permanent death. Exile remains separate. Red-X alone remains night-active, including Hunter's protection of Little Red; only permanent Hunter death ends that protection. Correcting one finalized attack retains permanent death when another cause supports it. Removing the last cause restores the roster in the checkpoint transaction, without consuming resurrection or granting fresh charges.

Lover suicide, Hunter/Soldier/Colossus retaliation and the extra Cub hunt carry causal support. Saves and corrections withdraw unsupported consequences and preserve independent attacks. Reverting a save can restore the same resolved dependent attack, costs and target without rerolling. Actual death history supplies Cub/Astronomer conditions and Fortune Teller's death list, and records death-time role/ability/Enemy/Prophet information rather than inferring it from a later role. Wild Child transformation and existing Grave Robber exchanges are linked to their actual supporting death. A later independent choice that prevents safe automatic restoration leaves that choice intact and surfaces a durable GM correction requirement.

Knight triggers identify their originating death and retain the selected target and due day. Nearest-Werewolf selection includes turned Villagers retaining powers, without using a Harlot's supported objective as Werewolf identity. Poisoned execution redirects across the other eligible living players, including Werewolves. Tetanus from nighttime death resolves at that day's Tribunal; daytime death waits until the following day's Tribunal. Applicable immunity is evaluated when the delayed attack resolves. Shaman cannot heal the Tetanus target's marker or save its delayed attack. Legitimate Knight return retains prior Tetanus; erroneous-death correction removes only unsupported Tetanus, delayed attacks, linked clothing and logs. The generic Remove Tetanus control/writer was removed: correction acts on its originating cause.

Actor and Collector acquisition use the shared death contract; Actor cannot acquire a living/red-X idol. Approved Dog-owner inheritance keeps independent charge state, and Actor's existing Evil Cupid/Wild Child/Cupid/Brother relationship context is retained without creating a new setup choice or couple. Legitimate source return removes copied access while retaining real death consequences and the Collector's spent activation. Erroneous-death correction withdraws unsupported acquisition/exchanges and dependent attacks, including after refresh. This does not implement Phase 3's complete charge replenishment, repeated-Collector storage or general effect lifecycle, Phase 4's objective/supporter model, or Phase 5's durable information/resend corrections.

**Commit/recovery boundary:** the resolved operation, death/support records, consumed uses, linked logs and related roster/phase changes are staged inside `useGMCheckpoint.execute`. Existing command identity, failed-intent retention and uncertain-write recovery remain authoritative. Phones receive the resulting roster projection after commit. No new polling, subscription, gameplay table, authentication or voting infrastructure was introduced.

**Obsolete-writer confirmation:** migrated callers are `GMRoom.applyPlayerStatusChange`'s permanent-death and legitimate-return branches; `settleEndOfNight`, `settleNextNight`, `applyTribunalEffects`, `beginBoneCollectorCopy`, Actor's inheritance branch, and the Hunter/Soldier/Colossus/Cub dependent-action adapters. `deathLifecycle.{identifyDeaths,finalizeDeaths,returnFromDeath,reconcileDeaths,resolveKnightTriggers,resolveTetanus}` now own the death/return/dependency contract. `inheritActorAfterDeath`/`collectDeadPower` own the migrated acquisitions. Existing original/Mime/Dog Grave Robber variants retain dedicated exchange logic in one `GMRoom.applyGraveExchanges`, invoked by shared finalization; `linkDeathConsequence`/`sealDeathCommand` link their mutations/logs. `attackState` remains the pending-attack/protection projection authority.

Removed: the direct and two phase-loop permanent-status writers; the setter-based attack-freezing shim in `useGMGameState`; duplicate direct-death Grave Robber settlement; `findClosestWerewolf`/`applyRustedKnightTetanus` and singleton Tetanus application/resolution; the separate Tetanus clothing observer and generic marker removal; direct Actor/Collector acquisition and source-return copy-loss branches. Linked death/exchange/correction transitions suppress the superseded later diff-log rows, and legitimate resurrection gets its own durable log. New-game reset setters intentionally remain. General effect/charge/information observers and per-character expiry/reset paths remain authoritative for their unmigrated Phase 3–5 callers; they are not alternative permanent-death or Tetanus producers. Their broader consolidation is not claimed complete. Verification: writer/caller searches, strict types/lint, focused death tests, independent backend contracts and browser log/roster assertions.

The obsolete `pendingActorCopyLogRef`/`pendingDogRoleChangeLogRef` observers and their unused refs were removed, as was the migrated Grave Robber path's deferred role-source bookkeeping. `sealDeathCommand` commits inherited-role and exchange-source log rows with the command, including when next-night advancement closes the previous correction window. Dedicated ownerless-Dog fallback and unrelated role/effect observers retain their existing callers.

**New-game format:** checkpoint **v5**, with compact death-instance/trigger provenance, due day, typed dependent mutations, automatic-withdrawal identity and current-cycle attack/death references. Browser, independent LAN and Postgres boundaries were updated together; malformed, missing, duplicate, self-supporting or unknown-reference state is rejected. v1–v4 saves are incompatible and explicitly rejected. Existing saved files/database rows are retained, with the new database CHECK constraint `NOT VALID` for existing rows. The 500-row player log cap does not remove the separate mechanical provenance. At the next night, attack/action correction records close; prior death/trigger identity remains compact provenance, not historical rollback.

**Files:** new `src/lib/deathLedger.ts` and `deathLifecycle.ts`; existing attack/immunity/gameplay/checkpoint modules; `GMRoom.tsx` and `useGMGameState.ts`; shared `PlayerStatusPopover` and EN/PT/FR text; independent `server/lan/gameplay-checkpoint.mjs` and CLI-created `20261202120549_death_instances_and_dependencies.sql`; unit/hook/LAN/SQL/browser regressions; this plan, audit and ROADMAP. No rulebook text or human artwork changed.

**Actual verification** (Node 26.13.1 / npm 11.20.0):

| Check | Result |
| --- | --- |
| Final `npm test` | 66 files / **611 tests passed**. Covers independent finalized causes, shield replay, Lover save/correction, deterministic save reversion, same-life repeat attacks, Knight timing/targeting/protection/overlap, retaliation, acquisition/return/exchange, command-linked inheritance logs, disabled-power reset correction, expired-selection preservation, dependent clothing, typed recovery and cross-cycle finalization. |
| `npm run typecheck`, `npm run lint` | Passed; no lint warnings. |
| `npm run build`, `npm run lan:prepare` | Passed; prepared offline artifact retained. |
| `npm run assets:check` | Passed: all 242 display images; artwork unchanged. |
| `npm run test:lan-browser` | Passed with external HTTP blocked. Covers failed-write retry, both phase boundaries, permanent-death recovery, source-specific finalized correction preserving another permanent cause, final-cause correction restoring the persisted roster, no artificial resurrection log, and refresh. Existing reveal/timer/restart/game-over flows pass. |
| `npm run test:gm-checkpoint-local` | Passed on isolated disposable `wotct_phase2b`: v5 death/trigger/mutation recovery, malformed/duplicate/unknown/self-supporting reference rejection, atomic roster/phase/approval/checkpoint writes and injected storage failure followed by identical retry exactly once. |
| `npm run test:timer-local`, `npm run test:player-actions-local` | Passed independently on the same disposable stack; SQL test transactions rolled back. |
| `npm run test:hosted-timer-local` | Passed against isolated loopback Supabase: missed pause/reconnect, refresh, lost-response recovery, failed phase retry and no tick traffic. |
| `npm run test:hosted-phase-local` | Passed against isolated loopback Supabase: absent/null/invalid/legacy/mismatched timer phase recovery. |
| Local security advisors | Completed: seven pre-existing permissive-RLS warnings for the trusted-room tables; no new validator function finding. No policy/auth changes were made. |
| Repository/documentation checks | Writer searches, implementation/phase-prose whitespace checks, 51 local documentation links, the new handoff anchor and final changed-file review completed. The full working-tree whitespace check additionally reports trailing whitespace in the concurrently owner-edited UI-planning section of ROADMAP; that section was preserved. |

Failed/intermediate runs are not counted as passing evidence. Initial focused failures included a superseded Phase 2A test that prohibited finalized correction, and a Lover fixture that incorrectly expected an independent attack on the other partner to have no legitimate suicide consequence; the distinct approved cases now have separate tests. SQL verification exposed an ambiguous alias and a v4-era storage-failure fixture, both corrected. The LAN browser caught a real new finalizer defect at second dawn: old-cycle attack IDs were being added to the new ledger; the fix filters by cycle and has a regression. Temporary boolean/exception diagnostics were removed before successful verification. One hosted browser startup timed out during concurrent cold startup; its independent rerun passed. CLI telemetry/stderr handling required the supported execution context; all database work remained local and isolated.

**Tracking:** newly ticked only `Verify Rusted Knight and Tetanus interactions`. The broader death-correction, red-X audit, Grave Robber, resurrection/reset, copies, effects, observations, usage/log, recovery, architecture and physical-playtest entries remain unchecked/partial with the progress note. No requirement or owner decision was changed, no checkbox was reopened, and no existing owner item/playtest note was removed. Owner UI-planning edits and the plan's whitespace edit made during this work were preserved.

The disposable `wotct_phase2b` stack was stopped with its backup retained. The owner's pre-existing local Supabase services were left running, and the final prepared LAN artifact remains available.

**Pending / next safe slice:** Phase 3A only when requested: source-effect identity and expiry, followed by Phase 3B's replenishment/queued revival and remaining approved copy lifecycles. No owner decision blocks this delivered Phase 2B boundary. Physical desktop/touchscreen/multiple-phone/sleep/reconnect testing in hosted and fully offline LAN was **not performed**; browser-isolated phones are automated evidence only. Rulebook build/browser and touch-drag geometry suites were not run because no rulebook content, artwork or drag geometry changed. Manual review of an incompatible saved game must not be mistaken for migration support. Do not continue to Phase 3 in this handoff.

### 2 December 2026 — Storage maintenance follow-up

**Status:** implemented and verified; Phase 3 remains pending. The disposable `wotct_envelope` stack was stopped with its backup retained; the pre-existing local Supabase stack remains running. The final prepared offline artifact is retained.

**Scope:** owner-authorized maintenance change after Phase 2B, not Phase 3. The owner requested that adding ordinary characters/statuses cease requiring migrations to update hardcoded current gameplay lists. The example reveal/triple-vote character is a test scenario only; no character, artwork, vote rule or Phase 3 mechanic was implemented.

**Boundary:** hosted and LAN storage now accept a stable `{ version, state }` envelope. `version` is an application save version, not a database schema version. The backends accept positive safe-integer versions and object state, enforce safe JSON/64-level nesting/the existing 750,000-byte payload bound, and retain all command/room/roster/phase/request/revision/atomicity checks. The application remains on v5 and still rejects incompatible versions, unknown roles/effects and invalid action/death references before use. `commitGMCheckpoint` also invokes the existing decoder before sending writes, so malformed local plans cannot replace the last usable checkpoint. Storage acceptance does not assert that the running app can interpret a payload. This supersedes the earlier handoffs' requirement that SQL/LAN understand and reject every malformed gameplay record or obsolete application version; their historical verification remains dated evidence.

The phone approval queue now validates a bounded `<role>-<action>` namespace rather than enumerating implemented powers. Its usage-counter namespace comes from the role prefix. Room-scoped actor/target checks, explicit approval decisions, queue/receipt bounds, revisions, duplicate handling and transactional checkpoint/use/roster/phase writes are preserved. The app's typed action map and gameplay checks remain authoritative for legal powers and timing. The existing Archangel role-card target protocol remains explicit; changing target types or server transaction behavior can still need a migration.

**Maintenance rule:** add ordinary role/status IDs, simple persisted flags, charge/state fields, application save versions and player-targeted requests in app code/tests. Do not copy or generate the current app catalogue/schema into server validators. Migrations remain appropriate for actual database structure, permissions, storage constraints, server queries/transactions or transport-protocol changes. New rows/JSON keys are not themselves a schema change. The [development contract](development.md#checkpoint-storage-and-migration-criteria), AGENTS and this plan now record that rule.

**Obsolete-writer/validator confirmation:** no gameplay-state producer migrated in this maintenance slice; the gameplay writer requirement is not applicable. The storage caller `server/lan/server.mjs.commitGMCheckpoint` now uses `checkpoint-envelope.mjs.isCheckpointEnvelope`; the old `gameplay-checkpoint.mjs` validator and its duplicated role/status/attack/death/charge/action lists were removed. SQL's existing CHECK and `commit_gm_checkpoint` still invoke `is_gameplay_checkpoint`, now the sole generic envelope predicate backed by `is_checkpoint_json`. The new migration drops `is_current_attack_ledger`, `is_death_ledger` and `is_death_value`; the SQL contract asserts their removal. LAN `submitRoomPlayerAction`/`resolveRoomPlayerAction` use `actionRole`; SQL submit/resolve use `player_action_role`. The old LAN ACTION_ROLES map and SQL CASE/implemented-kind allowlist were replaced. Usage sync accepts structurally valid role namespaces. Historical migrations remain unchanged as upgrade history, not active alternative validators. The app's `decodeGMCheckpoint`/`isGameplayState`/attack/death decoders and typed player-action map remain the gameplay authorities.

**Files:** new `server/lan/checkpoint-envelope.mjs` and its TypeScript declaration, replacing the obsolete validator; `server/lan/{server,player-actions}.mjs`; CLI-created `20261202131429_checkpoint_storage_envelope.sql`; `gmCheckpointClient` and its pre-write validation tests, frontend/storage boundary tests plus independent LAN/SQL contracts, and the browser harness; AGENTS, development docs, ROADMAP, audit and this plan. Existing uncommitted Phase 2B work and concurrent owner documentation edits were preserved. No new dependency, table, column, polling, broadcast or subscription was introduced; no saved data was rewritten or deleted.

**Verification** (Node 26.13.1 / npm 11.20.0):

| Check | Result |
| --- | --- |
| `npm test` | 67 files / **616 tests passed**. New cases reject malformed application plans before any RPC, preserve strict application recovery rejection while storage accepts opaque data, reject invalid/unsafe/oversized/deep envelopes, and store/recover a future role/status/version through LAN restart. Future-role phone submission/duplicate/approval/use synchronization is also verified. |
| `npm run typecheck`, `npm run lint` | Passed, no lint warnings. |
| `npm run test:gm-checkpoint-local` | Passed on disposable `wotct_envelope`, including future role/status/save-version/request namespace, usage sync, removal of superseded validators, invalid envelopes, transaction rollback, stale/reordered/duplicate writes and injected storage failure followed by identical retry exactly once. |
| `npm run test:timer-local`, `npm run test:player-actions-local` | Passed independently on the same disposable local stack; transactions rolled back. |
| Hosted build | `npm run build` passed with app-side pre-write validation. |
| Prepared LAN and browser | `npm run lan:prepare` and `npm run test:lan-browser` passed; external HTTP blocked, existing private reveals/phase/death correction/retry/refresh/restart flows retained. |
| Hosted browser | `npm run test:hosted-timer-local` and `npm run test:hosted-phase-local` passed against isolated loopback Supabase; no production requests. |
| Local security advisors | Completed with the existing trusted-room permissive-RLS warnings; no new function finding. Policies/authentication were not changed. |
| Repository/docs | Local links, source callers, superseded-validator removal and changed-file review checked. Owner-edited ROADMAP content is preserved. |

The first hosted browser launch timed out before loading the app. A later run exposed a browser-harness race between button lookup and a separate click call; the helper now finds and clicks the enabled button in one browser evaluation, with no retry of a completed click. The independent hosted rerun passed. The first TypeScript check found a missing declaration for the new Node-only envelope module; the declaration was added before the successful check. Supabase CLI stderr/telemetry handling used the supported execution context; all database work stayed in the disposable stack. Application semantic-validation cases formerly duplicated in backend tests now exercise the frontend decoder against an accepted storage envelope, rather than losing their regression coverage.

**Tracking / stop:** no checkbox was ticked/reopened and no gameplay requirement or D01-D22 decision changed. Architecture remains partial for the remaining gameplay phases; its dated progress note now records this maintenance decision. Frontend save format remains v5, without legacy-game adapters. Physical desktop/touchscreen/multi-phone/sleep tests, rulebook/touch-geometry suites and a published LAN package were not run: this slice changes backend persistence/queue validation, the application save guard, the browser harness and repository documentation, with no browser controls, artwork, rulebook prose or drag geometry changes. No live migration, deployment, release, commit, push or merge occurred. Phase 3 remains pending.

### 2 December 2026 — Phase 3A: source effects and expiry

**Status:** implemented and verified at the Phase 3A acceptance boundary. **Stop before Phase 3B.** The Phase 2B and storage-maintenance handoffs were reviewed first. Changes are uncommitted against HEAD `aa176b2f2d4ad180f38a6984d0e63e342fbc896a`; concurrent owner UI-planning additions in ROADMAP are preserved. No gameplay decision changed.

**Delivered:** effects retain their originating action, player, power/acquisition context, selected/resolved target, expiry, dependent death support, observations and applicable spent use. Poison remains binary over independent applications. Selecting the same target renews an application rather than toggling it off. Gypsy transfers every active poison application, retaining each application's original expiry; transfer correction does not revive expired poison. Vintner's complete poison-plus-immunity power expires at next night start even when skipped. Poisoned redirection retains the resolved target in the committed command. Mime-Witch explicitly lasts until Mime's following-night turn, with dawn fallback when that turn is skipped. Other copied effects expire by their originating power rather than a later role.

Saviour and Collector-Saviour expire at dawn without clearing Vintner or another active immunity. Protection membership is retained at its actual position in the attack sequence, allowing correction to replay overlapping grants and later attacks. Soldier, curse, visits, webs/catches, voting effects and burn use the same source application path where migrated. Permanent burn survives legitimate source death/access loss; correcting an unsupported copied action removes its own burn and char contribution. Knight/Tetanus retains Phase 2B's dedicated death-trigger contract. Boy and Advocate histories are source-specific; completed Boy markers derive from those histories. Spy has independent seen-target histories and a committed current-cycle result, so reopening does not advance another source's history. This does not implement Phase 5's general information resolver or correction revisions.

Collectors now store copy, source, expiry and power state by actual Collector player, with separate script-line keys, charge callbacks and phone projections. One source's return or expiry does not overwrite another Collector. Existing Traveller counters remain keyed by player. Evil Cupid's poisoned-action guard was removed under D11; replacement reads recorded death-time Enemy membership after settlement removes the living flag. The browser exercises both behaviors. The sole Lover couple and existing Cupid behavior are preserved; Phase 4B still owns complete copied-Cupid support/relationship integration.

**Correction / commit boundary:** source effects, relevant web/curse/disguise costs, linked logs and dependent observations stage inside `useGMCheckpoint.execute`. Existing command identity and uncertain-write reconciliation remain authoritative. Revert entries use the existing shared circle/list correction surface and retain current-cycle source names after power loss. Reverting one event preserves independent poison, protection, catches, blood/stain/char and activity contributions. Ordinary status removal remains distinct from erasing the originating action; old-cycle actions are not made revertable. Script auto-completion now runs only after commit: the new browser regression reproduced a failed effect command being invalidated by premature completion, then verified an identical successful retry after the fix. No polling, subscription, authentication or voting infrastructure was added.

**Obsolete-writer confirmation:** migrated callers include `GMRoom.applyPlayerStatusChange`'s poison path, `handleSetIllusion`, `applySourcedEffect`, Vintner/Saviour/Gypsy/Advocate/Boy/visit/web/curse/burn adapters, `recordSpiderCatch`, disguise protection, `handleSpyReveal`, script-visible Spy knowledge and both phase-expiry boundaries. `sourceEffects.{applySourceEffect,transferPoison,expireSourceEffects,removeSourceEffect,revertSourceEffect,projectSourceEffects,reconcileSourceEffects,sealSourceEffects}` are the remaining authorities for those applications and projections. `attackState`/`attackResolution` retain attack replay; `deathLifecycle` retains death/Tetanus and acquired-power support.

Removed: poison/illusion/source-target toggle writers; current-role/dead-source and singleton-effect cleanup; separate Vintner/day-immunity and Mime-Witch expiry bookkeeping; Saviour's target-based shield deletion; direct catch-store writes; poison, burn and host-blood propagation observers for migrated contributions; global Spy-history writers; Boy's raw dawn-history conversion; and the superseded unreachable singleton/poison guards for migrated contextual effects. `poisonTargetsBySource`, `illusionTargetsBySource`, `sourcedEffectTargets` and catches are compatibility projections. Searches confirm their old GM setters now occur only in new-room reset. The singleton Collector state/setters were removed from game state, acquisitions/return, attack costs, script and roster projection; the per-phone `boneCollectorCopiedRole` metadata key remains a reader/projection, not a shared store. Fresh-room reset clears the new applications, histories/results and copies.

Unmigrated relationship/Cupid, alignment, other information and manual usage controls retain their established writers; their broader consolidation is not claimed complete. General reset/allocation and queued revival remain Phase 3B work. Verification of writer removal includes symbol searches, strict types/lint, focused behavior tests, independent storage contracts and the browser correction/recovery assertions.

**New-game format:** checkpoint **v6**; v1–v5 saves are incompatible and explicitly rejected. The app validates effect provenance, expiry, references, costs, keyed copies and results. SQL and LAN still store the stable opaque envelope: **no migration, backend gameplay catalogue or server change** was needed. Mechanical applications/history are separate from the 500-row log cap; ended/reverted receipts close at the next cycle while necessary persistent effects/history survive. Existing saved files and database rows are retained.

**Files:** new `src/lib/sourceEffects.ts`, `collector.ts`, their behavior tests and `src/test/e2e/source-effects.smoke.mjs`; `GMRoom`, `useGMGameState`, `NightScript`, `PlayerCircle`, gameplay checkpoint/roster/attack/death modules and related regression tests; this plan, audit and ROADMAP. No dependency, artwork, rulebook prose, backend function or policy changed.

**Verification** (final runs use Node 26.13.1 / npm 11.20.0):

| Check | Result |
| --- | --- |
| `npm test` | **68 files / 639 tests passed.** Includes independent poison/correction/transfer/expiry, renewal and retry identity, overlapping and copied protection, source access loss, permanent and unsupported burns, visit clothing, catches, cost refunds, death support, independent histories, repeated Collectors and strict recovery rejection. |
| Final focused checkpoint/effect tests | 2 files / **25 tests passed**, including null effect rejection after the final decoder review. |
| `npm run typecheck`, `npm run lint` | Passed; no lint warnings. |
| `npm run build`, `npm run lan:prepare` | Passed; final prepared offline artifact retained. |
| `npm run assets:check` | Passed: all 242 display images; artwork unchanged. |
| `node src/test/e2e/source-effects.smoke.mjs` | Passed on prepared LAN with external requests blocked: real GM drags, injected failed write with identical retry, two poison sources, same-target renewal, GM refresh, Vintner skip/expiry, hidden Manual Poison, poisoned Evil Cupid and replacement after permanent Enemy death. |
| `npm run test:lan-browser` | Passed: private reveal isolation/opaque backdrop, shared log on request, late Traveller, missed roster event/restart, phone/GM refresh, timers/phases, failed command retry, independent finalized-death correction and persistent roster/log recovery; no external HTTP or browser exceptions. |
| `npm run test:gm-checkpoint-local` | Passed independently on disposable `wotct_phase3a`: stable-envelope storage, atomic commands, stale/duplicate handling and injected failure/identical retry. |
| `npm run test:timer-local`, `npm run test:player-actions-local` | Passed independently on the same disposable stack; transactions rolled back. |
| `npm run test:hosted-timer-local` | Passed against isolated loopback Supabase: intended phone/GM views, refresh, missed pause/reconnect, lost reply, identical failed phase retry and no timer-tick traffic. |
| `npm run test:hosted-phase-local` | Passed independently: absent/null/invalid/legacy/mismatched timer recovery retains the intended hosted phase. |
| Repository/documentation | `git diff --check`, migrated-writer searches, local documentation links and changed-file review completed. |

Intermediate failures are not passing evidence: sandboxed esbuild startup needed the supported subprocess context; an unchanged rulebook test timed out during the first concurrent full run and passed independently and in the final full suite. The new browser initially had a cleanup-prefix and missing-Tribunal setup error, then exposed the real premature-completion retry bug described above. The first hosted-timer launch timed out loading the frontend; its independent rerun passed. A BOM in the disposable stack config blocked SQL-suite discovery until removed. Early checks inherited system Node 22; final verification was repeated with the repository-supported runtime. No production request or schema change was involved.

**Tracking / next slice:** ticked only `Ensure that poison sources are independently tracked while the poisoned condition remains binary` and `Verify Gypsy interactions with multiple poison sources`. Broader overlapping-immunity, copies, poison-interaction/observer audit, death/return/reset, objectives, information, contextual-control and architecture entries remain partial for their remaining clauses. No checkbox was reopened, no requirement/owner decision rewritten, and no owner note or physical-playtest item removed. The disposable stack was stopped with its backup retained; the owner's pre-existing local Supabase services remain running. No commit, push, merge, deployment, release or live migration occurred.

Physical desktop/touchscreen/multiple-phone/sleep/reconnect testing in hosted and fully offline LAN was **not performed**. Automated browser contexts are not physical devices. Rulebook build/browser and touch-drag geometry suites were not run because no rulebook content, artwork or drag geometry changed. No published LAN package was produced. There is no new owner-decision blocker at this boundary. **Next safe slice: Phase 3B only when requested; stop here.**
