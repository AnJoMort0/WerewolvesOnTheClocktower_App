import { describe, expect, it, vi } from "vitest";
import { createGMGameState, decodeGMCheckpoint, encodeGMCheckpoint } from "@/lib/gmGameState";
import { phoneInformationLogDetail, reconcilePhoneInformationLogs } from "@/lib/informationPresentation";
import { sealPhoneActions } from "@/lib/phoneActionCorrection";
import { getPhoneView, type PhoneSession } from "@/lib/phoneActions";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import { informationWorld, reconcileCurrentInformation } from "@/lib/informationWorld";

describe("authoritative Washerwoman logging", () => {
  it.each([{ numbers: [] }, { numbers: [1] }, { numbers: [2, 4] }])("logs exactly the delivered numbers $numbers after sealing and recovery", ({ numbers }) => {
    const before = createGMGameState(); before.roleAssignments = { washer: "a07", target: "v02" };
    const session: PhoneSession = { id: "resolved", mode: PHONE_MODE.WASHERWOMAN_CHECK, sourcePlayerId: "washer", participantIds: ["washer"],
      lineKey: "washer-line", votes: {}, sequences: {}, washerwomanReveal: { targetPlayerId: "target", numbers } };
    // A correction can revise the answer before the new receipt has its log links.
    const staged = { ...before, phoneSessions: { washer: session }, gameLogEvents: [{ id: "result-log", action: "role_action" as const,
      createdAt: 1, phase: "night" as const, phaseNumber: 1, actor: { id: "washer", name: "Washer", role: "a07" as const,
        status: "alive" as const, permanentlyDead: false, poisoned: false, illusion: false, effects: [] }, actorRole: "a07" as const, detail: "An earlier answer" }] };
    const world = informationWorld(before, { packBlocked: false, players: Object.keys(before.roleAssignments).map(id => ({
      id, name: id, seat_position: 0, dead: false, redX: false, werewolfTurned: false, evil: false, mime: false, canWake: true, powerless: false,
    })) });
    const random = vi.spyOn(Math, "random").mockImplementation(() => { throw new Error("Information must not be rerolled"); });
    const saved = reconcilePhoneInformationLogs(sealPhoneActions(before, reconcileCurrentInformation(before, staged, world)), "en", () => undefined);
    random.mockRestore();
    const restored = decodeGMCheckpoint(encodeGMCheckpoint(saved))!;
    expect(restored).not.toBeNull();
    const delivered = getPhoneView(restored.phoneSessions.washer, "washer", { packBlocked: false, players: [] })!;
    expect(delivered.washerwomanReveal?.numbers).toEqual(numbers);
    expect(restored.gameLogEvents[0].detail).toBe(phoneInformationLogDetail(delivered, "en", () => undefined));
    expect(restored.gameLogEvents[0].detail).toContain(numbers.join(", ") || "0");
    expect(reconcilePhoneInformationLogs(restored, "en", () => undefined).gameLogEvents).toEqual(restored.gameLogEvents);
  });
});
