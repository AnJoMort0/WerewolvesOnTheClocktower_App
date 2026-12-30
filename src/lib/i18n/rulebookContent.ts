import { WEREWOLF_ROLES, type RoleId } from "@/lib/roles";
import type { Language } from "@/lib/i18n";
import type { NightScriptPhase } from "@/lib/nightScript";
/*
  Rulebook editing and character-adding guide:

  To add a playable character:
  1. Choose a unique id. Existing prefixes are e (essential), v (villager),
     m (evil), s (solo), f (flexible), a (advanced), l (lame/simple), and
     t (traveller), and x (seasonal). Seasonal entries define their alignment
     independently and include a recurring localized availability line.
  2. Add the card image as src/assets/roles/<id>.png.
  3. Run npm run assets:optimize to generate the display WebP copy. In
     src/lib/roles.ts, import src/assets/display/roles/<id>.webp and add one ROLE_DEFINITIONS entry.
     RoleId is derived automatically. Add the id to EVIL_ROLES, WEREWOLF_ROLES,
     WEB_IMMUNE_ROLES, or INFO_ROLES only when its rules require that behavior.
     New roles are manually selectable as soon as they are registered. Add them
     to an assignment pool only when they are ready for automatic random games.
  4. Add the localized names, rules and lore to RULEBOOK_CHARACTERS under its playable
     id. Add the id to ROLE_DISPLAY_ORDER in rolePresentation.ts and set a
     printed team override there if its category's default does not apply.
  5. If the character wakes at night, add its printed/analog instructions to
     RULEBOOK_NIGHT_SCRIPT. When implementing the in-app behavior, add a matching
     step to nightScript.ts. Identical wording is shared automatically; explicit
     digital differences belong in that entry's digitalText. Wrap character names in
     {braces} to highlight them in all three script views.
  6. For ordinary counters, add the field/capacity in powerState.ts; defaults,
     validation, resets, death journalling and shared controls derive from it.
     Add role-specific state or interactions in the relevant game modules and
     cover them with focused tests. Run: npm test, npm run typecheck, npm run lint,
     and npm run build.

  To add a character type explanation:
  - Add its localized text to RULEBOOK_CHARACTER_TYPES and an illustration to
    src/assets/extras with a descriptive filename. Add the display image and
    reading order in src/lib/rulebook.ts. These are not assignable roles.

  Content field notes:
  - Edit RULEBOOK_TEXT.sections for general rulebook text.
    Headings have a stable id for navigation; paragraphs use type: "p";
    story-only paragraphs use type: "lore"; lists have items; notes have lines.
  - Use <red>...</red> inside text when a word should render red.
    **bold** is also supported. [lore]story[/lore] marks a story within rules;
    a leading [lore] without a closing tag styles the entire paragraph as lore.
  - The printed team in rolePresentation.ts controls a character box's faction
    accent and tint.
  - Blank lines inside a section text template string create paragraphs.
  - RULEBOOK_NIGHT_SCRIPT feeds the analog character generator's filtered script.
  - Night-script ids use phase + role id; repeated role lines use .1, .2, etc.
  - Keep night-script wording in RULEBOOK_NIGHT_SCRIPT, not RULEBOOK_TEXT.sections.

  To add character lore (inside that character's entry):
    lore: [
        { text: { en: `A story without an explanation.` } },
        {
            text: { en: `A sentence with an inside joke.` },
            explanation: { en: `What this sentence refers to.` }
        }
    ],
  - Add pt and fr alongside en when translations are available. Missing lore
    translations fall back to English. Keep rules in mainDescription/details.
  - Split passages into separate entries to attach a note to just one sentence.
    Only passages with explanation get a bubble on hover or tap.
  - Omit lore when unavailable: no empty disclosure will be shown.
  To add a character origin:
  - Use origin: WOTCT when it is only an original character.
  - For adaptations, add alternating character-name/source pairs for each language:
    origin: { en: [`Witch`, WOMH, `Poisoner`, BOCT], ... }.
  - Add WOTCT after a pair when an adaptation is also partly original.
  - Character entries have id/name landmarks below; display order is separate.
*/
// ============================================================================
// CONTENT TYPES
// ============================================================================

export type RulebookCharacterId = RoleId;
export type LocalizedText = Record<Language, string>;
type RulebookOrigin = LocalizedText | Record<Language, readonly (string | LocalizedText)[]>;
export type RulebookSectionBlock = {
    type: "h2" | "h3" | "h4";
    id: string;
    text: string;
} | {
    type: "p" | "lore";
    text: string;
} | {
    type: "note";
    lines: readonly string[];
} | {
    type: "list";
    ordered?: boolean;
    items: readonly string[];
};
export type RulebookNightPhase = NightScriptPhase;
type RulebookScriptRef = "general" | RoleId;
export type RulebookNightScriptLine = {
    id: string;
    refs: RulebookScriptRef[];
    text: LocalizedText;
    /** Only when digital instructions differ; printed scripts always use text. */
    digitalText?: Partial<LocalizedText>;
};
export type RulebookCharacter = {
    name: LocalizedText;
    /** Story passages, separate from mechanics. Missing translations fall back to English. */
    lore?: Array<{
        text: Partial<LocalizedText>;
        /** Optional inside-joke explanation for this passage: hover on PC, tap on mobile. */
        explanation?: Partial<LocalizedText>;
    }>;
    mainDescription: Record<Language, string[]>;
    details: Array<{
        title: LocalizedText;
        description: LocalizedText;
    }>;
    objective?: LocalizedText;
    /** A direct localized label for an original character, or alternating inspiration name/source pairs. */
    origin?: RulebookOrigin;
};

const WEREWOLF_POISON_DETAIL: RulebookCharacter["details"][number] = {
    title: {
        pt: `Se qualquer Lobisomem estiver envenenado:`,
        fr: `Si n’importe quel Loup-garou est empoisonné :`,
        en: `If any Werewolf is poisoned:`
    },
    description: {
        pt: `Não podem assassinar.`,
        fr: `Ils ne peuvent pas assassiner.`,
        en: `They cannot assassinate.`
    }
};

const VILLAGER_OBJECTIVE: RulebookCharacter["objective"] = {
    pt: `Eliminar todos os Lobisomens Malvados.`,
    fr: `Éliminer tous les Loups-garous Maléfiques.`,
    en: `Eliminate all Evil Werewolves.`
};

const EVIL_BEING_OBJECTIVE: RulebookCharacter["objective"] = {
    pt: `Matar todos os Aldeões.`,
    fr: `Tuer tous les Villageois.`,
    en: `Kill all the Villagers.`
};

const CHOICE_OBJECTIVE: RulebookCharacter["objective"] = {
    pt: `à escolha.`,
    fr: `À choix.`,
    en: `Player’s choice.`
};

const VILLAGER_FLEX_OBJECTIVE: RulebookCharacter["objective"] = {
    pt: `Matar todos os Lobisomens. (flexível)`,
    fr: `Tuer tous les Loups-garous. (flexible)`,
    en: `Kill all Werewolves. (Flexible)`
};

const TRAVELLER_OBJECTIVE: RulebookCharacter["objective"] = {
    pt: `Aleatório (50%).`,
    fr: `Aléatoire (50 %).`,
    en: `Random (50%).`
};

const SOLO_OBJECTIVE: RulebookCharacter["objective"] = {
    pt: `Ser o último sobrevivente.`,
    fr: `Être le dernier survivant.`,
    en: `Be the last survivor.`
};

// ORIGINS

const WOTCT: LocalizedText = {
    pt: `Personagem original`,
    fr: `Personnage original`,
    en: `Original character`
};

const WOMH: LocalizedText = {
    pt: `Lobisomens da Aldeia Velha`,
    fr: `Loups-garous de Thiercelieux`,
    en: `Werewolves of Miller's Hollow`
};

const BOCT: LocalizedText = {
    pt: `Blood on the Clocktower`,
    fr: `Blood on the Clocktower`,
    en: `Blood on the Clocktower`
};

const UW: LocalizedText = {
    pt: `Ultimate Werewolf`,
    fr: `Ultimate Werewolf`,
    en: `Ultimate Werewolf`
};

const TOS: LocalizedText = {
    pt: `Town of Salem`,
    fr: `Town of Salem`,
    en: `Town of Salem`
};

// ============================================================================
// GENERAL RULES AND NAVIGATION TEXT — edit the language sections below
// ============================================================================

export const RULEBOOK_TEXT = {
    loreLabel: { pt: `História`, fr: `Histoire`, en: `Lore` },
    loreExplanationLabel: { pt: `Por trás da história`, fr: `Derrière l'histoire`, en: `Behind the story` },
    basedOnLabel: { pt: `Baseado em`, fr: `Inspiré de`, en: `Based on` },
    navigationLabel: { pt: `Navegação do livro de regras`, fr: `Navigation du livret de règles`, en: `Rulebook navigation` },
    basicsLabel: { pt: `Como jogar`, fr: `Comment jouer`, en: `How to play` },
    charactersLabel: { pt: `Personagens`, fr: `Personnages`, en: `Characters` },
    title: { pt: `Lobisomens da Torre Sangrenta`, fr: `Loups-garous de la Tour Sanglante`, en: `Werewolves of the Clocktower` },
    quickListTitle: { pt: `Lista rápida de personagens`, fr: `Liste rapide de personnages`, en: `Quick character list` },
    quickListIntro: { pt: `Escolhe uma personagem para ir diretamente à sua ficha abaixo.`, fr: `Choisis un personnage pour accéder directement à sa fiche ci-dessous.`, en: `Choose a character to jump directly to its entry below.` },
    nightScriptJump: { pt: `Ir para os guiões da noite`, fr: `Aller aux scripts de nuit`, en: `Go to the night scripts` },
    singleCardAllCharacters: { pt: `Ver todas as personagens`, fr: `Voir tous les personnages`, en: `View all characters` },
    backToIndex: { pt: `Voltar à lista`, fr: `Retour à la liste`, en: `Back to the list` },
    evilSubgroups: {
        werewolves: { pt: `Lobisomens`, fr: `Loups-garous`, en: `Werewolves` },
        allies: { pt: `Aliados`, fr: `Alliés`, en: `Allies` }
    },
    characterTypes: {
        heading: { pt: `Tipos de Personagem`, fr: `Types de personnages`, en: `Character Types` },
        alignments: { pt: `Alinhamentos`, fr: `Alignements`, en: `Alignments` },
        created: { pt: `Criados por outras personagens`, fr: `Créés par d'autres personnages`, en: `Created by other characters` },
    },
    groups: [
        { id: "essential", label: { pt: `Personagens Essenciais`, fr: `Personnages essentiels`, en: `Essential Characters` } },
        { id: "villager", label: { pt: `Aldeões`, fr: `Villageois`, en: `Villagers` } },
        { id: "evil", label: { pt: `Criaturas Malvadas`, fr: `Créatures Maléfiques`, en: `Evil Beings` } },
        { id: "solo", label: { pt: `Personagens Independentes`, fr: `Personnages indépendants`, en: `Independent Characters` } },
        { id: "flexible", label: { pt: `Personagens Flexíveis`, fr: `Personnages flexibles`, en: `Flexible Characters` } },
        { id: "complex", label: { pt: `Personagens Complexos`, fr: `Personnages complexes`, en: `Complex Characters` } },
        { id: "lame", label: { pt: `Personagens Forretas`, fr: `Personnages nuls`, en: `Lame Characters` } },
        { id: "traveller", label: { pt: `Viajantes`, fr: `Voyageurs`, en: `Travellers` } },
        { id: "seasonal", label: { pt: `Personagens Sazonais`, fr: `Personnages saisonniers`, en: `Seasonals` } }
    ],
    sections: {
        // PORTUGUESE — general rules
        pt: [
            {
                type: `h2`,
                id: `base`,
                text: `Como jogar`
            },
            {
                type: `h3`,
                id: `about`,
                text: `O que é Lobisomens da Torre Sangrenta?`
            },
            {
                type: `p`,
                text: `Lobisomens da Torre Sangrenta é uma versão personalizada do jogo de dedução social Os Lobisomens da Aldeia Velha, criado por Philippe des Pallières e Hervé Marly e adaptado aqui por AnJoMorto e L_PT_1463.

Cada jogador recebe uma personagem secreta com um poder ou objetivo que influencia a forma como ajuda a sua equipa a ganhar. Os dias, Tribunais e noites alternam enquanto a aldeia tenta identificar e eliminar os Lobisomens Malvados antes que estes eliminem os Aldeões.

Esta versão amplia vários poderes conhecidos e introduz personagens originais. A morte não te retira do jogo: continuas a jogar como Fantasma.`
            },
            {
                type: `h3`,
                id: `context`,
                text: `Bem-vindo a Freeburgo`
            },
            {
                type: `lore`,
                text: `Freeburgo tem um grande problema: pessoas muito reservadas e, mais urgentemente, Criaturas Malvadas. Os Lobisomens e os seus Aliados infiltraram-se na população, trazendo caos, morte e destruição. Com os Lobisomens a assassinar todas as noites, os Aldeões têm de os encontrar e executar. Mas em quem podem confiar?

Detalhe aleatório: a hidratação é muito valorizada em Freeburgo. Todos deixam uma bebida junto à cama ou ao local de trabalho, pronta para a próxima vez que acordarem a meio da noite.`
            },
            {
                type: `h3`,
                id: `setup`,
                text: `Preparação`
            },
            {
                type: `list`,
                ordered: true,
                items: [
                    `Escolhe um Narrador e pelo menos oito jogadores. O Narrador orienta as ações noturnas e modera o Tribunal.`,
                    `Senta os jogadores em círculo. Todos devem memorizar o seu lugar e regressar a ele em todas as noites e Tribunais.`,
                    `O Narrador atribui a cada jogador uma carta de personagem aleatória e secreta.`,
                    `Coloca duas cadeiras adicionais na parte de baixo do círculo: uma para o Procurador e outra para o Acusado.`,
                ]
            },
            {
                type: `h3`,
                id: `phases`,
                text: `O ciclo do jogo`
            },
            {
                type: `p`,
                text: `O jogo começa com uma primeira noite para obter informações e preparar os poderes. Ninguém pode morrer nesta primeira noite. Seguem-se o primeiro dia e Tribunal, segundo as regras habituais.

Depois, o ciclo repete-se: **Noite → Dia → Tribunal → Noite**.`
            },
            {
                type: `h3`,
                id: `course-of-the-day`,
                text: `Dia · cinco minutos`
            },
            {
                type: `p`,
                text: `Circula pela aldeia (a sala ou o edifício onde estão a jogar) e conversa em privado com outros jogadores. Ficar no teu lugar dificulta a criação de alianças, a troca de informações e a persuasão.

Podes escutar conversas alheias, mas, se um grupo te descobrir e pedir que te afastes, respeita o pedido. Não voltes a escutar esse grupo durante o resto do dia.

Podes **dizer** qualquer coisa: revelar a tua personagem, mentir sobre ela, partilhar informações ou fazer bluff. No fim do dia, regressa ao teu lugar habitual para o Tribunal.`
            },
            {
                type: `note`,
                lines: [
                    `**Diz; não mostres.** Mantém a tua carta de personagem secreta. É proibido mostrá-la!`,
                    `Regressa sempre ao mesmo lugar!.`,
                ]
            },
            {
                type: `h3`,
                id: `tribunal`,
                text: `Tribunal · três minutos`
            },
            {
                type: `p`,
                text: `Os jogadores vivos podem acusar, falar nas etapas permitidas e votar. Os Fantasmas podem observar, mas não podem falar, acusar ou votar. Não há discussão geral: pede uma acusação antes de falar e mantém o silêncio fora da tua vez.

Qualquer jogador vivo pode acusar outro jogador vivo para o interrogar enquanto houver tempo.`
            },
            {
                type: `h4`,
                id: `tribunal-process`,
                text: `Uma acusação, passo a passo`
            },
            {
                type: `list`,
                ordered: true,
                items: [
                    `O jogador que acusa senta-se na cadeira do Procurador; o jogador acusado senta-se na cadeira do Acusado.`,
                    `O Procurador apresenta a acusação sem interrupções.`,
                    `O Acusado apresenta a sua defesa sem interrupções.`,
                    `Os jogadores vivos da aldeia podem fazer perguntas ao Acusado. O Acusado pode responder, mas esta etapa não é uma discussão livre.`,
                    `Quando terminam as perguntas, os jogadores votam levantando a mão para executar o Acusado.`,
                    `Para haver uma execução, pelo menos metade dos jogadores vivos, arredondada para cima, tem de votar SIM.`,
                ]
            },
            {
                type: `h4`,
                id: `tribunal-time-limit`,
                text: `Quando o tempo termina`
            },
            {
                type: `p`,
                text: `Termina a ação já em curso (por exemplo, deixa o Acusado concluir a defesa). Se alguém estiver na cadeira do Acusado, passa diretamente à votação em vez de iniciar outra etapa. Se não houver Acusado, o Tribunal termina, e o dia também.`
            },
            {
                type: `note`,
                lines: [
                    `Um dia pode ter várias acusações, ou nenhuma.`,
                    `Pode haver várias execuções num só dia.`,
                    `A mesma pessoa pode ser acusada mais de uma vez e também pode fazer mais de uma acusação.`,
                    `Ninguém pode falar fora das etapas permitidas.`,
                ]
            },
            {
                type: `h3`,
                id: `night`,
                text: `Noite`
            },
            {
                type: `p`,
                text: `Depois do Tribunal, todos fecham os olhos no seu lugar habitual, incluindo os Fantasmas. O Narrador orienta cada personagem nas ações descritas na sua carta.

São permitidos pequenos ruídos para confundir outros jogadores, desde que não perturbem o Narrador nem quem está a realizar uma ação. Se o Narrador pedir que pares, para.`
            },
            {
                type: `h3`,
                id: `ghosts`,
                text: `Morte e Fantasmas`
            },
            {
                type: `p`,
                text: `Há dois tipos de morte: **execução**, uma sentença decidida pela aldeia no Tribunal, e **assassinato**, uma morte causada pelo poder de uma personagem. Um poder pode indicar um tipo específico, como "assassinato por um Lobisomem". O suicídio conta como assassinato. Lê com atenção estas distinções nas cartas de personagem.

Um jogador morto durante a noite só morre de manhã. Até lá, ainda pode usar os seus poderes, e os poderes de informação continuam a considerá-lo vivo (por exemplo, ao verificar os vizinhos).

Salvo indicação em contrário, os poderes apenas têm em conta jogadores vivos.

Os jogadores mortos tornam-se Fantasmas e mantêm o seu objetivo original. Podem continuar a circular e conversar durante o dia, mas não podem falar, acusar ou votar no Tribunal. Perdem os poderes, salvo indicação em contrário na sua carta.`
            },
            {
                type: `note`,
                lines: [
                    `**Os Fantasmas também fecham os olhos e dormem à noite!**`,
                ]
            },
            {
                type: `h3`,
                id: `victory-objectives`,
                text: `Objetivos de vitória`
            },
            {
                type: `list`,
                items: [
                    `**Aldeões:** Matar todos os Lobisomens.`,
                    `**Criaturas Malvadas:** Matar todos os Aldeões.`,
                    `**Amantes e Cupido:** Os Amantes têm de ser os únicos sobreviventes.`,
                    `**Amante Secreto:** Ser o único sobrevivente juntamente com um dos Amantes.`,
                    `**Lobisomem Branco:** Ser o único sobrevivente.`,
                ]
            }
        ],
        // FRENCH — general rules
        fr: [
            {
                type: `h2`,
                id: `base`,
                text: `Comment jouer`
            },
            {
                type: `h3`,
                id: `about`,
                text: `Qu'est-ce que Loups-garous de la Tour Sanglante ?`
            },
            {
                type: `p`,
                text: `Loups-garous de la Tour Sanglante est une version personnalisée du jeu de déduction sociale Les Loups-garous de Thiercelieux, créé par Philippe des Pallières et Hervé Marly et adapté ici par AnJoMorto et L_PT_1463.

Chaque joueur reçoit un personnage secret dont le pouvoir ou l'objectif détermine sa façon d'aider son équipe à gagner. Les journées, les Tribunaux et les nuits se succèdent tandis que le village tente d'identifier et d'éliminer les Loups-garous Maléfiques avant qu'ils n'éliminent les Villageois.

Cette version enrichit de nombreux pouvoirs connus et introduit des personnages originaux. La mort ne te retire pas du jeu : tu continues à jouer en tant que Fantôme.`
            },
            {
                type: `h3`,
                id: `context`,
                text: `Bienvenue à Freebourg`
            },
            {
                type: `lore`,
                text: `Freebourg a un sérieux problème : des habitants très secrets et, plus urgent encore, des Créatures Maléfiques. Les Loups-garous et leurs Alliés se sont infiltrés parmi la population, semant le chaos, la mort et la destruction. Puisque les Loups-garous assassinent chaque nuit, les Villageois doivent les trouver et les exécuter. Mais à qui peuvent-ils faire confiance ?

Détail aléatoire: l'hydratation est très appréciée à Freebourg. Chacun garde une boisson près de son lit ou de son poste de travail, prête pour son prochain réveil au milieu de la nuit.`
            },
            {
                type: `h3`,
                id: `setup`,
                text: `Préparation`
            },
            {
                type: `list`,
                ordered: true,
                items: [
                    `Choisis un Narrateur et au moins huit joueurs. Le Narrateur guide les actions nocturnes et modère le Tribunal.`,
                    `Installe les joueurs en cercle. Chacun doit mémoriser sa place et y revenir à chaque nuit et à chaque Tribunal.`,
                    `Le Narrateur attribue à chaque joueur une carte de personnage aléatoire et secrète.`,
                    `Place deux chaises supplémentaires au bas du cercle : une pour le Procureur et une pour l'Accusé.`,
                ]
            },
            {
                type: `h3`,
                id: `phases`,
                text: `Le cycle du jeu`
            },
            {
                type: `p`,
                text: `La partie commence par une première nuit consacrée aux informations et à la préparation des pouvoirs. Personne ne peut mourir durant cette première nuit. La première journée et le premier Tribunal suivent ensuite les règles habituelles.

Puis le cycle se répète : **Nuit → Journée → Tribunal → Nuit**.`
            },
            {
                type: `h3`,
                id: `course-of-the-day`,
                text: `Journée · cinq minutes`
            },
            {
                type: `p`,
                text: `Déplace-toi dans le village (la pièce ou le bâtiment où vous jouez) et discute en privé avec les autres joueurs. Rester à ta place rend plus difficile la création d'alliances, l'échange d'informations et la persuasion.

Tu peux écouter les conversations des autres, mais si un groupe te choppe et te demande de partir, respecte sa demande. N'écoute plus ce groupe pendant le reste de la journée.

Tu peux **dire** ce que tu veux : révéler ton rôle, mentir à son sujet, partager des informations ou bluffer. À la fin de la journée, retourne à ta place habituelle pour le Tribunal.`
            },
            {
                type: `note`,
                lines: [
                    `**Dis-le ; ne le montre pas.** Garde ta carte de personnage secrète. Il est interdit de la montrer!`,
                    `Retourne toujours à la même place!.`,
                ]
            },
            {
                type: `h3`,
                id: `tribunal`,
                text: `Tribunal · trois minutes`
            },
            {
                type: `p`,
                text: `Les joueurs vivants peuvent accuser, prendre la parole aux étapes autorisées et voter. Les Fantômes peuvent observer, mais ne peuvent ni parler, ni accuser, ni voter. Il n'y a pas de discussion générale : demande une accusation avant de parler et garde le silence en dehors de ton tour.

Tout joueur vivant peut accuser un autre joueur vivant pour l'interroger tant qu'il reste du temps.`
            },
            {
                type: `h4`,
                id: `tribunal-process`,
                text: `Une accusation, étape par étape`
            },
            {
                type: `list`,
                ordered: true,
                items: [
                    `Le joueur qui accuse s'assied sur la chaise du Procureur ; le joueur accusé s'assied sur la chaise de l'Accusé.`,
                    `Le Procureur expose l'accusation sans être interrompu.`,
                    `L'Accusé présente sa défense sans être interrompu.`,
                    `Les joueurs vivants du village peuvent poser des questions à l'Accusé. Celui-ci peut y répondre, mais cette étape n'est pas une discussion libre.`,
                    `À la fin des questions, les joueurs votent à main levée pour exécuter l'Accusé.`,
                    `Pour une exécution, au moins la moitié des joueurs vivants, arrondie au nombre supérieur, doit voter OUI.`,
                ]
            },
            {
                type: `h4`,
                id: `tribunal-time-limit`,
                text: `Quand le temps est écoulé`
            },
            {
                type: `p`,
                text: `Termine l'action déjà en cours (par exemple, laisse l'Accusé finir sa défense). Si quelqu'un occupe la chaise de l'Accusé, passe directement au vote au lieu de commencer une autre étape. S'il n'y a pas d'Accusé, le Tribunal se termine, ainsi que la journée.`
            },
            {
                type: `note`,
                lines: [
                    `Une journée peut comporter plusieurs accusations, ou aucune.`,
                    `Plusieurs exécutions peuvent avoir lieu dans la même journée.`,
                    `Une même personne peut être accusée plusieurs fois et peut aussi porter plusieurs accusations.`,
                    `Personne ne peut parler en dehors des étapes autorisées.`,
                ]
            },
            {
                type: `h3`,
                id: `night`,
                text: `Nuit`
            },
            {
                type: `p`,
                text: `Après le Tribunal, tout le monde ferme les yeux à sa place habituelle, y compris les Fantômes. Le Narrateur guide chaque personnage dans les actions décrites sur sa carte.

Les petits bruits destinés à tromper les autres joueurs sont autorisés, à condition de ne gêner ni le Narrateur ni les personnes qui accomplissent une action. Si le Narrateur te demande d'arrêter, arrête.`
            },
            {
                type: `h3`,
                id: `ghosts`,
                text: `Mort et Fantômes`
            },
            {
                type: `p`,
                text: `Il existe deux types de mort : **l'exécution**, une sentence décidée par le village au Tribunal, et **l'assassinat**, une mort causée par le pouvoir d'un personnage. Un pouvoir peut préciser un type particulier, comme un "assassinat par un Loup-garou". Le suicide compte comme un assassinat. Lis attentivement ces distinctions sur les cartes de personnage.

Un joueur tué pendant la nuit ne meurt qu'au matin. Jusque-là, il peut encore utiliser ses pouvoirs, et les pouvoirs d'information le considèrent toujours comme vivant (par exemple, lorsqu'ils vérifient les voisins).

Sauf indication contraire, les pouvoirs ne prennent en compte que les joueurs vivants.

Les joueurs morts deviennent des Fantômes et conservent leur objectif d'origine. Ils peuvent continuer à se déplacer et à parler pendant la journée, mais ne peuvent ni parler, ni accuser, ni voter au Tribunal. Ils perdent leurs pouvoirs, sauf indication contraire sur leur carte.`
            },
            {
                type: `note`,
                lines: [
                    `**Les Fantômes aussi ferment les yeux et dorment la nuit.**`,
                ]
            },
            {
                type: `h3`,
                id: `victory-objectives`,
                text: `Objectifs de victoire`
            },
            {
                type: `list`,
                items: [
                    `**Villageois :** Tuer tous les Loups-garous.`,
                    `**Créatures Maléfiques :** Tuer tous les Villageois.`,
                    `**Amoureux et Cupidon :** Les Amoureux doivent être les seuls survivants.`,
                    `**Amant Secret :** Être le seul survivant avec un des Amoureux.`,
                    `**Loup-garou Blanc :** Être le seul survivant.`,
                ]
            }
        ],
        // ENGLISH — general rules
        en: [
            {
                type: `h2`,
                id: `base`,
                text: `How to play`
            },
            {
                type: `h3`,
                id: `about`,
                text: `What is Werewolves of the Clocktower?`
            },
            {
                type: `p`,
                text: `Werewolves of the Clocktower is a custom version of the social deduction game The Werewolves of Miller's Hollow, created by Philippe des Pallières and Hervé Marly and adapted here by AnJoMorto and L_PT_1463.

Each player receives a secret character with an ability or objective that shapes how they help their team win. Days, Tribunals, and nights alternate as the village tries to identify and eliminate the Evil Werewolves before they eliminate the Villagers.

This version expands many familiar abilities and introduces original characters. Death does not remove you from the game: you continue playing as a Ghost.`
            },
            {
                type: `h3`,
                id: `context`,
                text: `Welcome to Freeborough`
            },
            {
                type: `lore`,
                text: `Freeborough has a rather large problem: very private people and, more pressingly, Evil Beings. Werewolves and their Allies have slipped into the population, bringing chaos, death, and destruction. With the Werewolves assassinating someone every night, the Villagers must find and execute them. But whom can they trust?

Random fact: Hydration is highly valued in Freeborough. Everyone keeps a drink by their bed or workstation, ready for the next time they wake in the middle of the night.`
            },
            {
                type: `h3`,
                id: `setup`,
                text: `Setting up`
            },
            {
                type: `list`,
                ordered: true,
                items: [
                    `Choose one Narrator and at least eight players. The Narrator guides night actions and moderates the Tribunal.`,
                    `Seat the players in a circle. Everyone must remember their own seat and return to it for every night and Tribunal.`,
                    `The Narrator assigns each player a random, secret character card.`,
                    `Place two additional chairs at the bottom of the circle: one for the Prosecutor and one for the Accused.`,
                ]
            },
            {
                type: `h3`,
                id: `phases`,
                text: `The game cycle`
            },
            {
                type: `p`,
                text: `The game begins with a first night for information and power setup. No one can die during this first night. The first day and Tribunal then follow the usual rules.

After that, the cycle repeats: **Night → Day → Tribunal → Night**.`
            },
            {
                type: `h3`,
                id: `course-of-the-day`,
                text: `Day · five minutes`
            },
            {
                type: `p`,
                text: `Move around the village (the room or building where you are playing) and talk privately with other players. Staying in your seat makes it harder to build alliances, exchange information, and persuade people.

You may eavesdrop, but if a group catches you and asks you to leave, respect their request. Do not eavesdrop on that group again for the rest of the day.

You may **say** anything: reveal your role, lie about it, share information, or bluff. At the end of the day, return to your original seat for the Tribunal.`
            },
            {
                type: `note`,
                lines: [
                    `**Say it; do not show it.** Keep your role card secret. Showing it is forbidden!`,
                    `Always return to the same seat!`,
                ]
            },
            {
                type: `h3`,
                id: `tribunal`,
                text: `Tribunal · three minutes`
            },
            {
                type: `p`,
                text: `Living players may nominate, speak at the permitted stages, and vote. Ghosts may watch, but cannot speak, nominate, or vote. There is no general discussion: call for a nomination before speaking, and remain silent outside your turn.

Any living player may nominate another living player for questioning while time remains.`
            },
            {
                type: `h4`,
                id: `tribunal-process`,
                text: `A nomination, step by step`
            },
            {
                type: `list`,
                ordered: true,
                items: [
                    `The nominating player takes the Prosecutor's chair; the nominated player takes the Accused's chair.`,
                    `The Prosecutor explains the accusation without interruption.`,
                    `The Accused gives a defence without interruption.`,
                    `The living village may ask the Accused questions. The Accused may answer those questions, but this is not a free discussion.`,
                    `When questioning ends, players vote by raising a hand to execute the Accused.`,
                    `At least half of the living village, rounded up, must vote YES for an execution.`,
                ]
            },
            {
                type: `h4`,
                id: `tribunal-time-limit`,
                text: `When time runs out`
            },
            {
                type: `p`,
                text: `Finish the action already in progress (for example, let the Accused finish their defence). If someone is in the Accused's chair, proceed directly to the vote instead of beginning another stage. If there is no Accused, the Tribunal ends, and so does the day.`
            },
            {
                type: `note`,
                lines: [
                    `A day may have several nominations, or none.`,
                    `Multiple executions may happen in one day.`,
                    `The same person may be nominated more than once, and may also make more than one nomination.`,
                    `No one may speak outside the permitted stages.`,
                ]
            },
            {
                type: `h3`,
                id: `night`,
                text: `Night`
            },
            {
                type: `p`,
                text: `After the Tribunal, everyone closes their eyes in their original seat, including Ghosts. The Narrator guides each character through the actions described on their card.

Small noises to confuse other players are allowed, provided they do not disturb the Narrator or anyone performing an action. If the Narrator asks you to stop, stop.`
            },
            {
                type: `h3`,
                id: `ghosts`,
                text: `Death and Ghosts`
            },
            {
                type: `p`,
                text: `There are two types of death: **execution**, a sentence passed by the village at the Tribunal, and **assassination**, a death caused by a character's power. A power may specify a particular kind, such as "assassination by a Werewolf". Suicide counts as assassination. Read these distinctions carefully on character cards.

A player killed at night does not die until morning. Until then, they may still use their powers, and information powers still treat them as alive (for example, when checking neighbours).

Unless stated otherwise, powers only consider living players.

Dead players become Ghosts and keep their original objective. They may still move around and talk during the day, but cannot speak, nominate, or vote at the Tribunal. They lose their powers unless their card says otherwise.`
            },
            {
                type: `note`,
                lines: [
                    `**Ghosts also close their eyes and sleep at night.**`,
                ]
            },
            {
                type: `h3`,
                id: `victory-objectives`,
                text: `Victory objectives`
            },
            {
                type: `list`,
                items: [
                    `**Villagers:** Kill all Werewolves.`,
                    `**Evil Beings:** Kill all Villagers.`,
                    `**Lovers and Cupid:** The Lovers must be the only survivors.`,
                    `**Secret Lover:** Be the only survivor together with one of the Lovers.`,
                    `**White Werewolf:** Be the only survivor.`,
                ]
            }
        ]
    }
} as const;
// ============================================================================
// CHARACTER ENTRIES — story, mechanics, exceptions, and victory objective
// ============================================================================

export const RULEBOOK_CHARACTERS = {

    // ---- ESSENTIAL CHARACTERS -----------------------------------------

    // e01 | Werewolf
    "e01": {
        name: { pt: "Lobisomem", fr: "Loup-garou", en: "Werewolf" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, o Lobisomem escolhe com os outros Lobisomens quem vão assassinar.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, le Loup-garou choisit, avec les autres Loups-garous, qui ils assassineront.`,
            ],
            en: [
                `<red>Each night</red>, the Werewolf chooses with the other Werewolves whom they will assassinate.`
            ]
        },
        details: [WEREWOLF_POISON_DETAIL],
        objective: EVIL_BEING_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Os Lobisomens são um problema recorrente em Freeborough, mas os Aldeões ficam sempre surpreendidos quando aparecem. Seja como for, parece que voltaram.`,
                    fr: `Les Loups-garous sont un problème récurrent à Freeborough, mais les Villageois sont toujours surpris de les voir apparaître. Quoi qu'il en soit, les voilà de retour.`,
                    en: `Werewolves are a recurring problem in Freeborough, yet the Villagers are always surprised when they appear. In any case, it seems they are back again.`
                },
            },
        ],
        origin: {
            pt: [`Lobisomen`, WOMH],
            fr: [`Loup-garou`, WOMH],
            en: [`Werewolf`, WOMH]
        }
    },

    // e02 | Evil Witch
    "e02": {
        name: { pt: "Bruxa Malvada", fr: "Méchante Sorcière", en: "Evil Witch" },
        mainDescription: {
            pt: [
                `A Bruxa Malvada <red>NÃO</red> ACORDA COM OS LOBISOMENS.`,
                `<red>Cada noite</red>, a Bruxa Malvada pode envenenar um jogador.`,
                `O jogador afetado terá problemas ao usar os seus poderes (recebe informações erradas).`,
            ],
            fr: [
                `La Méchante Sorcière <red>NE</red> SE RÉVEILLE <red>PAS</red> AVEC LES LOUPS-GAROUS.`,
                `<red>Chaque nuit</red>, la Méchante Sorcière peut empoisonner un joueur.`,
                `Le joueur affecté aura de la difficulté à contrôler ses pouvoirs (reçoit de fausses informations).`,
            ],
            en: [
                `The Evil Witch <red>DOES NOT</red> WAKE UP WITH THE WEREWOLVES.`,
                `<red>Each night</red>, she may poison one player.`,
                `The affected player will have trouble using their powers and will receive incorrect information.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenada:`,
                    fr: `Si empoisonnée :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `É imune a todos os ataques.`,
                    fr: `Elle est immunisée contre toutes les attaques.`,
                    en: `She is immune to all attacks.`
                }
            }
        ],
        objective: EVIL_BEING_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Com o seu próprio kit de poções, a Bruxa Malvada envenena alguém todas as noites. Ninguém sabe bem porquê, mas, como nunca mata ninguém, nunca se deram ao trabalho de a impedir.`,
                    fr: `Avec son nécessaire à potions, la Méchante Sorcière empoisonne quelqu'un chaque nuit. Personne ne sait vraiment pourquoi, mais puisqu'elle ne tue personne, nul n'a pris la peine de l'arrêter.`,
                    en: `With her personal brewing kit, the Evil Witch poisons someone every night. Nobody really knows why she does it, but since she never kills anyone, they have never bothered to stop her.`
                },
            },
            {
                text: {
                    pt: `Ainda assim, correm rumores inquietantes de que, em tempos, matou uma menina.`,
                    fr: `Pourtant, des rumeurs inquiétantes prétendent qu'elle aurait autrefois tué une petite fille.`,
                    en: `Still, there are worrying rumours that she once killed a little girl.`
                },
                explanation: {
                    pt: `Na primeira versão deste jogo, envenenar a Menina fazia-a morrer instantaneamente.`,
                    fr: `Dans la première version de ce jeu, empoisonner la Petite Fille la faisait mourir instantanément.`,
                    en: `In the first version of this game, poisoning the Little Girl made her die instantly.`
                },
            },
        ],
        origin: {
            pt: [`Bruxa`, WOMH, `Envenenador`, BOCT],
            fr: [`Sorcière`, WOMH, `Empoisonneur`, BOCT],
            en: [`Witch`, WOMH, `Poisoner`, BOCT]
        }
    },

    // e03 | Shaman
    "e03": {
        name: { pt: "Chaman", fr: "Chaman", en: "Shaman" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, o Chaman é avisado sobre os jogadores <red>assassinados</red> e pode escolher salvá-los.`,
                `O Chaman pode salvar (👍) <red>dois</red> jogadores <red>durante todo o jogo</red>.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, le Chaman voit les joueurs <red>assassinés</red> et peut choisir de les sauver.`,
                `Le Chaman peut sauver (👍) <red>deux</red> joueurs <red>pendant tout le jeu</red>.`,
            ],
            en: [
                `<red>Each night</red>, the Shaman is shown the players who were <red>assassinated</red> and may choose to save them.`,
                `The Shaman may save (👍) <red>two</red> players <red>during the entire game</red>.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Não salva o jogador.`,
                    fr: `Ne sauve pas le joueur.`,
                    en: `Does not save the player.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Ainda bem que o Chaman encontrou carretéis mágicos cujo fio pode curar pessoas, mesmo nos piores estados. Estranhamente, não se lembra de onde os encontrou.`,
                    fr: `Heureusement, le Chaman a trouvé des bobines magiques dont le fil peut soigner les gens, même dans les pires états. Étrangement, il ne se souvient pas de l'endroit où il les a trouvées.`,
                    en: `It is a good thing the Shaman found magical spools whose thread can heal people, even in the worst of states. Strangely, he cannot remember where he found them.`
                },
            },
        ],
        origin: {
            pt: [`Chaman`, WOMH, `Bruxa`, WOMH],
            fr: [`Chaman`, WOMH, `Sorcière`, WOMH],
            en: [`Shaman`, WOMH, `Witch`, WOMH]
        }
    },

    // e04 | Fortune Teller
    "e04": {
        name: { pt: "Vidente", fr: "Voyante", en: "Fortune Teller" },
        mainDescription: {
            pt: [
                `<red>Cada vez que um jogador é morto</red>, a Vidente descobre qual era o seu poder <red>(será informada na próxima noite)</red>.`,
            ],
            fr: [
                `<red>Chaque fois qu’un joueur meurt</red>, la Voyante découvre son pouvoir <red>(elle sera informée la nuit suivante)</red>.`,
            ],
            en: [
                `<red>Whenever a player dies</red>, the Fortune Teller learns what that player's power was <red>(the information is given the following night)</red>.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenada:`,
                    fr: `Si empoisonnée :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Recebe a informação errada.`,
                    fr: `Reçoit de fausses informations.`,
                    en: `Receives incorrect information.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `O negócio correu mal quando o futuro de toda a gente passou a resumir-se à morte. A Vidente especializou-se entretanto como médium espiritual.`,
                    fr: `Les affaires ont mal tourné lorsque l'avenir de tout le monde s'est résumé à la mort. La Voyante s'est depuis reconvertie en médium.`,
                    en: `Business took a turn for the worse when everyone's fortune became nothing but death. The Fortune Teller has since retrained as a spiritual medium.`
                },
            },
        ],
        origin: {
            pt: [`Vidente`, WOMH, `Coveiro`, BOCT],
            fr: [`Voyante`, WOMH, `Fossoyeur`, BOCT],
            en: [`Fortune Teller`, WOMH, `Undertaker`, BOCT]
        },
    },

    // ---- VILLAGER CHARACTERS -----------------------------------------

    // v01 | Little Girl
    "v01": {
        name: { pt: "Menina", fr: "Petite Fille", en: "Little Girl" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, a Menina é avisada sobre os jogadores <red>assassinados</red> e vê como eles morreram.`,
                `O Narrador mostrará o papel cujo poder assassinou a vítima.`,
                `Se for um Namorado que se suicidou, é-lhe mostrado o papel do Cupido.`,
                `Se o assassino era um Soldado, é-lhe mostrado o papel do Capitão.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, la Petite Fille voit les joueurs <red>assassinés</red> et découvre comment ils sont morts.`,
                `Le Meneur lui montrera le rôle dont le pouvoir l’a assassiné.`,
                `S’il s'agit d’un Amoureux s’étant suicidé, la carte de Cupidon lui sera montrée.`,
                `Si l’assassin était un Soldat, la carte du Capitaine lui sera montrée.`,
            ],
            en: [
                `<red>Each night</red>, the Little Girl is shown the players who were <red>assassinated</red> and learns how they died.`,
                `The Narrator shows the role whose power assassinated the victim.`,
                `If a Lover committed suicide, the Cupid card is shown.`,
                `If the assassin was a Soldier, the Captain card is shown.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenada:`,
                    fr: `Si empoisonnée :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Recebe a informação errada.`,
                    fr: `Reçoit de fausses informations.`,
                    en: `Receives incorrect information.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Tem o sono leve e ouve frequentemente gritos durante a noite, embora já não sejam os mesmos que antes a acordavam.`,
                    fr: `Elle a le sommeil léger et entend souvent des cris la nuit, même si ce ne sont plus ceux qui la réveillaient autrefois.`,
                    en: `A light sleeper, she often hears screams at night, though they are no longer the ones that used to wake her.`
                },
            },
        ],
        origin: {
            pt: [`Menina`, WOMH, WOTCT],
            fr: [`Petite Fille`, WOMH, WOTCT],
            en: [`Little Girl`, WOMH, WOTCT]
        },
    },

    // v02 | Bear Tamer
    "v02": {
        name: { pt: "Domador do Urso", fr: "Maître de l'Ours", en: "Bear Tamer" },
        mainDescription: {
            pt: [
                `<red>A cada noite</red>, se um dos vizinhos do Domador do Urso for uma Criatura Malvada, o Urso rosna.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, si l'un des voisins du Maître de l'Ours est une Créature Maléfique, l'Ours grogne.`,
            ],
            en: [
                `<red>Each night</red>, if one of the Bear Tamer's neighbors is an Evil Being, the bear growls.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Recebe a informação errada.`,
                    fr: `Reçoit de fausses informations.`,
                    en: `Receives incorrect information.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Ninguém sabe onde arranjou o urso, como o arranjou ou porquê. A aldeia sabe apenas que foi o seu primeiro domador. A sua identidade continua a ser um mistério, porque o urso anda à solta durante o dia.`,
                    fr: `Personne ne sait où il a trouvé l'ours, comment il l'a obtenu, ni pourquoi. Le village sait seulement qu'il a été son premier maître d'animaux. Son identité reste un mystère, car l'ours se promène librement pendant la journée.`,
                    en: `No one knows where he got the bear, how he got the bear, or why he got the bear. The village knows only that he was its first tamer. His identity remains a mystery, because the bear roams freely during the day.`
                },
            },
        ],
        origin: {
            pt: [`Mostrador de Ursos`, WOMH],
            fr: [`Montreur d’Ours`, WOMH],
            en: [`Bear Tamer`, WOMH]
        },
    },

    // v03 | Raven Tamer
    "v03": {
        name: { pt: "Domador do Corvo", fr: "Maître du Corbeau", en: "Raven Tamer" },
        mainDescription: {
            pt: [
                `<red>A cada noite</red>, é revelado silenciosamente ao Domador do Corvo quantas Criaturas Malvadas vivas estão em jogo.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, le Meneur révèle silencieusement au Maître du Corbeau le nombre de Créatures Maléfiques vivantes en jeu.`,
            ],
            en: [
                `<red>Each night</red>, the Narrator silently reveals to the Raven Tamer how many living Evil Beings are in play.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Recebe a informação errada.`,
                    fr: `Reçoit de fausses informations.`,
                    en: `Receives incorrect information.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `A aldeia odiava o Domador do Corvo por andar com tal símbolo de escuridão. Ainda hoje o odeia, convencida de que o seu mau presságio vivo trouxe os Lobisomens.`,
                    fr: `Le village détestait le Maître du Corbeau parce qu'il portait un tel symbole des ténèbres. Il le déteste toujours, persuadé que son mauvais présage vivant a attiré les Loups-garous.`,
                    en: `The village hated the Raven Tamer for carrying such a symbol of darkness. It still hates him today, convinced that his living bad omen brought the Werewolves.`
                },
            },
        ],
        origin: {
            pt: [`Corvo`, WOMH, WOTCT],
            fr: [`Corbeau`, WOMH, WOTCT],
            en: [`Raven`, WOMH, WOTCT]
        },
    },

    // v28 | Swan Tamer
    "v28": {
        name: { pt: "Domador dos Cisnes", fr: "Maître des Cygnes", en: "Swan Tamer" },
        mainDescription: {
            pt: [
                `<red>A cada noite</red>, o Domador dos Cisnes descobre quantos pares de Criaturas Malvadas vizinhas existem na Aldeia.`
            ],
            fr: [
                `<red>Chaque nuit</red>, le Maître des Cygnes apprend combien de paires de Créatures Maléfiques voisines se trouvent dans le Village.`
            ],
            en: [
                `<red>Each night</red>, the Swan Tamer learns how many pairs of neighboring Evil Beings exist in the Village.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Recebe a informação errada.`,
                    fr: `Reçoit de fausses informations.`,
                    en: `Receives incorrect information.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            { text: {
                pt: `Acredita ser tão gracioso como os seus cisnes.`,
                fr: `Il se croit aussi gracieux que ses cygnes.`,
                en: `He believes himself to be as graceful as his swans.`
            } },
        ],
        origin: {
            pt: [`Cozinheiro`, BOCT],
            fr: [`Chef`, BOCT],
            en: [`Chef`, BOCT]
        },
    },

    // v30 | Shepherd
    "v30": {
        name: { pt: "Pastor", fr: "Berger", en: "Shepherd" },
        mainDescription: {
            pt: [
                `<red>Duas vezes por jogo</red>, o Pastor pode escolher dois outros jogadores, vivos ou mortos, e perguntar ao Narrador se têm o mesmo alinhamento.`,
            ],
            fr: [
                `<red>Deux fois par partie</red>, le Berger peut choisir deux autres joueurs, vivants ou morts, et demander au Narrateur s’ils ont le même alignement.`,
            ],
            en: [
                `<red>Twice per game</red>, the Shepherd may choose two other players, dead or alive, and ask the Narrator whether they have the same alignment.`,
            ],
        },
        details: [{
            title: { pt: `Se envenenado:`, fr: `Si empoisonné :`, en: `If poisoned:` },
            description: { pt: `Recebe a informação errada.`, fr: `Reçoit de fausses informations.`, en: `Receives incorrect information.` }
        }],
        objective: VILLAGER_OBJECTIVE,
        lore: [{ text: {
            pt: `Tem uma excelente visão: distingue um Aldeão de um Lobisomem tão bem como distingue as suas ovelhas dos lobos.`,
            fr: `Il a une excellente vue : il distingue un Villageois d’un Loup-garou aussi bien que ses moutons des loups.`,
            en: `He has great eyesight and can tell a Villager apart from a Werewolf just as well as he can tell his sheep apart from wolves.` } }],
        origin: { pt: [`Costureira`, BOCT], fr: [`Couturière`, BOCT], en: [`Seamstress`, BOCT] },
    },

    // v04 | Fox Tamer
    "v04": {
        name: { pt: "Domador da Raposa", fr: "Maître du Renard", en: "Fox Tamer" },
        mainDescription: {
            pt: [
                `<red>A cada noite</red>, o Domador da Raposa escolhe um jogador e o Narrador revela-lhe se entre ele e os 2 vizinhos há uma Criatura Malvada (👍) ou não (👎).`,
                `<red>A partir da segunda noite</red>, se os três forem Aldeões, a Raposa foge e o Domador da Raposa perde o seu poder.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, le Maître du Renard choisit un joueur et le Meneur lui révèle si ce joueur ou l'un de ses deux voisins est une Créature Maléfique (👍) ou non (👎).`,
                `<red>Dès la deuxième nuit</red>, si tous les trois sont des Villageois, le Renard fuit et le Maître du Renard perd son pouvoir.`,
            ],
            en: [
                `<red>Each night</red>, the Fox Tamer chooses a player, and the Narrator reveals whether that player or either of their two neighbors is an Evil Being (👍) or not (👎).`,
                `<red>Starting on the second night</red>, if all three are Villagers, the Fox runs away and the Fox Tamer loses his power.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Recebe a informação errada.`,
                    fr: `Reçoit de fausses informations.`,
                    en: `Receives incorrect information.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `O Domador da Raposa ainda não percebeu que nunca chegou a domr a raposa. Ela só volta porque as Criaturas Malvadas a encurralam sempre que tenta fugir.`,
                    fr: `Le Maître du Renard n'a pas compris qu'il n'a jamais vraiment apprivoisé le renard. Celui-ci ne revient que parce que les Créatures Maléfiques le coincent chaque fois qu'il essaie de s'enfuir.`,
                    en: `The Fox Tamer has not realised that he never really tamed the fox. It only returns because Evil Beings keep cornering it whenever it tries to flee.`
                },
            },
        ],
        origin: {
            pt: [`Raposa`, WOMH],
            fr: [`Renard`, WOMH],
            en: [`Fox`, WOMH]
        },
    },

    // v05 | Bunny Tamer
    "v05": {
        name: { pt: "Domador dos Coelhos", fr: "Maître des Lapins", en: "Bunny Tamer" },
        mainDescription: {
            pt: [
                `<red>A cada noite</red>, se o Domador dos Coelhos ou um dos seus vizinhos foi atacado pelos Lobisomens ou envenenado pela Bruxa Malvada, os coelhos assustam-se.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, si le Maître des Lapins ou l'un de ses voisins a été attaqué par les Loups-garous ou empoisonné par la Méchante Sorcière, les lapins prennent peur.`,
            ],
            en: [
                `<red>Each night</red>, if the Bunny Tamer or either neighbor was attacked by the Werewolves or poisoned by the Evil Witch, his bunnies become frightened.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Recebe a informação errada.`,
                    fr: `Reçoit de fausses informations.`,
                    en: `Receives incorrect information.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `«CALEM-SE! DEIXEM-ME DORMIR!» é o que os vizinhos costumam ouvir todas as noites da casa do Domador dos Coelhos. Ainda assim, não há dúvida de que gosta muito deles.`,
                    fr: `« TAISEZ-VOUS ! LAISSEZ-MOI DORMIR ! » Voilà ce que les voisins entendent chaque nuit chez le Maître des Lapins. Pourtant, personne ne doute de l'affection qu'il leur porte.`,
                    en: `“SHUT UP! JUST LET ME SLEEP!” is what the neighbours usually hear from the Bunny Tamer's home every night. Still, there is no doubt that he loves them dearly.`
                },
            },
        ],
        origin: {
            pt: [`Coelho Branco`, WOMH, WOTCT],
            fr: [`Lapin Blanc`, WOMH, WOTCT],
            en: [`White Rabbit`, WOMH, WOTCT]
        },
    },

    // v26 | Monkey Tamer
    "v26": {
        name: { pt: "Domador do Macaco", fr: "Maître du Singe", en: "Monkey Tamer" },
        mainDescription: {
            pt: [
                `<red>A cada noite</red>, o Domador do Macaco acorda e vê o personagem de um jogador à sua escolha. <red>A partir da segunda noite</red>, se a <red>personagem revelada for uma Criatura Malvada</red>, perde o seu poder.`
            ],
            fr: [
                `<red>Chaque nuit</red>, le Maître du Singe se réveille et voit le personnage d'un joueur de son choix. <red>Dès la deuxième nuit</red>, si le <red>personnage révélé est une Créature Maléfique</red>, il perd son pouvoir.`
            ],
            en: [
                `<red>Every night</red>, the Monkey Tamer wakes up and sees the character of a player of his choice. <red>From the second night</red>, if the <red>revealed character is an Evil Being</red>, he loses his power.`
            ]
        },
        details: [{
            title: { pt: `Se envenenado:`, fr: `Si empoisonné :`, en: `If poisoned:` },
            description: {
                pt: `Recebe a informação errada.`,
                fr: `Reçoit de fausses informations.`,
                en: `Receives incorrect information.`
            }
        }],
        objective: VILLAGER_OBJECTIVE,
        origin: {
            pt: [`Macaco Treinado`, WOMH,],
            fr: [`Singe Savant`, WOMH],
            en: [`Trained Monkey`, WOMH]
        },
    },

    // v06 | Puppeteer
    "v06": {
        name: { pt: "Marionetista", fr: "Marionnettiste", en: "Puppeteer" },
        mainDescription: {
            pt: [
                `O Marionetista faz de conta que é um Lobisomem.`, `<red>Acorda ao mesmo tempo que os Lobisomens</red> e vota com eles.`,
            ],
            fr: [
                `Le Marionnettiste fait semblant d’être un Loup-garou.`,
                `<red>Il se réveille en même temps que les Loups-garous</red> et vote avec eux.`,
            ],
            en: [
                `The Puppeteer pretends to be a Werewolf.`,
                `<red>He wakes up at the same time as the Werewolves</red> and votes with them.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Não acorda; será tocado pelo Narrador uma vez que a Bruxa Malvada adormeça.`,
                    fr: `Ne se réveille pas ; sera touché une fois que la Méchante Sorcière s’endorme.`,
                    en: `Does not wake up; the Narrator touches the Puppeteer after the Evil Witch goes back to sleep.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `O Marionetista tem sorte de os Lobisomens verem tão mal: não faz ideia de como conseguiu manter a farsa durante tanto tempo.`,
                    fr: `Le Marionnettiste a de la chance que les Loups-garous aient une si mauvaise vue : il ignore vraiment comment il a réussi à tenir aussi longtemps.`,
                    en: `The Puppeteer is lucky that Werewolves have terrible eyesight: he truly has no idea how he has managed to keep this up for so long.`
                },
            },
        ],
        origin: {
            pt: [`Marionetista`, WOMH],
            fr: [`Marionnettiste`, WOMH],
            en: [`Puppeteer`, WOMH]
        },
    },

    // m09 | Jester
    "m09": {
        name: { en: "Jester", pt: "Bobo", fr: "Bouffon" },
        mainDescription: {
            en: ["On the night following his execution, the Jester's ghost wakes up and kills one of the players who voted for his execution or the Accuser."],
            pt: ["Na noite seguinte à sua execução, o fantasma do Bobo acorda e mata um dos jogadores que votaram pela sua execução ou o Acusador."],
            fr: ["La nuit suivant son exécution, le fantôme du Bouffon se réveille et tue l'un des joueurs ayant voté pour son exécution ou l'Accusateur."]
        },
        details: [{
            title: { en: "If poisoned:", pt: "Se envenenado:", fr: "Si empoisonné :" },
            description: { en: "Kills another random player.", pt: "Mata outro jogador aleatório.", fr: "Tue un autre joueur au hasard." }
        }],
        objective: EVIL_BEING_OBJECTIVE,
        lore: [{ text: {
            en: "He always gets the last laugh, even when the joke is on him.",
            pt: "É sempre o último a rir, mesmo quando a piada é à sua custa.",
            fr: "Il rit toujours le dernier, même lorsque la plaisanterie est à ses dépens."
        } }],
        origin: { en: ["Jester", TOS], pt: ["Bufão", TOS], fr: ["Bouffon", TOS] },
    },

    // v32 | Vigilante
    "v32": {
        name: { en: "Vigilante", pt: "Justiceira", fr: "Justicière" },
        mainDescription: {
            en: ["If no one died during the night, the Vigilante wakes up and may assassinate a player."],
            pt: ["Se ninguém morreu durante a noite, a Justiceira acorda e pode assassinar um jogador."],
            fr: ["Si personne n'est mort durant la nuit, la Justicière se réveille et peut assassiner un joueur."]
        },
        details: [{
            title: { en: "If poisoned:", pt: "Se envenenada:", fr: "Si empoisonnée :" },
            description: { en: "Kills another random player.", pt: "Mata outro jogador aleatório.", fr: "Tue un autre joueur au hasard." }
        }],
        objective: VILLAGER_OBJECTIVE,
        origin: { en: ["Zombuul", BOCT], pt: ["Zombuul", BOCT], fr: ["Zombuul", BOCT] },
    },

    // v31 | Fraud
    "v31": {
        name: { pt: "Vigarista", fr: "Escroc", en: "Fraud" },
        mainDescription: {
            pt: [
                `<red>No início da segunda noite</red>, o Vigarista é apresentado aos Lobisomens como um dos seus Aliados.`,
                `O Vigarista <red>NÃO</red> ACORDA COM OS LOBISOMENS.`,
            ],
            fr: [
                `<red>Au début de la deuxième nuit</red>, l’Escroc est présenté aux Loups-garous comme l’un de leurs Alliés.`,
                `L’Escroc <red>NE</red> SE RÉVEILLE <red>PAS</red> AVEC LES LOUPS-GAROUS.`,
            ],
            en: [
                `<red>At the beginning of the second night</red>, the Fraud is presented to the Werewolves as one of their Allies.`,
                `The Fraud <red>DOES NOT</red> WAKE UP WITH THE WEREWOLVES.`,
            ],
        },
        details: [{
            title: { pt: `Se envenenado:`, fr: `Si empoisonné :`, en: `If poisoned:` },
            description: { pt: `O Narrador anuncia publicamente durante o Tribunal que há um Vigarista em jogo.`, fr: `Le Narrateur annonce publiquement au Tribunal qu’un Escroc est en jeu.`, en: `The Narrator publicly announces during the Tribunal that there is a Fraud in play.` }
        }],
        objective: VILLAGER_OBJECTIVE,
        lore: [{ text: {
            pt: `Nos tempos livres, pratica prestidigitação em festas de aniversário de crianças. São quase tão fáceis de enganar como os Lobisomens.`,
            fr: `Pendant son temps libre, il pratique la prestidigitation lors des fêtes d’anniversaire des enfants. Ils sont presque aussi faciles à tromper que les Loups-garous.`,
            en: `In his free time, he practises prestidigitation at children’s birthday parties. They’re about as easy to trick as Werewolves.` } }],
        origin: { pt: [`Mágico`, BOCT], fr: [`Magicien`, BOCT], en: [`Magician`, BOCT] },
    },

    // v07 | Rusted Knight
    "v07": {
        name: { pt: "Cavaleiro Enferrujado", fr: "Chevalier Rouillé", en: "Rusted Knight" },
        mainDescription: {
            pt: [
                `<red>Quando o Cavaleiro Enferrujado morre</red>, o Lobisomem mais próximo é assassinado <red>durante o próximo dia</red>. O assassinato é anunciado no início do Tribunal.`,
            ],
            fr: [
                `<red>Une fois le Chevalier Rouillé mort</red>, le Loup-garou le plus proche est assassiné durant la journée suivante. L'assassinat est annoncé au début du Tribunal.`,
            ],
            en: [
                `<red>When the Rusted Knight dies</red>, the nearest Werewolf is assassinated <red>during the following day</red>. The assassination is announced at the start of the Tribunal.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado quando morto:`,
                    fr: `Si empoisonné quand il meurt :`,
                    en: `If poisoned when killed:`
                },
                description: {
                    pt: `Assassina o jogador errado.`,
                    fr: `Assassine le mauvais joueur.`,
                    en: `Assassinates the wrong player.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Uma pequena ressalva: este jogo passa-se antes da invenção da vacina contra o tétano.`,
                    fr: `Petite précision : ce jeu se déroule avant l'invention du vaccin contre le tétanos.`,
                    en: `A small disclaimer: this game takes place before the invention of the tetanus vaccine.`
                },
            },
        ],
        origin: {
            pt: [`Cavaleiro da Espada Enferrujada`, WOMH],
            fr: [`Chevalier à l’Épée Rouillée`, WOMH],
            en: [`Rusty Sword Knight`, WOMH]
        },
    },

    // v08 | Hunter
    "v08": {
        name: { pt: "Caçador", fr: "Chasseur", en: "Hunter" },
        mainDescription: {
            pt: [
                `<red>Uma vez morto</red>, o Caçador será acordado na próxima noite para escolher <red>um</red> jogador que deverá assassinar.`,
                `<red>Se o Capuchinho Vermelho foi executado</red>, será acordado na próxima noite para escolher <red>um</red> jogador que deverá ser assassinado (Poderá na mesma usar o seu poder quando morrer).`,
            ],
            fr: [
                `<red>Une fois mort</red>, le Chasseur se réveille la nuit suivante et choisit <red>un</red> joueur à assassiner.`,
                `<red>Si le Petit Chaperon Rouge est exécuté</red>, il sera réveillé la nuit suivante et choisira <red>un</red> joueur à assassiner. Il pourra toujours assassiner un joueur lorsqu'il mourra.`,
            ],
            en: [
                `<red>After dying</red>, the Hunter wakes up the following night and chooses <red>one</red> player to assassinate.`,
                `<red>If Little Red Riding Hood was executed</red>, he wakes up the following night and chooses <red>one</red> player to assassinate. The Hunter may still use his normal death power later.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado no momento da morte:`,
                    fr: `Si empoisonné quand il meurt :`,
                    en: `If poisoned at the time of death:`
                },
                description: {
                    pt: `Assassina o jogador errado.`,
                    fr: `Assassine le mauvais joueur.`,
                    en: `Assassinates the wrong player.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Há quem suspeite que o Caçador é o responsável pelos lobos mortos que por vezes aparecem junto ao rio da aldeia, com a barriga cheia de pedras.`,
                    fr: `On soupçonne le Chasseur d'être responsable des loups morts que l'on retrouve parfois près de la rivière du village, le ventre rempli de pierres.`,
                    en: `People suspect that the Hunter is behind the dead wolves occasionally found by the village river, their bellies stuffed with rocks.`
                },
                explanation: {
                    pt: `Referência ao conto de fadas "O Capuchinho Vermelho", que inspirou o novo poder do Lobisomem Mau e a personagem original "Capuchinho Vermelho".`,
                    fr: `Référence au conte de fées "Le Petit Chaperon Rouge", qui a inspiré le nouveau pouvoir du Méchant Loup-garou et le personnage original "Petit Chaperon Rouge".`,
                    en: `Reference to the fairy tale "Little Red Riding Hood," which inspired the new ability of the Big Bad Werewolf and the original character Little Red Riding Hood.`
                }
            },
        ],
        origin: {
            pt: [`Caçador`, WOMH],
            fr: [`Chasseur`, WOMH],
            en: [`Hunter`, WOMH]
        },
    },

    // v08b | Little Red Riding Hood
    "v08b": {
        name: { pt: "Capuchinho Vermelho", fr: "Petit Chaperon Rouge", en: "Little Red Riding Hood" },
        mainDescription: {
            pt: [
                `O Capuchinho Vermelho é imune aos <red>assassinatos dos Lobisomens</red> enquanto o <red>Caçador estiver vivo</red>.`,
                `Se for <red>executada enquanto o Caçador estiver vivo</red>, o Caçador pode assassinar alguém na próxima noite.`,
            ],
            fr: [
                `Le Petit Chaperon Rouge est immunisé contre les <red>assassinats des Loups-garous</red> tant que le Chasseur est en vie.`,
                `Si elle est <red>exécutée pendant que le Chasseur est vivant</red>, le Chasseur peut assassiner quelqu’un la nuit suivante.`,
            ],
            en: [
                `Little Red Riding Hood is immune to <red>Werewolf assassinations</red> while the <red>Hunter is alive</red>.`,
                `If she is <red>executed while the Hunter is alive</red>, the Hunter may assassinate someone the following night.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenada:`,
                    fr: `Si empoisonnée :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Perde a imunidade essa noite.`,
                    fr: `Perd son immunité cette nuit-là.`,
                    en: `Loses immunity for that night.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Como se lidar com uma avó loba não fosse suficiente, agora há avós Lobisomens com que se preocupar. Pelo menos o Caçador continua por perto.`,
                    fr: `Comme si une grand-mère louve ne suffisait pas, il faut maintenant se méfier des grands-mères Loups-garous. Au moins, le Chasseur est toujours là.`,
                    en: `As if dealing with a wolf grandmother were not bad enough, now there are Werewolf grandmothers to worry about. At least the Hunter is still around.`
                },
                explanation: {
                    pt: `Referência ao conto de fadas "O Capuchinho Vermelho", que inspirou o novo poder do Lobisomem Mau e a personagem original "Capuchinho Vermelho".`,
                    fr: `Référence au conte de fées "Le Petit Chaperon Rouge", qui a inspiré le nouveau pouvoir du Méchant Loup-garou et le personnage original "Petit Chaperon Rouge".`,
                    en: `Reference to the fairy tale "Little Red Riding Hood," which inspired the new ability of the Big Bad Werewolf and the original character Little Red Riding Hood.`
                }
            },
        ],
        origin: WOTCT,
    },

    // v09 | Captain
    "v09": {
        name: { pt: "Capitão", fr: "Capitaine", en: "Captain" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, o Capitão escolhe um jogador que será um Soldado durante essa noite e dia. O Soldado será tocado pelo Narrador.`,
                `Se o Soldado morrer, poderá assassinar alguém na noite seguinte.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, le Capitaine choisit un Soldat pour une nuit et un jour. Le Meneur touche le Soldat.`,
                `Si le Soldat meurt, il pourra assassiner quelqu’un la nuit suivante.`,
            ],
            en: [
                `<red>Each night</red>, the Captain chooses a player who will be a Soldier for that night and the following day. The Narrator touches the Soldier.`,
                `If the Soldier dies, he may assassinate someone the following night.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `O poder afeta o jogador errado.`,
                    fr: `Le pouvoir affecte le mauvais joueur.`,
                    en: `The power affects the wrong player.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `É evidente que o Chefe da Aldeia não estava à espera de Lobisomens quando reduziu o serviço militar obrigatório a um único dia.`,
                    fr: `Visiblement, l'Ancien du Village ne s'attendait pas aux Loups-garous lorsqu'il a réduit le service militaire obligatoire à une seule journée.`,
                    en: `Clearly, the Village Elder was not expecting Werewolves when he reduced compulsory military service to a single day.`
                },
            },
        ],
        origin: {
            pt: [`Capitão`, WOMH, WOTCT],
            fr: [`Capitaine`, WOMH, WOTCT],
            en: [`Captain`, WOMH, WOTCT]
        },
    },

    // v27 | Colossus
    "v27": {
        name: { pt: "Colosso", fr: "Colosse", en: "Colossus" },
        mainDescription: {
            pt: [
                `<red>Se o Colosso for assassinado pelos Lobisomens</red>, acorda e assassina <red>um</red> jogador que agiu essa noite.`,
            ],
            fr: [
                `<red>Si le Colosse est assassiné par les Loups-garous</red>, il se réveille et assassine <red>un</red> joueur qui a agi cette nuit.`,
            ],
            en: [
                `<red>If the Colossus is assassinated by the Werewolves</red>, he wakes up and assassinates <red>one</red> player who has acted that night.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Assassina o jogador errado.`,
                    fr: `Assassine le mauvais joueur.`,
                    en: `Assassinates the wrong player.`
                }
            },
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            { text: {
                pt: `É um lutador experiente que queria levar uma reforma tranquila. Infelizmente, parece que ainda não acabou de atirar adversários ao chão.`,
                fr: `C’est un lutteur chevronné qui rêvait d’une retraite paisible. Hélas, il semble ne pas en avoir fini avec les prises de corps sur ses adversaires.`,
                en: `He's a seasoned wrestler who wanted to leave a peaceful retired life. Alas, it seems he is not done body slamming adversaries.`
            } },
        ],
        origin: {
            pt: [`Colosso`, WOMH],
            fr: [`Colosse`, WOMH],
            en: [`Colossus`, WOMH]
        },
    },

    // v10 | Paranoid
    "v10": {
        name: { pt: "Paranoico", fr: "Paranoïaque", en: "Paranoid" },
        mainDescription: {
            pt: [
                `<red>Duas vezes</red> no jogo, <red>durante o dia</red>, o Paranoico pode dizer <red>discretamente</red> ao Narrador para <red>assassinar</red> uma pessoa cuja morte será anunciada no início do Tribunal.`,
            ],
            fr: [
                `<red>Deux fois</red> dans le jeu, <red>pendant le jour</red>, le Paranoïaque peut dire <red>discrètement</red> au Meneur un joueur qu’il veut <red>assassiner</red>, sa mort sera annoncée au Tribunal.`,
            ],
            en: [
                `<red>Twice</red> per game, <red>during the day</red>, the Paranoid may <red>discreetly</red> tell the Narrator to <red>assassinate</red> a player. The assassination is announced at the start of the Tribunal.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Assassina o jogador errado.`,
                    fr: `Assassine le mauvais joueur.`,
                    en: `Assassinates the wrong player.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Como o faz? Intervenção divina, talvez, ou um machado? A aldeia sabe apenas que, por vezes, pessoas que estavam vivas há poucos minutos aparecem como Fantasmas nos degraus do Tribunal.`,
                    fr: `Comment s'y prend-il ? Une intervention divine, peut-être, ou une hache ? Le village sait seulement que des gens encore vivants quelques minutes auparavant apparaissent parfois comme Fantômes sur les marches du Tribunal.`,
                    en: `How does he do it? Divine intervention, perhaps, or an axe? All the village knows is that people who were alive only minutes ago sometimes appear as Ghosts on the courthouse steps.`
                },
            },
        ],
        origin: {
            pt: [`Sectário Abominável`, WOMH, WOTCT],
            fr: [`Abominable Sectaire`, WOMH, WOTCT],
            en: [`Aboninable Sectary`, WOMH, WOTCT]
        },
    },

    // v11 | Village Elder
    "v11": {
        name: { pt: "Chefe da Aldeia", fr: "Ancien du Village", en: "Village Elder" },
        mainDescription: {
            pt: [
                `<red>A cada noite</red>, o Chefe da Aldeia escolhe um jogador que terá automaticamente 2 votos a mais contra ele se for a Tribunal nesse dia.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, l'Ancien du Village choisit un joueur qui aura automatiquement deux votes contre lui s’il est accusé au Tribunal du jour suivant.`,
            ],
            en: [
                `<red>Each night</red>, the Village Elder chooses a player who automatically receives 2 additional votes against them if brought to the Tribunal that day.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Os votos do jogador escolhido contam a dobrar.`,
                    fr: `Les votes du joueur choisi seront doublés.`,
                    en: `The chosen player’s votes count double.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            { text: {
                pt: `É impressionante como é fácil manipular uma votação quando se está no poder.`,
                fr: `Il est étonnant de voir à quel point il est facile de truquer un vote quand on détient le pouvoir.`,
                en: `It's amazing how easy it is for someone in power to rig the votes.`
            } },
        ],
        origin: {
            pt: [`Ancião`, WOMH, `Corvo`, WOMH],
            fr: [`Ancien`, WOMH, `Corbeau`, WOMH],
            en: [`Elder`, WOMH, `Raven`, WOMH]
        },
    },

    // v12 | Gypsy
    "v12": {
        name: { pt: "Cigana", fr: "Gitane", en: "Gypsy" },
        mainDescription: {
            pt: [
                `<red>A cada noite</red>, a Cigana escolhe um jogador e o Narrador revela-lhe se esse jogador ou um dos seus 2 vizinhos está envenenado.`,
                `Se for o caso, ela será avisada (👍/👎), esse jogador perde o veneno e a Cigana fica envenenada.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, la Gitane choisit un joueur et le Meneur lui révèle si ce joueur ou l'un de ses 2 voisins est empoisonné.`,
                `Si c’est le cas, elle sera avertie (👍/👎), le joueur perd le poison et la Gitane devient empoisonnée.`,
            ],
            en: [
                `<red>Each night</red>, the Gypsy chooses a player, and the Narrator reveals whether that player or either of their two neighbors is poisoned.`,
                `If so, the Gypsy is notified (👍/👎), that player loses the poison, and the Gypsy becomes poisoned.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenada:`,
                    fr: `Si empoisonnée :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `O voto dela conta a dobrar.`,
                    fr: `Son vote compte double.`,
                    en: `The Gypsy’s vote counts double.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            { text: {
                pt: `Intrusa curiosa, a Cigana tem o hábito de beber as bebidas dos outros aldeões. A propósito, descobriu que o veneno aumenta a sua influência.`,
                fr: `Intruse curieuse, la Gitane a l’habitude de boire les boissons des autres villageois. D’ailleurs, elle a découvert que le poison renforçait son influence.`,
                en: `A curious tresspasser, the Gypsy has a habit of drinking other townsfolk's beverages. On a related note, she discovered poison heightens her influence.`
            } },
        ],
        origin: {
            pt: [`Cigana`, WOMH, WOTCT],
            fr: [`Gitane`, WOMH, WOTCT],
            en: [`Gypsy`, WOMH, WOTCT]
        },
    },

    // v13 | Judge
    "v13": {
        name: { pt: "Juiz", fr: "Juge", en: "Judge" },
        mainDescription: {
            pt: [
                `<red>Duas vezes durante todo o jogo</red>, o Juiz pode-se revelar e anular uma execução durante o Tribunal.`,
                `Só pode usar este poder uma vez por dia.`,
                `<red>Se assassinado</red>, o Fantasma <red>pode continuar a votar</red> e o seu voto conta o dobro.`,
            ],
            fr: [
                `<red>Deux fois dans toute la partie</red>, le Juge peut se révéler et annuler une exécution au Tribunal.`,
                `Il ne peut utiliser ce pouvoir qu'une fois par jour.`,
                `<red>Si assassiné</red>, son Fantôme <red>peut continuer à voter</red> et son vote sera doublé.`,
            ],
            en: [
                `<red>Twice during the entire game</red>, the Judge may reveal himself and cancel an execution during the Tribunal.`,
                `This power may only be used once per day.`,
                `<red>If assassinated</red>, the Ghost <red>may continue voting</red>, and his vote counts double.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `A anulação não tem efeito.`,
                    fr: `L’annulation n’aura aucun effet.`,
                    en: `The cancellation has no effect.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Esforça-se por manter a calma durante os julgamentos. Mas, às vezes, o processo torna-se tão absurdo que tem de intervir, nem que seja só para acabar com o barulho.`,
                    fr: `Il s'efforce de rester calme pendant les procès. Mais les débats deviennent parfois si absurdes qu'il doit intervenir, ne serait-ce que pour faire cesser le bruit.`,
                    en: `He tries hard to remain calm during trials. Sometimes, though, the proceedings become such nonsense that he simply has to intervene, if only to stop the noise.`
                },
            },
        ],
        origin: {
            pt: [`Juiz Gago`, WOMH, WOTCT],
            fr: [`Juge Bègue`, WOMH, WOTCT],
            en: [`Stuttering Judge`, WOMH, WOTCT]
        },
    },

    // v14 | Accuser
    "v14": {
        name: { pt: "Acusador", fr: "Accusateur", en: "Accuser" },
        mainDescription: {
            pt: [
                `<red>Duas vezes durante todo o jogo</red>, o Acusador pode-se revelar e forçar uma execução durante o Tribunal.`,
                `Só pode usar o poder uma vez por dia.`,
            ],
            fr: [
                `<red>Deux fois dans tout le jeu</red>, l'Accusateur peut se révéler et forcer une exécution au Tribunal.`,
                `Il ne peut utiliser ce pouvoir qu'une fois par jour.`,
            ],
            en: [
                `<red>Twice during the entire game</red>, the Accuser may reveal himself and force an execution during the Tribunal.`,
                `This power may only be used once per day.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `A execução não tem efeito.`,
                    fr: `L’exécution n’aura aucun effet.`,
                    en: `The execution has no effect.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            { text: {
                pt: `O Acusador teve de atirar as culpas para outra pessoa quando reparou nos olhares desconfiados que lhe lançavam no tribunal.`,
                fr: `L’Accusateur a dû rejeter la faute sur quelqu’un d’autre lorsqu’il a remarqué les regards soupçonneux qu’on lui lançait au tribunal.`,
                en: `The Accuser just had to throw the blame on someone else when he saw people eyeing him suspiciously in the courthouse.`
            } },
        ],
        origin: {
            pt: [`Bode Expiatório`, WOMH, WOTCT],
            fr: [`Bouc émissaire`, WOMH, WOTCT],
            en: [`Scapegoat`, WOMH, WOTCT]
        },
    },

    // v15 | Pyromaniac
    "v15": {
        name: { pt: "Piromaníaco", fr: "Pyromane", en: "Pyromaniac" },
        mainDescription: {
            pt: [
                `Quando um jogador é chamado ao Tribunal, mas <red>não é executado</red>, o Piromaníaco <red>pode escolher</red> na <red>noite seguinte</red> incendiar a casa desse jogador (👍/👎).`,
                `Se esse jogador for um Lobisomem, o Piromaníaco assassina-o; caso contrário, o jogador perde os seus poderes permanentemente.`,
            ],
            fr: [
                `Quand un joueur est accusé au Tribunal, mais <red>n’est pas exécuté</red>, le Pyromane <red>peut choisir</red> la <red>nuit suivante</red> d'incendier la maison de ce joueur (👍/👎).`,
                `Si ce joueur est un Loup-garou, le Pyromane l'assassine ; sinon, le joueur perd définitivement ses pouvoirs.`,
            ],
            en: [
                `When a player is brought to the Tribunal but <red>is not executed</red>, the Pyromaniac <red>may choose</red> on the <red>following night</red> to set that player's house on fire (👍/👎).`,
                `If that player is a Werewolf, the Pyromaniac assassinates the player; otherwise, the player permanently loses all powers.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado :`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Incendiará a casa errada.`,
                    fr: `Il incendie la mauvaise maison.`,
                    en: `Sets the wrong house on fire.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `A terapia tem feito maravilhas pelas tendências assassinas do Piromaníaco. Hoje em dia, limita-se a incendiar casas.`,
                    fr: `La thérapie a beaucoup aidé le Pyromane à maîtriser ses tendances meurtrières. Désormais, il se contente de mettre le feu.`,
                    en: `Therapy has done wonders for the Pyromaniac's murderous tendencies. These days, he limits himself to arson.`
                },
                explanation: {
                    pt: `No jogo original, o Piromaníaco podia escolher um momento para assassinar todos os jogadores que tinha selecionado.`,
                    fr: `Dans le jeu original, le Pyromane pouvait choisir un moment pour assassiner tous les joueurs qu'il avait choisis.`,
                    en: `In the original game, the Pyromaniac could choose a moment to assassinate every player he had chosen.`
                }
            },
        ],
        origin: {
            pt: [`Piromaníaco`, WOMH, WOTCT],
            fr: [`Pyromane`, WOMH, WOTCT],
            en: [`Pyromaniac`, WOMH, WOTCT]
        },
    },

    // v16 | Sleepwalker
    "v16": {
        name: { pt: "Sonâmbulo", fr: "Somnambule", en: "Sleepwalker" },
        mainDescription: {
            pt: [
                `<red>Cada início de noite</red>, o Sonâmbulo escolhe um jogador para visitar.`,
                `Esse jogador será tocado e não será chamado essa noite.`,
                `Se esse jogador for chamado na mesma (por ex. Lobisomens), não acorda.`,
            ],
            fr: [
                `<red>Au début de chaque nuit</red>, le Somnambule choisit un joueur qu’il visitera.`,
                `Ce joueur sera touché et ne sera pas appelé cette nuit-là.`,
                `Si ce joueur est tout de même appelé (par ex. Loup-garou), il ne se réveille pas.`,
            ],
            en: [
                `<red>At the start of each night</red>, the Sleepwalker chooses a player to visit.`,
                `That player is touched and will not be called during the night.`,
                `If that player is called anyway, for example with the Werewolves, they do not wake up.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado na noite passada:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned the previous night:`
                },
                description: {
                    pt: `Vai dormir na casa do jogador errado.`,
                    fr: `Va dormir chez le mauvais joueur.`,
                    en: `Sleeps at the wrong player’s house.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Quase todos têm a certeza de que está a dormir quando invade as suas casas. Ainda assim, desconfiam o suficiente para não fazerem nada enquanto ele lá está.`,
                    fr: `La plupart des gens sont presque certains qu'il dort lorsqu'il fait irruption chez eux. Ils restent pourtant assez méfiants pour ne rien faire tant qu'il est là.`,
                    en: `Most people are fairly sure that he is asleep when he barges into their homes. They are still suspicious enough to avoid doing anything while he is there.`
                },
            },
        ],
        origin: {
            pt: [`Notívago`, WOMH],
            fr: [`Noctambule`, WOMH],
            en: [`Night Owl`, WOMH]
        },
    },

    // v17 | Saviour
    "v17": {
        name: { pt: "Salvador", fr: "Sauveur", en: "Saviour" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, o Salvador escolhe um jogador que será imune <red>durante essa noite</red>.`,
                `Também se pode escolher a si próprio.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, le Sauveur choisit un joueur qui sera immunisé <red>pendant cette nuit</red>.`,
                `Il peut aussi se choisir soi-même.`,
            ],
            en: [
                `<red>Each night</red>, the Saviour chooses a player who will be immune <red>during that night</red>.`,
                `He may also choose himself.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Dá imunidade ao jogador errado.`,
                    fr: `Donne immunité au mauvais joueur.`,
                    en: `Grants immunity to the wrong player.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Paz, amor e imortalidade.`,
                    fr: `Paix, amour et immortalité.`,
                    en: `Peace, love and immortality.`
                },
            },
        ],
        origin: {
            pt: [`Salvador`, WOMH],
            fr: [`Salvateur`, WOMH],
            en: [`Protector`, WOMH]
        },
    },

    // v18 | Angel
    "v18": {
        name: { pt: "Anjo", fr: "Ange", en: "Angel" },
        mainDescription: {
            pt: [
                `O Anjo pode ressuscitar <red>dois</red> Fantasmas <red>durante todo o jogo</red>.`,
                `Se o Fantasma tinha um poder com usos limitados, recupera todos os usos quando ressuscitado.`,
                `(Pode pedir discretamente a qualquer momento ao Narrador; o jogador ressuscitará na próxima noite)`,
            ],
            fr: [
                `L'Ange peut ressusciter <red>deux</red> Fantômes <red>durant tout le jeu</red>.`,
                `Si le Fantôme avait un pouvoir avec des utilisations limitées, il les récupère.`,
                `(Il peut demander discrètement d’utiliser son pouvoir à tout moment au Meneur ; le Fantôme sera ressuscité la nuit suivante.)`,
            ],
            en: [
                `The Angel may resurrect <red>two</red> Ghosts <red>during the entire game</red>.`,
                `If the Ghost had a limited-use power, all uses are restored upon resurrection.`,
                `(The Angel may discreetly ask the Narrator at any time; the player is resurrected the following night.)`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Ressuscita o jogador errado.`,
                    fr: `Ressuscite le mauvais joueur.`,
                    en: `Resurrects the wrong player.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            { text: {
                pt: `De alguma forma, ficou preso aqui em baixo.`,
                fr: `D’une manière ou d’une autre, il s’est retrouvé coincé ici-bas.`,
                en: `Somehow, he got stuck down here.`
            } },
        ],
        origin: {
            pt: [`Anjo`, WOMH],
            fr: [`Ange`, WOMH],
            en: [`Angel`, WOMH]
        },
    },

    // v19 | Prophet
    "v19": {
        name: { pt: "Profeta", fr: "Prophète", en: "Prophet" },
        mainDescription: {
            pt: [
                `<red>Cada fim de noite</red>, o Profeta aponta para um jogador que acha que morreu durante essa noite.`,
                `Se a profecia estiver certa (👍), esse jogador será tocado e guardará os seus poderes enquanto Fantasma durante o próximo dia e noite.`,
                `Se era um personagem com um poder com usos limitados, pode usar o poder de qualquer maneira.`,
            ],
            fr: [
                `<red>À la fin de chaque nuit</red>, le Prophète montre un joueur qu’il croit avoir été tué durant cette nuit.`,
                `Si sa prophétie est correcte (👍), le joueur sera touché et pourra utiliser son pouvoir en tant que Fantôme durant le jour et la nuit suivants.`,
                `Cela inclut notamment les rôles à pouvoirs limités.`,
            ],
            en: [
                `<red>At the end of each night</red>, the Prophet points at a player believed to have died during that night.`,
                `If the prophecy is correct (👍), that player is touched and keeps their powers as a Ghost during the following day and night.`,
                `This also applies to characters with limited-use powers.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `A profecia está errada de qualquer maneira.`,
                    fr: `La prophétie sera de toute façon fausse.`,
                    en: `The prophecy is always incorrect.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Se inventares profecias suficientes, mais cedo ou mais tarde uma delas há de tornar-se verdade.`,
                    fr: `À force d'inventer des prophéties, il y en aura bien une qui finira par se réaliser.`,
                    en: `If you invent enough prophecies, sooner or later one of them is bound to come true.`
                },
            },
        ],
        origin: {
            pt: [`Astrónomo`, WOMH, WOTCT],
            fr: [`Astronome`, WOMH, WOTCT],
            en: [`Astronomer`, WOMH, WOTCT]
        },
    },

    // v33 | Butler
    "v33": {
        name: { pt: `Mordomo`, fr: `Majordome`, en: `Butler` },
        mainDescription: {
            pt: [
                `Todas as noites, o Mordomo acorda juntamente com o segundo Aldeão para ajudar o seu mestre a tomar uma decisão. Os Viajantes são ignorados. Se o seu mestre estiver envenenado, o seu poder não é afetado.`,
            ],
            fr: [
                `Chaque nuit, le Majordome se réveille aux côtés du deuxième Villageois pour aider son maître à prendre sa décision. Les Voyageurs sont ignorés. Si son maître est empoisonné, son pouvoir n'est pas affecté.`,
            ],
            en: [
                `Every night, the Butler wakes up alongside the second Villager to assist his master with their decision. Travellers are ignored. If his master is poisoned, their power is not compromised.`,
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `O seu mestre age como se estivesse envenenado.`,
                    fr: `Son maître agit comme s'il était empoisonné.`,
                    en: `His master acts as if poisoned.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Ele e a Criada seguiram caminhos diferentes e começaram a trabalhar por conta própria quando a mortalidade começou a aumentar.`,
                    fr: `La Domestique et lui ont pris des chemins différents et ont commencé a travailler à leur compte lorsque le taux de mortalité a commencé a augmenter.`,
                    en: `He and the Housemaid parted ways and went freelance after the death rates started rising.`
                },
            },
        ],
        origin: WOTCT,
    },

    // v20 | Housemaid
    "v20": {
        name: { pt: "Empregada", fr: "Domestique", en: "Housemaid" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, são reveladas à Empregada as distâncias a todos os jogadores envenenados.`,
                `(Ex.: 3 = a terceira pessoa à esquerda ou à direita).`,
            ],
            fr: [
                `<red>Chaque nuit</red>, le Meneur révèle à la Domestique les distances qui la séparent de tous les joueurs empoisonnés.`,
                `(Ex. : 3 = la troisième personne à droite ou à gauche).`,
            ],
            en: [
                `<red>Each night</red>, the Housemaid learns the distances to all poisoned players.`,
                `(Example: 3 means the third player to the left or right.)`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenada:`,
                    fr: `Si empoisonnée :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Recebe a informação errada.`,
                    fr: `Reçoit de fausses informations.`,
                    en: `Receives incorrect information.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Ficar acordada até tarde a limpar permite-lhe vislumbrar a casa que a Bruxa Malvada visita. Infelizmente, apesar do seu excelente sentido de distância, não distingue a esquerda da direita.`,
                    fr: `Comme elle veille tard pour faire le ménage, elle aperçoit la maison que visite la Méchante Sorcière. Malheureusement, malgré son excellent sens des distances, elle ne distingue pas sa gauche de sa droite.`,
                    en: `Staying up late to clean gives her a glimpse of the house the Evil Witch visits. Unfortunately, despite her excellent sense of distance, she cannot tell left from right.`
                },
            },
        ],
        origin: {
            pt: [`Criada Devota`, WOMH, WOTCT],
            fr: [`Servante dévouée`, WOMH, WOTCT],
            en: [`Devout Servant`, WOMH, WOTCT]
        },
    },

    // v21 | Lamplighter
    "v21": {
        name: { pt: "Faroleiro", fr: "Falotier", en: "Lamplighter" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, é mostrado ao Faroleiro um personagem em jogo com um poder com usos limitados e é-lhe revelado quantos usos esse personagem ainda tem.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, le Falotier voit un rôle en jeu dont le pouvoir a des utilisations limitées et apprend combien d’utilisations il lui reste.`,
            ],
            en: [
                `<red>Each night</red>, the Lamplighter is shown a character in play with a limited-use power and learns how many uses that character has left.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Recebe a informação errada.`,
                    fr: `Reçoit de fausses informations.`,
                    en: `Receives incorrect information.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `O Faroleiro mantém-se reservado enquanto percorre Freeborough durante a noite. De vez em quando, espreita por uma janela, por puro acidente, e repara no que os outros trabalhadores andam a fazer.`,
                    fr: `Le Falotier reste discret tandis qu'il arpente Freeborough toute la nuit. Il lui arrive de jeter un œil par une fenêtre, par pur accident, et de remarquer ce que font les autres travailleurs.`,
                    en: `The Lamplighter keeps to himself as he walks around Freeborough all night. Occasionally, he peeks through a window, purely by accident, and notices what the other workers are up to.`
                },
            },
        ],
        origin: WOTCT,
    },

    // v29 | Private Investigator
    "v29": {
        name: { pt: "Detetive Privado", fr: "Détective Privé", en: "Private Investigator" },
        mainDescription: {
            pt: [`<red>A cada noite</red>, o Detetive Privado escolhe três jogadores vizinhos e descobre quantos deles agiram nessa noite.`],
            fr: [`<red>Chaque nuit</red>, le Détective Privé choisit trois joueurs voisins et apprend combien d'entre eux ont agi cette nuit-là.`],
            en: [`<red>Each night</red>, the Private Investigator selects three neighboring players and learns how many of them acted that night.`]
        },
        details: [{
            title: {
                pt: `Se envenenado:`,
                fr: `Si empoisonné :`,
                en: `If poisoned:` },
            description: {
                pt: `Recebe a informação errada.`,
                fr: `Reçoit de fausses informations.`,
                en: `Receives incorrect information.` }
        }],
        objective: VILLAGER_OBJECTIVE,
        lore: [{ text: {
                pt: `Foi contratado pelo Ancião da Aldeia para encontrar quem foge aos impostos.`,
                fr: `Il a été engagé par l’Ancien du Village pour retrouver les fraudeurs fiscaux.`,
                en: `He was hired by the Village Elder to locate tax evaders.`
            } }],
        origin: {
            pt: [`Criada`, BOCT],
            fr: [`Femme de Chambre`, BOCT],
            en: [`Chambermaid`, BOCT]
        },
    },

    // v22 | Boy
    "v22": {
        name: { pt: "Pedro", fr: "Enfant", en: "Boy" },
        mainDescription: {
            pt: [
                `Cada vez que o Pedro leva um jogador a Tribunal, é-lhe revelado na <red>noite seguinte</red> se esse jogador era um Lobisomem ou não.`,
                `<red>Nunca pode levar o mesmo jogador a Tribunal duas vezes</red>.`,
            ],
            fr: [
                `Chaque fois que l'Enfant accuse quelqu’un au Tribunal, il lui sera révélé la <red>nuit suivante</red> si ce joueur était un Loup-garou ou pas.`,
                `<red>Ne peut jamais amener le même joueur au Tribunal deux fois</red>.`,
            ],
            en: [
                `Whenever the Boy brings a player to the Tribunal, the <red>following night</red> reveals whether that player was a Werewolf.`,
                `<red>He may never bring the same player to the Tribunal twice</red>.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Recebe a informação errada.`,
                    fr: `Reçoit de fausses informations.`,
                    en: `Receives incorrect information.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Se ao menos a aldeia tivesse acreditado nele da primeira vez que gritou "lobo".`,
                    fr: `Si seulement le village l'avait cru la première fois qu'il a crié au loup.`,
                    en: `If only the village had believed him the first time he cried wolf.`
                },
                explanation: {
                    pt: `Referência ao conto de fadas "O Pedro e o Lobo", que inspirou este personagem original.`,
                    fr: `Référence au conte de fées "Le Garçon qui criait au loup", qui a inspiré ce rôle original.`,
                    en: `Reference to the fairy tale "The Boy Who Cried Wolf," which inspired this original character.`
                }
            },
        ],
        origin: WOTCT,
    },

    // v23 | Spider Tamer
    "v23": {
        name: { pt: "Domador da Aranha", fr: "Maître de l'Araignée", en: "Spider Tamer" },
        mainDescription: {
            pt: [
                `<red>Na primeira noite</red>, o Domador da Aranha escolhe um jogador no qual tece uma teia de aranha.`,
                `<red>Cada noite depois da primeira</red>, o Domador da Aranha será mostrado as cartas que durante a noite apontaram o jogador com a teia.`,
                `<red>Na noite seguinte à morte do jogador com a teia de aranha</red>, o Domador da Aranha é acordado para escolher um novo.`,
                `<red>Uma vez</red> no jogo, <red>durante o dia</red>, pode dizer <red>discretamente</red> ao Narrador para mudar o jogador com a teia antes da morte dele.`,
            ],
            fr: [
                `<red>La première nuit</red>, le Maître de l'Araignée choisit un joueur chez qui il fera une toile d’araignée.`,
                `<red>Chaque nuit après la première</red>, le Meneur révèle au Maître de l'Araignée chaque carte qui a pointé le joueur avec la toile cette nuit-là.`,
                `<red>La nuit suivant la mort du joueur avec la toile d'araignée</red>, le Maître de l'Araignée est réveillé et en choisit un nouveau.`,
                `<red>Une fois</red> dans le jeu, <red>pendant le jour</red>, il peut dire <red>discrètement</red> au Meneur s’il souhaite changer le joueur avec la toile avant la mort de celui-ci.`,
            ],
            en: [
                `<red>On the first night</red>, the Spider Tamer chooses a player on whom to weave a spiderweb.`,
                `<red>Each night after the first</red>, the Narrator shows the Spider Tamer every card that pointed at the webbed player during that night.`,
                `<red>On the night after the webbed player dies</red>, he wakes up and chooses a new player.`,
                `<red>Once</red> per game, <red>during the day</red>, he may <red>discreetly</red> ask the Narrator to move the web before the webbed player dies.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Vê o mesmo número de cartas, mas de personagens erradas que consegue detetar.`,
                    fr: `Voit autant de cartes, mais de faux personnages qu’il peut détecter.`,
                    en: `Sees the same number of cards, but incorrect characters he can perceive.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Na verdade, é um encantador de mosquitos e usa-os como isco para levar a aranha a tecer teias nas casas dos outros.`,
                    fr: `En réalité, c’est un charmeur de moustiques, dont il se sert comme appâts pour inciter l’araignée à tisser ses toiles chez les autres.`,
                    en: `He is actually a mosquito charmer, and uses them to bait the spider into making webs in other people's homes.`
                },
            },
        ],
        origin: WOTCT,
    },

    // v24 | Vintner
    "v24": {
        name: { pt: "Vinicultor", fr: "Vigneron", en: "Vintner" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, o Vinicultor <red>escolhe se quer</red> envenenar um jogador durante um dia e uma noite, mas esse jogador também será imune.`,
                `O jogador afetado terá problemas ao usar os seus poderes (recebe a informações errada).`,
            ],
            fr: [
                `<red>Chaque nuit</red>, le Vigneron <red>choisit s’il souhaite</red> empoisonner un joueur pendant un jour et une nuit. Ce joueur sera également immune.`,
                `Le joueur affecté aura de la difficulté à contrôler ses pouvoirs (recevra de fausses informations).`,
            ],
            en: [
                `<red>Each night</red>, the Vintner <red>chooses whether</red> to poison a player for one day and one night. That player also becomes immune.`,
                `The affected player will have trouble using their powers(will receive incorrect information).`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Dá imunidade ao jogador errado.`,
                    fr: `Donne immunité au mauvais joueur.`,
                    en: `Grants immunity to the wrong player.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            { text: {
                pt: `Depois de conhecer o Vinicultor, é legítimo perguntar se o ingrediente secreto dos venenos da Bruxa Má não será simplesmente álcool.`,
                fr: `Après avoir rencontré le Vigneron, on peut se demander si l’ingrédient secret des poisons de la Méchante Sorcière n’est pas tout simplement l’alcool.`,
                en: `One must wonder, after meeting the Vintner, wether the Evil Witch's secret ingredient for her poisons isn't simply alcohol.`
            } },
        ],
        origin: WOTCT,
    },

    // v25 | Priest
    "v25": {
        name: { pt: "Padre", fr: "Prêtre", en: "Priest" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, o Padre é chamado e <red>qualquer jogador, vivo ou Fantasma</red>, pode levantar a mão para se confessar.`,
                `O Padre escolhe um jogador com a mão levantada e pode ver o papel desse jogador. Em troca, o jogador escolhido pode acordar e ver quem é o Padre.`,
                `Se confessar ao Padre é uma maneira de purificar a alma e a roupa, pois quem se confessa ao Padre, terá a sua roupa limpa.`
            ],
            fr: [
                `<red>Chaque nuit</red>, quand le Prêtre est réveillé, <red>tout joueur, vivant ou Fantôme</red>, peut lever la main pour se confesser.`,
                `Le Prêtre choisit un joueur qui a levé la main et peut voir le rôle de ce joueur. En échange, le joueur choisi peut se réveiller et découvrir qui est le Prêtre.`,
                `Se confesser au Prêtre est une façon de purifier l’âme et les vêtements, car celui qui se confesse au Prêtre aura ses vêtements nettoyés.`
            ],
            en: [
                `<red>Each night</red>, the Priest is called, and <red>any player, living or a Ghost</red>, may raise a hand to confess.`,
                `He chooses a player with a raised hand and may see that player's role. In return, the chosen player wakes up and sees who the Priest is.`,
                `Confessing to the Priest is a way to purify the soul and the clothes, as those who confess to the Priest will have their clothes cleaned.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Não acorda.`,
                    fr: `Ne se réveille pas.`,
                    en: `Does not wake up.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            { text: {
                pt: `Apesar da sua autoridade religiosa, o Padre prefere não se meter nos assuntos do tribunal. «Dai a César o que é de César», ou algo do género. Na verdade, prefere as cusquices do confessionário.`,
                fr: `Malgré son autorité religieuse, le Prêtre préfère ne pas se mêler des affaires du tribunal. « Rendez à César ce qui est à César », ou quelque chose comme ça. En réalité, il préfère les commérages du confessionnal.`,
                en: `Despite his religious authority, the Priest tends not to meddle with the court. "Give back to Caeser what belongs to Caeser", or something like that. Really, he just prefers the gossip from the confessionary booth.`
            } },
        ],
        origin: WOTCT,
    },

    // ---- EVIL CHARACTERS -----------------------------------------

    // m01 | Big Bad Werewolf
    "m01": {
        name: { pt: "Lobisomem Mau", fr: "Méchant Loup-garou", en: "Big Bad Werewolf" },
        mainDescription: {
            pt: [
                `<red>Duas vezes</red> por jogo, o Lobisomem Mau escolhe se quer se mascarar de Avózinha (👍/👎), dando-lhe imunidade durante um dia e uma noite.`,
                `<red>Mesmo imune</red>, pode ser <red>executado</red> se quem o levar a Tribunal for o Capuchinho Vermelho. E nesse caso, se o Caçador votar, o Lobisomem Mau é automaticamente executado.`,
            ],
            fr: [
                `<red>Deux fois</red> par jeu, le Méchant Loup-garou choisit s’il veut se déguiser en Grand-maman (👍/👎), ce qui lui donne immunité pendant un jour et une nuit.`,
                `<red>Même immunisé</red>, il peut être <red>exécuté</red> au Tribunal s'il est accusé par le Petit Chaperon Rouge. Dans ce cas précis, si le Chasseur vote, le Méchant Loup-garou est exécuté automatiquement.`,
            ],
            en: [
                `<red>Twice</red> per game, the Big Bad Werewolf chooses whether to disguise himself as Grandmother (👍/👎), gaining immunity for one day and one night.`,
                `<red>Even while immune</red>, he may be <red>executed</red> if Little Red Riding Hood brings him to the Tribunal. In that specific case, if the Hunter votes, the Big Bad Werewolf is executed automatically.`
            ]
        },
        details: [WEREWOLF_POISON_DETAIL],
        objective: EVIL_BEING_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Ninguém suspeitaria de uma pobre avó velhinha. Bem, ninguém a não ser aquelas crianças traquinas.`,
                    fr: `Personne ne soupçonnerait une pauvre vieille grand-mère. Enfin, personne sauf ces enfants turbulents.`,
                    en: `No one would ever suspect a poor old grandmother. Well, no one except those rowdy children.`
                },
                explanation: {
                    pt: `Referência ao conto de fadas "O Capuchinho Vermelho", que inspirou o novo poder do Lobisomem Mau e a personagem original "Capuchinho Vermelho".`,
                    fr: `Référence au conte de fées "Le Petit Chaperon Rouge", qui a inspiré le nouveau pouvoir du Méchant Loup-garou et le personnage original "Petit Chaperon Rouge".`,
                    en: `Reference to the fairy tale "Little Red Riding Hood," which inspired the new ability of the Big Bad Werewolf and the original character Little Red Riding Hood.`
                }
            },
        ],
        origin: {
            pt: [`Lobo Mau`, WOMH, WOTCT, 'Design: Lobo Mau do "Shrek"'],
            fr: [`Grand-Méchant-Loup`, WOMH, WOTCT, 'Design: Grand Méchant Loup de "Shrek"'],
            en: [`Big Bad Wolf`, WOMH, WOTCT, 'Design: Big Bad Wolf from "Shrek"']
        },
    },

    // m02 | Werewolf Seer
    "m02": {
        name: { pt: "Lobisomem Vidente", fr: "Loup-garou Voyant", en: "Werewolf Seer" },
        mainDescription: {
            pt: [
                `Após os Lobisomens escolherem a vítima, o Lobisomem Vidente pode <red>escolher</red> NÃO ASSASSINAR esse jogador e, em vez disso, ver a sua personagem.`,
            ],
            fr: [
                `Après que les Loups-garous ont choisi leur victime, le Loup-garou Voyant peut <red>choisir</red> de NE PAS ASSASSINER ce joueur et, à la place, voir son pouvoir.`,
            ],
            en: [
                `After the Werewolves choose their victim, the Werewolf Seer may <red>choose</red> NOT TO ASSASSINATE that player and instead see that player's role.`
            ]
        },
        details: [WEREWOLF_POISON_DETAIL],
        objective: EVIL_BEING_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Os Lobisomens costumavam escolher as vítimas ao acaso. Depois de o Lobisomem Vampiro transformar um Bêbado, perceberam que talvez fosse útil conhecer um pouco melhor as vítimas antes de as atacar.`,
                    fr: `Les Loups-garous choisissaient autrefois leurs victimes au hasard. Après que le Loup-garou Vampire a transformé un Ivrogne, ils ont compris qu'il pouvait être utile de mieux connaître leurs victimes avant de les attaquer.`,
                    en: `Werewolves used to choose their victims at random. After the Vampire Werewolf turned a Drunkard, they realised that learning a little about their victims first might be useful.`
                },
            },
        ],
        origin: {
            pt: [`Lobisomem Vidente`, WOMH],
            fr: [`Loup-Garou Voyant`, WOMH],
            en: [`Werewolf Seer`, WOMH]
        },
    },

    // m03 | Vampire Werewolf
    "m03": {
        name: { pt: "Lobisomem Vampiro", fr: "Loup-garou Vampire", en: "Vampire Werewolf" },
        mainDescription: {
            pt: [
                `<red>Uma só vez durante todo o jogo</red>, o Lobisomem Vampiro pode transformar a vítima dos Lobisomens em Lobisomem.`,
                `A vítima será avisada e <red>guarda os seus poderes de Aldeão se quiser</red> (👍/👎) mas joga com o objetivo dos Lobisomens.`,
                `Se a vítima tiver um poder com usos limitados, recupera todos os usos quando transformada.`,
            ],
            fr: [
                `<red>Une seule fois dans tout le jeu</red>, le Loup-garou Vampire peut transformer la victime des Loups-garous en Loup-garou.`,
                `La victime est avertie. Elle <red>peut conserver ses pouvoirs de Villageois si elle le souhaite</red> (👍/👎), mais joue désormais avec l’objectif des Créatures Maléfiques.`,
                `Si la victime avait un pouvoir avec des utilisations limitées, elle les récupère.`,
            ],
            en: [
                `<red>Once during the entire game</red>, the Vampire Werewolf may turn the Werewolves’ victim into a Werewolf.`,
                `The victim is notified and <red>may keep their Villager powers if they wish</red> (👍/👎), but now plays toward the Werewolves’ objective.`,
                `If the victim had a limited-use power, all uses are restored when they are turned.`
            ]
        },
        details: [WEREWOLF_POISON_DETAIL],
        objective: EVIL_BEING_OBJECTIVE,
        lore: [
            { text: {
                pt: `É vampiro e lobisomem. Fazes ideia de como isso é difícil para alguém habituado a temperar com alho e a comer com talheres de prata?`,
                fr: `Il est à la fois vampire et loup-garou. Vous imaginez à quel point c’est difficile pour quelqu’un qui a l’habitude d’assaisonner ses plats à l’ail et de manger avec des couverts en argent ?`,
                en: `He's a vampire and a werewolf. Do you realise how difficult that is for someone used to seasoning with garlic and eating using silverware?`
            } },
        ],
        origin: {
            pt: [`Pai Infecto dos Lobos`, WOMH],
            fr: [`Infect Père des Loups`, WOMH],
            en: [`Infectious Father of Wolves`, WOMH]
        },
    },

    // m04 | Ankou
    "m04": {
        name: { pt: "Ankou", fr: "Ankou", en: "Ankou" },
        mainDescription: {
            pt: [
                `O Ankou <red>NÃO</red> ACORDA COM OS LOBISOMENS.`,
                `Se for <red>executado</red>, o seu Fantasma pode continuar a votar e o seu voto vale o dobro.`,
            ],
            fr: [
                `L'Ankou <red>NE</red> SE RÉVEILLE <red>PAS</red> AVEC LES LOUPS-GAROUS.`,
                `<red>Si exécuté</red>, son Fantôme <red>peut continuer à voter</red> et son vote sera doublé.`,
            ],
            en: [
                `The Ankou <red>DOES NOT</red> WAKE UP WITH THE WEREWOLVES.`,
                `If <red>executed</red>, his Ghost may continue voting, and his vote counts double.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Sem efeito.`,
                    fr: `Sans effet.`,
                    en: `No effect.`
                }
            }
        ],
        objective: EVIL_BEING_OBJECTIVE,
        origin: {
            pt: [`Ankou`, WOMH],
            fr: [`Ankou`, WOMH],
            en: [`Ankou`, WOMH]
        },
    },

    // m05 | Evil Cupid
    "m05": {
        name: { pt: "Cupido Malvado", fr: "Méchant Cupidon", en: "Evil Cupid" },
        mainDescription: {
            pt: [
                `O Cupido Malvado <red>NÃO</red> ACORDA COM OS LOBISOMENS.`,
                `<red>A cada vez que um dos Inimigos morre</red>, o Cupido Malvado é acordado para escolher um novo Inimigo para o sobrevivente.`,
            ],
            fr: [
                `Le Méchant Cupidon <red>NE</red> SE RÉVEILLE <red>PAS</red> AVEC LES LOUPS-GAROUS.`,
                `<red>Après la mort de chaque Ennemi</red>, le Méchant Cupidon est réveillé pour choisir un nouvel Ennemi pour le survivant.`,
            ],
            en: [
                `Evil Cupid <red>DOES NOT</red> WAKE UP WITH THE WEREWOLVES.`,
                `<red>Whenever one Enemy dies</red>, he wakes up and chooses a new Enemy for the survivor.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Na primeira noite é chamado a escolher dois jogadores que serão Inimigos:`,
                    fr: `La première nuit, il choisit deux joueurs qui deviennent Ennemis :`,
                    en: `On the first night, he chooses two players who become Enemies:`
                },
                description: {
                    pt: `Se um Inimigo conseguir condenar o outro a <red>execução</red>, o primeiro recebe imunidade contra a próxima tentativa de <red>assassinato</red>.`,
                    fr: `Si un Ennemi parvient à faire <red>exécuter</red> l'autre, il gagne une immunité contre la prochaine tentative d'<red>assassinat</red>.`,
                    en: `If one Enemy manages to have the other <red>executed</red>, the first gains immunity from the next <red>assassination</red> attempt.`
                }
            },
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Sem efeito.`,
                    fr: `Sans effet.`,
                    en: `No effect.`
                }
            }
        ],
        objective: EVIL_BEING_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Uma criatura de puro caos, o Cupido Malvado é atraído pelo caos onde quer que o encontre. Tinha tanta inveja de não ser a sua principal causa que se mudou para a aldeia antecipadamente, assim que começaram os primeiros rumores de Lobisomens.`,
                    fr: `Créature de pur chaos, le Méchant Cupidon est attiré par le chaos partout où il le trouve. Si jaloux de ne pas en être la principale cause, il s'est installé au village à l'avance, dès les premières rumeurs de Loups-garous.`,
                    en: `A creature of pure chaos, Evil Cupid is drawn to chaos wherever he finds it. He was so jealous of not being its main cause that he moved to town ahead of time, as soon as the first rumours of Werewolves began.`
                },
            },
        ],
        origin: {
            pt: [`Cupido`, WOMH, WOTCT],
            fr: [`Cupidon`, WOMH, WOTCT],
            en: [`Cupid`, WOMH, WOTCT]
        },
    },

    // m06 | (Were)wolf Tamer
    "m06": {
        name: { pt: "Mestre do Lobo(isomem)", fr: "Maître du Loup(-garou)", en: "(Were)wolf Tamer" },
        mainDescription: {
            pt: [
                `O Mestre do Lobo(isomem) age como um Lobisomem normal, mas os outros personagens (como o Mestre do Urso) o identificam como sendo um Aldeão e não uma Criatura Malvada.`,
            ],
            fr: [
                `Le Maître du Loup(-garou) agit comme un Loup-garou normal, mais les autres personnages (comme le Maître de l'Ours) l'identifient comme un Villageois plutôt que comme une Créature Maléfique.`,
            ],
            en: [
                `The (Were)wolf Tamer acts like a normal Werewolf, but other characters (such as the Bear Tamer) identify him as a Villager rather than an Evil Being.`
            ]
        },
        details: [WEREWOLF_POISON_DETAIL],
        objective: EVIL_BEING_OBJECTIVE,
        lore: [
            { text: {
                pt: `O nome não engana: o Domador de Lob(isomens) é mesmo um humano normal. No entanto, tem um lobo licantropo que assume forma humana à noite.`,
                fr: `Son nom ne ment pas : le Maître du Loup(-garou) est bel et bien un humain ordinaire. Il possède toutefois un loup lycanthrope qui prend forme humaine la nuit.`,
                en: `The name is not misleading, the (Were)wolf Tamer really is a normal human. He does however own a lycanthrope wolf that turns humanoid at night.`
            } },
        ],
        origin: WOTCT
    },

    // m07 | Mother of Werewolves
    "m07": {
        name: { pt: "Mãe dos Lobisomens", fr: "Mère des Loups-garous", en: "Mother of Werewolves" },
        mainDescription: {
            pt: [
                `<red>Na primeira noite</red>, a Mãe dos Lobisomens escolhe um jogador para amaldiçoar. Ela volta a dormir e o jogador amaldiçoado acorda para descobrir que está amaldiçoado.`,
                `Enquanto estiver amaldiçoado, o jogador <red>não pode agir durante a noite</red>, mas continua a ser chamado pelo Narrador.`,
                `O jogador amaldiçoado pode levantar a maldição ao acusar alguém durante o Tribunal.`,
                `A maldição termina quando a Mãe dos Lobisomens morre.`,
                `Quando o jogador amaldiçoado morre ou a maldição é levantada, a Mãe dos Lobisomens escolhe um novo jogador para amaldiçoar na noite seguinte.`,
                `<red>Uma vez por jogo</red>, ao acordar durante a noite, a Mãe dos Lobisomens pode também mudar livremente o jogador amaldiçoado.`
            ],
            fr: [
                `<red>La première nuit</red>, la Mère des Loups-garous choisit un joueur à maudire. Elle se rendort et le joueur maudit se réveille pour apprendre qu'il est maudit.`,
                `Tant qu'il est maudit, le joueur <red>ne peut pas agir pendant la nuit</red>, mais le Meneur continue de l'appeler.`,
                `Le joueur maudit peut lever la malédiction en accusant quelqu'un pendant le Tribunal.`,
                `La malédiction prend fin à la mort de la Mère des Loups-garous.`,
                `Lorsque le joueur maudit meurt ou que la malédiction est levée, la Mère des Loups-garous choisit un nouveau joueur à maudire la nuit suivante.`,
                `<red>Une fois par partie</red>, lorsqu’elle se réveille pendant la nuit, la Mère des Loups-garous peut aussi changer librement le joueur maudit.`
            ],
            en: [
                `<red>On the first night</red>, the Mother of Werewolves chooses a player to curse. She goes back to sleep, and the cursed player wakes up to learn that they are cursed.`,
                `While cursed, the player <red>cannot act at night</red>, but the Narrator still calls their character.`,
                `The cursed player may lift the curse by accusing someone during the Tribunal.`,
                `The curse ends when the Mother of Werewolves dies.`,
                `When the cursed player dies or the curse is lifted, the Mother of Werewolves chooses a new player to curse on the following night.`,
                `<red>Once per game</red>, when she wakes at night, the Mother of Werewolves may also freely change the cursed player.`
            ]
        },
        details: [WEREWOLF_POISON_DETAIL],
        objective: EVIL_BEING_OBJECTIVE,
        origin: {
            pt: [`Poderosa Mãe dos Lobos`, WOMH, WOTCT],
            fr: [`Puissante Mère des Loups`, WOMH, WOTCT],
            en: [`Powerful Mother of the Wolves`, WOMH, WOTCT]
        },
    },

    // m08 | Werewolf Cub
    "m08": {
        name: { pt: "Cria de Lobisomem", fr: "Louveteau-Garou", en: "Werewolf Cub" },
        mainDescription: {
            pt: ["Se a Cria de Lobisomem for morta, os Lobisomens podem <red>escolher uma segunda vítima na noite seguinte à sua morte</red>. O Narrador indica discretamente aos Lobisomens que podem escolher uma segunda vítima."],
            fr: ["Si le Louveteau-Garou est tué, les Loups-garous peuvent <red>choisir une deuxième victime la nuit suivant sa mort</red>. Le Narrateur leur indique discrètement qu’ils peuvent choisir une deuxième victime."],
            en: ["If the Werewolf Cub is killed, the Werewolves may <red>choose a second victim on the night following his death</red>. The Narrator discreetly signals the Werewolves that they may hunt again."]
        },
        details: [WEREWOLF_POISON_DETAIL],
        objective: EVIL_BEING_OBJECTIVE,
        origin: {
            pt: [`Cria de Lobo`, UW],
            fr: [`Louveteau-Garou`, UW],
            en: [`Werewolf Cub`, UW]
        },
    },

    // m10 | Disguiser Werewolf
    "m10": {
        name: { pt: "Lobisomem Disfarçador", fr: "Loup-garou Masqué", en: "Disguiser Werewolf" },
        mainDescription: {
            pt: ["Se a carta do Lobisomem Disfarçador for revelada a outra personagem, é mostrada em vez disso como a carta do último alvo da caça dos Lobisomens."],
            fr: ["Si la carte du Loup-garou Masqué est révélée à un autre personnage, elle apparaît à la place comme celle de la dernière cible de la chasse des Loups-garous."],
            en: ["If the Disguiser Werewolf’s card is revealed to another character, it is shown instead as the latest target of the Werewolves’ hunt."]
        },
        details: [WEREWOLF_POISON_DETAIL],
        objective: EVIL_BEING_OBJECTIVE,
        origin: {
            pt: [`Disfarçador`, TOS],
            fr: [`Masqué`, TOS],
            en: [`Disguiser`, TOS]
        },
    },

    // ---- SOLO CHARACTERS -----------------------------------------

    // s01 | Cupid
    "s01": {
        name: { pt: "Cupido", fr: "Cupidon", en: "Cupid" },
        mainDescription: {
            pt: [
                `<red>O objetivo dos Namorados é de serem os últimos sobreviventes</red>.`,
                `<red>Duas vezes durante o jogo</red>, o Cupido pode escolher se quer dar imunidade aos Namorados durante aquela noite (👍).`,
            ],
            fr: [
                `<red>L'objectif des Amoureux est d'être les derniers survivants</red>.`,
                `<red>Deux fois pendant la partie</red>, Cupidon peut choisir d'accorder l'immunité aux Amoureux pour cette nuit (👍).`,
            ],
            en: [
                `<red>The Lovers’ objective is to be the last survivors</red>.`,
                `<red>Twice during the game</red>, Cupid may choose to grant the Lovers immunity for that night (👍).`
            ]
        },
        details: [
            {
                title: {
                    pt: `Na primeira noite escolhe dois jogadores que serão Namorados:`,
                    fr: `La première nuit, il choisit deux joueurs qui deviennent Amoureux :`,
                    en: `On the first night, he chooses two players who become Lovers:`
                },
                description: {
                    pt: `Se um Namorado morrer, o outro se suicida.`,
                    fr: `Si un Amoureux meurt, l'autre se suicide.`,
                    en: `If one Lover dies, the other commits suicide.`
                }
            },
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `A proteção não funciona.`,
                    fr: `La protection ne fonctionne pas.`,
                    en: `The protection does not work.`
                }
            }
        ],
        objective: {
            pt: `Os Namorados serem os únicos sobreviventes.`,
            fr: `Que les Amoureux soient les derniers survivants.`,
            en: `The Lovers must be the only survivors.`
        },
        lore: [
            {
                text: {
                    pt: `O Cupido é narcisista. Gosta mesmo de ter razão.`,
                    fr: `Cupidon est narcissique. Il aime vraiment avoir raison.`,
                    en: `Cupid is a narcissist. He really likes to be right.`
                },
            },
        ],
        origin: {
            pt: [`Cupido`, WOMH],
            fr: [`Cupidon`, WOMH],
            en: [`Cupid`, WOMH]
        },
    },

    // s02 | White Werewolf
    "s02": {
        name: { pt: "Lobisomem Branco", fr: "Loup-garou Blanc", en: "White Werewolf" },
        mainDescription: {
            pt: [
                `O Lobisomem Branco acorda e age como um Lobisomem, mas <red>a cada três noites tem</red> também de assassinar um Lobisomem.`,
                `<red>Se o Lobisomem Branco for o único Lobisomem vivo</red>, ele continua a ser chamado a cada três noites para assassinar um jogador a mais.`,
            ],
            fr: [
                `Le Loup-garou Blanc se réveille et agit comme un Loup-garou, mais <red>à chaque trois nuits, il doit</red> aussi assassiner un Loup-garou.`,
                `<red>Si le Loup-garou Blanc est le seul Loup-garou restant</red>, il continue d’être appelé à chaque trois nuits, pour assassiner un joueur supplémentaire.`,
            ],
            en: [
                `The White Werewolf wakes up and acts as a Werewolf, but <red>every three nights he must</red> also assassinate a Werewolf.`,
                `<red>If the White Werewolf is the only living Werewolf</red>, he continues waking every three nights to assassinate one additional player.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Pode assassinar um Lobisomem adicional.`,
                    fr: `Peut assassiner un Loup-garou supplémentaire.`,
                    en: `He may assassinate one additional Werewolf.`
                }
            }
        ],
        objective: SOLO_OBJECTIVE,
        origin: {
            pt: [`Lobo Branco`, WOMH],
            fr: [`Loup Blanc`, WOMH],
            en: [`White Wolf`, WOMH]
        },
    },

    // ---- FLEXIBLE CHARACTERS -----------------------------------------

    // f01 | Thief
    "f01": {
        name: { pt: "Ladrão", fr: "Voleur", en: "Thief" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, o Ladrão escolhe um jogador que não poderá votar no próximo Tribunal.`,
                `<red>Na segunda noite</red> deverá <red>escolher</red> se quer jogar do lado dos Aldeões (👍) ou do lado dos Lobisomens (👎).`,
                `<red>NÃO</red> ACORDA COM OS LOBISOMENS.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, le Voleur choisit un joueur qui ne pourra pas voter au prochain Tribunal.`,
                `<red>La deuxième nuit</red>, il devra <red>choisir</red> être du côté des Villageois (👍) ou des Loups-garous (👎).`,
                `<red>NE</red> SE RÉVEILLE <red>PAS</red> AVEC LES LOUPS-GAROUS.`,
            ],
            en: [
                `<red>Each night</red>, the Thief chooses a player who cannot vote at the next Tribunal.`,
                `<red>On the second night</red>, he must <red>choose</red> whether to play for the Villagers (👍) or the Werewolves (👎).`,
                `<red>DOES NOT</red> WAKE UP WITH THE WEREWOLVES.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `O voto não será retirado.`,
                    fr: `Le vote n’est pas volé.`,
                    en: `The vote is not stolen.`
                }
            }
        ],
        objective: CHOICE_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `De alguma forma, rouba votos à Landsgemeinde. Como é que isso funciona sequer?`,
                    fr: `Il parvient à voler des voix à la Landsgemeinde. Comment est-ce seulement possible ?`,
                    en: `Somehow, he steals votes from the Landsgemeinde. How does that even work?`
                },
                explanation: {
                    pt: `Landsgemeinde é uma forma de democracia direta, onde todos os cidadãos votam em público à frente de toda a gente.`,
                    fr: `La Landsgemeinde est un système de démocratie directe où tous les citoyens votent en public devant tout le monde.`,
                    en: `The Landsgemeinde is a form of direct democracy where all citizens vote in public before everyone.`
                }
            },
        ],
        origin: {
            pt: [`Ladrão`, WOMH, `Ladrão`, BOCT],
            fr: [`Voleur`, WOMH, `Voleur`, BOCT],
            en: [`Thief`, WOMH, `Thief`, BOCT]
        },
    },

    // f02 | Spy
    "f02": {
        name: { pt: "Espião", fr: "Espion", en: "Spy" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, o Espião é chamado e é-lhe mostrada uma carta de um jogador em jogo. Nunca verá a carta de um mesmo jogador duas vezes.`,
                `<red>Na segunda noite</red> deverá <red>escolher</red> se quer jogar do lado dos Aldeões (👍) ou do lado dos Lobisomens (👎).`,
                `<red>NÃO</red> ACORDA COM OS LOBISOMENS.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, l'Espion est appelé et voit la carte d’un rôle en jeu. Il ne verra jamais le rôle d’un même joueur deux fois.`,
                `<red>La deuxième nuit</red>, il devra <red>choisir</red> être du côté des Villageois (👍) ou des Loups-garous (👎).`,
                `<red>NE</red> SE RÉVEILLE <red>PAS</red> AVEC LES LOUPS-GAROUS.`,
            ],
            en: [
                `<red>Each night</red>, the Spy is called and shown the card of a character in play. The Spy never sees the same player's card twice.`,
                `<red>On the second night</red>, he must <red>choose</red> whether to play for the Villagers (👍) or the Werewolves (👎).`,
                `<red>DOES NOT</red> WAKE UP WITH THE WEREWOLVES.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Verá uma carta que não está em jogo.`,
                    fr: `Il verra un rôle qui n’est pas en jeu.`,
                    en: `Sees a card that is not in play.`
                }
            }
        ],
        objective: CHOICE_OBJECTIVE,
        origin: WOTCT,
    },

    // ---- COMPLEX CHARACTERS -----------------------------------------

    // a01 | Drunkard
    "a01": {
        name: { pt: "Bêbado", fr: "Ivrogne", en: "Drunkard" },
        mainDescription: {
            pt: [
                `<red>Não sabe que é o Bêbado</red>.`,
                `<red>Substitui</red> a Vidente, o Domador do Urso, o Domador dos Coelhos, o Domador do Corvo, o Domador da Raposa, o Domador do Macaco ou o Domador da Aranha (aleatório a cada jogo).`,
                `Mas todas as informações que lhe são dadas são como se o personagem estivesse envenenado.`,
            ],
            fr: [
                `<red>L'Ivrogne ne sait pas qu’il est l'Ivrogne</red>.`,
                `<red>Remplace</red> la Voyante, le Maître de l'Ours, le Maître des Lapins, le Maître du Corbeau, le Maître du Renard, le Maître du Singe ou le Maître de l'Araignée (au hasard à chaque partie).`,
                `Mais toutes les informations reçues sont comme si la carte était empoisonnée.`,
            ],
            en: [
                `<red>The Drunkard does not know he is the Drunkard</red>.`,
                `<red>Replaces</red> the Fortune Teller, Bear Tamer, Bunny Tamer, Raven Tamer, Fox Tamer, the Monkey Tamer, or the Spider Tamer, chosen randomly each game.`,
                `All information received is given as though that character were poisoned.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Recebe as informações certas.`,
                    fr: `Reçoit les bonnes informations.`,
                    en: `Receives the correct information.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            { text: {
                pt: `Os aldeões estão tão habituados a entrar na brincadeira que até se esqueceram de que ele é o Bêbado. Quanto ao próprio Bêbado, tem quase a certeza de que possui vários animais e de que viu um morto numa bola de cristal… Não se lembra é de alguma vez ter tido uma bola de cristal.`,
                fr: `Les villageois ont tellement l’habitude de jouer le jeu qu’ils ont même oublié qu’il est l’Ivrogne. Quant à l’Ivrogne lui-même, il est presque sûr de posséder plusieurs animaux et d’avoir vu un mort dans une boule de cristal… Il ne se souvient pas d’avoir eu une boule de cristal.`,
                en: `The townsfolk are so used to playing along with him that they even forgot he was the Drunkard. As for the Drunkard himself, he's pretty sure he owns multiple animals, and that he saw a vision of a dead man in a crystal ball… He doesn't remember owning a crystal ball.`
            } },
        ],
        origin: {
            pt: [`Idiota da Aldeia`, WOMH, `Bêbado`, BOCT],
            fr: [`Idiot du Village`, WOMH, `Ivrogne`, BOCT],
            en: [`Village Idiot`, WOMH, `Drunkard`, BOCT]
        },
    },

    // a02 | Wolf-Dog
    "a02": {
        name: { pt: "Cão-Lobo", fr: "Chien-Loup", en: "Wolf-Dog" },
        mainDescription: {
            pt: [
                `<red>Na segunda noite</red>, o Cão-Lobo pode <red>escolher</red> se quer ser um simples Lobisomem (👎) <red>ou</red> ser um Cão (👍) :`,
                `O Cão escolhe um dono e ganha os poderes do dono.`,
                `<red>A cada noite</red> o cão acorda com o seu dono e nesse caso, cada um terá direito a fazer a sua ação independentemente.`,
            ],
            fr: [
                `**<red>La deuxième nuit</red>, le Chien-Loup peut <red>choisir</red> entre être un simple Loup-garou (👎) <red>ou</red> être un Chien (👍) :**`,
                `Le Chien choisit un maître copie ses pouvoirs.`,
                `<red>Chaque nuit</red>, il se réveille avec son maître et peut ainsi agir indépendamment de ce dernier.`,
            ],
            en: [
                `<red>On the second night</red>, the Wolf-Dog may <red>choose</red> between becoming a normal Werewolf (👎) <red>or</red> becoming a Dog (👍):`,
                `As a Dog, he chooses an owner and copies that owner's powers.`,
                `<red>Each night</red>, the Dog wakes up with the owner, and each uses his action independently.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `O mesmo efeito que o dono ou que um Lobisomem.`,
                    fr: `Effet du maître qu’il copie ou Loup-garou.`,
                    en: `Uses the poisoned effect of the copied owner, or the Werewolf effect.`
                }
            }
        ],
        objective: {
            pt: `à escolha ou segundo o dono.`,
            fr: `À choix ou selon maître`,
            en: `Player’s choice, or the owner’s objective.`
        },
        origin: {
            pt: [`Cão-Lobo`, WOMH],
            fr: [`Chien-Loup`, WOMH],
            en: [`Wolf-Dog`, WOMH]
        },
    },

    // a03 | Mime
    "a03": {
        name: { pt: "Mimo", fr: "Mime", en: "Mime" },
        mainDescription: {
            pt: [
                `<red>A cada noite</red>, o Mimo é chamado e é-lhe mostrada uma carta de um jogador em jogo.`,
                `Mal a carta lhe é revelada, o Mimo indica a ação que quer fazer segundo o poder que lhe foi mostrado.`,
                `Todas as interações entre o Narrador e o Mimo são silenciosas, independentemente do poder do personagem.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, le Mime est appelé et voit la carte d’un rôle en jeu.`,
                `Aussitôt la carte révélée, le Mime indique l’action qu’il souhaite prendre selon le pouvoir.`,
                `Toutes les interactions entre le Mime et le Meneur sont complètement silencieuses, indépendamment du rôle copié.`,
            ],
            en: [
                `<red>Each night</red>, the Mime is called and shown the card of a character in play.`,
                `As soon as the card is revealed, the Mime indicates the action to perform using that role’s power.`,
                `Every interaction between the Narrator and the Mime is silent, regardless of the copied role.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Efeito do personagem que está a copiar.`,
                    fr: `Effet du personnage qu’il copie.`,
                    en: `Uses the poisoned effect of the copied character.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [{ text: { pt: `...`, fr: `...`, en: `...` } }],
        origin: WOTCT,
    },

    // a07 | Washerwoman
    "a07": {
        name: { pt: "Lavadeira", fr: "Lavandière", en: "Washerwoman" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, a Lavadeira escolhe um jogador e descobre o estado da sua roupa. O Narrador indica com os dedos os números correspondentes à lista abaixo. A roupa de um mesmo jogador pode apresentar mais do que uma característica.`
            ],
            fr: [
                `<red>Chaque nuit</red>, la Lavandière choisit un joueur et découvre l'état de ses vêtements. Le Narrateur indique avec ses doigts les numéros correspondant à la liste ci-dessous. Les vêtements d'un même joueur <red>peuvent présenter plusieurs caractéristiques.</red>`
            ],
            en: [
                `<red>Each night</red>, the Washerwoman chooses a player and learns the state of their clothes. The Narrator indicates the corresponding numbers from the list below using his fingers. A single player's clothes <red>can have more than one attribute.</red>`
            ]
        },
        details: [
            {
                title: {
                    pt: `1 — Ensanguentada:`,
                    fr: `1 — Ensanglantés :`,
                    en: `1 — Bloodied:`
                },
                description: {
                    pt: `- O jogador assassinou alguém (com sucesso ou não).
- O jogador é o _Marionetista_ e agiu com os _Lobisomens_.
- O jogador foi assassinado.
- O jogador foi salvo pelo _Chaman_, pelo _Lobisomem Vampiro_ ou pela _Serva Devota_.
- O jogador é o _Chaman_ e agiu.
- O jogador é o _Domador do Macaco_ e perdeu o seu poder.
- O jogador é o _Sonâmbulo_ e visitou um jogador cuja roupa está ensanguentada.
- O jogador acolheu o _Sonâmbulo_ cujo a roupa está ensanguentada.`,
                    fr: `- Le joueur a assassiné quelqu'un (avec succès ou non).
- Le joueur est le _Marionnettiste_ et a agi avec les _Loups-garous_.
- Le joueur a été assassiné.
- Le joueur a été sauvé par le _Chaman_, le _Loup-garou Vampire_ ou la _Servante Dévouée_.
- Le joueur est le _Chaman_ et a agi.
- Le joueur est le _Maître du Singe_ et a perdu son pouvoir.
- Le joueur est le _Somnambule_ et a rendu visite à un joueur dont les vêtements sont ensanglantés.
- Le joueur a accueilli le _Somnambule_ dont les vêtements sont ensanglantés.`,
                    en: `- The player assassinated someone (successfully or not).
- The player is the _Puppeteer_ and acted with the _Werewolves_.
- The player was assassinated.
- The player was saved by the _Shaman_, the _Vampire Werewolf_, or the _Devout Servant_.
- The player is the _Shaman_ and acted.
- The player is the _Monkey Tamer_ and lost their power.
- The player is the _Sleepwalker_ and visited a player whose clothes are bloodied.
- The player hosted the _Sleepwalker_ whose clothes are bloodied.`
                }
            },
            {
                title: {
                    pt: `2 — Manchada:`,
                    fr: `2 — Tachés :`,
                    en: `2 — Stained:`
                },
                description: {
                    pt: `- O jogador envenenou alguém.
- O jogador foi envenenado por alguém.
- O jogador é o _Bêbado_.
- O jogador é o _Anjo_ ou o _Rouba-Túmulos_ e agiu nesta noite ou no dia anterior.`,
                    fr: `- Le joueur a empoisonné quelqu'un.
- Le joueur a été empoisonné par quelqu'un.
- Le joueur est l'_Ivrogne_.
- Le joueur est l'_Ange_ ou le _Pilleur de Tombes_ et a agi cette nuit ou la veille.`,
                    en: `- The player poisoned someone.
- The player was poisoned by someone.
- The player is the _Drunkard_.
- The player is the _Angel_ or the _Grave Robber_ and acted this night or the previous day.`
                }
            },
            {
                title: {
                    pt: `3 — Chamuscada:`,
                    fr: `3 — Carbonisés :`,
                    en: `3 — Charred:`
                },
                description: {
                    pt: `- O jogador é o _Piromaníaco_ e agiu.
- O jogador foi queimado pelo _Piromaníaco_ nesta noite ou anteriormente e já não tem o seu poder.
- O jogador é o _Faroleiro_ e agiu.`,
                    fr: `- Le joueur est le _Pyromane_ et a agi.
- Le joueur a été brûlé par le _Pyromane_ cette nuit ou auparavant et ne possède plus son pouvoir.
- Le joueur est le _Falotier_ et a agi.`,
                    en: `- The player is the _Pyromaniac_ and acted.
- The player was burned by the _Pyromaniac_ this night or earlier and no longer has their power.
- The player is the _Lamplighter_ and acted.`
                }
            },
            {
                title: {
                    pt: `4 — Danificada:`,
                    fr: `4 — Abîmés :`,
                    en: `4 — Damaged:`
                },
                description: {
                    pt: `- O jogador é um _Lobisomem_ e agiu.
- O jogador foi assassinado.
- O jogador foi assassinado, mas foi salvo pelo _Chaman_, pelo _Lobisomem Vampiro_ ou pela Imunidade.
- O jogador foi atingido por uma flecha do _Cupido_ ou do _Cupido Malvado_.`,
                    fr: `- Le joueur est un _Loup-garou_ et a agi.
- Le joueur a été assassiné.
- Le joueur a été assassiné, mais a été sauvé par le _Chaman_, le _Loup-garou Vampire_ ou l'Immunité.
- Le joueur a été touché par une flèche de _Cupidon_ ou du _Méchant Cupidon_.`,
                    en: `- The player is a _Werewolf_ and acted.
- The player was assassinated.
- The player was assassinated but was saved by the _Shaman_, the _Vampire Werewolf_, or Immunity.
- The player was hit by an arrow from _Cupid_ or _Evil Cupid_.`
                }
            },
            {
                title: {
                    pt: `Se envenenada:`,
                    fr: `Si empoisonnée :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Recebe a informação errada.`,
                    fr: `Reçoit de fausses informations.`,
                    en: `Receives incorrect information.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `A Lavadeira é a rainha das cusquices. A roupa de uma pessoa diz muito sobre quem ela é, sobretudo quando está ensanguentada, manchada de vinho e furada por uma bala.`,
                    fr: `La Lavandière est la reine des commérages. Les vêtements d’une personne en disent long sur elle, surtout lorsqu’ils sont ensanglantés, tachés de vin et troués par une balle.`,
                    en: `The Washerwoman is the queen of gossip. A person's attire says a lot about who they are, especially when the attire in question is bloodied and wine-stained, and punctured by a bullet hole.`
                }
            }
        ],
        origin: WOTCT,
    },

    // a04 | Actor
    "a04": {
        name: { pt: "Ator", fr: "Comédien", en: "Actor" },
        mainDescription: {
            pt: [
                `<red>Na primeira noite</red>, o Ator escolhe um jogador que será o seu Ídolo e que copiará se esse jogador morrer. O poder só lhe é revelado quando o Ídolo morrer.`,
                `Pode trocar de Ídolo <red>duas vezes durante o jogo</red> (👈/👎).`,
            ],
            fr: [
                `<red>La première nuit</red>, le Comédien choisit un joueur qui devient son Idole et dont il copiera les pouvoirs aussitôt que ce dernier meurt. Le rôle lui est seulement révélé après la mort de l’Idole.`,
                `Il peut changer son Idole <red>deux fois par jeu</red> (👈/👎).`,
            ],
            en: [
                `<red>On the first night</red>, the Actor chooses a player as an Idol and copies that player if the Idol dies. The copied power is only revealed after the Idol dies.`,
                `He may change Idols <red>twice during the game</red> (👈/👎).`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Efeito do personagem que está a copiar.`,
                    fr: `Effet du personnage qu’il copie.`,
                    en: `Uses the poisoned effect of the copied character.`
                }
            }
        ],
        objective: VILLAGER_FLEX_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Todos os papéis já estavam ocupados quando se mudou para a aldeia. Costuma ficar à espera até que a tragédia lhe seja favorável.`,
                    fr: `Tous les rôles étaient déjà pris lorsqu'il s'est installé au village. Il attend généralement qu'une tragédie tourne à son avantage.`,
                    en: `All the parts were already taken when he moved to town. He usually waits around until tragedy works in his favour.`
                },
            },
        ],
        origin: {
            pt: [`Ator`, WOMH, WOTCT],
            fr: [`Comédien`, WOMH, WOTCT],
            en: [`Actor`, WOMH, WOTCT]
        },
    },

    // a05 | Grave Robber
    "a05": {
        name: { pt: "Rouba-Túmulos", fr: "Pilleur de Tombes", en: "Grave Robber" },
        mainDescription: {
            pt: [
                `<red>A cada noite</red>, são mostradas ao Rouba-Túmulos as vítimas.`,
                `Sem saber os seus poderes, o Rouba-Túmulos pode escolher trocar de papel com uma delas (👈/👎).`,
                `Uma vez a vítima escolhida, o seu papel lhe será revelado.`,
                `O Rouba-Túmulos usa permanentemente esses poderes em vez do seu. A vítima torna-se Rouba-Túmulos.`,
                `O Rouba-Túmulos será chamado pelo nome do personagem que substituiu desde então.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, le Pilleur de Tombes voit les joueurs <red>assassinés</red>.`,
                `Sans connaître leurs pouvoirs, le Pilleur de Tombes peut choisir d'échanger sa carte avec celle de l'une des victimes (👈/👎).`,
                `Une fois choisi, le rôle lui sera révélé.`,
                `Le Pilleur de Tombes devient permanemment le rôle volé. La victime devient Pilleur de Tombes.`,
                `Le Pilleur de Tombes sera dorénavant appelé par le nom de son nouveau rôle.`,
            ],
            en: [
                `<red>Each night</red>, the Grave Robber is shown the victims.`,
                `Without knowing their powers, the Grave Robber may choose to swap roles with one of them (👈/👎).`,
                `After a victim is chosen, that role is revealed.`,
                `The Grave Robber permanently uses the stolen powers instead of his own. The victim becomes the Grave Robber.`,
                `From then on, the Grave Robber is called by the name of the character he replaced.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Não acorda.`,
                    fr: `Ne se réveille pas.`,
                    en: `Does not wake up.`
                }
            }
        ],
        objective: VILLAGER_FLEX_OBJECTIVE,
        lore: [
            { text: {
                pt: `Ladrão de Túmulos é um nome tão depreciativo. Ele limita-se a praticar trocas não consentidas de bens e roupas com os mortos.`,
                fr: `Pilleur de Tombes, quel nom dégradant ! Il se contente de pratiquer des échanges non consentis de biens et de vêtements avec les morts.`,
                en: `Grave Robber is such a demeaning name. He merely partakes in non-consensual exchange of goods and clothes with the dead.`
            } },
        ],
        origin: WOTCT,
    },

    // a06 | Illusionist
    "a06": {
        name: { pt: "Ilusionista", fr: "Illusionniste", en: "Illusionist" },
        mainDescription: {
            pt: [
                `O Ilusionista <red>NÃO</red> ACORDA COM OS LOBISOMENS.`,
                `<red>Cada noite</red>, escolhe um jogador (pode ser a si próprio). Esse jogador estará escondido por uma Ilusão.`,
                `Se a Vidente, o Lobisomem Vidente, o Domador da Aranha, o Domador do Macaco, o Padre, o Faroleiro ou o Espião virem uma Ilusão, verão o papel “Ilusionista”.`,
                `Se o Mimo copia uma Ilusão, ele copia o Ilusionista.`,
                `O Urso, o Coelho e a Raposa ficam confusos com Ilusões.`,
                `O Corvo e o Cisne ficam confusos se uma Criatura Malvada for uma Ilusão.`,
                `Se o alvo da Lavadeira ou do Detetive Privado for uma Ilusão, ficam confusos.`,
                `Se o assassino da vítima escolhida pela Menina for uma Ilusão, a Menina verá o papel “Ilusionista”.`,
                `Se o jogador acusado pelo Pedro for uma Ilusão, o Pedro recebe como informação que esse jogador não é Lobisomem, mesmo se for.`,
                `Se o Apostador apostar num papel escondido por uma Ilusão, o Apostador perde a aposta. Se apostar que um jogador é o Ilusionista, e um dos jogadores está sobre o efeito de uma Ilusão, o Apostador ganha a aposta.`,
            ],
            fr: [
                `L'Illusionniste <red>NE</red> SE RÉVEILLE <red>PAS</red> AVEC LES LOUPS-GAROUS.`,
                `<red>Chaque nuit</red>, il choisit un joueur (qui peut être soi-même). Celui-ci sera offusqué par une Illusion.`,
                `Si la Voyante, le Loup-garou Voyant, le Maître de l'Araignée, le Maître du Singe, le Prêtre, le Falotier ou l’Espion voit une Illusion, ils verront le rôle “Illusionniste”.`,
                `Si le Mime copie une Illusion, il copiera l'Illusionniste.`,
                `L'Ours, le Lapin et le Renard sont confus par les Illusions.`,
                `Le Corbeau et le Cygne seront confus si une Créature Maléfique est une Illusion.`,
                `Si la cible de la Lavandière ou du Détective Privé est une Illusion, ils seront confus.`,
                `Si l’assassin de la victime choisie par la Petite Fille est une Illusion, la Petite Fille verra le rôle « Illusionniste ».`,
                `Si le joueur accusé par l’Enfant est une Illusion, l’Enfant apprendra que ce joueur n’était pas un Loup-garou, même si c’était le cas.`,
                `Si le Parieur parie sur un rôle caché par une Illusion, il perd son pari. S’il parie qu’un joueur est l’Illusionniste, et qu’un des joueurs est sous l’effet d’une Illusion, le Parieur gagne son pari.`,
            ],
            en: [
                `The Illusionist <red>DOES NOT</red> WAKE UP WITH THE WEREWOLVES.`,
                `<red>Each night</red>, he chooses a player, possibly himself. That player is hidden by an Illusion.`,
                `If the Fortune Teller, Werewolf Seer, Spider Tamer, Monkey Tamer, Priest, Lamplighter, or Spy sees an Illusion, that character sees the “Illusionist” role.`,
                `If the Mime copies an Illusion, the Mime copies the Illusionist.`,
                `The Bear, Bunny and Fox are confused by Illusions.`,
                `The Raven and Swan are confused if an Evil Being is an Illusion.`,
                `If the target of the Washerwoman or Private Investigator is an Illusion, they are confused.`,
                `If the killer of the victim selected by the Little Girl is an Illusion, the Little Girl sees the “Illusionist” role.`,
                `If the player accused by the Boy is an Illusion, the Boy is told that the player was not a Werewolf, even when they were.`,
                `If the Player bet by the Gambler is an Illusion, the Gambler loses the bet. If the Gambler bets that a player is the Illusionist, and one of the players is under the effect of an Illusion, the Gambler wins the bet.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `A ilusão não acontecerá.`,
                    fr: `L’Illusion ne sera pas créée.`,
                    en: `The Illusion is not created.`
                }
            }
        ],
        objective: EVIL_BEING_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Os terríveis rumores de que as suas ilusões foram usadas para afogar as crianças da aldeia são pura propaganda. Nunca causou nenhuma morte… diretamente.`,
                    fr: `Les terribles rumeurs selon lesquelles ses illusions auraient servi à noyer les enfants du village ne sont que de la propagande. Il n’a jamais causé de mort… directement.`,
                    en: `The dreadful rumours that his illusions have been used to drown the town's children is blatant propaganda. He never caused any deaths… directly.`
                },
            },
        ],
        origin: {
            pt: [`Flautista`, WOMH, WOTCT],
            fr: [`Joueur de flûte`, WOMH, WOTCT],
            en: [`Pied Piper`, WOMH, WOTCT]
        },
    },

    // as01b | Secret Lover
    "as01b": {
        name: { pt: "Amante Secreto", fr: "Arnacœur", en: "Secret Lover" },
        mainDescription: {
            pt: [
                `<red>A cada noite</red>, o Amante Secreto aponta para um jogador e o Narrador informa-lhe se é um dos <red>Namorados</red> (👍) ou não (👎).`,
                `Se o jogador for um dos Namorados, este será informado, e o Amante Secreto <red>substituirá o outro</red> Namorado sem que esse o saiba.`,
                `Depois de conseguir, continua a ser chamado todas as noites, mas já não age nem recebe informação.`,
                `Se o Traidor ou o Amante Secreto morrerem, o Traído não morre.`,
                `A flecha de proteção do Cupido também protege a identidade dos Namorados (a resposta será 👎).`,
            ],
            fr: [
                `<red>Chaque nuit</red>, l'Arnacœur montre un joueur du doigt et le Meneur lui révèle s’il s’agit d’un des Amoureux (👍) ou pas (👎).`,
                `Si le joueur est un des Amoureux, celui-ci sera informé, et l’Arnacœur <red>remplacera l’autre Amoureux</red> sans que celui-ci le sache.`,
                `Après sa réussite, il reste appelé chaque nuit, sans agir ni recevoir d’information.`,
                `Si le Traître ou l’Arnacœur meurt, le Trahi ne mourra pas.`,
                `La flèche de protection de Cupidon protège également l'identité des Amoureux (la réponse sera 👎).`,
            ],
            en: [
                `<red>Each night</red>, the Secret Lover points at a player, and the Narrator reveals whether that player is one of the <red>Lovers</red> (👍) or not (👎).`,
                `If the player is a Lover, that Lover is informed, and the Secret Lover <red>replaces the other Lover</red> without the other player knowing.`,
                `After succeeding, he is still called each night, without acting or receiving information.`,
                `If the Traitor or the Secret Lover dies, the Betrayed player does not die.`,
                `Cupid’s protective arrow also protects the Lovers’ identities, so the answer will be 👎.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Durante o Tribunal, o Narrador anuncia que um dos Namorados foi traído.`,
                    fr: `Au Tribunal, le Meneur annonce qu’un des Amoureux a été remplacé.`,
                    en: `During the Tribunal, the Narrator announces that one of the Lovers was betrayed.`
                }
            }
        ],
        objective: {
            pt: `O Amante Secreto e o Traidor serem os únicos sobreviventes.`,
            fr: `Que l’Arnacœur et le Traître soient les derniers survivants.`,
            en: `The Secret Lover and the Traitor must be the only survivors.`
        },
        lore: [
            { text: {
                pt: `Está mais apaixonado pela ideia de separar um casal do que por qualquer uma das pessoas que o compõem.`,
                fr: `Il est davantage amoureux de l’idée de briser un couple que de l’un ou l’autre de ses membres.`,
                en: `He is more in love with the idea of breaking a couple up than in either part of the couple itself.`
            } },
        ],
        origin: {
            pt: [`Arnacoeur`, WOMH],
            fr: [`Arnacœur`, WOMH],
            en: [`Heartbreaker`, WOMH]
        },
    },

    // ---- TRAVELLERS ---------------------------------------------

    // t11 | Doomsayer
    "t11": {
        name: { en: "Doomsayer", pt: "Fatalista", fr: "Fataliste" },
        mainDescription: {
            en: ["Twice per game, the Doomsayer can kill a random player."],
            pt: ["Duas vezes por jogo, o Fatalista pode matar um jogador aleat?rio."],
            fr: ["Deux fois par partie, le Fataliste peut tuer un joueur au hasard."],
        },
        details: [{
            title: { en: "If poisoned:", pt: "Se envenenado:", fr: "Si empoisonn? :" },
            description: { en: "Kills two random players instead.", pt: "Mata dois jogadores aleat?rios em vez de um.", fr: "Tue deux joueurs au hasard au lieu d'un." },
        }],
        objective: TRAVELLER_OBJECTIVE,
        origin: WOTCT,
        lore: [{ text: {
            en: "No one can escape their fate. Not even the Doomsayer knows whose time has come.",
            pt: "Ningu?m pode escapar ao seu destino. Nem o Fatalista sabe de quem chegou a hora.",
            fr: "Nul ne peut ?chapper ? son destin. M?me le Fataliste ignore ? qui le tour est venu.",
        } }],
    },

    // t02 | Gambler
    "t02": {
        name: { pt: "Apostador", fr: "Parieur", en: "Gambler" },
        mainDescription: {
            pt: [`<red>A partir da segunda noite</red>, o Apostador PODE escolher um grupo de jogadores e tentar adivinhar se um deles tem uma personagem específica. Se errar, o Apostador morre.`],
            fr: [`<red>À partir de la deuxième nuit</red>, le Parieur PEUT choisir un groupe de joueurs et tenter de deviner si l'un d'eux possède un personnage précis. S'il se trompe, le Parieur meurt.`,],
            en: [`<red>From the second night</red>, the Gambler MAY choose a group of players and try to guess if one of them has a specific character. If his guess is wrong, the Gambler dies.`]
        },
        details: [{
            title: { pt: `Se envenenado:`, fr: `Si empoisonné :`, en: `If poisoned:` },
            description: {
                pt: `Não acorda.`,
                fr: `Ne se réveille pas.`,
                en: `Does not wake up.`
            }
        }],
        objective: TRAVELLER_OBJECTIVE,
        origin: {
            pt: [`Apostador`, BOCT],
            fr: [`Parieur`, BOCT],
            en: [`Gambler`, BOCT]
        },
    },

    // t03 | Gunslinger
    "t03": {
        name: { pt: "Pistoleiro", fr: "Pistolero", en: "Gunslinger" },
        mainDescription: {
            pt: [`<red>Uma vez por jogo</red>, logo após uma votação do Tribunal, o Pistoleiro pode assassinar um dos jogadores que votou.`],
            fr: [`<red>Une fois par partie</red>, juste après un vote du Tribunal, le Pistolero peut assassiner l'un des joueurs ayant voté.`],
            en: [`<red>Once per game</red>, immediately after a Tribunal vote, the Gunslinger may assassinate one of the players who voted.`]
        },
        details: [{
            title: { pt: `Se envenenado:`, fr: `Si empoisonné :`, en: `If poisoned:` },
            description: {
                pt: `Assassina o jogador errado.`,
                fr: `Assassine le mauvais joueur.`,
                en: `Assassinates the wrong player.`
            }
        }],
        objective: TRAVELLER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Incrivelmente rancoroso e, na verdade, bastante mesquinho, o Pistoleiro responde aos insultos com uma bala.`,
                    fr: `Incroyablement rancunier et, à vrai dire, assez mesquin, le Pistolero répond aux affronts par une balle.`,
                    en: `Incredibly resentful, and truthfully quite petty, the Gunslinger replies to indignity with a bullet.`
                },
            },
        ],
        origin: {
            pt: [`Pistoleiro`, BOCT],
            fr: [`Pistolero`, BOCT],
            en: [`Gunslinger`, BOCT]
        },
    },

    // t07 | Gangster
    "t07": {
        name: { pt: "Gangster", fr: "Gangster", en: "Gangster" },
        mainDescription: {
            pt: [
                `<red>Uma vez por dia</red>, no final do dia, antes do Tribunal, o Gangster pode pedir que um dos seus vizinhos seja assassinado.`,
                `Para que o assassinato aconteça, <red>o outro vizinho deve dar publicamente o seu consentimento</red>.`
            ],
            fr: [
                `<red>Une fois par jour</red>, à la fin de la journée, avant le Tribunal, le Gangster peut demander à ce que l'un de ses voisins soit assassiné.`,
                `Pour que l'assassinat ait lieu, <red>l'autre voisin doit donner publiquement son accord</red>.`
            ],
            en: [
                `<red>Once per day</red>, at the end of the day, before the Tribunal, the Gangster may ask for one of his neighbours to be assassinated.`,
                `For the assassination to take place, <red>the other neighbour must publicly agree to it</red>.`
            ]
        },
        details: [{
            title: {
                pt: `Se envenenado:`,
                fr: `Si empoisonné :`,
                en: `If poisoned:`
            },
            description: {
                pt: `O outro vizinho é assassinado em vez do vizinho escolhido.`,
                fr: `L'autre voisin est assassiné à la place du voisin choisi.`,
                en: `The other neighbour is assassinated instead of the chosen neighbour.`
            }
        }],
        objective: TRAVELLER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Se tivessem sido vizinhos durante mais tempo, talvez tivessem resolvido as suas diferenças. Afinal, viver temporariamente lado a lado ainda se tolera, mas sentarem-se um ao lado do outro no Tribunal já é pedir demais.`,
                    fr: `S'ils avaient été voisins plus longtemps, peut-être auraient-ils réglé leurs différends. Après tout, vivre temporairement côte à côte, passe encore, mais s'asseoir l'un à côté de l'autre au Tribunal, c'est un peu trop demander.`,
                    en: `Had they been neighbours for longer, perhaps they would have worked out their differences. After all, living next to each other temporarily is fine, but sitting next to each other at the courthouse is taking it one step too far.`
                },
            },
        ],
        origin: {
            pt: [`Gangster`, BOCT],
            fr: [`Gangster`, BOCT],
            en: [`Gangster`, BOCT]
        },
    },

    // t04 | Devil's Advocate
    "t04": {
        name: { pt: "Advogado do Diabo", fr: "Avocat du Diable", en: "Devil's Advocate" },
        mainDescription: {
            pt: [
                `O Advogado do Diabo escolhe um jogador. Durante o <red>dia seguinte</red>, esse jogador fica imune a execução.`,
                `O Advogado do Diabo <red>não pode escolher o mesmo jogador duas vezes</red>.`
            ],
            fr: [
                `L'Avocat du Diable choisit un joueur. Pendant la <red>journée suivante</red>, ce joueur est immunisé contre l'exécution.`,
                `L'Avocat du Diable <red>ne peut pas choisir le même joueur deux fois</red>.`
            ],
            en: [
                `The Devil's Advocate chooses a player. During the <red>next day</red>, that player is immune to execution.`,
                `The Devil's Advocate <red>cannot choose the same player twice</red>.`
            ]
        },
        details: [{
            title: {
                pt: `Se envenenado:`,
                fr: `Si empoisonné :`,
                en: `If poisoned:`
            },
            description: {
                pt: `Se o jogador escolhido for nomeado, é executado imediatamente.`,
                fr: `Si le joueur choisi est nommé, il est immédiatement exécuté.`,
                en: `If the chosen player is nominated, they are immediately executed.`
            }
        }],
        objective: TRAVELLER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Em termos conceptuais, dir-se-ia que o Advogado do Diabo, a Advogada e o Juiz são muito semelhantes, mas, do ponto de vista do design visual das cartas, vê-se que são, na verdade, bastante diferentes.`,
                    fr: `Sur le plan conceptuel, on pourrait dire que l’Avocat du Diable, l’Avocate et le Juge se ressemblent beaucoup, mais du point de vue de la conception visuelle des cartes, on voit qu’ils sont en réalité assez différents.`,
                    en: `Conceptually, you might say the Devil's Advocate, Lawyer and Judge are very similar, but if you look at it from the point of view of visual card design you'll see they're actually quite different.`
                },
            },
        ],
        origin: {
            pt: [`Advogado do Diabo`, BOCT],
            fr: [`Avocat du Diable`, BOCT],
            en: [`Devil's Advocate`, BOCT]
        },
    },

    // t09 | Archangel
    "t09": {
        name: { pt: "Arcanjo", fr: "Archange", en: "Archangel" },
        mainDescription: {
            pt: [
                `<red>Duas vezes por jogo</red> o Arcanjo pode escolher uma personagem (e não um jogador).`,
                `Se a personagem escolhida for um Fantasma, o jogador regressa à vida. Se houver vários Fantasmas com essa personagem, é escolhido um ao acaso.`
            ],
            fr: [
                `<red>Deux fois par partie</red> l’Archange peut choisir un personnage (et non un joueur).`,
                `Si le personnage choisi est un Fantôme, le joueur revient à la vie. Si plusieurs Fantômes ont ce personnage, un seul est choisi au hasard.`
            ],
            en: [
                `<red>Twice per game</red> the Archangel may choose a character (not a player).`,
                `If the chosen character is a Ghost, the player comes back to life. If several Ghosts have that character, one is chosen at random.`
            ]
        },
        details: [{
            title: {
                pt: `Se envenenado:`,
                fr: `Si empoisonné :`,
                en: `If poisoned:`
            },
            description: {
                pt: `Ressuscita um Fantasma ao acaso, mesmo que a personagem escolhida esteja viva ou não esteja em jogo.`,
                fr: `Ressuscite un Fantôme au hasard, même si le personnage choisi est vivant ou absent de la partie.`,
                en: `Resurrects a random Ghost, even if the chosen character is alive or absent from the game.`
            }
        }],
        objective: TRAVELLER_OBJECTIVE,
        origin: WOTCT,
    },

    // t05 | Bone Collector
    "t05": {
        name: { pt: "Colecionador de Ossos", fr: "Collecteur d'Os", en: "Bone Collector" },
        mainDescription: {
            pt: [
                `<red>Uma vez por jogo</red>, durante o dia, o Colecionador de Ossos pode pedir ao Narrador para ganhar temporariamente o poder de um dos jogadores que morreu mais recentemente, sem saber o papel.`,
                `O poder copiado dura <red>um dia e uma noite</red>.`,
                `O seu objetivo não muda.`,
            ],
            fr: [
                `<red>Une fois par partie</red>, pendant la journée, le Collecteur d'Os peut demander au Meneur de gagner temporairement le pouvoir de l'un des joueurs morts le plus récemment, sans savoir le rôle.`,
                `Le pouvoir copié dure <red>une journée et une nuit</red>.`,
                `Son objectif ne change pas.`,
            ],
            en: [
                `<red>Once per game</red>, during the day, the Bone Collector may ask the Narrator to temporarily gain the power of one of the most recently deceased players, without knowing their role.`,
                `The copied power lasts for <red>one day and one night</red>.`,
                `His objective does not change.`
            ]
        },
        details: [{
            title: {
                pt: `Se envenenado:`,
                fr: `Si empoisonné :`,
                en: `If poisoned:`
            },
            description: {
                pt: `Efeito do personagem que está a copiar.`,
                fr: `Effet du personnage qu’il copie.`,
                en: `Uses the poisoned effect of the copied character.`
            }
        }],
        objective: TRAVELLER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Acredita que isto é perfeitamente ético. Não é como se ainda precisassem dos ossos. O quê, vão os mortos começar a sair dos túmulos?`,
                    fr: `Il estime que c’est parfaitement éthique. Ce n’est pas comme s’ils avaient encore besoin de leurs os. Quoi, les morts vont-ils commencer à sortir de leurs tombes ?`,
                    en: `He believes this is perfectly ethical. It's not like they need their bones anymore. What, are the dead going to start walking out of their tomb?`
                },
            },
        ],
        origin: {
            pt: [`Colecionador de Ossos`, BOCT],
            fr: [`Collecteur d'Os`, BOCT],
            en: [`Bone Collector`, BOCT]
        },
    },

    // t08 | Harlot
    "t08": {
        name: { pt: "Cortesã", fr: "Courtisane", en: "Harlot" },
        mainDescription: {
            pt: [
                `<red>Uma vez por jogo</red>, durante a noite, a Cortesã pode escolher um jogador vivo, que é então acordado.`,
                `Se pertencer a uma equipa diferente, o jogador muda para a equipa da Cortesã.`
            ],
            fr: [
                `<red>Une fois par partie</red>, durant la nuit, la Courtisane peut choisir un joueur vivant, qui est alors réveillé.`,
                `Si le joueur appartient à un camp différent, il rejoint celui de la Courtisane.`
            ],
            en: [
                `<red>Once per game</red>, during the night, the Harlot may choose a living player, who is then awakened.`,
                `If the player is of a different alignment, they switch to the Harlot’s alignment.`
            ]
        },
        details: [{
            title: {
                pt: `Se envenenada:`,
                fr: `Si empoisonnée :`,
                en: `If poisoned:`
            },
            description: {
                pt: `Muda para a equipa do jogador escolhido.`,
                fr: `Rejoint le camp du joueur choisi.`,
                en: `Switches to the chosen player’s alignment.`
            }
        }],
        objective: TRAVELLER_OBJECTIVE,
        origin: {pt: [`Cortesã`, BOCT], fr: [`Courtisane`, BOCT], en: [`Harlot`, BOCT]},
    },

    // t01 | Lawyer
    "t01": {
        name: { pt: "Advogada", fr: "Avocate", en: "Lawyer" },
        mainDescription: {
            pt: [`<red>Uma vez por jogo</red>, a Advogada pode anular ou escolher o resultado de uma nomeação, salvando o Acusado ou mandando-o executar.`],
            fr: [`<red>Une fois par partie</red>, l'Avocate peut annuler ou choisir le résultat d'une nomination, en sauvant l'Accusé ou en le faisant exécuter.`],
            en: [`<red>Once per game</red>, the Lawyer may override or choose the result of a nomination, saving the Accused or having them executed.`]
        },
        details: [{
            title: { pt: `Se envenenada:`, fr: `Si empoisonnée :`, en: `If poisoned:` },
            description: {
                pt: `Acontece o efeito contrário.`,
                fr: `L'effet inverse se produit.`,
                en: `The opposite result occurs.`
            }
        }],
        objective: TRAVELLER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `É uma mestre da retórica. Com persuasão suficiente, o Ilusionista parece um mero flautista quando comparado com o Paranoico que mata à machadada.`,
                    fr: `C’est une maîtresse de la rhétorique. Avec assez de persuasion, l’Illusionniste passe pour un simple flûtiste à côté du Paranoïaque qui tue à coups de hache.`,
                    en: `She is a master of rhetoric. With enough persuasion, the Illusionist seems like a mere flutist when compared to the axe-murdering Paranoid.`
                },
            },
        ],
        origin: {
            pt: [`Juiz`, BOCT],
            fr: [`Juge`, BOCT],
            en: [`Judge`, BOCT]
        },
    },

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
                    pt: `O Burocrata ficou muito ofendido com o sistema de votação arcaico do Tribunal. Tanto que nem questionou por que razão o tribunal desta aldeia, que, note-se, tem um Juiz, realiza votações públicas para decidir sobre execuções.`,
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

    // t10 | Medium
    "t10": {
        name: { pt: "Médium", fr: "Médium", en: "Medium" },
        mainDescription: {
            pt: [
                `Apenas os Fantasmas e o Médium podem votar e nomear no Tribunal.`,
            ],
            fr: [
                `Seuls les Fantômes et le Médium peuvent voter et nommer au Tribunal.`,
            ],
            en: [
                `Only Ghosts and the Medium may vote and nominate in the Tribunal.`,
            ],
        },
        details: [{
            title: { pt: `Se envenenado:`, fr: `Si empoisonné :`, en: `If poisoned:` },
            description: { pt: `O Tribunal decorre normalmente.`, fr: `Le Tribunal se déroule normalement.`, en: `The Tribunal proceeds as usual.` }
        }],
        objective: TRAVELLER_OBJECTIVE,
        lore: [{ text: {
            pt: `Ficou bastante surpreendido ao ver Fantasmas a vaguear por Freeburgo. Apesar desta comunicação bem estabelecida com os mortos, o Médium encontrou trabalho como porteiro do Tribunal.`,
            fr: `Il fut bien surpris de voir des Fantômes errer dans Freebourg. Malgré cette communication bien établie avec les morts, le Médium a trouvé du travail comme portier du Tribunal.`,
            en: `He was quite surprised by the sight of wandering Ghosts in the town of Freeborough. Despite this well-established communication with the dead, the Medium still found work as the courthouse doorman.` } }],
        origin: { pt: [`Voudon`, BOCT], fr: [`Voudon`, BOCT], en: [`Voudon`, BOCT] },
    },

    // ---- SEASONAL CHARACTERS -----------------------------------------

    // x01 | Santa Claus
    "x01": {
        name: { pt: "Pai Natal", fr: "Père Noël", en: "Santa Claus" },
        mainDescription: {
            pt: [
                `**Disponível durante o Natal — do início do Advento a 6 de janeiro.**`,
                `<red>Todas as noites</red>, o Pai Natal escolhe um jogador. Se estiver na lista dos bem-comportados (Aldeões), recebe um presente que lhe dá Imunidade Total durante o dia e a noite seguintes.`,
                `Se estiver na lista dos malcomportados (Criaturas Malvadas ou Personagens Independentes), recebe Carvão e não pode usar os seus poderes durante o dia e a noite seguintes.`,
                `Depois de dar Carvão duas vezes, o Pai Natal perde o seu poder.`,
                `O Pai Natal não descobre em que lista está o jogador escolhido.`,
            ],
            fr: [
                `**Disponible pendant Noël — du début de l’Avent au 6 janvier.**`,
                `<red>Toutes les nuits</red>, le Père Noël choisit un joueur. S’il figure sur la liste des enfants sages (Villageois), il reçoit un cadeau qui lui donne une Immunité totale pendant le jour et la nuit suivants.`,
                `S’il figure sur la liste des enfants turbulents (Créatures Maléfiques ou Personnages indépendants), il reçoit du Charbon et ne peut pas utiliser ses pouvoirs pendant le jour et la nuit suivants.`,
                `Après avoir donné du Charbon deux fois, le Père Noël perd son pouvoir.`,
                `Le Père Noël n’apprend pas sur quelle liste figure le joueur choisi.`,
            ],
            en: [
                `**Available during Christmas — from the beginning of Advent to January 6.**`,
                `<red>Every night</red>, Santa Claus chooses a player. If they are on the nice list (Villagers), they receive a gift of Full Immunity for the following day and night.`,
                `If they are on the naughty list (Evil Beings or Solo Characters), they receive Coal and cannot use their powers during the following day and night.`,
                `After giving Coal twice, Santa Claus loses his power.`,
                `Santa Claus does not learn which list the chosen player is on.`,
            ],
        },
        details: [{
            title: { pt: `Se envenenado:`, fr: `Si empoisonné :`, en: `If poisoned:` },
            description: {
                pt: `Oferece carvão aos bem-comportados e imunidade aos malcomportados.`,
                fr: `Offre du charbon aux enfants sages et une immunité aux enfants pas sages.`,
                en: `Gives Coal to the nice list and Full Immunity to the naughty list.` }
        }],
        objective: VILLAGER_OBJECTIVE,
        lore: [{ text: {
            pt: `É realmente triste ver tantas crianças malcomportadas. Especialmente quando já gastou a maior parte do carvão a aquecer a sua casa.`,
            fr: `Il est vraiment triste de voir autant d’enfants pas sages. Surtout quand il a déjà utilisé la majeure partie de son charbon pour chauffer sa maison.`,
            en: `It is truly saddening to see so many naughty children. Especially when he has already used most of the coal to heat his home.` } }],
        origin: WOTCT,
    },

    // ---- LAME CHARACTERS -----------------------------------------

    // l01 | Ordinary Townsfolk
    "l01": {
        name: { pt: "Aldeão Triste", fr: "Villageois Triste", en: "Ordinary Townsfolk" },
        mainDescription: {
            pt: [
                `O Aldeão Triste não tem poder especial.`,
            ],
            fr: [
                `Le Villageois Triste n'a aucun pouvoir spécial.`,
            ],
            en: [
                `The Ordinary Townsfolk has no special power.`
            ]
        },
        details: [],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            {
                text: {
                    pt: `Uma alma simples a viver uma vida sem graça. Ou a morrer, neste caso.`,
                    fr: `Une âme ordinaire qui mène une vie bien terne. Ou qui en meurt, en l'occurrence.`,
                    en: `Just a simple soul living a dreary life. Or dying one, as the case may be.`
                },
            },
        ],
        origin: {
            pt: [`Aldeão`, WOMH],
            fr: [`Villageois`, WOMH],
            en: [`Villager`, WOMH]
        },
    },

    // l02 | Wild Child
    "l02": {
        name: { pt: "Criança Selvagem", fr: "Enfant Sauvage", en: "Wild Child" },
        mainDescription: {
            pt: [
                `<red>Na segunda noite</red>, a Criança Selvagem escolhe um jogador como Pai Adotivo.`,
                `<red>Se o Pai Adotivo morrer</red>, a Criança Selvagem, se transforma em Lobisomem.`,
            ],
            fr: [
                `<red>La deuxième nuit</red>, l’Enfant Sauvage choisit un joueur comme Père Adoptif.`,
                `<red>Si le Père Adoptif meurt</red>, l’Enfant Sauvage se transforme en Loup-garou.`,
            ],
            en: [
                `<red>On the second night</red>, the Wild Child chooses a player as an Adoptive Parent.`,
                `<red>If the Adoptive Parent dies</red>, the Wild Child becomes a Werewolf.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Torna-se num Lobisomem.`,
                    fr: `Se transforme en Loup-garou.`,
                    en: `Becomes a Werewolf.`
                }
            }
        ],
        objective: VILLAGER_FLEX_OBJECTIVE,
        origin: {
            pt: [`Criança Selvagem`, WOMH],
            fr: [`Enfant Sauvage`, WOMH],
            en: [`Wild Child`, WOMH]
        },
    },

    // l03 | Sisters
    "l03": {
        name: { pt: "Irmãs", fr: "Sœurs", en: "Sisters" },
        mainDescription: {
            pt: [
                `As Irmãs conhecem-se.`,
                `Se uma irmã for <red>executada</red>, a outra pode <red>escolher</red> se vingar, tornando-se uma Criatura Malvada.`,
            ],
            fr: [
                `Les Sœurs se connaissent.`,
                `Si une sœur est <red>exécutée</red>, l’autre peut <red>choisir</red> de se venger et devient une Créature Maléfique.`,
            ],
            en: [
                `The Sisters know each other.`,
                `If one Sister is <red>executed</red>, the other may <red>choose</red> revenge and become an Evil Being.`,
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenada enquanto Criatura Malvada:`,
                    fr: `Si l'une des Sœurs est empoisonnée en tant que Créature Maléfique :`,
                    en: `If poisoned while an Evil Being:`
                },
                description: {
                    pt: `Torna-se num Lobisomem.`,
                    fr: `Se transforme en Loup-garou.`,
                    en: `Becomes a Werewolf.`
                }
            }
        ],
        objective: VILLAGER_FLEX_OBJECTIVE,
        origin: {
            pt: [`Duas Irmãs`, WOMH],
            fr: [`Deux Sœurs`, WOMH],
            en: [`Two Sisters`, WOMH]
        },
    },

    // l04 | Brothers
    "l04": {
        name: { pt: "Irmãos", fr: "Frères", en: "Brothers" },
        mainDescription: {
            pt: [
                `Os Irmãos conhecem-se.`, `Enquanto pelo menos dois irmãos sobreviverem à noite, nenhum morre.`,
            ],
            fr: [
                `Les Frères se connaissent.`, `Tant qu’au moins deux survivent la nuit, aucun d’eux ne meurt.`,
            ],
            en: [
                `The Brothers know each other.`,
                `As long as at least two Brothers survive the night, none of them dies.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se qualquer um estiver envenenado:`,
                    fr: `Si n’importe quel Frère est empoisonné :`,
                    en: `If any Brother is poisoned:`
                },
                description: {
                    pt: `Morre na mesma.`,
                    fr: `Il meurt tout de même.`,
                    en: `That Brother dies anyway.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        lore: [
            { text: {
                pt: `Sabem que podem sempre refugiar-se em casa uns dos outros quando há ventos fortes ou ataques de Lobisomens.`,
                fr: `Ils savent qu’ils peuvent toujours se réfugier les uns chez les autres en cas de vents violents ou d’attaques de Loups-garous.`,
                en: `They know they can always run to one another's homes in case of heavy winds or Werewolf attacks.`
            } },
        ],
        origin: {
            pt: [`Três Irmãos`, WOMH],
            fr: [`Trois Frères`, WOMH],
            en: [`Three Brothers`, WOMH]
        },
    },

    // l05 | Astronomer
    "l05": {
        name: { pt: "Astrônomo", fr: "Astronome", en: "Astronomer" },
        mainDescription: {
            pt: [
                `Na noite seguinte à morte do Astrônomo, os Lobisomens não acordam, pois a Lua está triste.`,
            ],
            fr: [
                `La nuit qui suit la mort de l'Astronome, les Loups-garous ne se réveillent pas, car la Lune est triste.`,
            ],
            en: [
                `On the night after the Astronomer dies, the Werewolves do not wake up because the Moon is sad.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Sem efeito.`,
                    fr: `Sans effet.`,
                    en: `No effect.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        origin: {
            pt: [`Astrônomo`, WOMH],
            fr: [`Astronome`, WOMH],
            en: [`Astronomer`, WOMH]
        },
    },

    // l06 | Devout Servant
    "l06": {
        name: { pt: "Serva Devota", fr: "Servante Dévouée", en: "Devout Servant" },
        mainDescription: {
            pt: [
                `<red>Cada noite</red>, a Serva Devota é avisada sobre os jogadores <red>assassinados</red> e pode escolher salvar um deles.`,
                `Ao fazer isso, a Serva Devota <red>suicida-se</red>.`,
            ],
            fr: [
                `<red>Chaque nuit</red>, la Servante Dévouée voit les joueurs <red>assassinés</red> et peut choisir de sauver l’un d’entre eux.`,
                `Pour le faire, la Servante Dévouée <red>se suicide</red>.`,
            ],
            en: [
                `<red>Each night</red>, the Devout Servant is shown the players who were <red>assassinated</red> and may choose to save one of them.`,
                `To do so, the Devout Servant <red>commits suicide</red>.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenada:`,
                    fr: `Si empoisonnée :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Não salva o jogador.`,
                    fr: `Ne sauve pas le joueur.`,
                    en: `Does not save the player.`
                }
            }
        ],
        objective: VILLAGER_OBJECTIVE,
        origin: {
            pt: [`Serva Devota`, WOMH],
            fr: [`Servante Dévouée`, WOMH],
            en: [`Devout Servant`, WOMH]
        },
    },

} as const satisfies Record<RulebookCharacterId, RulebookCharacter>;

export type RulebookCharacterTypeId = "villager" | "evilBeing" | "werewolf" | "traveller" | "lover" | "traitor" | "betrayed" | "enemy" | "soldier";

export const RULEBOOK_CHARACTER_TYPES = {
    // ---- CHARACTER TYPES -----------------------------------------

    // Villagers
    villager: {
        name: {
            pt: `Aldeões`,
            fr: `Villageois`,
            en: `Villagers`
        },
        mainDescription: {
            pt: [
                `Assustados e desconfiados, os Aldeões mentem, tentam encontrar em quem podem confiar e usam os seus poderes para assassinar ou executar todos os Lobisomens e outras Criaturas Malvadas antes que esses consigam apoderar-se da Aldeia.`,
            ],
            fr: [
                `Effrayés et méfiants, les Villageois mentent, cherchent les personnes dignes de confiance et utilisent leurs pouvoirs pour assassiner ou exécuter tous les Loups-garous et autres Créatures Maléfiques avant que ceux-ci ne s'emparent du Village.`,
            ],
            en: [
                `Frightened and suspicious, the Villagers lie, try to determine whom they can trust, and use their powers to assassinate or execute every Werewolf and other Evil Being before those enemies take control of the Village.`
            ]
        },
        details: [],
        objective: VILLAGER_OBJECTIVE
    },

    // Evil Beings
    evilBeing: {
        name: {
            pt: `Criaturas Malvadas`,
            fr: `Créatures Maléfiques`,
            en: `Evil Beings`
        },
        mainDescription: {
            pt: [
                `Inclui todos os inimigos dos Aldeões: os Lobisomens e as outras Criaturas Malvadas.`,
                `O objetivo de todas as Criaturas Malvadas é o mesmo: matar todos os Aldeões, antes destes conseguirem encontrar todos os Lobisomens.`,
            ],
            fr: [
                `Inclut tous les ennemis des Villageois : les Loups-garous et les autres Créatures Maléfiques.`,
                `L’objectif de toutes les Créatures Maléfiques est le même : tuer tous les Villageois, avant que ces derniers ne trouvent tous les Loups-garous.`,
            ],
            en: [
                `Includes all enemies of the Villagers, whether they are Werewolves or other Evil Beings.`,
                `All Evil Beings share the same objective: kill all Villagers before the Villagers find every Werewolf.`
            ]
        },
        details: [],
        objective: EVIL_BEING_OBJECTIVE
    },

    // Werewolves
    werewolf: {
        name: {
            pt: `Lobisomens`,
            fr: `Loups-garous`,
            en: `Werewolves`
        },
        mainDescription: {
            pt: [
                `É o grupo que mais aterroriza os Aldeões.`,
                `Cada noite têm que escolher em unanimidade quem querem assassinar, tentando eliminar os Aldeões mais poderosos primeiro, com a ajuda das outras Criaturas Malvadas.`,
            ],
            fr: [
                `C’est le groupe qui terrorise le plus les Villageois.`,
                `Chaque nuit, ils doivent choisir à l’unanimité qui assassiner, en visant d’abord les Villageois les plus puissants avec l’aide des autres Créatures Maléfiques.`,
            ],
            en: [
                `The group that terrifies the Villagers most.`,
                `Each night, they must unanimously choose whom to assassinate, trying to eliminate the most powerful Villagers first with help from the other Evil Beings.`
            ]
        },
        details: [WEREWOLF_POISON_DETAIL],
        objective: EVIL_BEING_OBJECTIVE
    },

    // traveller
    traveller: {
        name: {
            pt: `Viajantes`,
            fr: `Voyageurs`,
            en: `Travellers`
        },
        mainDescription: {
            pt: [
                `Personagens poderosas e simples, destinadas a jogadores que chegam atrasados ou entram na partida mais tarde. Toda a Aldeia conhece a personagem do Viajante, mas não o seu alinhamento: cada Viajante tem **50% de probabilidade** de pertencer aos **Aldeões** ou às **Criaturas Malvadas**.`,
                `Um Viajante alinhado com as Criaturas Malvadas descobre quem são os Lobisomens.`,
                `Nenhuma personagem pode copiar um Viajante.`,
                `Durante o Tribunal, qualquer jogador vivo ou Fantasma pode nomear um Viajante para exílio. Para o exilar, são necessários os votos de metade de todos os jogadores, vivos ou mortos, com o resultado arredondado para cima. Os Viajantes não podem ser executados; o exílio ignora todas as imunidades.`,
                `Um Viajante exilado perde o poder. Para efeitos de participação e votação no Tribunal, continua a ser Fantasma, mas nunca conta como Fantasma para os poderes das personagens. O exílio não conta como assassinato nem como execução.`
            ],
            fr: [
                `Personnages puissants et simples, destinés aux joueurs qui arrivent en retard ou rejoignent la partie plus tard. Tout le Village connaît le personnage du Voyageur, mais pas son alignement : chaque Voyageur a 50 % de chances de rejoindre les **Villageois** ou les **Créatures Maléfiques**.`,
                `Un Voyageur aligné avec les Créatures Maléfiques découvre qui sont les Loups-garous.`,
                `Aucun personnage ne peut copier un Voyageur.`,
                `Pendant le Tribunal, tout joueur vivant ou Fantôme peut nommer un Voyageur pour l'exil. Pour l'exiler, il faut un nombre de voix égal à la moitié de tous les joueurs, vivants ou morts, arrondie à l'entier supérieur. Les Voyageurs ne peuvent pas être exécutés ; l'exil ignore toutes les immunités.`,
                `Un Voyageur exilé perd son pouvoir. Il reste un Fantôme pour la participation et le vote au Tribunal, mais jamais pour les pouvoirs des personnages. L'exil ne compte ni comme assassinat ni comme exécution.`
            ],
            en: [
                `Powerful, simple characters designed for players who arrive late or join the game after it has begun. The entire Village knows the Traveller's character, but not the Traveller's alignment: each Traveller has a 50% chance of joining the **Villagers** or the **Evil Beings**.`,
                `A Traveller aligned with the Evil Beings learns who the Werewolves are.`,
                `No character may copy a Traveller.`,
                `During the Tribunal, any living player or Ghost may nominate a Traveller for exile. Exile requires votes from half of all players, living or dead, rounded up. Travellers cannot be executed; exile ignores all immunity.`,
                `An exiled Traveller loses their power. They remain a Ghost for Tribunal participation and voting but never count as a Ghost for character powers. Exile does not count as assassination or execution.`
            ]
        },
        details: [],
        objective: TRAVELLER_OBJECTIVE
    },

    // Soldier
    soldier: {
        name: {
            pt: `Soldado`,
            fr: `Soldat`,
            en: `Soldier`
        },
        mainDescription: {
            pt: [
                `O Soldado é criado pelo Capitão.`,
                `<red>Uma vez morto</red>, será acordado na próxima noite para escolher <red>um</red> jogador que deverá assassinar.`,
            ],
            fr: [
                `Le Soldat est créé par le Capitaine.`,
                `<red>Une fois mort</red>, il sera réveillé la prochaine nuit et choisira <red>un</red> joueur qui sera assassiné.`,
            ],
            en: [
                `The Soldier is created by the Captain.`,
                `<red>After dying</red>, he wakes up the following night and chooses <red>one</red> player to assassinate.`
            ]
        },
        details: [
            {
                title: {
                    pt: `Se envenenado:`,
                    fr: `Si empoisonné :`,
                    en: `If poisoned:`
                },
                description: {
                    pt: `Sem efeito.`,
                    fr: `Sans effet.`,
                    en: `No effect.`
                }
            }
        ],
        objective: {
            pt: `Não muda.`,
            fr: `Ne change pas.`,
            en: `Does not change.`
        }
    },

    // Lover
    lover: {
        name: {
            pt: `Namorado`,
            fr: `Amoureux`,
            en: `Lover`
        },
        mainDescription: {
            pt: [
                `O Namorado conhece a identidade do outro Namorado.`,
                `Se um morrer, o outro suicida-se.`,
                `Se a vítima for imune ou for salva, ninguém morre.`,
                `Se o suicida for imune ou salvo, ele não morre.`,
            ],
            fr: [
                `Les Amoureux se connaissent.`,
                `Si l’un meurt, l’autre se suicide.`,
                `Si la victime de l’assassinat est immune ou sauvée, aucun des deux ne meurt.`,
                `Si le suicidaire est immune ou sauvé, seul lui survivra.`,
            ],
            en: [
                `The Lover knows the identity of the other Lover.`,
                `If one Lover dies, the other commits suicide.`,
                `If the assassination victim is immune or saved, neither Lover dies.`,
                `If the Lover who would commit suicide is immune or saved, that Lover survives.`
            ]
        },
        details: [],
        objective: {
            pt: `Os Namorados serem os únicos sobreviventes.`,
            fr: `Que les Amoureux soient les derniers survivants.`,
            en: `The Lovers must be the only survivors.`
        }
    },

    // Traitor
    traitor: {
        name: {
            pt: `Traidor`,
            fr: `Traître`,
            en: `Traitor`
        },
        mainDescription: {
            pt: [
                `O Traidor conhece a identidade do Amante Secreto.`,
                `Se um morrer, o outro suicida-se.`,
                `Se a vítima for imune ou for salva, ninguém morre.`,
                `Se o suicida for imune ou salvo, ele não morre.`,
            ],
            fr: [
                `Le Traître connaît l’Arnacœur.`,
                `Si l’un meurt, l’autre se suicide.`,
                `Si la victime de l’assassinat est immune ou sauvée, aucun des deux ne meurt.`,
                `Si le suicidaire est immune ou sauvé, seul lui survivra.`,
            ],
            en: [
                `The Traitor knows the identity of the Secret Lover.`,
                `If one dies, the other commits suicide.`,
                `If the assassination victim is immune or saved, neither dies.`,
                `If the player who would commit suicide is immune or saved, that player survives.`
            ]
        },
        details: [],
        objective: {
            pt: `O Amante Secreto e o Traidor serem os únicos sobreviventes.`,
            fr: `Que l’Arnacœur et le Traître soient les derniers survivants..`,
            en: `The Secret Lover and the Traitor must be the only survivors.`
        }
    },

    // Betrayed
    betrayed: {
        name: {
            pt: `Traído`,
            fr: `Trahi`,
            en: `Betrayed`
        },
        mainDescription: {
            pt: [
                `O Traído não sabe que é o Traído, continua a agir como um Namorado até o descobrir.`,
                `Se o Traidor ou o Amante Secreto morrerem, o Traído não morre.`,
            ],
            fr: [
                `Le Trahi ne sait pas qu’il est Trahi, continue d’agir comme un Amoureux tant qu’il ne le découvre pas.`,
                `Si le Traître ou l’Arnacœur meurt, le Trahi ne meurt pas.`,
            ],
            en: [
                `The Betrayed player does not know he is the Betrayed player and continues acting as a Lover until he discovers the betrayal.`,
                `If the Traitor or the Secret Lover dies, the Betrayed player does not die.`
            ]
        },
        details: [],
        objective: {
            pt: `O do papel original.`,
            fr: `Celui du rôle original.`,
            en: `The original role’s objective.`
        }
    },

    // Enemy
    enemy: {
        name: {
            pt: `Inimigo`,
            fr: `Ennemi`,
            en: `Enemy`
        },
        mainDescription: {
            pt: [
                `Se um Inimigo conseguir condenar o outro a <red>execução</red>, o primeiro recebe imunidade contra a próxima tentativa de <red>assassinato</red>.`,
                `<red>A cada vez que um dos Inimigos morre</red>, o Cupido Malvado é acordado para escolher um novo Inimigo para o sobrevivente.`,
            ],
            fr: [
                `Si un Ennemi parvient à faire <red>exécuter</red> l’autre, il gagne une immunité contre la prochaine tentative d’<red>assassinat</red>.`,
                `<red>Après la mort de chaque Ennemie</red>, le Méchant Cupidon est réveillé pour choisir un nouvel Ennemi pour le survivant.`,
            ],
            en: [
                `If one Enemy manages to have the other <red>executed</red>, the first gains immunity from the next <red>assassination</red> attempt.`,
                `<red>Whenever one Enemy dies</red>, Evil Cupid wakes up and chooses a new Enemy for the survivor.`
            ]
        },
        details: [],
        objective: {
            pt: `Não muda.`,
            fr: `Ne change pas.`,
            en: `Does not change.`
        }
    }
} as const satisfies Record<RulebookCharacterTypeId, Pick<RulebookCharacter, "mainDescription" | "details" | "objective"> & { name: LocalizedText }>;

// ============================================================================
// PRINTED NIGHT SCRIPTS — these also feed the analog character generator
// ============================================================================

export const RULEBOOK_NIGHT_SCRIPT = {
    // FIRST NIGHT — initial information and power setup; no deaths
    firstNight: [
        {
            id: "first-general.1",
            refs: ["general"],
            text: {
                pt: "Esta noite não terá mortos.",
                fr: `Cette nuit n’aura pas de morts.`,
                en: "There will be no deaths tonight."
            },
            digitalText: {
                fr: "Cette nuit n'aura pas de morts."
            }
        },
        {
            id: "first-general.2",
            refs: ["general"],
            text: {
                pt: `Lançar um d12.`,
                fr: `Lancer un d12.`,
                en: `Roll a d12.`
            }
        },

        {
            id: "first-t08",
            refs: ["t08"],
            text: {
                pt: "A {Cortesã} acorda e pode escolher um jogador. Se o jogador não for da mesma equipa, ele será acordado para saber que mudou de equipa.",
                fr: "La {Courtisane} se réveille et peut choisir un joueur. Si le joueur change de camp, le Narrateur le réveille et lui indique qu'il a changé de camp.",
                en: "The {Harlot} wakes up and may choose a player. If the player's alignment changes, the Narrator will wake them up and indicate their alignment changed."
            },
            digitalText: {
                en: "The {Harlot} wakes up and may choose a player. If their alignment changes, the Narrator wakes them up to tell them.",
                pt: "A {Cortesã} acorda e pode escolher um jogador. Se a equipa mudar, o Narrador acorda o jogador para o informar.",
                fr: "La {Courtisane} se réveille et peut choisir un joueur. Si son camp change, le Narrateur le réveille pour le lui annoncer."
            }
        },
        {
            id: "first-s01",
            refs: ["s01"],
            text: {
                pt: "O {Cupido} acorda e escolhe dois jogadores que serão {Namorados}. O {Cupido} adormece e os {Namorados} serão agora tocados e podem se conhecer. Se um Namorado morre, o outro se suicida. O objetivo dos {Namorados} e do {Cupido} é que os {Namorados} sejam os últimos sobreviventes. Enquanto os {Namorados} estiverem vivos, o jogo continua.",
                fr: "{Cupidon} se réveille et choisit deux joueurs qui seront {Amoureux}. {Cupidon} s’endort et les {Amoureux} seront maintenant touchés pour qu’ils se connaissent. Si un {Amoureux} meurt, l’autre se suicide. L’objectif des {Amoureux} et de {Cupidon} est que les {Amoureux} soient les derniers survivants. Tant que les {Amoureux} sont en vie, le jeu continue.",
                en: "{Cupid} wakes up and chooses two players who will become {Lovers}. {Cupid} goes back to sleep, and the {Lovers} are touched so they can wake up and get to know each other. If one Lover dies, the other commits suicide. The goal of the {Lovers} and {Cupid} is for the {Lovers} to be the last survivors. The game continues for as long as both {Lovers} are alive."
            },
            digitalText: {
                en: "{Cupid} wakes up and chooses two players who will become Lovers. {Cupid} goes back to sleep, and the Lovers are now touched so they can wake up and get to know each other. If one Lover dies, the other commits suicide. The goal of the Lovers and {Cupid} is for the Lovers to be the last survivors. The game continues for as long as both Lovers are alive.",
                fr: "Le {Cupidon} se réveille et choisit deux joueurs qui seront Amoureux. Le {Cupidon} s'endort et les Amoureux seront maintenant touchés et peuvent se connaître. Si un Amoureux meurt, l'autre se suicide. L'objectif des Amoureux et du {Cupidon} est que les Amoureux soient les derniers survivants. Tant que les Amoureux sont en vie, le jeu continue."
            }
        },
        {
            id: "first-m05",
            refs: ["m05"],
            text: {
                pt: "O {Cupido Malvado} acorda e escolhe dois jogadores que serão Inimigos. O {Cupido Malvado} adormece e os Inimigos serão tocados e podem se conhecer. Se um Inimigo consegue condenar o outro a execução, o primeiro recebe imunidade na próxima tentativa de assassinato.",
                fr: "Le {Méchant Cupidon} se réveille et choisit deux joueurs qui seront Ennemis. Le {Méchant Cupidon} s’endort et les Ennemis seront maintenant touchés pour qu’ils se connaissent. Si un Ennemi parvient à amener l’autre à exécution, le premier reçoit immunité contre le prochain assassinat.",
                en: "{Evil Cupid} wakes up and chooses two players who will become Enemies. {Evil Cupid} goes back to sleep, and the Enemies are touched so they can wake up and get to know each other. If one Enemy manages to have the other condemned to execution, the first gains immunity from the next assassination attempt."
            },
            digitalText: {
                fr: "Le {Méchant Cupidon} se réveille et choisit deux joueurs qui seront Ennemis. Le {Méchant Cupidon} s'endort et les Ennemis seront touchés et peuvent se connaître. Si un Ennemi parvient à faire condamner l'autre à l'exécution, le premier reçoit une immunité contre la prochaine tentative d'assassinat."
            }
        },
        {
            id: "first-l03",
            refs: ["l03"],
            text: {
                pt: "As {Irmãs} acordam para se conhecerem.",
                fr: "Les {Sœurs} se réveillent pour se connaître.",
                en: "The {Sisters} wake up to see each other."
            }
        },
        {
            id: "first-l04",
            refs: ["l04"],
            text: {
                pt: "Os {Irmãos} acordam para se conhecerem.",
                fr: "Les {Frères} se réveillent pour se connaître.",
                en: "The {Brothers} wake up to see each other."
            }
        },
        {
            id: "first-a04",
            refs: ["a04"],
            text: {
                pt: "O {Ator} acorda e escolhe um Ídolo cujo poder copiará quando o Ídolo morrer. Só lhe será revelado o poder do Ídolo, na noite a seguir à morte do Ídolo.",
                fr: "Le {Comédien} se réveille et choisit une Idole dont il copiera le pouvoir lorsque l’Idole mourra. Son nouveau rôle ne lui sera révélé que la nuit suivant la mort de l’Idole.",
                en: "The {Actor} wakes up and chooses an Idol whose power he will copy when the Idol dies. His new role is revealed only on the night after the Idol dies."
            },
            digitalText: {
                en: "The {Actor} wakes up and chooses an Idol whose power he will copy when the Idol dies. Their new role is revealed only on the night after the Idol dies.",
                fr: "Le {Comédien} se réveille et choisit une Idole dont il copiera le pouvoir lorsque l'Idole mourra. Son nouveau rôle ne lui sera révélé que la nuit suivant la mort de l'Idole."
            }
        },
        {
            id: "first-v23",
            refs: ["v23"],
            text: {
                pt: "O {Domador da Aranha} acorda e escolhe um jogador no qual tece uma teia de aranha. O {Domador da Aranha}, a cada noite, descobre quais personagens apontaram para esse jogador naquela noite.",
                fr: "Le {Maître de l'Araignée} se réveille et choisit un joueur sur lequel il tisse une toile d'araignée. Chaque nuit, le {Maître de l'Araignée} apprend quels personnages ont désigné ce joueur durant cette nuit.",
                en: "The {Spider Tamer} wakes up and chooses a player on whom to weave a spiderweb. Each night, the {Spider Tamer} learns which characters pointed at that player during the night."
            }
        },
        {
            id: "first-m07",
            refs: ["m07"],
            text: {
                pt: "A {Mãe dos Lobisomens} acorda e escolhe um jogador para amaldiçoar. Ela volta a dormir, depois o jogador amaldiçoado acorda e descobre que está amaldiçoado. O jogador amaldiçoado continuará a ser chamado, mas não poderá usar o seu poder. Para quebrar a Maldição, o jogador terá de nominar alguém no Tribunal.",
                fr: "La {Mère des Loups-garous} se réveille et choisit un joueur à maudire. Elle se rendort, puis le joueur maudit se réveille et apprend qu'il est maudit. Le joueur maudit continuera à être appelé, mais ne pourra pas utiliser son pouvoir. Pour briser la Malédiction, le joueur devra nommer quelqu'un au Tribunal.",
                en: "The {Mother of Werewolves} wakes up and chooses a player to curse. She goes back to sleep, then the cursed player wakes up and learns that they are cursed. The cursed player will continue to be called, but cannot use their power. To break the Curse, the player must nominate someone at the Tribunal."
            }
        },
        {
            id: "first-v03",
            refs: ["v03"],
            text: {
                pt: "O {Domador do Corvo} acorda e é-lhe revelado o número de Criaturas Malvadas que vivem na Aldeia.",
                fr: "Le {Maître du Corbeau} se réveille et apprend le nombre de Créatures Maléfiques en jeu.",
                en: "The {Raven Tamer} wakes up and learns how many Evil Beings are in play."
            },
            digitalText: {
                en: "The {Raven Tamer} wakes up and learns how many Evil Beings live in the Village.",
                fr: "Le {Maître du Corbeau} se réveille et apprend le nombre de Créatures Maléfiques qui vivent dans le Village."
            }
        },
        {
            id: "first-v28",
            refs: ["v28"],
            text: {
                pt: "O {Domador dos Cisnes} acorda e o Narrador mostra com os dedos quantos pares de Criaturas Malvadas vizinhas existem na Aldeia.",
                fr: "Le {Maître des Cygnes} se réveille et le Narrateur lui montre avec les doigts combien de paires de Créatures Maléfiques voisines se trouvent dans le Village.",
                en: "The {Swan Tamer} wakes up and the Narrator shows them with their fingers how many pairs of neighboring Evil Beings exist in the Village."
            },
            digitalText: {
                en: "The {Swan Tamer} wakes up and learns how many pairs of neighboring Evil Beings exist in the Village.",
                pt: "O {Domador dos Cisnes} acorda e descobre quantos pares de Criaturas Malvadas vizinhas existem na Aldeia.",
                fr: "Le {Maître des Cygnes} se réveille et apprend combien de paires de Créatures Maléfiques voisines se trouvent dans le Village."
            }
        },
        {
            id: "first-v30",
            refs: ["v30"],
            text: {
                pt: "O {Pastor} acorda e pode indicar dois outros jogadores, vivos ou mortos. O Narrador indica com o polegar se têm o mesmo alinhamento. Pode usar este poder duas vezes por jogo.",
                fr: "Le {Berger} se réveille et peut désigner deux autres joueurs, vivants ou morts. Le Narrateur indique du pouce s’ils ont le même alignement. Il peut utiliser ce pouvoir deux fois par partie.",
                en: "The {Shepherd} wakes up and may point at two other players, dead or alive. The Narrator indicates with a thumb signal whether they have the same alignment. He may use this power twice per game."
            }
        },
        {
            id: "first-v04",
            refs: ["v04"],
            text: {
                pt: "O {Domador da Raposa} acorda e indica três vizinhos. Será-lhe revelado, com o polegar, se um desses três jogadores é uma Criatura Malvada.",
                fr: "Le {Maître du Renard} se réveille et indique trois joueurs voisins. Il lui sera révélé, par le pouce, si oui ou non un des joueurs est une Créature Maléfique.",
                en: "The {Fox Tamer} wakes up and indicates three neighboring players. A thumb signal reveals whether at least one of those players is an Evil Being."
            },
            digitalText: {
                en: "The {Fox Tamer} wakes up and indicates three neighboring players. A thumbs-up or thumbs-down reveals whether at least one of those three players is an Evil Being.",
                fr: "Le {Maître du Renard} se réveille et indique trois voisins. Il lui sera révélé, par le pouce, si l'un de ces trois joueurs est une Créature Maléfique."
            }
        },
        {
            id: "first-v02",
            refs: ["v02"],
            text: {
                pt: "O {Urso} rosna/não rosna.",
                fr: "L’{Ours} grogne / ne grogne pas.",
                en: "The {Bear} growls / does not growl."
            },
            digitalText: {
                fr: "L'{Ours} grogne / ne grogne pas."
            }
        },
        {
            id: "first-v26",
            refs: ["v26"],
            text: {
                pt: "O {Domador do Macaco} acorda e escolhe um jogador cuja carta lhe será revelada.",
                fr: "Le {Maître du Singe} se réveille et choisit un joueur dont la carte lui sera révélée.",
                en: "The {Monkey Tamer} wakes up and chooses a player whose card will be revealed."
            }
        },
        {
            id: "first-v11",
            refs: ["v11"],
            text: {
                pt: "O {Chefe da Aldeia} acorda e escolhe um jogador que automaticamente terá 2 votos contra ele no próximo Tribunal.",
                fr: "L’{Ancien du Village} se réveille et choisit un joueur qui aura automatiquement deux votes contre lui au prochain Tribunal.",
                en: "The {Village Elder} wakes up and chooses a player who will automatically have 2 votes against them at the next Tribunal."
            },
            digitalText: {
                fr: "L'{Ancien du Village} se réveille et choisit un joueur qui aura automatiquement 2 votes contre lui au prochain Tribunal."
            }
        },
        {
            id: "first-t04",
            refs: ["t04"],
            text: {
                pt: "O {Advogado do Diabo} acorda e escolhe um jogador. Esse jogador fica imune a execução durante o próximo dia. O {Advogado do Diabo} não pode escolher o mesmo jogador duas vezes durante o jogo.",
                fr: "L'{Avocat du Diable} se réveille et choisit un joueur. Ce joueur est immunisé contre l'exécution pendant la journée suivante. L'{Avocat du Diable} ne peut pas choisir le même joueur deux fois pendant la partie.",
                en: "The {Devil's Advocate} wakes up and chooses a player. That player is immune to execution during the next day. The {Devil's Advocate} cannot choose the same player twice during the game."
            }
        },
        {
            id: "first-v29",
            refs: ["v29"],
            text: {
                pt: "O {Detetive Privado} acorda e escolhe três jogadores vizinhos e o Narrador indica quantos deles agiram nesta noite.",
                fr: "Le {Détective Privé} se réveille et choisit trois joueurs voisins et le Narrateur indique combien d'entre eux ont agi cette nuit.",
                en: "The {Private Investigator} wakes up and selects three neighboring players, and the Narrator indicates how many of them acted tonight."
            },
            digitalText: {
                en: "The {Private Investigator} wakes up and selects three neighboring living players. The Narrator shows how many of them acted tonight.",
                pt: "O {Detetive Privado} acorda e escolhe três jogadores vivos vizinhos. O Narrador indica quantos deles agiram nesta noite.",
                fr: "Le {Détective Privé} se réveille et choisit trois joueurs vivants voisins. Le Narrateur indique combien d’entre eux ont agi cette nuit."
            }
        },
        {
            id: "first-general.3",
            refs: ["general"],
            text: {
                pt: "No fim desta noite ouve-se um uivar. A Aldeia sabe então que os {Lobisomens} se revelaram e estão com fome. A Aldeia acorda desconfiada de toda a gente.",
                fr: "À la fin de la nuit, le Village entend le hurlement d'un loup. Les Villageois savent que les {Loups-garous} sont en ville et se réveillent méfiants.",
                en: "At the end of the night, a howl is heard. The Village knows that the {Werewolves} have revealed themselves and are hungry, and everyone wakes up suspicious."
            },
            digitalText: {
                en: "At the end of the night, a howl is heard. The Village now knows that the Werewolves have revealed themselves and are hungry. The Village wakes up suspicious of everyone.",
                fr: "À la fin de cette nuit, un hurlement se fait entendre. Le Village sait alors que les Loups-garous se sont révélés et qu'ils ont faim. Le Village se réveille méfiant envers tout le monde."
            }
        },
    ],
    // SECOND NIGHT — actions specific to the first normal night
    secondNight: [
        {
            id: "second-f01",
            refs: ["f01"],
            text: {
                pt: "O {Ladrão} acorda e escolhe com o polegar se quer jogar do lado dos Aldeões ou do lado dos {Lobisomens}.",
                fr: "Le {Voleur} se réveille et indique du pouce s'il veut rejoindre les Villageois ou les {Loups-garous}.",
                en: "The {Thief} wakes up and uses a thumb signal to choose whether to play for the Villagers or the {Werewolves}."
            },
            digitalText: {
                fr: "Le {Voleur} se réveille et choisit avec le pouce s'il veut jouer du côté des Villageois ou du côté des Loups-garous."
            }
        },
        {
            id: "second-f02",
            refs: ["f02"],
            text: {
                pt: "O {Espião} acorda e escolhe com o polegar se quer jogar do lado dos Aldeões ou do lado dos {Lobisomens}.",
                fr: "L'{Espion} se réveille et indique du pouce s'il veut rejoindre les Villageois ou les {Loups-garous}.",
                en: "The {Spy} wakes up and uses a thumb signal to choose whether to play for the Villagers or the {Werewolves}."
            },
            digitalText: {
                fr: "L'{Espion} se réveille et choisit du pouce s'il veut être du côté du Village ou des Loups-Garous."
            }
        },
        {
            id: "second-a02",
            refs: ["a02"],
            text: {
                pt: "O {Cão-Lobo} acorda e diz com o polegar se quer ser um Cão ou um {Lobisomem}. Se escolher ser um Cão vai indicar um dono, que vai ser tocado e que poderá acordar para conhecer o seu cachorro. É revelado ao Cão o papel do seu dono. A partir deste momento, o Cão acorda sempre com o seu dono e deve também usar o seu poder independentemente do dono. Se escolher ser um {Lobisomem}, pode voltar a dormir.",
                fr: "Le {Chien-loup} se réveille et choisit du pouce s’il veut devenir Chien ou {Loup-garou}. S’il choisit être Chien, il choisit ensuite un maître qui sera touché et se réveillera pour le connaître. Son rôle est révélé au Chien. Dès lors, le Chien se réveille avec son maître et agit sur ses pouvoirs indépendamment. S’il choisit être {Loup-garou}, il peut simplement se rendormir.",
                en: "The {Wolf-Dog} wakes up and uses a thumb signal to choose whether to become a Dog or a {Werewolf}. If Dog is chosen, the {Wolf-Dog} indicates an owner, who is touched and wakes up to meet their puppy. The owner’s role is revealed to the Dog. From then on, the Dog wakes up with the owner and uses the copied power independently. If {Werewolf} is chosen, the {Wolf-Dog} goes back to sleep."
            },
            digitalText: {
                en: "The {Wolf-Dog} wakes up and uses a thumb signal to choose whether to be a Dog or a Werewolf. If they choose Dog, they indicate an owner, who is touched and may wake up to meet their puppy. The owner's role is revealed to the Dog. From then on, the Dog always wakes up with their owner and must also use their power independently. If they choose Werewolf, they may go back to sleep.",
                fr: "Le {Chien-Loup} se réveille et indique avec le pouce s'il veut être un Chien ou un Loup-garou. S'il choisit d'être un Chien, il indiquera un maître, qui sera touché et qui pourra se réveiller pour connaître son chiot. Le rôle de son maître est révélé au Chien. À partir de ce moment, le Chien se réveille toujours avec son maître et doit aussi utiliser son pouvoir indépendamment de son maître. S'il choisit d'être un Loup-garou, il peut se rendormir."
            }
        },
        {
            id: "second-l02",
            refs: ["l02"],
            text: {
                pt: "A {Criança Selvagem} acorda e escolhe o seu Pai Adotivo. Se este morrer durante o jogo, a {Criança Selvagem} se tornará um {Lobisomem}.",
                fr: "L’{Enfant Sauvage} se réveille et choisit son Père Adoptif. Si celui-ci meurt pendant le jeu, l’{Enfant Sauvage} devient un {Loup-garou}.",
                en: "The {Wild Child} wakes up and chooses an Adoptive Parent. If that player dies during the game, the {Wild Child} becomes a {Werewolf}."
            },
            digitalText: {
                fr: "L'{Enfant Sauvage} se réveille et choisit son Père Adoptif. Si celui-ci meurt pendant le jeu, l'{Enfant Sauvage} deviendra un Loup-garou."
            }
        },
        {
            id: "second-general",
            refs: ["general"],
            text: {
                pt: "Os {Lobisomens} acordam e são-lhe apresentados as Criaturas Malvadas.",
                fr: "Les {Loups-garous} se réveillent et les Créatures Maléfiques leur sont présentées.",
                en: "The {Werewolves} wake up and are shown the Evil Beings."
            }
        },
        {
            id: "second-v31",
            refs: ["v31"],
            text: {
                pt: "(Apresentar também o {Vigarista} aos {Lobisomens} como um Aliado, sem o acordar.)",
                fr: "(Présenter également l’{Escroc} aux {Loups-garous} comme un Allié, sans le réveiller.)",
                en: "(Also show the {Fraud} to the {Werewolves} as an Ally, without waking him up.)"
            }
        }
    ],
    // NORMAL NIGHTS — recurring actions, in wake-up order
    normalNight: [
        {
            id: "normal-v33",
            refs: ["v33"],
            text: {
                en: "(Wake the {Butler} up with the second Villager)",
                pt: "(Acordar o {Mordomo} juntamente com o segundo Aldeão)",
                fr: "(Réveiller le {Majordome} avec le deuxième Villageois)",
            }
        },
        {
            id: "normal-general",
            refs: ["general"],
            text: {
                pt: `Lançar um d12.`,
                fr: `Lancer un d12.`,
                en: `Roll a d12.`
            }
        },
        {
            id: "normal-t02",
            refs: ["t02"],
            text: {
                pt: "O {Apostador} acorda, aponta para um grupo de jogadores e pergunta discretamente ao Narrador se um deles tem uma personagem específica.",
                fr: "Le {Parieur} se réveille, désigne un groupe de joueurs et demande discrètement au Meneur si l'un d'eux possède un personnage précis.",
                en: "The {Gambler} wakes up, points at a group of players, and discreetly asks the Narrator whether one of them has a specific character."
            }
        },
        {
            id: "normal-t08",
            refs: ["t08"],
            text: {
                pt: "A {Cortesã} acorda e pode escolher um jogador. Se o jogador não for da mesma equipa, ele será acordado para saber que mudou de equipa.",
                fr: "La {Courtisane} se réveille et peut choisir un joueur. Si le joueur change de camp, le Narrateur le réveille et lui indique qu'il a changé de camp.",
                en: "The {Harlot} wakes up and may choose a player. If the player's alignment changes, the Narrator will wake them up and indicate their alignment changed."
            },
            digitalText: {
                en: "The {Harlot} wakes up and may choose a player. If their alignment changes, the Narrator wakes them up to tell them.",
                pt: "A {Cortesã} acorda e pode escolher um jogador. Se a equipa mudar, o Narrador acorda o jogador para o informar.",
                fr: "La {Courtisane} se réveille et peut choisir un joueur. Si son camp change, le Narrateur le réveille pour le lui annoncer."
            }
        },
        {
            id: "normal-v18",
            refs: ["v18"],
            text: {
                pt: "Ressuscitar o jogador salvo pelo {Anjo}, se aplicável.",
                fr: "Ressusciter le joueur sauvé par l’{Ange}.",
                en: "Resurrect the player saved by the {Angel}, if applicable."
            }
        },
        {
            id: "normal-v07.1",
            refs: ["v07"],
            text: {
                pt: "LEMBRE-SE: se o {Cavaleiro Enferrujado} morreu durante o dia, assassinar o {Lobisomem} mais próximo durante o dia seguinte.",
                fr: "SOUVIENS-TOI : si le {Chevalier Rouillé} est mort pendant la journée, assassiner le {Loup-garou} le plus proche pendant la journée suivante.",
                en: "REMEMBER: If the {Rusted Knight} died during the day, assassinate the nearest {Werewolf} during the following day."
            }
        },
        {
            id: "normal-v23.1",
            refs: ["v23"],
            text: {
                pt: "(Se o jogador com a teia morreu) O {Domador da Aranha} acorda e escolhe um novo jogador no qual tece uma teia.",
                fr: "Si le joueur pris dans la toile est mort, le {Maître de l'Araignée} se réveille et choisit un nouveau joueur sur lequel il tisse sa toile.",
                en: "If the webbed player died, the {Spider Tamer} wakes up and chooses a new player on whom to weave the web."
            },
            digitalText: {
                en: "The {Spider Tamer} wakes up and chooses a new player on whom to weave a web.",
                pt: "O {Domador da Aranha} acorda e escolhe um novo jogador no qual tece uma teia.",
                fr: "Le {Maître de l'Araignée} se réveille et choisit un nouveau joueur sur lequel il tisse sa toile."
            }
        },
        {
            id: "normal-v08.1",
            refs: ["v08", "v08b"],
            text: {
                pt: "(Se o {Capuchinho Vermelho} foi executado) O {Caçador} acorda furioso e escolhe quem quer assassinar.",
                fr: "(Si le {Petit Chaperon Rouge} a été exécuté) Le {Chasseur} se réveille et indique qui il veut assassiner.",
                en: "If {Little Red Riding Hood} was executed, the {Hunter} wakes up furious and chooses whom to assassinate."
            },
            digitalText: {
                en: "({Little Red Riding Hood} was executed) The {Hunter} wakes up furious and chooses whom to assassinate.",
                pt: "(O {Capuchinho Vermelho} foi executado) O {Caçador} acorda furioso e escolhe quem quer assassinar.",
                fr: "({Petit Chaperon Rouge} a été exécuté) Le {Chasseur} se réveille furieux et choisit qui il veut assassiner."
            }
        },
        {
            id: "normal-v08.2",
            refs: ["v08"],
            text: {
                pt: "(Se o {Caçador} morreu) O Fantasma do {Caçador} acorda e escolhe quem quer assassinar.",
                fr: "(Si le {Chasseur} est mort) Le Fantôme du {Chasseur} se réveille et indique qui il veut assassiner.",
                en: "If the {Hunter} died, the {Hunter}’s Ghost wakes up and chooses whom to assassinate."
            },
            digitalText: {
                en: "(The {Hunter} died) The {Hunter}'s Ghost wakes up and chooses whom to assassinate.",
                pt: "(O {Caçador} morreu) O Fantasma do {Caçador} acorda e escolhe quem quer assassinar.",
                fr: "({Chasseur} est mort) Le Fantôme du {Chasseur} se réveille et choisit qui il veut assassiner."
            }
        },
        {
            id: "normal-v09.1",
            refs: ["v09"],
            text: {
                pt: "(Se o {SOLDADO} morreu) O Fantasma do {Soldado} acorda e escolhe quem quer assassinar.",
                fr: "(Si le {SOLDAT} est mort) Le Fantôme du {Soldat} se réveille et indique qui il veut assassiner.",
                en: "If the {Soldier} died, the {Soldier}'s Ghost wakes up and chooses whom to assassinate."
            },
            digitalText: {
                en: "(The SOLDIER died) The {Soldier}'s Ghost wakes up and chooses whom to assassinate.",
                pt: "(O SOLDADO morreu) O Fantasma do {Soldado} acorda e escolhe quem quer assassinar.",
                fr: "(Le SOLDAT est mort) Le Fantôme du {Soldat} se réveille et choisit qui il veut assassiner."
            }
        },
        {
            id: "normal-m09",
            refs: ["m09"],
            text: {
                en: "(If the {Jester} was executed) The {Jester}'s ghost wakes up and chooses one of his executioners to kill.",
                pt: "(Se o {Bobo} foi executado) O fantasma do {Bobo} acorda e escolhe um dos seus carrascos para matar.",
                fr: "(Si le {Bouffon} a été exécuté) Le fantôme du {Bouffon} se réveille et choisit l'un de ses bourreaux à tuer."
            },
            digitalText: {
                en: "The {Jester}'s ghost wakes up and chooses one of his executioners to kill.",
                pt: "O fantasma do {Bobo} acorda e escolhe um dos seus carrascos para matar.",
                fr: "Le fantôme du {Bouffon} se réveille et choisit l'un de ses bourreaux à tuer."
            }
        },
        {
            id: "normal-a04",
            refs: ["a04"],
            text: {
                pt: "O {Ator} acorda. Se o seu Ídolo morreu, é-lhe mostrado o papel ao qual irá responder de agora em diante, senão o {Ator} indica ao apontar outra pessoa se quer trocar de Ídolo.",
                fr: "Le {Comédien} se réveille. Si son Idol est mort, le rôle lui est révélé et il répondra à celui-ci dès lors. Sinon il peut indiquer un joueur s’il souhaite changer d’Idol.",
                en: "The {Actor} wakes up. If the Idol died, his copied role is revealed and he answers to that role from then on. Otherwise, he points at another player to indicate whether he wants to change Idols."
            },
            digitalText: {
                en: "The {Actor} wakes up. If their Idol has died, they are shown the role they will answer to from now on. Otherwise, the {Actor} points at another player to indicate whether they want to change Idols.",
                fr: "Le {Comédien} se réveille. Si son Idole est morte, le rôle auquel il répondra désormais lui est montré, sinon le {Comédien} indique, en pointant une autre personne, s'il veut changer d'Idole."
            }
        },
        {
            id: "normal-m05",
            refs: ["m05"],
            text: {
                pt: "(Se um Inimigo morrer) O {Cupido Malvado} acorda e escolhe um segundo Inimigo.",
                fr: "(Si un Ennemi meurt) Le {Méchant Cupidon} se réveille et choisit un nouvel ennemi.",
                en: "If an Enemy died, {Evil Cupid} wakes up and chooses a new Enemy."
            },
            digitalText: {
                en: "(An Enemy died) {Evil Cupid} wakes up and chooses a second Enemy. {Evil Cupid} goes back to sleep, and the Enemies are touched so they can wake up and get to know each other. If one Enemy manages to have the other condemned to execution, the first gains immunity from the next assassination attempt.",
                pt: "(Um Inimigo morreu) O {Cupido Malvado} acorda e escolhe um segundo Inimigo. O {Cupido Malvado} adormece e os Inimigos serão tocados e podem se conhecer. Se um Inimigo consegue condenar o outro a execução, o primeiro recebe imunidade na próxima tentativa de assassinato.",
                fr: "(Un Ennemi est mort) Le {Méchant Cupidon} se réveille et choisit un deuxième Ennemi. Le {Méchant Cupidon} s'endort et les Ennemis seront touchés et peuvent se connaître. Si un Ennemi arrive à faire condamner l'autre à l'exécution, le premier reçoit une immunité contre la prochaine tentative d'assassinat."
            }
        },
        {
            id: "normal-v16",
            refs: ["v16"],
            text: {
                pt: "O {Sonâmbulo} acorda e escolhe um jogador para visitar, uma vez a escolha feita, adormece na casa dessa pessoa. Essa pessoa vai ser tocada e sabe que mesmo se for chamada, não acordará.",
                fr: "Le {Somnambule} se réveille et indique quel joueur il visitera cette nuit. Une fois le choix fait, il s’endort chez le dernier. Cette personne sera touchée et saura que même si appelée, elle ne se réveillera pas.",
                en: "The {Sleepwalker} wakes up and chooses a player to visit. Once the choice is made, the {Sleepwalker} falls asleep at that player’s home. That player is touched and knows that even if called, they will not wake up."
            },
            digitalText: {
                en: "The {Sleepwalker} wakes up and chooses a player to visit. Once the choice is made, the {Sleepwalker} falls asleep in that player's home. That player is touched and knows that even if called, they will not wake up.",
                fr: "Le {Somnambule} se réveille et choisit un joueur à visiter. Une fois le choix fait, il s'endort dans la maison de cette personne. Cette personne sera touchée et saura que même si elle est appelée, elle ne se réveillera pas."
            }
        },
        {
            id: "normal-m07.1",
            refs: ["m07"],
            text: {
                pt: "A {Mãe dos Lobisomens} acorda. Se ninguém estiver amaldiçoado, escolhe um jogador para amaldiçoar. Se alguém já estiver amaldiçoado e ela ainda não tiver mudado de alvo, pode escolher outro jogador. O jogador amaldiçoado acorda e descobre que está amaldiçoado.",
                fr: "La {Mère des Loups-garous} se réveille. Si personne n’est maudit, elle choisit un joueur à maudire. Si quelqu’un est déjà maudit et qu’elle n’a encore jamais changé de cible, elle peut choisir un nouveau joueur à la place. Le joueur maudit se réveille et apprend qu’il est maudit.",
                en: "The {Mother of Werewolves} wakes up. If nobody is cursed, she chooses a player to curse. If somebody is already cursed and she has not changed her target before, she may choose a new player instead. The cursed player wakes up and learns that they are cursed."
            },
            digitalText: {
                fr: "La {Mère des Loups-garous} se réveille. Si personne n'est maudit, elle choisit un joueur à maudire. Si quelqu'un est déjà maudit et qu'elle n'a encore jamais changé de cible, elle peut choisir un nouveau joueur à la place. Le joueur maudit se réveille et apprend qu’il est maudit."
            }
        },
        {
            id: "normal-v15",
            refs: ["v15"],
            text: {
                pt: "O {Piromaníaco} acorda/não acorda. São-lhe mostradas as pessoas inocentadas no último Tribunal. Ele decide, ao indicar ou mostrar o polegar para baixo, se quer ou não incendiar a casa de uma delas.",
                fr: "Le {Pyromane} se réveille / ne se réveille pas. Les personnes innocentées au dernier Tribunal lui sont montrées. Il décide, en pointant ou par un pouce vers le bas, s’il veut brûler la maison d’un d’entre eux.",
                en: "The {Pyromaniac} wakes up / does not wake up. The players acquitted at the previous Tribunal are shown. By pointing at one of them or showing a thumbs-down, the {Pyromaniac} decides whether to set one of their homes on fire."
            },
            digitalText: {
                en: "The {Pyromaniac} wakes up. The players acquitted at the previous Tribunal are shown. By pointing at one of them or showing a thumbs-down, the {Pyromaniac} decides whether to set one of their homes on fire.",
                pt: "O {Piromaníaco} acorda. São-lhe mostradas as pessoas inocentadas no último tribunal. Ele decide, ao indicar ou mostrar o polegar para baixo, se quer ou não incendiar a casa de uma delas.",
                fr: "Le {Pyromane} se réveille. Les personnes innocentées au dernier Tribunal lui sont montrées. Il décide, en pointant ou en montrant le pouce vers le bas, s'il veut ou non incendier la maison de l'une d'elles."
            }
        },
        {
            id: "normal-e02",
            refs: ["e02"],
            text: {
                pt: "A {Bruxa Malvada} acorda e escolhe um jogador que irá envenenar esta noite.",
                fr: "La {Méchante Sorcière} se réveille et indique quel joueur elle souhaite empoisonner.",
                en: "The {Evil Witch} wakes up and chooses a player to poison tonight."
            },
            digitalText: {
                fr: "La {Méchante Sorcière} se réveille et choisit un joueur qu'elle empoisonnera cette nuit."
            }
        },
        {
            id: "normal-v24",
            refs: ["v24"],
            text: {
                pt: "O {Vinicultor} acorda e escolhe um jogador que irá envenenar mas que recebe imunidade.",
                fr: "Le {Vigneron} se réveille et indique quel joueur il souhaite empoisonner. Ce joueur bénéficiera également de l’immunité.",
                en: "The {Vintner} wakes up and chooses a player to poison. That player also receives immunity."
            },
            digitalText: {
                en: "The {Vintner} wakes up and chooses a player to poison; that player also receives immunity.",
                fr: "Le {Vigneron} se réveille et indique quel joueur il souhaite empoisonner. Le joueur reçoit également immunité."
            }
        },
        {
            id: "normal-v20",
            refs: ["v20"],
            text: {
                pt: "A {Empregada} acorda e são-lhe reveladas as distâncias a todos os jogadores envenenados.",
                fr: "La {Domestique} se réveille et les distances jusqu'à tous les joueurs empoisonnés lui sont révélées.",
                en: "The {Housemaid} wakes up and learns the distances to all poisoned players."
            }
        },
        {
            id: "normal-v12",
            refs: ["v12"],
            text: {
                pt: "A {Cigana} acorda e indica 3 vizinhos. Se um deles estiver envenenado, ele perde o veneno e a {Cigana} passa a estar envenenada.",
                fr: "La {Gitane} se réveille et indique trois joueurs voisins. Si l’un d’eux est empoisonné, il perd son poison et la {Gitane} devient empoisonnée.",
                en: "The {Gypsy} wakes up and indicates three neighboring players. If one is poisoned, that player loses the poison and the {Gypsy} becomes poisoned."
            },
            digitalText: {
                en: "The {Gypsy} wakes up and indicates 3 neighboring players. If one of them is poisoned, that player loses the poison and the {Gypsy} becomes poisoned instead.",
                fr: "La {Gitane} se réveille et indique 3 voisins. Si l'un d'eux est empoisonné, il perd le poison et la {Gitane} devient empoisonnée."
            }
        },
        {
            id: "normal-a06",
            refs: ["a06"],
            text: {
                pt: "O {Ilusionista} acorda e indica o jogador cuja a identidade será obstruída.",
                fr: "L’{Illusionniste} se réveille et indique un joueur dont l’identité sera offusquée.",
                en: "The {Illusionist} wakes up and indicates the player whose identity will be obscured."
            },
            digitalText: {
                fr: "L'{Illusionniste} se réveille et indique le joueur dont l'identité sera obstruée."
            }
        },
        {
            id: "normal-e04",
            refs: ["e04"],
            text: {
                pt: "(Se alguém morreu) A {Vidente} acorda e é-lhe revelado o papel dos mortos de ontem.",
                fr: "(Si quelqu’un est mort) La {Voyante} se réveille et les rôles des morts d’hier lui sont révélés.",
                en: "If someone died, the {Fortune Teller} wakes up and is shown the roles of those who died yesterday."
            },
            digitalText: {
                en: "(Someone died) The {Fortune Teller} wakes up and is shown the roles of those who died yesterday.",
                pt: "(Alguém morreu) A {Vidente} acorda e é-lhe revelado o papel dos mortos de ontem.",
                fr: "(Quelqu'un est mort) La {Voyante} se réveille et les rôles des morts d'hier lui sont révélés."
            }
        },
        {
            id: "normal-f02",
            refs: ["f02"],
            text: {
                pt: "O {Espião} acorda e é-lhe revelado um papel em jogo.",
                fr: "L’{Espion} se réveille et un rôle en jeu lui est révélé.",
                en: "The {Spy} wakes up and is shown a role that is in play."
            },
            digitalText: {
                fr: "L'{Espion} se réveille et un rôle en jeu lui est révélé."
            }
        },
        {
            id: "normal-v03",
            refs: ["v03"],
            text: {
                pt: "O {Domador do Corvo} acorda e é-lhe revelado o número de Criaturas Malvadas que ainda vivem na Aldeia (ou o {Corvo} está confuso).",
                fr: "Le {Maître du Corbeau} se réveille et apprend le nombre de Créatures Maléfiques en jeu. (ou si le {Corbeau} est confus)",
                en: "The {Raven Tamer} wakes up and learns how many Evil Beings are still alive in the Village (or the {Raven} is confused)."
            },
            digitalText: {
                fr: "Le {Maître du Corbeau} se réveille et apprend le nombre de Créatures Maléfiques qui vivent encore dans le Village (ou le {Corbeau} est confus)."
            }
        },
        {
            id: "normal-v28",
            refs: ["v28"],
            text: {
                pt: "O {Domador dos Cisnes} acorda e o Narrador mostra com os dedos quantos pares de Criaturas Malvadas vizinhas existem na Aldeia.",
                fr: "Le {Maître des Cygnes} se réveille et le Narrateur lui montre avec les doigts combien de paires de Créatures Maléfiques voisines se trouvent dans le Village.",
                en: "The {Swan Tamer} wakes up and the Narrator shows them with their fingers how many pairs of neighboring Evil Beings exist in the Village."
            },
            digitalText: {
                en: "The {Swan Tamer} wakes up and learns how many pairs of neighboring Evil Beings exist in the Village.",
                pt: "O {Domador dos Cisnes} acorda e descobre quantos pares de Criaturas Malvadas vizinhas existem na Aldeia.",
                fr: "Le {Maître des Cygnes} se réveille et apprend combien de paires de Créatures Maléfiques voisines se trouvent dans le Village."
            }
        },
        {
            id: "normal-v30",
            refs: ["v30"],
            text: {
                pt: "O {Pastor} acorda e pode indicar dois outros jogadores, vivos ou mortos. O Narrador indica com o polegar se têm o mesmo alinhamento. Pode usar este poder duas vezes por jogo.",
                fr: "Le {Berger} se réveille et peut désigner deux autres joueurs, vivants ou morts. Le Narrateur indique du pouce s’ils ont le même alignement. Il peut utiliser ce pouvoir deux fois par partie.",
                en: "The {Shepherd} wakes up and may point at two other players, dead or alive. The Narrator indicates with a thumb signal whether they have the same alignment. He may use this power twice per game."
            }
        },
        {
            id: "normal-v04",
            refs: ["v04"],
            text: {
                pt: "O {Domador da Raposa} acorda e indica três vizinhos. Será-lhe revelado, com o polegar, se um desses três jogadores é uma Criatura Malvada (ou se a {Raposa} está confusa).",
                fr: "Le {Maître du Renard} se réveille et indique trois joueurs voisins. Il lui sera révélé, par le pouce, si oui ou non un des joueurs est une Créature Maléfique. (ou si le {Renard} est confus)",
                en: "The {Fox Tamer} wakes up and indicates three neighboring players. A thumb signal reveals whether at least one of those players is an Evil Being, or the {Fox} is confused."
            },
            digitalText: {
                en: "The {Fox Tamer} wakes up and indicates three neighboring players. A thumb signal reveals whether at least one of those three players is an Evil Being (or the {Fox} is confused).",
                fr: "Le {Maître du Renard} se réveille et indique trois voisins. Il lui sera révélé, par le pouce, si l'un de ces trois joueurs est une Créature Maléfique (ou si le {Renard} est confus)."
            }
        },
        {
            id: "normal-v02",
            refs: ["v02"],
            text: {
                pt: "O {Urso} rosna/não rosna (/está confuso).",
                fr: "L’{Ours} grogne / ne grogne pas. (/ est confus)",
                en: "The {Bear} growls / does not growl (/ is confused)."
            },
            digitalText: {
                fr: "L'{Ours} grogne / ne grogne pas (/ est confus)."
            }
        },
        {
            id: "normal-v11",
            refs: ["v11"],
            text: {
                pt: "O {Chefe da Aldeia} acorda e escolhe um jogador que automaticamente terá 2 votos contra ele no próximo Tribunal.",
                fr: "L’{Ancien du Village} se réveille et choisit un joueur qui aura automatiquement deux votes contre lui au prochain Tribunal.",
                en: "The {Village Elder} wakes up and chooses a player who will automatically have 2 votes against them at the next Tribunal."
            },
            digitalText: {
                fr: "L'{Ancien du Village} se réveille et choisit un joueur qui aura automatiquement 2 votes contre lui au prochain Tribunal."
            }
        },
        {
            id: "normal-t04",
            refs: ["t04"],
            text: {
                pt: "O {Advogado do Diabo} acorda e escolhe um jogador que ainda não tenha escolhido. Esse jogador fica imune a execução durante o próximo dia.",
                fr: "L'{Avocat du Diable} se réveille et choisit un joueur qu'il n'a pas encore choisi. Ce joueur est immunisé contre l'exécution pendant la journée suivante.",
                en: "The {Devil's Advocate} wakes up and chooses a player they have not previously chosen. That player is immune to execution during the next day."
            }
        },
        {
            id: "normal-f01",
            refs: ["f01"],
            text: {
                pt: "O {Ladrão} acorda e indica a quem quer retirar o voto no próximo Tribunal.",
                fr: "Le {Voleur} se réveille et indique à qui il souhaite voler le vote au prochain Tribunal.",
                en: "The {Thief} wakes up and indicates whose vote will be removed at the next Tribunal."
            },
            digitalText: {
                fr: "Le {Voleur} se réveille et indique à qui il veut retirer le vote au prochain Tribunal."
            }
        },
        {
            id: "normal-v09.2",
            refs: ["v09"],
            text: {
                pt: "O {Capitão} acorda e escolhe um jogador que será um {SOLDADO} durante esta noite e o próximo dia.",
                fr: "Le {Capitaine} se réveille et indique le joueur qui sera un {SOLDAT} pendant un jour et une nuit.",
                en: "The {Captain} wakes up and chooses a player who will be a {Soldier} during this night and the following day."
            },
            digitalText: {
                en: "The {Captain} wakes up and chooses a player who will be a SOLDIER during this night and the following day.",
                fr: "Le {Capitaine} se réveille et choisit un joueur qui sera un SOLDAT pendant cette nuit et le jour suivant."
            }
        },
        {
            id: "normal-s01",
            refs: ["s01"],
            text: {
                pt: "O {Cupido} acorda e decide com o polegar se quer usar uma das suas duas flechas de proteção para dar imunidade aos {Namorados} esta noite.",
                fr: "{Cupidon} se réveille et indique s’il veut utiliser une de ses deux flèches de protection pour donner immunité aux {Amoureux}.",
                en: "{Cupid} wakes up and uses a thumb signal to decide whether to spend one of the two protective arrows to grant the {Lovers} immunity tonight."
            },
            digitalText: {
                en: "{Cupid} wakes up and uses a thumb signal to decide whether to spend one of their two protective arrows to grant the Lovers immunity tonight.",
                fr: "Le {Cupidon} se réveille et décide avec le pouce s'il veut utiliser l'une de ses deux flèches de protection pour donner une immunité aux Amoureux cette nuit."
            }
        },
        {
            id: "normal-as01b",
            refs: ["as01b"],
            text: {
                pt: "O {Amante Secreto} acorda e aponta para um jogador, e será revelado se é um dos {Namorados}.",
                fr: "L’Arnaœur se réveille et indique un joueur. Il apprend s’il s’agit d’un des {Amoureux}.",
                en: "The {Secret Lover} wakes up and points at a player, then learns whether that player is one of the {Lovers}."
            },
            digitalText: {
                en: "The {Secret Lover} wakes up and points at a player; it is revealed whether that player is one of the Lovers. If so, that Lover is touched and may wake up to learn the identity of their new Lover, who replaces the previous Lover.",
                pt: "O {Amante Secreto} acorda e aponta para um jogador, e será revelado se é um dos Namorados. Se for o caso, esse Namorado será tocado e pode acordar para lhe ser revelado o seu Amante, que substitui o antigo Namorado.",
                fr: "L'{Arnacœur} se réveille et pointe un joueur, et il lui sera révélé s'il s'agit de l'un des Amoureux. Si c'est le cas, cet Amoureux sera touché et pourra se réveiller pour découvrir son Amant, qui remplace l'ancien Amoureux."
            }
        },

        {
            id: "normal-v17",
            refs: ["v17"],
            text: {
                pt: "O {Salvador} acorda e indica quem será imune durante esta noite.",
                fr: "Le {Sauveur} se réveille et choisit qui sera immunisé durant cette nuit.",
                en: "The {Saviour} wakes up and chooses who will be immune during this night."
            },
            digitalText: {
                en: "The {Saviour} wakes up and indicates who will be immune during this night and the following day.",
                pt: "O {Salvador} acorda e indica quem será imune durante esta noite e o dia.",
                fr: "Le {Sauveur} se réveille et indique qui sera immunisé pendant cette nuit et le jour."
            }
        },
        {
            id: "normal-v22",
            refs: ["v22"],
            text: {
                pt: "O {Pedro} acorda (todas as noites). Se ele acusou alguém em Tribunal, é-lhe indicado se essas pessoas são {Lobisomens}. Relembro que o {Pedro} não pode levar a mesma pessoa a Tribunal duas vezes.",
                fr: "L’{Enfant} se réveille (toutes les nuits). S’il a accusé quelqu’un au dernier Tribunal, il apprend s’il s’agissait d’un {Loup-garou}. Je rappelle que l’{Enfant} ne peut pas accuser une même personne au Tribunal deux fois.",
                en: "The {Boy} wakes up every night. If the {Boy} accused anyone at the Tribunal, the Narrator indicates whether those players are {Werewolves}. Remember that the {Boy} cannot bring the same player to the Tribunal twice."
            },
            digitalText: {
                en: "The {Boy} wakes up every night. If they accused anyone at the Tribunal, they are told whether those players are Werewolves. Remember that the {Boy} cannot bring the same player to the Tribunal twice.",
                fr: "L'{Enfant} se réveille (toutes les nuits). S'il a accusé quelqu'un au Tribunal, il lui est indiqué si ces personnes sont des Loups-garous. Je rappelle que l'{Enfant} ne peut pas amener la même personne au Tribunal deux fois."
            }
        },
        {
            id: "normal-e01",
            refs: WEREWOLF_ROLES,
            text: {
                pt: "Os {Lobisomens} acordam e escolhem em conjunto uma vítima que irão tentar assassinar esta noite. / Se qualquer {Lobisomem} estiver envenenado, a caça acontece normalmente, mas o ataque não assassina a vítima. / Se o Astrónomo morreu na noite anterior, os {Lobisomens} não acordam.",
                fr: "Les {Loups-garous} se réveillent et choisissent ensemble une victime qu’ils tenteront d’assassiner cette nuit. / Si un {Loup-garou} est empoisonné, la chasse se déroule normalement, mais l’attaque n’assassine pas la victime. / Si l’{Astronome} est mort la nuit précédente, les {Loups-garous} ne se réveillent pas.",
                en: "The {Werewolves} wake up and jointly choose a victim they will attempt to assassinate tonight. / If any {Werewolf} is poisoned, the hunt proceeds normally, but the attack does not assassinate the victim. / If the {Astronomer} died the previous night, the {Werewolves} do not wake up."
            },
            digitalText: {
                en: "The {Werewolves} wake up and jointly choose a victim to assassinate tonight.",
                pt: "Os {Lobisomens} acordam e escolhem em conjunto uma vitima que irão assassinar esta noite.",
                fr: "Les {Loups-garous} se réveillent et choisissent ensemble une victime qu'ils assassineront cette nuit."
            }
        },
        {
            id: "normal-m08",
            refs: ["m08"],
            text: { en: "(If the {Werewolf}'s Cub died, the {Werewolves} may choose a second victim.)", pt: "(Se a {Cria de Lobisomem} morreu, os {Lobisomens} podem escolher uma segunda vítima.)", fr: "(Si le {Louveteau-Garou} est mort, les {Loups-garous} peuvent choisir une deuxième victime.)" },
            digitalText: {
                en: "(The {Werewolf Cub} died, the {Werewolves} may choose a second victim.)",
                pt: "(A {Cria de Lobisomem} morreu, os {Lobisomens} podem escolher uma segunda vítima.)",
                fr: "(Le {Louveteau-Garou} est mort, les {Loups-garous} peuvent choisir une deuxième victime.)"
            }
        },
        {
            id: "normal-m01",
            refs: ["m01"],
            text: {
                pt: "O {Lobisomem Mau} acorda e escolhe com o polegar se quer se mascarar de Avózinha esta noite e dia, ou não. Pode usar esse poder duas vezes durante todo o jogo.",
                fr: "Le {Méchant Loup-garou} se réveille et indique du pouce s’il veut ou non se déguiser en Grand-maman aujourd’hui. Il ne peut utiliser ce pouvoir que deux fois par jeu.",
                en: "The {Big Bad Werewolf} wakes up and uses a thumb signal to choose whether to disguise himself as Grandmother for this night and day. He may use this power twice during the game."
            },
            digitalText: {
                en: "The {Big Bad Werewolf} wakes up and uses a thumb signal to choose whether to disguise himself as Grandmother for this night and day. This power may be used twice during the game.",
                fr: "Le {Méchant Loup-garou} se réveille et choisit avec le pouce s'il veut se déguiser en Grand-mère cette nuit et ce jour, ou non. Il peut utiliser ce pouvoir deux fois pendant toute la partie."
            }
        },
        {
            id: "normal-m02",
            refs: ["m02"],
            text: {
                pt: "O {Lobisomem Vidente} acorda/não acorda se envenenado e decide com o polegar se quer salvar a vítima para ver o seu papel ou deixá-la morrer.",
                fr: "Le {Loup-garou Voyant} se réveille / ne se réveille pas si empoisonné. Il indique du pouce s’il veut sauver la victime pour savoir son rôle ou la laisser mourir.",
                en: "The {Werewolf Seer} wakes up / does not wake up if poisoned and uses a thumb signal to decide whether to save the victim and see the victim's role, or allow the assassination to proceed."
            },
            digitalText: {
                en: "The {Werewolf Seer} wakes up and uses a thumb signal to decide whether to save the victim and see their role, or let them die.",
                pt: "O {Lobisomem Vidente} acorda e decide com o polegar se quer salvar a vítima para ver o seu papel ou deixá-la morrer.",
                fr: "Le {Loup-garou Voyant} se réveille et décide avec le pouce s'il veut sauver la victime pour voir son rôle ou la laisser mourir."
            }
        },
        {
            id: "normal-m03",
            refs: ["m03"],
            text: {
                pt: "O {Lobisomem Vampiro} acorda/não acorda se salvo pela {Vidente} ou se envenenado e diz com o polegar se quer transformar a vítima em {Lobisomem}.",
                fr: "Le {Loup-garou Vampire} se réveille / ne se réveille pas si empoisonné ou si la victime a été sauvée par le {Loup-garou Voyant}. Il indique du pouce s’il veut transformer la victime en {Loup-garou}.",
                en: "The {Vampire Werewolf} wakes up / does not wake up if poisoned or if the victim was saved by the {Werewolf Seer}, then uses a thumb signal to decide whether to turn the victim into a {Werewolf}."
            },
            digitalText: {
                en: "The {Vampire Werewolf} wakes up and uses a thumb signal to decide whether to turn the victim into a Werewolf. If so, the victim is touched and will wake up with the Werewolves from now on. The victim uses a thumb signal to choose whether to keep their powers.",
                pt: "O {Lobisomem Vampiro} acorda e diz com o polegar se quer transformar a vítima em Lobisomem. Se for o caso, a vítima será tocada, e passará a acordar sempre com os Lobisomens. A vítima diz com o polegar se quer guardar os seus poderes ou não.",
                fr: "Le {Loup-garou Vampire} se réveille et indique avec le pouce s'il veut transformer la victime en Loup-garou. Si c'est le cas, la victime sera touchée et commencera à se réveiller toujours avec les Loups-garous. La victime indique avec le pouce si elle veut garder ses pouvoirs ou non."
            }
        },
        {
            id: "normal-s02",
            refs: ["s02"],
            text: {
                pt: "(A cada 3 noites) o {Lobisomem Branco} acorda e escolhe um {Lobisomem} para assassinar. Se for o único {Lobisomem}, escolhe outro jogador para assassinar.",
                fr: "(Toutes les 3 nuits) le {Loup-garou Blanc} se réveille et choisit un {Loup-garou} à assassiner. S'il est le seul {Loup-garou}, il choisit un autre joueur à assassiner.",
                en: "(Every 3 nights) the {White Werewolf} wakes up and chooses a {Werewolf} to assassinate. If he is the only {Werewolf}, he chooses one additional player to assassinate."
            },
            digitalText: {
                en: "(Every 3 nights) The {White Werewolf} wakes up and chooses a Werewolf to kill.",
                pt: "(A cada 3 noites) O {Lobisomem Branco} acorda e escolhe o Lobisomem que quer matar.",
                fr: "(Toutes les 3 nuits) Le {Loup-garou Blanc} se réveille et choisit le Loup-garou qu'il veut tuer."
            }
        },
        {
            id: "normal-v27",
            refs: ["v27"],
            text: {
                pt: "(Assassinado pelos {Lobisomens} esta noite) O {Colosso} acorda, escolhe um jogador que agiu esta noite e assassina-o.",
                fr: "(Assassiné par les {Loups-garous} cette nuit) Le {Colosse} se réveille, choisit un joueur qui a agi cette nuit et l’assassine.",
                en: "(Assassinated by the {Werewolves} tonight) The {Colossus} wakes up, chooses a player who acted tonight, and assassinates them."
            },
            digitalText: {
                en: "(Killed by the Werewolves tonight) The {Colossus} wakes up and chooses a player who has acted tonight to assassinate.",
                pt: "(Assassinado pelos Lobisomens esta noite) O {Colosso} acorda e escolhe um jogador que agiu esta noite para assassinar.",
                fr: "(Tué par les Loups-garous cette nuit) Le {Colosse} se réveille et choisit un joueur qui a agi cette nuit pour l’assassiner."
            }
        },
        {
            id: "normal-v05",
            refs: ["v05"],
            text: {
                pt: "O {Domador dos Coelhos} ouviu os {Coelhos} assustados esta noite / [nada] (/os {Coelhos} estão confusos).",
                fr: "Le {Maître des Lapins} a entendu les {Lapins} effrayés cette nuit / [rien] (/ les {Lapins} sont confus).",
                en: "The {Bunny Tamer} heard the frightened {Bunnies} tonight / [nothing] (/ the {Bunnies} are confused)."
            },
            digitalText: {
                en: "The {Bunny Tamer} heard the frightened {Bunnies} tonight. / [nothing] (/ the {Bunnies} are confused)",
                pt: "O {Domador dos Coelhos} ouviu os {Coelhos} assustados esta noite. / [nada] (/os {Coelhos} estão confusos)",
                fr: "Le {Maître des Lapins} a entendu les {Lapins} effrayés cette nuit. / [rien] (/ les {Lapins} sont confus)"
            }
        },
        {
            id: "normal-v26",
            refs: ["v26"],
            text: {
                pt: "O {Domador do Macaco} acorda e escolhe um jogador cuja carta lhe será revelada. Se a personagem revelada for uma Criatura Malvada, o {Domador do Macaco} perde o seu poder.",
                fr: "Le {Maître du Singe} se réveille et choisit un joueur dont la carte lui sera révélée. Si le personnage révélé est une Créature Maléfique, le {Maître du Singe} perd son pouvoir.",
                en: "The {Monkey Tamer} wakes up and chooses a player whose card will be revealed. If the revealed character is an Evil Being, the {Monkey Tamer} loses his power."
            },
            digitalText: {
                en: "The {Monkey Tamer} wakes up and chooses a player whose card will be revealed. If the revealed character is an Evil Being, the {Monkey Tamer} loses their power."
            }
        },
        {
            id: "normal-v25",
            refs: ["v25"],
            text: {
                pt: "O {Padre} acorda. Se algum jogador, vivo ou Fantasma, quiser se confessar, revelando a sua carta ao {Padre}, pode levantar a mão. O {Padre} escolhe um desses jogadores, que será tocado para acordar. Ele vê quem é o {Padre} e mostra o seu papel.",
                fr: "Le {Prêtre} se réveille. Si un joueur, vivant ou Fantôme, souhaite se confesser, révélant ainsi son rôle au {Prêtre}, il peut lever la main. Le {Prêtre} choisit l'un de ces joueurs, qui sera touché pour se réveiller. Il voit qui est le {Prêtre} et montre son rôle.",
                en: "The {Priest} wakes up. Any player, living or a Ghost, who wishes to confess by revealing their card to the {Priest} may raise a hand. The {Priest} chooses one of those players, who is touched and wakes up. That player sees who the {Priest} is and shows their role."
            },
            digitalText: {
                en: "The {Priest} wakes up. Any other player, living or a Ghost, may raise a hand to confess by revealing their card. The {Priest} chooses one of them, who is touched and wakes up. That player sees who the Priest is and shows their role.",
                pt: "O {Padre} acorda. Qualquer outro jogador, vivo ou Fantasma, pode levantar a mão para se confessar e revelar a sua carta. O {Padre} escolhe um deles, que será tocado para acordar. Ele vê quem é o Padre e mostra o seu papel.",
                fr: "Le {Prêtre} se réveille. Tout autre joueur, vivant ou Fantôme, peut lever la main pour se confesser en révélant son rôle. Le {Prêtre} choisit l'un d'eux, qui sera touché pour se réveiller. Il voit qui est le Prêtre et montre son rôle."
            }
        },
        {
            id: "normal-a03",
            refs: ["a03"],
            text: {
                pt: "O {Mimo} acorda e é-lhe mostrado um papel em jogo. Ele age silenciosamente segundo esse papel ou recebe as informações que esse papel receberia.",
                fr: "Le {Mime} se réveille et voit un rôle en jeu. Il agit silencieusement selon ce rôle ou reçoit les informations que ce rôle recevrait.",
                en: "The {Mime} wakes up and is shown a role that is in play. The {Mime} silently performs that role’s action or receives the information that role would receive."
            },
            digitalText: {
                en: "The {Mime} wakes up and is shown a role that is in play. They silently perform that role's action or receive the information that role would receive.",
                fr: "Le {Mime} se réveille et on lui montre un rôle en jeu. Il agit silencieusement selon ce rôle ou reçoit les informations que ce rôle recevrait."
            }
        },
        {
            id: "normal-e03",
            refs: ["e03"],
            text: {
                pt: "O {Chaman} acorda/não acorda se não houver vítimas e são-lhe apresentadas as vítimas. Ele escolhe então com o polegar se as quer salvar uma delas ou não. Relembro que pode salvar duas pessoas durante o jogo todo.",
                fr: "Le {Chaman} se réveille / ne se réveille pas s’il n’y a pas de victimes. Les victimes lui sont présentées, puis il choisit avec le pouce s’il veut en sauver une ou non. Je rappelle qu’il peut sauver deux personnes pendant toute la partie.",
                en: "The {Shaman} wakes up / does not wake up if there are no victims. The victims are shown, and the {Shaman} uses a thumb signal to choose whether to save one of them. Remember that the {Shaman} may save two people during the entire game."
            },
            digitalText: {
                en: "The {Shaman} wakes up and is shown the victims. The {Shaman} then uses a thumb signal to choose whether to save on of them. Remember that the {Shaman} may save two people during the entire game.",
                pt: "O {Chaman} acorda e são-lhe apresentadas as vítimas. Ele escolhe então com o polegar se quer salvar uma delas ou não. Relembro que pode salvar duas pessoas durante o jogo todo.",
                fr: "Le {Chaman} se réveille et les victimes lui sont présentées. Il choisit alors avec le pouce s'il veut en sauver une ou non. Je rappelle qu'il peut sauver deux personnes pendant toute la partie."
            }
        },
        {
            id: "normal-l06",
            refs: ["l06"],
            text: {
                pt: "A {Serva Devota} acorda/não acorda se não houver vítimas e são-lhe apresentadas as vítimas. Ela escolhe então com o polegar se as quer salvar ou não. Ao salvar uma vítima, a {Serva Devota} suicida-se.",
                fr: "La {Servante Dévouée} se réveille  / ne se réveille pas s’il n’y a pas de victimes et les victimes de cette nuit lui sont révélées. Elle choisit s’il souhaite sauver une des victimes. En sauvant une victime, la {Servante Dévouée} se suicide.",
                en: "The {Devout Servant} wakes up / does not wake up if there are no victims. The victims are shown, and the {Devout Servant} chooses whether to save one of them. When a victim is saved, the {Devout Servant} commits suicide."
            },
            digitalText: {
                en: "The {Devout Servant} wakes up and is shown the victims. They choose whether to save one of them. When the {Devout Servant} saves a victim, they commit suicide.",
                pt: "A {Serva Devota} acorda e são-lhe apresentadas as vítimas. Ela escolhe então se quer salvar uma das vítimas. Ao salvar uma vítima, a {Serva Devota} suicida-se.",
                fr: "La {Servante Dévouée} se réveille et les victimes de cette nuit lui sont révélées. Elle choisit si elle souhaite sauver une des victimes. En sauvant une victime, la {Servante Dévouée} se suicide."
            }
        },
        {
            id: "normal-v21",
            refs: ["v21"],
            text: {
                pt: "O {Faroleiro} acorda e é-lhe mostrado um personagem em jogo com um poder limitado e é informado de quantos usos esse personagem ainda tem.",
                fr: "Le {Falotier} se réveille et on lui montre un personnage en jeu avec un pouvoir limité, puis on l’informe du nombre d’utilisations qu’il reste à ce personnage.",
                en: "The {Lamplighter} wakes up and is shown a character in play with a limited-use power, then learns how many uses that character has left."
            },
            digitalText: {
                fr: "Le {Falotier} se réveille et on lui montre un personnage en jeu avec un pouvoir limité, puis on l'informe du nombre d'utilisations qu'il reste à ce personnage."
            }
        },
        {
            id: "normal-a05",
            refs: ["a05"],
            text: {
                pt: "O {Rouba-Túmulos} acorda/não acorda se não houver vítimas e lhe são apresentadas as vítimas. Ele decide, ao indicar ou mostrar com o polegar para baixo, se quer ou não tomar o lugar de uma delas.",
                fr: "Le {Pilleur de Tombes} se réveille / ne se réveille pas s’il n’y a pas de victimes. Les victimes lui sont présentées, puis il choisit s’il veut ou non prendre la place de l’une d’elles.",
                en: "The {Grave Robber} wakes up / does not wake up if there are no victims. The victims are shown, and the {Grave Robber} points at one or shows a thumbs-down to choose whether to take a victim’s place."
            },
            digitalText: {
                en: "The {Grave Robber} wakes up and is shown the victims. By pointing at one of them or showing a thumbs-down, the {Grave Robber} chooses whether to take a victim's place. If they replace a victim, the {Grave Robber} swaps powers with that Ghost.",
                pt: "O {Rouba-Túmulos} acorda e lhe são apresentadas as vítimas. Ele decide, ao indicar ou mostrar com o polegar para baixo, se quer ou não tomar o lugar de uma delas. Se escolher substituir uma das vítimas, o {Rouba-Túmulos} troca de poder com esse fantasma.",
                fr: "Le {Pilleur de Tombes} se réveille et les victimes lui sont présentées. Il décide, en pointant ou en montrant le pouce vers le bas, s'il veut ou non prendre la place de l'une d'elles. S'il choisit de remplacer l'une des victimes, le {Pilleur de Tombes} échange son pouvoir avec ce fantôme."
            }
        },
        {
            id: "normal-a07",
            refs: ["a07"],
            text: {
                pt: "A {Lavadeira} acorda e escolhe um jogador. O Narrador indica com os dedos mostrando números, o estado da roupa desse jogador.",
                fr: "La {Lavandière} se réveille et choisit un joueur. Le Narrateur lui indique avec les doigts en montrant des chiffres, l'état des vêtements de ce joueur.",
                en: "The {Washerwoman} wakes up and chooses a player. The Narrator shows with the fingers indicating numbers, the condition of that player's clothes."
            },
            digitalText: {
                en: "The {Washerwoman} wakes up and chooses a player. The Narrator shows the numbers corresponding to the state of that player's clothes.",
                pt: "A {Lavadeira} acorda e escolhe um jogador. O Narrador indica os números correspondentes ao estado da roupa desse jogador.",
                fr: "La {Lavandière} se réveille et choisit un joueur. Le Narrateur indique les numéros correspondant à l'état de ses vêtements."
            }
        },
        {
            id: "normal-v01",
            refs: ["v01"],
            text: {
                pt: "A {Menina} acorda/não acorda se não houver vítimas e vê como as vítimas desta noite morreram.",
                fr: "La {Petite Fille} se réveille / ne se réveille pas s’il n’y a pas de victimes et voit comment les victimes de cette nuit sont mortes.",
                en: "The {Little Girl} wakes up / does not wake up if there are no victims and sees how each of tonight’s victims died."
            },
            digitalText: {
                en: "The {Little Girl} wakes up and sees how each of tonight's victims died.",
                pt: "A {Menina} acorda e vê como as vítimas desta noite morreram.",
                fr: "La {Petite Fille} se réveille et voit comment les victimes de cette nuit sont mortes."
            }
        },
        {
            id: "normal-v19",
            refs: ["v19"],
            text: {
                pt: "O {Profeta} acorda/não acorda se não houver vítimas e indica, ao apontar um jogador que acha que morreu esta noite. Se estiver correto, o jogador será tocado, para saber que pode guardar o seu poder, mesmo como Fantasma, durante o próximo dia e a noite.",
                fr: "Le {Prophète} se réveille / ne se réveille pas s’il n’y a pas de victimes et indique un joueur qu’il pense mort cette nuit. S’il a raison, le joueur sera touché pour savoir qu’il peut garder son pouvoir, même comme Fantôme, pendant le jour suivant et la nuit suivante.",
                en: "The {Prophet} wakes up / does not wake up if there are no victims and points at a player believed to have died tonight. If correct, that player is touched and learns that they may keep their power as a Ghost during the following day and night."
            },
            digitalText: {
                en: "The {Prophet} wakes up and points at a player they believe died tonight. If correct, that player is touched to learn that they may keep their power as a Ghost during the following day and night.",
                pt: "O {Profeta} acorda e indica, ao apontar um jogador que acha que morreu esta noite. Se estiver correto, o jogador será tocado, para saber que pode guardar o seu poder, mesmo como Fantasma, durante o próximo dia e a noite.",
                fr: "Le {Prophète} se réveille et indique, en pointant, un joueur qu'il pense être mort cette nuit. S'il a raison, le joueur sera touché pour savoir qu'il peut garder son pouvoir, même en tant que Fantôme, pendant le jour suivant et la nuit suivante."
            }
        },
        {
            id: "normal-x01",
            refs: ["x01"],
            text: {
                pt: "O {Pai Natal} acorda e escolhe um jogador. Se o jogador estiver na lista dos bem-comportados, receberá Imunidade Total durante o dia e a noite seguintes; se estiver na lista dos malcomportados, receberá Carvão e será tocado para saber que não deve acordar na noite seguinte, mesmo que seja chamado. O {Pai Natal} perde o poder depois de dar Carvão duas vezes.",
                fr: "Le {Père Noël} se réveille et choisit un joueur. Si le joueur figure sur la liste des enfants sages, il reçoit une Immunité totale pendant le jour et la nuit suivants ; s’il figure sur la liste des enfants turbulents, il reçoit du Charbon et est touché pour savoir qu’il ne doit pas se réveiller la nuit suivante, même s’il est appelé. Le {Père Noël} perd son pouvoir après avoir donné du Charbon deux fois.",
                en: "{Santa Claus} wakes up and chooses a player. If the player is in the nice list, they will receive Full Immunity for the following day and night; if the player is in the naughty list, they will receiving Coal and are touched so they know not to wake the following night, even if called. {Santa Claus} loses his power after giving Coal twice."
            }
        },
        {
            id: "normal-v23.2",
            refs: ["v23"],
            text: {
                pt: "O {Domador da Aranha} acorda/não acorda se não houver necessidade e é-lhe mostrado todos os papéis dos jogadores que foram apanhados pela teia esta noite.",
                fr: "Le {Maître de l'Araignée} se réveille / ne se réveille pas si ce n'est pas nécessaire. Les rôles de tous les joueurs pris dans la toile cette nuit lui sont révélés.",
                en: "The {Spider Tamer} wakes up / does not wake up if unnecessary and is shown the roles of all players caught in the web tonight."
            },
            digitalText: {
                en: "The {Spider Tamer} wakes up and is shown the roles of all players caught in the web tonight.",
                pt: "O {Domador da Aranha} acorda e é-lhe mostrado todos os papéis dos jogadores que foram apanhados pela teia esta noite.",
                fr: "Le {Maître de l'Araignée} se réveille. Les rôles de tous les joueurs qui ont été pris dans la toile cette nuit lui sont alors révélés."
            }
        },
        {
            id: "normal-v29",
            refs: ["v29"],
            text: {
                pt: "O {Detetive Privado} acorda e escolhe três jogadores vivos vizinhos e o Narrador indica quantos deles agiram nesta noite.",
                fr: "Le {Détective Privé} se réveille et choisit trois joueurs vivants voisins et le Narrateur indique combien d'entre eux ont agi cette nuit.",
                en: "The {Private Investigator} wakes up and selects three neighboring living players, and the Narrator indicates how many of them acted tonight."
            },
            digitalText: {
                en: "The {Private Investigator} wakes up and selects three neighboring living players. The Narrator shows how many of them acted tonight.",
                pt: "O {Detetive Privado} acorda e escolhe três jogadores vivos vizinhos. O Narrador indica quantos deles agiram nesta noite.",
                fr: "Le {Détective Privé} se réveille et choisit trois joueurs vivants voisins. Le Narrateur indique combien d’entre eux ont agi cette nuit."
            }
        },
        {
            id: "normal-v32",
            refs: ["v32"],
            text: {
                en: "The {Vigilante} wakes up and chooses if she wants to assassinate a player.",
                pt: "A {Justiceira} acorda e escolhe se quer assassinar um jogador.",
                fr: "La {Justicière} se réveille et décide si elle assassiner un joueur."
            }
        },
        {
            id: "normal-v07.2",
            refs: ["v07"],
            text: {
                pt: "(Se o {Cavaleiro Enferrujado} morreu durante a noite, assassinar o {Lobisomem} mais próximo no início do próximo Tribunal.)",
                fr: "(Si le {Chevalier Rouillé} est mort pendant la nuit, assassiner le {Loup-garou} le plus proche au début du prochain Tribunal.)",
                en: "(If the {Rusted Knight} died during the night, assassinate the nearest {Werewolf} at the start of the next Tribunal.)"
            }
        },
    ]
} as const satisfies Record<RulebookNightPhase, readonly RulebookNightScriptLine[]>;


// TRIBUNAL — contextual public announcements
export const RULEBOOK_TRIBUNAL_ANNOUNCEMENTS = {
    fraud: { pt: `Há um Vigarista na aldeia.`, fr: `Il y a un Escroc dans le village.`, en: `There is a Fraud in the village.` },
    mediumActive: { pt: `Hoje, apenas os Fantasmas e o Médium podem participar no Tribunal.`, fr: `Aujourd’hui, seuls les Fantômes et le Médium peuvent participer au Tribunal.`, en: `Today, only Ghosts and the Medium may participate in the Tribunal.` },
    mediumInactive: { pt: `Hoje, apenas os jogadores vivos podem participar no Tribunal.`, fr: `Aujourd’hui, seuls les joueurs vivants peuvent participer au Tribunal.`, en: `Today, only living players may participate in the Tribunal.` }
} as const;
