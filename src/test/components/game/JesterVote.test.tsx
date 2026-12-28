import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { PlayerEffectIcons } from "@/components/game/PlayerEffectIcons";
import { getEffectLabel } from "@/lib/i18n";

it.each(["en", "pt", "fr"] as const)("renders one ordinary Jester mark alongside independent effects in %s", language => {
  const props = { poisoned: true, illusion: false, language };
  const { container, rerender } = render(<PlayerEffectIcons {...props} effects={new Set(["lover", "vote_jester"])} />);
  expect(container.querySelectorAll('[data-status-icon="vote_jester"]')).toHaveLength(1);
  expect(container.querySelector('[data-status-icon="vote_jester"]')).toHaveAttribute("alt", getEffectLabel("vote_jester", language));
  expect(container.querySelector('[data-status-icon="lover"]')).not.toBeNull();
  rerender(<PlayerEffectIcons {...props} effects={new Set(["lover"])} />);
  expect(container.querySelector('[data-status-icon="vote_jester"]')).toBeNull();
});
