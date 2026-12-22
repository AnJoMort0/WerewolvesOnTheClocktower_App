import { parseScriptText } from "@/lib/scriptText";
import { BEGINNER_ROLE_SET, isRoleId, isWerewolfRole } from "@/lib/roles";
import { getRoleLabel, getTranslation, type Language } from "@/lib/i18n";
import { getRoleGroup, getRoleTeam, ROLE_DISPLAY_ORDER, ROLE_TEAM_LABELS, type RoleGroup, type RoleTeam } from "@/lib/rolePresentation";
import {
  getRulebookSkinOptions,
  resolveRulebookRoleImage,
  type RulebookSkinPreviewValue,
  type SkinPackId,
} from "@/lib/skinPacks";
import villagerCard from "@/assets/display/extras/villager_card.webp";
import evilBeingCard from "@/assets/display/extras/evil_being_card.webp";
import werewolfCard from "@/assets/display/extras/werewolf_card.webp";
import travellerCard from "@/assets/display/extras/traveller_card.webp";
import loverCard from "@/assets/display/extras/lover_card.webp";
import traitorCard from "@/assets/display/extras/traitor_card.webp";
import betrayedCard from "@/assets/display/extras/betrayed_card.webp";
import enemyCard from "@/assets/display/extras/enemy_card.webp";
import soldierCard from "@/assets/display/extras/soldier_card.webp";
import {
  RULEBOOK_CHARACTERS,
  RULEBOOK_CHARACTER_TYPES,
  RULEBOOK_NIGHT_SCRIPT,
  RULEBOOK_TEXT,
  type RulebookCharacter,
  type RulebookCharacterId,
  type RulebookCharacterTypeId,
  type RulebookSectionBlock,
} from "@/lib/i18n/rulebookContent";

export const RULEBOOK_TOP_ID = "rulebook-top";
export const RULEBOOK_SUMMARY_ID = "rulebook-summary";

export interface RulebookRenderOptions {
  beginnerMode?: boolean;
  skinPackId?: SkinPackId;
  seasonalEnabled?: boolean;
  flexibleEnabled?: boolean;
  skinPreviewOverrides?: Partial<Record<RulebookCharacterId, RulebookSkinPreviewValue>>;
}

const CHARACTER_TYPE_IMAGES: Record<RulebookCharacterTypeId, string> = {
  villager: villagerCard,
  evilBeing: evilBeingCard,
  werewolf: werewolfCard,
  traveller: travellerCard,
  lover: loverCard,
  traitor: traitorCard,
  betrayed: betrayedCard,
  enemy: enemyCard,
  soldier: soldierCard,
};

const TEAM_FACTION_CLASS: Record<RoleTeam, string> = {
  villagers: "faction-good",
  evilBeing: "faction-evil",
  solo: "faction-independent",
  flexible: "faction-flex",
  villagersFlex: "faction-shifting",
  traveller: "faction-traveller",
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttribute(value: string): string {
  return escapeHtml(value);
}

function renderInline(value: string): string {
  return escapeHtml(value)
    .replace(/\[lore\]([\s\S]*?)(?:\[\/lore\]|$)/g, '<span class="rule-lore">$1</span>')
    .replace(/&lt;red&gt;([\s\S]*?)&lt;\/red&gt;/g, '<span class="rule-red">$1</span>')
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([\s\S]*?)\*\*/g, "<strong>$1</strong>")
    .replace(/(?<![\p{L}\p{N}])_([^_\n]+)_(?![\p{L}\p{N}])/gu, "<em>$1</em>")
    .replace(/(?<![\p{L}\p{N}*])\*([^*\n]+)\*(?![\p{L}\p{N}*])/gu, "<em>$1</em>")
    .replace(
      /&lt;(https?:\/\/[^&\s]+)&gt;/g,
      (_match, href: string) => `<a href="${escapeAttribute(href)}" target="_blank" rel="noreferrer">${href}</a>`,
    )
    .replace(/\n/g, "<br />");
}

function renderParagraphs(lines: readonly string[]): string {
  return lines
    .filter((line) => line.trim().length > 0)
    .map((line) => `<p>${renderInline(line)}</p>`)
    .join("");
}

function renderTextBlock(value: string): string {
  if (value.trim().startsWith("[lore]") && !value.includes("[/lore]")) {
    return `<div class="rulebook-story">${renderTextBlock(value.replace("[lore]", ""))}</div>`;
  }
  return value
    .split(/\n\s*\n/g)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${renderInline(paragraph)}</p>`)
    .join("");
}

function roleImage(characterId: RulebookCharacterId, options: RulebookRenderOptions): string {
  return resolveRulebookRoleImage(
    characterId,
    options.skinPackId ?? "default",
    options.skinPreviewOverrides?.[characterId] ?? "device",
    options,
  ).src;
}

function characterListsForGroup(groupId: RoleGroup, beginnerMode = false): {
  heading?: keyof typeof RULEBOOK_TEXT.evilSubgroups;
  ids: RulebookCharacterId[];
}[] {
  const ids = ROLE_DISPLAY_ORDER.filter((roleId) => getRoleGroup(roleId) === groupId
    && (!beginnerMode || BEGINNER_ROLE_SET.has(roleId)));
  if (groupId !== "evil") return ids.length ? [{ ids }] : [];
  return ([
    { heading: "werewolves", ids: ids.filter(isWerewolfRole) },
    { heading: "allies", ids: ids.filter((roleId) => !isWerewolfRole(roleId)) },
  ] as const).filter((list) => list.ids.length > 0);
}

function renderSectionBlocks(blocks: readonly RulebookSectionBlock[]): string {
  return blocks.map((block) => renderSectionBlock(block)).join("\n");
}

function renderCharacterTypes(lang: Language, beginnerMode = false): string {
  const alignmentTypes: RulebookCharacterTypeId[] = beginnerMode
    ? ["villager", "evilBeing", "werewolf"]
    : ["villager", "evilBeing", "werewolf", "traveller"];
  const createdTypes: RulebookCharacterTypeId[] = beginnerMode
    ? ["lover"]
    : ["lover", "traitor", "betrayed", "enemy", "soldier"];
  const renderType = (id: RulebookCharacterTypeId) => {
    const type = RULEBOOK_CHARACTER_TYPES[id];
    return `<article class="rulebook-type" id="character-type-${id}">
      <img src="${escapeAttribute(CHARACTER_TYPE_IMAGES[id])}" alt="" loading="lazy" draggable="false" />
      <div><h4>${renderInline(type.name[lang])}</h4>
        ${renderParagraphs(type.mainDescription[lang])}
        ${type.details.map((detail) => `<p><strong>${renderInline(detail.title[lang])}</strong> ${renderInline(detail.description[lang])}</p>`).join("")}
        ${type.objective ? `<p><strong>${renderInline(getTranslation(lang).ui.rulebookUi.objectiveLabel)}</strong> ${renderInline(type.objective[lang])}</p>` : ""}
      </div>
    </article>`;
  };
  return `<section class="rulebook-character-types" aria-labelledby="character-types">
    <h3 id="character-types">${renderInline(RULEBOOK_TEXT.characterTypes.heading[lang])}</h3>
    <h4>${renderInline(RULEBOOK_TEXT.characterTypes.alignments[lang])}</h4>
    ${alignmentTypes.map(renderType).join("")}
    <h4>${renderInline(RULEBOOK_TEXT.characterTypes.created[lang])}</h4>
    ${createdTypes.map(renderType).join("")}
  </section>`;
}

function renderSectionBlock(block: RulebookSectionBlock): string {
  if (block.type === "p" || block.type === "lore") {
    if (block.type === "lore") return `<div class="rulebook-story">${renderTextBlock(block.text)}</div>`;
    return renderTextBlock(block.text);
  }

  if (block.type === "note") {
    return `<blockquote>${block.lines.map((line) => `<p>${renderInline(line)}</p>`).join("")}</blockquote>`;
  }

  if (block.type === "list") {
    const tag = block.ordered ? "ol" : "ul";
    return `<${tag}>${block.items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</${tag}>`;
  }

  if (block.type === "h2" || block.type === "h3" || block.type === "h4") {
    return `<${block.type} id="${escapeAttribute(block.id)}">${renderInline(block.text)}</${block.type}>`;
  }
  return "";
}

function renderNightScript(lang: Language, beginnerMode = false): string {
  const labels = getTranslation(lang).ui.rulebookUi.nightScript;
  const phases = [
    ["firstNight", labels.firstNight],
    ["secondNight", labels.secondNight],
    ["normalNight", labels.normalNight],
  ] as const;
  return `
    <h2 id="rulebook-night-script">${renderInline(labels.title)}</h2>
    ${phases.map(([phase, label]) => `
      <h3 id="rulebook-${phase}">${renderInline(label)}</h3>
      <ul class="rulebook-night-script-list">
        ${RULEBOOK_NIGHT_SCRIPT[phase]
          .filter((line) => !beginnerMode || line.refs.some((ref) => ref === "general" || BEGINNER_ROLE_SET.has(ref)))
          .map((line) => `<li id="${escapeAttribute(line.id)}">${parseScriptText(line.text[lang]).segments.map(segment => segment.isRole ? `<span class="rule-role">${renderInline(segment.text)}</span>` : renderInline(segment.text)).join("")}</li>`)
          .join("")}
      </ul>
    `).join("")}
  `;
}

function renderCharacterIndex(lang: Language, options: RulebookRenderOptions = {}): string {
  const groups = RULEBOOK_TEXT.groups
    .map((group) => {
      const lists = characterListsForGroup(group.id, options.beginnerMode);
      if (!lists.length) return "";

      const renderLinks = (ids: RulebookCharacterId[]) => ids
        .map((characterId) => {
          const image = roleImage(characterId, options);
          const name = getRoleLabel(characterId, lang);

          return `
            <a class="rulebook-index-link ${TEAM_FACTION_CLASS[getRoleTeam(characterId)]}" href="#${escapeAttribute(characterId)}" draggable="false">
              <img src="${escapeAttribute(image)}" alt="${escapeAttribute(name)}" loading="lazy" draggable="false" />
              <span class="rulebook-index-id">${escapeHtml(characterId)}</span>
              <strong>${renderInline(name)}</strong>
            </a>
          `;
        })
        .join("");

      const links = lists.map(({ heading, ids }) => heading ? `
            <div class="rulebook-evil-subgroup">
              <h4>${renderInline(RULEBOOK_TEXT.evilSubgroups[heading][lang])}</h4>
              <div class="rulebook-index-grid">${renderLinks(ids)}</div>
            </div>
          ` : `<div class="rulebook-index-grid">${renderLinks(ids)}</div>`).join("");

      return `
        <section class="rulebook-index-group">
          <h3>${renderInline(group.label[lang])}</h3>
          ${links}
        </section>
      `;
    })
    .join("");

  return `
    <section class="rulebook-character-index" id="${RULEBOOK_SUMMARY_ID}">
      <h2>${renderInline(RULEBOOK_TEXT.quickListTitle[lang])}</h2>
      <p>${renderInline(RULEBOOK_TEXT.quickListIntro[lang])}</p>
      ${groups}
      <div class="rulebook-night-script-jump">
        <a class="rulebook-night-script-link" href="#rulebook-night-script">
          ${renderInline(RULEBOOK_TEXT.nightScriptJump[lang])}
        </a>
      </div>
    </section>
  `;
}

function renderCharacterTables(lang: Language, options: RulebookRenderOptions = {}): string {
  return RULEBOOK_TEXT.groups
    .map((group) => {
      const lists = characterListsForGroup(group.id, options.beginnerMode);
      if (!lists.length) return "";

      const rows = lists.map(({ heading, ids }) => `
        ${heading ? `<h3 class="rulebook-evil-subgroup-heading">${renderInline(RULEBOOK_TEXT.evilSubgroups[heading][lang])}</h3>` : ""}
        <div class="character-table">${ids.map((id) => renderCharacterRow(id, lang, options)).join("")}</div>
      `).join("");

      return `
        <section class="rulebook-character-group">
          <h2 class="rulebook-group-heading">${renderInline(group.label[lang])}</h2>
          ${rows}
        </section>
      `;
    })
    .join("");
}

function renderCharacterRow(id: RulebookCharacterId, lang: Language, options: RulebookRenderOptions): string {
  const character: RulebookCharacter = RULEBOOK_CHARACTERS[id];
  const image = roleImage(id, options);
  const name = getRoleLabel(id, lang);
  const team = getRoleTeam(id);
  const detailsHtml = character.details
    .map((detail) => {
      const title = detail.title[lang];
      const description = detail.description[lang];
      if (/^\d+\s*[—-]/.test(title) && description.trimStart().startsWith("- ")) {
        const items = description.split("\n").map((line) => `<p>${renderInline(line.trim())}</p>`).join("");
        return `<div class="role-detail-group"><p class="role-detail-heading"><strong>${renderInline(title)}</strong></p><div class="role-detail-items">${items}</div></div>`;
      }
      return `<p><strong>${renderInline(title)}</strong> ${renderInline(description)}</p>`;
    })
    .join("");
  const objectiveHtml = character.objective
    ? `<p class="role-objective"><strong>${renderInline(getTranslation(lang).ui.rulebookUi.objectiveLabel)}</strong> ${renderInline(character.objective[lang])}</p>`
    : "";

  return `
    <article class="role-row ${TEAM_FACTION_CLASS[team]}" id="${escapeAttribute(id)}">
      <div class="role-image-cell">
        <img src="${escapeAttribute(image)}" alt="${escapeAttribute(name)}" loading="lazy" draggable="false" data-rulebook-role-image="${escapeAttribute(id)}" />
        ${renderSkinPreviewSelect(id, lang, options)}
      </div>
      <div class="role-text-cell">
        <h3 class="role-title">
          <code>${escapeHtml(id)}</code>
          ${renderInline(name)}
          <span class="role-badge">${renderInline(ROLE_TEAM_LABELS[team][lang])}</span>
        </h3>
        <div class="role-description">
          ${renderParagraphs(character.mainDescription[lang])}
          ${detailsHtml}
          ${objectiveHtml}
        </div>
      </div>
      ${renderCharacterMeta(id, character, lang)}
    </article>
  `;
}

function renderCharacterMeta(id: RulebookCharacterId, character: RulebookCharacter, lang: Language): string {
  const lore = renderCharacterLore(id, character, lang);
  const origin = renderCharacterOrigin(character, lang);
  if (!lore && !origin) return "";
  return `<div class="role-meta">${lore}${origin}</div>`;
}

function renderCharacterOrigin(character: RulebookCharacter, lang: Language): string {
  const localizedOrigin = character.origin?.[lang];
  if (!localizedOrigin) return "";
  if (typeof localizedOrigin === "string") {
    return `<span class="role-origin">${renderInline(localizedOrigin)}</span>`;
  }

  const inspirations: string[] = [];
  for (let index = 0; index < localizedOrigin.length; index += 1) {
    const item = localizedOrigin[index];
    if (typeof item === "string") {
      const source = localizedOrigin[index + 1];
      if (source && typeof source !== "string") {
        inspirations.push(`${renderInline(item)} (${renderInline(source[lang])})`);
        index += 1;
      } else {
        inspirations.push(renderInline(item));
      }
    } else {
      inspirations.push(renderInline(item[lang]));
    }
  }

  return `<span class="role-origin">${renderInline(RULEBOOK_TEXT.basedOnLabel[lang])}: ${inspirations.join(" / ")}</span>`;
}

function renderCharacterLore(id: RulebookCharacterId, character: RulebookCharacter, lang: Language): string {
  const passages = character.lore?.flatMap((passage) => {
    const text = passage.text[lang] ?? passage.text.en;
    if (!text?.trim()) return [];
    const explanation = passage.explanation?.[lang] ?? passage.explanation?.en;
    const sentence = explanation
      ? `<button type="button" class="rulebook-lore-sentence" data-lore-explanation="${escapeAttribute(explanation)}" aria-haspopup="dialog" aria-expanded="false">${renderInline(text)}</button>`
      : renderInline(text);
    return [`<p>${sentence}</p>`];
  }) ?? [];
  if (passages.length === 0) return "";
  return `<details class="role-lore" data-character-lore="${escapeAttribute(id)}">
    <summary>${renderInline(RULEBOOK_TEXT.loreLabel[lang])}<span aria-hidden="true" class="lore-chevron">⌄</span></summary>
    <div class="role-lore-body">${passages.join("")}</div>
  </details>`;
}

function renderSkinPreviewSelect(roleId: RulebookCharacterId, lang: Language, options: RulebookRenderOptions): string {
  const skinOptions = getRulebookSkinOptions(roleId, lang, options.skinPackId ?? "default");
  if (skinOptions.length === 0) return "";
  const value = options.skinPreviewOverrides?.[roleId] ?? "device";

  return `
    <label class="rulebook-skin-preview">
      <span>${renderInline(getTranslation(lang).ui.rulebookUi.skinPreviewLabel)}</span>
      <select data-rulebook-skin-select="${escapeAttribute(roleId)}">
        ${skinOptions.map((skinOption) => `
          <option value="${escapeAttribute(skinOption.value)}" data-preview-image="${escapeAttribute(resolveRulebookRoleImage(roleId, options.skinPackId ?? "default", skinOption.value, options).src)}"${skinOption.value === value ? " selected" : ""}>
            ${renderInline(skinOption.label)}
          </option>
        `).join("")}
      </select>
    </label>
  `;
}

function renderFullRulebook(lang: Language, options: RulebookRenderOptions = {}): string {
  const generalRules = RULEBOOK_TEXT.sections[lang];
  const phaseIndex = generalRules.findIndex((block) => block.type === "h3" && block.id === "phases");
  return `
    <h1 id="${RULEBOOK_TOP_ID}">${renderInline(RULEBOOK_TEXT.title[lang])}</h1>
    ${renderCharacterIndex(lang, options)}
    <section class="rulebook-basics">${renderSectionBlocks(generalRules.slice(0, phaseIndex))}
      ${renderCharacterTypes(lang, options.beginnerMode)}
      ${renderSectionBlocks(generalRules.slice(phaseIndex))}</section>
    ${renderCharacterTables(lang, options)}
    ${renderNightScript(lang, options.beginnerMode)}
  `;
}

function renderCharacterRulebook(lang: Language, characterId: RulebookCharacterId, options: RulebookRenderOptions = {}): string {
  if (!isRoleId(characterId)) {
    return `<p>${getTranslation(lang).ui.rulebookUi.fallbackMessage}</p>`;
  }

  return `
    <div class="character-table character-table-single">${renderCharacterRow(characterId, lang, options)}</div>
  `;
}

export const isRulebookCharacterId = isRoleId;

export function getRulebookHtml(
  lang: Language,
  characterId?: RulebookCharacterId | null,
  options: RulebookRenderOptions = {},
): string {
  return characterId ? renderCharacterRulebook(lang, characterId, options) : renderFullRulebook(lang, options);
}
