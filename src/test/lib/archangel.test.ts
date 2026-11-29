import { describe, expect, it } from "vitest";
import { chooseArchangelGhost } from "@/lib/archangel";

describe("Archangel resurrection", () => {
  const ghosts = [{ id: "first", role: "e01" as const }, { id: "second", role: "e01" as const },
    { id: "third", role: "v02" as const }];
  it("randomly chooses between ghosts with the guessed character", () => {
    expect(chooseArchangelGhost(ghosts, "e01", false, () => 0)).toBe("first");
    expect(chooseArchangelGhost(ghosts, "e01", false, () => 0.99)).toBe("second");
    expect(chooseArchangelGhost(ghosts, "v03", false)).toBeNull();
  });
  it("can resurrect any ghost when poisoned even if the guessed character is absent", () => {
    expect(chooseArchangelGhost(ghosts, "v03", true, () => 0.99)).toBe("third");
    expect(chooseArchangelGhost([], "v03", true)).toBeNull();
  });
});
