import { PHONE_MODE } from "@/lib/phoneActionModes";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PhoneActionScreen } from "@/components/game/PhoneActionScreen";
import { getTranslation } from "@/lib/i18n";
import type { PhoneView } from "@/lib/phoneActions";

beforeEach(() => sessionStorage.clear());

const baseView: PhoneView = {
  id: "phone-session",
  mode: PHONE_MODE.WEREWOLF_HUNT,
  participantIds: ["wolf"],
  votes: {},
  players: [
    { id: "wolf", name: "Wolf", seat_position: 0, selectable: true, redX: false, dead: false, marker: "werewolf" },
    { id: "target", name: "Target", seat_position: 1, selectable: true, redX: false, dead: false, marker: null },
  ],
};

it.each(["en", "pt", "fr"] as const)("gives Santa identical neutral confirmation for either list in %s on both player and GM modals", language => {
  const view: PhoneView = { ...baseView, mode: PHONE_MODE.SANTA_DELIVER, completed: true,
    santaReveal: { targetPlayerId: "target", effect: "coal" } };
  const { rerender } = render(<PhoneActionScreen session={view} playerId="wolf" language={language} pending={false} connected onSend={vi.fn()} />);
  const result = screen.getByRole("status").outerHTML;
  expect(screen.queryByText(getTranslation(language).ui.phoneActions.naughtyKid)).not.toBeInTheDocument();
  expect(screen.queryByText(getTranslation(language).ui.phoneActions.niceKid)).not.toBeInTheDocument();
  expect(screen.getByRole("status").querySelector("img")).toBeNull();
  rerender(<PhoneActionScreen session={{ ...view, santaReveal: { targetPlayerId: "target", effect: "immunity_full" } }} playerId="wolf" language={language} pending={false} connected onSend={vi.fn()} />);
  expect(screen.getByRole("status").outerHTML).toBe(result);
  rerender(<PhoneActionScreen session={{ ...view, santaReveal: { targetPlayerId: "target", effect: "coal" } }} playerId="gm" gmControlled language={language} pending={false} connected onSend={vi.fn()} />);
  expect(screen.getByRole("status").outerHTML).toBe(result);
  rerender(<PhoneActionScreen session={{ ...view, santaReveal: { targetPlayerId: "target", effect: "immunity_full" } }} playerId="gm" gmControlled language={language} pending={false} connected onSend={vi.fn()} />);
  expect(screen.getByRole("status").outerHTML).toBe(result);
  expect(screen.queryByText(getTranslation(language).ui.phoneActions.niceKid)).not.toBeInTheDocument();
  expect(screen.queryByText(getTranslation(language).ui.phoneActions.naughtyKid)).not.toBeInTheDocument();
});

it("distinguishes a selectable Ghost, a selected target and an unavailable living player", () => {
  const view: PhoneView = { ...baseView, mode: PHONE_MODE.SHEPHERD_COMPARE, targetCount: 2,
    players: [...baseView.players.map(p => ({ ...p, dead: p.id === "target" })), { id: "blocked", name: "Blocked", seat_position: 2, dead: false, redX: false, selectable: false, marker: null }] };
  render(<PhoneActionScreen session={view} playerId="wolf" language="en" pending={false} connected onSend={vi.fn()} />);
  const ghost = screen.getByRole("button", { name: "Target" });
  expect(ghost).toBeEnabled();
  expect(ghost).toHaveAttribute("data-selection-state", "selectable");
  const blocked = screen.getByRole("button", { name: "Blocked" });
  expect(blocked).toBeDisabled();
  fireEvent.click(blocked);
  expect(blocked).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(ghost);
  expect(ghost).toHaveAttribute("data-selection-state", "selected");
});

describe("PhoneActionScreen", () => {
  it("requires Santa's single selection and confirms delivery without its outcome artwork", () => {
    const onSend = vi.fn();
    const view = { ...baseView, mode: PHONE_MODE.SANTA_DELIVER, sourcePlayerId: "wolf", targetCount: 1, minTargetCount: 1 };
    const { rerender } = render(<PhoneActionScreen session={view} playerId="wolf" language="en" pending={false} connected onSend={onSend} />);
    expect(screen.queryByRole("button", { name: "Ignore" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Wolf" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onSend).toHaveBeenCalledWith("confirm", "wolf", ["wolf"]);
    rerender(<PhoneActionScreen session={{ ...view, completed: true, santaReveal: { targetPlayerId: "target", effect: "coal" } }}
      playerId="wolf" language="en" pending={false} connected onSend={onSend} />);
    expect(screen.queryByRole("img", { name: "Coal" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Wolf chose");
    expect(screen.queryByText(/poison|alignment/i)).not.toBeInTheDocument();
  });

  it("lets Shepherd select a Ghost and another player, or Ignore without confirming targets", () => {
    const onSend = vi.fn();
    const view = { ...baseView, mode: PHONE_MODE.SHEPHERD_COMPARE, sourcePlayerId: "source", targetCount: 2, minTargetCount: 2,
      players: baseView.players.map(p => ({ ...p, marker: null, dead: p.id === "target" })) };
    const { rerender } = render(<PhoneActionScreen session={view} playerId="source" language="en" pending={false} connected onSend={onSend} />);
    fireEvent.click(screen.getByRole("button", { name: "Target" }));
    expect(screen.getByRole("button", { name: "Confirm" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Wolf" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onSend).toHaveBeenCalledWith("confirm", "target", ["target", "wolf"]);
    fireEvent.click(screen.getByRole("button", { name: "Ignore" })); expect(onSend).toHaveBeenCalledWith("ignore");
    rerender(<PhoneActionScreen session={{ ...view, completed: true, shepherdReveal: { playerIds: ["target", "wolf"], sameAlignment: false } }}
      playerId="source" language="en" pending={false} connected onSend={onSend} />);
    expect(screen.getByRole("status")).toHaveTextContent("NO");
  });

  it.each([PHONE_MODE.WEREWOLF_SEER_SAVE, PHONE_MODE.VAMPIRE_WEREWOLF_TURN])("shows only victim names for %s", (mode) => {
    const onSend = vi.fn();
    render(<PhoneActionScreen session={{ ...baseView, mode,
      players: baseView.players.map(player => ({ ...player, selectable: player.id === "target" })) }}
      playerId="wolf" language="en" pending={false} connected onSend={onSend} />);
    expect(screen.queryByTestId("phone-action-map")).not.toBeInTheDocument();
    expect(screen.getByTestId("hunt-victim-list")).toHaveTextContent("Target");
    expect(screen.queryByRole("button", { name: "Wolf" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Target" }));
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onSend).toHaveBeenCalledWith("confirm", "target", ["target"]);
    fireEvent.click(screen.getByRole("button", { name: "Ignore" }));
    expect(onSend).toHaveBeenCalledWith("ignore");
  });
  it("has localized shared choice prompts", () => {
    for (const language of ["en", "pt", "fr"] as const) {
      const prompts = getTranslation(language).ui.phoneActions;
      expect(prompts.chooseOnePlayer).toBeTruthy();
      expect(prompts.chooseTwoPlayers).toBeTruthy();
      expect(prompts.chooseOneOrTwoPlayers).toBeTruthy();
      expect(prompts.chooseCharacter).toBeTruthy();
    }
  });

  it("shows the action and target above short controls while preserving optional powers", () => {
    const witch = { ...baseView, mode: PHONE_MODE.EVIL_WITCH_POISON };
    const { rerender } = render(<PhoneActionScreen session={witch} playerId="wolf" language="en"
      pending={false} connected onSend={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Target" }));
    expect(screen.getByText("Choose 1 player.")).toBeInTheDocument();
    expect(screen.getByTestId("action-selection")).toHaveTextContent("Target");
    expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /poison target/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ignore" })).not.toBeInTheDocument();

    rerender(<PhoneActionScreen session={{ ...baseView, mode: PHONE_MODE.SHAMAN_SAVE }} playerId="wolf" language="en"
      pending={false} connected onSend={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Ignore" })).toBeInTheDocument();
  });

  it("lets the GM select and confirm a hunt without casting a player vote", () => {
    const onSend = vi.fn();
    render(<PhoneActionScreen session={baseView} playerId="gm" language="en" pending={false} connected gmControlled onSend={onSend} />);
    fireEvent.click(screen.getByRole("button", { name: "Target" }));
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: getTranslation("en").ui.phoneActions.killManually }));
    expect(onSend).toHaveBeenCalledWith("confirm", "target");
  });

  it("greys out ineligible Colossus targets and locks confirmed requests for approval", () => {
    const onSend = vi.fn();
    const session: PhoneView = { ...baseView, mode: PHONE_MODE.COLOSSUS_RETALIATION, players: baseView.players.map((p) => p.id === "wolf" ? { ...p, selectable: false } : p) };
    const { rerender } = render(<PhoneActionScreen session={session} playerId="wolf" language="en" pending={false} connected onSend={onSend} />);
    expect(screen.getByRole("button", { name: "Wolf" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Wolf" }).querySelector("span")).toHaveClass("grayscale");
    fireEvent.click(screen.getByRole("button", { name: "Target" }));
    fireEvent.click(screen.getByRole("button", { name: getTranslation("en").ui.actions.confirm }));
    expect(onSend).toHaveBeenCalledWith("confirm", "target");
    rerender(<PhoneActionScreen session={{ ...session, pendingTargetPlayerId: "target" }} playerId="wolf" language="en" pending={false} connected onSend={onSend} />);
    expect(screen.getByRole("button", { name: "Target" })).toBeDisabled();
    expect(screen.getByRole("button", { name: getTranslation("en").ui.actions.confirm })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(getTranslation("en").ui.phoneActions.waiting);
  });

  it("clearly distinguishes selectable Pyromaniac targets from unavailable players", () => {
    const session: PhoneView = {
      ...baseView,
      mode: PHONE_MODE.PYROMANIAC_BURN,
      sourcePlayerId: "wolf",
      players: baseView.players.map((player) => player.id === "wolf" ? { ...player, selectable: false } : player),
    };
    render(<PhoneActionScreen session={session} playerId="wolf" language="en" pending={false} connected onSend={vi.fn()} />);

    const unavailable = screen.getByRole("button", { name: "Wolf" });
    const selectable = screen.getByRole("button", { name: "Target" });
    expect(unavailable).toBeDisabled();
    expect(unavailable.querySelector("span")).toHaveClass("grayscale");
    expect(selectable).toBeEnabled();
    expect(selectable.querySelector("span")).toHaveClass("border-orange-400", "bg-orange-500/25");
  });
  it("mirrors votes for the GM without allowing a GM vote", () => {
    const onSend = vi.fn();
    const { rerender } = render(<PhoneActionScreen session={{ ...baseView, votes: { wolf: "target" } }}
      playerId="gm" language="en" pending={false} connected readOnly onSend={onSend} />);
    expect(screen.getByRole("button", { name: "Target" }).querySelector('span[title="Wolf"]')).toHaveTextContent("1");
    expect(screen.getByRole("button", { name: "Target" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Target" }));
    expect(onSend).not.toHaveBeenCalled();
    rerender(<PhoneActionScreen session={baseView} playerId="gm" language="en"
      pending={false} connected readOnly onSend={onSend} />);
    expect(screen.getByRole("button", { name: "Target" }).querySelector('span[title="Wolf"]')).not.toBeInTheDocument();
  });
  it("does not show the GM waiting message while a hunt selection is synchronizing", () => {
    render(
      <PhoneActionScreen
        session={baseView}
        playerId="wolf"
        language="en"
        pending
        connected
        onSend={vi.fn()}
      />,
    );

    expect(screen.queryByText(getTranslation("en").ui.phoneActions.waiting)).not.toBeInTheDocument();
  });

  it("keeps the waiting message for actions that require a final submission", () => {
    render(
      <PhoneActionScreen
        session={{ ...baseView, mode: PHONE_MODE.EVIL_WITCH_POISON, participantIds: ["wolf"] }}
        playerId="wolf"
        language="en"
        pending
        connected
        onSend={vi.fn()}
      />,
    );

    expect(screen.getByText(getTranslation("en").ui.phoneActions.waiting)).toBeInTheDocument();
  });

  it("lets the Spider Tamer change the target before confirming the web", () => {
    const onSend = vi.fn();
    const session: PhoneView = { ...baseView, mode: PHONE_MODE.SPIDER_TAMER_WEB, participantIds: ["wolf"], players: [
      ...baseView.players,
      { id: "other", name: "Other", seat_position: 2, selectable: true, redX: false, dead: false, marker: null },
    ] };
    const { rerender } = render(
      <PhoneActionScreen
        session={session}
        playerId="wolf"
        language="en"
        pending={false}
        connected
        onSend={onSend}
      />,
    );

    expect(screen.getByRole("region", { name: getTranslation("en").roleLabels.v23 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Target" }));
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByTestId("action-selection")).toHaveTextContent("Target");
    fireEvent.click(screen.getByRole("button", { name: "Other" }));
    expect(screen.getByTestId("action-selection")).toHaveTextContent("Other");
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: getTranslation("en").ui.actions.confirm }));
    expect(onSend).toHaveBeenCalledExactlyOnceWith("confirm", "other");
    rerender(<PhoneActionScreen session={{ ...session, pendingTargetPlayerId: "other" }} playerId="wolf"
      language="en" pending={false} connected onSend={onSend} />);
    expect(screen.getByRole("status")).toHaveTextContent("Wolf selected Other.");
    expect(screen.getByRole("button", { name: getTranslation("en").ui.actions.confirm })).toBeDisabled();
  });

  it("privately tells the cursed target without revealing the Mother", () => {
    render(<PhoneActionScreen session={{
      ...baseView,
      mode: PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE,
      sourcePlayerId: "mother",
      participantIds: ["mother", "target"],
      pendingTargetPlayerId: "target",
      pendingTargetPlayerIds: ["target"],
      completed: true,
    }} playerId="target" language="en" pending={false} connected onSend={vi.fn()} />);

    expect(screen.getByRole("region", { name: getTranslation("en").ui.phoneActions.curse })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(getTranslation("en").ui.phoneActions.cursedNotice);
    expect(screen.queryByText(getTranslation("en").roleLabels.m07)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: getTranslation("en").ui.actions.confirm })).not.toBeInTheDocument();
  });

  it.each([
    PHONE_MODE.SLEEPWALKER_VISIT,
    PHONE_MODE.PRIEST_CONFESSION,
  ] as const)("allows a %s to change targets before confirming", (mode) => {
    const onSend = vi.fn();
    const session: PhoneView = { ...baseView, mode, participantIds: ["wolf"], players: [
      ...baseView.players,
      { id: "other", name: "Other", seat_position: 2, selectable: true, redX: false, dead: false, marker: null },
    ] };
    render(<PhoneActionScreen session={session} playerId="wolf" language="en" pending={false} connected onSend={onSend} />);

    fireEvent.click(screen.getByRole("button", { name: "Target" }));
    expect(screen.getByRole("button", { name: "Target" })).toHaveAttribute("aria-pressed", "true");
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Other" }));
    expect(screen.getByRole("button", { name: "Target" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Other" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: getTranslation("en").ui.actions.confirm }));
    expect(onSend).toHaveBeenCalledExactlyOnceWith("confirm", "other");
  });

  it("shows selectable dead Priest targets as ordinary player bubbles", () => {
    const ghost = { id: "ghost", name: "Ghost", seat_position: 2, selectable: true, redX: false, dead: true, marker: null };
    render(<PhoneActionScreen session={{ ...baseView, mode: PHONE_MODE.PRIEST_CONFESSION, participantIds: ["wolf"], players: [...baseView.players, ghost] }}
      playerId="wolf" language="en" pending={false} connected onSend={vi.fn()} />);

    const ghostButton = screen.getByRole("button", { name: "Ghost" });
    expect(ghostButton).toBeEnabled();
    expect(ghostButton.querySelector("span")).not.toHaveClass("grayscale");
    expect(ghostButton.querySelector("span")).not.toHaveClass("opacity-30");
    expect(ghostButton.querySelector("span")).toHaveTextContent("G");
    expect(screen.queryByTestId("ghost-marker-ghost")).not.toBeInTheDocument();
    expect(screen.queryByTestId("ghost-tonight-victim-ghost")).not.toBeInTheDocument();
  });

  it.each([
    PHONE_MODE.SHAMAN_SAVE,
    PHONE_MODE.GRAVE_ROBBER_SWAP,
    PHONE_MODE.DEVOUT_SERVANT_SAVE,
  ] as const)("uses the tonight ghost artwork for red-X players in %s", (mode) => {
    render(<PhoneActionScreen session={{ ...baseView, mode, players: baseView.players.map((player) => (
      player.id === "target" ? { ...player, redX: true } : player
    )) }} playerId="wolf" language="en" pending={false} connected onSend={vi.fn()} />);

    expect(screen.getByTestId("ghost-tonight-victim-target")).toBeInTheDocument();
  });

  it("keeps the gray X for permanently dead players instead of the tonight-victim artwork", () => {
    render(<PhoneActionScreen session={{ ...baseView, mode: PHONE_MODE.SHAMAN_SAVE, players: baseView.players.map((player) => (
      player.id === "target" ? { ...player, dead: true, redX: true } : player
    )) }} playerId="wolf" language="en" pending={false} connected onSend={vi.fn()} />);

    const target = screen.getByRole("button", { name: "Target" });
    expect(target.querySelector("svg.lucide-x")).toHaveClass("text-muted-foreground");
    expect(screen.queryByTestId("ghost-tonight-victim-target")).not.toBeInTheDocument();
  });

  it("shows an approved Priest character card and opens its rulebook entry", () => {
    const onRoleClick = vi.fn();
    render(<PhoneActionScreen session={{ ...baseView, mode: PHONE_MODE.PRIEST_CONFESSION, priestReveal: { targetPlayerId: "target", roleId: "v03" } }}
      playerId="wolf" language="en" pending={false} connected onSend={vi.fn()} onRoleClick={onRoleClick} />);
    expect(screen.queryByTestId("phone-action-map")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: getTranslation("en").ui.actions.confirm })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Raven Tamer/i }));
    expect(onRoleClick).toHaveBeenCalledWith("v03");
  });

  it("uses a fluid map without a horizontal scroll container for large games", () => {
    const players = Array.from({ length: 24 }, (_, index) => ({
      id: `player-${index}`,
      name: `Player ${index + 1}`,
      seat_position: index,
      selectable: true,
      redX: false,
      dead: false,
      marker: null,
    }));
    const { container } = render(
      <PhoneActionScreen
        session={{ ...baseView, players }}
        playerId="wolf"
        language="en"
        pending={false}
        connected
        onSend={vi.fn()}
      />,
    );

    const map = screen.getByTestId("phone-action-map");
    expect(map).toHaveClass("w-full", "max-w-[19rem]");
    expect(map.parentElement).toHaveClass("touch-pan-y");
    expect(map.parentElement).not.toHaveClass("overflow-hidden");
    expect(container.querySelector(".overflow-x-auto")).not.toBeInTheDocument();
    expect(map.querySelector("button")?.style.left).toMatch(/%$/);
  });

  it("collects both Cupid targets before submitting the pair", () => {
    const onSend = vi.fn();
    const session: PhoneView = {
      ...baseView,
      mode: PHONE_MODE.CUPID_PAIR,
      participantIds: ["wolf"],
      minTargetCount: 2,
      targetCount: 2,
      players: [...baseView.players, { id: "second", name: "Second", seat_position: 2, selectable: true, redX: false, dead: false, marker: null }],
    };
    render(<PhoneActionScreen session={session} playerId="wolf" language="en" pending={false} connected onSend={onSend} />);
    const confirm = screen.getByRole("button", { name: getTranslation("en").ui.actions.confirm });
    expect(confirm).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Target" }));
    expect(confirm).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Second" }));
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    expect(onSend).toHaveBeenCalledWith("confirm", "target", ["target", "second"]);
  });

  it("allows a poisoned White Werewolf to confirm one or two victims", () => {
    const onSend = vi.fn();
    const session: PhoneView = {
      ...baseView,
      mode: PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION,
      minTargetCount: 1,
      targetCount: 2,
      players: [...baseView.players, { id: "second", name: "Second", seat_position: 2, selectable: true, redX: false, dead: false, marker: "werewolf" }],
    };
    render(<PhoneActionScreen session={session} playerId="wolf" language="en" pending={false} connected onSend={onSend} />);
    fireEvent.click(screen.getByRole("button", { name: "Target" }));
    const confirm = screen.getByRole("button", { name: getTranslation("en").ui.actions.confirm });
    expect(confirm).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Second" }));
    fireEvent.click(confirm);
    expect(onSend).toHaveBeenCalledWith("confirm", "target", ["target", "second"]);
  });

  it("shows the Secret Lover result without asking for another confirmation", () => {
    render(<PhoneActionScreen session={{ ...baseView, mode: PHONE_MODE.SECRET_LOVER_CHECK, pendingTargetPlayerId: "target", approvalResult: "denied" }} playerId="wolf"
      language="en" pending={false} connected onSend={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent(getTranslation("en").ui.actions.no);
    expect(screen.getByRole("status")).toHaveTextContent("Target");
    expect(screen.queryByTestId("phone-action-map")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: getTranslation("en").ui.actions.confirm })).not.toBeInTheDocument();
  });

  it("keeps a completed assassination visible with its actor and target", () => {
    render(<PhoneActionScreen session={{
      ...baseView,
      mode: PHONE_MODE.HUNTER_ASSASSINATION,
      sourcePlayerId: "wolf",
      completed: true,
      pendingTargetPlayerId: "target",
    }} playerId="wolf" language="en" pending={false} connected onSend={vi.fn()} />);

    expect(screen.getByRole("status")).toHaveTextContent("Wolf chose to assassinate Target.");
    expect(screen.getByRole("status").querySelector(".lucide-crosshair")).toBeInTheDocument();
    expect(screen.queryByTestId("phone-action-map")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: getTranslation("en").ui.actions.confirm })).not.toBeInTheDocument();
  });

  it("lets optional role actions be ignored", () => {
    const onSend = vi.fn();
    render(<PhoneActionScreen session={{ ...baseView, mode: PHONE_MODE.VINTNER_POISON }} playerId="wolf"
      language="en" pending={false} connected onSend={onSend} />);
    fireEvent.click(screen.getByRole("button", { name: getTranslation("en").ui.actions.ignore }));
    expect(onSend).toHaveBeenCalledWith("ignore");
  });
});
