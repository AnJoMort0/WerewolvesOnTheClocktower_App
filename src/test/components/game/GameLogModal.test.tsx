import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GameLogModal } from "@/components/game/GameLogModal";
import { LanguageContext, getTranslation } from "@/lib/i18n";
import type { GameLogEvent, GameLogPlayerSnapshot } from "@/lib/gameLog";

const snapshot = (id: string, name: string, role: GameLogPlayerSnapshot["role"]): GameLogPlayerSnapshot => ({
  id,
  name,
  role,
  status: "alive",
  permanentlyDead: false,
  poisoned: false,
  illusion: false,
  effects: [],
});

describe("GameLogModal", () => {
  it.each(["en", "pt", "fr"] as const)("retains the named attack and artwork on a prevented legacy attempt in %s", language => {
    render(<LanguageContext.Provider value={language}><GameLogModal open onOpenChange={vi.fn()} language={language}
      events={[{ id: "prevented", actionId: "hunt", createdAt: 1, phase: "night", phaseNumber: 2,
        action: "role_action", attackOutcome: "prevented", actorRole: "e01", target: snapshot("hood", "Hood", "v08b"), detail: "Hunter protection" }]}
      players={[]} roleAssignments={{}} playerStatuses={{}} permanentlyDead={new Set()} playerEffects={{}}
      poisonedPlayerId={null} illusionPlayerId={null} /></LanguageContext.Provider>);
    const row = document.querySelector("[data-log-row]");
    expect(row).toHaveTextContent(getTranslation(language).ui.actionKill);
    expect(row).toHaveTextContent(getTranslation(language).ui.attackOutcomes.prevented);
    expect(row).not.toHaveTextContent(getTranslation(language).ui.gameLog.actionLabels.role_action);
    expect(row).toHaveTextContent("Hunter protection");
    expect(row?.querySelector('img[src*="ghost.webp"]')).toBeInTheDocument();
  });
  it("renders a Traveller power event with its selected target and detail", () => {
    const boneCollector = snapshot("collector", "Collector", "t05");
    const deadPlayer = { ...snapshot("dead", "Mira", "e03"), status: "dead" as const, permanentlyDead: true };
    const event: GameLogEvent = {
      id: "traveller-power",
      createdAt: 1_700_000_000_000,
      phase: "day",
      phaseNumber: 2,
      action: "traveller_power",
      actor: boneCollector,
      actorRole: "t05",
      target: deadPlayer,
      participants: [boneCollector.id, deadPlayer.id],
      detail: "Copied the most recently deceased player's power.",
    };

    render(
      <LanguageContext.Provider value="en">
        <GameLogModal
          open
          onOpenChange={vi.fn()}
          language="en"
          events={[event]}
          players={[
            { id: boneCollector.id, name: boneCollector.name, seat_position: 0, character: "t05", is_alive: true },
            { id: deadPlayer.id, name: deadPlayer.name, seat_position: 1, character: "e03", is_alive: false },
          ]}
          roleAssignments={{ collector: "t05", dead: "e03" }}
          playerStatuses={{ collector: "alive", dead: "dead" }}
          permanentlyDead={new Set([deadPlayer.id])}
          playerEffects={{}}
          poisonedPlayerId={null}
          illusionPlayerId={null}
        />
      </LanguageContext.Provider>,
    );

    const logRow = document.querySelector("[data-log-row]");
    expect(logRow).toHaveTextContent("Traveller power");
    expect(logRow).toHaveTextContent("Copied the most recently deceased player's power.");
    expect(logRow).toHaveTextContent("Mira");
    expect(logRow?.querySelector('img[src*="point.webp"]')).toBeInTheDocument();
  });

  it("renders dense rows, omits legacy activity rows and filters by clicked participants", () => {
    const witch = snapshot("witch", "Beatrice", "e02");
    const wolf = snapshot("wolf", "Alexandre", "e01");
    const events: GameLogEvent[] = [
      { id: "poison", createdAt: 1_700_000_000_000, phase: "night", phaseNumber: 1, action: "poison", actor: witch, target: wolf },
      { id: "kill", createdAt: 1_700_000_060_000, phase: "night", phaseNumber: 1, action: "kill", actor: wolf, target: witch },
      { id: "legacy-activity", createdAt: 1_700_000_060_001, phase: "night", phaseNumber: 1, action: "effect_add", effect: "acted_tonight", target: wolf },
    ];

    render(
      <LanguageContext.Provider value="en">
        <GameLogModal
          open
          onOpenChange={vi.fn()}
          language="en"
          events={events}
          players={[
            { id: "witch", name: "Beatrice", seat_position: 0, character: "e02", is_alive: true },
            { id: "wolf", name: "Alexandre", seat_position: 1, character: "e01", is_alive: true },
          ]}
          roleAssignments={{ witch: "e02", wolf: "e01" }}
          playerStatuses={{ witch: "alive", wolf: "alive" }}
          permanentlyDead={new Set()}
          playerEffects={{}}
          poisonedPlayerId={null}
          illusionPlayerId={null}
        />
      </LanguageContext.Provider>,
    );

    const details = document.querySelectorAll("details");
    expect(details[0]).not.toHaveAttribute("open");
    expect(details[1]).toHaveAttribute("open");
    expect(document.querySelector("[data-log-groups]")).toHaveClass("xl:grid-cols-2");
    expect(document.querySelectorAll("[data-log-row]")).toHaveLength(2);

    fireEvent.click(screen.getAllByTitle("Beatrice")[0]);
    expect(document.querySelector("[data-selected-player]")).toHaveTextContent("Highlighting: Beatrice");
    document.querySelectorAll("[data-log-row]").forEach((row) => expect(row).toHaveClass("bg-primary/10"));
  });
});

it("distinguishes prevented, saved and successful attack outcomes in the log", () => {
  render(<LanguageContext.Provider value="en"><GameLogModal open onOpenChange={vi.fn()} language="en"
    events={(["prevented", "saved", "successful"] as const).map((attackOutcome, index) => ({
      id: `attack-${index}`, createdAt: index + 1, phase: "night" as const, phaseNumber: 1,
      action: "role_action" as const, attackOutcome,
    }))}
    players={[]} roleAssignments={{}} playerStatuses={{}} permanentlyDead={new Set()}
    playerEffects={{}} poisonedPlayerId={null} illusionPlayerId={null} /></LanguageContext.Provider>);
  expect(screen.getByText("Prevented")).toBeInTheDocument();
  expect(screen.getByText("Saved")).toBeInTheDocument();
  expect(screen.getByText("Successful")).toBeInTheDocument();
});

it.each(["en", "pt", "fr"] as const)("renders exiled Travellers like executions in %s with exile artwork", (language) => {
  const exiled = { ...snapshot("trav", "Nomad", "t01"), status: "dead" as const, permanentlyDead: true };
  render(
    <LanguageContext.Provider value={language}>
      <GameLogModal
        open
        onOpenChange={vi.fn()}
        language={language}
        events={[{ id: "exile-1", createdAt: 1, phase: "tribunal", phaseNumber: 2, action: "exile", target: exiled }]}
        players={[{ id: "trav", name: "Nomad", seat_position: 0, character: "t01", is_alive: false }]}
        roleAssignments={{ trav: "t01" }}
        playerStatuses={{ trav: "dead" }}
        permanentlyDead={new Set(["trav"])}
        playerEffects={{}}
        poisonedPlayerId={null}
        illusionPlayerId={null}
      />
    </LanguageContext.Provider>,
  );
  const copy = getTranslation(language).ui.gameLog;
  const row = document.querySelector("[data-log-row]");
  expect(row).toHaveTextContent(copy.village);
  expect(row).toHaveTextContent(copy.actionLabels.exile);
  expect(row).toHaveTextContent("Nomad");
  expect(row?.querySelector('img[src*="ghost_exiled.webp"]')).toBeInTheDocument();
});
