# Phase 7 — Gameplay evidence and physical handoff

Review date: **3 December 2026**. Scope: the [agreed Phase 7](gameplay-implementation-plan.md#phase-7--verification-and-documentation-handoff), following the [Phase 6 handoff](gameplay-implementation-plan.md#3-december-2026--phase-6-contextual-controls-and-current-cycle-corrections). Decisions D01–D32 remain authoritative. This register supersedes the audit's **1 December baseline implementation claims**, not its historical evidence or owner decisions.

**Focused follow-up, 3 December 2026:** D33–D37 resolve all five owner questions and authorize the bounded P02/P04/P07 changes. The [implementation handoff](gameplay-phase-7-closure-review.md#implementation-handoff) supersedes this original register's outstanding reproduction/decision/failing descriptions for those ten cases. It records permanent copied-Sister conversion, sequential current-role exchanges, stable Drunkard identity, red-X/pack handling, corrected Paranoid Tribunal prose, first-night Gambler exclusion and poisoned Secret Lover Tribunal prose. Broader role/audit evidence remains bounded; overall human acceptance and H1–H4 remain pending.

Original investigation execution: **21 disposable prepared-LAN fixtures completed**, with no browser exceptions/external HTTP requests; **7 focused existing suites / 237 tests passed**, plus in-memory Gambler/Priest probes. Those executions reproduced defects as well as correct behavior. See the [original record](gameplay-phase-7-closure-review.md#original-investigation-execution-record) separately from the subsequent implementation checks.

The final review covers all **69 playable roles**, B01–B26, R01, M01–M05, P01–P07 and the gameplay ROADMAP requirements. Evidence below distinguishes executable regressions, source review, narrated physical adjudication and pending cases. A green shared helper or one backend is not proof of every role/transport combination. **Physical multi-device testing has not been performed.** Outstanding P02/P04/P07 cases keep the broad gameplay/copy/poison/death audits partial; this is a verification/documentation handoff, not a claim that every combination has passed.

## Reading the evidence

All roles were compared with their normal/poisoned entry in [rulebookContent.ts](../src/lib/rulebookContent.ts), the [baseline scenario inventory](gameplay-phase-0-baseline.md#inventory-all-69-playable-roles), registry and appropriate current operations/script/phone projection. Each row names the distinct evidence and the available GM path. The shared lifecycle below applies to every row; role-specific tests do not exhaust its cross-product with every other character.

| Key | Current source and executable evidence |
| --- | --- |
| A | [attackState](../src/lib/attackState.ts), [immunity tests](../src/test/lib/immunity.test.ts): independent contributions, applicable protection priority, shield replay, saves, suicide, source-specific use/log correction. |
| D | [deathLifecycle](../src/lib/deathLifecycle.ts), [death tests](../src/test/lib/deathLifecycle.test.ts): pending versus permanent death, dependent retaliation/triggers, real exchange, resurrection versus correction, old-cycle boundary. |
| E | [sourceEffects](../src/lib/sourceEffects.ts), [effect tests](../src/test/lib/sourceEffects.test.ts): independent originating applications, binary poison/transfer, renewal/expiry, copy loss, permanent burn, history and observation correction. |
| U | [powerUsage](../src/lib/powerUsage.ts), [return tests](../src/test/lib/returnActions.test.ts): per-allocation reset/refund, original/independent stores, queued Angel, immediate-return distinction, Vampire retention, copied Brothers. |
| O | [objectives](../src/lib/objectives.ts), [objective tests](../src/test/lib/objectives.test.ts), [victory tests](../src/test/lib/victory.test.ts): one identified objective, optional supporters, original power independence, poison-neutral outcomes/signatures and all-dead GM Tie. |
| R | [relationships](../src/lib/relationships.ts), [relationship tests](../src/test/lib/relationships.test.ts): one pair, independent copied arrows, replacement/cover, protection/suicide, permitted acquisitions and real Traveller exchanges. |
| I | [information](../src/lib/information.ts), [information tests](../src/test/lib/information.test.ts): original/copy resolver, per-item illusion/poison, saved result/revision, empty domains, event-derived clothes/alerts/activity and independent corrections. |
| N | [nightScript](../src/lib/nightScript.ts), [NightScript tests](../src/test/components/game/NightScript.test.tsx), [locale parity](../src/test/lib/i18n/nightScriptParity.test.ts): script order/availability, dedicated acquisition/placement, source-specific controls and poison wording. |
| F | [phoneActions](../src/lib/phoneActions.ts), [phone tests](../src/test/lib/phoneActions.test.ts), [phone hook tests](../src/test/hooks/usePhoneActions.test.tsx): eligibility, consensus, typed private result, retry/reopen, copied/death-triggered sources and simultaneous screens. |
| C | [contextualActions](../src/lib/contextualActions.ts), [contextual tests](../src/test/lib/contextualActions.test.ts): shared circle/list descriptors, source eligibility and retained corrections, selections, protected Kill/Perma-Kill, own use/log reconciliation. |
| V | [playerCharacter](../src/lib/playerCharacter.ts), [projection tests](../src/test/lib/playerCharacter.test.ts), [PlayerView tests](../src/test/pages/PlayerView.test.tsx): intended role/objective, public Traveller card/private faction, retained powers and refresh/reconnect projections. |
| K | [checkpoint client tests](../src/test/lib/gmCheckpointClient.test.ts), [checkpoint hook tests](../src/test/hooks/useGMCheckpoint.test.tsx), [boundary tests](../src/test/lib/checkpointBoundary.test.ts), [LAN contracts](../src/test/server/lan.test.ts): resolved command identity, failed/stale/uncertain writes, revision/deduplication/atomicity, strict app decoding and opaque storage. Independent SQL suites are [checkpoint](../supabase/tests/gm_checkpoint.sql), [timer](../supabase/tests/timer_rpc.sql), [player actions](../supabase/tests/player_actions_rpc.sql). |

`GM` below means the existing [GMRoom](../src/pages/GMRoom.tsx) adapter, not a second mechanics implementation. Contextual paths use C and the same drag/script/phone operation. `Revert` refers to its recorded current-cycle source; older mistakes use ordinary GM correction, without historical rollback. Physical use/vote/consent remains narrated and tracked by the GM.

## All 69 role lifecycle rows

| Role | Distinct normal/poisoned, timing, return/copy evidence | GM apply/correct path and remaining limit |
| --- | --- | --- |
| e01 Werewolf | A/D/F/N: consensus hunt, poisoned attempted hunt, independent second hunt and individual powers. | Hunt phone/script/context; attack Revert. **P02** dead poisoned pack source pending. |
| e02 Evil Witch | E/A/F: self/other poison, overlap/transfer/expiry; target's actual poison grants intrinsic immunity. | Source poison/context; originating effect Revert. Full copy/poison cross-product remains bounded by P04. |
| e03 Shaman | A/I/U/F: save prior successes, retain attempts, later kill, no Tetanus healing; own two uses. | Script/phone/context save; saved-event Revert; manual counters. |
| e04 Fortune Teller | D/I: actual death history, mixed per-card illusion/false identity, source-specific stable resend. | Private eye, deliberate replacement; death correction updates causal history. |
| v01 Little Girl | A/I: every successful unsaved killer; prevented/saved/reverted excluded, distinct pack/Hunter/White Wolf and per-source illusion. | Eye/resend/replacement; originating attack correction. |
| v02 Bear Tamer | I/N: nearest living neighbors, poison inversion, illusion confusion, independent source condition. | Script information; source effects/attack correction; private result presentation. |
| v03 Raven Tamer | I/N: living Evil count; wrong poisoned count; only living Evil illusion confuses. | Script information, shared resolver; D31 original/copy regressions. |
| v28 Swan Tamer | I/N and [gameRules tests](../src/test/lib/gameRules.test.ts): village-wide circular adjacent Evil pairs; D31 Evil-only illusion and wrong count. | Script information; no obsolete selected-group action. |
| v04 Fox Tamer | I/F/N/U: living trio, first-night condition, poisoned inverse, illusion confusion, exhaustion/reset. | Private selection/confirmed result/replacement; own exhaustion tracking. |
| v05 Bunny Tamer | I/A/E: only group-hunt/acting-as-Witch attempted targeting, prevention/save retained; poisoned inverse/confusion. | Script alert; originating attempt/effect Revert. Vintner/individual White Wolf excluded. |
| v26 Monkey Tamer | I/F/N/U and [Monkey tests](../src/test/lib/monkeyTamer.test.ts): self/Ghost inspection, D24 wrong current-character pool, stable result, exhaustion. | Private drag/eye/phone, replacement, independent exhaustion; no reroll on resend. |
| v06 Puppeteer | F/N/A: apparent pack participant, physical identity distinct from objective; poisoned cannot participate; consensus waits. | Pack/ally phone and script; hunt Revert retains individual participant contributions. |
| v07 Rusted Knight | D/A: actual death, converted wolf proximity, poisoned execution redirect, day/night due date; revival retains Tetanus. | Shared death trigger/Tribunal resolution; originating death/attack correction, no Remove Tetanus toggle. |
| v08 Hunter | D/F/N/C: red-X remains active; permanent-death retaliation window, dependency/use/log correction; Little Red protection. | Death-triggered phone/script/context shot. **P07** prior-poison expiry sequence still needs integrated regression. |
| v08b Little Red | D/A: Hunter red-X retains protection, actual death ends it; intrinsic scope and execution nomination exception. | Automatic protection/shared attack; physical execution confirmation and explicit Override. |
| v09 Captain | E/F/N/C: source-specific Soldier appointment, poisoned redirect, former Soldier death-action order. | Appointment drag/phone/context; effect Revert. **P07** Soldier's retained poison at retaliation pending integrated test. |
| v27 Colossus | D/A/F/N and [Colossus tests](../src/test/lib/colossus.test.ts): hunt-dependent retaliation, poisoned redirect, one-use/reset and dependent withdrawal. | Approval/phone/script/context shot; attack Revert; consent/eligibility remains GM-led. |
| v10 Paranoid | A/C/K: independent original/copied charges, poisoned resolved target, prevention, failed retry, refresh and source correction. | Day drag/approval/context and own Revert. **P07** repeated Tribunal announcement still scalar/source-review pending. |
| v11 Village Elder | E/F/N: originating vote marker, poison variant, following Tribunal and renewal/history. | Source drag/phone/context/Revert; actual vote effect physically adjudicated. |
| v12 Gypsy | E/F/I: selected living trio, all active poison transferred, each expiry preserved, independent stains; ignores illusion. | Existing multi-seat selection; saved transfer Revert. No generic target toggle. |
| v13 Judge | U/O/N: own two uses renewed only on legitimate return; dead Judge branch retained in GM Tribunal prose. | Physical Tribunal cancellation, usage/script tracking. Poisoned result remains narrated. |
| v14 Accuser | U/N: two uses reset on legitimate return, not erroneous-death correction. | Physical forced-execution request and use/script tracking; poisoned ineffective request narrated. |
| v15 Pyromaniac | E/A/I/F: own acquitted house, poisoned redirect, permanent burn, proper protected fire, independent clothes. | Source burn action/context; origin Revert; permanent burn survives valid source/copy loss. |
| v16 Sleepwalker | E/F/I/N: early-night visit, poisoned redirect, host source and independent propagated blood/correction. | Private visit/drag/context and saved effect Revert; sleep/reconnect physical test pending. |
| v17 Saviour | E/A/U: full night immunity/redirect; original and copied dawn expiry preserve Vintner protection. | Source target/phone/context/Revert; history remains per power. |
| v18 Angel | U/F/V: approved Ghost queues next night, saved randomness/use/death support, identical retry and one allocation. | Day approval, queue/correction and next-night settlement; Ghost remains dead in day. |
| v19 Prophet | E/F/V/I and [prophecy tests](../src/test/lib/prophecy.test.ts): following day/night retention, poison failure and eligible Ghost eye/reconnect. | Source prophecy/context/Revert; private retained-power delivery. |
| v20 Housemaid | I/N: all living poison distances, equal/opposite/dead seats, retained Ghost origin; poison wrong and D32 ignores every illusion. | Shared script resolver, independent copied poison; no target/illusion editor needed. |
| v21 Lamplighter | I/U: saved living finite-power card/usage, illusion before false uses, empty domain and manual-use stability. | Private eye/resend/replacement; no reroll after unrelated counter edit. |
| v29 Private Investigator | I/F/N: living trio, event-derived activity count, wrong poison/confusion, saved private result. | Trio selection/replacement; source-event correction preserves independent activity. |
| v22 Boy | E/I/N/F: own accusation history and marker, truthful/inverse/confused response. | Source accusation/context, saved history correction; physical nomination adjudication retained. |
| v23 Spider Tamer | E/I/F/N: own web/free replacement/paid move, catches from each attempt, poison/illusion identity and own history. | Source web selection/context, eye/replacement, source-event Revert/refund. |
| v24 Vintner | E/A/C: redirected combined poison/protection, consecutive renewal, skipped-night expiry, transfer and target immunity. | Source phone/drag/context; compound Revert; no separate Manual Poison. |
| v25 Priest | F/I and [Washerwoman tests](../src/test/lib/washerwoman.test.ts): living/Ghost confession, excludes self, poison blocks wake, illusion identity and cleaning. | GM-approved private confession; reciprocal physical reveal narrated (**P07**). |
| m01 Big Bad Wolf | A/E/C/N: independent hunt/disguise, scoped execution bypass, priority/expiry and copied uses. | Explicit source protection and Revert; checkbox only tracks use; physical nominator context. |
| m02 Werewolf Seer | A/I/F: pending hunt victim save/reveal, poisoned card, per-item illusion and saved replay. | Private eye/phone/save, replacement and saved-event correction. |
| m03 Vampire Wolf | U/A/O: own victim conversion, per-target retention/uses, legitimate revival and independent attack/objective preservation. | Victim-only action, per-conversion retention control, own return-action Revert. |
| m04 Ankou | N/GM Tribunal branch and D11: no hunt; actual execution-derived dead voting benefit; poison has no power effect. | Script/usage/physical Tribunal handling. No digital voting engine; death-trigger audit remains partial. |
| m05 Evil Cupid | E/C/R/U: poison does not disable; death-history replacement, original/copied Enemy provenance and one-time protection. | Source relationship/context/Revert; actual target death ends marker, erroneous death restores it. |
| m06 (Were)wolf Tamer | O/F/I and [gameRules tests](../src/test/lib/gameRules.test.ts): real pack/objective, hidden detectable Evil identity, poison pack behavior. | Pack action and apparent-role information; no conflated Evil/power/objective selector. P02 applies. |
| m07 Mother | E/F/N/C: initial/free replacement curse, poison blocks, own source/history/charge. | Target phone/drag/context/Revert; physical accusation lifts curse via GM correction. |
| m08 Werewolf Cub | D/F: actual day/night death enables next-night second hunt; causal correction and different target. | Death finalizer/pack script; originating death Revert, independent hunt receipts. |
| s01 Cupid | R/A/U/O/V: sole pair, independent original/Actor/Dog/Mime/repeated Collector arrows, poison prevents arrows; own allocation. | Pair setup/arrows/context/Revert, usage tracking; applicable Cupid phones identify the pair. |
| s02 White Werewolf | O/A/F and [gameRules tests](../src/test/lib/gameRules.test.ts): independent third-night shot, poisoned optional second target, Solo despite poison. | Target/action/context/Revert; **P07** GM script solo wording excludes red-X wolves while the GM action/phone helper counts them as living; integrated reproduction/correction pending. |
| as01b Secret Lover | R/O/F/V: protected identity cannot be found; sole-pair replacement, poisoned failure, supported objective and concealed former member. | Private check, replacement/context/Revert. **P07** poisoned betrayal announcement condition not adjudicated anew. |
| f01 Thief | E/N/F/O: second-night faction separate from recurring poison-blocked vote revocation and next-night expiry. | Physical faction choice/objective controls; source vote action/context/Revert. |
| f02 Spy | I/E/F: unseen living non-public targets, D28 catalogue eligibility, absent-role poison, illusion priority, own history. | Private eye/resend/replacement; resend/revision never consumes another history entry. |
| a01 Drunkard | I/N/V and [Drunkard tests](../src/test/lib/drunkard.test.ts): hidden replacement and inverse poison, nested Actor/Dog, own results/uses. | Setup/private replacement and ordinary power interfaces. **P04** roster-change replacement reselection needs integrated test. |
| a02 Wolf-Dog | R/O/E/U/N/F and [Dog tests](../src/test/lib/dogWolf.test.ts): own owner/charges/parent/Idol; owner-alive power access, objective follows after death. | Owner/context/selection Revert; own guiding line while awake with owner; wolf fallback. |
| a03 Mime | I/N/U/R: replacement at Mime position, illusion chooses Illusionist, own stores, no ordinary limited-use spend. | Mime eye and copied line/phone/context; resend/replacement never reacquires or resets uses. |
| a04 Actor | D/R/N/U/C and [Actor tests](../src/test/lib/actor.test.ts): living Idol choice, inherits only after permanent death at intended night; source return ends access. | Idol/context/Revert; two change uses, existing Enemy/parent/pair inheritance. |
| a05 Grave Robber | D/R/U/V: pending unknown victim; actual two-role exchange, Ghost returns as Grave Robber, allocation/objective correction. | Source pending target/context; originating death Revert; real Traveller exchange remains legal. |
| a06 Illusionist | E/I/F/C: self/other target, poison fails, independent instances/expiry, per-item information priority. | Source phone/drag/context/Revert; consumers remain typed, Housemaid exempt. |
| a07 Washerwoman | I/E/F and [Washerwoman tests](../src/test/lib/washerwoman.test.ts): living trio, four clothing properties, wrong poison/confusion; cleaning/transfer/burn. | Private selection/result/replacement; causal contribution correction. Gypsy transfer itself exempt from confusion. |
| l01 Townsfolk | O/D/V: no invented power/use; ordinary faction and shared death/poison/couple/conversion/projection. | Manual Kill/Perma-Kill/Resurrect/objective and source correction; no character action. |
| l02 Wild Child | D/O/C/R and [Dog tests](../src/test/lib/dogWolf.test.ts): parent, actual-death transformation, inherited parent, permanent conversion. | Source adoption/context/selection Revert; legitimate poison expiry does not undo transformation. |
| l03 Sisters | [gameRules tests](../src/test/lib/gameRules.test.ts), O/N/GM: physical introduction/revenge, poisoned Evil original converts permanently. | Faction/objective/usage/script controls; complete copied-conversion sequence remains **P04**, not assumed from original helper. |
| l04 Brothers | U/D: copied family membership, any poisoned Brother blocks family rescue, sufficient survivors and shared saves. | Dawn family rescue and attack/save correction; D16 deliberately retained. |
| l05 Astronomer | D/N: actual death and poison snapshot affect following-night hunt, legitimate return retains trigger; erroneous death withdraws it. | Death/script pack suppression; originating attack correction. |
| l06 Servant | A/D/C/F: save then separate sacrifice, applicable suicide protection, poison fails save; companion-event correction. | Save phone/drag/context; Revert either companion corrects both without erasing unrelated attacks. |
| t01 Lawyer | U/N/O and [Traveller tests](../src/test/lib/travellers.test.ts): per-player one use/faction; physical Tribunal outcome, poisoned opposite result. | Usage/script and GM adjudication; no copied Traveller power or vote capture. Repeated uses checked by U. |
| t02 Gambler | F/A/N: living/Ghost group, confirmed role guess, illusion identity, poison cannot wake; wrong guess protected suicide. | Private guess/ignore and own source attack correction. Repeated buttons independent. **P07** first-night no-deaths conflict pending. |
| t03 Gunslinger | A/U/F/C: physical voter eligibility, poisoned different target, per-player one use/return. | GM shot/drag/context/Revert; voters remain physical. |
| t04 Devil's Advocate | E/F/N/C: own prior-target history, normal execution protection versus poisoned execution instruction. | Source target/context/Revert; nomination-triggered execution narrated, not automatic vote capture. |
| t05 Bone Collector | E/D/U/R/N/C: player-keyed repeated copies/uses, latest actual death, source return, Collector-Dog existing/new owner and fresh copied uses. | Day approval/stop copy, own independent script, selection Revert; activation distinct from copied charges. |
| t06 Bureaucrat | U/N/GM Tribunal branch: per-player two uses/return, poison ineffective, secret faction/public Traveller. | Physical anonymous-Tribunal request and use tracking. No digital ballot engine; repeated stores player-keyed. |
| t07 Gangster | [Gangster tests](../src/test/lib/gangster.test.ts), A/C/F: consenting other neighbor, poisoned reversal, own source/protected outcome. | Before-Tribunal shot/drag/context/Revert; consent and once/day physical conditions GM-led. |
| t08 Harlot | O/U/V and [Harlot tests](../src/test/lib/harlot.test.ts): target objective or poisoned self, own per-player use, living/dead supporters of identified objective. | Source drag/context/objective controls and Revert; supports objective without acquiring power. |
| t09 Archangel | [Archangel tests](../src/test/lib/archangel.test.ts), U/F/C/V: matching Ghost or failure, poison any Ghost, two own uses, immediate return. | Character request/approval; retained resolved choice, selection Revert and allocation conflict protection. |

## Approved acquisitions and repeated Travellers

| Scenario | Current evidence / disposition |
| --- | --- |
| Collector inherits Dog owner or chooses early-night owner | U's `Collector-Dog inherits only owner` cases, N's ownerless-Dog line, return/contextual browser; independent copied charges, no new pair. |
| Actor inherits Enemy/parent/Cupid/Brother context | D parameterized `inherits` cases, C's Idol/acquisition correction, R pair support, U family/return; source return ends access without blanket effect removal. |
| Original/Actor/Dog/Mime/repeated Collector Cupid | R's separate charges/same pair, protection by attack kind, access-loss/return, protected discovery, own corrections; relationships browser covers real phone identities and source return. |
| Nested copied Drunkard/Dog/Actor and Mime exception | I original/Actor/Dog/Mime/Collector/Drunkard result cases; N and Dog tests retain separate placement/state. P04's roster-change and copied-Sister sequences remain pending below. |
| No copied Traveller, including nested acquisition/recovery | R enumerates every Traveller at selection/acquisition; real Grave Robber/Traveller and Actor-Dog exchanges retain fresh allocation/objective/return/correction. |
| Repeated Traveller legality | Traveller test uses all unique types before duplicate selection. F/N explicitly test duplicate Gambler buttons; E/N/C/R test repeated Collectors; O tests repeated Harlot uses/objectives. U parameterizes per-player finite tracking for Lawyer/Gunslinger/Collector/Bureaucrat/Harlot/Archangel while retaining another player's use. Advocate history is per source; physical Lawyer/Bureaucrat/Gangster adjudication is not an automated multiplayer vote test. |

## Audit discrepancy reconciliation

These dispositions concern the named baseline discrepancies, not a blanket certification of every role interaction. Source-only/pending issues are retained separately in P01–P07.

| Finding | Current authoritative evidence / result |
| --- | --- |
| B01 independent attacks | A/D; LAN browser independently corrects two finalized causes after refresh. |
| B02 prevented observations | A/I; attempted Bunny/clothes/activity survive prevention/save and withdraw by source. |
| B03 protection priority | A/E/R; continuing applicable immunity precedes Enemy; deterministic shield replay/expiry. |
| B04 Shaman/Lover dependencies | A/D/R/C; saves and companion correction reconcile only supported suicides. |
| B05 revival reset | U/D; original/copied finite/exhausted/burned reset, new allocation, no fresh uses on correction. |
| B06 erroneous death dependencies | D/U/R; Tetanus/retaliation/acquisition/exchange/observations withdraw independently; conflicts surface GM review. |
| B07 Vintner lifetime | E; renew/skip/transfer/recovery and compound poison/protection; source-effects browser. |
| B08 actual power/source identity | E/C/R/U; own source/acquisition/allocation survives death, copy loss, transfer and refresh. |
| B09 first-poison-only Grave check | GM `applyGraveExchanges` uses per-player poison; D/R real exchanges and recovery. This named scalar check is removed; arbitrary multiple-copy competition is not inferred to be verified. |
| B10 illusion versus poison | I/F; each applicable card/result before misinformation, with D31/D32 exceptions. |
| B11 indirect illusion consumers | I/N; confused Investigator/Fox/Washerwoman and living-Evil Raven/Swan; Gypsy/Housemaid exempt. |
| B12 stable reveal | I/F/K; saved targets/results/revisions and intentional replacement; information browser. |
| B13 own history | E/I/N; Boy/Advocate/Spy source-specific, resend doesn't advance history. |
| B14 supported objective identity | O/R/V; identified optional supporters and private outcomes; objectives browser. |
| B15 Evil Cupid replacement | E/C; actual death history after living marker removed, poison no effect; source-effects browser. |
| B16 Big Bad Wolf execution | A/C; bypass only with supplied physical Little Red nomination context. |
| B17 Angel timing | U/F/K; durable queue, next-night return once; return-actions browser. |
| B18 permanent burn | E/I/U; legitimate source loss/poison expiry retain burn, revival restores power, erroneous source correction withdraws dependent burn. |
| B19 fire/Tetanus protection | A/D; proper scopes, resolution-time Tetanus protection; no Shaman removal. |
| B20 copied Saviour expiry | E; dawn removes original/copied protection while retaining independent Vintner. |
| B21 Vampire state | U/O/V; per-victim retention/use allocation, opposite choices, copy and objective survive return/correction. |
| B22 action/use/log correction | A/E/U/O/R/C/K and browser fault/retry cases; manual counters remain tracking. P07's scalar announcement is a separately pending presentation issue. |
| B23 permanent-death contract | D/A/C; separate protected Perma-Kill and explicit Override, shared finalization and source-specific correction. |
| B24 declined victory signature | O; source/support/objective/ability/permanent-life changes reconsider; poison alone leaves signature unchanged. |
| B25 poisoned Gangster | Gangster tests/F/C; actual other-neighbor reversal and source attack; physical consent retained. |
| B26 converted Knight target | D; actual Werewolf identity includes turned Villager retaining powers. |
| R01 sole couple/copied Cupid | R/O/U/V and relationships browser; one pair, separate arrows, optional identified supporters, both required survivors, private pair/cover. |
| M01 death/attacks | A/D/C: Manual Kill, protected Perma-Kill, Override, source attacks and saved/prevented/current-cycle Revert. |
| M02 poison | E/C: eligible actual source, compound Vintner, transfer/correction, no Manual Poison. |
| M03 effects/relationships | E/R/C: own marker/grant/selection correction; Knight through originating death, Gypsy through existing multi-seat UI. |
| M04 objectives | O/C/V: faction/Solo/specific support/reset/Revert with powers separate. |
| M05 information/use/lifecycle | I/U/F/C: private eyes/results, replacement, use tracking/retention/copy/Angel/Archangel controls; physical votes/consent/announcements retained. |

## Potential issues: evidence and explicit pending reasons

| Issue | What the final review establishes | Remaining acceptance / reason pending |
| --- | --- | --- |
| P01 Brothers/Housemaid | U tests original/copied family membership and D16 shared poison gate. I/N test Housemaid all living distances, guaranteed false poison and complete D32 illusion exemption. | Original ambiguity resolved by D16/D22/D32; physical multi-family/phone playtest remains H1–H4. No new rule question. |
| P02 unavailable poisoned wolves | Source review: GM `werewolfPackPoisoned` checks ability/poison without a permanent-death filter and deliberately excludes Dogs. F/N verify poisoned pack attempts and separate Mime hunt. | **Pending integrated reproduction and owner adjudication**: poison a wolf, finalize its death while poison remains, then attempt the next applicable pack hunt before source expiry. Decide whether this dead source should suppress the pack; do not silently filter it or change Dog rules. No production incident is claimed. |
| P03 Bunny/clothing provenance | I/E/A cover group-hunt/Witch attempts versus individual wolf/Vintner, prevented/saved attempts, transfer stains, independent blood, cleaning/burn and own correction. D25 keeps Gypsy outside Washerwoman confusion. | Automated named discrepancy resolved; physical sequence/observation adjudication H3 remains pending. |
| P04 acquired/copy edge cases | D/E/U/R/N/C cover approved acquisitions, real exchange, independent allocation/history/results, source return and copied family/pair. D23 eliminates prohibited Traveller copies. | **Pending focused integrated cases**: Drunkard replacement after live roster-role changes (GM setup effect can call `pickDrunkardReplacement` when assigned roles change); copied Sister's Evil-poison conversion; competing Grave Robber death/exchange selections. Existing original/helper tests and one valid exchange do not prove these sequences. Reproduce before deciding whether behavior is wrong; no universal inheritance fix is authorized. |
| P05 durable approval/action | K/SQL and LAN browsers inject failed write, identical retry, stale/duplicate/uncertain/lost reply; effect/use/log/roster commit together. U/I/C exercise result-only, queued return and retained correction after refresh. | Named transaction gap has automated coverage in independent backends. Real process/device loss at each boundary remains H2/H3/H4. Hosted timer first-transition verification is recorded separately below, not hidden by LAN passes. |
| P06 audience/recovery | V/F/I plus information/LAN/hosted-phase browsers cover private receivers, unrelated phone, retained Prophet Ghost, missed events, refresh, server restart, room isolation and shared log opened by GM. | Actual phone OS sleep, screen sharing and physical network changes remain H1–H4. Deliberate client inspection/auth infrastructure is outside scope. |
| P07 timing/manual lifecycle | D/F/N cover death-triggered source ownership/order, Knight poison redirect, real White Wolf helper, source-labelled attacks, copied Big Bad Wolf expiry; Priest confession remains GM-approved. | **Pending**: (a) integrated Hunter/Soldier pre-applier poison expiry snapshot; (b) wrong first-night Gambler guess versus EN/PT/FR first-night no-deaths instruction; (c) White Wolf script solo wording excludes a red-X other wolf while GM action validation and `isWhiteWolfSolo` count it as living; (d) multiple Paranoid attacks/correction versus scalar `paranoidKillName` Tribunal prose; (e) poisoned Secret Lover betrayal flag currently requires Lover membership; (f) reciprocal Priest physical reveal. (a) needs regression, (b/e) need precise owner-approved sequence/ruling, (c/d) are source-level presentation discrepancies needing integrated reproduction/correction under the existing red-X/source rules, (f) needs physical adjudication. No rule was chosen to close these by assertion. |

## ROADMAP coverage and completion limits

Every gameplay implementation requirement in [ROADMAP](ROADMAP.md) has evidence or a pending disposition here; unrelated visual/setup/development-mode plans are outside this phase. Owner-controlled sections and physical/balance checkboxes remain untouched. Existing subordinate clauses and duplicate entries are retained.

| ROADMAP requirement group | Evidence / final disposition |
| --- | --- |
| Independent attacks, attempted observations, one-time immunity, Shaman | A/D/I and LAN browser; existing completed entries retained. Overlapping scope/duration now verified by A/E/R and eligible context tests. |
| All death-triggered powers | D/N/F/role rows reviewed, but P07 and physical Ankou/Judge/vote interactions prevent a complete all-character claim; broad entry stays unchecked. |
| Resurrection versus erroneous death; charge reset; retained alignment/objective; Grave Robber exchange | D/U/O/R/V and relationships/return/LAN browsers verify named clauses, including real Traveller exchange and dead victim returning as Grave Robber. Narrow entries may complete; broad physical lifecycle audit remains partial. |
| Knight/Tetanus | D/A/I and originating Revert; previously completed entry retained. |
| Binary poison, Gypsy, poison-neutral victory | E/I/O and new real-source poison/victory projection regressions; narrow victory eligibility entry completes. Whole original/copied poison-interaction audit remains unchecked for P02/P04/P07. |
| Illusion precedence, information character audit, Housemaid/Spy, stable resend/replacement | I/F/N and information browser; D31/D32 preserved. Previously completed entries remain checked; physical display/OS-sleep audience verification stays pending. |
| Acquisitions, independent state, effects after copy loss | D/E/U/O/R/C/N; approved copy table above. Broad complete-copy audit stays partial for P04 and physical handoff. Independent-state and effect-loss tests are evidence, not every legal combination. |
| Character-specific script placement | N/D/U and approved copy rows verify Dog independent guiding line, Actor permanent Idol death, Mime position and independent Collector call. Narrow placement entry completes; no universal wake rule. |
| Sole pair/support/objective/victory | O/R/V, real-source poison/final-death regressions and objectives/relationships browsers. Narrow protection/support verification completes. Automatic-victory whole-audit/all-final-death intent and physical Cupid/Secret Lover playtests stay owner-controlled/pending; no new automatic Tie. |
| Contextual menu/individual controls/reversions/uses/logs/current-cycle/recovery | A/E/U/O/R/C/K and contextual/LAN browsers retain Phase 6 completed controls. Every-role interface review is recorded above; broad all-outcomes audit stays partial for P04/P07 rather than asserting that manual narration proves it. |
| Complete 69-character audit and concrete bugs versus hypotheses | All rows reviewed with evidence/limits; B/R/M dispositions and P hypotheses retained. Broad completion stays unchecked while identified integrated cases remain pending; no speculative fix. |
| Legitimate information audiences | V/F/I/K, phone hook visibility/idle recovery tests, shared-display/LAN/information/hosted-phase scenarios; browser evidence complete for named cases, physical sharing/OS sleep pending, broad checkbox unchecked. |
| Internal instructions and mandatory lifecycle | [AGENTS](../AGENTS.md) now links [mandatory lifecycle](gameplay-lifecycle.md); two narrow documentation entries complete. |
| Rulebook style/minimal amendments/grouping/translation consistency/separate review | Separate review below: no new amendment needed, current approved D24–D32 prose retained and shared EN/PT/FR build/browser verified. Existing open editorial/owner-review requirements remain open; no substantial wording change is inferred. |
| Architecture/artwork/hosted and offline preservation | Existing authoritative operations reused; no application mechanics migration, dependency/artwork/schema/traffic change in this phase. K/SQL/browser/build/asset evidence; broad architecture requirement remains partial while P cases remain. |
| Physical playtests/balance/all-dead intent | H1–H4 below, **not performed**. Do not tick or infer from browser contexts. D06 already preserves GM Tie; additional Solo/tie behavior needs owner decision. |

## Separate player-facing rulebook review

Reviewed the current shared EN/PT/FR content and existing rulebook/parity tests independently of mechanics verification. Phase 5's approved changes and the D31/D32 concise Illusionist wording already express the agreed player-facing changes. Housemaid needs no new exemption paragraph, Swan needs no technical per-character illusion expansion, and the owner's concise Monkey/Washerwoman wording stays intact. P02/P04/P07 are not authority to rewrite cards or publish internal interactions. **No rulebook or artwork changes are proposed or made by Phase 7.** App/standalone use the same content; rulebook build/browser validation checks all three languages, links, assets and lore. It is not a new human translation/balance review.

## Actual execution record

See the final [Phase 7 handoff](gameplay-implementation-plan.md#3-december-2026--phase-7-verification-documentation-and-human-handoff) for final counts and command outcomes. All runs use the existing pinned **Node 26.13.1 / npm 11.20.0**, not host Node 22. SQL runs use disposable **`wotct_phase7`**, API **127.0.0.1:57321**; no production requests/migration/push/deployment/release. Backend fixtures roll back and browser rooms are cleaned up by their harnesses. Original art/display inventory is checked without optimization.

Initial baseline `npm test`: **75 files / 793 tests passed**. Final full suite: **75 files / 805 tests passed**. Added victory regressions: **35 tests passed** in the focused file (12 new scenarios): applying actual source poison to each player in six faction/Solo/couple/supporter/ongoing endgames, then projecting the shared objective state, preserves detection, personal outcomes and declined-signature identity; final death of each roster offers no automatic faction/Solo winner. This preserves the existing GM Tie flow rather than adding automatic Tie behavior. An initial test draft added a non-gameplay effect marker; final review replaced it with actual source-poison application before the successful focused/full executions. Additional check results are recorded at handoff.

## Physical handoff — not performed

Run H1–H4 on a new game, with a desktop and a touchscreen GM, several actual player phones and a separate shared display. Repeat in hosted mode and a freshly prepared fully offline LAN with Supabase/internet disconnected during play. Browser contexts/emulated touch are useful automated evidence but do not complete these tests. Use non-production/disposable rooms for failure exercises; preserve saved data. Record devices, browser/OS, mode, action/source IDs, expected versus observed result and recovery, without logging private cards publicly.

| Case | Steps and acceptance |
| --- | --- |
| H1 controls/audience | Exercise circle/list with mouse, keyboard and touch; expand/reach source categories and dismiss/refocus, use opaque private eyes. Send different private information to two phones while shared display/log remains closed; open public log by GM choice. Switch room/screens and confirm no previous room or recipient result appears. Test Ghost with retained Prophet power and late Traveller public card/private faction. |
| H2 compound action/recovery | On one victim apply a continuing and one-time protection, two different attacks, a Shaman save, a later attack, then source-specific Revert. Refresh GM/phones after applied/prevented/saved/reverted states; sleep/wake phones and reconnect after missed events. End at dawn, correct one finalized cause then the last; verify charge/log/roster/effect/result agree and no artificial resurrection. Retry failed/lost-response command with identical resolved payload, no duplicate use/effect/log. |
| H3 characters/copies/objectives | Independently exercise original and permitted Actor/Dog/Mime/Collector powers, owner/Idol return, repeated Collectors and other repeated Travellers after the unique pool. Transfer two poison sources with Gypsy, advance origin expiry, retain permanent burn/conversion. Exercise one pair and copied arrows, protected discovery, Secret Lover replacement/private cover, Lover return and optional living/dead supporters. Verify queued Angel next-night versus immediate Archangel and retained objective/uses. Judge/Accuser/Ankou/Gunslinger/Gangster/Advocate/Priest votes/consent/reveals stay physical. Record P02/P04/P07 sequences separately before requesting a ruling/fix. |
| H4 offline/hosted interruptions | In fully offline LAN, restart host with phones connected, reload saved game, sleep/wake/rejoin, and repeat H2 without internet/Supabase. Independently repeat hosted disconnect/reconnect and GM refresh; verify pending approvals/results and public phase/timer. Try stale second GM and duplicate approval without repeating effect; retain usable state on transient failure. Confirm current-cycle corrections close only at next-night start while persistent provenance survives. |

**Stop boundary:** Phase 7's evidence/documentation and automated handoff only. Pending integrated/owner/physical cases above remain open; no next implementation phase, release, deployment, production database action, commit, push or merge is authorized by this handoff.
