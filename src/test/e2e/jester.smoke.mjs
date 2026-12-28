// Actions use ordinary rendered controls; the fixture only fixes initial role assignments.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment, stopLocalHostedApp } from "./helpers/localSupabase.mjs";

const hosted = process.argv.includes("--hosted");
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-jester-"));
const captures = resolve(".build/verification/jester", hosted ? "hosted" : "lan");
const errors = [], externalRequests = [], commandTrace = [], warnings = [];
let lan, environment, vite, browser, cdp, base, gm, roomId;
try {
  if (hosted) {
    environment = localHostedEnvironment(resolve("."), 4212); base = environment.base;
    vite = await environment.start(resolve(".build/jester-hosted-app"));
  } else {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests, allowedOrigins: hosted ? [environment.api] : [],
    interceptRequest: message => {
      const request = message.params.request;
      if (request.method === "POST" && /\/rpc\/commit_gm_checkpoint$|\/api\/lan\/rpc$/.test(request.url)) {
        const body = JSON.parse(request.postData ?? "{}");
        const command = hosted ? body.p_command : body.args?.p_command;
        if (command) commandTrace.push({ revision: command.expectedRevision,
          marks: Object.values(command.checkpoint?.state?.playerEffects ?? {}).filter(e => e.includes("vote_jester")).length });
      }
      return false;
    },
  }));
  cdp.socket.addEventListener("message", ({ data }) => {
    const { method, params } = JSON.parse(data);
    if (method === "Runtime.consoleAPICalled" && params.type === "warning") warnings.push(params.args.map(a => a.value ?? a.description));
  });
  gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','default')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('.game-mode-selector')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const rpc = async (name, args) => {
    if (hosted) return environment.rest(`rpc/${name}`, { method: "POST", body: JSON.stringify(args) });
    return cdp.evaluate(gm, `fetch('/api/lan/rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify({ name, args })})}).then(r=>r.json()).then(r=>{if(r.error)throw Error(r.error.message);return r.data})`);
  };
  const read = () => rpc("read_gm_checkpoint", { p_room_id: roomId });
  async function saved(predicate) {
    for (let attempt = 0; attempt < 100; attempt++) {
      const current = await read(); if (current.checkpoint && predicate(current.checkpoint.state)) return current;
      await delay(100);
    }
    const snapshot = await read();
    await mkdir(captures, { recursive: true });
    await writeFile(resolve(captures, "failure-fixture.json"), JSON.stringify(snapshot.checkpoint?.state, null, 2));
    assert.fail("Expected state did not become durable");
  }
  const roles = { Jester: "m09", Wolf: "e01", Witch: "e02", Shaman: "e03", Fortune: "e04", Voter: "v02", Accuser: "v14", Other: "v11" };
  const values = Object.keys(roles).map((name, seat_position) => ({ room_id: roomId, name, seat_position,
    is_traveller: false, traveller_state: null, traveller_role: null, traveller_alignment: null, character: null }));
  const players = hosted ? await environment.rest("players", { method: "POST", body: JSON.stringify(values) })
    : await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify({ table: "players", operation: "insert", values })})}).then(r=>r.json()).then(r=>r.data)`);
  const id = name => players.find(player => player.name === name).id;
  await cdp.click(gm, "Confirm & Assign Roles");
  const initial = await saved(state => state.rolesAssigned);
  initial.checkpoint.state.roleAssignments = Object.fromEntries(players.map(player => [player.id, roles[player.name]]));
  assert.equal((await rpc("commit_gm_checkpoint", { p_room_id: roomId, p_command: { id: "jester-fixture", expectedRevision: initial.revision, checkpoint: initial.checkpoint } })).status, "saved");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "(() => {if(document.body.innerText.includes('End Night 1'))return true;const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Send Roles to Players');if(b&&!b.disabled&&!document.querySelector('[aria-busy=true]'))b.click();return false})()");
  const phone = await cdp.page(`${base}/play/${id("Jester")}`);
  await cdp.click(phone, "Hide Role");
  await cdp.wait(phone, "!!document.querySelector('[data-hold-reveal]')");
  const gm2 = await cdp.page(`${base}/gm/${roomId}`, gm);
  await mkdir(captures, { recursive: true });
  const capture = async (name, screen = gm) => {
    await cdp.call("Page.bringToFront", {}, screen);
    await cdp.wait(screen, "[...document.querySelectorAll('[role=dialog][data-state=open]')].every(dialog=>getComputedStyle(dialog).opacity==='1')");
    const { data } = await cdp.call("Page.captureScreenshot", { format: "png" }, screen);
    await writeFile(resolve(captures, `${name}.png`), Buffer.from(data, "base64"));
  };
  const button = mode => `document.querySelector('button[data-phone-mode="${mode}"]')`;
  const open = async mode => {
    await cdp.call("Page.bringToFront", {}, gm);
    await cdp.wait(gm, `(() => {const b=${button(mode)};if(!b || b.disabled || document.querySelector('[aria-busy=true]'))return false;b.click();return true})()`);
    await cdp.wait(gm, "!!document.querySelector('[role=dialog]')");
  };
  const choose = async (screen, name) => {
    await cdp.call("Page.bringToFront", {}, screen);
    const selector = `[data-testid=phone-action-map] button[aria-label="${name}"]`;
    await cdp.wait(screen, `(() => {const b=document.querySelector(${JSON.stringify(selector)});if(!b||b.disabled)return false;if(b.getAttribute('aria-pressed')==='true')return true;b.click();return false})()`);
  };
  const close = async screen => {
    await cdp.call("Page.bringToFront", {}, screen);
    await cdp.wait(screen, "(() => {const dialog=document.querySelector('[role=dialog][data-state=open]');if(!dialog)return true;const b=dialog.querySelector('button[aria-label=Close]');if(b&&!document.querySelector('[aria-busy=true]'))b.click();return false})()");
  };
  const row = async name => {
    await cdp.call("Page.bringToFront", {}, gm);
    await cdp.wait(gm, `(() => {const b=document.querySelector('button[data-status-trigger][aria-label^="GM actions"][aria-label$=" ${name}"]');if(!b||document.querySelector('[aria-busy=true]'))return false;if(b.dataset.state==='open')return true;b.scrollIntoView({block:'center'});b.click();return false})()`);
  };
  const settleNight = async (number, beforeTribunal = async () => {}) => {
    await cdp.call("Page.bringToFront", {}, gm);
    await cdp.wait(gm, `(() => {if(document.body.innerText.includes('Start Tribunal'))return true;const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='End Night ${number}');if(b&&!b.disabled&&!document.querySelector('[aria-busy=true]'))b.click();return false})()`);
    await saved(state => state.gameCyclePhase === "day");
    assert.equal(Object.values((await read()).checkpoint.state.playerEffects).some(e => e.includes("vote_jester")), false, "Dawn clears every previous day's Jester mark");
    await beforeTribunal();
    await cdp.click(gm, "Start Tribunal");
    await saved(state => state.dayPhase === "tribunal");
  };
  const toggleMark = async name => {
    await row(name);
    // A closing popover remains mounted for its exit animation. Activate only
    // the current open popover, never an old target's exiting copy of this ID.
    await cdp.wait(gm, "(()=>{const b=document.querySelector('[data-state=open] [data-context-action=vote_jester]');if(!b||b.disabled||document.querySelector('[aria-busy=true]'))return false;b.click();return true})()");
  };
  const mark = async name => {
    // A stale GM preflight may require the ordinary deliberate retry; never
    // toggle again after the authoritative mark is already present.
    for (let attempt = 0; attempt < 3; attempt++) {
      if ((await read()).checkpoint.state.playerEffects[id(name)]?.includes("vote_jester")) break;
      await toggleMark(name);
      await delay(300);
    }
    await saved(state => state.playerEffects[id(name)]?.includes("vote_jester"));
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);
  };
  const executeJester = async () => {
    for (let retry = 0; retry < 10; retry++) {
      if ((await read()).checkpoint.state.permanentlyDead.includes(id("Jester"))) break;
      await row("Jester"); await cdp.contextAction(gm, "execute");
      await delay(150);
    }
    await saved(state => state.permanentlyDead.includes(id("Jester")));
    assert.equal(await cdp.evaluate(gm, "!!document.querySelector('[data-game-modal]')"), false, "Execution never opens a voter modal");
  };
  assert.equal(await cdp.evaluate(gm, `!!${button("jester-assassination")}`), false);
  await settleNight(1, async () => {
    await mark("Voter"); await mark("Accuser");
    await cdp.call("Page.reload", {}, gm);
    await cdp.wait(gm, "document.querySelectorAll('[data-status-icon=vote_jester]').length===4");
  });
  await mark("Voter");
  await toggleMark("Voter");
  await saved(state => !state.playerEffects[id("Voter")]?.includes("vote_jester"));
  await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);
  await mark("Voter");
  // The physical Accuser is eligible even without voting; the owner uses the same mark.
  await mark("Accuser");
  await executeJester();
  const registered = await saved(state => state.playerEffects[id("Accuser")]?.includes("vote_jester"));
  if (!hosted) {
    const port = Number(new URL(base).port);
    await lan.close();
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(port, "127.0.0.1", done));
    await cdp.call("Page.reload", {}, gm);
    await cdp.wait(gm, "document.querySelectorAll('[data-status-icon=vote_jester]').length===4");
    assert.deepEqual((await read()).checkpoint.state.jesterExecutions, registered.checkpoint.state.jesterExecutions);
  }
  await cdp.wait(gm, "document.querySelectorAll('[data-status-icon=vote_jester]').length===4");
  await cdp.wait(gm2, "document.querySelectorAll('[data-status-icon=vote_jester]').length===4");
  await capture("gm-indicators");
  assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-status-icon=vote_jester]')"), false);
  const shared = await cdp.page(`${base}/display/${roomId}`);
  await cdp.wait(shared, "document.body.innerText.includes('Jester')");
  assert.equal(await cdp.evaluate(shared, "!!document.querySelector('[data-status-icon=vote_jester]')"), false);
  await cdp.click(gm, "Next Night");
  await saved(state => state.nightNumber === 2 && state.gameCyclePhase === "night");
  await open("jester-assassination");
  await cdp.wait(phone, "!!document.querySelector('[data-testid=phone-action-map]')");
  assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[role=dialog]') && !document.querySelector('[data-character-card]')"), true);
  await capture("hidden-ghost-phone", phone);
  assert.equal(await cdp.evaluate(phone, "[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Ignore')"), false);
  const selectableNames = await cdp.evaluate(phone, "[...document.querySelectorAll('[data-testid=phone-action-map] button:not(:disabled)')].map(b=>b.getAttribute('aria-label')).sort()");
  assert.deepEqual(selectableNames, ["Accuser", "Voter"]);
  await cdp.call("Page.reload", {}, phone);
  await cdp.wait(phone, "!!document.querySelector('[data-testid=phone-action-map]')");
  await cdp.wait(gm2, "!!document.querySelector('[data-testid=phone-action-map]')");
  // Independent minimization leaves the authorized phone action usable.
  await cdp.evaluate(gm, "document.querySelector('button[aria-label=Minimize]')?.click()");
  await choose(phone, "Voter"); await choose(gm2, "Voter");
  await Promise.all([phone, gm2].map(screen => cdp.evaluate(screen, "[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Confirm'&&!b.disabled)?.click()")));
  const healthy = await saved(state => state.jesterExecutions[0]?.resolution);
  await cdp.wait(phone, "!!document.querySelector('[data-hold-reveal]') && !document.querySelector('[data-character-card]')");
  assert.equal(healthy.checkpoint.state.jesterExecutions[0].resolution.actualId, id("Voter"));
  assert.equal(healthy.checkpoint.state.gameplay.attacks.events.filter(e => e.kind === "attack" && e.source.mechanicalRole === "m09" && !e.reverted).length, 1);
  assert.equal(healthy.checkpoint.state.playerEffects[id("Accuser")]?.includes("vote_jester"), true, "Resolution preserves tracking marks");
  await cdp.evaluate(gm, "window.beforeJesterRefresh=true");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "!window.beforeJesterRefresh && document.body.innerText.includes('End Night 2') && !document.querySelector('[aria-busy=true]')");
  await close(gm);
  assert.equal(await cdp.evaluate(gm, "!!document.querySelector('[data-status-icon=vote_jester]')"), true, "Marks remain until the next day");
  await row("Other"); await cdp.revealContextAction(gm, `drag:role-m09:${id("Jester")}`);
  await capture("manual-ghost-kill-source");
  await cdp.contextAction(gm, `drag:role-m09:${id("Jester")}`);
  // Concurrent completion can require the ordinary GM retry after stale-session recovery.
  for (let retry = 0; retry < 10; retry++) {
    if ((await read()).checkpoint.state.killSources[id("Other")] === "m09") break;
    await delay(150);
    await cdp.evaluate(gm, `(() => {if(!document.querySelector('[aria-busy=true]'))[...document.querySelectorAll('[data-context-action]')].find(b=>b.dataset.contextAction===${JSON.stringify(`drag:role-m09:${id("Jester")}`)})?.click()})()`);
  }
  const manual = await saved(state => state.killSources[id("Other")] === "m09");
  const manualAttack = manual.checkpoint.state.gameplay.attacks.events.find(e => e.kind === "attack" && e.targetId === id("Other") && !e.reverted);
  await row("Other"); await cdp.contextAction(gm, `revert:${manualAttack.id}`);
  await saved(state => state.playerStatuses[id("Other")] === "alive");
  // A legitimate return after resolution retains the earlier assassination.
  await row("Jester"); await cdp.contextAction(gm, "manual-resurrect::manual");
  await saved(state => !state.permanentlyDead.includes(id("Jester")) && state.playerStatuses[id("Voter")] === "dead-this-night");
  await open("evil-witch-poison"); await choose(gm, "Jester"); await cdp.click(gm, "Confirm"); await close(gm);
  await saved(state => Object.values(state.poisonTargetsBySource).includes(id("Jester")));
  await settleNight(2);
  await executeJester();
  // The old marks must not qualify anyone for a later execution.
  assert.equal(Object.values((await read()).checkpoint.state.playerEffects).some(e => e.includes("vote_jester")), false);
  await mark("Other");
  await cdp.click(gm, "Next Night");
  await saved(state => state.nightNumber === 3);
  await open("jester-assassination");
  await cdp.wait(gm2, "!!document.querySelector('[data-testid=phone-action-map]')");
  await cdp.call("Network.enable", {}, phone);
  await cdp.call("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, phone);
  await delay(200);
  await cdp.call("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, phone);
  await choose(phone, "Other"); await cdp.click(phone, "Confirm");
  const poisoned = await saved(state => state.jesterExecutions[1]?.resolution);
  const resolution = poisoned.checkpoint.state.jesterExecutions[1].resolution;
  assert.notEqual(resolution.actualId, id("Other")); assert.notEqual(resolution.actualId, id("Jester"));
  assert.equal(poisoned.checkpoint.state.gameplay.attacks.events.filter(e => e.kind === "attack" && e.source.mechanicalRole === "m09" && !e.reverted).length, 1);
  await cdp.wait(gm, "!!document.querySelector('[data-resolved-victims]')");
  await capture("poisoned-gm-result");
  assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-resolved-victims]')"), false);
  await cdp.call("Page.reload", {}, gm); await delay(250);
  assert.deepEqual((await read()).checkpoint.state.jesterExecutions[1].resolution, resolution);
  await close(gm);
  await settleNight(3);
  assert.equal((await read()).checkpoint.state.jesterExecutions[1].resolution.actualId, resolution.actualId);
  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  console.log(`Jester ${hosted ? "hosted" : "LAN"} browser workflow passed: execution, manual voters, Accuser, private indicators, Ghost phone recovery, simultaneous GM resolution, manual source/correction, return, repeat execution and stable poisoned substitution.`);
} catch (error) {
  if (cdp && gm) {
    const { data } = await cdp.call("Page.captureScreenshot", { format: "png" }, gm);
    await mkdir(captures, { recursive: true });
    await writeFile(resolve(captures, "failure.png"), Buffer.from(data, "base64"));
  }
  throw error;
} finally {
  await mkdir(captures, { recursive: true });
  await writeFile(resolve(captures, "commands.json"), JSON.stringify({ commandTrace, warnings }, null, 2));
  await closeBrowser(cdp, browser); await lan?.close();
  if (hosted && roomId) await environment.rest(`rooms?id=eq.${roomId}`, { method: "DELETE" });
  await stopLocalHostedApp(vite);
  await removeBrowserRunDirectory(temporary, "wotct-jester-");
}
