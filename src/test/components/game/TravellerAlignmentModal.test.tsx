import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TravellerAlignmentModal } from "@/components/game/TravellerAlignmentModal";
import { circleLayout } from "@/lib/circleLayout";
import evilBeingIcon from "@/assets/display/icons/evil_being.webp";
import villagerIcon from "@/assets/display/icons/villager.webp";
import { ROLES } from "@/lib/roles";

const players = Array.from({ length: 16 }, (_, index) => ({
  id: `player-${index}`,
  name: `Player ${index}`,
  isWerewolf: index < 4,
  isAlive: true,
}));

describe("TravellerAlignmentModal", () => {
  it("uses the alignment artwork and keeps the responsive evil circle non-overlapping within the modal", () => {
    const { getByAltText, getByText, getByTestId, rerender } = render(<TravellerAlignmentModal
      open
      language="en"
      alignment="evil"
      roleId="t01"
      players={players}
      onAcknowledge={() => undefined}
    />);

    expect(getByAltText("Evil Being")).toHaveAttribute("src", evilBeingIcon);
    const wrapper = getByText("The Werewolves are marked below.").nextElementSibling;
    expect(wrapper).toHaveClass("w-full", "min-w-0", "overflow-hidden");
    expect(wrapper?.parentElement?.parentElement).toHaveClass("overflow-x-hidden");
    const circle = wrapper?.querySelector<HTMLElement>("[data-traveller-werewolf-circle]");
    expect(circle).not.toBeNull();
    const layout = circleLayout(players.length, true, 300, { width: 68, height: 64 });
    expect(circle?.style.width).toBe(`${layout.width}px`);
    expect(circle?.style.height).toBe(`${layout.height}px`);
    expect(layout.height).toBeGreaterThan(300);
    const tokens = circle?.querySelectorAll<HTMLElement>("[data-traveller-circle-player]") ?? [];
    expect(tokens).toHaveLength(players.length);
    const positions = Array.from(tokens).map((_, index) => ({
      x: layout.offsetX(index),
      y: layout.radiusY * Math.sin(layout.angle(index)),
    }));
    positions.forEach((a, i) => positions.slice(i + 1).forEach((b) => {
      expect(Math.abs(a.x - b.x) >= 68 || Math.abs(a.y - b.y) >= 64).toBe(true);
    }));
    const evilCard = getByTestId("traveller-role-card").getAttribute("src");
    expect(evilCard).not.toBe(ROLES.t01.image);

    rerender(<TravellerAlignmentModal
      open
      language="en"
      alignment="villager"
      roleId="t01"
      players={players}
      onAcknowledge={() => undefined}
    />);
    expect(getByAltText("Villager")).toHaveAttribute("src", villagerIcon);
    expect(getByTestId("traveller-role-card")).not.toHaveAttribute("src", evilCard);
    expect(getByTestId("traveller-role-card")).not.toHaveAttribute("src", ROLES.t01.image);
  });
});
