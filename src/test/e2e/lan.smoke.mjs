// Optional real-browser smoke test. Node built-ins + an installed Chromium browser; no cloud access.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { request } from "node:http";
import { closeBrowser, deliverFixtureRoles, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { createLanServer } from "../../../server/lan/server.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const browserPath = requireBrowser();
if (!existsSync(resolve(root, ".build/app/index.html"))) throw new Error("Run npm run lan:prepare first.");
const temporary = mkdtempSync(resolve(tmpdir(), "wotct-lan-browser-"));
let lan, browser, cdp, base;
const errors = [], externalRequests = [];
const approvalCommands = [];
let blockedRosterWrites = 0;
let rosterWrites = 0;
let blockedApprovalWrites = 0;

async function query(body) {
  // Seeding uses a fresh socket; Node fetch otherwise reuses a dead pooled socket across restart.
  const result = await new Promise((done, reject) => {
    const command = request(`${base}/api/lan/query`, { method: "POST", headers: { "Content-Type": "application/json" }, agent: false }, response => {
      let text = "";
      response.setEncoding("utf8");
      response.on("data", chunk => { text += chunk; });
      response.on("end", () => { try { done(JSON.parse(text)); } catch (error) { reject(error); } });
    });
    command.on("error", reject);
    command.end(JSON.stringify(body));
  });
  assert.equal(result.error, null, JSON.stringify(result.error));
  return result.data;
}

try {
  lan = createLanServer({ distDir: resolve(root, ".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
  await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${lan.server.address().port}`;
  ({ browser, cdp } = await openBrowser(browserPath, temporary, { base, errors, externalRequests,
    interceptRequest: (message, client) => {
      const { request: posted, requestId } = message.params;
      if (!posted.url.endsWith("/api/lan/rpc") || posted.method !== "POST") return false;
      const body = JSON.parse(posted.postData || "{}");
      const command = body.args?.p_command;
      if (body.name !== "commit_gm_checkpoint") return false;
      if (command?.decision?.requestId === "browser-approval") {
        approvalCommands.push(command);
        if (!blockedApprovalWrites) return false;
        blockedApprovalWrites -= 1;
      } else {
        if (command?.phase?.number !== 2) return false;
        rosterWrites++;
        if (!blockedRosterWrites) return false;
        blockedRosterWrites -= 1;
      }
      void client.call("Fetch.failRequest", { requestId, errorReason: "Aborted" }, message.sessionId)
        .catch(error => errors.push(error.message));
      return true;
    },
  }));

  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language', 'en')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "location.pathname.startsWith('/gm/') && document.body.innerText.includes('players in the room')");
  await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=beginner]')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const readCheckpoint = readLanCheckpoint(roomId);
  await cdp.evaluate(gm, "document.querySelector('input[data-game-mode=beginner]').click()");
  const game = await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" });
  await cdp.wait(gm, "document.querySelector('input[data-game-mode=beginner]')?.checked === true");
  await cdp.wait(gm, `(${readCheckpoint}).then(saved => saved?.checkpoint?.state?.beginnerMode === true)`);
  console.log("Created LAN room through the home screen.");

  const phones = [];
  for (const name of ["Monkey", "Wolf"]) {
    const session = await cdp.page(`${base}/join/${game.code}`);
    await cdp.wait(session, "!!document.querySelector('input')");
    await cdp.evaluate(session, `(() => {
      const input = document.querySelector('input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(name)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await cdp.click(session, "Enter");
    await cdp.wait(session, "location.pathname.startsWith('/play/')");
    phones.push(session);
  }
  await query({ table: "players", operation: "insert", values: Array.from({ length: 6 }, (_, index) => ({ name: `Extra ${index}`, room_id: roomId })) });
  let roster = await query({ table: "players", filters: [["room_id", roomId]], order: "created_at" });
  for (const [seat, player] of roster.entries()) await query({ table: "players", operation: "update", filters: [["id", player.id]], values: { seat_position: seat } });
  await cdp.click(gm, "Confirm & Assign Roles");
  await cdp.wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  await cdp.wait(gm, `(${readCheckpoint}).then(saved => saved?.checkpoint?.state?.rolesAssigned === true)`);
  const beginnerRoles = await cdp.evaluate(gm, `(${readCheckpoint}).then(saved => Object.values(saved.checkpoint.state.roleAssignments))`);
  assert.ok(beginnerRoles.every(role => ["e01", "e02", "e03", "e04", "v01", "v02", "v03", "v06", "v07", "v08", "v10", "v11", "v13", "v14", "v17", "v18", "m01", "m02", "m04", "s01", "s02", "f01", "f02", "l01", "l02", "l04", "l05", "l06"].includes(role)));
  assert.equal((await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" })).phase_state.beginnerMode, true);
  // Use a deterministic lot for the role-specific smoke test after exercising random assignment.
  const roles = ["v26", "m01", "m02", "m08", "v05", "v08", "v10", "e02"];
  const assignments = Object.fromEntries(roster.map((player, index) => [player.id, roles[index]]));
  await deliverFixtureRoles(cdp, gm, roomId, assignments);
  await cdp.wait(phones[0], "document.body.innerText.includes('Monkey Tamer')");
  await cdp.wait(phones[1], "document.body.innerText.includes('Werewolf')");
  const display = await cdp.page(`${base}/display/${roomId}?gmDisplay=1`, gm);
  await cdp.wait(display, `document.body.innerText.includes(${JSON.stringify(game.code)})`);
  assert.equal(await cdp.evaluate(display, "document.body.innerText.includes('Monkey Tamer')"), false);
  await cdp.wait(display, `!!document.querySelector('[aria-label="Game log"]')`);
  await cdp.evaluate(display, `document.querySelector('[aria-label="Game log"]').click()`);
  await cdp.wait(display, `!!document.querySelector('[role="dialog"]')`);
  await cdp.call("Page.navigate", { url: `${base}/display/other-room` }, display);
  await cdp.wait(display, `!document.body.innerText.includes(${JSON.stringify(game.code)})
    && !document.querySelector('[aria-label="Game log"]')`);
  console.log("Shared display opened the log on request and isolated rooms.");
  roster = await query({ table: "players", filters: [["room_id", roomId]] });
  assert.ok(roster.filter(player => ["Monkey", "Wolf"].includes(player.name)).every(player => player.is_ready));
  await cdp.evaluate(phones[0], "document.querySelector('button[aria-label=Rulebook]').click()");
  await cdp.wait(phones[0], "!!document.querySelector('[role=dialog] article#e01')");
  assert.equal(await cdp.evaluate(phones[0], "document.querySelector('[role=dialog] article#v28') === null && document.querySelector('[role=dialog] article#t01') === null"), true);
  await cdp.evaluate(phones[0], "document.querySelector('[role=dialog] button[aria-label=Close]').click()");
  console.log("Joined from isolated phone browsers; assigned and delivered roles; readiness updates reached the server.");

  const travellerPhone = await cdp.page(`${base}/join/${game.code}`);
  await cdp.wait(travellerPhone, "!!document.querySelector('input') && document.body.innerText.includes('Join as a Traveller?')");
  await cdp.evaluate(travellerPhone, `(() => {
    const input = document.querySelector('input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Late Traveller');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await cdp.click(travellerPhone, "Ask to join as a Traveller");
  await cdp.wait(gm, "document.body.innerText.includes('Late Traveller wants to join as a Traveller.')");
  await cdp.click(gm, "Accept");
  const unassignedTraveller = (await query({ table: "players", filters: [["room_id", roomId]] }))
    .find(player => player.name === "Late Traveller");
  assert.ok(unassignedTraveller);
  await cdp.wait(gm, "[...document.querySelectorAll('h3')].some(heading => heading.textContent === 'Late Traveller' && heading.closest('section')?.querySelector('[role=combobox]'))");
  await cdp.evaluate(gm, `(() => {
    const heading = [...document.querySelectorAll('h3')].find(heading => heading.textContent === 'Late Traveller');
    const selector = heading?.closest('section')?.querySelector('[role=combobox]');
    if (!selector) throw new Error('Traveller role selector is missing');
    selector.click();
  })()`);
  await cdp.wait(gm, "[...document.querySelectorAll('[role=option]')].some(option => option.textContent.includes(\"t07. Gangster\"))");
  await cdp.evaluate(gm, `[...document.querySelectorAll('[role=option]')].find(option => option.textContent.includes("t07. Gangster")).click()`);
  await cdp.wait(gm, `document.body.innerText.includes("t07. Gangster")`);
  const chosenAlignment = unassignedTraveller.traveller_alignment === "evil" ? "villager" : "evil";
  const chosenLabel = chosenAlignment === "evil" ? "Evil Being" : "Villager";
  await cdp.wait(gm, `(() => {const section=[...document.querySelectorAll('h3')].find(h=>h.textContent==='Late Traveller')?.closest('section'); const b=[...section?.querySelectorAll('button')??[]].find(b=>b.textContent.trim()===${JSON.stringify(chosenLabel)}); if(!b||b.disabled)return false;b.click();return true;})()`);
  await cdp.wait(gm, `(() => {const section=[...document.querySelectorAll('h3')].find(h=>h.textContent==='Late Traveller')?.closest('section'); return [...section?.querySelectorAll('button')??[]].some(b=>b.textContent.trim()===${JSON.stringify(chosenLabel)}&&b.getAttribute('aria-pressed')==='true');})()`);
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, `(() => {const section=[...document.querySelectorAll('h3')].find(h=>h.textContent==='Late Traveller')?.closest('section'); return [...section?.querySelectorAll('button')??[]].some(b=>b.textContent.trim()===${JSON.stringify(chosenLabel)}&&b.getAttribute('aria-pressed')==='true');})()`);
  await cdp.click(gm, "Confirm");
  await cdp.wait(travellerPhone, `document.body.innerText.includes(${JSON.stringify(chosenAlignment === "evil" ? "You are an Evil Being" : "You are a Villager")})`);
  await cdp.click(travellerPhone, "I understand");
  await cdp.wait(gm, "document.body.innerText.includes('Drag this Traveller between two players to seat them.')");
  await cdp.evaluate(gm, `(() => {
    const source = [...document.querySelectorAll('[draggable=true]')]
      .find(element => element.title?.startsWith('Late Traveller'));
    if (!source) throw new Error('Traveller placement source is missing');
    const dataTransfer = new DataTransfer();
    source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer }));
    window.travellerPlacementTransfer = dataTransfer;
  })()`);
  await cdp.wait(gm, "!!document.querySelector('[data-seat-insertion=\"2\"]')");
  await cdp.evaluate(gm, `(() => {
    const target = document.querySelector('[data-seat-insertion="2"]');
    const dataTransfer = window.travellerPlacementTransfer;
    target.dispatchEvent(new DragEvent('dragenter', { bubbles: true, dataTransfer }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, dataTransfer }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer }));
  })()`);
  let traveller;
  await cdp.wait(gm, `
    !document.querySelector('[draggable=true][title^="Late Traveller"]')
      && !document.querySelector('[aria-label^="Insert after seat"]')
  `);
  const travellerDeadline = Date.now() + 5000;
  do {
    const currentRoster = await query({ table: "players", filters: [["room_id", roomId]] });
    traveller = currentRoster.find(player => player.name === "Late Traveller");
    if (traveller?.traveller_state === "placed") break;
    await delay(100);
  } while (Date.now() < travellerDeadline);
  assert.equal(traveller?.traveller_state, "placed");
  assert.equal(traveller?.seat_position, 3);
  assert.equal(traveller?.traveller_role, "t07");
  assert.equal(traveller?.traveller_alignment, chosenAlignment);
  const travellerRoleNames = { t07: "Gangster" };
  await cdp.click(phones[1], "Hide Role");
  await cdp.wait(phones[1], `!!document.querySelector(${JSON.stringify(`button[aria-label="${travellerRoleNames[traveller.traveller_role]}"]`)})`);
  console.log("Late Traveller request, GM starting-alignment override and refresh, private matching reveal, public role and circle placement worked through the real LAN transport.");

  await cdp.wait(gm, "!!document.querySelector('button[aria-label=\"Monkey Tamer\"]')");
  await cdp.wait(gm, "!document.querySelector('[aria-busy=true]')");
  await cdp.evaluate(gm, "document.querySelector('button[aria-label=\"Monkey Tamer\"]').click()");
  await cdp.wait(phones[0], "!!document.querySelector('[data-testid=phone-action-map] button[aria-label=Wolf]')");
  assert.equal(await cdp.evaluate(gm, "!!document.querySelector('button[aria-label=Minimize]')"), true, "Scheduled actions retain the shared minimize control");
  await cdp.evaluate(phones[0], "document.querySelector('[data-testid=phone-action-map] button[aria-label=Wolf]').click()");
  await cdp.wait(phones[0], "[...document.querySelectorAll('button')].some(button => button.textContent.trim() === 'Confirm' && !button.disabled)");
  await cdp.click(phones[0], "Confirm");
  await cdp.wait(phones[0], "!!document.querySelector('[data-testid=monkey-revealed-card]')");
  await cdp.wait(gm, "!!document.querySelector('[data-testid=monkey-revealed-card]')");
  assert.ok(!(await cdp.evaluate(phones[1], "!!document.querySelector('[data-testid=monkey-revealed-card]')")), "Private reveal reached the wrong screen");
  assert.ok(await cdp.evaluate(gm, `(() => {
    const overlay = [...document.querySelectorAll('[data-modal-backdrop]')].at(-1);
    if (!overlay) return false;
    const { left, top, right, bottom } = overlay.getBoundingClientRect();
    const style = getComputedStyle(overlay);
    return Number(style.opacity) === 1 && style.backgroundColor.startsWith('rgb(')
      && left === 0 && top === 0 && right >= innerWidth && bottom >= innerHeight
      && document.elementFromPoint(1, 1) === overlay;
  })()`), "The shared GM reveal must cover the room with an opaque, interactive backdrop");
  assert.equal(await cdp.evaluate(phones[0], "[...document.querySelectorAll('button')].some(b=>['Close','Reopen'].includes(b.textContent.trim()))"), false);
  await cdp.click(gm, "Close");
  await cdp.wait(gm, "!document.querySelector('[data-testid=monkey-revealed-card]')");
  await cdp.wait(phones[0], "!document.querySelector('[data-testid=monkey-revealed-card]')");
  await cdp.evaluate(gm, "document.querySelector('button[aria-label=\"Monkey Tamer\"]').click()");
  await cdp.wait(gm, "!!document.querySelector('[data-testid=monkey-revealed-card]')");
  console.log("Monkey choice, private confirmation and GM-script-only close/reopen worked through the real LAN transport.");

  await delay(2500);
  const snapshots = await fetch(`${base}/api/lan/snapshots`).then(response => response.json());
  assert.ok((await cdp.evaluate(gm, readCheckpoint)).checkpoint);
  assert.ok(snapshots[`wotct_phone_${roomId}`]);
  await cdp.call("Page.reload", {}, phones[0]);
  await cdp.wait(phones[0], "!!document.querySelector('[data-testid=monkey-revealed-card]')");
  console.log("Host backups saved; phone refresh recovered its revealed card.");

  const port = lan.server.address().port;
  await lan.close();
  lan = createLanServer({ distDir: resolve(root, ".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: base });
  await new Promise(done => lan.server.listen(port, "127.0.0.1", done));
  await query({ table: "players", operation: "insert", values: { room_id: roomId, name: "Recovered connection", character: "v25", seat_position: 8 } });
  await cdp.wait(gm, "document.body.innerText.includes('Recovered connection')");
  await cdp.wait(phones[0], "!!document.querySelector('[data-testid=monkey-revealed-card]')");
  assert.equal(await cdp.evaluate(phones[0], "[...document.querySelectorAll('button')].some(b=>['Close','Reopen'].includes(b.textContent.trim()))"), false);
  console.log("Server restart recovered room data and the GM's missed roster update.");

  await cdp.click(gm, "Close");
  await cdp.wait(phones[0], "!document.querySelector('[data-testid=monkey-revealed-card]')");
  await cdp.click(gm, "End Night 1");
  await cdp.wait(phones[0], "document.body.innerText.includes('Day')");
  await cdp.wait(gm, "!!document.querySelector('button .lucide-play') && !document.querySelector('button .lucide-play').closest('button').disabled");
  await cdp.evaluate(gm, "document.querySelector('button .lucide-play').closest('button').click()");
  await cdp.wait(phones[0], "document.body.innerText.includes('04:59') || document.body.innerText.includes('04:58')");
  let updated;
  const timerSavedDeadline = Date.now() + 5000;
  do {
    updated = await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" });
    if (updated.timer_state?.status === "running") break;
    await delay(100);
  } while (Date.now() < timerSavedDeadline);
  assert.equal(updated.phase_state.phase, "day");
  assert.equal(updated.timer_state.version, 2);
  assert.equal(updated.timer_state.status, "running");
  assert.ok(Date.parse(updated.timer_state.deadlineAt) > Date.now());
  const runningRevision = updated.timer_state.revision;
  await delay(2200);
  updated = await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" });
  assert.equal(updated.timer_state.revision, runningRevision, "Local ticks must not write the room");
  console.log("Timer runs locally without room writes.");
  await lan.close();
  lan = createLanServer({ distDir: resolve(root, ".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: base });
  await new Promise(done => lan.server.listen(port, "127.0.0.1", done));
  updated = await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" });
  assert.equal(updated.timer_state.revision, runningRevision, "LAN restart must preserve the deadline");
  await cdp.wait(phones[0], "document.body.innerText.includes('04:5')");
  console.log("LAN restart preserved the running timer.");
  await cdp.call("Page.reload", {}, phones[0]);
  await cdp.wait(phones[0], "document.body.innerText.includes('04:5')");
  console.log("Phone refresh recovered running deadline.");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "document.body.innerText.includes('04:5')");
  console.log("GM refresh recovered running deadline.");
  updated = await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" });
  assert.equal(updated.timer_state.revision, runningRevision, "GM refresh must not reset the timer");
  await cdp.wait(gm, "!!document.querySelector('button .lucide-pause') && !document.querySelector('button .lucide-pause').closest('button').disabled");
  await cdp.evaluate(gm, "document.querySelector('button .lucide-pause').closest('button').click()");
  await cdp.wait(gm, "!!document.querySelector('button .lucide-play') && !document.querySelector('button .lucide-play').closest('button').disabled");
  updated = await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" });
  assert.equal(updated.timer_state.status, "paused");
  assert.ok(updated.timer_state.remainingMs > 0 && updated.timer_state.remainingMs < 300000);
  const pausedRevision = updated.timer_state.revision;
  await delay(1200);
  updated = await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" });
  assert.equal(updated.timer_state.revision, pausedRevision);
  console.log("Pause persisted without tick writes.");
  await cdp.call("Page.reload", {}, phones[0]);
  await cdp.wait(phones[0], "document.body.innerText.includes('04:5')");
  await cdp.evaluate(gm, "document.querySelector('button .lucide-play').closest('button').click()");
  await cdp.wait(gm, "!!document.querySelector('button .lucide-pause') && !document.querySelector('button .lucide-pause').closest('button').disabled");
  updated = await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" });
  assert.equal(updated.timer_state.status, "running");
  console.log("Resume persisted.");
  const cub = roster.find(player => assignments[player.id] === "m08");
  await cdp.evaluate(gm, `(() => {
    const rows = [...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')];
    const source = rows.find(row => row.textContent.includes('Late Traveller'));
    const target = rows.find(row => row.textContent.includes(${JSON.stringify(cub.name)}));
    const dataTransfer = new DataTransfer();
    source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer }));
  })()`);
  await cdp.wait(gm, `(${readCheckpoint}).then(saved => saved?.checkpoint?.state?.gameLogEvents.some(event =>
    event.action === 'kill' && event.source === 't07' && event.actor?.id === ${JSON.stringify(traveller.id)}
    && event.target?.id === ${JSON.stringify(cub.id)}))`);
  await cdp.click(gm, "Start Tribunal");
  await cdp.wait(phones[0], "document.body.innerText.includes('Tribunal')");
  updated = await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" });
  assert.equal(updated.phase_state.phase, "tribunal");
  assert.equal(updated.timer_state.phase, "tribunal");
  assert.equal(updated.timer_state.status, "paused");
  assert.equal(updated.timer_state.remainingMs, 180000);
  console.log("Tribunal phase and timer changed atomically.");
  console.log("Waiting for Tribunal GM timer control.");
  await cdp.wait(gm, "!!document.querySelector('button .lucide-play') && !document.querySelector('button .lucide-play').closest('button').disabled");
  console.log("Starting Tribunal timer.");
  await cdp.evaluate(gm, "document.querySelector('button .lucide-play').closest('button').click()");
  console.log("Waiting for Tribunal reset control.");
  await cdp.wait(gm, "!!document.querySelector('button[aria-label=\"Reset timer\"]:not(:disabled)')");
  console.log("Resetting Tribunal timer.");
  await cdp.evaluate(gm, "document.querySelector('button[aria-label=\"Reset timer\"]').click()");
  const resetDeadline = Date.now() + 5000;
  do {
    updated = await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" });
    if (updated.timer_state.status === "paused" && updated.timer_state.remainingMs === 180000) break;
    await delay(100);
  } while (Date.now() < resetDeadline);
  assert.equal(updated.timer_state.status, "paused");
  assert.equal(updated.timer_state.remainingMs, 180000);
  await cdp.wait(gm, "[...document.querySelectorAll('p')].some(p => p.textContent.includes('Votes needed for execution:') && p.textContent.includes('5'))");
  await cdp.evaluate(gm, `(() => {
    const row = [...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')]
      .find(element => element.textContent?.includes('Monkey'));
    if (!row) throw new Error('Monkey GM row is missing');
    row.click();
  })()`);
  await cdp.contextAction(gm, "execute");
  const monkeyId = roster.find(player => player.name === "Monkey").id;
  const redX = `(${readCheckpoint}).then(saved => saved?.checkpoint?.state?.playerStatuses?.[${JSON.stringify(monkeyId)}] === 'dead')`;
  await cdp.wait(gm, redX);
  const writesBefore = rosterWrites;
  blockedRosterWrites = 2;
  await cdp.click(gm, "Next Night");
  await cdp.wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.ok(await cdp.evaluate(gm, redX), "The uncommitted transition replaced the executed player's permanent death");
  assert.equal((await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" })).phase_state.phase, "tribunal");
  await cdp.evaluate(gm, `(() => {
    const next = [...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Next Night');
    next.click();
    next.click();
  })()`);
  await cdp.wait(phones[0], "document.body.innerText.includes('Night 2')");
  assert.equal(rosterWrites - writesBefore, 3, "Expected two failed attempts with one command id and one successful retry click");
  const deathDeadline = Date.now() + 5000;
  let deadMonkey;
  do {
    deadMonkey = (await query({ table: "players", filters: [["id", monkeyId]], cardinality: "single" }));
    if (deadMonkey?.is_alive === false) break;
    await delay(100);
  } while (Date.now() < deathDeadline);
  assert.equal(deadMonkey.is_alive, false);
  await cdp.call("Page.reload", {}, phones[0]);
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(phones[0], "document.body.innerText.includes('Night 2') && !!document.querySelector('button .lucide-x')");
  await cdp.wait(gm, "document.body.innerText.includes('Night 2')");
  await cdp.wait(gm, "document.querySelectorAll('[data-phone-mode=werewolf-hunt]').length === 2");
  console.log("Voting threshold, Tribunal execution, permanent death and refreshed Night 2 state worked offline.");
  await cdp.click(gm, "End Night 2");
  await cdp.wait(gm, "document.body.innerText.toLowerCase().includes('day 2')");
  await cdp.wait(phones[1], "document.body.innerText.includes('Day 2')");
  const assassinId = roster[6].id;
  const targetId = roster[4].id;
  const approval = await fetch(`${base}/api/lan/rpc`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "submit_room_player_action", args: { p_room_id: roomId, p_request: {
      id: "browser-approval", kind: "v10-assassinate", actorPlayerId: assassinId, targetPlayerId: targetId,
    } } }),
  }).then(response => response.json());
  assert.equal(approval.error, null);
  blockedApprovalWrites = 2;
  await cdp.click(gm, "Accept");
  await cdp.wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.equal(blockedApprovalWrites, 0);
  const failedApproval = await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" });
  assert.equal(failedApproval.player_action_state.requests[0].id, "browser-approval");
  assert.equal(failedApproval.player_action_state.powerUses.v10?.[assassinId] ?? 0, 0);
  await cdp.click(gm, "Accept");
  const approved = `(${readCheckpoint}).then(saved => saved?.playerActionState?.powerUses?.v10?.[${JSON.stringify(assassinId)}] === 1
    && saved.checkpoint.state.playerStatuses[${JSON.stringify(targetId)}] === 'dead-this-night')`;
  await cdp.wait(gm, approved);
  const actionReceipt = (await cdp.evaluate(gm, readCheckpoint)).checkpoint.state.gameplay.actions.find(action => action.requestId === "browser-approval");
  assert.equal(actionReceipt.power.playerId, assassinId);
  assert.equal(actionReceipt.power.provenance, "original");
  const recordedAttack = (await cdp.evaluate(gm, readCheckpoint)).checkpoint.state.gameplay.attacks.events.find(event => event.id === actionReceipt.id);
  assert.equal(recordedAttack.source.powerId, actionReceipt.power.id, 'Attack and receipt disagree about the original power identity');
  assert.deepEqual(actionReceipt.selectedTargetIds, [targetId]);
  assert.deepEqual(actionReceipt.resolvedTargetIds, [targetId]);
  assert.equal(actionReceipt.use.after, 1);
  assert.ok(actionReceipt.logIds.length > 0);
  const attackCommands = approvalCommands.filter(command => command.checkpoint.state.gameplay.actions.some(action => action.id === actionReceipt.id));
  assert.equal(attackCommands.length, 3);
  assert.deepEqual(attackCommands[1], attackCommands[0]);
  assert.deepEqual(attackCommands[2], attackCommands[0]);
  const durableLogs = (await cdp.evaluate(gm, readCheckpoint)).checkpoint.state.gameLogEvents.filter(event => event.actionId === actionReceipt.id);
  assert.deepEqual(durableLogs.map(event => event.id), actionReceipt.logIds);
  assert.equal(durableLogs.filter(event => event.action === "kill").length, 1);
  const allAttackLogs = (await cdp.evaluate(gm, readCheckpoint)).checkpoint.state.gameLogEvents.filter(event =>
    event.action === "kill" && event.actor?.id === assassinId && event.target?.id === targetId);
  assert.equal(allAttackLogs.length, 1, "The old state-diff observer duplicated the migrated attack log");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "document.body.innerText.toLowerCase().includes('day 2')");
  const recoveredAction = (await cdp.evaluate(gm, readCheckpoint)).checkpoint.state.gameplay.actions.find(action => action.id === actionReceipt.id);
  assert.deepEqual(recoveredAction, actionReceipt);
  console.log("Interrupted approval preserved the request and charge. Retrying saved the charge and effect together.");
  console.log("The Paranoid action, power, target, result and linked log identities survived retry and GM refresh.");
  const openTargetStatus = async () => {
    await cdp.evaluate(gm, `(() => {
      const row = [...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')]
        .find(element => element.textContent?.includes(${JSON.stringify(roster[4].name)}));
      if (!row) throw new Error('Attack target row missing');
      row.click();
    })()`);
  };
  await openTargetStatus();
  await cdp.contextAction(gm, "manual-kill::manual");
  await cdp.wait(gm, `(${readCheckpoint}).then(saved => saved.checkpoint.state.gameplay.attacks.events.some(event =>
    event.kind === 'attack' && event.targetId === ${JSON.stringify(targetId)} && event.source.label === 'manual'))`);
  await openTargetStatus();
  await cdp.contextAction(gm, "manual-permanent::manual");
  await cdp.wait(gm, `(${readCheckpoint}).then(saved => saved.checkpoint.state.permanentlyDead.includes(${JSON.stringify(targetId)}))`);
  assert.equal((await query({ table: "players", filters: [["id", targetId]], cardinality: "single" })).is_alive, false);
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "document.body.innerText.toLowerCase().includes('day 2')");
  await openTargetStatus();
  await cdp.contextAction(gm, `revert:${actionReceipt.id}`);
  await cdp.wait(gm, `(${readCheckpoint}).then(saved => saved.checkpoint.state.paranoidCharges === 0
    && saved.checkpoint.state.gameplay.attacks.events.find(event => event.id === ${JSON.stringify(actionReceipt.id)})?.reverted)`);
  const corrected = (await cdp.evaluate(gm, readCheckpoint)).checkpoint.state;
  assert.equal(corrected.playerStatuses[targetId], 'dead', 'Reverting Paranoid erased the independent finalized manual attack');
  assert.equal(corrected.gameLogEvents.some(event => event.actionId === actionReceipt.id), false);
  await cdp.call('Page.reload', {}, gm);
  await cdp.wait(gm, "document.body.innerText.toLowerCase().includes('day 2')");
  assert.equal((await cdp.evaluate(gm, readCheckpoint)).checkpoint.state.paranoidCharges, 0);
  console.log('Finalized source-specific correction refunded only Paranoid, removed its logs and retained the independent permanent death after refresh.');
  const manualAttack = (await cdp.evaluate(gm, readCheckpoint)).checkpoint.state.gameplay.attacks.events.find(event =>
    event.kind === 'attack' && event.targetId === targetId && event.source.label === 'manual');
  await openTargetStatus();
  await cdp.contextAction(gm, `revert:${manualAttack.id}`);
  await cdp.wait(gm, `(${readCheckpoint}).then(saved => saved.checkpoint.state.gameplay.attacks.events.find(a=>a.id===${JSON.stringify(manualAttack.id)})?.reverted)`);
  assert.equal((await cdp.evaluate(gm, readCheckpoint)).checkpoint.state.permanentlyDead.includes(targetId), true,
    "Reverting Manual Kill erased the separate Perma-Kill cause");
  const permanentAttack = (await cdp.evaluate(gm, readCheckpoint)).checkpoint.state.gameplay.attacks.events.find(event =>
    event.kind === 'attack' && event.attackKind === 'permanent' && event.targetId === targetId && !event.reverted);
  await openTargetStatus();
  await cdp.contextAction(gm, `revert:${permanentAttack.id}`);
  await cdp.wait(gm, `(${readCheckpoint}).then(saved => saved.checkpoint.state.playerStatuses[${JSON.stringify(targetId)}] === 'alive'
    && !saved.checkpoint.state.permanentlyDead.includes(${JSON.stringify(targetId)}))`);
  assert.equal((await query({ table: "players", filters: [["id", targetId]], cardinality: "single" })).is_alive, true);
  await cdp.call('Page.reload', {}, gm);
  await cdp.wait(gm, "document.body.innerText.toLowerCase().includes('day 2')");
  const finalCorrection = (await cdp.evaluate(gm, readCheckpoint)).checkpoint.state;
  assert.equal(finalCorrection.gameLogEvents.some(event => event.actionId === manualAttack.id), false);
  assert.equal(finalCorrection.gameLogEvents.some(event => event.action === 'resurrect' && event.target?.id === targetId), false);
  console.log('Correcting the remaining death restored the roster atomically, removed erroneous logs without a resurrection row and survived refresh.');
  await cdp.evaluate(gm, "document.querySelector('button[aria-label=\"End Game Manually\"]').click()");
  await cdp.click(gm, "Village Victory");
  await cdp.click(gm, "Yes, end it");
  await cdp.wait(phones[0], "document.body.innerText.includes('Victory!')");
  // The Wolf hid their role to inspect the public Traveller. Personal outcomes
  // stay private until the player completes the same deliberate reveal hold.
  const wolf = phones[1];
  await cdp.call("Page.bringToFront", {}, wolf);
  await cdp.wait(wolf, "!!document.querySelector('[data-hold-reveal]')");
  const stillPrivate = "!!document.querySelector('[data-hidden-player-circle]') && !document.body.innerText.includes('Defeat') && !document.body.innerText.includes('Victory!')";
  assert.equal(await cdp.evaluate(wolf, stillPrivate), true);
  await cdp.evaluate(wolf, "document.querySelector('[data-hold-reveal]').focus()");
  const enter = type => cdp.call("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }, wolf);
  await enter("keyDown");
  await delay(150);
  await enter("keyUp");
  await delay(650);
  assert.equal(await cdp.evaluate(wolf, stillPrivate), true);
  await enter("keyDown");
  await delay(700);
  await cdp.wait(wolf, "document.body.innerText.includes('Defeat')");
  await enter("keyUp");
  await cdp.wait(wolf, "document.body.innerText.includes('Defeat')");
  // Both phones have presented their outcomes. Check the durable result separately.
  let finishedRoom;
  const savedDeadline = Date.now() + 5000;
  do {
    finishedRoom = await query({ table: "rooms", filters: [["id", roomId]], cardinality: "single" });
    if (finishedRoom.status === "finished") break;
    await delay(100);
  } while (Date.now() < savedDeadline);
  assert.equal(finishedRoom.status, "finished");
  assert.equal((await cdp.evaluate(gm, readCheckpoint)).checkpoint.state.gameLogEvents.at(-1).action, "game_over");
  console.log("Phase changes, running timers, saved game over and player-specific outcomes worked offline.");
  assert.deepEqual(errors, [], `Browser exceptions: ${errors.join("\n")}`);
  assert.deepEqual(externalRequests, [], `External requests attempted: ${externalRequests.join("\n")}`);
  console.log("PASS: no browser exceptions or external HTTP requests while cloud/internet requests were blocked.");
} finally {
  await closeBrowser(cdp, browser);
  if (lan) await lan.close();
  await removeBrowserRunDirectory(temporary, "wotct-lan-browser-");
}
