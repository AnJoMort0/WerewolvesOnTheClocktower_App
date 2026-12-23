import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SkinPackProvider } from "@/components/game/SkinPackProvider";
import { SkinPackSelectButton } from "@/components/game/SkinPackSelector";
import { useSkinPack } from "@/lib/skinPackContext";
import { resolveRoleImage } from "@/lib/skinPacks";

afterEach(() => { cleanup(); localStorage.clear(); });
function Preview() {
  const preferences = useSkinPack();
  const image = resolveRoleImage("a02", { ...preferences, date: new Date(2026, 6, 17), flexible: { objectiveRoleId: "s02" } });
  return <><SkinPackSelectButton language="en" /><img alt="Dog" src={image.src} /></>;
}
const app = <MemoryRouter><SkinPackProvider><Preview /></SkinPackProvider></MemoryRouter>;
it("persists independent enabled-by-default toggles and pack selection through remount and external storage changes", () => {
  const first = render(app);
  fireEvent.click(screen.getByRole("button", { name: /Choose skinpack/ }));
  expect(screen.getByRole("checkbox", { name: "Seasonals" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Flexible alignment" })).toBeChecked();
  HTMLElement.prototype.scrollIntoView = vi.fn();
  fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
  fireEvent.click(screen.getByRole("option", { name: "Miller's Hollow" }));
  expect(screen.getByAltText("Dog")).toHaveAttribute("src", expect.stringContaining("thiercelieux/dynamic_flexibles/a02_solo"));
  fireEvent.click(screen.getByRole("checkbox", { name: "Flexible alignment" }));
  expect(screen.getByAltText("Dog")).toHaveAttribute("src", expect.stringContaining("a02_thiercelieux"));
  expect(screen.getByRole("checkbox", { name: "Seasonals" })).toBeChecked();
  first.unmount(); render(app);
  fireEvent.click(screen.getByRole("button", { name: /Choose skinpack/ }));
  expect(screen.getByRole("checkbox", { name: "Flexible alignment" })).not.toBeChecked();
  expect(screen.getByRole("combobox")).toHaveTextContent("Miller's Hollow");
  expect(screen.getByRole("combobox").querySelector("img")).toHaveAttribute("src", expect.stringContaining("e04_thiercelieux"));
  localStorage.setItem("flexible_skins_enabled", "true");
  fireEvent(window, new StorageEvent("storage", { key: "flexible_skins_enabled" }));
  expect(screen.getByRole("checkbox", { name: "Flexible alignment" })).toBeChecked();
});
