import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { PhaseAtmosphere } from "@/components/game/PhaseAtmosphere";

afterEach(cleanup);

it("keeps functional content mounted when the public phase changes or is unavailable", () => {
  const { container, rerender } = render(<PhaseAtmosphere phase={null}><button>Action</button></PhaseAtmosphere>);
  const action = screen.getByRole("button", { name: "Action" });
  action.focus();
  expect(container.firstElementChild).not.toHaveAttribute("data-phase");
  for (const phase of ["night", "day", "tribunal"] as const) {
    rerender(<PhaseAtmosphere phase={phase}><button>Action</button></PhaseAtmosphere>);
    expect(container.firstElementChild).toHaveAttribute("data-phase", phase);
    expect(screen.getByRole("button", { name: "Action" })).toBe(action);
    expect(action).toHaveFocus();
  }
  expect(container.querySelector(".phase-atmosphere__sky")).toHaveAttribute("aria-hidden", "true");
});
