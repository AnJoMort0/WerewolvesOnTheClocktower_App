import { PHONE_MODE } from "@/lib/phoneActionModes";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useGMPhoneActions, usePlayerPhoneActions } from "@/hooks/usePhoneActions";
import type { PhonePlayer, PhoneSession, PhoneWorld } from "@/lib/phoneActions";
import type { InformationResult } from "@/lib/information";
import { useGMPlayerActionMirrors, usePlayerActionMirror } from "@/hooks/usePlayerActionMirrors";

const bus = vi.hoisted(() => {
  type Message = { event: string; payload: Record<string, unknown> };
  type Receiver = { receive: (message: Message) => void; topic: string };
  const receivers = new Set<Receiver>();
  const sent: Array<Message & { topic: string }> = [];
  let dropStates = false;
  return {
    receivers,
    sent,
    dropStates: (drop: boolean) => { dropStates = drop; },
    channel: (topic: string) => {
      const listeners = new Map<string, (message: { payload: Record<string, unknown> }) => void>();
      const channel = {
        topic,
        receive: (message: Message) => listeners.get(message.event)?.({ payload: message.payload }),
        on: (_type: string, filter: { event: string }, handler: (message: { payload: Record<string, unknown> }) => void) => {
          listeners.set(filter.event, handler);
          return channel;
        },
        subscribe: (callback?: (status: string) => void) => {
          receivers.add(channel);
          callback?.("SUBSCRIBED");
          return channel;
        },
        state: "joined",
        socket: { isConnected: () => true },
        send: (message: Message) => {
          sent.push({ ...message, topic });
          if (!dropStates || message.event !== "state") {
            for (const receiver of receivers) {
              if (receiver !== channel && receiver.topic === topic) receiver.receive(message);
            }
          }
          return Promise.resolve("ok");
        },
      };
      return channel;
    },
  };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  channel: bus.channel,
  removeChannel: (channel: Parameters<typeof bus.receivers.delete>[0]) => { bus.receivers.delete(channel); return Promise.resolve("ok"); },
} }));

const player = (id: string, role: PhonePlayer["abilityRole"]): PhonePlayer => ({
  id, name: id, seat_position: 0, abilityRole: role, objectiveRole: role, dead: false, redX: false,
  werewolfTurned: false, evil: false, mime: false, canWake: true, powerless: false,
});
const world: PhoneWorld = { packBlocked: false, players: [
  player("wolf", "e01"), player("puppet", "v06"), player("witch", "e02"), player("victim", "v01"),
] };

beforeEach(() => { vi.useFakeTimers(); window.localStorage.clear(); bus.dropStates(false); bus.sent.length = 0; });
afterEach(() => { cleanup(); bus.receivers.clear(); vi.restoreAllMocks(); vi.useRealTimers(); });

it("authorizes related sessions atomically and routes independent player responses by session identity", async () => {
  const pairedWorld = { ...world, players: [...world.players, player("dog", "e02")] };
  let finish!: (saved: boolean) => void;
  const commitSessions = vi.fn<(sessions: PhoneSession[]) => Promise<boolean>>(() => new Promise(resolve => { finish = resolve; }));
  const commitAction = vi.fn(async (_action: unknown, resolved: PhoneSession) => resolved);
  const gm = renderHook(() => useGMPhoneActions({ roomId: "pair", contextKey: "night:2", enabled: true, world: pairedWorld,
    onAction: vi.fn(), commitSessions, commitAction }));
  const dog = renderHook(() => usePlayerPhoneActions("pair", "dog"));
  const owner = renderHook(() => usePlayerPhoneActions("pair", "witch"));
  let opening!: Promise<boolean>;
  act(() => { opening = gm.result.current.toggleGroup([
    { mode: PHONE_MODE.EVIL_WITCH_POISON, sourcePlayerId: "witch", lineKey: "owner" },
    { mode: PHONE_MODE.EVIL_WITCH_POISON, sourcePlayerId: "dog", lineKey: "dog" },
  ]); });
  expect(dog.result.current.session).toBeNull(); expect(owner.result.current.session).toBeNull();
  expect(commitSessions).toHaveBeenCalledOnce();
  await act(async () => { finish(true); await opening; });
  expect(gm.result.current.sessions).toHaveLength(2);
  expect(dog.result.current.session?.sourcePlayerId).toBe("dog");
  expect(owner.result.current.session?.sourcePlayerId).toBe("witch");
  const dogId = dog.result.current.session!.id, ownerId = owner.result.current.session!.id;
  expect(dogId).not.toBe(ownerId);
  await act(async () => { dog.result.current.send("confirm", "victim"); await Promise.resolve(); });
  expect(commitAction.mock.calls[0][1].sourcePlayerId).toBe("dog");
  expect(owner.result.current.session?.pendingTargetPlayerId).toBeUndefined();
  await act(async () => { owner.result.current.send("confirm", "wolf"); await Promise.resolve(); });
  expect(commitAction.mock.calls[1][1].sourcePlayerId).toBe("witch");
  expect(gm.result.current.sessions.find(s => s.id === dogId)?.pendingTargetPlayerId).toBe("victim");
  expect(gm.result.current.sessions.find(s => s.id === ownerId)?.pendingTargetPlayerId).toBe("wolf");
  await act(async () => { gm.result.current.closeSession(dogId); });
  expect(gm.result.current.sessions.map(s => s.id)).toEqual([ownerId]);
  expect(owner.result.current.session?.pendingTargetPlayerId).toBe("wolf");
});

it("restores both authorized sessions on an independent GM and removes only a remotely closed interaction", () => {
  const pairedWorld = { ...world, players: [...world.players, player("dog", "e02")] };
  const active = (sourcePlayerId: string, groupOrder: number): PhoneSession => ({ id: `session-${sourcePlayerId}`, mode: PHONE_MODE.EVIL_WITCH_POISON,
    sourcePlayerId, lineKey: sourcePlayerId, participantIds: [sourcePlayerId], votes: {}, sequences: {}, visible: true, groupId: "paired", groupOrder });
  const original = active("witch", 0), copied = active("dog", 1);
  const props = { roomId: "pair", contextKey: "night:2", enabled: true, world: pairedWorld, onAction: vi.fn(), commitSession: vi.fn() };
  const gm = renderHook(({ savedSessions }) => useGMPhoneActions({ ...props, savedSessions }),
    { initialProps: { savedSessions: { copy: copied, original } as Record<string, PhoneSession> } });
  expect(gm.result.current.sessions.map(s => s.sourcePlayerId)).toEqual(["witch", "dog"]);
  gm.rerender({ savedSessions: { copy: { ...copied, visible: false }, original: { ...original, pendingTargetPlayerId: "victim" } } });
  expect(gm.result.current.sessions).toEqual([{ ...original, pendingTargetPlayerId: "victim" }]);
  gm.rerender({ savedSessions: {} });
  expect(gm.result.current.sessions).toEqual([]);
});

it("persists a partial pack vote before acknowledging it and restores that vote on another GM", async () => {
  const active: PhoneSession = { id: "pack", cycleId: "cycle", lineKey: "hunt", mode: PHONE_MODE.WEREWOLF_HUNT,
    sourcePlayerId: null, participantIds: ["wolf", "puppet"], votes: {}, sequences: {}, visible: true };
  let finish!: (saved: boolean) => void;
  let revision = 5;
  const commitSession = vi.fn<(session: PhoneSession | null, intent?: "progress") => Promise<boolean>>(() => new Promise<boolean>(resolve => { finish = resolve; }));
  const onAction = vi.fn();
  const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "night:1", enabled: true,
    world, onAction, commitSession, savedSessions: { pack: active }, checkpointRevision: () => revision }));
  const phone = renderHook(() => usePlayerPhoneActions("room", "wolf"));
  act(() => phone.result.current.send("select", "victim"));
  expect(commitSession).toHaveBeenCalledOnce();
  expect(commitSession.mock.calls[0][1]).toBe("progress");
  expect(phone.result.current.pending).toBe(true);
  expect(gm.result.current.session?.votes).toEqual({});
  revision = 6;
  await act(async () => finish(true));
  expect(phone.result.current.pending).toBe(false);
  expect(gm.result.current.session?.votes.wolf).toBe("victim");
  const persisted = commitSession.mock.calls[0][0] as PhoneSession;
  const second = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "night:1", enabled: true,
    world, onAction, commitSession: vi.fn(), savedSessions: { pack: persisted }, checkpointRevision: () => revision }));
  expect(second.result.current.session?.votes.wolf).toBe("victim");
  expect(onAction).not.toHaveBeenCalled();
});

it("orders phone snapshots by durable revision across GM clocks and accepts same-revision sync responses", () => {
  const active: PhoneSession = { id: "pack", cycleId: "cycle", lineKey: "hunt", mode: PHONE_MODE.WEREWOLF_HUNT,
    sourcePlayerId: null, participantIds: ["wolf", "puppet"], votes: {}, sequences: {}, visible: true };
  renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "night:1", enabled: true,
    world, onAction: vi.fn(), savedSessions: { pack: active }, commitSession: vi.fn(), checkpointRevision: () => 5 }));
  const phone = renderHook(() => usePlayerPhoneActions("room", "wolf"));
  expect(phone.result.current.session?.id).toBe("pack");
  act(() => {
    for (const receiver of bus.receivers) receiver.receive({ event: "state", payload: { revision: Number.MAX_SAFE_INTEGER,
      checkpointRevision: 4, session: null } });
  });
  expect(phone.result.current.session?.id).toBe("pack");
  act(() => phone.result.current.refresh());
  expect(phone.result.current.connected).toBe(true);
  expect(phone.result.current.session?.id).toBe("pack");
});

it("releases a failed local authorization after a newer authoritative revision", async () => {
  const commitSession = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
  const gm = renderHook(({ authorityRevision }) => useGMPhoneActions({ roomId: "room", contextKey: "night:2", enabled: true,
    world, onAction: vi.fn(), commitSession, authorityRevision }), { initialProps: { authorityRevision: 4 } });
  await act(async () => { expect(await gm.result.current.toggle(PHONE_MODE.WEREWOLF_HUNT,"old-hunt",null)).toBe(false); });
  gm.rerender({ authorityRevision: 5 });
  await act(async () => { expect(await gm.result.current.toggle(PHONE_MODE.EVIL_WITCH_POISON,"new-witch","witch")).toBe(true); });
  expect(gm.result.current.session?.lineKey).toBe("new-witch");
  expect(commitSession).toHaveBeenCalledTimes(2);
});

it("captures living allies independently of wake eligibility and hides dead players", () => {
  const players = [...world.players, { ...player("ankou", "m04"), canWake: false },
    player("cupid", "m05"), player("illusionist", "a06"),
    { ...player("converted", "v01"), effectiveObjective: { ref: { kind: "werewolves" as const }, supporter: false } },
    { ...player("former", "m04"), evil: true, effectiveObjective: { ref: { kind: "village" as const }, supporter: false } },
    { ...player("ghost", "e01"), dead: true, canWake: false }, { ...player("pending", "m04"), redX: true }];
  const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "night:2", enabled: true, world: { ...world, players }, onAction: vi.fn() }));
  const phone = renderHook(() => usePlayerPhoneActions("room", "wolf"));
  act(() => gm.result.current.toggle(PHONE_MODE.WEREWOLF_ALLIES, "allies", null));
  const view = phone.result.current.session!;
  expect(view.players.filter(p => p.marker === "evil").map(p => p.id)).toEqual(["witch", "ankou", "cupid", "illusionist", "converted", "pending"]);
  expect(view.players.find(p => p.id === "ghost")?.marker).toBeNull();
  expect(gm.result.current.session?.participantIds).not.toContain("ankou");
});

it("reconciles a deliberate reveal through sync without consuming a hidden action or reopening a missed closure", () => {
  const onAction = vi.fn();
  const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "night:2", enabled: true, world, onAction }));
  const phone = renderHook(() => usePlayerPhoneActions("room", "witch"));
  act(() => gm.result.current.toggle(PHONE_MODE.EVIL_WITCH_POISON, "witch-line", "witch"));
  const identity = phone.result.current.session?.id;
  expect(identity).toBeTruthy();
  bus.dropStates(true);
  act(() => phone.result.current.refresh());
  expect(phone.result.current.connected).toBe(false);
  expect(phone.result.current.session?.id).toBe(identity);
  expect(onAction).not.toHaveBeenCalled();
  act(() => gm.result.current.close());
  expect(phone.result.current.session?.id).toBe(identity);
  bus.dropStates(false);
  act(() => window.dispatchEvent(new Event("focus")));
  expect(phone.result.current.connected).toBe(true);
  expect(phone.result.current.session).toBeNull();
  expect(bus.sent.filter(m => m.topic === "phone-room-witch" && m.event === "request").every(m => m.payload.type === "sync")).toBe(true);
  expect(onAction).not.toHaveBeenCalled();
});

it("recovers committed eye information over the existing private topic after missed delivery, phone refresh and GM storage loss", () => {
  const receipt: InformationResult = { id: "answer", receiverId: "victim", powerId: "private-power", cycleId: "cycle", role: "e04", actingRole: "e04", revision: 1,
    visible: true, inputs: "[]", cards: [{ roleId: "a06", name: "Secret target" }], targetIds: ["secret-target-id"], requiredDeathIds: [],
    conditions: { receiverId: "victim", poisoned: true, inverted: false, poisonIds: ["private-poison-source"], illusionIds: {} } };
  const props = { roomId: "room", contextKey: "night:1", enabled: true, world, onAction: vi.fn(), informationResults: [] as InformationResult[] };
  const gm = renderHook(p => useGMPhoneActions(p), { initialProps: props });
  const victim = renderHook(() => usePlayerPhoneActions("room", "victim"));
  const other = renderHook(() => usePlayerPhoneActions("room", "witch"));
  bus.dropStates(true);
  act(() => gm.rerender({ ...props, informationResults: [receipt] }));
  expect(victim.result.current.information).toEqual([]);
  bus.dropStates(false);
  act(() => window.dispatchEvent(new Event("focus")));
  expect(victim.result.current.information).toEqual([{ id: "answer", role: "e04", revision: 1, visible: true, cards: receipt.cards }]);
  expect(other.result.current.information).toEqual([]);
  const intended = bus.sent.filter(m => m.topic === "phone-room-victim" && m.event === "state");
  expect(JSON.stringify(intended)).not.toContain("private-power");
  expect(JSON.stringify(intended)).not.toContain("private-poison-source");
  expect(JSON.stringify(intended)).not.toContain("secret-target-id");
  victim.unmount(); gm.unmount(); window.localStorage.clear();
  renderHook(() => useGMPhoneActions({ ...props, informationResults: [receipt] }));
  const refreshed = renderHook(() => usePlayerPhoneActions("room", "victim"));
  expect(refreshed.result.current.information[0]?.cards).toEqual(receipt.cards);
  act(() => window.dispatchEvent(new Event("focus")));
  expect(refreshed.result.current.information).toHaveLength(1);
  expect(props.onAction).not.toHaveBeenCalled();
});

it("restores a checkpoint's resolved phone result without browser cache or another action", () => {
  const resolved: PhoneSession = { id: "committed", lineKey: "investigator-line", mode: PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK,
    sourcePlayerId: "victim", participantIds: ["victim"], votes: {}, sequences: {}, visible: true,
    investigatorReveal: { targetPlayerId: "witch", playerIds: ["victim", "witch", "wolf"], count: 2 } };
  const observerWorld = { ...world, players: world.players.map(p => p.id === "victim" ? { ...p, abilityRole: "v29" as const } : p) };
  const onAction = vi.fn();
  const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "night:1", enabled: true, world: observerWorld, onAction, savedSessions: { result: resolved } }));
  const phone = renderHook(() => usePlayerPhoneActions("room", "victim"));
  expect(phone.result.current.session?.investigatorReveal?.count).toBe(2);
  act(() => gm.result.current.close());
  act(() => gm.result.current.toggle(PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK, "reopened-from-drag", "victim"));
  expect(gm.result.current.session?.id).toBe("committed");
  expect(phone.result.current.session?.investigatorReveal?.count).toBe(2);
  expect(onAction).not.toHaveBeenCalled();
});

it("publishes corrected durable results and discards a reverted session from active and local caches", () => {
  const observerWorld = { ...world, players: world.players.map(p => p.id === "victim" ? { ...p, abilityRole: "a07" as const } : p) };
  const resolved: PhoneSession = { id: "committed", cycleId: "cycle", lineKey: "washer-line", mode: PHONE_MODE.WASHERWOMAN_CHECK,
    sourcePlayerId: "victim", participantIds: ["victim"], votes: {}, sequences: {}, visible: true,
    washerwomanReveal: { targetPlayerId: "witch", numbers: [4] } };
  const onAction = vi.fn();
  const props = { roomId: "room", contextKey: "night:1", enabled: true, world: observerWorld, onAction };
  const gm = renderHook(({ saved }: { saved: Record<string, PhoneSession> }) => useGMPhoneActions({ ...props, savedSessions: saved }), { initialProps: { saved: { result: resolved } as Record<string, PhoneSession> } });
  const phone = renderHook(() => usePlayerPhoneActions("room", "victim"));
  expect(phone.result.current.session?.washerwomanReveal?.numbers).toEqual([4]);
  gm.rerender({ saved: { result: { ...resolved, resultRevision: 2, washerwomanReveal: { targetPlayerId: "witch", numbers: [] } } } });
  expect(phone.result.current.session?.washerwomanReveal?.numbers).toEqual([]);
  gm.rerender({ saved: {} });
  expect(phone.result.current.session).toBeNull();
  act(() => gm.result.current.toggle(PHONE_MODE.WASHERWOMAN_CHECK, "washer-line", "victim"));
  expect(gm.result.current.session?.id).not.toBe(resolved.id);
  expect(gm.result.current.session?.washerwomanReveal).toBeUndefined();
  gm.unmount();
  const restored = renderHook(() => useGMPhoneActions({ ...props, savedSessions: {} }));
  expect(restored.result.current.session?.id).not.toBe(resolved.id);
  expect(onAction).not.toHaveBeenCalled();
});

it("keeps a no-effect Ignore pending until its exact durable completion succeeds", async () => {
  const shamanWorld = { ...world, players: [...world.players, player("shaman", "e03")] };
  let finish: (saved: boolean) => void = () => undefined;
  const commitAction = vi.fn(() => new Promise<boolean>(resolve => { finish = resolve; }));
  const onComplete = vi.fn(), onAction = vi.fn();
  const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "night:2", enabled: true, world: shamanWorld, onAction, onComplete, commitAction }));
  const phone = renderHook(() => usePlayerPhoneActions("room", "shaman"));
  act(() => gm.result.current.toggle(PHONE_MODE.SHAMAN_SAVE, "shaman-line", "shaman"));
  act(() => phone.result.current.send("ignore"));
  expect(phone.result.current.pending).toBe(true);
  expect(commitAction).toHaveBeenCalledWith(undefined, expect.objectContaining({ ignored: true }));
  await act(async () => { finish(true); await Promise.resolve(); });
  expect(phone.result.current.pending).toBe(false); expect(phone.result.current.session?.ignored).toBe(true);
  expect(onComplete).not.toHaveBeenCalled(); expect(onAction).not.toHaveBeenCalled();
});

it("publishes the checkpoint's canonical answer when a failed-write retry resolved another local random candidate", async () => {
  const observerWorld = { ...world, players: world.players.map(p => p.id === "victim" ? { ...p, abilityRole: "v29" as const, actingPoisoned: true } : p) };
  let canonical: PhoneSession | null = null;
  const commitAction = vi.fn(async (_action: unknown, session: PhoneSession) => {
    if (!canonical) { canonical = session; return false; }
    return canonical;
  });
  const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "night:1", enabled: true, world: observerWorld, onAction: vi.fn(), commitAction }));
  const phone = renderHook(() => usePlayerPhoneActions("room", "victim"));
  vi.spyOn(Math, "random").mockReturnValue(0);
  act(() => gm.result.current.toggle(PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK, "line", "victim"));
  await act(async () => { phone.result.current.send("confirm", "witch"); await Promise.resolve(); });
  expect(phone.result.current.session?.investigatorReveal).toBeUndefined();
  vi.mocked(Math.random).mockReturnValue(.99);
  await act(async () => { vi.advanceTimersByTime(2500); await Promise.resolve(); });
  expect(commitAction).toHaveBeenCalledTimes(2);
  expect(phone.result.current.session?.investigatorReveal).toEqual(canonical!.investigatorReveal);
  expect(phone.result.current.pending).toBe(false);
});

it("waits for durable Priest approval before revealing or cleaning, and rejects duplicate approval while pending", async () => {
  const priestWorld = { ...world, players: world.players.map(p => p.id === "victim" ? { ...p, abilityRole: "v25" as const } : p) };
  let finish: (value: boolean) => void = () => undefined;
  const commitAction = vi.fn(() => new Promise<boolean>(resolve => { finish = resolve; }));
  const onAction = vi.fn();
  const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "night:1", enabled: true, world: priestWorld, onAction, commitAction }));
  act(() => gm.result.current.toggle(PHONE_MODE.PRIEST_CONFESSION, "priest", "victim"));
  act(() => gm.result.current.sendGM("confirm", "witch"));
  const session = gm.result.current.session!;
  act(() => { gm.result.current.resolvePriest(session.id, "witch", true); gm.result.current.resolvePriest(session.id, "witch", true); });
  expect(commitAction).toHaveBeenCalledTimes(1);
  expect(gm.result.current.session?.priestReveal).toBeUndefined();
  await act(async () => { finish(false); await Promise.resolve(); });
  expect(gm.result.current.session?.priestReveal).toBeUndefined();
  act(() => gm.result.current.resolvePriest(session.id, "witch", true));
  await act(async () => { finish(true); await Promise.resolve(); });
  expect(gm.result.current.session?.priestReveal?.roleId).toBe("e02");
  expect(onAction).not.toHaveBeenCalled();
});

describe("phone synchronization across GM and player devices", () => {
  it("uses staggered slow idle recovery for fifty phones and cleans up every subscription", () => {
    const largeWorld: PhoneWorld = { packBlocked: false, players: Array.from({ length: 50 }, (_, i) => player(`player-${i}`, "v01")) };
    const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "night:1", enabled: true, world: largeWorld, onAction: vi.fn() }));
    const phones = largeWorld.players.map((p) => renderHook(() => usePlayerPhoneActions("room", p.id)));
    bus.sent.length = 0;
    act(() => vi.advanceTimersByTime(27500));
    expect(bus.sent).toHaveLength(0);
    act(() => vi.advanceTimersByTime(7500));
    expect(bus.sent.filter((message) => message.event === "request")).toHaveLength(50);
    expect(bus.sent.filter((message) => message.event === "state")).toHaveLength(50);
    phones.forEach((phone) => phone.unmount());
    gm.unmount();
    expect(bus.receivers.size).toBe(0);
    bus.sent.length = 0;
    act(() => vi.advanceTimersByTime(60000));
    expect(bus.sent).toHaveLength(0);
  });

  it("pushes changed views only to affected phones and ignores equivalent world rerenders", () => {
    const monkeyWorld: PhoneWorld = { ...world, players: [...world.players, player("monkey", "v26")] };
    const props = { roomId: "room", contextKey: "night:1", enabled: true, world: monkeyWorld, onAction: vi.fn() };
    const gm = renderHook((p) => useGMPhoneActions(p), { initialProps: props });
    const monkey = renderHook(() => usePlayerPhoneActions("room", "monkey"));
    renderHook(() => usePlayerPhoneActions("room", "witch"));
    bus.sent.length = 0;
    act(() => gm.result.current.toggle(PHONE_MODE.MONKEY_TAMER_REVEAL, "monkey-line", "monkey"));
    expect(monkey.result.current.session?.mode).toBe(PHONE_MODE.MONKEY_TAMER_REVEAL);
    expect(bus.sent.filter((message) => message.event === "state").map((message) => message.topic)).toEqual(["phone-room-monkey"]);
    bus.sent.length = 0;
    gm.rerender({ ...props, world: { ...monkeyWorld, players: monkeyWorld.players.map((p) => ({ ...p })) } });
    expect(bus.sent).toHaveLength(0);
  });

  it("pauses offline polling and requests current state immediately when the network returns", () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "night:1", enabled: true, world, onAction: vi.fn() }));
    const device = renderHook(() => usePlayerPhoneActions("room", "wolf"));
    bus.sent.length = 0;
    act(() => vi.advanceTimersByTime(60000));
    expect(bus.sent).toHaveLength(0);
    online.mockReturnValue(true);
    act(() => window.dispatchEvent(new Event("online")));
    expect(bus.sent.filter((message) => message.event === "request")).toHaveLength(1);
    expect(device.result.current.connected).toBe(true);
  });

  it("pauses hidden polling and requests current state when the phone wakes", () => {
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "night:1", enabled: true, world, onAction: vi.fn() }));
    renderHook(() => usePlayerPhoneActions("room", "wolf"));
    bus.sent.length = 0;
    act(() => vi.advanceTimersByTime(60000));
    expect(bus.sent).toHaveLength(0);
    visibility.mockReturnValue("visible");
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(bus.sent.filter((message) => message.event === "request")).toHaveLength(1);
  });

  it("mirrors open player action screens, recovers a GM reload, and closes both devices", () => {
    const onClose = vi.fn();
    const gm = renderHook(() => useGMPlayerActionMirrors("room", true, () => true));
    const device = renderHook(({ kind }) => usePlayerActionMirror("room", "paranoid", kind, onClose), {
      initialProps: { kind: "v10-assassinate" as "v10-assassinate" | null },
    });
    expect(gm.result.current.mode).toMatchObject({ actorPlayerId: "paranoid", kind: "v10-assassinate" });
    const mode = gm.result.current.mode!;
    expect(device.result.current("v10-assassinate")).toBe(mode.id);
    gm.unmount();
    bus.sent.length = 0;
    const restored = renderHook(() => useGMPlayerActionMirrors("room", true, () => true));
    expect(restored.result.current.mode?.id).toBe(mode.id);
    expect(bus.sent.filter((message) => message.event === "player-action-mode-sync-request")).toHaveLength(1);
    expect(bus.sent.filter((message) => message.event === "player-action-mode")).toHaveLength(1);
    bus.sent.length = 0;
    act(() => vi.advanceTimersByTime(10000));
    expect(bus.sent).toHaveLength(0);
    act(() => restored.result.current.close(mode));
    expect(onClose).toHaveBeenCalledOnce();
    device.rerender({ kind: null });
    act(() => vi.advanceTimersByTime(5000));
    expect(restored.result.current.mode).toBeNull();
  });

  it("queues simultaneous action screens and rejects unavailable copied powers", () => {
    const gm = renderHook(() => useGMPlayerActionMirrors("room", true, (mode) => mode.actorPlayerId !== "unavailable"));
    renderHook(() => usePlayerActionMirror("room", "paranoid", "v10-assassinate", vi.fn()));
    renderHook(() => usePlayerActionMirror("room", "angel", "v18-resurrect", vi.fn()));
    renderHook(() => usePlayerActionMirror("room", "unavailable", "v23-web", vi.fn()));
    expect(gm.result.current.mode?.actorPlayerId).toBe("paranoid");
    act(() => gm.result.current.close(gm.result.current.mode!));
    expect(gm.result.current.mode?.actorPlayerId).toBe("angel");
    act(() => gm.result.current.close(gm.result.current.mode!));
    expect(gm.result.current.mode).toBeNull();
  });
  it("shares a Monkey drag reveal with its script button without revealing twice", () => {
    const onAction = vi.fn();
    const monkeyWorld: PhoneWorld = { ...world, players: [...world.players, player("monkey", "v26")] };
    const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "playing:night:1", enabled: true, world: monkeyWorld, onAction }));
    const monkey = renderHook(() => usePlayerPhoneActions("room", "monkey"));
    act(() => {
      gm.result.current.toggle(PHONE_MODE.MONKEY_TAMER_REVEAL, "1:drag:monkey:monkey", "monkey");
      gm.result.current.sendGM("confirm", "wolf");
    });
    expect(monkey.result.current.session?.monkeyReveal).toMatchObject({ targetPlayerId: "wolf", roleId: "e01", evil: true });
    act(() => gm.result.current.close());
    act(() => gm.result.current.toggle(PHONE_MODE.MONKEY_TAMER_REVEAL, "1:first:monkey", "monkey", null));
    expect(gm.result.current.session?.monkeyReveal?.targetPlayerId).toBe("wolf");
    act(() => gm.result.current.sendGM("confirm", "victim"));
    expect(onAction).toHaveBeenCalledTimes(1);
    act(() => monkey.result.current.send("close"));
    expect(gm.result.current.session?.visible).toBe(true);
  });

  it("allows GM Witch, Shaman and hunt actions when their phones cannot act", () => {
    const onAction = vi.fn(), onComplete = vi.fn();
    const gmWorld: PhoneWorld = { ...world, players: [...world.players, player("shaman", "e03")].map((p) => p.id === "victim" ? { ...p, redX: true } : p) };
    const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "playing:night:2", enabled: true, world: gmWorld, onAction, onComplete }));
    act(() => gm.result.current.toggle(PHONE_MODE.EVIL_WITCH_POISON, "witch-line", "witch"));
    act(() => gm.result.current.sendGM("confirm", "wolf"));
    expect(onAction).toHaveBeenLastCalledWith({ action: PHONE_MODE.EVIL_WITCH_POISON, targetPlayerId: "wolf", sourcePlayerId: "witch" });
    act(() => gm.result.current.toggle(PHONE_MODE.SHAMAN_SAVE, "shaman-line", "shaman"));
    act(() => gm.result.current.sendGM("confirm", "victim"));
    expect(onAction).toHaveBeenLastCalledWith({ action: PHONE_MODE.SHAMAN_SAVE, targetPlayerId: "victim", sourcePlayerId: "shaman" });
    act(() => gm.result.current.toggle(PHONE_MODE.WEREWOLF_HUNT, "hunt-line", null));
    expect(gm.result.current.consensus).toBeNull();
    act(() => {
      gm.result.current.sendGM("confirm", "witch");
      gm.result.current.sendGM("confirm", "witch");
    });
    expect(onAction).toHaveBeenCalledTimes(3);
    expect(onAction).toHaveBeenLastCalledWith({ action: "kill", targetPlayerId: "witch", sourcePlayerId: null });
    expect(onComplete).toHaveBeenCalledTimes(3);
  });

  it("synchronizes a Spider script selection and completes it once", () => {
    const onAction = vi.fn(), onComplete = vi.fn();
    const spiderWorld: PhoneWorld = { ...world, players: [...world.players, player("spider", "v23")] };
    const gm = renderHook(() => useGMPhoneActions({
      roomId: "room", contextKey: "playing:night:1", enabled: true, world: spiderWorld, onAction, onComplete,
    }));
    const spider = renderHook(() => usePlayerPhoneActions("room", "spider"));
    act(() => gm.result.current.toggle(PHONE_MODE.SPIDER_TAMER_WEB, "first-spider-line", "spider", null));
    expect(spider.result.current.session?.mode).toBe(PHONE_MODE.SPIDER_TAMER_WEB);
    act(() => spider.result.current.send("confirm", "victim"));
    expect(onAction).toHaveBeenCalledExactlyOnceWith({ action: PHONE_MODE.SPIDER_TAMER_WEB, sourcePlayerId: "spider", targetPlayerId: "victim" });
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lineKey: "first-spider-line", participantIds: ["spider"] }));
    expect(spider.result.current.session?.pendingTargetPlayerId).toBe("victim");
  });

  it("keeps a confirmed Sleepwalker visit visible until the GM closes it", () => {
    const onAction = vi.fn(), onComplete = vi.fn();
    const sleepwalkerWorld: PhoneWorld = { ...world, players: [...world.players, player("sleepwalker", "v16")] };
    const gm = renderHook(() => useGMPhoneActions({
      roomId: "room", contextKey: "playing:night:2", enabled: true, world: sleepwalkerWorld, onAction, onComplete,
    }));
    const sleepwalker = renderHook(() => usePlayerPhoneActions("room", "sleepwalker"));
    act(() => gm.result.current.toggle(PHONE_MODE.SLEEPWALKER_VISIT, "sleepwalker-line", "sleepwalker", 3));
    act(() => sleepwalker.result.current.send("confirm", "victim"));
    expect(onAction).toHaveBeenCalledExactlyOnceWith({ action: PHONE_MODE.SLEEPWALKER_VISIT, sourcePlayerId: "sleepwalker", targetPlayerId: "victim" });
    expect(onComplete).toHaveBeenCalledOnce();
    expect(gm.result.current.session?.pendingTargetPlayerId).toBe("victim");
    expect(sleepwalker.result.current.session?.pendingTargetPlayerId).toBe("victim");
    act(() => gm.result.current.close());
    expect(sleepwalker.result.current.session).toBeNull();
  });

  it("waits for GM approval before revealing a Priest confessor's character", () => {
    const onAction = vi.fn(), onComplete = vi.fn();
    const priestWorld: PhoneWorld = { ...world, players: [
      ...world.players, player("priest", "v25"), { ...player("ghost", "v03"), dead: true, canWake: false, displayRole: "v03" },
    ] };
    const gm = renderHook(() => useGMPhoneActions({
      roomId: "room", contextKey: "playing:night:2", enabled: true, world: priestWorld, onAction, onComplete,
    }));
    const priest = renderHook(() => usePlayerPhoneActions("room", "priest"));
    act(() => gm.result.current.toggle(PHONE_MODE.PRIEST_CONFESSION, "priest-line", "priest", 20));
    act(() => priest.result.current.send("confirm", "ghost"));
    const sessionId = gm.result.current.session!.id;
    expect(gm.result.current.session?.pendingTargetPlayerId).toBe("ghost");
    expect(onComplete).not.toHaveBeenCalled();
    act(() => gm.result.current.resolvePriest(sessionId, "ghost", false));
    expect(priest.result.current.session?.pendingTargetPlayerId).toBeUndefined();
    expect(onAction).not.toHaveBeenCalled();
    act(() => priest.result.current.send("confirm", "ghost"));
    act(() => gm.result.current.resolvePriest(sessionId, "ghost", true));
    expect(priest.result.current.session?.priestReveal).toEqual({ targetPlayerId: "ghost", roleId: "v03" });
    expect(onAction).toHaveBeenCalledExactlyOnceWith({ action: PHONE_MODE.PRIEST_CONFESSION, sourcePlayerId: "priest", targetPlayerId: "ghost" });
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lineKey: "priest-line", progressOrder: 20 }));
  });

  it("waits for Colossus approval, handles denial, and accepts once despite retries", () => {
    const onAction = vi.fn(), onComplete = vi.fn();
    const colossusWorld: PhoneWorld = { ...world, players: [...world.players.map((p) => ({ ...p, actedTonight: true })),
      { ...player("colossus", "v27"), redX: true, colossusReady: true }] };
    const props = { roomId: "room", contextKey: "playing:night:2", enabled: true, world: colossusWorld, onAction, onComplete };
    const gm = renderHook(() => useGMPhoneActions(props));
    const colossus = renderHook(() => usePlayerPhoneActions("room", "colossus"));
    act(() => gm.result.current.toggle(PHONE_MODE.COLOSSUS_RETALIATION, "2:normal:retaliation", "colossus", 29));
    act(() => colossus.result.current.send("confirm", "victim"));
    const sessionId = gm.result.current.session!.id;
    expect(colossus.result.current.session?.pendingTargetPlayerId).toBe("victim");
    expect(onAction).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
    act(() => gm.result.current.resolveColossus(sessionId, "witch", true));
    expect(onAction).not.toHaveBeenCalled();
    act(() => gm.result.current.resolveColossus(sessionId, "victim", false));
    expect(colossus.result.current.session?.pendingTargetPlayerId).toBeUndefined();
    act(() => gm.result.current.sendGM("confirm", "witch"));
    expect(colossus.result.current.session?.pendingTargetPlayerId).toBe("witch");
    bus.dropStates(true);
    act(() => {
      gm.result.current.resolveColossus(sessionId, "witch", true);
      gm.result.current.resolveColossus(sessionId, "witch", true);
      colossus.result.current.send("confirm", "witch");
    });
    expect(onAction).toHaveBeenCalledExactlyOnceWith({ action: PHONE_MODE.COLOSSUS_RETALIATION, sourcePlayerId: "colossus", targetPlayerId: "witch" });
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lineKey: "2:normal:retaliation", progressOrder: 29, participantIds: ["colossus"] }));
    bus.dropStates(false);
    act(() => vi.advanceTimersByTime(2500));
    expect(colossus.result.current.session).toMatchObject({ completed: true, pendingTargetPlayerId: "witch" });
    expect(colossus.result.current.pending).toBe(false);
    act(() => gm.result.current.close());
    expect(colossus.result.current.session).toBeNull();
  });

  it("withdraws a Colossus request when its target becomes ineligible before approval", () => {
    const onAction = vi.fn();
    const colossusWorld: PhoneWorld = { ...world, players: [...world.players.map((p) => ({ ...p, actedTonight: true })),
      { ...player("colossus", "v27"), redX: true, colossusReady: true }] };
    const props = { roomId: "room", contextKey: "playing:night:2", enabled: true, world: colossusWorld, onAction };
    const gm = renderHook((p) => useGMPhoneActions(p), { initialProps: props });
    act(() => gm.result.current.toggle(PHONE_MODE.COLOSSUS_RETALIATION, "retaliation", "colossus"));
    act(() => gm.result.current.sendGM("confirm", "victim"));
    const sessionId = gm.result.current.session!.id;
    gm.rerender({ ...props, world: { ...colossusWorld, players: colossusWorld.players.map((p) => p.id === "victim" ? { ...p, host: true } : p) } });
    act(() => gm.result.current.resolveColossus(sessionId, "victim", true));
    expect(onAction).not.toHaveBeenCalled();
    expect(gm.result.current.session?.pendingTargetPlayerId).toBeUndefined();
  });

  it("lets the GM or Monkey confirm once, synchronizes closes, and restores revealed cards", () => {
    const onAction = vi.fn(), onComplete = vi.fn();
    const monkeyWorld: PhoneWorld = { ...world, players: [...world.players, player("monkey", "v26")] };
    const props = { roomId: "room", contextKey: "playing:night:2", enabled: true, world: monkeyWorld, onAction, onComplete };
    const gm = renderHook((p) => useGMPhoneActions(p), { initialProps: props });
    const monkey = renderHook(() => usePlayerPhoneActions("room", "monkey"));
    const outsider = renderHook(() => usePlayerPhoneActions("room", "witch"));
    act(() => gm.result.current.toggle(PHONE_MODE.MONKEY_TAMER_REVEAL, "monkey-line", "monkey", 31));
    expect(monkey.result.current.session?.mode).toBe(PHONE_MODE.MONKEY_TAMER_REVEAL);
    expect(outsider.result.current.session).toBeNull();
    expect(onComplete).not.toHaveBeenCalled();
    act(() => gm.result.current.sendGM("confirm", "wolf"));
    expect(monkey.result.current.session?.monkeyReveal?.roleId).toBe("e01");
    act(() => monkey.result.current.send("confirm", "victim"));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lineKey: "monkey-line", progressOrder: 31 }));
    gm.rerender({ ...props, world: { ...monkeyWorld, players: monkeyWorld.players.map((p) => p.id === "monkey" ? { ...p, powerless: true, monkeyDisabled: true } : p) } });
    act(() => gm.result.current.close());
    expect(monkey.result.current.session).toBeNull();
    act(() => gm.result.current.toggle(PHONE_MODE.MONKEY_TAMER_REVEAL, "monkey-line", "monkey", 31));
    expect(monkey.result.current.session?.monkeyReveal?.roleId).toBe("e01");
    gm.unmount();
    const restored = renderHook(() => useGMPhoneActions(props));
    expect(restored.result.current.session?.monkeyReveal?.roleId).toBe("e01");
    act(() => restored.result.current.toggle(PHONE_MODE.WEREWOLF_ALLIES, "allies-line", null));
    act(() => restored.result.current.toggle(PHONE_MODE.MONKEY_TAMER_REVEAL, "monkey-line", "monkey", 31));
    expect(restored.result.current.session?.monkeyReveal?.roleId).toBe("e01");
    expect(onAction).toHaveBeenCalledTimes(1);
    act(() => restored.result.current.reset());
    act(() => restored.result.current.toggle(PHONE_MODE.MONKEY_TAMER_REVEAL, "monkey-line", "monkey", 31));
    expect(restored.result.current.session?.monkeyReveal).toBeUndefined();
  });

  it("synchronizes and restores a Fox result after the Fox loses its power", () => {
    const onAction = vi.fn(), onComplete = vi.fn();
    const foxPlayers = [
      { ...player("fox", "v04"), seat_position: 0 },
      { ...player("left", "v01"), seat_position: 1 },
      { ...player("target", "v01"), seat_position: 2 },
      { ...player("right", "v01"), seat_position: 3 },
    ];
    const foxWorld: PhoneWorld = { packBlocked: false, nightNumber: 2, players: foxPlayers };
    const props = { roomId: "room", contextKey: "playing:night:2", enabled: true, world: foxWorld, onAction, onComplete };
    const gm = renderHook((p) => useGMPhoneActions(p), { initialProps: props });
    const fox = renderHook(() => usePlayerPhoneActions("room", "fox"));

    act(() => gm.result.current.toggle(PHONE_MODE.FOX_TAMER_CHECK, "fox-line", "fox", 32));
    act(() => fox.result.current.send("confirm", "target"));
    expect(gm.result.current.session?.foxReveal).toMatchObject({
      targetPlayerId: "target",
      playerIds: ["left", "target", "right"],
      result: "clear",
      foxRanAway: true,
    });
    expect(onAction).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ action: PHONE_MODE.FOX_TAMER_CHECK, sourcePlayerId: "fox" }));
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lineKey: "fox-line", progressOrder: 32 }));

    gm.rerender({ ...props, world: { ...foxWorld, players: foxPlayers.map((candidate) => (
      candidate.id === "fox" ? { ...candidate, powerless: true, foxDisabled: true } : candidate
    )) } });
    act(() => fox.result.current.send("close"));
    expect(gm.result.current.session?.visible).toBe(true);
    act(() => gm.result.current.close());
    act(() => gm.result.current.toggle(PHONE_MODE.FOX_TAMER_CHECK, "fox-line", "fox", 32));
    expect(fox.result.current.session?.foxReveal?.foxRanAway).toBe(true);
    expect(onAction).toHaveBeenCalledTimes(1);

    gm.unmount();
    const restored = renderHook(() => useGMPhoneActions(props));
    expect(restored.result.current.session?.foxReveal?.targetPlayerId).toBe("target");
  });

  it("keeps the Investigator's count private and restores it after a GM reload", () => {
    const onAction = vi.fn(), onComplete = vi.fn();
    const investigation: PhoneWorld = { packBlocked: false, players: [
      { ...player("investigator", "v29"), seat_position: 0 },
      { ...player("acted", "e03"), seat_position: 1, actedTonight: true },
      { ...player("center", "v01"), seat_position: 2 },
      { ...player("wolf", "e01"), seat_position: 3, actedTonight: true },
    ] };
    const props = { roomId: "room", contextKey: "playing:night:2", enabled: true, world: investigation, onAction, onComplete };
    const gm = renderHook(() => useGMPhoneActions(props));
    const device = renderHook(() => usePlayerPhoneActions("room", "investigator"));
    const bystander = renderHook(() => usePlayerPhoneActions("room", "center"));
    act(() => gm.result.current.toggle(PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK, "investigator-line", "investigator"));
    act(() => device.result.current.send("confirm", "center"));
    expect(device.result.current.session?.investigatorReveal?.count).toBe(2);
    expect(bystander.result.current.session).toBeNull();
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({
      action: PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK,
      investigatorReveal: expect.objectContaining({ count: 2 }),
    }));
    expect(onComplete).toHaveBeenCalledOnce();
    gm.unmount();
    const restored = renderHook(() => useGMPhoneActions(props));
    expect(restored.result.current.session?.investigatorReveal?.count).toBe(2);
    act(() => restored.result.current.toggle(PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK, "investigator-line", "investigator"));
    expect(restored.result.current.session).toBeNull();
    act(() => restored.result.current.toggle(PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK, "investigator-line", "investigator"));
    expect(restored.result.current.session?.investigatorReveal?.count).toBe(2);
  });

  it("keeps a Washerwoman result private across a GM reload and modal reopening", () => {
    const onAction = vi.fn(), onComplete = vi.fn();
    const inspection: PhoneWorld = { packBlocked: false, players: [
      player("washerwoman", "a07"),
      { ...player("victim", "v01"), redX: true, clothing: ["clothes_damaged"] },
      player("bystander", "v02"),
    ] };
    const props = { roomId: "room", contextKey: "playing:night:2", enabled: true, world: inspection, onAction, onComplete };
    const gm = renderHook(() => useGMPhoneActions(props));
    const device = renderHook(() => usePlayerPhoneActions("room", "washerwoman"));
    const bystander = renderHook(() => usePlayerPhoneActions("room", "bystander"));
    act(() => gm.result.current.toggle(PHONE_MODE.WASHERWOMAN_CHECK, "washerwoman-line", "washerwoman"));
    act(() => device.result.current.send("confirm", "victim"));
    expect(device.result.current.session?.washerwomanReveal?.numbers).toEqual([4]);
    expect(bystander.result.current.session).toBeNull();
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({
      action: PHONE_MODE.WASHERWOMAN_CHECK,
      washerwomanReveal: expect.objectContaining({ numbers: [4] }),
    }));
    expect(onComplete).toHaveBeenCalledOnce();
    gm.unmount();
    const restored = renderHook(() => useGMPhoneActions(props));
    expect(restored.result.current.session?.washerwomanReveal?.numbers).toEqual([4]);
    act(() => restored.result.current.toggle(PHONE_MODE.WASHERWOMAN_CHECK, "washerwoman-line", "washerwoman"));
    expect(restored.result.current.session).toBeNull();
    act(() => restored.result.current.toggle(PHONE_MODE.WASHERWOMAN_CHECK, "washerwoman-line", "washerwoman"));
    expect(restored.result.current.session?.washerwomanReveal?.numbers).toEqual([4]);
  });

  it("accepts a Monkey selection from the phone and recovers a lost reveal response", () => {
    const onAction = vi.fn(), onComplete = vi.fn();
    const monkeyWorld: PhoneWorld = { ...world, players: [...world.players, player("monkey", "v26")] };
    const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "playing:night:2", enabled: true, world: monkeyWorld, onAction, onComplete }));
    const monkey = renderHook(() => usePlayerPhoneActions("room", "monkey"));
    act(() => gm.result.current.toggle(PHONE_MODE.MONKEY_TAMER_REVEAL, "monkey-line", "monkey"));
    bus.dropStates(true);
    act(() => monkey.result.current.send("confirm", "wolf"));
    expect(onAction).toHaveBeenCalledTimes(1);
    bus.dropStates(false);
    act(() => vi.advanceTimersByTime(2500));
    expect(monkey.result.current.session?.monkeyReveal?.roleId).toBe("e01");
    expect(monkey.result.current.pending).toBe(false);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
  const setup = () => {
    const onAction = vi.fn();
    const onComplete = vi.fn();
    const gm = renderHook((props) => useGMPhoneActions(props), { initialProps: {
      roomId: "room", contextKey: "playing:night:2", enabled: true, world, onAction, onComplete,
    } });
    const wolf = renderHook(() => usePlayerPhoneActions("room", "wolf"));
    const puppet = renderHook(() => usePlayerPhoneActions("room", "puppet"));
    const witch = renderHook(() => usePlayerPhoneActions("room", "witch"));
    return { onAction, onComplete, gm, wolf, puppet, witch };
  };

  it("shares selections, waits for the Puppeteer, and executes an accepted kill once", () => {
    const { gm, wolf, puppet, witch, onAction, onComplete } = setup();
    act(() => gm.result.current.toggle(PHONE_MODE.WEREWOLF_HUNT, "hunt-line", null));
    expect(wolf.result.current.session?.mode).toBe(PHONE_MODE.WEREWOLF_HUNT);
    expect(puppet.result.current.session?.mode).toBe(PHONE_MODE.WEREWOLF_HUNT);
    expect(witch.result.current.session).toBeNull();
    act(() => wolf.result.current.send("select", "victim"));
    expect(puppet.result.current.session?.votes.wolf).toBe("victim");
    expect(gm.result.current.consensus).toBeNull();
    expect(onComplete).not.toHaveBeenCalled();
    act(() => puppet.result.current.send("select", "victim"));
    const sessionId = gm.result.current.session!.id;
    expect(gm.result.current.consensus).toBe("victim");
    act(() => {
      gm.result.current.resolveHunt(sessionId, "victim", true);
      gm.result.current.resolveHunt(sessionId, "victim", true);
    });
    expect(onAction).toHaveBeenCalledExactlyOnceWith({ action: "kill", sourcePlayerId: null, targetPlayerId: "victim" });
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lineKey: "hunt-line" }));
    expect(wolf.result.current.session).toMatchObject({ completed: true, pendingTargetPlayerId: "victim" });
    expect(puppet.result.current.session).toMatchObject({ completed: true, pendingTargetPlayerId: "victim" });
    act(() => gm.result.current.close());
    expect(wolf.result.current.session).toBeNull();
    expect(puppet.result.current.session).toBeNull();
  });

  it("denial clears votes without killing or repeating the prompt", () => {
    const { gm, wolf, puppet, onAction, onComplete } = setup();
    act(() => gm.result.current.toggle(PHONE_MODE.WEREWOLF_HUNT, "hunt-line", null));
    act(() => wolf.result.current.send("select", "victim"));
    act(() => puppet.result.current.send("select", "victim"));
    act(() => gm.result.current.resolveHunt(gm.result.current.session!.id, "victim", false));
    act(() => vi.advanceTimersByTime(5000));
    expect(gm.result.current.consensus).toBeNull();
    expect(wolf.result.current.session?.votes).toEqual({});
    expect(onAction).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("cancellation reaches phones even when the first close broadcast was lost", () => {
    const { gm, wolf, puppet } = setup();
    act(() => gm.result.current.toggle(PHONE_MODE.WEREWOLF_HUNT, "hunt-line", null));
    bus.dropStates(true);
    act(() => gm.result.current.toggle(PHONE_MODE.WEREWOLF_HUNT, "hunt-line", null));
    expect(wolf.result.current.session).not.toBeNull();
    bus.dropStates(false);
    act(() => vi.advanceTimersByTime(2500));
    expect(wolf.result.current.session).toBeNull();
    expect(puppet.result.current.session).toBeNull();
  });

  it("retries an unacknowledged poison without applying it again or leaving the phone stuck", () => {
    const { gm, witch, onAction, onComplete } = setup();
    act(() => gm.result.current.toggle(PHONE_MODE.EVIL_WITCH_POISON, "witch-line", "witch", 7));
    expect(onComplete).not.toHaveBeenCalled();
    bus.dropStates(true);
    act(() => witch.result.current.send("confirm", "victim"));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(witch.result.current.pending).toBe(true);
    bus.dropStates(false);
    act(() => vi.advanceTimersByTime(2500));
    expect(witch.result.current.session).toMatchObject({ completed: true, pendingTargetPlayerId: "victim" });
    expect(witch.result.current.pending).toBe(false);
    expect(onAction).toHaveBeenCalledExactlyOnceWith({ action: PHONE_MODE.EVIL_WITCH_POISON, sourcePlayerId: "witch", targetPlayerId: "victim" });
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lineKey: "witch-line", sourcePlayerId: "witch", progressOrder: 7 }));
  });

  it("recovers an active session after a phone reload and after a GM reload", () => {
    const { gm, wolf, puppet, onAction } = setup();
    act(() => gm.result.current.toggle(PHONE_MODE.WEREWOLF_HUNT, "hunt-line", null));
    act(() => wolf.result.current.send("select", "victim"));
    wolf.unmount();
    const reloadedWolf = renderHook(() => usePlayerPhoneActions("room", "wolf"));
    expect(reloadedWolf.result.current.session?.votes.wolf).toBe("victim");
    gm.unmount();
    const reloadedGM = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "playing:night:2", enabled: true, world, onAction }));
    act(() => puppet.result.current.send("select", "victim"));
    expect(reloadedGM.result.current.consensus).toBe("victim");
  });

  it("cancels on phase change and never revives a previous night's session", () => {
    const { gm, wolf, onAction, onComplete } = setup();
    act(() => gm.result.current.toggle(PHONE_MODE.WEREWOLF_HUNT, "hunt-line", null));
    gm.rerender({ roomId: "room", contextKey: "playing:day:2", enabled: false, world, onAction, onComplete });
    expect(wolf.result.current.session).toBeNull();
    gm.rerender({ roomId: "room", contextKey: "playing:night:3", enabled: true, world, onAction, onComplete });
    expect(wolf.result.current.session).toBeNull();
    expect(gm.result.current.session).toBeNull();
  });

  it("completes allies on opening, but never completes a manually cancelled action", () => {
    const { gm, onComplete } = setup();
    act(() => gm.result.current.toggle(PHONE_MODE.WEREWOLF_ALLIES, "allies-line", null));
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lineKey: "allies-line" }));
    act(() => gm.result.current.toggle(PHONE_MODE.WEREWOLF_ALLIES, "allies-line", null));
    expect(onComplete).toHaveBeenCalledTimes(1);
    act(() => gm.result.current.toggle(PHONE_MODE.EVIL_WITCH_POISON, "witch-line", "witch"));
    act(() => gm.result.current.close());
    act(() => gm.result.current.toggle(PHONE_MODE.EVIL_WITCH_POISON, "invalid-line", "wolf"));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("completes the Shaman's exact line when they ignore without spending a save", () => {
    const onAction = vi.fn();
    const onComplete = vi.fn();
    const shamanWorld: PhoneWorld = { ...world, players: [...world.players, player("shaman", "e03")] };
    const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "playing:night:2", enabled: true, world: shamanWorld, onAction, onComplete }));
    const shaman = renderHook(() => usePlayerPhoneActions("room", "shaman"));
    act(() => gm.result.current.toggle(PHONE_MODE.SHAMAN_SAVE, "shaman-line", "shaman", 35));
    expect(onComplete).not.toHaveBeenCalled();
    act(() => shaman.result.current.send("ignore"));
    expect(onAction).not.toHaveBeenCalled();
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lineKey: "shaman-line", progressOrder: 35 }));
    expect(shaman.result.current.session).toMatchObject({ completed: true, ignored: true });
  });

  it("synchronizes a copied role's multi-target action and completes it once", () => {
    const onAction = vi.fn(), onComplete = vi.fn();
    const copiedCupid = { ...player("copy", "s01"), objectiveRole: "a04" as const };
    const copiedWorld: PhoneWorld = { ...world, players: [...world.players, copiedCupid, player("second", "v02")] };
    const gm = renderHook(() => useGMPhoneActions({
      roomId: "room", contextKey: "playing:night:1", enabled: true, world: copiedWorld, onAction, onComplete,
    }));
    const phone = renderHook(() => usePlayerPhoneActions("room", "copy"));
    act(() => gm.result.current.toggle(PHONE_MODE.CUPID_PAIR, "cupid-line", "copy", 1));
    expect(phone.result.current.session).toMatchObject({ mode: PHONE_MODE.CUPID_PAIR, minTargetCount: 2, targetCount: 2 });
    act(() => phone.result.current.send("confirm", "victim", ["victim", "second"]));
    expect(onAction).toHaveBeenCalledExactlyOnceWith({
      action: PHONE_MODE.CUPID_PAIR, sourcePlayerId: "copy", targetPlayerId: "victim", targetPlayerIds: ["victim", "second"],
    });
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ lineKey: "cupid-line", participantIds: ["copy"] }));
    expect(phone.result.current.session).toMatchObject({
      completed: true, pendingTargetPlayerIds: ["victim", "second"],
    });
  });

  it("returns the Secret Lover's correct or wrong result without GM approval", () => {
    const onAction = vi.fn(), onComplete = vi.fn();
    const secretWorld: PhoneWorld = { ...world, players: [
      ...world.players,
      player("secret", "as01b"),
      { ...player("lover", "v02"), lover: true },
      { ...player("protected", "v03"), lover: true, identityProtected: true },
    ] };
    const gm = renderHook(() => useGMPhoneActions({
      roomId: "room", contextKey: "playing:night:2", enabled: true, world: secretWorld, onAction, onComplete,
    }));
    const secret = renderHook(() => usePlayerPhoneActions("room", "secret"));
    act(() => gm.result.current.toggle(PHONE_MODE.SECRET_LOVER_CHECK, "secret-line", "secret", 4));
    act(() => secret.result.current.send("confirm", "protected", ["protected"]));
    expect(secret.result.current.session?.approvalResult).toBe("denied");
    expect(onAction).not.toHaveBeenCalled();
    expect(onComplete).toHaveBeenCalledOnce();
    act(() => gm.result.current.close());
    act(() => gm.result.current.toggle(PHONE_MODE.SECRET_LOVER_CHECK, "secret-line-next", "secret", 5));
    act(() => secret.result.current.send("confirm", "lover", ["lover"]));
    expect(secret.result.current.session?.approvalResult).toBe("accepted");
    expect(onAction).toHaveBeenCalledExactlyOnceWith({
      action: PHONE_MODE.SECRET_LOVER_CHECK, sourcePlayerId: "secret", targetPlayerId: "lover", targetPlayerIds: ["lover"],
    });
    expect(onComplete).toHaveBeenCalledTimes(2);
  });
});

it("keeps a phone action pending through a failed durable write and acknowledges only its successful retry", async () => {
  let finish: (saved: boolean) => void = () => undefined;
  const commitAction = vi.fn(() => new Promise<boolean>(resolve => { finish = resolve; }));
  const onAction = vi.fn();
  const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "playing:night:2", enabled: true, world, onAction, commitAction }));
  const witch = renderHook(() => usePlayerPhoneActions("room", "witch"));
  act(() => gm.result.current.toggle(PHONE_MODE.EVIL_WITCH_POISON, "witch-line", "witch"));
  act(() => witch.result.current.send("confirm", "victim"));
  expect(witch.result.current.pending).toBe(true);
  expect(gm.result.current.session?.completed).not.toBe(true);
  await act(async () => { finish(false); await Promise.resolve(); });
  act(() => vi.advanceTimersByTime(2500));
  expect(commitAction).toHaveBeenCalledTimes(2);
  expect(commitAction.mock.calls[1]).toEqual(commitAction.mock.calls[0]);
  await act(async () => { finish(true); await Promise.resolve(); });
  expect(witch.result.current.pending).toBe(false);
  expect(gm.result.current.session?.completed).toBe(true);
  expect(onAction).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(10000));
  expect(commitAction).toHaveBeenCalledTimes(2);
});

it("resolves a contextual target without an intermediate authorization and retains its exact receipt on retry", async () => {
  const commitAction = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true), commitSession = vi.fn();
  const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "playing:night:2", enabled: true, world,
    onAction: vi.fn(), commitAction, commitSession }));
  const request = { mode: PHONE_MODE.EVIL_WITCH_POISON, lineKey: "witch-line", sourcePlayerId: "witch" };
  await act(async () => { expect(await gm.result.current.confirmTarget(request, "victim")).toBe(false); });
  expect(gm.result.current.session).toBeNull();
  expect(commitSession).not.toHaveBeenCalled();
  await act(async () => { expect(await gm.result.current.confirmTarget(request, "wolf")).toBe(false); });
  expect(commitAction).toHaveBeenCalledTimes(1);
  await act(async () => { expect(await gm.result.current.confirmTarget(request, "victim")).toBe(true); });
  expect(commitAction.mock.calls[1]).toEqual(commitAction.mock.calls[0]);
  expect(gm.result.current.session).toMatchObject({ completed: true, pendingTargetPlayerId: "victim" });
});

it("retains a failed Gambler opening identity, creates no render/sync command loop and releases the action lock on retry", async () => {
  const gamblerWorld = { ...world, nightNumber: 2, players: [...world.players, player("gambler", "t02")] };
  const commitSession = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true), onAction = vi.fn();
  const props = { roomId: "room", contextKey: "playing:night:2", enabled: true, world: gamblerWorld, onAction, commitSession };
  const gm = renderHook(p => useGMPhoneActions(p), { initialProps: props });
  const phone = renderHook(() => usePlayerPhoneActions("room", "gambler"));
  await act(async () => { expect(await gm.result.current.toggle(PHONE_MODE.GAMBLER_GUESS, "gambler-line", "gambler")).toBe(false); });
  expect(phone.result.current.session).toBeNull();
  act(() => { gm.rerender({ ...props, world: { ...gamblerWorld } }); vi.advanceTimersByTime(10000); });
  expect(commitSession).toHaveBeenCalledTimes(1);
  await act(async () => { expect(await gm.result.current.toggle(PHONE_MODE.GAMBLER_GUESS, "gambler-line", "gambler")).toBe(true); });
  expect(commitSession.mock.calls[1]).toEqual(commitSession.mock.calls[0]);
  expect(phone.result.current.session?.mode).toBe(PHONE_MODE.GAMBLER_GUESS);
  act(() => phone.result.current.send("close"));
  expect(phone.result.current.session?.visible).toBe(true);
  await act(async () => { gm.result.current.close(); await Promise.resolve(); });
  expect(phone.result.current.session).toBeNull();
  expect(onAction).not.toHaveBeenCalled();
  await act(async () => { expect(await gm.result.current.toggle(PHONE_MODE.EVIL_WITCH_POISON, "witch-line", "witch")).toBe(true); });
  expect(gm.result.current.session?.mode).toBe(PHONE_MODE.EVIL_WITCH_POISON);
});

it("restores an authorized unfinished scheduled session from checkpoint without authorizing another use, and keeps closed sessions closed", () => {
  const active: PhoneSession = { id: "active", cycleId: "cycle", lineKey: "witch-line", mode: PHONE_MODE.EVIL_WITCH_POISON,
    sourcePlayerId: "witch", participantIds: ["witch"], votes: {}, sequences: {}, visible: true };
  const commitSession = vi.fn(), onAction = vi.fn();
  const props = { roomId: "room", contextKey: "playing:night:2", enabled: true, world, onAction, commitSession };
  const gm = renderHook(({ savedSessions }) => useGMPhoneActions({ ...props, savedSessions }), { initialProps: { savedSessions: { active } as Record<string, PhoneSession> } });
  const phone = renderHook(() => usePlayerPhoneActions("room", "witch"));
  expect(phone.result.current.session?.id).toBe("active");
  expect(commitSession).not.toHaveBeenCalled(); expect(onAction).not.toHaveBeenCalled();
  gm.rerender({ savedSessions: { active: { ...active, visible: false } } });
  expect(phone.result.current.session).toBeNull();
  gm.unmount(); window.localStorage.clear();
  const recovered = renderHook(() => useGMPhoneActions({ ...props, savedSessions: { active: { ...active, visible: false } } }));
  expect(recovered.result.current.session).toBeNull();
  expect(commitSession).not.toHaveBeenCalled();
});

it("reopens a completed non-reveal script session with the same identity and cannot execute it a second time", () => {
  const completed: PhoneSession = { id: "witch-completed", cycleId: "cycle", lineKey: "witch-line", mode: PHONE_MODE.EVIL_WITCH_POISON,
    sourcePlayerId: "witch", participantIds: ["witch"], votes: {}, sequences: {}, visible: false, completed: true, pendingTargetPlayerId: "victim" };
  const onAction = vi.fn();
  const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "playing:night:2", enabled: true, world, onAction, savedSessions: { witch: completed } }));
  const phone = renderHook(() => usePlayerPhoneActions("room", "witch"));
  expect(phone.result.current.session).toBeNull();
  act(() => gm.result.current.toggle(PHONE_MODE.EVIL_WITCH_POISON, "witch-line", "witch"));
  expect(phone.result.current.session?.id).toBe(completed.id);
  act(() => phone.result.current.send("confirm", "wolf"));
  expect(onAction).not.toHaveBeenCalled();
  expect(gm.result.current.session?.pendingTargetPlayerId).toBe("victim");
});

it("waits for a delayed roster before restoring an active checkpoint authorization without overwriting its local recovery", () => {
  const active: PhoneSession = { id: "delayed-roster", cycleId: "cycle", lineKey: "witch-line", mode: PHONE_MODE.EVIL_WITCH_POISON,
    sourcePlayerId: "witch", participantIds: ["witch"], votes: {}, sequences: {}, visible: true };
  const commitSession = vi.fn(), onAction = vi.fn();
  const props = { roomId: "room", contextKey: "playing:night:2", enabled: true, onAction, commitSession, savedSessions: { active } };
  const gm = renderHook(({ world }) => useGMPhoneActions({ ...props, world }), { initialProps: { world: { ...world, players: [] as PhonePlayer[] } } });
  expect(localStorage.getItem("wotct_phone_room")).toBeNull();
  gm.rerender({ world });
  expect(gm.result.current.session?.id).toBe(active.id);
  expect(commitSession).not.toHaveBeenCalled(); expect(onAction).not.toHaveBeenCalled();
});

it("applies a GM-approved hunt to an already pending victim and waits for its durable outcome", async () => {
  let finish: (saved: boolean) => void = () => undefined;
  const commitAction = vi.fn(() => new Promise<boolean>(resolve => { finish = resolve; }));
  const pendingWorld = { ...world, players: world.players.map(p => p.id === "victim" ? { ...p, redX: true } : p) };
  const gm = renderHook(() => useGMPhoneActions({ roomId: "room", contextKey: "playing:night:2", enabled: true, world: pendingWorld, onAction: vi.fn(), commitAction }));
  act(() => gm.result.current.toggle(PHONE_MODE.WEREWOLF_HUNT, "hunt", null));
  act(() => { gm.result.current.sendGM("confirm", "victim"); gm.result.current.sendGM("confirm", "victim"); });
  expect(commitAction).toHaveBeenCalledTimes(1);
  expect(gm.result.current.session?.completed).not.toBe(true);
  await act(async () => { finish(true); await Promise.resolve(); });
  expect(gm.result.current.session?.completed).toBe(true);
});
