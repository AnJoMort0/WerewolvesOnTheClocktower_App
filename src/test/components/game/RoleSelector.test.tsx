import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RoleSelector } from "@/components/game/RoleSelector";
import { SkinPackProvider } from "@/components/game/SkinPackProvider";
import { LanguageContext } from "@/lib/i18n";

function renderSelector(props: React.ComponentProps<typeof RoleSelector>, language: "en" | "pt" | "fr" = "en") {
  return render(
    <LanguageContext.Provider value={language}>
      <SkinPackProvider>
        <RoleSelector {...props} />
      </SkinPackProvider>
    </LanguageContext.Provider>,
  );
}

describe("RoleSelector searchable combobox", () => {
  it("filters roles case- and accent-insensitively by name or ID, selects, and resets query", () => {
    const onChange = vi.fn();
    renderSelector({ value: "v01", onChange }, "pt");
    fireEvent.click(screen.getByRole("combobox"));
    const search = screen.getByRole("textbox", { name: "Pesquisar personagens..." });

    // Accent-insensitive search for "espiao" -> f02 Espião
    fireEvent.change(search, { target: { value: "espiao" } });
    expect(screen.getByRole("option", { name: /f02\. Espião/i })).toBeVisible();
    expect(screen.queryByRole("option", { name: /v01\./i })).toBeNull();

    // ID search for "m11" -> Illusionist
    fireEvent.change(search, { target: { value: "m11" } });
    const illusionist = screen.getByRole("option", { name: /m11\./i });
    fireEvent.click(illusionist);
    expect(onChange).toHaveBeenCalledWith("m11");

    // Reopening starts with cleared query
    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.getByRole("textbox", { name: "Pesquisar personagens..." })).toHaveValue("");
  });

  it("shows empty state when no character matches the search", () => {
    renderSelector({ value: "v01", onChange: vi.fn() }, "en");
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.change(screen.getByRole("textbox", { name: "Search characters..." }), { target: { value: "zzzz-no-match" } });
    expect(screen.getByRole("status")).toHaveTextContent("No matching characters.");
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });

  it("respects beginnerMode, advancedEnabled, travellerOnly, and preferences filters", () => {
    const { rerender } = renderSelector({ value: "v01", onChange: vi.fn(), beginnerMode: true }, "en");
    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.queryByRole("option", { name: /m11\./i })).toBeNull();
    expect(screen.getByRole("option", { name: /v04\./i })).toBeVisible();

    rerender(
      <LanguageContext.Provider value="en">
        <SkinPackProvider>
          <RoleSelector value="t01" travellerOnly onChange={vi.fn()} />
        </SkinPackProvider>
      </LanguageContext.Provider>,
    );
    expect(screen.getByRole("option", { name: /t02\./i })).toBeVisible();
    expect(screen.queryByRole("option", { name: /v04\./i })).toBeNull();

    rerender(
      <LanguageContext.Provider value="en">
        <SkinPackProvider>
          <RoleSelector value="" preferences={["v01"]} onChange={vi.fn()} />
        </SkinPackProvider>
      </LanguageContext.Provider>,
    );
    expect(screen.getByRole("option", { name: /v01\./i })).toBeDisabled();
    expect(screen.getByRole("option", { name: /t02\./i })).toBeDisabled();
  });
});
