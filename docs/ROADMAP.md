# Roadmap

This file is intentionally human-owned. Codex can add items, reorganize items, or add notes, but only the human owner should remove items after real playtests or direct confirmation. Only human should add things to "Human Tests to Do", "Other changes Outside of the Repo" and "Future Plans".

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

* [ ] 

## Additions

* [ ] 

## Gameplay Fixes

### Death, Attacks and Immunities

- [ ] Support multiple independent attack sources against the same character during the same night, instead of retaining only one cause of death and one attacker.
  - Distinguish between an attempted attack, a successful attack, an attack prevented by immunity, an attack subsequently saved by another power, and an attack reverted by the GM.
  - Distinguish the collective Werewolf hunt from individual Werewolf powers, including the White Werewolf's individual assassination.
  - Multiple successful attacks against the same character should all contribute to their red-X status.
  - Reverting one successful attack should not remove the red-X if another successful attack remains.
  - The Little Girl should receive information about every successful killer, rather than only the last recorded killer.
  - If the Werewolves, Hunter and White Werewolf successfully attack the same character, the Little Girl should be able to see all three distinct sources.
  - Unsuccessful attacks should not appear as successful killers to the Little Girl.

- [ ] Ensure that attacks prevented by immunity are still recorded as attempted attacks.
  - These attacks should remain relevant to characters such as the Bunny Tamer and Washerwoman, according to their respective rules.
  - The game log should correctly distinguish attempted, prevented and successful attacks.
  - Prevented attacks should not apply red-X or appear as successful kills to the Little Girl.

- [ ] Verify the interaction between multiple attacks and one-time immunity.
  - The first applicable attack consumes the one-time immunity.
  - A subsequent attack can successfully kill the character, including an attack from the same character.
  - Reverting the attack that consumed the immunity should restore the immunity and reconcile any subsequent affected attacks.

- [ ] Ensure that the Shaman removes the current red-X and saves the character from all successful attacks applied up to that moment.
  - Previous attack attempts remain recorded for characters whose powers depend on targeting or attempted attacks.
  - Saved attacks should no longer count as successful kills for the Little Girl.
  - A subsequent attack after the Shaman's intervention can apply a new red-X.
  - The Shaman does not remove Tetanus itself.

- [ ] Verify that overlapping immunities are resolved according to their applicable conditions and durations.
  - An immunity should only protect against the types of attack covered by that immunity.
  - Verify whether one-time immunity is unnecessarily consumed when another applicable immunity already prevents the attack.
  - Verify interactions between Cupid, Shaman, Enemies, Big Bad Werewolf, Little Red Riding Hood, Saviour and other immunity-granting or death-preventing characters.
  - Request clarification where the priority between overlapping protections is not already defined.

- [ ] Verify that every death-triggered power respects the distinction between red-X and permanent death.
  - Characters marked with red-X remain able to act and interact during the night according to their rules.
  - Night victims become officially dead at dawn.
  - Character powers must distinguish between tonight's victims and permanently dead characters where appropriate.
  - Little Red Riding Hood's protection depends on whether the Hunter is permanently dead, rather than whether the Hunter currently has red-X.
  - Do not change this intentional gameplay behaviour.

### Resurrection and Death Corrections

- [ ] Distinguish legitimate resurrection from reverting an erroneous death.
  - Resurrection is a gameplay event and does not erase the original death or its legitimate consequences.
  - Reverting a death means the original death should never have happened.
  - Reverting a death should remove or reconcile the dependent effects caused by that specific death.
  - Verify interactions with Hunter, Rusted Knight, Cupid, Colossus, Actor, Bone Collector, Grave Robber, Fortune Teller and other death-dependent characters.

- [ ] Ensure that resurrecting a permanently dead character resets all their limited-use power charges and applicable power availability.
  - Apply this consistently to original characters and applicable copied powers.
  - Reverting red-X or an erroneous death must not grant a fresh set of charges.
  - Verify characters with disabled powers, consumed charges and once-per-game abilities.

- [ ] Verify that resurrected characters retain their existing alignment and objective.
  - A character turned into a Werewolf must retain their turned status after resurrection.
  - A character whose objective was changed by the Harlot must retain that objective.
  - Resurrection should not automatically restore the character's original alignment.
  - Ensure that retained powers and changed objectives remain independent where required.

- [ ] Verify Rusted Knight and Tetanus interactions.
  - Tetanus is an intentionally delayed death.
  - The Shaman cannot remove the Tetanus effect.
  - Legitimately resurrecting the Rusted Knight does not remove previously applied Tetanus.
  - Tetanus can be prevented from killing its victim by an applicable immunity at the moment the delayed death is resolved.
  - Reverting an erroneous Rusted Knight death should also revert the Tetanus caused by that death.
  - Ensure that reverting one death does not remove unrelated Tetanus effects.

- [ ] Verify Grave Robber role exchanges and subsequent resurrection.
  - The Grave Robber and the stolen character exchange roles.
  - The original dead character becomes the dead Grave Robber.
  - Resurrecting that player therefore resurrects a Grave Robber, not their former character.
  - Preserve the existing intended role-exchange behaviour.
  - Ensure that acquired powers, charges, objectives, phone information and night-script participation remain consistent with the exchange.

### Poison

- [ ] Ensure that poison sources are independently tracked while the poisoned condition remains binary.
  - A character is either poisoned or not poisoned.
  - Multiple poison sources must not intensify the poisoned condition or cancel each other.
  - Removing one poison source should not remove the poisoned condition if another valid source remains.
  - Track the actual source player and power instance, including copied powers.
  - Ensure that poison expiry and removal follow the rules of the originating power.
  - Do not introduce a generic Manual Poison action.

- [ ] Verify Gypsy interactions with multiple poison sources.
  - When the Gypsy successfully steals poison from a character, all active poison sources affecting that character should be transferred to the Gypsy.
  - The original character should no longer be poisoned.
  - The Gypsy remains subject to a single binary poisoned condition, regardless of how many sources were transferred.
  - Verify subsequent poison expiry, source changes and GM corrections.

- [ ] Verify that poisoning never directly changes victory eligibility.
  - Poison affects character powers and information according to their rules.
  - Victory conditions must continue to use the applicable objectives and alive/permanently dead states.
  - A poisoned Evil Being remains relevant to Evil victory conditions.
  - A poisoned Solo character retains their Solo objective unless another legitimate power changes it.

- [ ] Verify poison interactions involving the Evil Witch, Vintner, Gypsy, Drunkard, Sisters, Harlot, Cupid and all applicable copied powers.
  - Check normal and poisoned power behaviour.
  - Check simultaneous poison sources.
  - Check poison removal, transfer and expiry.
  - Check that previously applied permanent effects are not unintentionally reverted when poison expires.

### Information and Illusions

- [ ] Ensure that Illusionist-created information takes precedence over poisoned misinformation for every applicable information character.
  - An illusion should be presented as the Illusionist where the character's rules require it, even when the receiving character is poisoned.
  - For a poisoned Fortune Teller receiving information about multiple dead characters, illusions should appear as the Illusionist, while the remaining characters should receive the appropriate randomly generated incorrect identities.
  - Resolve each individual piece of information according to its applicable illusion and poison rules, rather than replacing an entire multi-character reveal indiscriminately.
  - Verify normal and copied versions of all applicable information powers.

- [ ] Audit every information character's interaction with the Illusionist.
  - Ensure that illusions influence all applicable information powers, rather than only a predefined subset of characters.
  - Adapt the interaction to the information that each character normally receives.
  - Characters receiving character identities, such as the Little Girl, Fortune Teller, Spider Tamer, Monkey Tamer and Priest, should receive the Illusionist's identity where the relevant player is an illusion and the interaction calls for it.
  - Characters receiving comparisons, relationships, counts, alignments or other indirect information should have their results affected in a manner consistent with the Illusionist's power.
  - For example, the Swan Tamer's information should be affected when one of the selected players is an illusion.
  - The Priest should see the Illusionist when a confessing player is an illusion.
  - Verify other applicable information characters, including the Werewolf Seer, Lamplighter and Spy.
  - Do not assume that every information character should receive the same type of reveal or that every illusion interaction must be implemented identically.
  - Request clarification where a character's specific illusion interaction is not already established.
  - Ensure that the Illusionist's interactions also apply to copied information powers.

- [ ] Verify that reopening or resending an information reveal does not unintentionally generate a different answer for the same resolved action.
  - Preserve the result of an already resolved information action.
  - Allow the GM to deliberately correct or replace an incorrect result.
  - Correcting or resending information should not unnecessarily consume another power charge.
  - Ensure that different characters receiving information independently receive the appropriate result for their own power and poisoned condition.

- [ ] Verify Washerwoman interactions with multiple attacks, immunity, poison transfers, copied powers and reverted actions.
  - Clothing effects should reflect the actual events that occurred according to the Washerwoman's rules.
  - Attacks prevented by immunity should still produce the appropriate clothing information.
  - Reverting an erroneous action should remove clothing effects caused exclusively by that action.
  - Clothing effects caused by other legitimate actions should remain.

- [ ] Verify that the Bunny Tamer correctly receives information about applicable attack attempts and poisoning, including attacks prevented by immunity and attacks subsequently saved by the Shaman.

- [ ] Ensure that the Little Girl's information distinguishes all applicable successful kill sources.
  - Collective Werewolf hunt.
  - Individual White Werewolf assassination.
  - Hunter and other individual assassinations.
  - Other applicable causes of death.
  - Exclude prevented, saved and reverted kills.
  - Preserve the character's intended poisoned misinformation and Illusionist interactions.


## Character Interactions

### Copied Powers

- [ ] Perform a complete gameplay audit of all characters capable of copying, inheriting, acquiring or replacing another character's powers.
  - Actor.
  - Mime.
  - Dog-Wolf.
  - Bone Collector.
  - Grave Robber.
  - Drunkard, where applicable to the inherited or perceived power.
  - Any other applicable characters.
  - Verify independent power charges where appropriate, valid targets, poisoned behaviour, persistent effects, objectives, power expiry, resurrection and GM corrections.

- [ ] Verify that copied powers appear in the night script according to the copying character's intended rules.
  - The Dog is not independently called to wake up and instead wakes when its owner is called.
  - The Dog must nevertheless retain its own script line, guiding the GM through the Dog's independent action while its owner is awake.
  - Distinguish between a script line instructing a character to wake up and a script line guiding an already-awake character through an independent action.
  - The Actor cannot copy a living idol, so the Actor and their copied idol should not act simultaneously.
  - The Mime's copied action replaces the Mime's own script line and remains in the Mime's original script position.
  - The Bone Collector is called as the Bone Collector and resolves the copied power independently.
  - Preserve existing intentional behaviour where it already works correctly.
  - Do not introduce a universal script-placement rule that overrides character-specific mechanics.

- [ ] Verify that independent copied powers do not accidentally share charges, targets, disabled states or information results with the original character, except where explicitly required by the character's rules.

- [ ] Verify that losing a copied power removes or retains its previously applied effects according to the rules of that power.
  - Do not automatically remove all effects simply because the copying character loses access to the power.
  - Distinguish temporary effects, persistent effects, relationships and permanent objective changes.
  - Verify Actor, Mime, Dog-Wolf and Bone Collector interactions.

- [ ] Verify that resurrecting an Actor's idol correctly removes the Actor's copied power where required.
  - Previously created persistent relationships or legitimate permanent effects should remain where appropriate.
  - Reverting the idol's erroneous death should restore the state that existed before that death.

- [ ] Verify Bone Collector interactions when the copied character is resurrected, the copied power expires, or the copied character's original ability had already been consumed.

- [ ] Verify Vampire Werewolf conversion involving characters with copied powers.
  - Respect the chosen option concerning whether the victim retains their power.
  - Preserve the converted objective and Werewolf status through resurrection.
  - Ensure that retained copied powers remain usable according to their rules.

### Harlot

- [ ] Verify that the Harlot inherits or transfers the actual current objective of the relevant character, rather than incorrectly deriving the objective solely from their original or copied power.

- [ ] Verify Harlot interactions with Solo objectives.
  - When inheriting the White Werewolf's objective, the Harlot's objective becomes ensuring that the White Werewolf is the last surviving character.
  - The Harlot does not become a second independent White Werewolf.
  - The Harlot may need to die to achieve that objective.
  - When inheriting the Lovers' objective, the Harlot supports the relevant couple's victory, similarly to Cupid.
  - The Harlot does not become an additional member of the couple.
  - Preserve the identity of the specific objective being inherited where multiple Solo objectives or couples exist.

- [ ] Verify the poisoned Harlot's behaviour using the same objective representation and alignment-changing mechanisms as the normal Harlot.

- [ ] Ensure that the GM's Turn Evil, Turn Villager and Turn Solo controls remain consistent with the Harlot's actual power.
  - Display translated objective names instead of internal character IDs.
  - Distinguish between different instances of the same Solo objective where necessary.
  - Ensure that manual objective corrections do not unintentionally change character powers.

- [ ] Ensure that the Dog continuously follows its owner's current objective.
  - If the Harlot changes the owner's objective, the Dog's objective should change accordingly.
  - Support multiple subsequent objective changes.
  - Continue following applicable objective changes after the owner's death.
  - Preserve the Dog's own power behaviour independently of its objective.


## Additions

### Multiple Cupid Relationships

- [ ] Introduce support for multiple independently identifiable Lover couples.
  - Each couple should have its own relationship identity and originating Cupid power instance.
  - Use differently coloured heart icons to distinguish couples in the GM interface.
  - A character belonging to multiple couples should display all relevant hearts.
  - Do not rely on a single global Lover status to represent every relationship.

- [ ] Allow the Actor to create a new independent couple when copying Cupid.
  - The Actor should not be limited to supporting the original Cupid's couple.
  - While the Actor retains Cupid's power, their objective is to support their own couple.
  - The Actor's couple retains its Solo objective even if the Actor subsequently loses Cupid's power.
  - The Actor's protective arrows should apply to their own couple.
  - The Actor should have independent protective arrow charges.

- [ ] Preserve the intended Dog and Cupid interaction.
  - The Dog should not create an additional couple when supporting Cupid.
  - The Dog supports its owner's existing couple.
  - The Dog should have independent protective arrow charges.
  - The Dog's protective arrows should apply to the owner's couple.

- [ ] Allow a character who is already a Lover to be selected as a Lover by another Cupid power.
  - Do not exclude existing Lovers from selection, as this could reveal the original couple to the new Cupid.
  - A character with multiple Lovers can achieve their Lover objective through either eligible relationship.
  - The objective uses OR rather than AND: the character does not need every Lover to survive.
  - Only one couple can achieve the Lovers' victory.
  - Unrelated surviving couples must not jointly achieve a Lovers' victory.
  - Do not unintentionally reveal existing relationships to characters creating additional couples.

- [ ] Implement the Last Surviving Lover mechanic for overlapping Lover relationships.
  - A Lover with multiple partners should only suffer a dependent suicide when they lose their last surviving Lover.
  - Losing one Lover does not cause a character to commit suicide while another of their Lovers remains alive.
  - For example, if A is in love with both B and C, B's death alone does not cause A to commit suicide while C remains alive.
  - If both B and C die, A becomes subject to the applicable Lover suicide mechanic.
  - If A dies, B and C should each be evaluated independently according to whether they have another surviving Lover.
  - If B and C have no other surviving Lovers, both become subject to the applicable Lover suicide mechanic.
  - Chained suicides should propagate only where each affected character has lost their last surviving Lover.
  - Preserve the existing timing of Lover suicides and their interactions with red-X, permanent death, protection and immunity.
  - Reconcile dependent suicides when a relevant pending death is prevented, saved or reverted.
  - Do not remove a dependent suicide if its conditions remain satisfied because of another legitimate death.
  - Ensure that chained relationships resolve consistently without duplicate deaths, repeated log entries or circular resolution problems.
  - Keep relationship membership independent of whether a particular partner is currently alive.

- [ ] Update the Secret Lover's power to support multiple couples.
  - The Secret Lover can pursue any Lover from any couple.
  - Verify identity detection, protection, poisoned behaviour and victory conditions.
  - Cupid's protective arrows should continue protecting the applicable Lovers' identities according to the rules.

- [ ] Ensure that Cupid and characters supporting a specific couple can survive alongside that couple without preventing its victory.
  - This includes the Actor while retaining the corresponding Cupid objective.
  - This includes the Harlot when supporting the relevant Lovers' objective.
  - Apply the appropriate objective to the Dog when supporting Cupid.
  - Unrelated characters should still prevent a couple from achieving its victory where required.

- [ ] Implement relationship-specific protection, death interactions and victory evaluation.
  - Saving a member of one couple should not automatically cancel unrelated deaths belonging to another couple.
  - Cupid's protective arrows should protect the correct relationship.
  - Reverting the creation of one relationship should not remove other valid relationships.
  - Verify interactions when a character belongs to multiple couples.
  - Apply the agreed Last Surviving Lover mechanic when resolving dependent suicides.
  - Resolve the outstanding overlapping-relationship protection rules before implementing those specific interactions.

- [ ] Preserve Lover relationships when a Lover is resurrected.
  - Resurrect only the selected character.
  - Do not automatically resurrect their partner.
  - Do not remove the resurrected character's Lover status.
  - A resurrected Lover should not immediately die again solely because their partner remains permanently dead.
  - The resurrected Lover cannot achieve their Lover objective unless an eligible partner is also alive.
  - The resurrected Lover may attempt to convince the Angel to resurrect their partner.
  - For overlapping relationships, an eligible surviving Lover from any of their couples may satisfy the applicable relationship requirement.
  - Preserve the distinction between a new death triggering a dependent suicide and an already-dead Lover remaining dead after their partner's resurrection.

### Contextual GM Status Controls

- [ ] Expand the existing GM character status menu to support source-specific character actions and corrections.
  - Retain the existing compact status menu as the primary interface.
  - Status categories with multiple available actions should display an arrow indicating an expandable submenu.
  - Submenus should open through hover or click on desktop and through tapping on touchscreens.
  - If a category has only one available action, display that action directly without an unnecessary submenu.
  - Dynamically populate actions according to the characters, copied powers and applicable effects currently in play.
  - Distinguish between multiple power instances belonging to different players.
  - Keep the interface consistent across the player circle, player list and other applicable GM views.
  - Avoid displaying irrelevant character-specific actions that cannot currently occur.
  - Keep applicable Revert actions available for existing current-cycle actions, even if their originating character subsequently dies, changes role or loses access to the power.

- [ ] Introduce source-specific Kill actions.
  - Kill - Manual.
  - Kill - Werewolves.
  - Kill - Hunter.
  - Kill - White Werewolf.
  - Other applicable assassination sources.
  - Include copied powers where applicable.
  - Only display relevant sources according to the current game state.
  - Kill - Manual should respect applicable immunity.
  - When relevant immunities are present, provide Kill - Manual Override to deliberately bypass immunity.

- [ ] Introduce a separate Perma-Kill status category.
  - Perma-Kill - Manual.
  - Perma-Kill Override when applicable immunity needs to be bypassed.
  - Keep permanent death controls separate from ordinary red-X Kill actions.
  - Do not require a submenu when only one action is available.
  - Preserve the distinction between killing, executing, exiling and permanently killing a character.

- [ ] Introduce source-specific Poison actions.
  - Evil Witch.
  - Vintner.
  - Actor.
  - Dog.
  - Mime.
  - Bone Collector.
  - Other applicable poison sources.
  - Populate the available sources dynamically according to the current living roster and applicable copied powers.
  - Only include a copying character when their currently available power can actually apply poison.
  - Do not provide Manual Poison.
  - Allow individual poison sources to be applied and reverted without removing other active poison sources.

- [ ] Introduce equivalent contextual controls for immunities, relationships and other applicable character effects.
  - Identify the originating character or copied power.
  - Identify the affected target or relationship.
  - Allow the GM to correct the relevant source, target or effect.
  - Preserve unrelated effects from other characters.
  - Do not introduce generic Manual actions for character-specific effects.
  - Generic Manual actions should remain limited to the intended Kill, Perma-Kill and Resurrect controls.

- [ ] Audit the existing status menu for every character to ensure that all applicable power outcomes can be manually applied or corrected by the GM.
  - Assassinations.
  - Poisoning.
  - Immunities.
  - Relationships.
  - Objective changes.
  - Adoption and ownership.
  - Curses and delayed deaths.
  - Copied powers.
  - Voting effects.
  - Information results.
  - Other persistent or temporary effects.
  - Reuse existing controls where they already provide the required functionality.
  - Avoid adding unnecessary controls for characters whose existing interface is sufficient.
  - Contextual controls should complement the existing night script, character actions and power usage controls rather than introduce separate, inconsistent gameplay mechanisms.

### Reverting Character Actions

- [ ] Allow applicable character actions to be reverted during the current game cycle.
  - Once an action has been applied, its corresponding menu option should become a Revert action.
  - For example, Kill - Werewolves becomes Revert Kill - Werewolves.
  - Reverting an action should remove the specific action and its dependent effects.
  - Preserve unrelated legitimate actions and effects.
  - Recalculate affected statuses and gameplay information where necessary.
  - Ensure that multiple actions from the same source can be distinguished where necessary, including repeated attacks against the same character.
  - Reverting one action should not unintentionally revert every action originating from the same character.

- [ ] Allow unsuccessful attacks to be reverted.
  - An attack prevented by immunity should still have an applicable Revert Attack action.
  - Reverting the attack should remove the attempted attack from gameplay tracking.
  - Restore any immunity consumed exclusively by that attack.
  - Reconcile subsequent affected actions where necessary.
  - Remove associated clothing effects or other dependent information caused exclusively by that attack.

- [ ] Synchronise contextual actions and reversions with the existing power usage checkboxes.
  - Applying a limited-use power should automatically consume the appropriate charge or tick the corresponding usage checkbox.
  - Reverting the action should restore the appropriate charge or untick the corresponding checkbox.
  - Do not consume or restore unrelated charges.
  - Preserve independent charge tracking for copied powers.
  - Retain the existing manual power usage checkboxes where they already work as intended.
  - Ensure that actions resolved through the normal character interface and actions applied through contextual GM controls use the same authoritative power usage state.

- [ ] Synchronise action reversions with the game log.
  - Reverting an erroneous action should remove its corresponding log entry.
  - Remove dependent log entries caused exclusively by the reverted action.
  - Preserve unrelated legitimate log entries.
  - Do not record an erroneous action as a legitimate gameplay event followed by an artificial reversal.
  - Legitimate resurrection, protection and other gameplay actions should continue to be recorded normally.

- [ ] Limit direct action reversions to the current game cycle.
  - Do not introduce a historical rollback system for previous cycles.
  - Older mistakes can be corrected using existing GM controls, such as Manual Kill or Resurrect, and communicated verbally to the players.
  - Preserve the distinction between correcting a previous mistake and erasing a current-cycle action that should never have occurred.
  - Use a consistent definition of the current game cycle across all character actions and GM controls.
  - Confirm the exact cycle boundary with the owner if it is not already established.

- [ ] Ensure that applying and reverting character actions remains consistent with durable GM recovery.
  - Persist the information required to identify actions, their sources and dependent effects.
  - Recover the same available Revert controls after refreshing or reopening the GM room.
  - Prevent duplicate application or duplicate charge consumption.
  - Apply gameplay effects, power usage and corresponding log changes consistently through the established durable gameplay mechanisms.
  - Maintain consistent behaviour in hosted and offline LAN modes.


## Gameplay Verification

### Victory Conditions

- [ ] Audit every automatic victory condition against the current rulebook and intended character interactions.
  - Distinguish character powers from victory objectives.
  - Account for Harlot objective changes.
  - Account for Werewolf conversions.
  - Account for copied powers and their applicable objectives.
  - Account for multiple and overlapping Lover relationships.
  - Account for characters supporting another character's Solo objective.
  - Account for Travellers according to their rules.
  - Use permanent death rather than red-X when determining whether a character is officially dead.
  - Ensure that poison never directly changes victory eligibility.

- [ ] Verify that a lone surviving Lover cannot achieve the Lovers' victory without an eligible surviving partner.
  - Apply the OR-based objective to characters with multiple Lovers.
  - Ensure that the Last Surviving Lover mechanic does not inadvertently allow multiple couples to achieve a joint victory.
  - Distinguish between surviving the death of one Lover and satisfying the actual Lovers' victory condition.

- [ ] Verify that a character supporting the White Werewolf's objective can achieve that objective without surviving themselves.

- [ ] Verify that automatic victory suggestions are reconsidered when relevant objectives, relationships, character roles or permanent death states change.

- [ ] Verify that declining an automatic victory suggestion does not permanently suppress a later valid victory after the relevant game state changes.

- [ ] Verify simultaneous final deaths and situations where no characters remain alive against the intended game-ending rules.

### Complete Character Gameplay Audit

- [ ] Audit every playable character against their current rulebook entry and intended gameplay behaviour.
  - Normal power.
  - Poisoned power.
  - Valid targets.
  - Timing and night-script placement.
  - Power usage and charges.
  - Red-X and permanent death interactions.
  - Resurrection.
  - Immunities.
  - Persistent and temporary effects.
  - Copied and acquired powers.
  - Objective and alignment changes.
  - Information received and displayed.
  - Interactions with the Illusionist where applicable.
  - Interactions with other relevant characters.
  - Available GM controls.
  - Current-cycle action reversions.
  - Game log entries.
  - Hosted and offline LAN behaviour.
  - Durable GM recovery.

- [ ] Identify concrete gameplay bugs and missing interactions discovered during the character audit.
  - Distinguish confirmed bugs from unverified scenarios.
  - Distinguish missing GM controls from intentionally unsupported actions.
  - Distinguish actual rule contradictions from intentionally vague or incomplete player-facing explanations.
  - Do not change intentional character mechanics simply because an alternative implementation appears more conventional.
  - Do not assume that an interaction is unintended merely because the rulebook does not explicitly describe it.
  - Request owner clarification when the intended interaction is ambiguous.
  - Add reproducible regression tests for confirmed gameplay defects.
  - Document newly discovered gameplay issues and unresolved decisions without automatically expanding the implementation scope.

- [ ] Verify that legitimate gameplay information is displayed only to its intended audience by default.
  - GM interface.
  - Individual player phones.
  - Shared display.
  - Character-specific information reveals.
  - Preserve the established trusted-group fair-play philosophy.
  - Do not introduce unnecessary anti-cheating or authentication infrastructure.

- [ ] Perform targeted physical playtesting of the new contextual GM controls and complex character interactions.
  - Desktop GM interface.
  - Touchscreen GM interface.
  - Multiple player phones.
  - Hosted mode.
  - Offline LAN mode.
  - Refresh and GM recovery during an active game.


## Decisions and Balance Changes

- [ ] Define protection behaviour when a character belongs to multiple Lover couples.
  - Determine whether a protective arrow protecting one couple grants general immunity to its members or only protection against consequences associated with that relationship.
  - Determine how overlapping protection affects dependent suicides under the Last Surviving Lover mechanic.
  - Determine how the Secret Lover's identity detection behaves when one relationship is protected and another is not.
  - Preserve the established protection behaviour for ordinary, non-overlapping couples.

- [ ] Clarify the Harlot's inherited Secret Lover objective.
  - Determine whether the Harlot supports the original Secret Lover achieving their specific objective.
  - Determine whether the Harlot inherits an independent version of that objective.
  - Preserve the distinction between supporting an existing Solo objective and becoming a new independent Solo character.

- [ ] Confirm how supporting characters are counted in Solo victory conditions when multiple couples and objective supporters exist.
  - Cupid and applicable supporters may survive alongside their winning couple.
  - Only one couple can achieve the Lovers' victory.
  - Define edge cases involving overlapping couples and supporters associated with different relationships.
  - Preserve the OR-based Lover objective and the Last Surviving Lover mechanic.

- [ ] Playtest the balance of multiple Cupid-created relationships.
  - Actor-created couples.
  - Overlapping Lover relationships.
  - Last Surviving Lover suicide behaviour.
  - Independent protective arrow charges.
  - Dog and Cupid protection.
  - Secret Lover interactions.
  - Harlot objective inheritance.
  - Lover resurrection.
  - Evaluate whether additional balancing changes are necessary after physical gameplay testing.

- [ ] Confirm the exact intended behaviour when every character dies simultaneously, including any applicable Solo objectives.


## Documentation and Development Guidelines

### Internal Gameplay Documentation

- [ ] Update AGENTS.md once the gameplay decisions and implementations are agreed and verified.
  - Document the distinction between red-X and permanent death.
  - Document the distinction between attempted, prevented, successful, saved and reverted attacks.
  - Document multiple independent attack sources and source-specific effects.
  - Document binary poisoning with independently tracked poison sources.
  - Document the priority of Illusionist information over poisoned misinformation.
  - Document the requirement to consider Illusionist interactions for every applicable information power.
  - Document the separation between character powers and victory objectives.
  - Document legitimate resurrection versus reverting erroneous deaths.
  - Document charge restoration on legitimate resurrection and action-specific charge restoration on reversion.
  - Document relationship-specific Lover objectives, protection and death interactions.
  - Document overlapping Lover relationships and the Last Surviving Lover mechanic.
  - Document the character-specific night-script behaviour of copied powers.
  - Document the distinction between waking a character and guiding an already-awake character through their independent action.
  - Document contextual GM controls and current-cycle action reversions.
  - Document game log correction behaviour.
  - Document the established trusted-group fair-play philosophy.
  - Document the intentional distinction between precise internal gameplay rules and deliberately concise player-facing rulebook descriptions.
  - Keep AGENTS.md focused on enduring gameplay invariants and implementation requirements, referencing appropriate internal documentation for extensive character-specific interaction details.

- [ ] Establish a mandatory gameplay lifecycle for all future characters and character changes.
  - Define the character's normal and poisoned behaviour.
  - Define valid targets and action timing.
  - Define the originating power instance and affected targets.
  - Define power usage and charges.
  - Define successful, prevented and failed outcomes.
  - Define interactions with red-X, permanent death and resurrection.
  - Define applicable immunity and poison interactions.
  - Define applicable Illusionist interactions for information powers.
  - Define temporary and persistent effect durations.
  - Define copied-power behaviour.
  - Define objective and victory interactions.
  - Provide appropriate GM controls for applying and correcting outcomes.
  - Provide appropriate current-cycle action reversions.
  - Define game log behaviour.
  - Define intended information visibility.
  - Ensure durable recovery of gameplay state.
  - Include meaningful regression tests for relevant interactions.
  - Document detailed implementation rules internally without automatically exposing them in the player-facing rulebook.

### Player-Facing Rulebook Philosophy

- [ ] Preserve the existing player-facing rulebook's writing style, intentional ambiguity and emphasis on discovering gameplay interactions through play.
  - The rulebook is intended to introduce characters, their powers and objectives, not to serve as an exhaustive technical specification of every possible interaction.
  - Certain powers are deliberately described in broad or slightly vague terms.
  - Specific interactions, exceptions and consequences are intentionally left for players to discover during games.
  - This is particularly important for poisoned powers, misinformation, hidden relationships, copied powers and unexpected character combinations.
  - Do not treat the absence of a specific interaction from a character's rulebook entry as a documentation defect.
  - Do not automatically expand rulebook entries merely because the implementation or internal gameplay documentation becomes more detailed.
  - Preserve the owner's existing terminology, tone, conciseness and level of disclosure.
  - Do not remove intentional ambiguity simply to make the player-facing description resemble the implementation.

- [ ] Make only necessary and proportionate changes to player-facing rulebook entries.
  - Update an entry when its existing wording clearly contradicts an agreed gameplay rule enforced by the application.
  - Update an entry when an essential part of the character's power or objective is missing.
  - Update an entry when an agreed gameplay change makes its current description materially incorrect.
  - Update an entry when a character's defining mechanic requires a broader description of applicable interactions, such as the Illusionist's influence over different information powers.
  - Prefer minimal amendments to existing wording over complete rewrites.
  - Do not add detailed examples, exhaustive exceptions, resolution priorities, implementation details or specific interaction scenarios unless explicitly necessary or requested by the owner.
  - Do not automatically explain exactly how every poisoned power behaves.
  - Do not document speculative or unresolved mechanics as final rules.
  - When uncertain whether a detail is intentionally omitted or genuinely missing, preserve the existing wording and request owner clarification.

- [ ] Use concise, grouped descriptions when multiple character interactions share the same general outcome.
  - Avoid separately explaining every individual interaction when a broader description adequately communicates the character's power.
  - For example, the Illusionist's entry may group identity-revealing characters together with wording along the lines of: "The Little Girl, Fortune Teller, Spider and Monkey Tamer, and Priest will see the Illusionist if the relevant player is an illusion."
  - This general description can remain appropriate even when those characters obtain their information through fundamentally different actions or reveal mechanisms.
  - Other types of information affected by illusions may be described separately in similarly concise terms where necessary.
  - The exact implementation of each interaction should be documented internally and covered by regression tests, rather than exhaustively explained to players.
  - Treat example wording as guidance for the intended level of detail, not as mandatory final rulebook text.

- [ ] Keep the standalone rulebook and application rulebook content consistent across English, European Portuguese and French.
  - Apply the same minimal, necessary changes to all applicable languages.
  - Preserve equivalent meaning, tone and intentional ambiguity across translations.
  - Do not expand one language's description beyond the intended level of detail in the others.
  - Preserve the original artwork and established visual identity.
  - Keep detailed interaction specifications, poisoned outcomes, implementation notes and regression scenarios in appropriate internal documentation rather than automatically exposing them in the rulebook.

- [ ] Review proposed rulebook changes independently from gameplay implementation changes.
  - Identify which existing descriptions actually require amendment.
  - Explain why each proposed amendment is necessary.
  - Preserve descriptions that remain accurate despite intentionally omitting specific interactions.
  - Avoid unrelated editorial rewrites or expansions.
  - Request owner approval before introducing substantial changes to a character's player-facing explanation or revealing previously undisclosed gameplay interactions.

### Architecture and Implementation

- [ ] Preserve the architectural improvements established during the repository modernisation.
  - Reuse existing authoritative gameplay mechanisms.
  - Avoid separate implementations for normal, copied and manually applied versions of the same power where their behaviour is equivalent.
  - Ensure that character actions, contextual GM controls, power usage, reversions and game log entries operate consistently on the same underlying gameplay state.
  - Keep hosted and offline LAN gameplay consistent.
  - Preserve durable GM recovery and established transactional gameplay behaviour.
  - Do not restart general repository cleanup as part of the gameplay audit.
  - Only perform architectural changes necessary to support the agreed gameplay requirements.
  - Do not introduce speculative abstractions or infrastructure for interactions that are not required.
  - Preserve all original artwork.
  - Continue following the established development and verification requirements in AGENTS.md.
  
## Future Plans

* [ ] Add the new 25th aniversary WoMH cards
  * [x] Singe Savant
  * [ ] Marionnettiste
  * [x] Colosse
  * [x] Puissante Mère des Loups
* [ ] New characters as the art is created
* [ ] Small beautifying of the page: Make all the pages (GM and Players) change colours during the day/night (at night keep the current dark theme, during the day change it to light theme but in the same aesthetic and during the Tribunal change it to a more mysterious late of day type vibe), make the code future proof so we can also add small features to it in the future (for example, if there are no deaths in the morning, it's more bright, but if there were deaths in the morning, it becomes more dark/bloodied/bad weather, stuff like that, to make it fun and dynamic)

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
