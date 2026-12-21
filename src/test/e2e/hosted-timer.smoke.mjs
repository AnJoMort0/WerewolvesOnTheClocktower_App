// Real browser against the local Supabase API. Never accepts a remote API URL.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment, stopLocalHostedApp } from "./helpers/localSupabase.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const browserPath = requireBrowser();
const { api, base, rest, start } = localHostedEnvironment(root, 4187);
const temporary = mkdtempSync(resolve(tmpdir(), "wotct-hosted-timer-"));
let vite, browser, cdp, roomId;
const errors = [], externalRequests = [], apiRequests = [], roomFrames = [], rpcResponses = [];
const rpcRequestIds = new Map();
let dropNextTransitionResponse = false;
let droppedTransitionResponse = false;
let failNextPhaseRequest = false;
let failedPhaseRequest = false;

const room = async () => (await rest(`rooms?id=eq.${roomId}&select=*`))[0];
const waitRoom = async (predicate) => {
  const end = Date.now() + 10000;
  let latest;
  while (Date.now() < end) {
    latest = await room();
    if (predicate(latest)) return latest;
    await delay(100);
  }
  throw new Error(`Local room did not reach expected timer state: ${latest?.timer_state?.status}, revision ${latest?.timer_state?.revision}; RPC ${JSON.stringify(rpcResponses.slice(-4))}`);
};
const countdown = async (session) => cdp.evaluate(session,
  "document.body.innerText.match(/\\b(0[0-5]:[0-5][0-9])\\b/)?.[1] ?? null");
const seconds = (value) => value ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3)) : NaN;

try {
  vite = await start();
  ({ browser, cdp } = await openBrowser(browserPath, temporary, { base, allowedOrigins: [api], errors, externalRequests,
    interceptRequest: (message, client) => {
      if (failNextPhaseRequest && !message.params.responseStatusCode
        && message.params.request.url.includes("/rpc/commit_gm_checkpoint")
        && JSON.parse(message.params.request.postData || "{}").p_command?.phase?.number === 2) {
        failNextPhaseRequest = false;
        failedPhaseRequest = true;
        void client.call("Fetch.failRequest", { requestId: message.params.requestId, errorReason: "Aborted" }, message.sessionId);
        return true;
      }
      if (dropNextTransitionResponse && message.params.responseStatusCode
        && message.params.request.url.includes("/rpc/transition_room_timer")) {
        dropNextTransitionResponse = false;
        droppedTransitionResponse = true;
        void client.call("Fetch.failRequest", { requestId: message.params.requestId, errorReason: "Aborted" }, message.sessionId);
        return true;
      }
      return false;
    },
  }));
  cdp.socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === "Network.requestWillBeSent" && message.params.request.url.startsWith(api)) {
      apiRequests.push({ sessionId: message.sessionId, url: message.params.request.url, method: message.params.request.method,
        body: message.params.request.url.includes("/rpc/") ? message.params.request.postData : undefined, at: Date.now() });
      if (/\/rpc\/(transition_room_timer|commit_gm_checkpoint)$/.test(message.params.request.url)) {
        const body = JSON.parse(message.params.request.postData || "{}");
        rpcRequestIds.set(message.params.requestId, { sessionId: message.sessionId,
          action: body.p_action ?? (body.p_command?.phase?.phase ?? "checkpoint") });
      }
    }
    if (message.method === "Network.responseReceived" && rpcRequestIds.has(message.params.requestId)) {
      rpcResponses.push({ sessionId: message.sessionId, action: rpcRequestIds.get(message.params.requestId)?.action,
        status: message.params.response.status });
    }
    if (message.method === "Network.loadingFinished" && rpcRequestIds.has(message.params.requestId)) {
      const request = rpcRequestIds.get(message.params.requestId);
      void cdp.call("Network.getResponseBody", { requestId: message.params.requestId }, request.sessionId)
        .then(value => rpcResponses.push({ action: request.action, body: value.body.slice(0, 300) }))
        .catch(() => {});
      rpcRequestIds.delete(message.params.requestId);
    }
    if (message.method === "Network.loadingFailed") {
      rpcResponses.push({ sessionId: message.sessionId, failure: message.params.errorText });
    }
    if (message.method === "Network.webSocketFrameReceived" || message.method === "Network.webSocketFrameSent") {
      const payload = message.params.response?.payloadData ?? "";
      if (payload.includes("room-") || payload.includes("timer_state") || payload.includes("transition_room_timer")) {
        roomFrames.push({ sessionId: message.sessionId, direction: message.method.endsWith("Sent") ? "sent" : "received", payload, at: Date.now() });
      }
    }
  });
  const gm = await cdp.page(base);
  await cdp.call("Network.enable", {}, gm);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language', 'en')");
  await cdp.call("Page.reload", {}, gm);
  assert.equal(await cdp.evaluate(gm, "window.__WOTCT_LAN__ === undefined"), true, "LAN adapter is active");
  await cdp.click(gm, "Create Room");
  await cdp.wait(gm, "location.pathname.startsWith('/gm/')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const created = await room();
  assert.ok(created?.code);
  console.log("Created a temporary room using the hosted client and local Supabase.");

  const rosterSubscriptionIsReady = (target = gm) => roomFrames.some(({ sessionId, payload }) => sessionId === target
    && payload.includes(`realtime:room-${roomId}-players`)
    && payload.includes("Subscribed to PostgreSQL"));
  const rosterDeadline = Date.now() + 15_000;
  while (!rosterSubscriptionIsReady() && Date.now() < rosterDeadline) await delay(100);
  assert.ok(rosterSubscriptionIsReady(), "The GM roster was never subscribed to PostgreSQL");

  const phones = [];
  for (const name of ["Timer Phone A", "Timer Phone B"]) {
    const phone = await cdp.page(`${base}/join/${created.code}`);
    await cdp.call("Network.enable", {}, phone);
    await cdp.wait(phone, "!!document.querySelector('input')");
    await cdp.evaluate(phone, `(() => {
      const input = document.querySelector('input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(name)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await cdp.click(phone, "Enter");
    await cdp.wait(phone, "location.pathname.startsWith('/play/')");
    phones.push(phone);
    try {
      await cdp.wait(gm, `document.body.innerText.includes(${JSON.stringify(`${phones.length} players in the room`)})`);
    } catch (error) {
      console.error("Roster diagnostic:", {
        databasePlayers: (await rest(`players?room_id=eq.${roomId}&select=id`)).length,
        gmPlayerReads: apiRequests.filter(item => item.sessionId === gm && item.url.includes("/rest/v1/players")).length,
        rosterSubscriptionReady: rosterSubscriptionIsReady(),
        rosterEventCount: roomFrames.filter(item => item.sessionId === gm && item.payload.includes('"postgres_changes"')).length,
      });
      throw error;
    }
  }
  await rest("players", { method: "POST", body: JSON.stringify(Array.from({ length: 6 }, (_, index) =>
    ({ name: `Timer Extra ${index}`, room_id: roomId }))) });
  const roster = await rest(`players?room_id=eq.${roomId}&select=id,name&order=created_at`);
  for (const [seat, player] of roster.entries()) {
    await rest(`players?id=eq.${player.id}`, { method: "PATCH", body: JSON.stringify({ seat_position: seat }) });
  }
  await cdp.wait(gm, "document.body.innerText.includes('8 players in the room')");
  console.log("Players joined and appeared on the GM roster without a refresh.");
  await cdp.click(gm, "Confirm & Assign Roles");
  await cdp.click(gm, "Send Roles to Players");
  await cdp.wait(phones[0], "document.body.innerText.includes('YOUR ROLE')");
  // The roster push can reach a phone before the GM finishes the delivery command.
  // Wait for its acknowledgement before attempting a different lifecycle command.
  await cdp.wait(gm, "document.body.innerText.includes('Roles sent to all players!')");
  await cdp.click(gm, "End Night 1");
  let saved = await waitRoom(value => value.phase_state?.phase === "day" && value.timer_state?.status === "paused");
  await cdp.wait(phones[0], "document.body.innerText.includes('Day 1')");
  await cdp.wait(phones[1], "document.body.innerText.includes('Day 1')");
  assert.equal(saved.timer_state.phase, "day");
  console.log("Both phones received the Day phase and its paused timer.");

  const clickTimer = async (label) => {
    const selector = `button[aria-label="${label}"]:not(:disabled)`;
    await cdp.wait(gm, `!!document.querySelector(${JSON.stringify(selector)})`);
    await cdp.evaluate(gm, `document.querySelector(${JSON.stringify(selector)}).click()`);
  };
  await clickTimer("Start timer");
  saved = await waitRoom(value => value.timer_state?.status === "running");
  const runningRevision = saved.timer_state.revision;
  await cdp.wait(phones[0], "document.body.innerText.includes('04:59') || document.body.innerText.includes('04:58')");
  await cdp.wait(phones[1], "document.body.innerText.includes('04:59') || document.body.innerText.includes('04:58')");
  // The revision signal also touches room activity for legitimate checkpoint
  // autosaves. Start the tick-only measurement after the 240ms save settles.
  await cdp.wait(gm, "!document.querySelector('[aria-busy=true]')");
  await delay(500);
  saved = await room();
  const windowStart = Date.now();
  const baseline = { revision: saved.timer_state.revision, lastActivity: saved.last_activity_at };
  const requestsBefore = apiRequests.length;
  const framesBefore = roomFrames.length;
  await delay(3200);
  saved = await room();
  assert.equal(saved.timer_state.revision, baseline.revision, "Countdown ticks changed timer revision");
  assert.equal(saved.last_activity_at, baseline.lastActivity, "Countdown ticks wrote the room");
  const tickRequests = apiRequests.slice(requestsBefore).filter(item => item.at >= windowStart);
  const tickFrames = roomFrames.slice(framesBefore).filter(item => item.at >= windowStart
    && (item.payload.includes("timer_state") || item.payload.includes("room-timer-")) && item.direction === "sent");
  assert.deepEqual(tickRequests, [], "Countdown ticks made Supabase requests");
  assert.deepEqual(tickFrames, [], "Countdown ticks broadcast timer state");
  for (const phone of phones) {
    assert.ok(roomFrames.some(item => item.sessionId === phone && item.direction === "received"
      && item.payload.includes("timer_state") && item.payload.includes(String(runningRevision))),
    "A phone did not receive the Realtime timer room update");
  }
  console.log(`Realtime delivered the timer transition; 3.2 seconds of ticks made ${tickRequests.length} Supabase requests and no room writes or timer broadcasts.`);

  await cdp.call("Page.reload", {}, phones[0]);
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(phones[0], "!!document.body.innerText.match(/04:[0-5][0-9]/)");
  await cdp.wait(gm, "!!document.body.innerText.match(/04:[0-5][0-9]/)");
  const gmRemaining = seconds(await countdown(gm));
  const phoneRemaining = seconds(await countdown(phones[0]));
  assert.ok(Math.abs(gmRemaining - phoneRemaining) <= 2, `GM ${gmRemaining}s; phone ${phoneRemaining}s`);
  assert.equal((await room()).timer_state.revision, runningRevision, "Refresh reset the deadline");
  console.log("GM and phone refresh recovered the same running deadline.");

  const reconnectPath = await cdp.evaluate(phones[1], "location.pathname");
  await cdp.call("Page.navigate", { url: "about:blank" }, phones[1]);
  await clickTimer("Pause timer");
  saved = await waitRoom(value => value.timer_state?.status === "paused");
  const pausedRemaining = saved.timer_state.remainingMs;
  await cdp.call("Page.navigate", { url: `${base}${reconnectPath}` }, phones[1]);
  await cdp.wait(phones[1], `document.body.innerText.includes(${JSON.stringify(`${String(Math.floor(pausedRemaining / 60000)).padStart(2, "0")}:`)})`);
  assert.ok(Math.abs(seconds(await countdown(phones[1])) - Math.ceil(pausedRemaining / 1000)) <= 2);
  console.log("Phone that missed the pause event recovered the paused state after reconnect.");

  await clickTimer("Start timer");
  saved = await waitRoom(value => value.timer_state?.status === "running");
  await clickTimer("Reset timer");
  saved = await waitRoom(value => value.timer_state?.status === "paused" && value.timer_state.remainingMs === 300000);
  assert.equal(saved.timer_state.phase, "day");
  await cdp.wait(phones[0], "document.body.innerText.includes('05:00')");
  await cdp.click(gm, "Start Tribunal");
  saved = await waitRoom(value => value.phase_state?.phase === "tribunal" && value.timer_state?.phase === "tribunal");
  assert.equal(saved.timer_state.status, "paused");
  assert.equal(saved.timer_state.remainingMs, 180000);
  await cdp.wait(phones[0], "document.body.innerText.includes('Tribunal 1') && document.body.innerText.includes('03:00')");
  await cdp.wait(phones[1], "document.body.innerText.includes('Tribunal 1') && document.body.innerText.includes('03:00')");
  console.log("Reset and atomic Day-to-Tribunal transition reached both phones.");

  // Set a short duration through the GM's timer settings, then observe local expiry.
  await cdp.evaluate(gm, `(() => {
    const timer = [...document.querySelectorAll('div')].find(el => el.textContent?.trim() === '03:00'
      && el.classList.contains('font-display'));
    const settings = timer?.parentElement?.querySelector('button .lucide-settings')?.closest('button');
    if (!settings) throw new Error('Tribunal timer settings not found');
    settings.click();
  })()`);
  await cdp.wait(gm, "[...document.querySelectorAll('input[type=number]')].length >= 2");
  await cdp.evaluate(gm, `(() => {
    const inputs = [...document.querySelectorAll('input[type=number]')].slice(-2);
    for (const [input, value] of [[inputs[0], '0'], [inputs[1], '3']]) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  })()`);
  await cdp.click(gm, "OK");
  saved = await waitRoom(value => value.timer_defaults?.tribunal === 3 && value.timer_state?.remainingMs === 3000);
  await cdp.call("Fetch.enable", { patterns: [
    { urlPattern: "*", requestStage: "Request" },
    { urlPattern: "*transition_room_timer*", requestStage: "Response" },
  ] }, gm);
  dropNextTransitionResponse = true;
  const requestsBeforeLostTransition = apiRequests.length;
  const requestsBeforeLostResponse = apiRequests.filter(item => item.url.includes("transition_room_timer")).length;
  await clickTimer("Start timer");
  saved = await waitRoom(value => value.timer_state?.status === "running");
  assert.equal(droppedTransitionResponse, true, "The simulated lost response was not intercepted");
  await cdp.wait(gm, "document.body.innerText.includes('00:0')");
  await delay(300);
  assert.ok(apiRequests.slice(requestsBeforeLostTransition).some(item => item.method === "GET"
    && item.url.includes("/rest/v1/rooms") && item.url.includes("timer_state")),
  "The GM did not fetch authoritative room state after the lost response");
  assert.equal(apiRequests.filter(item => item.url.includes("transition_room_timer")).length - requestsBeforeLostResponse, 1,
    "An uncertain transition was resent");
  console.log("Lost successful RPC response triggered one room recovery read and no duplicate timer transition.");
  const expiryRevision = saved.timer_state.revision;
  await cdp.wait(phones[0], "document.body.innerText.includes('00:00')");
  await cdp.wait(phones[1], "document.body.innerText.includes('00:00')");
  assert.equal((await room()).timer_state.revision, expiryRevision, "Expiry caused a database write");
  console.log("Both phones displayed expiry without an expiry write.");
  const executed = roster.find(player => player.name === "Timer Phone A");
  assert.ok(executed);
  await cdp.evaluate(gm, `(() => {
    const row = [...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')]
      .find(element => element.textContent?.includes('Timer Phone A'));
    if (!row) throw new Error('Fixture player is missing from the GM roster');
    row.click();
  })()`);
  await cdp.contextAction(gm, "execute");
  const readCheckpoint = () => rest("rpc/read_gm_checkpoint", { method: "POST", body: JSON.stringify({ p_room_id: roomId }) });
  for (let i = 0; i < 40; i++) {
    if ((await readCheckpoint()).checkpoint?.state?.playerStatuses?.[executed.id] === "dead") break;
    await delay(100);
  }
  const executedState = (await readCheckpoint()).checkpoint.state;
  assert.equal(executedState.playerStatuses[executed.id], "dead");
  assert.ok(executedState.permanentlyDead.includes(executed.id));
  assert.equal((await rest(`players?id=eq.${executed.id}&select=is_alive`))[0]?.is_alive, false);
  assert.equal(executedState.chronicle.filter(entry => entry.kind === "execution" && entry.name === executed.name).length, 1);
  const phaseCallsBefore = apiRequests.length;
  failNextPhaseRequest = true;
  await cdp.click(gm, "Next Night");
  for (let attempt = 0; attempt < 50 && !failedPhaseRequest; attempt++) await delay(100);
  assert.equal(failedPhaseRequest, true, "Failed phase RPC was not intercepted");
  saved = await waitRoom(value => value.phase_state?.phase === "night" && value.phase_state.number === 2);
  assert.equal((await rest(`players?id=eq.${executed.id}&select=is_alive`))[0]?.is_alive, false);
  const nightCommands = apiRequests.slice(phaseCallsBefore).filter(item => item.url.includes("commit_gm_checkpoint"))
    .map(item => JSON.parse(item.body || "{}").p_command).filter(command => command?.phase?.number === 2);
  assert.equal(nightCommands.length, 2, "Failed phase transition should use one bounded retry");
  assert.deepEqual(nightCommands[0], nightCommands[1], "Retry changed the planned transition");
  await cdp.wait(phones[0], "document.body.innerText.includes('Night 2')");
  await cdp.wait(gm, "document.body.innerText.includes('Night 2')");
  const recoveredGM = await cdp.page(base);
  await cdp.call("Network.enable", {}, recoveredGM);
  await cdp.evaluate(recoveredGM, "localStorage.setItem('preferred_language', 'en')");
  await cdp.call("Page.reload", {}, recoveredGM);
  await cdp.wait(recoveredGM, `!!document.querySelector('input[aria-label="Room Code" i]')`);
  await cdp.evaluate(recoveredGM, `(() => {
    const field = document.querySelector('input[aria-label="Room Code" i]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, ${JSON.stringify(created.code)});
    field.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await cdp.click(recoveredGM, "Recover as GM");
  await cdp.click(recoveredGM, "Confirm");
  await cdp.wait(recoveredGM, `location.pathname === ${JSON.stringify(`/gm/${roomId}`)}`);
  await cdp.wait(recoveredGM, "document.body.innerText.includes('Night 2')");
  assert.equal((await readCheckpoint()).checkpoint.state.permanentlyDead.includes(executed.id), true);
  console.log("A failed phase RPC retried the same turn and a fresh GM browser recovered Night 2.");
  await cdp.call("Page.navigate", { url: "about:blank" }, gm);
  let infoState = (await readCheckpoint()).checkpoint.state;
  const infoSource = Object.keys(infoState.roleAssignments).find(id => infoState.roleAssignments[id] === "e04");
  assert.ok(infoSource, "The required Fortune Teller is missing");
  if (infoState.permanentlyDead.includes(infoSource)) {
    const name = roster.find(p => p.id === infoSource).name;
    await cdp.evaluate(recoveredGM, `(() => { const row=[...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.querySelector('span.font-body.text-sm.flex-1')?.textContent===${JSON.stringify(name)}); row?.click(); })()`);
    await cdp.contextAction(recoveredGM, "manual-resurrect::manual");
    for (let attempt = 0; attempt < 100; attempt++) {
      infoState = (await readCheckpoint()).checkpoint.state;
      if (!infoState.permanentlyDead.includes(infoSource)) break;
      await delay(100);
    }
    assert.equal(infoState.permanentlyDead.includes(infoSource), false);
  }
  const infoOther = roster.find(p => p.id !== infoSource);
  const infoOtherPhone = await cdp.page(`${base}/play/${infoOther.id}`);
  await cdp.wait(recoveredGM, "(() => {const b=document.querySelector('button[data-information-control][aria-label=\"Fortune Teller Vision\"]');if(!b||document.querySelector('[aria-busy=true]'))return false;b.click();return true;})()");
  await cdp.wait(recoveredGM, "!!document.querySelector('[role=dialog]')");
  let infoReceipt;
  for (let attempt = 0; attempt < 100; attempt++) {
    infoState = (await readCheckpoint()).checkpoint.state;
    infoReceipt = infoState.informationResults.find(r => r.receiverId === infoSource && r.role === "e04");
    if (infoReceipt) break;
    await delay(100);
  }
  assert.ok(infoReceipt);
  // This phone was absent for the initial push and must recover the checkpoint result.
  const infoPhone = await cdp.page(`${base}/play/${infoSource}`);
  await cdp.wait(infoPhone, "!!document.querySelector('[role=dialog]')");
  assert.equal(await cdp.evaluate(infoOtherPhone, "!!document.querySelector('[role=dialog]')"), false);
  await cdp.call("Page.reload", {}, infoPhone); await cdp.wait(infoPhone, "!!document.querySelector('[role=dialog]')");
  assert.deepEqual((await readCheckpoint()).checkpoint.state.informationResults.find(r => r.id === infoReceipt.id).cards, infoReceipt.cards);
  await cdp.evaluate(recoveredGM, "document.querySelector('[role=dialog] button[aria-label=Close]').click()");
  await cdp.wait(recoveredGM, "!document.querySelector('[role=dialog]')");
  console.log("Hosted private information recovered a missed initial push and phone refresh, preserving the saved answer and excluding another phone.");
  // This fixture exercises a live roster event on the recovered GM, so establish
  // that browser's subscription just as we do for the initial GM above.
  const recoveredRosterDeadline = Date.now() + 15_000;
  while (!rosterSubscriptionIsReady(recoveredGM) && Date.now() < recoveredRosterDeadline) await delay(100);
  assert.ok(rosterSubscriptionIsReady(recoveredGM), "The recovered GM roster was never subscribed to PostgreSQL");
  const late = (await rest("players", { method: "POST", body: JSON.stringify({ room_id: roomId, name: "Hosted alignment", is_traveller: true,
    traveller_state: "assigning", traveller_role: "t04", traveller_alignment: "evil" }) }))[0];
  const startingVillager = "(() => {const section=[...document.querySelectorAll('h3')].find(h=>h.textContent==='Hosted alignment')?.closest('section');const b=[...section?.querySelectorAll('button')??[]].find(b=>b.textContent.trim()==='Villager');if(!b||b.disabled||document.querySelector('[aria-busy=true]'))return false;b.click();return true;})()";
  await cdp.wait(recoveredGM, startingVillager);
  await cdp.wait(recoveredGM, "(() => {const section=[...document.querySelectorAll('h3')].find(h=>h.textContent==='Hosted alignment')?.closest('section');return [...section?.querySelectorAll('button')??[]].some(b=>b.textContent.trim()==='Villager'&&b.getAttribute('aria-pressed')==='true');})()");
  assert.equal((await rest(`players?id=eq.${late.id}`))[0].traveller_alignment, "villager");
  await cdp.call("Page.reload", {}, recoveredGM);
  await cdp.wait(recoveredGM, "(() => {const section=[...document.querySelectorAll('h3')].find(h=>h.textContent==='Hosted alignment')?.closest('section');return [...section?.querySelectorAll('button')??[]].some(b=>b.textContent.trim()==='Villager'&&b.getAttribute('aria-pressed')==='true');})()");
  await cdp.click(recoveredGM, "Confirm");
  const latePhone = await cdp.page(`${base}/play/${late.id}`);
  await cdp.wait(latePhone, "document.body.innerText.includes('You are a Villager')");
  assert.equal(await cdp.evaluate(latePhone, "document.body.innerText.includes('You are an Evil Being')"), false);
  console.log("The GM's starting Traveller alignment override survived hosted refresh and produced the matching private reveal.");
  assert.deepEqual(externalRequests, [], "The hosted browser attempted an external request");
  assert.deepEqual(errors, [], `Browser exceptions: ${errors.join("\n")}`);
  console.log("PASS: local hosted Supabase browser timer flow; no production requests.");
} finally {
  await closeBrowser(cdp, browser);
  await stopLocalHostedApp(vite);
  if (roomId) {
    // Local container only. A UUID supplied by this test is safe to interpolate.
  const projectId = /project_id\s*=\s*"([a-z0-9_-]+)"/.exec(readFileSync(resolve(process.env.LOCAL_SUPABASE_WORKDIR || root, "supabase/config.toml"), "utf8"))?.[1];
    if (projectId && /^[0-9a-f-]{36}$/.test(roomId)) {
      execFileSync("docker", ["exec", `supabase_db_${projectId}`, "psql", "-U", "postgres", "-d", "postgres",
        "-q", "-c", `DELETE FROM public.rooms WHERE id = '${roomId}'::uuid`], { cwd: root, stdio: "ignore" });
    }
  }
  await removeBrowserRunDirectory(temporary, "wotct-hosted-timer-");
}
