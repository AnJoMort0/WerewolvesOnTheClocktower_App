import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameModeSelector } from "@/components/game/GameModeSelector";

afterEach(cleanup);

describe("GameModeSelector", () => {
  it.each([
    ["en", "Beginner Mode", "Normal", "Advanced Characters"],
    ["pt", "Modo para Iniciantes", "Normal", "Personagens Avançadas"],
    ["fr", "Mode Débutant", "Normal", "Personnages Avancés"],
  ] as const)("presents one mutually exclusive localized configuration in %s", (language, beginner, normal, advanced) => {
    render(<GameModeSelector value="normal" onChange={vi.fn()} language={language} />);
    expect(screen.getAllByRole("radio").map(input => input.getAttribute("value"))).toEqual(["beginner", "normal", "advanced"]);
    expect(screen.getByRole("radio", { name: beginner })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: normal })).toBeChecked();
    expect(screen.getByRole("radio", { name: advanced })).not.toBeChecked();
    expect(new Set(screen.getAllByRole("radio").map(input => input.getAttribute("name"))).size).toBe(1);
  });

  it("requests one change per new selection and none when reselecting the current mode", () => {
    const change = vi.fn();
    const { rerender } = render(<GameModeSelector value="normal" onChange={change} language="en" />);
    fireEvent.click(screen.getByRole("radio", { name: "Normal" }));
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("radio", { name: "Advanced Characters" }));
    expect(change).toHaveBeenCalledExactlyOnceWith("advanced");
    rerender(<GameModeSelector value="advanced" onChange={change} language="en" />);
    expect(screen.getByRole("radio", { name: "Advanced Characters" })).toBeChecked();
  });

  it("keeps Beginner Mode fixed after assigning beginner roles", () => {
    const change = vi.fn();
    render(<GameModeSelector value="beginner" onChange={change} language="en" beginnerLocked />);
    for (const input of screen.getAllByRole("radio")) expect(input).toBeDisabled();
    expect(screen.getByRole("button")).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Beginner Mode" })).toBeChecked();
    expect(change).not.toHaveBeenCalled();
  });

  it("still permits advanced character selection after ordinary roles are assigned", () => {
    const change = vi.fn();
    render(<GameModeSelector value="normal" onChange={change} language="en" beginnerLocked />);
    expect(screen.getByRole("radio", { name: "Beginner Mode" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Normal" })).toBeEnabled();
    fireEvent.click(screen.getByRole("radio", { name: "Advanced Characters" }));
    expect(change).toHaveBeenCalledExactlyOnceWith("advanced");
  });
});
