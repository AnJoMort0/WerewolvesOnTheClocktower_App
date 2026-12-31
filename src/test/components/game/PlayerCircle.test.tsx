import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlayerCircle } from "@/components/game/PlayerCircle";
import { EMPTY_POWER_STATE } from "@/lib/powerState";
import { getEffectLabel, getRoleLabel, getTranslation, LanguageContext } from "@/lib/i18n";
import { ROLES } from "@/lib/roles";
import appearsGoodIcon from "@/assets/display/icons/appears_good.webp";
import illusionIcon from "@/assets/display/icons/illusion.webp";
import { resolveRoleImage, SKIN_PACK_ORDER } from "@/lib/skinPacks";

describe("PlayerCircle drag and power controls", () => {
  it("shows the Tamer's intrinsic Appears Good reminder only on private GM surfaces", () => {
    const props = { isGM: true, isPlaying: true, totalSlots: 1, onDropPlayer: vi.fn(),
      players: [{ id: "tamer", name: "Tamer", seat_position: 0, character: "m06", is_alive: true }],
      roleAssignments: { tamer: "m06" as const } };
    const { container, rerender } = render(<PlayerCircle {...props} />);
    const badge = container.querySelector('[data-character-property="appears-good"]');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveAttribute("src", appearsGoodIcon);
    expect(badge).not.toHaveAttribute("src", illusionIcon);
    rerender(<PlayerCircle {...props} hideSensitiveInfo />);
    expect(container.querySelector('[data-character-property]')).toBeNull();
    rerender(<PlayerCircle {...props} roleAssignments={{ tamer: "e01" }} />);
    expect(container.querySelector('[data-character-property]')).toBeNull();
  });
  it("keeps eligible dead-actor glow colours outside the portrait's death grayscale", () => {
    const { container, getByAltText } = render(<PlayerCircle isGM isPlaying totalSlots={1} onDropPlayer={vi.fn()}
      players={[{ id: "actor", name: "Actor", seat_position: 0, character: "a04", is_alive: false }]}
      roleAssignments={{ actor: "v08" }} permanentlyDead={new Set(["actor"])}
      effectGlows={{ actor: ["poison"] }} poisonedPlayerIds={new Set(["actor"])} />);
    expect(container.querySelector("[data-effect-glow]")?.closest(".grayscale")).toBeNull();
    expect(getByAltText(getRoleLabel("v08", "pt"))).toHaveClass("grayscale");
  });
  it("keeps ordered simultaneous statuses separate from copied power controls and hides them on public views", () => {
    const props = { isGM: true, isPlaying: true, totalSlots: 1, onDropPlayer: vi.fn(),
      players: [{ id: "alice", name: "Alice", seat_position: 0, character: "a04", is_alive: true }],
      roleAssignments: { alice: "v10" as const }, baseRoleAssignments: { alice: "a04" as const },
      abilityRoleAssignments: { alice: "v10" as const }, independentPowerStates: { alice: { ...EMPTY_POWER_STATE, paranoidCharges: 1 } },
      onIndependentPowerStateChange: vi.fn(), onParanoidChargeToggle: vi.fn(),
      playerEffects: { alice: new Set(["lover", "immunity_full", "cursed"] as const) },
      poisonedPlayerIds: new Set(["alice"]), illusionPlayerIds: new Set(["alice"]) };
    const { container, getAllByRole, rerender } = render(<PlayerCircle {...props} />);
    expect([...container.querySelectorAll("[data-status-icon]")].map(e => e.getAttribute("data-status-icon"))).toEqual(["cursed", "poison", "illusion", "immunity_full", "lover"]);
    expect(getAllByRole("checkbox").every(box => box.closest("[data-player-power-usage]") && !box.closest("[data-player-status-icons]"))).toBe(true);
    rerender(<PlayerCircle {...props} hideSensitiveInfo />);
    expect(container.querySelector("[data-player-status-icons]")).toBeNull();
  });
  it("exposes the selected player's real route only in the visible development GM popover", () => {
    const circle = (developmentMode: boolean, hideSensitiveInfo = false) => <LanguageContext.Provider value="en"><PlayerCircle
      isGM isPlaying developmentMode={developmentMode} hideSensitiveInfo={hideSensitiveInfo} totalSlots={1}
      players={[{ id: "alice", name: "Alice", seat_position: 0, character: "v01", is_alive: true }]}
      roleAssignments={{ alice: "v01" }} contextualActions={() => []} onDropPlayer={vi.fn()} />
    </LanguageContext.Provider>;
    const { getByRole, queryByRole, rerender } = render(circle(true));
    fireEvent.click(getByRole("button", { name: "Alice" }));
    expect(getByRole("link", { name: "See Player's Device" })).toHaveAttribute("href", "/play/alice");
    rerender(circle(false));
    expect(queryByRole("link", { name: "See Player's Device" })).toBeNull();
    rerender(circle(true, true));
    expect(queryByRole("link", { name: "See Player's Device" })).toBeNull();
  });
  it.each(["en", "pt", "fr"] as const)("labels empty seats and insertion gaps in %s", language => {
    const { getByLabelText } = render(<LanguageContext.Provider value={language}><PlayerCircle
      isGM totalSlots={6} allowSeatDrag onInsertPlayer={vi.fn()} onDropPlayer={vi.fn()}
      players={[0, 1, 5].map(seat_position => ({ id: String(seat_position), name: String(seat_position), seat_position, character: null, is_alive: true }))}
    /></LanguageContext.Provider>);
    const labels = getTranslation(language).ui;
    expect(getByLabelText(labels.emptySeat.replace("{seat}", "3"))).toBeVisible();
    fireEvent.dragStart(document.body, { dataTransfer: { getData: (key: string) => key === "playerId" ? "0" : "" } });
    expect(getByLabelText(labels.insertAfterSeat.replace("{seat}", "1"))).toBeVisible();
  });

  it("retains player nodes across rearrangement and Traveller insertion", () => {
    const players = ["alice", "bob", "charlie"].map((id, seat_position) => ({
      id, name: id, seat_position, character: null, is_alive: true,
    }));
    const props = { isGM: true, onDropPlayer: vi.fn(), allowSeatDrag: true };
    const { container, rerender } = render(<PlayerCircle {...props} players={players} totalSlots={3} />);
    const alice = container.querySelector('[data-seated-player="alice"]');
    rerender(<PlayerCircle {...props} players={players.map(p => ({ ...p, seat_position: (p.seat_position + 1) % 3 }))} totalSlots={3} />);
    expect(container.querySelector('[data-seated-player="alice"]')).toBe(alice);
    expect(alice).toHaveAttribute("data-seat-position", "1");
    rerender(<PlayerCircle {...props} players={[...players, { id: "traveller", name: "Traveller", seat_position: 3, character: "t01", is_alive: true }]} totalSlots={4} />);
    expect(container.querySelector('[data-seated-player="alice"]')).toBe(alice);
    expect(container.querySelectorAll('[data-seated-player]')).toHaveLength(4);
  });

  it("only offers adjacent occupied numbered gaps, including wraparound, during player drags", () => {
    const props = { isGM: true, totalSlots: 7, onDropPlayer: vi.fn(), allowSeatDrag: true, onInsertPlayer: vi.fn(),
      players: [0, 1, 3, 6].map(seat_position => ({ id: String(seat_position), name: String(seat_position), seat_position, character: null, is_alive: true })) };
    const { container, rerender } = render(<PlayerCircle {...props} />);
    const transfer = (playerId: string) => ({ getData: (key: string) => key === "playerId" ? playerId : "" });
    expect(container.querySelectorAll('[data-seat-insertion]')).toHaveLength(0);
    fireEvent.dragStart(document.body, { dataTransfer: transfer("0") });
    expect([...container.querySelectorAll('[data-seat-insertion]')].map(e => e.getAttribute("data-seat-insertion"))).toEqual(["0", "6"]);
    expect(container.querySelectorAll('[aria-label$="vazio"]')).toHaveLength(3);
    fireEvent.dragEnd(document.body);
    expect(container.querySelector('[data-seat-insertion]')).toBeNull();
    fireEvent.dragStart(document.body, { dataTransfer: transfer("") }); // role/action drag
    expect(container.querySelector('[data-seat-insertion]')).toBeNull();
    fireEvent.dragStart(document.body, { dataTransfer: transfer("unrelated-player") });
    expect(container.querySelector('[data-seat-insertion]')).toBeNull();
    rerender(<PlayerCircle {...props} insertionPlayerId="traveller" isPlaying />);
    fireEvent.dragStart(document.body, { dataTransfer: transfer("0") });
    expect(container.querySelector('[data-seat-insertion]')).toBeNull();
  });

  it("exposes the same Paranoid and Angel usage counts and independent copy edits on the circle", () => {
    const original = vi.fn(), copied = vi.fn();
    const players = ["paranoid", "angel"].map((id, seat_position) => ({ id, name: id, seat_position, character: null, is_alive: true }));
    const { getAllByRole, rerender } = render(<PlayerCircle isGM isPlaying totalSlots={2} players={players}
      onDropPlayer={vi.fn()} roleAssignments={{ paranoid: "v10", angel: "v18" }} paranoidCharges={1} angelCharges={2}
      onParanoidChargeToggle={original} onAngelChargeToggle={vi.fn()} />);
    const boxes = getAllByRole("checkbox");
    expect(boxes.map(box => box.getAttribute("aria-checked"))).toEqual(["true", "false", "true", "true"]);
    fireEvent.click(boxes[1]); expect(original).toHaveBeenCalledWith(1);
    rerender(<PlayerCircle isGM isPlaying totalSlots={2} players={players} onDropPlayer={vi.fn()}
      roleAssignments={{ paranoid: "v10", angel: "v18" }} baseRoleAssignments={{ paranoid: "a04", angel: "v18" }}
      independentPowerStates={{ paranoid: { ...EMPTY_POWER_STATE, paranoidCharges: 1 } }}
      onIndependentPowerStateChange={copied} onParanoidChargeToggle={original} />);
    fireEvent.click(getAllByRole("checkbox")[0]);
    expect(copied).toHaveBeenCalledWith("paranoid", expect.objectContaining({ paranoidCharges: 0 }));
    expect(original).toHaveBeenCalledTimes(1);
  });
  it.each(SKIN_PACK_ORDER)("keeps poison separate from affiliation and private in the %s skin", (skinPackId) => {
    const props = { isGM: true, isPlaying: true, totalSlots: 1, onDropPlayer: vi.fn(),
      players: [{ id: "bear", name: "Bear", seat_position: 0, character: "v02", is_alive: true }],
      roleAssignments: { bear: "v02" as const }, skinPackId };
    const { getByAltText, rerender, container } = render(<PlayerCircle {...props} />);
    const card = () => getByAltText(getRoleLabel("v02", "pt")).parentElement;
    expect(card()).toHaveClass("border-green-500/80");
    expect(container.querySelector("[data-effect-glow]")).toBeNull();
    const poison = { poisonedPlayerIds: new Set(["bear"]), effectGlows: { bear: ["poison" as const] } };
    rerender(<PlayerCircle {...props} {...poison} />);
    expect(card()).toHaveClass("border-green-500/80");
    expect(container.querySelector("[data-effect-glow]")).toHaveAttribute("data-effect-glow", "poison");
    rerender(<PlayerCircle {...props} {...poison} objectiveRoleAssignments={{ bear: "e02" }} />);
    expect(card()).toHaveClass("border-rose-500/90");
    expect(container.querySelector("[data-effect-glow]")).toHaveAttribute("aria-hidden", "true");
    rerender(<PlayerCircle {...props} {...poison} hideSensitiveInfo />);
    expect(container.querySelector("[data-effect-glow]")).toBeNull();
    rerender(<PlayerCircle {...props} {...poison} isGM={false} />);
    expect(container.querySelector("[data-effect-glow]")).toBeNull();
  });
  it("does not render archived Bureaucrat (t06) checkboxes on the GM circle", () => {
    const props = { isGM: true, isPlaying: true, totalSlots: 1, onDropPlayer: vi.fn(),
      players: [{ id: "bureaucrat", name: "Bureaucrat", seat_position: 0, character: "t06", is_alive: true, is_traveller: true }],
      roleAssignments: { bureaucrat: "t06" } as unknown as Record<string, import("@/lib/roles").RoleId> };
    const { queryByRole } = render(<PlayerCircle {...props} />);
    expect(queryByRole("checkbox", { name: "Poder usado · Bureaucrat · 1" })).toBeNull();
    expect(queryByRole("checkbox", { name: "Poder usado · Bureaucrat · 2" })).toBeNull();
  });
  it("distinguishes GM affiliations while keeping public circles neutral", () => {
    const players = [
      { id: "bear", name: "Bear", seat_position: 0, character: "v02", is_alive: true },
      { id: "wolf", name: "Wolf", seat_position: 1, character: "e01", is_alive: true },
      { id: "thief", name: "Thief", seat_position: 2, character: "f01", is_alive: true },
      { id: "dog", name: "Dog", seat_position: 3, character: "a02", is_alive: true },
    ];
    const roleAssignments = { bear: "v02" as const, wolf: "e01" as const, thief: "f01" as const, dog: "a02" as const };
    const { getByAltText, getByText, rerender } = render(<PlayerCircle isGM isPlaying totalSlots={4}
      players={players} onDropPlayer={vi.fn()} roleAssignments={roleAssignments}
      objectiveRoleAssignments={{ ...roleAssignments, dog: "e01" }} />);
    expect(getByAltText(getRoleLabel("v02", "pt")).parentElement).toHaveClass("border-green-500/80");
    expect(getByAltText(getRoleLabel("e01", "pt")).parentElement).toHaveClass("border-rose-500/90");
    expect(getByAltText(getRoleLabel("f01", "pt")).parentElement).toHaveClass("border-amber-400/75");
    expect(getByAltText(getRoleLabel("a02", "pt")).parentElement).toHaveClass("border-rose-500/90");
    expect(getByText("Bear")).toHaveClass("text-foreground");
    expect(getByText("Wolf")).toHaveClass("text-foreground");

    rerender(<PlayerCircle totalSlots={4} players={players} onDropPlayer={vi.fn()}
      roleAssignments={roleAssignments} hideSensitiveInfo />);
    expect(getByText("Bear")).toHaveClass("text-foreground");
    expect(getByText("Wolf")).toHaveClass("text-foreground");
  });
  it("keeps scheduled Monkey reveal in the script and drags ready Colossus copies with their own source IDs", () => {
    const { container, rerender } = render(<PlayerCircle isGM isPlaying totalSlots={4} onDropPlayer={vi.fn()}
      players={["colossus", "actor", "monkey", "waiting"].map((id, seat_position) => ({ id, name: id, seat_position, character: "v27", is_alive: true }))}
      roleAssignments={{ colossus: "v27", actor: "v27", monkey: "v26", waiting: "v27" }}
      baseRoleAssignments={{ colossus: "v27", actor: "a04", monkey: "v26", waiting: "v27" }}
      abilityRoleAssignments={{ colossus: "v27", actor: "v27", monkey: "v26", waiting: "v27" }}
      playerStatuses={{ colossus: "dead-this-night", actor: "dead-this-night" }}
      colossusReadyPlayerIds={new Set(["colossus", "actor"])} />);
    const sources = Array.from(container.querySelectorAll('[draggable="true"]'));
    expect(sources).toHaveLength(2);
    sources.forEach((node, index) => {
      const dataTransfer = { setData: vi.fn(), getData: () => "", effectAllowed: "" };
      fireEvent.dragStart(node, { dataTransfer });
      expect(dataTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", ["colossus", "actor"][index]);
      expect(dataTransfer.setData).toHaveBeenCalledWith("action", "role-v27");
    });
    rerender(<PlayerCircle isGM isPlaying totalSlots={1} onDropPlayer={vi.fn()}
      players={[{ id: "colossus", name: "Colossus", seat_position: 0, character: "v27", is_alive: false }]}
      roleAssignments={{ colossus: "v27" }} playerStatuses={{ colossus: "dead" }} permanentlyDead={new Set(["colossus"])}
      colossusReadyPlayerIds={new Set()} />);
    expect(container.querySelector('[draggable="true"]')).toBeNull();
  });
  it("hides the exhaustion checkbox during the first night", () => {
    const props = { isGM: true, isPlaying: true, totalSlots: 1, onDropPlayer: vi.fn(),
      players: [{ id: "monkey", name: "Monkey", seat_position: 0, character: "v26", is_alive: true }],
      roleAssignments: { monkey: "v26" as const }, onMonkeyDisabledToggle: vi.fn() };
    const { queryByRole, getByRole, rerender } = render(<PlayerCircle {...props} showFoxCheckbox={false} />);
    expect(queryByRole("checkbox", { name: "Poder esgotado" })).toBeNull();
    rerender(<PlayerCircle {...props} showFoxCheckbox />);
    expect(getByRole("checkbox", { name: "Poder esgotado" })).not.toBeChecked();
  });

  it("does not make Little Girl draggable from the player circle", () => {
    const { container } = render(<PlayerCircle isGM isPlaying totalSlots={1} onDropPlayer={vi.fn()}
      players={[{ id: "girl", name: "Little Girl", seat_position: 0, character: "v01", is_alive: true }]}
      roleAssignments={{ girl: "v01" }} />);

    expect(container.querySelector('[draggable="true"]')).toBeNull();
    expect(container.querySelector("img")?.closest('[draggable="true"]')).toBeNull();
  });

  it("drags an eligible Mother to apply her Curse and disables dragging when she cannot act", () => {
    const props = {
      isGM: true, isPlaying: true, totalSlots: 2, onDropPlayer: vi.fn(),
      players: [
        { id: "mother", name: "Mother", seat_position: 0, character: "m07", is_alive: true },
        { id: "target", name: "Target", seat_position: 1, character: "v01", is_alive: true },
      ],
      roleAssignments: { mother: "m07" as const, target: "v01" as const },
      abilityRoleAssignments: { mother: "m07" as const, target: "v01" as const },
    };
    const { container, rerender } = render(<PlayerCircle {...props}
      motherCurseActionSourcePlayerIds={new Set(["mother"])} />);
    const draggable = container.querySelector<HTMLElement>('[draggable="true"]')!;
    const dataTransfer = { setData: vi.fn(), getData: () => "", effectAllowed: "" };
    fireEvent.dragStart(draggable, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith("action", "role-m07");
    expect(dataTransfer.setData).toHaveBeenCalledWith("sourcePlayerId", "mother");

    rerender(<PlayerCircle {...props} motherCurseActionSourcePlayerIds={new Set()} />);
    expect(container.querySelector('[draggable="true"]')).toBeNull();
  });

  it("makes lobby seats movable and lets an unplaced Traveller use a gap", () => {
    const onInsertPlayer = vi.fn();
    const { container, getByLabelText } = render(<PlayerCircle
      isGM
      totalSlots={2}
      allowSeatDrag
      insertionPlayerId="traveller"
      onInsertPlayer={onInsertPlayer}
      onDropPlayer={vi.fn()}
      players={[
        { id: "traveller", name: "Traveller", seat_position: null, character: "t01", is_alive: true },
        { id: "alice", name: "Alice", seat_position: 0, character: null, is_alive: true },
        { id: "bob", name: "Bob", seat_position: 1, character: null, is_alive: true },
      ]}
    />);

    expect(container.querySelectorAll('[draggable="true"]')).toHaveLength(2);
    const dataTransfer = { getData: (key: string) => key === "playerId" ? "traveller" : "", setData: vi.fn(), effectAllowed: "" };
    expect(container.querySelector('[data-seat-insertion]')).toBeNull();
    fireEvent.dragStart(document.body, { dataTransfer });
    fireEvent.drop(getByLabelText("Inserir depois do lugar 1"), { dataTransfer });
    expect(container.querySelector('[data-seat-insertion]')).toBeNull();
    expect(onInsertPlayer).toHaveBeenCalledWith("traveller", 0);
  });

  it("lets any lobby player be dropped between occupied seats", () => {
    const onInsertPlayer = vi.fn();
    const { container, getByLabelText } = render(<PlayerCircle
      isGM
      totalSlots={3}
      allowSeatDrag
      onInsertPlayer={onInsertPlayer}
      onDropPlayer={vi.fn()}
      players={[
        { id: "alice", name: "Alice", seat_position: 0, character: null, is_alive: true },
        { id: "bob", name: "Bob", seat_position: 1, character: null, is_alive: true },
        { id: "charlie", name: "Charlie", seat_position: null, character: null, is_alive: true },
      ]}
    />);
    const dataTransfer = { getData: (key: string) => key === "playerId" ? "charlie" : "", setData: vi.fn(), effectAllowed: "" };
    expect(container.querySelector('[data-seat-insertion]')).toBeNull();
    fireEvent.dragStart(document.body, { dataTransfer });
    expect(container.querySelectorAll('[data-seat-insertion]')).toHaveLength(1);
    expect(getByLabelText("Lugar 3 vazio")).toBeVisible();
    fireEvent.drop(getByLabelText("Inserir depois do lugar 1"), { dataTransfer });
    expect(onInsertPlayer).toHaveBeenCalledWith("charlie", 0);
  });

  it("makes an unused Gunslinger draggable and disables the drag after use", () => {
    const player = { id: "gunslinger", name: "Gunslinger", seat_position: 0, character: "t03", is_alive: true };
    const props = { isGM: true, isPlaying: true, totalSlots: 1, onDropPlayer: vi.fn(), players: [player],
      roleAssignments: { gunslinger: "t03" as const }, abilityRoleAssignments: { gunslinger: "t03" as const },
      onTravellerPowerUsedToggle: vi.fn() };
    const { container, getByRole, rerender } = render(<PlayerCircle {...props} usedTravellerPowerIds={new Set()} />);
    const draggable = container.querySelector<HTMLElement>('[draggable="true"]')!;
    const dataTransfer = { setData: vi.fn(), getData: () => "", effectAllowed: "" };
    fireEvent.dragStart(draggable, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith("action", "role-t03");
    expect(getByRole("checkbox", { name: "Poder usado" })).not.toBeChecked();

    rerender(<PlayerCircle {...props} usedTravellerPowerIds={new Set(["gunslinger"])} />);
    expect(container.querySelector('[draggable="true"]')).toBeNull();
    expect(getByRole("checkbox", { name: "Poder usado" })).toBeChecked();
  });

  it("drags the Devil's Advocate and shows the poisoned execution marker", () => {
    const { container, getByLabelText } = render(<PlayerCircle isGM isPlaying totalSlots={1} onDropPlayer={vi.fn()}
      players={[{ id: "advocate", name: "Advocate", seat_position: 0, character: "t04", is_alive: true }]}
      roleAssignments={{ advocate: "t04" }} abilityRoleAssignments={{ advocate: "t04" }}
      playerEffects={{ advocate: new Set(["devil_advocate_execution"]) }} />);
    const draggable = container.querySelector<HTMLElement>('[draggable="true"]')!;
    const dataTransfer = { setData: vi.fn(), getData: () => "", effectAllowed: "" };
    fireEvent.dragStart(draggable, { dataTransfer });

    expect(dataTransfer.setData).toHaveBeenCalledWith("action", "role-t04");
    expect(getByLabelText(getEffectLabel("devil_advocate_execution", "pt"))).toBeInTheDocument();
  });

  it("allows restoring exhausted powers independently without changing player status", () => {
    const onMonkeyDisabledToggle = vi.fn(), onIndependentPowerStateChange = vi.fn(), onPlayerStatusChange = vi.fn();
    const { getAllByRole, rerender } = render(<PlayerCircle isGM isPlaying totalSlots={2}
      players={[{ id: "monkey", name: "Monkey", seat_position: 0, character: "v26", is_alive: true },
        { id: "actor", name: "Actor", seat_position: 1, character: "a04:v26", is_alive: true }]}
      onDropPlayer={vi.fn()} contextualActions={() => [{ id: "manual-kill", category: "Kill", label: "Kill", onSelect: onPlayerStatusChange }]}
      roleAssignments={{ monkey: "v26", actor: "v26" }} baseRoleAssignments={{ monkey: "v26", actor: "a04" }}
      monkeyDisabled onMonkeyDisabledToggle={onMonkeyDisabledToggle}
      independentPowerStates={{ actor: { ...EMPTY_POWER_STATE, monkeyDisabled: true } }}
      onIndependentPowerStateChange={onIndependentPowerStateChange} />);
    const checkboxes = getAllByRole("checkbox", { name: "Poder esgotado" });
    expect(checkboxes).toHaveLength(2);
    checkboxes.forEach((checkbox) => { expect(checkbox).toBeChecked(); fireEvent.click(checkbox); });
    expect(onMonkeyDisabledToggle).toHaveBeenCalledOnce();
    expect(onIndependentPowerStateChange).toHaveBeenCalledExactlyOnceWith("actor",
      expect.objectContaining({ monkeyDisabled: false }));
    expect(onPlayerStatusChange).not.toHaveBeenCalled();
    rerender(<PlayerCircle totalSlots={1} isPlaying onDropPlayer={vi.fn()}
      players={[{ id: "monkey", name: "Monkey", seat_position: 0, character: "v26", is_alive: true }]}
      roleAssignments={{ monkey: "v26" }} monkeyDisabled onMonkeyDisabledToggle={onMonkeyDisabledToggle} />);
    expect(document.querySelector('button[role="checkbox"]')).toBeNull();
  });

  it("shows Traveller alignment skins to the GM while keeping the public circle neutral", () => {
    const player = { id: "traveller", name: "Traveller", seat_position: 0, character: "t01", is_alive: true };
    const { getByAltText, rerender } = render(<PlayerCircle isGM isPlaying totalSlots={1}
      onDropPlayer={vi.fn()} players={[player]} roleAssignments={{ traveller: "t01" }}
      objectiveRoleAssignments={{ traveller: "t01" }} playerEffects={{ traveller: new Set(["evil_being"]) }} />);
    const roleLabel = getRoleLabel("t01", "pt");
    expect(getByAltText(roleLabel)).toHaveAttribute("src", resolveRoleImage("t01", {
      flexible: { objectiveRoleId: "t01", effects: ["evil_being"] },
    }).src);

    rerender(<PlayerCircle totalSlots={1} onDropPlayer={vi.fn()} players={[player]}
      roleAssignments={{ traveller: "t01" }} publicRoleAssignments={{ traveller: "t01" }}
      playerEffects={{ traveller: new Set(["evil_being"]) }} hideSensitiveInfo />);
    expect(getByAltText(roleLabel)).toHaveAttribute("src", ROLES.t01.image);
  });

  it("hides Dog's owner badge and power usage controls in secret mode", () => {
    const owner = { id: "owner", name: "Owner", seat_position: 0, character: "v02", is_alive: true };
    const { queryByAltText, rerender } = render(<PlayerCircle isGM isPlaying totalSlots={1}
      onDropPlayer={vi.fn()} players={[owner]} roleAssignments={{ owner: "v02" }}
      dogWolfOwnerRoles={{ owner: "a02" }} vampireRetentions={{ owner: true }}
      onVampireVictimToggle={vi.fn()} hideSensitiveInfo />);
    expect(queryByAltText(getRoleLabel("a02", "pt"))).not.toBeInTheDocument();
    expect(document.querySelector("[data-player-power-usage]")).not.toBeInTheDocument();

    rerender(<PlayerCircle isGM isPlaying totalSlots={1}
      onDropPlayer={vi.fn()} players={[owner]} roleAssignments={{ owner: "v02" }}
      dogWolfOwnerRoles={{ owner: "a02" }} vampireRetentions={{ owner: true }}
      onVampireVictimToggle={vi.fn()} hideSensitiveInfo={false} />);
    expect(queryByAltText(getRoleLabel("a02", "pt"))).toBeInTheDocument();
    expect(document.querySelector("[data-player-power-usage]")).toBeInTheDocument();
  });

  it("always greyscales exiled Travellers in the GM circle and suppresses effect glow", () => {
    const traveller = { id: "trav", name: "Traveller", seat_position: 0, character: "t01", is_alive: false };
    const { container, getByAltText } = render(<PlayerCircle isGM isPlaying totalSlots={1}
      onDropPlayer={vi.fn()} players={[traveller]} roleAssignments={{ trav: "t01" }}
      permanentlyDead={new Set(["trav"])} exiledPlayerIds={new Set(["trav"])}
      effectGlows={{ trav: ["poison"] }} poisonedPlayerIds={new Set(["trav"])} />);
    const seat = container.querySelector('[data-seated-player="trav"]')!;
    const card = seat.querySelector(".grayscale.opacity-50");
    expect(card).toBeInTheDocument();
    expect(getByAltText(getRoleLabel("t01", "pt"))).toHaveClass("grayscale");
    expect(container.querySelector("[data-effect-glow]")).toBeNull();
  });
});
