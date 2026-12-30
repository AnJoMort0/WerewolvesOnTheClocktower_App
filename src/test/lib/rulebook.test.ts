import { describe, expect, it } from "vitest";
import { BEGINNER_ROLE_SET, ALL_ROLE_IDS } from "@/lib/roles";
import { getRoleLabel } from "@/lib/i18n";
import { getRulebookHtml, RULEBOOK_SUMMARY_ID } from "@/lib/rulebook";
import { RULEBOOK_CHARACTERS, RULEBOOK_NIGHT_SCRIPT, RULEBOOK_TEXT, type RulebookCharacter, type RulebookSectionBlock } from "@/lib/i18n/rulebookContent";
import { ROLE_DISPLAY_ORDER } from "@/lib/rolePresentation";

describe("in-app rulebook rendering", () => {
  it("renders shared script names in blue without exposing markup delimiters", () => {
    for (const language of ["en", "pt", "fr"] as const) {
      const page = document.createElement("div");
      page.innerHTML = getRulebookHtml(language);
      const line = page.querySelector("#first-v30")!;
      expect(line.querySelector(".rule-role")?.textContent).toBe(getRoleLabel("v30", language));
      expect(line.textContent).not.toMatch(/[{}]/);
    }
  });
  it("limits the First Time Game lists and script while preserving direct Traveller cards", () => {
    const html = getRulebookHtml("en", null, { beginnerMode: true });
    for (const id of BEGINNER_ROLE_SET) expect(html).toContain(`id="${id}"`);
    for (const id of ROLE_DISPLAY_ORDER.filter((id) => !BEGINNER_ROLE_SET.has(id))) {
      expect(html).not.toContain(`id="${id}"`);
    }
    expect(html).not.toContain('id="normal-v28"');
    expect(html).toContain('id="normal-v03"');
    expect(getRulebookHtml("en", "t01", { beginnerMode: true })).toContain('id="t01"');
  });
  it("renders the full rulebook from structured local content with styled character rows", () => {
    const html = getRulebookHtml("pt");

    expect(html).toContain(`id="${RULEBOOK_SUMMARY_ID}"`);
    expect(html).toContain('class="role-row faction-evil" id="e01"');
    expect(html).toContain('class="role-row faction-traveller" id="t01"');
    expect(html).toContain("rule-red");
    expect(html).toContain("traitor_card.webp");
    expect(html).toContain('id="character-types"');
    expect(html.indexOf('id="character-types"')).toBeLessThan(html.indexOf('id="phases"'));
    for (const type of ["villager", "evilBeing", "werewolf", "traveller", "lover", "traitor", "betrayed", "enemy", "soldier"]) {
      expect(html).toContain(`id="character-type-${type}"`);
    }
    const page = document.createElement("main");
    page.innerHTML = html;
    expect([...page.querySelectorAll('.rulebook-index-link[href^="#x"]')].map(link => link.getAttribute('href'))).toEqual(['#x01']);
    expect(page.querySelectorAll(".role-row.faction-extra")).toHaveLength(0);
    expect(html).toContain('class="rulebook-night-script-link" href="#rulebook-night-script"');
    expect(html).toContain("Ir para os guiões da noite");
    expect(html).toContain('id="rulebook-night-script"');
    expect(html).toContain('id="normal-v20"');
    expect(html.match(/id="rulebook-night-script"/g)).toHaveLength(1);
    expect(html).toContain('draggable="false"');
    expect(html).toContain('href="#e01" draggable="false"');
    expect(html).toContain('data-rulebook-role-image="a02"');
    expect(html).toContain('data-rulebook-skin-select="a02"');
    expect(html).toContain('data-rulebook-index-image="a02"');
    expect(html).not.toContain("Rulebook_PT.md");
  });

  it("can render a single character entry without the rest of the book", () => {
    const html = getRulebookHtml("fr", "v01");

    expect(html).toContain('id="v01"');
    expect(html).toContain("character-table-single");
    expect(html).not.toContain('id="e01"');
  });

  it.each(["en", "pt", "fr"] as const)("separates Washerwoman categories and italicizes role names in %s", (language) => {
    const page = document.createElement("main");
    page.innerHTML = getRulebookHtml(language, "a07");
    const groups = [...page.querySelectorAll("#a07 .role-detail-group")];
    expect(groups).toHaveLength(4);
    for (const group of groups) {
      expect(group.querySelector(".role-detail-heading strong")?.textContent).toMatch(/^[1-4]/);
      expect(group.querySelector(".role-detail-items p")?.textContent).toMatch(/^- /);
      expect(group.querySelector(".role-detail-items em")?.textContent).toBeTruthy();
    }
    expect(page.querySelector("#a07 .role-description")?.textContent).not.toContain("_Shaman_");
  });

  it("shows the Bureaucrat in all languages without a night script line", () => {
    for (const language of ["en", "pt", "fr"] as const) {
      const html = getRulebookHtml(language, "t06");
      expect(html).toContain('id="t06"');
      expect(html).toContain(getRoleLabel("t06", language));
      expect(html).not.toContain('id="normal-t06"');
    }
    expect(ROLE_DISPLAY_ORDER.indexOf("t06")).toBeLessThan(ROLE_DISPLAY_ORDER.indexOf("t10"));
    expect(ROLE_DISPLAY_ORDER.slice(-3)).toEqual(["t06", "t10", "x01"]);
    expect(ROLE_DISPLAY_ORDER.indexOf("t11")).toBe(ROLE_DISPLAY_ORDER.indexOf("t07") + 1);
  });

  it("calls the Washerwoman only from the second night", () => {
    const html = getRulebookHtml("en", "a07");
    expect(html).toContain("Each night");
    expect(RULEBOOK_NIGHT_SCRIPT.firstNight.some((line) => (line.refs as readonly string[]).includes("a07"))).toBe(false);
    expect(RULEBOOK_NIGHT_SCRIPT.normalNight.some((line) => (line.refs as readonly string[]).includes("a07"))).toBe(true);
  });

  it("keeps Beginner Mode character types to the original introductory selection", () => {
    const html = getRulebookHtml("en", null, { beginnerMode: true });
    for (const type of ["villager", "evilBeing", "werewolf", "lover"]) {
      expect(html).toContain(`id="character-type-${type}"`);
    }
    for (const type of ["traveller", "traitor", "betrayed", "enemy", "soldier"]) {
      expect(html).not.toContain(`id="character-type-${type}"`);
    }
  });

  it("keeps every playable role represented in the rulebook order", () => {
    const orderedIds = new Set(ROLE_DISPLAY_ORDER);

    expect(orderedIds.size).toBe(ROLE_DISPLAY_ORDER.length);

    for (const roleId of ALL_ROLE_IDS) {
      expect(RULEBOOK_CHARACTERS).toHaveProperty(roleId);
      expect(orderedIds.has(roleId)).toBe(true);
    }
  });

  it.each(["en", "pt", "fr"] as const)("renders the game role labels in the %s rulebook", (language) => {
    const rulebook = document.createElement("article");
    rulebook.innerHTML = getRulebookHtml(language);
    for (const roleId of ALL_ROLE_IDS) {
      expect(rulebook.querySelector(`#${roleId} .role-title`)).toHaveTextContent(getRoleLabel(roleId, language));
    }
  });

  it("shows compact, localized origins for every playable character", () => {
    for (const roleId of ALL_ROLE_IDS) expect(RULEBOOK_CHARACTERS[roleId].origin).toBeTruthy();

    const adapted = document.createElement("article");
    adapted.innerHTML = getRulebookHtml("en", "e02");
    expect(adapted.querySelector(".role-meta > .role-origin")).toHaveTextContent(
      "Based on: Witch (Werewolves of Miller's Hollow) / Poisoner (Blood on the Clocktower)",
    );
    expect(adapted.querySelector(".role-meta > details > summary")).toHaveTextContent("Lore");

    const original = document.createElement("article");
    original.innerHTML = getRulebookHtml("en", "v08b");
    expect(original.querySelector(".role-origin")).toHaveTextContent("Original character");
    expect(original.querySelector(".role-origin")).not.toHaveTextContent("Based on");

    expect(getRulebookHtml("pt", "e01")).toContain("Baseado em");
    expect(getRulebookHtml("fr", "e01")).toContain("Inspiré de");
  });

  it("separates Werewolves from their Allies in both character lists", () => {
    const root = document.createElement("main");
    root.innerHTML = getRulebookHtml("en");

    expect(Array.from(root.querySelectorAll(".rulebook-evil-subgroup > h4"), (heading) => heading.textContent)).toEqual([
      "Werewolves",
      "Allies",
    ]);
    expect(Array.from(root.querySelectorAll(".rulebook-evil-subgroup-heading"), (heading) => heading.textContent)).toEqual([
      "Werewolves",
      "Allies",
    ]);
  });

  it("states that living players and Ghosts may confess to the Priest", () => {
    expect(getRulebookHtml("en", "v25")).toContain("any player, living or a Ghost");
  });

  it("separates story passages from rules and only offers lore where available", () => {
    const witch = document.createElement("article");
    witch.innerHTML = getRulebookHtml("en", "e02");
    const lore = witch.querySelector<HTMLDetailsElement>("details[data-character-lore]")!;
    expect(lore.open).toBe(false);
    expect(lore.querySelector("summary")).toHaveTextContent("Lore");
    expect(lore.querySelector("button[data-lore-explanation]")).toHaveTextContent("killed a little girl");
    expect(lore.querySelector("button")?.dataset.loreExplanation).toContain("die instantly");
    expect(witch.querySelector(".role-text-cell details")).toBeNull();
    expect(getRulebookHtml("en", "v26")).not.toContain("data-character-lore");
    expect(getRulebookHtml("en")).toContain('class="rulebook-story"');

    const charactersWithLore = (Object.values(RULEBOOK_CHARACTERS) as RulebookCharacter[]).filter((character) => character.lore);
    expect(charactersWithLore).toContain(RULEBOOK_CHARACTERS.v29);
    for (const character of charactersWithLore) {
      for (const passage of character.lore!) {
        for (const language of ["pt", "fr", "en"] as const) expect(passage.text[language]).toBeTruthy();
      }
    }
  });

  it("supports inline story tags, English lore fallback, and safely escaped explanations", () => {
    const paragraph = { type: "p" as const, text: 'A rule. [lore]An **old** tale.[/lore] Another rule. <script>bad()</script>' };
    const sections = RULEBOOK_TEXT.sections.en as unknown as RulebookSectionBlock[];
    sections.push(paragraph);
    const character = RULEBOOK_CHARACTERS.v26 as RulebookCharacter;
    const originalLore = character.lore;
    character.lore = [{ text: { en: "An English-only story." }, explanation: { en: 'A "quote" <script>bad()</script>' } }];
    try {
      const html = getRulebookHtml("en");
      expect(html).toContain('<span class="rule-lore">An <strong>old</strong> tale.</span> Another rule.');
      expect(html).not.toContain("<script>");
      const card = document.createElement("article");
      card.innerHTML = getRulebookHtml("pt", "v26");
      expect(card.querySelector(".role-lore-body")).toHaveTextContent("An English-only story.");
      expect(card.querySelector<HTMLButtonElement>("button[data-lore-explanation]")?.dataset.loreExplanation).toBe('A "quote" <script>bad()</script>');
      expect(card.querySelector("script")).toBeNull();
    } finally {
      sections.pop();
      character.lore = originalLore;
    }
  });

  it("keeps night script digitalText complete, non-redundant, and aligned with app mechanics", () => {
    const allLines = [
      ...RULEBOOK_NIGHT_SCRIPT.firstNight,
      ...RULEBOOK_NIGHT_SCRIPT.secondNight,
      ...RULEBOOK_NIGHT_SCRIPT.normalNight,
    ];
    for (const line of allLines) {
      if (!("digitalText" in line) || !line.digitalText) continue;
      for (const language of ["en", "pt", "fr"] as const) {
        expect(line.digitalText[language], `${line.id} missing digitalText.${language}`).toBeTruthy();
        expect(line.digitalText[language], `${line.id} duplicates text.${language}`).not.toBe(line.text[language]);
      }
    }

    const saviourLine = RULEBOOK_NIGHT_SCRIPT.normalNight.find((line) => line.id === "normal-v17")!;
    expect("digitalText" in saviourLine && saviourLine.digitalText).toBeFalsy();
    expect(saviourLine.text.en).not.toMatch(/\bday\b/i);
    expect(saviourLine.text.pt).not.toMatch(/\bdia\b/i);
    expect(saviourLine.text.fr).not.toMatch(/\bjour\b/i);

    for (const id of ["normal-m09", "normal-s02", "normal-v27"] as const) {
      const line = RULEBOOK_NIGHT_SCRIPT.normalNight.find((entry) => entry.id === id)!;
      expect(line.text.en, id).toMatch(/assassinat/i);
      expect(line.text.pt, id).toMatch(/assassin/i);
      expect(line.text.fr, id).toMatch(/assassin/i);
    }

    for (const language of ["en", "pt", "fr"] as const) {
      const ghostPattern = language === "en" ? /living or a Ghost/i : language === "pt" ? /vivo ou Fantasma/i : /vivant ou Fantôme/i;
      expect(RULEBOOK_CHARACTERS.f02.mainDescription[language][0], `f02.${language}`).toMatch(ghostPattern);
      expect(RULEBOOK_CHARACTERS.a03.mainDescription[language][0], `a03.${language}`).toMatch(ghostPattern);
      expect(RULEBOOK_NIGHT_SCRIPT.normalNight.find((entry) => entry.id === "normal-f02")!.text[language], `normal-f02.${language}`).toMatch(ghostPattern);
      expect(RULEBOOK_NIGHT_SCRIPT.normalNight.find((entry) => entry.id === "normal-a03")!.text[language], `normal-a03.${language}`).toMatch(ghostPattern);
    }
  });
});
