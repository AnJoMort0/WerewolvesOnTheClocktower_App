# Gameplay lifecycle and maintenance contract

Use this contract for every playable character or mechanical change. The owner defines the rules; the owner decisions below and the current contracts govern existing characters. A ROADMAP idea or an uncovered test case is not permission to choose a new rule. The owner has physically accepted the gameplay overhaul, including Phases 8, 8B and 8C. This records the owner’s acceptance, not physical tests independently performed during the consolidation session. See the [historical summary](archive/gameplay-overhaul-summary.md) for important failure modes and evolution.

## Define the complete power before implementation

Record normal and poisoned outcomes, eligible sources/targets (living by default, with explicit Ghost exceptions), phase/night order, optional/required choices, uses, and failure/prevention behavior. Identify the actual player, mechanical power, acquisition and life allocation. Include the original and every legally eligible Actor, Dog, Mime, Drunkard and Collector case; prohibit copying Travellers, including through nested copies. Preserve real Grave Robber role exchanges.

Document each applicable interaction with red-X, actual death, return, protection, poison, illusion, relationships, objectives and other powers. State what expires at dawn, next night or the source's turn, and what persists after source death, copy loss or legitimate resurrection. Do not infer expiry from the source's current role. Preserve independently supported effects when correcting another source.

For a new role, also follow the checklist in [rulebookContent.ts](../src/lib/i18n/rulebookContent.ts): registry, human artwork/display copy, presentation order, EN/PT/FR, analogue/digital scripts, state/actions and meaningful tests. Rulebook-only extra cards remain outside the playable registry.

## Attacks, death and correction

- Red-X is a pending victim who remains night-active. Permanent death is finalized through `deathLifecycle`, including dawn, next-night settlement and direct permanent death. Successful manual execution finalizes in the same command, including roster death and immediate Ghost powers. Little Red tests Hunter's permanent death.
- `attackState` owns independent attempted, prevented, successful, saved and reverted contributions. Group hunt and individual wolf powers remain distinct. Pending death and successful-killer information derive from remaining successful unsaved attacks.
- Applicable continuing protection precedes one-time protection. Apply each immunity's actual scope and duration; preserve explicit Override and the Big Bad Wolf's physical nomination exception. Applicable immunity can prevent Lover, Servant and Gambler suicide.
- A poisoned hunt records the attempt and damage to participating wolves only. It contributes no wolf blood or target clothing marks. The Puppeteer retains its own participation mark. An unblocked group choice remains available to the Werewolf Seer through immunity or a save. The Seer saves only outstanding group attacks. Vampire conversion still requires a pending group victim.
- A Shaman save covers earlier successful attacks, retains attempts and permits a later independent attack. It neither removes Tetanus nor saves its resolved delayed attack. Tetanus evaluates protection at resolution.
- Legitimate resurrection retains original death consequences, alignment/objective and relationships, and restores applicable burned/exhausted powers and uses through `powerUsage`'s new allocation. It does not replay an old Lover suicide. Angel queues next-night return; Archangel returns immediately.
- Erroneous-death correction withdraws only unsupported dependent retaliation, Tetanus, inheritance, exchange, observations, use and log changes. It grants no fresh allocation and records no artificial resurrection. Later independent choices remain; impossible automatic reconciliation requests a GM correction.
- Reversion covers the current night/day/Tribunal cycle only, ending at the next night start. Keep resolved random choices and compact provenance needed by persistent consequences. Do not restore an entire old room or add historical rollback.

## Effects, uses and observations

`sourceEffects` owns originating applications and transfers; status maps are projections for those effects. Poison is binary over independent sources. Gypsy transfers all active poison sources, preserving each origin's lifetime; there is no Manual Poison. Vintner redirects/renews its full poison-plus-immunity operation. Removing poison never reverses a legitimate permanent conversion/burn/objective change, and poison alone never changes victory eligibility.

`powerState` defines ordinary counter fields/capacities, shared defaults and validation. Originals, Actor, Mime, Drunkard, each Dog and each Bone Collector copy own independent `PowerState` instances. Reset fields, correction caps, death journalling and changed-use tracking derive from these definitions. Target history, Actor acquisition, Traveller uses and character-specific consumption/effect receipts remain explicit. `LimitedPowerUses` only renders checkboxes and calls the existing owner callback.

`powerUsage` adapts existing original and independent stores. Spending/refunding addresses a particular allocation: an old action cannot refund into a revived source's new uses. Mime retains its established limited-use exception, including Cupid arrows. `protectionUsage` connects Cupid/disguise checkboxes and contextual actions to the existing source-owned grants. Checking spends one use; unticking corrects that allocation's latest supported current-cycle grant, with the existing source-effect refund/replay. Older uses remain tracking corrections, without historical rollback. Script completion/expiry belongs inside the protection command, never in an earlier click-capture command. Unrelated manual counters remain tracking controls. Repeated Travellers require player-keyed uses, selections, results and histories.

`information`, typed phone result resolution and saved receipts own information. Evaluate applicable illusion before poisoned misinformation, per item. Indirect information uses confusion where specified; Raven/Swan require a living Evil illusion, Housemaid ignores illusions entirely, and Drunkard retains inversion. Poisoned information must be wrong. Reopen/resend reuses the saved target/result. There is no manual result replacement: small per-result input descriptions reconcile affected current-night answers within the existing GM command, preserving unaffected random items, targets, visibility and result identity. Reconciliation does not replay saves, history or acquisition; Gypsy reads before its own transfer, and Seer/Mime retain their legitimate effects. Previous cycles and daytime cached answers are not recalculated from current state. Preserve dedicated result shapes and each receiver's own poison/history.

Washerwoman logs format the authoritative `washerwomanReveal.numbers` (empty means zero), or its confusion result. After command sealing supplies receipt/log links, synchronize the linked information log with that final answer. Never inspect current clothes or reroll poison for a log, reopen or recovery. Manual target/clothing corrections use the existing current-cycle information reconciliation; arbitrary replacement of a resolved answer is not an application feature.

Spider Tamer poison preserves the ordinary caught-player card count, including zero, and the existing per-item illusion precedence. Wrong cards first use distinct actual in-game characters whose effective powers are not web-immune (`WEB_IMMUNE_ROLES`), excluding every character in the ordinary displayed answer. Only after exhausting that pool, use distinct eligible absent characters. Only after exhausting both distinct pools, repeat eligible incorrect cards. Never introduce correct information as a shortage fallback. Unpoisoned answers are unchanged. Corrections retain still-valid random items under this priority and validate changed candidate pools; reopening/recovery uses the receipt.

A permanent death of a Mother of Werewolves ends only her source-owned active curses, including independent copied sources. Red-X, prevention and saving do not lift them. Source effects record the finalized death ID: erroneous-death correction restores only that death's ended applications, while legitimate resurrection retains the removal as a death consequence. A later living source chooses under its existing targeting/use rules; return does not automatically reapply an old curse.

Phone receipts link existing operation IDs, logs, script completion and the source allocation, including actual script participation added by popover or drag actions. Correcting an operation withdraws its resolved session and cache eligibility; an explicit new attempt uses a new session ID, while duplicate-command tombstones remain. Information and phone corrections remain reachable through the shared current-cycle correction controls. Santa/Shepherd usage checkboxes correct the owning current-cycle receipt within the same command as use tracking; they match source power and allocation, preserve independent sources and retain earlier-cycle history. Confession cleaning retains observation contributions and has source-specific correction provenance; later independent confessions and stains survive. Prior-cycle cleaning receipts compact at the night boundary. `gmPlayerActionSync` supplies the same original/copied use projection to GM controls and the checkpoint's `actionSync` transaction metadata. Queue pruning and use refunds commit with the correction, preserving concurrently submitted unlisted requests.

Result condition receipts retain the poison/illusion source contributions used for the answer. Ordinary source expiry preserves those sampled conditions, including on reopening; explicitly reverting an erroneous source corrects the relevant answer even after expiry. These compact facts belong to each result, with application validation of their references. They are not another writable effect store or a general dependency framework. Resolved current-format answers contain their required input and condition descriptors; unresolved authorized sessions are distinct. Do not backfill historical answers or reconstruct old room snapshots.

Withdrawing an invalid current-cycle information action and its linked logs still applies after dawn; this is separate from recalculating a closed night's answer. An erroneous acquisition withdraws only its actual power's sessions/results and script participation, preserving independent original selections and their logs.

Event observations must identify their contribution. Bunny uses group hunts and acting-as-Witch poison attempts; prevention/save does not erase the attempt. Clothes, activity, catches and successful-killer information must withdraw only the corrected contribution, retaining independent causes and legitimate cleaning/burn history.

Record clothing facts even before a relevant observer acquires access. `gmEffectPresentation` gates Clothes/Alert/activity by the original or acquired mechanics present, derives current-night activity and intrinsic immunity, and preserves the underlying receipts. `visibleEffectIcons` suppresses redundant printed faction indicators while retaining changed/flexible alignment markers. These are GM projections, never additional saved protections or observation log events. Colossus targeting and phone-world activity use `observedActors`; do not restore a React effect that copies derived activity into checkpoint flags. Refresh does not create another phase log entry.

`gmEffectGlows` is also presentation only: retain red-X glows and filter ordinary permanently dead actors using the actual current script participants, retained-power and Tribunal/Ghost selectors. There is no separate list of dead-acting role names or saved eligibility catalogue. Suppressing a glow never removes an effect, refunds a use, corrects an action or changes player/Shared Display information. Script poison tint is independent of portrait perimeter segments. See [responsive presentation](development.md#responsive-game-presentation) for ordering, colour and rendering conventions.

## Powers, relationships, objectives and script placement

Use the shared effective-objective selector for GM, phones and victory. Objective is separate from actual/apparent identity and powers: Solo precedes factions, and the sole couple precedes single-survivor objectives. Poison does not change an objective. Only supporters of the successful identified objective may coexist with it; they may live or die, but cannot replace its required survivors. Both Lovers must survive. All-dead remains the existing GM Tie flow, without a new automatic winner rule.

Thief/Spy remain mechanically neutral until an actual faction choice; night two alone does not choose Good. Their legitimate contextual choices and applicable Actor choices use source-specific objective receipts, while Mime/Collector retain their own objective and Dog follows its owner. Ownerless Dog remains neutral. Explicit conversions, relationships and existing objective overrides retain precedence. Keep neutral GM/phone accents, skins, indicators and personal victory membership consistent through refresh and correction.

`victory` separates objective existence, fulfillment and suggestion priority. Existing objectives include permanently dead faction members and optional supporters; never invent an absent faction. Village fulfills its condition when no living Evil-objective Werewolf remains, including turned characters retaining other powers. An unfulfilled Solo objective does not veto that condition or grant its members a Village win. A fulfilled Solo objective retains the existing priority (Secret Lover, Lovers, White Werewolf), followed by Evil then Village. Exact supported source identity remains required. Red-X still counts as living. Explicit GM faction choices and selected Tie groups retain personal objective membership; Solo personal outcomes use the same survivor predicate as automatic detection. These are derived evaluations of the checkpoint, not saved victory flags or new mechanics stores.

There is exactly one Lover couple. Original and copied Cupid powers inherit it with independent arrows, protecting both members against applicable attacks/suicides and Secret Lover discovery. Eligible Cupid phones identify that pair. Replacement preserves the former Lover's private cover until a deliberate later objective change. Harlot supports its particular White Werewolf, couple, or Secret Lover/partner; it does not acquire their power.

Preserve dedicated acquisition and placement: Actor acquires the Idol role immediately at permanent death; its acquired action still respects its legitimate timing; source return ends access. Dog acts independently while awake with its owner and keeps its guiding line and own state. Mime substitutes at Mime's script position. Collector is called independently as Collector, with activation distinct from copied uses. Do not turn these into one universal fresh-copy/wake rule.

D36's poisoned Evil Sister becomes an actual Werewolf, including a copier, ending the former copying character and its expiry. D37's Grave Robber exchanges resolve in displayed script order using current roles after each preceding exchange; preserve actual sources and the Actor-Dog representation. Gambler never wakes on night 1; poisoned Secret Lover betrayal is announced during Tribunal (D34/D35). Checklist identities must remain stable through refresh and conditional script changes within the current application version; obsolete index gaps from deleted application versions are unnecessary.

After successful Secret Lover discovery, keep the same nightly call and completion control. The GM sees a concise private call-only note; there is no further modal, target selection, information, action observation or replacement. Preserve the authoritative relationship, objective and victory eligibility. Fresh phone authorization is unavailable in that state, including cached-session reopening. The original successful answer may finish its existing presentation; the next night's routine only calls the character. Correcting the success restores ordinary eligibility through the existing relationship and receipt correction.

## Inputs, persistence, privacy and GM control

Jester (m09 / Bobo / Bouffon) is an ordinary Evil Being in room-wide Beginner Mode. Only a successful finalized execution grants an activation, identified by its death record, for the following night. The GM toggles `vote_jester` on individual players through the ordinary player popover during the day, including before the Jester is executed, whenever a Jester is in the game. Marks survive execution and the following night, then clear atomically with the beginning of the next day, including when no execution or Ghost action occurred. As confirmed by the owner, mark the qualifying physical Accuser the same way, including when they did not vote. These statuses are the sole current target authority; no voter-registration modal, automatic prompt or separate nomination history exists. Marks share the revision-protected checkpoint and ordinary private circle/roster indicators. No living marked target means no call, including when poisoned. The mandatory Ghost call follows Hunter/Soldier retaliation and precedes ordinary poison appliers, independently of rulebook placement at the end of Evil Beings.

The Jester remains permanently dead. Its specific phone authorization accepts the eligible Ghost without granting ordinary dead-player wakeups. The selected participant and single actual victim are separate: current action-time poison substitutes another living eligible player through the Vigilante random-target convention; no alternative means no victim. The choice and one ordinary assassination commit together, including ordinary protection/redirection, observations, source attribution, logs and death finalization. Witch poison can remain active through execution until its next scheduled turn; death does not invent a snapshot or extend poison. Resolution consumes that execution's activation without conventional charges. The receipt retains the original marks as provenance; correcting an action leaves independently edited voter statuses alone. Return before resolution, an invalidated execution, or a missed qualifying night cancels the activation; later death cannot restore it. Return after resolution retains the attack. Daytime tracking marks remain until the next dawn; each new day begins with no marks. Manual attributed Jester kills remain available while the source is a Ghost and do not spend a separate limited-use power.

The character expansion reuses these authorities. Santa (x01) records pending Coal or Full Immunity in `sourceEffects`, activates it at Dawn after death finalization, and expires it at the following scheduled Santa boundary independently of any visible action line or surviving source. The Dawn transition also crosses skipped boundaries before resolving dawn passives. Only actual Coal spends a source-owned use; result correction updates that outcome's cost. Coal blocks powers without fire, attacks or objective changes. Pending status icons are GM projections, retain their small background box and use localized future wording with the actual acting character's name; active gifts lose that wording. Angel's queued return uses the same pending treatment.

Santa's chosen target's list and gift outcome remain GM-only resolution data. Player phone projections omit `santaReveal`; the player screen also suppresses it defensively and renders the same selection confirmation for both outcomes. Reconnect/recovery uses that projection. GM Nice Kid remains blue. Recipients retain their established information and effects; the loss of power after two Coal gifts remains the existing consequence.

Shepherd (v30) uses the existing phone receipts for two-target information, two independent uses and correction; targets acquire no artificial status. Confession cleans existing marks. Acting as Lamplighter later in the night can char the clothes again. The second-night reveal captures living Evil objectives even when the ally does not wake, including Ankou. Fraud (v31) uses the second-night ally reveal's captured identities without a real alignment change or a later replay. Fraud and Secret Lover announcements read current living poison at Tribunal. Medium (t10) uses `tribunalEligibility` for ordinary participants, voting population, defence and participation-dependent powers; exile retains its Tribunal participation and voting rules. Use isAbilityGhost with the current roster for Ghost powers. An exiled Traveller is never an ability target as a Ghost. The owner's final decision excludes Shepherd from room-wide Beginner Mode and the Drunkard replacement pool.

Equivalent drag, script, phone, approval and contextual inputs dispatch to the existing authoritative operation. Circle/list share contextual descriptors and callbacks; existing private eyes, multi-target selection and physical vote/consent controls remain legitimate dedicated interfaces. Keep current-cycle Revert reachable after death, copy/role loss, transfer and refresh. Narrated physical powers need appropriate usage/script tracking, not invented vote capture.

`contextualControls` derives stable apply/Revert slots from those existing receipts, retaining source power/allocation and selected/resolved targets. Repeated receipts remain individually correctable; an earlier allocation or another target cannot hide a current apply action. Manual objective corrections occupy their corresponding objective choices. Visible labels use concise localized Action – Character names for the actual acting character, including acquired powers. Mechanical names/artwork and complete source/power/allocation identities stay independent. Disambiguate only genuine collisions. Usage checkboxes omit visible captions but retain accessible names, tooltips, keyboard operation and touch targets. This is presentation, never another saved action catalogue or correction authority. Floating button groups preserve the parent geometry and ordinary Tab access, with adjacent/edge-flipped placement and a below-entry fallback when neither side fits. Pointer drags and the touch adapter retain the existing action/source/script drag payload and drop handlers; scrolling must not change viewport hit coordinates or publish a cancelled drag.

Stage the resolved action, effects, use, result, linked logs and related roster/phase changes inside `useGMGameState.planChanges` and commit through `useGMCheckpoint.execute`/`runGameCommand`. Publish/acknowledge only the durable result. Retain command identity and payload on failed retry; reconcile an uncertain write from the stored revision/command before repeating an effect. The version in `src/lib/gmGameState.ts` is the current authoritative checkpoint format and rejects incompatible formats without deleting user data. Application updates occur between games; historical save conversion is outside the project requirements. Current-version reconnect, refresh, interrupted-write and server-restart recovery remain required.

Both hosted and LAN storage validate the stable safe/bounded `{ version, state }` envelope and transaction metadata; gameplay schemas stay in the app. Ordinary character/effect/checkpoint fields do not need a SQL migration. See [storage criteria](development.md#checkpoint-storage-and-migration-criteria). Keep backend contract tests independent and avoid extra polling, subscriptions or authentication infrastructure without demonstrated need and approval.

Phones receive only their own intended information; shared display/log use GM-controlled public projections. Retained Ghost powers keep eligible private access. Test normal room changes, reconnect, refresh and mixed screens. The trusted physical table is the privacy model; deliberate client manipulation is outside scope. Private dialogs stay opaque.

Related source-owned Dog/owner actions authorize their separate phone receipts in one checkpoint command. Each command, completion, correction and result stays attached to its own session/source/allocation; simultaneous presentation does not combine effects, share uses or change resolution order. Both hidden phones receive their own authorized interaction through the existing channels. GM panels share one focus boundary, with independent selections, minimization, closure and completion. Local drafts and minimization survive refresh by interaction ID; the current checkpoint decides which interactions still exist. A corrected receipt needs a new ID and cannot restore its former draft. Grouped script presentation preserves intervening copied actions and their established mechanical order, including deferred Grave Robber settlement. Standalone copied calls and shared actions retain their existing character-specific rules.

For migrated operations, commit linked logs with the action and remove erroneous rows on correction; legitimate resurrection/death history stays. Remove superseded writers when migrating callers and name remaining authority in the handoff. Do not claim consolidation while parallel independent writers remain.

Capture log participant/final-circle effects through the shared conditional GM projection at the logged action or conclusion. Preserve raw observations for future observers; never filter historical snapshots using the current roster. Named attack identity stays separate from prevention/save outcome, and visible names/artwork come from the shared presentation catalogue.

Contextual submenu membership is semantic. Group killing operations (including distinct Kill, Perma-Kill, execution and exile), poison, protection, relationships, power blockers (Curse/Burn/Host's Asleep mechanic), clothing, vote statuses and Spider outcomes. Original and acquired equivalents share one level; normalize presentation aliases such as Dog/Mime without merging source or operation identities. An unrelated status remains standalone. Never use Effects/Other Effects/Actions as a catch-all. One available choice stays direct, and its own Revert retains its slot and group.

Scheduled phone sessions are authorized and closed through their GM script controls. Save visibility in the existing checkpoint `phoneSessions`; publish only after the command commits. Active-session refresh restores that authorization without spending another use. Closed/corrected sessions cannot reopen from player commands, floating controls or passive restoration. The script may reopen the saved result or authorize a fresh corrected attempt. Retain failed opening identity and the existing failed/uncertain command boundary. Completion must attach its real effects/logs even when authorization was saved earlier; sample information conditions at resolution, and preserve Gypsy's pre-transfer input. Independent daytime pickers and their GM approval remain distinct.

Passive Spy script observations retain source-specific history and indicators without log rows. Emit Spied-on only for a fresh actual private Spy result; restoration, unchanged reopening, GM projection and information reconciliation add no such row. Preserve copied sources and linked source correction. Other clothing/activity observations remain facts attached to their actual contributions rather than extra projection logs. Omit a detail-free generic action row only when that resolved operation’s linked meaningful result already records the use. Keep the generic row when it is the sole meaningful record, and preserve legitimate distinct consequences. Modal opening/closing/restoration creates no incidental log rows.

Phone completion identity describes the scheduled session, never its whole target payload. Session IDs use the existing fixed-size random identity; completion keys remain bounded regardless of group size. Reopening a result reuses its identity, while correction/new authorization creates a fresh attempt. Do not weaken checkpoint identity bounds to accommodate payload-derived keys.

## Verification and player-facing documentation

Add regressions for observable normal/poisoned outcomes, prevention/failure, independent sources/copies, expiry/return, source-specific correction/use/logs and actual audience. Reuse existing tests rather than duplicating helper internals. Inject failed writes, lost replies, stale/duplicate commands and reload recovery where a command boundary changes. Verify both independent backends, then prepared offline browsers without external HTTP; follow [AGENTS.md](../AGENTS.md) for check selection.

Review rulebook prose separately: amend only inaccurate player-facing descriptions, preserve concise intentional ambiguity and equivalent EN/PT/FR meaning, and use grouped explanations. Detailed interactions belong here, in tests and in internal evidence. Obtain owner approval for substantial revelations or explanation changes. App/standalone share `rulebookContent.ts`; build and browser-check content changes. Keep all original human artwork byte-identical.

Report executed checks separately from source review, historical evidence and owner-reported physical acceptance. Relevant physical testing covers desktop/touch GM, several phones, sleep/reconnect, active-action refresh and shared displays in hosted and fully offline LAN. Only the owner completes balance/physical playtest checkboxes. Delivery and production operations require authorization in the active request; owner acceptance of the gameplay overhaul does not complete unrelated audits, balancing tests or future features.


## Owner decisions

Vigilante / Justiceira / Justicière (`v32`) is a female Villager inspired by
Zombuul (Blood on the Clocktower), with no limited uses, starting-information
card or assignment prerequisite. She is excluded from room-wide Beginner Mode.
The owner confirmed that she begins on Night 2: Night 1 remains setup-only with
no deaths. Her ordinary call is the last character action, after saves and information,
before administrative night settlement. Copied powers use their existing source
ownership; Mime retains its established position exception.

Eligibility reads the current cycle's unsaved successful attacks and non-revoked
finalized night deaths. A pending Red X counts; a prevented/immune attack or a
successfully saved victim does not. Legitimate resurrection retains a real
night death; correcting the erroneous death withdraws it. Previous-cycle,
Day and Tribunal deaths do not block a new night. Evaluation never finalizes a
pending victim early. Script checkboxes are GM tracking, not authorization prerequisites:
an eligible Night 2 modal can open with earlier entries unchecked. The final script
position still tells the GM when to call her; opening and completion both recheck
current night/death eligibility. A completed Vigilante receipt remains
available after her own assassination, and dawn requires eligible unresolved
calls to be completed or declined.

Healthy selection attacks one living seated player; declining attacks nobody.
Poison retains the same activation condition and replaces the chosen player
with one random living seated alternative, excluding the choice and source,
following the poisoned Gunslinger/Paranoid convention. If there is no
alternative, there is no attack. There is no immunity/protection reroll.
Selection and actual victim are retained separately in the authoritative
checkpoint/attack receipt. Only the private GM view shows the resolved victim;
the phone retains the original choice. Shared attack, death, clothing,
correction, log and Chronicle operations own all resulting consequences. The manual
Kill – Vigilante source uses ordinary attributed assassination/correction and does
not depend on the scheduled call's availability, matching manual source conventions.

Run `node src/test/e2e/vigilante.smoke.mjs` after LAN preparation; add `--hosted`
with `LOCAL_SUPABASE_WORKDIR` pointing to disposable local Supabase for the
independent hosted run. The browser workflow covers source menus, Night 1
omission, current-night death/correction/save eligibility, healthy/declined/poisoned
phone actions, two GM views, concurrent submission, reconnect, durable recovery,
dawn gating and Chronicle publication. Physical devices remain separate.

Manual Kill sources include Doomsayer (`t11`) and Vigilante (`v32`). The
Doomsayer's manually attributed attack uses the ordinary attack pipeline without
activating its voluntary random ability or consuming a charge. The owner
reported positive physical testing of the existing Doomsayer ability; the new
manual-source correction still needs physical validation.

Doomsayer: two voluntary activations per game, consuming
one charge each. Healthy activation samples one victim; poison samples up to two
distinct victims. Select living seated players, including Travellers and Red-X
players. Exclude the source whenever another eligible player exists; select the
source only when none exist. A shortage produces one attempt, without adding the
source as a second victim. Immunity and protection resolve through ordinary
attacks, without rerolls. Resolve targets once in the authoritative checkpoint
command with charge consumption and day-action approval; retries must reuse that
resolved command. Supplied card art and four flexible variants are available. The owner superseded the original nightly call: no digital or analog script line. Use the player activation confirmation and GM approval flow shared with Paranoid; successful deaths are announced at the Tribunal, with ordinary permanent death and Chronicle publication.

These are the lasting rulings from the gameplay overhaul. Later decisions explicitly supersede earlier wording where stated; D32 governs Housemaid, and D15/D31 refine the applicable indirect-illusion scope. D30 describes random assignment, preserving deliberate GM choices. The current behavior above also incorporates later accepted corrections, including Gambler’s eligible self/Traveller selection and neutral Spy/Thief presentation.

| ID | Ruling |
| --- | --- |
| D01 | A cycle runs **from the start of a night to the start of the next night**, including the intervening day and Tribunal. |
| D02 | Applicable **non-one-time immunity takes priority over one-time immunity**. |
| D03 | Cupid arrows protect both members of the sole couple against all attacks and applicable suicides. |
| D04 | An illusion affecting applicable indirect information produces a **confused script line**, like the established Bear behavior. |
| D05 | A Harlot inheriting the Secret Lover objective **supports the existing Secret Lover and that partner**. |
| D06 | If everyone is permanently dead, use **Tie**; the owner expects this to be rare. |
| D07 | Secret Lover checks the sole couple and cannot discover protected Lovers. |
| D08 | Angel resurrects the selected player **at the beginning of the following night**. |
| D09 | Hunter/Soldier retaliation remains before poison appliers and uses its applicable existing poison; do not move retaliation or invent a new poison snapshot rule. |
| D10 | Poisoned Vintner applies the same complete power to another randomly assigned target: both poison and immunity. |
| D11 | ?If poisoned: No effect? always means poison has no consequence for that character's power. |
| D12 | Legitimate resurrection restores powers lost to Pyromaniac fire. |
| D13 | Bunny reacts only to the collective group hunt and characters acting as Evil Witch. |
| D14 | Illusions do not affect Housemaid. |
| D15 | Raven is confused only when an Illusionist chooses an Evil Being. |
| D16 | If any of the three Brothers is poisoned, the attacked Brother dies, including a healthy attacked Brother with two otherwise surviving Brothers. |
| D17 | A poisoned Rusted Knight's execution applies Tetanus to another random player. |
| D18 | A Lover may survive the last partner's dependent suicide through applicable immunity without gaining a new partner. Full protection also covers Servant and Gambler suicide. |
| D19 | Each character has only one objective. Solo objectives take priority, with the couple objective before single-survivor objectives. |
| D20 | Supporting characters may survive, but do not need to survive, for their supported objective to win. This is a global rule, including Cupid and Harlot supporting White Werewolf. Cupid may survive alongside only its own pair, not an unrelated winning pair. |
| D21 | Copied-power interactions require case-by-case scenarios. Repeated Traveller roles are allowed after all Traveller types are in use. |
| D22 | Housemaid reports the all poisoned players. Poisoned information must always be wrong. |
| D23 | No character may copy a Traveller role. Actor and Dog cannot select Travellers as copy targets. Grave Robber may still exchange actual roles with a Traveller because an exchange is not copying. |
| D24 | Poisoned Monkey receives another current character's identity, alive or dead. |
| D25 | Washerwoman is confused by an illusion; Gypsy ignores illusions. |
| D26 | Superseded by D32: Housemaid ignores illusions; retain the all-poison distance rules in D22/D27/D32. |
| D27 | Powers consider only living players unless the rulebook explicitly includes dead players. |
| D28 | Spy cannot be in a game containing every playable character identity. |
| D29 | Travellers cannot be executed; exile overrides every immunity. |
| D30 | Random fixed Evil is capped at ceil(players / 3); Evil plus Flexible may exceed that by one Flexible slot only. White Werewolf is excluded from Evil. The GM can choose initial Traveller alignment. |
| D31 | Swan shares Raven's illusion scope: only an illusion on a living Evil Being causes confusion. |
| D32 | Housemaid ignores illusions completely: the Illusionist hides role information, not poison. |
| D33 | A permanently dead poisoned wolf does **not** suppress the collective hunt. |
| D34 | Gambler does **not wake on the first night**. |
| D35 | When Secret Lover is poisoned, a script line announcing betrayal appears during **Tribunal**. |
| D36 | Poisoned Evil Sister conversion changes the character into an actual Werewolf, including a copying Bone Collector: the player is no longer the copying character, so the old power expiry no longer applies. |
| D37 | Grave Robber exchanges resolve sequentially in script order, using each player's current role at the moment of the exchange. Mime acts first in the example. |

Butler / Mordomo / Majordome (`v33`) is a Villager excluded from `BEGINNER_ROLE_SET`, `BEGINNER_PLAYER_ROLES`, and `MIME_COPY_ROLES`, placed immediately before `v20` in `ROLE_DISPLAY_ORDER`. He has no digital script line, no phone modal, and no independent kill source; the analog script carries `(Wake the {Butler} up with the second Villager)` at the start of `normalNight`. He is inactive on Night 1 and during Day/Tribunal. From Night 2 onward, on `normalNight` lines only (ignoring `secondNight` setup calls), he accompanies the second qualifying Village-aligned (`village` effective objective) call, ignoring all Travellers, Butler self-calls, unmet conditionals, exhausted powers, and blocked players (`coal`, `burned`, `cursed`, `host`, powerless). Shared/paired Dog+Owner lines count once under the primary owner only, and only the primary owner becomes Master. Mid-night charge exhaustion after completion preserves the completed call slot without double-counting or shifting Master. The Master designation is dynamic per night, cleared at dawn/night end/reset/stop, persisted in `butlerNight` across refresh and concurrent GM revisions, and shown privately as `Master` (`master.webp`) in GM circle and roster only. Butler never mutates genuine poison badges or sources; instead `effectivePoison(master) = butlerPoisoned`, with Drunkard inversion layered on top (Healthy Butler + Drunkard Master acts as a normal Drunkard; Poisoned Butler + Drunkard Master acts as a poisoned Drunkard) and Illusion always taking precedence over poison on every information resolver.

Disguiser Werewolf / Lobisomem Disfarçador / Loup-garou Masqué (`m10`) is an Evil Werewolf (`EVIL_ROLES`, `WEREWOLF_ROLES`, `SPECIAL_WEREWOLVES`) placed immediately after `m08` and before `m04` in `ROLE_DISPLAY_ORDER`, excluded from `BEGINNER_ROLE_SET`, `BEGINNER_PLAYER_ROLES`, and `MIME_COPY_ROLES`. It wakes with the Werewolves on `normal-e01` and `second-general` with no standalone script line or phone modal. Any chosen, unblocked, non-reverted Werewolf `group-hunt` attack (even if protected/saved; excluding poisoned/blocked hunts) automatically sets the single `disguise` mark on that target and snapshots that target's role **at the time of the hunt** in checkpoint v22 `disguiser` (`stack` + `handledAttackIds`). A Werewolf Cub second hunt replaces the active target; reverting a current-cycle hunt restores the previous entry in the stack. Subsequent resurrection or Grave Robber swaps keep the snapshotted role and mark. When no target is set (such as Night 1), `m10` reveals as `m10`. GM player popovers offer a `Disguise` toggle on both living and dead players whenever `m10` (or an active copy) is in play; moving the mark clears the previous target and suppresses already-handled current-cycle hunts from overwriting the override. Card reveals replace `m10` (and active copies of `m10`) for Fortune Teller (`e04`), Spy (`f02`), Monkey Tamer (`v26`, whose power-loss check follows the disguised card—using the disguised-as target player when disguised as `a02`), Priest (`v25` living and Ghost), Spider Tamer (`v23`), Werewolf Seer (`m02`), and Gambler (`t02` guess matching). Lamplighter (`v21`) never considers `m10`. Alignment/count powers (`v02`, `v03`, `v28`, `v04`, `x01`, `v30`), Little Girl (`v01`), copy/exchange powers (`a04`, `t05`, `a02`, `a05`, `a03`), Disguiser's own phone card, and Shared Display end-of-game reveals remain unaffected. Precedence: Illusion (`a06`) overrides Disguise and Poison; a poisoned viewer overrides Disguise (preferring answers excluding both the disguised card and `m10`); Disguise remains active after permanent death and while `m10` is poisoned; Santa's Coal (`coal`) and Pyromaniac Burn (`burned`) suppress it while active. `InformationConditions.disguise` preserves pre-hunt answers when a later normal hunt occurs while reconciling on revert or manual GM override. The `Disguise` icon (`disguise.webp`) is GM-only (circle, roster, popover, GM log snapshot; never exposed on player phones or Shared Display).
