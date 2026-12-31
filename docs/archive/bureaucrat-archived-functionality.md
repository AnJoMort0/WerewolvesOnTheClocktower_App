# Archived Character: Bureaucrat (`t06`)

Status: **Removed from playable Traveller pool** (Phase B).
Assets (`t06.png`, `t06_thiercelieux.png`, `dynamic_flexibles/t06_{evil,good}.png`, and display `.webp` copies) were removed per owner direction.
The functionality below is archived here for future re-implementation as an Evil Being once new artwork is ready.

## Role Metadata (Former Traveller)

- **Former ID:** `t06`
- **Former category:** `t` (Traveller)
- **Former limited uses:** `2` (`maxUses={2}`)
- **Former `BEGINNER_PLAYER_ROLES`:** included
- **Former `ROLE_DISPLAY_ORDER` position:** between `t01` (Lawyer) and `t10` (Medium)

## Verbatim Localized Rulebook Content (EN / PT-PT / FR)

```ts
// t06 | Bureaucrat
"t06": {
    name: { pt: "Burocrata", fr: "Bureaucrate", en: "Bureaucrat" },
    mainDescription: {
        pt: [
            `<red>Duas vezes por jogo, no início do Tribunal,</red> o Burocrata pode pedir <red>publicamente</red> que os votos desse Tribunal sejam anónimos.`,
            `O pedido deve ser feito antes de começar as nomeações.`
        ],
        fr: [
            `<red>Deux fois par partie, au début du Tribunal,</red> le Bureaucrate peut demander <red>publiquement</red> que les votes de ce Tribunal soient anonymes.`,
            `La demande doit être faite avant le début des nominations.`
        ],
        en: [
            `<red>Twice per game, at the start of the Tribunal,</red> the Bureaucrat may <red>publicly</red> request that the votes in that Tribunal be anonymous.`,
            `The request must be made before nominations begin.`
        ]
    },
    details: [{
        title: {
            pt: `Se envenenado:`,
            fr: `Si empoisonné :`,
            en: `If poisoned:` },
        description: {
            pt: `O poder não funciona.`,
            fr: `Le pouvoir ne fonctionne pas.`,
            en: `The power does not work.` }
    }],
    objective: TRAVELLER_OBJECTIVE,
    lore: [
        {
            text: {
                pt: `O Burocrata ficou muito ofendido com o sistema de vote arcaico do Tribunal. Tanto que nem questionou por que razão o tribunal desta aldeia, que, note-se, tem um Juiz, realiza votações públicas para decidir sobre execuções.`,
                fr: `Le Bureaucrate a été très offensé par le système de vote archaïque du Tribunal. À tel point qu’il ne s’est même pas demandé pourquoi le tribunal de ce village, qui dispose pourtant d’un Juge, organise des votes publics pour décider des exécutions.`,
                en: `The Bureaucrat was very offended by the Tribunal's archaic voting system. So much so that he did not question why this town's courthouse, which mind you does have a Judge, holds a public vote for matters of execution.`
            },
        },
    ],
    origin: {
        pt: [`Tocador de Realejo`, BOCT],
        fr: [`Joueur d'Orgue de Barbarie`, BOCT],
        en: [`Organ Grinder`, BOCT] },
},
```

*(Note: Portuguese lore line original text had `"sistema de votação arcaico do Tribunal"` — exact verbatim wording below.)*

- PT lore verbatim: ``O Burocrata ficou muito ofendido com o sistema de votação arcaico do Tribunal. Tanto que nem questionou por que razão o tribunal desta aldeia, que, note-se, tem um Juiz, realiza votações públicas para decidir sobre execuções.``

## Localized UI & Game Log Strings

| Key | EN | PT-PT | FR |
| --- | --- | --- | --- |
| `bureaucratPoisoned` | `is poisoned and cannot make the votes anonymous at this Tribunal.` | `está envenenado e não pode tornar os votos deste Tribunal anónimos.` | `est empoisonné et ne peut pas rendre les votes de ce Tribunal anonymes.` |
| `bureaucratUse` | `Requested anonymous Tribunal votes.` | `Pediu votos anónimos no Tribunal.` | `A demandé un vote anonyme au Tribunal.` |
| `bureaucratUseReversed` | `Corrected a Bureaucrat use mark.` | `Corrigiu uma utilização do Burocrata.` | `A corrigé une utilisation du Bureaucrate.` |

## Archived Mechanics & Code Touchpoints

1. **Checkpoint State (`src/lib/gmGameState.ts`):**
   - Field: `bureaucratUsesByPlayer: ({}) as Record<string, number>` (tracks 0..2 consumed anonymous-vote requests per player ID).
   - Removed in checkpoint version `23`.
2. **Death Ledger & Rollback (`src/lib/deathLedger.ts`, `src/lib/deathLifecycle.ts`):**
   - `"bureaucratUsesByPlayer"` was listed in `DEATH_FIELDS`, `isDeathMutation` (`keyed` + `v === null || count(v)`), and `keyed()` inside `deathLifecycle.ts`.
3. **Power Allocation & Vampire Conversion (`src/lib/powerUsage.ts`, `src/lib/returnActions.ts`):**
   - `resetPowerUses` reset `bureaucratUsesByPlayer: { ...next.bureaucratUsesByPlayer, [id]: 0 }`.
   - `ReturnAction` (`kind: "conversion"`) stored `previousBureaucratUses: number` and restored it in `revertReturnAction`.
4. **GM Room Logic (`src/pages/GMRoom.tsx`):**
   - Cleanup effect pruned removed players from `bureaucratUsesByPlayer`.
   - `toggleBureaucratUse(playerId, index)`:
     - Guarded during Tribunal via `tribunalEligibility(getState(), players).canUseParticipationPower(playerId)`.
     - Toggled `nextUses = current > index ? index : index + 1`.
     - Logged via `recordTravellerPowerEvent("t06", playerId, [], nextUses > current ? copy.bureaucratUse : copy.bureaucratUseReversed)`.
   - Tribunal warning line: when `poisonedRole === "t06"` and not permanently dead, appended `{ id: \`bureaucrat:\${poisonedId}\`, text: \`{\${name}} \${t("bureaucratPoisoned", lng)}\` }`.
   - Roster card rendered `<LimitedPowerUses consumedUses={(bureaucratUsesByPlayer[player.id] ?? 0)} maxUses={2} ... />`.
5. **Player Circle (`src/components/game/PlayerCircle.tsx`):**
   - Props `bureaucratUsesByPlayer?: Record<string, number>` and `onBureaucratUseToggle?: (playerId: string, index: number) => void`.
   - Rendered `<LimitedPowerUses consumedUses={...} maxUses={2} ... />` when `isGM && !isPermanentlyDead && mechanicalRole === "t06"`.
6. **Skin Pack Notes:**
   - Formerly had `dynamic_flexibles/t06_{evil,good}.png` and `thiercelieux` variants. Re-add new artwork and register as an Evil Being when ready.
