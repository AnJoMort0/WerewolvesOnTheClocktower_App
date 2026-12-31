import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ChronicleControls, VillageChronicle } from "@/components/game/VillageChronicle";
import type { Notice } from "@/lib/chronicle";

describe("VillageChronicle", () => {
  it("renders the gazette masthead, edition, subtitle, empty state, and phase legend across EN/PT/FR", () => {
    const cases = [
      { lang: "en" as const, title: "Village Chronicle", edition: "Edition 3", subtitle: "Official Village Gazette", empty: "No recent announcements", night: "Night", day: "Day", tribunal: "Tribunal" },
      { lang: "pt" as const, title: "Crónica da Aldeia", edition: "Edição 3", subtitle: "Gazeta Oficial da Aldeia", empty: "Sem anúncios recentes", night: "Noite", day: "Dia", tribunal: "Tribunal" },
      { lang: "fr" as const, title: "Chronique du village", edition: "Édition 3", subtitle: "Gazette Officielle du Village", empty: "Aucune annonce récente", night: "Nuit", day: "Jour", tribunal: "Tribunal" },
    ];
    const { rerender } = render(<VillageChronicle entries={[]} cycle={3} language="en" />);
    for (const c of cases) {
      rerender(<VillageChronicle entries={[]} cycle={3} language={c.lang} />);
      const aside = screen.getByRole("complementary", { name: c.title });
      expect(within(aside).getByRole("heading", { name: c.title })).toBeVisible();
      expect(within(aside).getByText(c.edition)).toBeVisible();
      expect(within(aside).getByText(c.subtitle)).toBeVisible();
      expect(within(aside).getByText(c.empty)).toBeVisible();
      const footer = aside.querySelector("footer")!;
      expect(footer).toHaveTextContent(c.night);
      expect(footer).toHaveTextContent(c.day);
      expect(footer).toHaveTextContent(c.tribunal);
    }
  });

  it("classifies all 8 notice kinds with distinct sections, phase stamps, and exact headline text", () => {
    const entries: Notice[] = [
      { id: "n1", cycle: 1, kind: "dawn", name: "Alex" },
      { id: "n2", cycle: 2, kind: "death", name: "Bea" },
      { id: "n3", cycle: 2, kind: "tribunal-death", name: "Carl" },
      { id: "n4", cycle: 2, kind: "execution", name: "Dora" },
      { id: "n5", cycle: 2, kind: "fraud", name: null },
      { id: "n6", cycle: 2, kind: "secret-lover", name: null },
      { id: "n7", cycle: 2, kind: "arrival", name: "Eli" },
      { id: "n8", cycle: 2, kind: "departure", name: "Fay" },
    ];
    render(<VillageChronicle entries={entries} cycle={2} language="en" />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(8);

    // recentNotices reverses order (newest first).
    const expectations = [
      { id: "n8", section: "registry", label: "Town Registry", stamp: "tribunal", sr: "Tribunal 2", text: "Left the village · Fay" },
      { id: "n7", section: "registry", label: "Town Registry", stamp: "cycle", sr: "Cycle 2", text: "Arrived · Eli" },
      { id: "n6", section: "gossip", label: "Village Gossip", stamp: "tribunal", sr: "Tribunal 2", text: /Secret Lover/i },
      { id: "n5", section: "gossip", label: "Village Gossip", stamp: "tribunal", sr: "Tribunal 2", text: /Fraud/i },
      { id: "n4", section: "execution", label: "Public Execution", stamp: "tribunal", sr: "Tribunal 2", text: "Executed · Dora" },
      { id: "n3", section: "obituary", label: "Obituary", stamp: "tribunal", sr: "Tribunal 2", text: "Died during Tribunal · Carl" },
      { id: "n2", section: "obituary", label: "Obituary", stamp: "day", sr: "Day 2", text: "Died during the day · Bea" },
      { id: "n1", section: "obituary", label: "Obituary", stamp: "night", sr: "Night 1", text: "Died overnight · Alex" },
    ];

    expectations.forEach((exp, index) => {
      const item = items[index];
      expect(item).toHaveAttribute("data-chronicle-section", exp.section);
      expect(item).toHaveTextContent(exp.label);
      const stamp = item.querySelector("[data-chronicle-stamp]");
      expect(stamp).toHaveAttribute("data-chronicle-stamp", exp.stamp);
      expect(stamp).toHaveTextContent(exp.sr);
      expect(item).toHaveTextContent(exp.text);
    });
  });

  it("renders ChronicleControls with stamp/section metadata and exact publish/retract aria-labels", () => {
    const onToggle = vi.fn();
    const execution: Notice = { id: "e1", cycle: 2, kind: "execution", name: "Judge" };
    const gossip: Notice = { id: "g1", cycle: 2, kind: "fraud", name: null };

    render(
      <ChronicleControls
        language="en"
        busy={false}
        choices={[execution, gossip]}
        published={[execution]}
        onToggle={onToggle}
      />,
    );

    const retract = screen.getByRole("button", { name: "Retract · Executed · Judge" });
    fireEvent.click(retract);
    expect(onToggle).toHaveBeenCalledWith(execution);

    const publish = screen.getByRole("button", { name: /^Publish · /i });
    expect(publish).toBeVisible();
    expect(document.querySelectorAll("[data-chronicle-stamp='tribunal']")).toHaveLength(2);
    expect(screen.getByText("Public Execution")).toBeVisible();
    expect(screen.getByText("Village Gossip")).toBeVisible();
  });
});
