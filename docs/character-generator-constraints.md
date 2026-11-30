# Character Generator seat constraints

The [game guide](README.md) requires at least **eight players and a GM**. The Generator adds Evil Witch, Shaman and Fortune Teller as essential roles. Its standard pack target is two Werewolves below 12 players, and one per four players rounded down from 12 onward. Random drafting keeps an ordinary Werewolf and applies eligibility rules to special cards. Manual draft validation warns when the pack is smaller than the target. The owner can still run custom GM-selected games. [Role definitions and draft rules](../src/lib/roles.ts) · [Validation](../src/lib/roleValidation.ts)

| Constraint | Status |
| --- | --- |
| One role per occupied seat, a valid role card, and the supported minimum table size | Required by the game and Generator. |
| Unique role limits and a complete family if selected | Card mechanics. Two Sisters and three Brothers are the defined full groups. Ordinary Werewolves, ordinary Villagers and Traveller cards have their own repeatability rules. |
| Hunter with Little Red Riding Hood, Cupid with Secret Lover | Conditional requirements when their dependent cards are selected. The cards' powers refer to the Hunter/Lovers and the Generator encodes each prerequisite. |
| Essential trio and the pack sizing target | Baseline Generator composition. The app warns and tries to repair, which allows a GM's custom composition. The documentation describes pack balance and essential roles, and the digital Generator is the source for the exact threshold formula. |
| An optional card or theme chosen by the GM | A preference unless another rule depends on it. Which selected optional group to remove is the open owner choice. |

## Exact fit rule

For a valid table of `n` players, reserve `3 + wolves(n)` seats for the essential trio and minimum pack. Each selected dependent pair uses two more seats. A selected Sisters family uses two and a selected Brothers family uses three. Count a prerequisite already in the draft once as part of its pair. If both pairs and both families must stay, the total extra requirement is nine. Add one extra seat for each additional optional card the GM explicitly wants to preserve. The constraints are impossible together when this total exceeds the seat count.

| Seats | Extra seats after baseline composition | Example |
| --- | ---: | --- |
| 8 | 3 | A Brothers group fits. Both dependent pairs require four extra seats. The Sisters plus either pair also needs four. |
| 9 | 4 | Both dependent pairs fit. Brothers plus either pair needs five. |
| 10 | 5 | Both families fit. Sisters plus both pairs needs six. |
| 11 or 12 | 6 | Sisters plus both pairs fits. Brothers plus both pairs needs seven. Twelve seats adds a third Werewolf, so the extra capacity remains six. |
| 13 or 14 | 7 or 8 | Both families plus one pair fits. Both families and both pairs still need nine. |
| 15 | 9 | Both families and both pairs fit while retaining the baseline composition. |

The current repair protects selected coupled groups and adds their missing prerequisites or family members where there are available seats. An impossible composition leaves the relevant warnings visible. The app does not silently select which coupled group to abandon.

## Possible policies

- **Keep present groups and ask the GM to choose.** At eight seats with both dependent pairs selected, offer to remove either dependent card and keep the other pair, or increase the player count to nine. This retains the existing choice with clearer guidance.
- **Prioritize baseline composition, then the GM's pinned picks.** At ten seats with Sisters and both pairs requested, pin Little Red and the Sisters. Complete both pinned groups and remove Secret Lover if the GM accepts the repair. When the pins themselves conflict, report the shortfall and ask for an edit.
- **Offer an explicitly acknowledged custom draft.** At eight seats a GM wishing to keep two pairs could choose to play below the standard pack target or omit an essential. That trades away baseline balance or a core role, and requires an intentional custom decision. Keep a pair's prerequisite and the full selected families together.

Leaving an incomplete family, a dependent without its prerequisite, or a duplicate unique card would alter the card mechanics. Those are outside a repair policy unless the owner separately changes the game rules.
