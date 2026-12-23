import { describe, expect, it } from "vitest";
import { isPendingNightAction } from "@/lib/playerDisclosure";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import type { PhoneView } from "@/lib/phoneActions";

const session: PhoneView = { id: "pending", mode: PHONE_MODE.EVIL_WITCH_POISON, participantIds: ["p"], votes: {}, players: [] };
describe("hidden phone action disclosure", () => {
  it.each(Object.values(PHONE_MODE))("permits only a requested action for %s", mode => {
    expect(isPendingNightAction({ ...session, mode })).toBe(mode !== PHONE_MODE.WEREWOLF_ALLIES);
  });
  it.each([
    { completed: true }, { visible: false }, { approvalResult: "accepted" }, { approvalResult: "denied" },
    ...["santaReveal", "shepherdReveal", "monkeyReveal", "foxReveal", "investigatorReveal", "washerwomanReveal", "gypsyReveal", "priestReveal", "gamblerReveal"].map(key => ({ [key]: {} })),
  ])("withholds completed, closed and result-only projections %j", change => {
    expect(isPendingNightAction({ ...session, ...change } as PhoneView)).toBe(false);
  });
  it("withholds absent sessions", () => expect(isPendingNightAction(null)).toBe(false));
});
