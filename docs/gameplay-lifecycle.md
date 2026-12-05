# Gameplay lifecycle and maintenance contract

Use this checklist for every future playable character or mechanical change. The owner defines the rules; [audit decisions D01–D37](gameplay-audit.md#owner-decisions-recorded-during-this-audit) govern existing characters. A ROADMAP idea or an uncovered test case is not permission to choose a new rule. The [Phase 7 evidence register](gameplay-phase-7-verification.md) records verification and remaining uncertainty; this document describes the durable implementation contract.

## Define the complete power before implementation

Record normal and poisoned outcomes, eligible sources/targets (living by default, with explicit Ghost exceptions), phase/night order, optional/required choices, uses, and failure/prevention behavior. Identify the actual player, mechanical power, acquisition and life allocation. Include the original and every legally eligible Actor, Dog, Mime, Drunkard and Collector case; prohibit copying Travellers, including through nested copies. Preserve real Grave Robber role exchanges.

Document each applicable interaction with red-X, actual death, return, protection, poison, illusion, relationships, objectives and other powers. State what expires at dawn, next night or the source's turn, and what persists after source death, copy loss or legitimate resurrection. Do not infer expiry from the source's current role. Preserve independently supported effects when correcting another source.

For a new role, also follow the checklist in [rulebookContent.ts](../src/lib/rulebookContent.ts): registry, human artwork/display copy, presentation order, EN/PT/FR, analogue/digital scripts, state/actions and meaningful tests. Rulebook-only extra cards remain outside the playable registry.

## Attacks, death and correction

- Red-X is a pending victim who remains night-active. Permanent death is finalized through `deathLifecycle`, including dawn, next-night settlement and direct permanent death. Little Red tests Hunter's permanent death.
- `attackState` owns independent attempted, prevented, successful, saved and reverted contributions. Group hunt and individual wolf powers remain distinct. Pending death and successful-killer information derive from remaining successful unsaved attacks.
- Applicable continuing protection precedes one-time protection. Apply each immunity's actual scope and duration; preserve explicit Override and the Big Bad Wolf's physical nomination exception. Applicable immunity can prevent Lover, Servant and Gambler suicide.
- A Shaman save covers earlier successful attacks, retains attempts and permits a later independent attack. It neither removes Tetanus nor saves its resolved delayed attack. Tetanus evaluates protection at resolution.
- Legitimate resurrection retains original death consequences, alignment/objective and relationships, and restores applicable burned/exhausted powers and uses through `powerUsage`'s new allocation. It does not replay an old Lover suicide. Angel queues next-night return; Archangel returns immediately.
- Erroneous-death correction withdraws only unsupported dependent retaliation, Tetanus, inheritance, exchange, observations, use and log changes. It grants no fresh allocation and records no artificial resurrection. Later independent choices remain; impossible automatic reconciliation requests a GM correction.
- Reversion covers the current night/day/Tribunal cycle only, ending at the next night start. Keep resolved random choices and compact provenance needed by persistent consequences. Do not restore an entire old room or add historical rollback.

## Effects, uses and observations

`sourceEffects` owns originating applications and transfers; status maps are projections for those effects. Poison is binary over independent sources. Gypsy transfers all active poison sources, preserving each origin's lifetime; there is no Manual Poison. Vintner redirects/renews its full poison-plus-immunity operation. Removing poison never reverses a legitimate permanent conversion/burn/objective change, and poison alone never changes victory eligibility.

`powerUsage` adapts existing original and independent stores. Spending/refunding addresses a particular allocation: an old action cannot refund into a revived source's new uses. Mime retains its established limited-use exception, including Cupid arrows. `protectionUsage` connects Cupid/disguise checkboxes and contextual actions to the existing source-owned grants. Checking spends one use; unticking corrects that allocation's latest supported current-cycle grant, with the existing source-effect refund/replay. Older uses remain tracking corrections, without historical rollback. Script completion/expiry belongs inside the protection command, never in an earlier click-capture command. Unrelated manual counters remain tracking controls. Repeated Travellers require player-keyed uses, selections, results and histories.

`information`, typed phone result resolution and saved receipts own information. Evaluate applicable illusion before poisoned misinformation, per item. Indirect information uses confusion where specified; Raven/Swan require a living Evil illusion, Housemaid ignores illusions entirely, and Drunkard retains inversion. Poisoned information must be wrong. Reopen/resend reuses the saved target/result; Phase 8 removes manual result replacement and requires relevant current-action dependency corrections without another use/history advance/acquisition; unchanged information stays stable and previous nights are not rewritten. This change is pending its own slice. Preserve dedicated result shapes and each receiver's own poison/history.

Event observations must identify their contribution. Bunny uses group hunts and acting-as-Witch poison attempts; prevention/save does not erase the attempt. Clothes, activity, catches and successful-killer information must withdraw only the corrected contribution, retaining independent causes and legitimate cleaning/burn history.

Record clothing facts even before a relevant observer acquires access. `gmEffectPresentation` gates Clothes/Alert/activity by the original or acquired mechanics present, derives current-night activity and intrinsic immunity, and preserves the underlying receipts. `visibleEffectIcons` suppresses redundant printed faction indicators while retaining changed/flexible alignment markers. These are GM projections, never additional saved protections or observation log events. Colossus targeting and phone-world activity use `observedActors`; do not restore a React effect that copies derived activity into checkpoint flags. Refresh does not create another phase log entry.

## Powers, relationships, objectives and script placement

Use the shared effective-objective selector for GM, phones and victory. Objective is separate from actual/apparent identity and powers: Solo precedes factions, and the sole couple precedes single-survivor objectives. Poison does not change an objective. Only supporters of the successful identified objective may coexist with it; they may live or die, but cannot replace its required survivors. Both Lovers must survive. All-dead remains the existing GM Tie flow, without a new automatic winner rule.

There is exactly one Lover couple. Original and copied Cupid powers inherit it with independent arrows, protecting both members against applicable attacks/suicides and Secret Lover discovery. Eligible Cupid phones identify that pair. Replacement preserves the former Lover's private cover until a deliberate later objective change. Harlot supports its particular White Werewolf, couple, or Secret Lover/partner; it does not acquire their power.

Preserve dedicated acquisition and placement: Actor acquires the Idol role immediately at permanent death; its acquired action still respects its legitimate timing; source return ends access. Dog acts independently while awake with its owner and keeps its guiding line and own state. Mime substitutes at Mime's script position. Collector is called independently as Collector, with activation distinct from copied uses. Do not turn these into one universal fresh-copy/wake rule.

D36's poisoned Evil Sister becomes an actual Werewolf, including a copier, ending the former copying character and its expiry. D37's Grave Robber exchanges resolve in displayed script order using current roles after each preceding exchange; preserve actual sources and the Actor-Dog representation. Gambler never wakes on night 1; poisoned Secret Lover betrayal is announced during Tribunal (D34/D35). Script deletions must preserve existing saved checklist positions.

## Inputs, persistence, privacy and GM control

Equivalent drag, script, phone, approval and contextual inputs dispatch to the existing authoritative operation. Circle/list share contextual descriptors and callbacks; existing private eyes, multi-target selection and physical vote/consent controls remain legitimate dedicated interfaces. Keep current-cycle Revert reachable after death, copy/role loss, transfer and refresh. Narrated physical powers need appropriate usage/script tracking, not invented vote capture.

Stage the resolved action, effects, use, result, linked logs and related roster/phase changes inside `useGMGameState.planChanges` and commit through `useGMCheckpoint.execute`/`runGameCommand`. Publish/acknowledge only the durable result. Retain command identity and payload on failed retry; reconcile an uncertain write from the stored revision/command before repeating an effect. Application checkpoint **v11** is current at this handoff and rejects incompatible formats; never delete the user's saves to handle incompatibility.

Both hosted and LAN storage validate the stable safe/bounded `{ version, state }` envelope and transaction metadata; gameplay schemas stay in the app. Ordinary character/effect/checkpoint fields do not need a SQL migration. See [storage criteria](development.md#checkpoint-storage-and-migration-criteria). Keep backend contract tests independent and avoid extra polling, subscriptions or authentication infrastructure without demonstrated need and approval.

Phones receive only their own intended information; shared display/log use GM-controlled public projections. Retained Ghost powers keep eligible private access. Test normal room changes, reconnect, refresh and mixed screens. The trusted physical table is the privacy model; deliberate client manipulation is outside scope. Private dialogs stay opaque.

For migrated operations, commit linked logs with the action and remove erroneous rows on correction; legitimate resurrection/death history stays. Remove superseded writers when migrating callers and name remaining authority in the handoff. Do not claim consolidation while parallel independent writers remain.

## Verification and player-facing documentation

Add regressions for observable normal/poisoned outcomes, prevention/failure, independent sources/copies, expiry/return, source-specific correction/use/logs and actual audience. Reuse existing tests rather than duplicating helper internals. Inject failed writes, lost replies, stale/duplicate commands and reload recovery where a command boundary changes. Verify both independent backends, then prepared offline browsers without external HTTP; follow [AGENTS.md](../AGENTS.md) for check selection.

Review rulebook prose separately: amend only inaccurate player-facing descriptions, preserve concise intentional ambiguity and equivalent EN/PT/FR meaning, and use grouped explanations. Detailed interactions belong here, in tests and in internal evidence. Obtain owner approval for substantial revelations or explanation changes. App/standalone share `rulebookContent.ts`; build and browser-check content changes. Keep all original human artwork byte-identical.

Report executed checks separately from source review, historical evidence and pending physical tests. The physical handoff must include desktop/touch GM, several phones, sleep/reconnect, active-action refresh and shared displays in hosted and fully offline LAN. Only the owner completes balance/physical playtest checkboxes. Stop at the authorized phase boundary; no release/deployment/production write/push/merge is implied.
