// Real Chromium privacy/hold regression against prepared offline LAN or disposable local Supabase.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { build, preview } from "vite";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment } from "./helpers/localSupabase.mjs";

const hosted = process.argv.includes("--hosted");
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-hidden-screen-"));
const errors = [], externalRequests = [], phoneCommands = [];
let lan, vite, browser, cdp, base, environment, roomId;
try {
  if (hosted) {
    environment = localHostedEnvironment(resolve("."), 4197);
    base = environment.base;
    const status = JSON.parse(execFileSync(process.execPath, ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json', ...(process.env.LOCAL_SUPABASE_WORKDIR ? ['--workdir', process.env.LOCAL_SUPABASE_WORKDIR] : [])], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
    process.env.VITE_SUPABASE_URL = environment.api;
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = status.ANON_KEY || status.PUBLISHABLE_KEY;
    process.env.VITE_PUBLIC_APP_URL = base;
    await build({ configFile: 'config/vite.config.ts', build: { outDir: resolve('.build/privacy-hosted-app') }, logLevel: 'error' });
    vite = await preview({ configFile: 'config/vite.config.ts', build: { outDir: resolve('.build/privacy-hosted-app') }, preview: { host: '127.0.0.1', port: 4197, strictPort: true } });
  } else {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base,
    allowedOrigins: hosted ? [environment.api] : [], errors, externalRequests }));
  cdp.socket.addEventListener("message", ({ data }) => {
    const m = JSON.parse(data);
    if (m.method !== "Network.webSocketFrameSent") return;
    try {
      const frame = JSON.parse(m.params.response.payloadData);
      const event = Array.isArray(frame) ? frame[3] : frame.event;
      const payload = Array.isArray(frame) ? frame[4] : frame.payload;
      if (event === "broadcast" && payload?.event === "request" && payload.payload?.type !== "sync") phoneCommands.push(payload);
    } catch { /* Heartbeats are not gameplay commands. */ }
  });
  const gm = await cdp.page(base);
  await cdp.call("Network.enable", {}, gm);
  cdp.socket.addEventListener("message", ({ data }) => { const m = JSON.parse(data); if (m.method === "Network.responseReceived" && m.params.response.status >= 400) console.log("HTTP", m.params.response.status, new URL(m.params.response.url).pathname); });
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=beginner]')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  // Fixture roster only. Assignment, opening, resolution and correction use actual GM controls.
  const longName = "W".repeat(20);
  const roles = { [longName]: "e02", Wolf: "e01", Spy: "f02", Other: "v02", Monkey: "v26", Investigator: "v29", Washer: "v20", Little: "v01" };
  const values = Object.keys(roles).map((name, seat_position) => ({ room_id: roomId, name, seat_position }));
  let players;
  if (hosted) players = await environment.rest("players", { method: "POST", body: JSON.stringify(values) });
  else players = await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',operation:'insert',values:${JSON.stringify(values)}})}).then(r=>r.json()).then(r=>r.data)`);
  const ids = Object.fromEntries(players.map(p => [p.name, p.id]));
  const read = hosted ? null : readLanCheckpoint(roomId);
  const state = async () => hosted
    ? (await environment.rest("rpc/read_gm_checkpoint", { method: "POST", body: JSON.stringify({ p_room_id: roomId }) })).checkpoint.state
    : cdp.evaluate(gm, `(${read}).then(r=>r.checkpoint.state)`);
  async function saved(predicate) {
    for (let i = 0; i < 150; i++) { const s = await state(); if (predicate(s)) return s; await delay(100); }
    throw Error("Checkpoint condition timed out");
  }
  const row = name => `[...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.querySelector('span.font-body.text-sm.flex-1')?.textContent.trim().startsWith('${name}'))`;
  await cdp.wait(gm, `!!(${row(longName)}) || document.body.innerText.includes('8 players')`);
  await cdp.click(gm, "Confirm & Assign Roles");
  await cdp.wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  for (const [name, role] of Object.entries(roles)) {
    await cdp.evaluate(gm, `(${row(name)}).querySelector('[role=combobox]').click()`);
    await cdp.wait(gm, `!![...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${role}.'))`);
    await cdp.evaluate(gm, `[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${role}.')).click()`);
    await delay(250);
  }
  await cdp.click(gm, "Send Roles to Players");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1') && !document.querySelector('[aria-busy=true]')");
  await cdp.click(gm, "End Night 1"); await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 2') && !document.querySelector('[aria-busy=true]')");
  const phone = await cdp.page(`${base}/play/${ids[longName]}`);
  const spy = await cdp.page(`${base}/play/${ids.Spy}`);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, spy);
  await cdp.call("Network.enable", {}, phone); await cdp.call("Network.enable", {}, spy);
  const hidden = page => cdp.wait(page, "!!document.querySelector('[data-hold-reveal]')");
  const hide = async page => { await cdp.click(page, "Hide Role"); await hidden(page); };
  const reload = async page => {
    await cdp.evaluate(page, "window.beforeReload=true"); await cdp.call("Page.reload", {}, page);
    await cdp.wait(page, "!window.beforeReload && !!document.querySelector('[data-hold-reveal]')");
  };
  const safe = async page => {
    assert.equal(await cdp.evaluate(page, `!!document.querySelector('[data-hold-reveal]') && !document.querySelector('[role=dialog],[data-game-body],img[alt="Evil Witch"],img[alt="Spy"]')`), true, "private content leaked into hidden screen");
  };
  const point = async page => {
    await cdp.call("Page.bringToFront", {}, page);
    await cdp.evaluate(page, "document.fonts.ready"); await delay(650);
    await cdp.evaluate(page, "document.querySelector('[data-hold-reveal]').scrollIntoView({block:'center',behavior:'instant'})"); await delay(100);
    const p = await cdp.evaluate(page, "(()=>{const r=document.querySelector('[data-hold-reveal]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
    assert.equal(await cdp.evaluate(page, `!!document.elementFromPoint(${p.x},${p.y})?.closest('[data-hold-reveal]')`), true, JSON.stringify(await cdp.evaluate(page, `({width:innerWidth,height:innerHeight,body:document.body.style.cssText,scrollY,element:document.elementFromPoint(${p.x},${p.y})?.outerHTML.slice(0,250)})`)));
    return p;
  };
  async function press(page, touch = false) {
    const p = await point(page);

    if (touch) await cdp.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...p, id: 1 }] }, page);
    else { await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...p }, page); await cdp.call("Input.dispatchMouseEvent", { type: "mousePressed", ...p, button: "left", buttons: 1, clickCount: 1 }, page); }
    return p;
  }
  async function release(page, p, touch = false) {
    await cdp.call(touch ? "Input.dispatchTouchEvent" : "Input.dispatchMouseEvent", touch
      ? { type: "touchEnd", touchPoints: [] } : { type: "mouseReleased", ...p, button: "left", buttons: 0, clickCount: 1 }, page);
  }
  async function reveal(page, touch = false) {
    const p = await press(page, touch); await delay(650); await release(page, p, touch);
    await cdp.wait(page, "!document.querySelector('[data-hold-reveal]')", 3000);
  }
  const close = async () => {
    await cdp.wait(gm, "!document.querySelector('[aria-busy=true]') && !!document.querySelector('[role=dialog] button[aria-label=Close]:not(:disabled)')");
    await cdp.evaluate(gm, "document.querySelector('[role=dialog] button[aria-label=Close]')?.click()");
    await cdp.wait(gm, "!document.querySelector('[role=dialog]') && !document.querySelector('[aria-busy=true]')");
  };
  const open = async mode => {
    await cdp.wait(gm, `!!document.querySelector('[data-phone-mode="${mode}"]') && !document.querySelector('[aria-busy=true]')`);
    await cdp.evaluate(gm, `document.querySelector('[data-phone-mode="${mode}"]').click()`);
    await cdp.wait(gm, "!!document.querySelector('[role=dialog]')");
  };
  console.log("Setup complete; checking gestures");
  await hide(phone); await hide(spy);
  // Mouse taps, interrupted/repeated holds and leaving the control never accumulate.
  for (const ms of [50, 150, 300]) { const p = await press(phone); await delay(ms); await release(phone, p); await delay(50); await safe(phone); }
  let p = await press(phone); await delay(300);
  const partial = await cdp.evaluate(phone, "getComputedStyle(document.querySelector('[data-hold-reveal] > span')).transform");
  assert.notEqual(partial, "matrix(0, 0, 0, 1, 0, 0)");
  await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: p.x, y: p.y - 90, buttons: 1 }, phone);
  await delay(650); await release(phone, p); await safe(phone);
  await reveal(phone); await hide(phone);
  await cdp.evaluate(phone, "document.querySelector('[data-hold-reveal]').focus()");
  await cdp.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }, phone);
  await delay(150);
  await cdp.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }, phone);
  await delay(650); await safe(phone);
  await cdp.call('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 }, phone);
  await delay(650);
  await cdp.call('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 }, phone);
  await cdp.wait(phone, "!document.querySelector('[data-hold-reveal]')"); await hide(phone);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 740, deviceScaleFactor: 1, mobile: true }, phone);
  await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 }, phone);
  p = await press(phone, true); await delay(70); await release(phone, p, true); await delay(650); await safe(phone);
  p = await press(phone, true); await delay(400);
  await cdp.call("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] }, phone); await delay(650); await safe(phone);
  p = await press(phone, true);
  for (let i = 1; i <= 5; i++) { await cdp.call("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: p.x, y: p.y - i * 18, id: 1 }] }, phone); await delay(40); }
  await release(phone, p, true); await delay(650); await safe(phone);
  p = await press(phone, true); await delay(300);
  await cdp.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...p, id: 1 }, { x: p.x + 50, y: p.y, id: 2 }] }, phone);
  await delay(650); await release(phone, p, true); await safe(phone);
  assert.equal(await cdp.evaluate(phone, "getComputedStyle(document.querySelector('[data-hold-reveal]')).touchAction"), "manipulation");
  // Hidden phone receives a real GM opening; hiding never submits a command.
  console.log("Gestures complete; checking sessions");
  await open("evil-witch-poison"); await cdp.wait(phone, "!!document.querySelector('[role=dialog]') && !document.querySelector('[data-character-card]')");
  let s = await state(); const current = Object.values(s.phoneSessions).find(s => s.mode === "evil-witch-poison");
  assert.ok(current); assert.equal(current.completed, undefined);
  await reload(phone); await cdp.wait(phone, "!!document.querySelector('[role=dialog]') && !document.querySelector('[data-character-card]')");
  await cdp.wait(phone, "!!document.querySelector('button[aria-label=Other]:not(:disabled)')");
  await cdp.evaluate(phone, "document.querySelector('[role=dialog] [aria-label=Close]').click()"); await safe(phone);
  await close(); await delay(350); await reveal(phone, true);
  assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-game-body]')"), false, "closed action reopened");
  await hide(phone);
  // Resolution on the GM, and its contextual correction, remain authoritative while hidden.
  await open("evil-witch-poison");
  await cdp.wait(phone, "!!document.querySelector('[role=dialog] button[aria-label=Other]:not(:disabled)')");
  await cdp.evaluate(phone, "document.querySelector('[role=dialog] button[aria-label=Other]').click()"); await cdp.click(phone, "Confirm");
  s = await saved(s => s.sourceEffects.applications.some(a => a.effect === "poison" && !a.reverted));
  const poison = s.sourceEffects.applications.find(a => a.effect === "poison" && !a.reverted);
  assert.equal(s.sourceEffects.applications.filter(a => a.effect === "poison" && !a.reverted).length, 1, 'one explicit submission must apply once');
  await cdp.wait(phone, "!document.querySelector('[role=dialog]')");
  await safe(phone); await close();
  await cdp.evaluate(gm, `(${row("Other")}).click()`); await cdp.contextAction(gm, `revert:${poison.id}`);
  await saved(s => s.sourceEffects.applications.find(a => a.id === poison.id)?.reverted);
  await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", windowsVirtualKeyCode: 27 }, gm);
  await safe(phone); await reveal(phone, true);
  assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-game-body]')"), false, "corrected action reopened");
  await hide(phone);
  // Applicable information is retained, hidden closures do not replay stale information.
  const eye = async () => {
    await cdp.wait(gm, "!document.querySelector('[aria-busy=true]') && !!document.querySelector('[data-information-role=f02]')");
    await cdp.evaluate(gm, "document.querySelector('[data-information-role=f02]').click()");
    await cdp.wait(gm, "!!document.querySelector('[role=dialog]')");
  };
  console.log("Checking information and reconnection");
  await eye(); await saved(s => s.informationResults.some(r => r.role === "f02" && r.visible));
  await delay(350); await safe(spy); await reload(spy); await safe(spy); await reveal(spy);
  await cdp.wait(spy, "!!document.querySelector('[role=dialog]')");
  await close(); await cdp.wait(spy, "!document.querySelector('[role=dialog]')"); await hide(spy);
  await eye(); await safe(spy);
  // Real offline network, missed closure, GM refresh/recovery and reconnect.
  await cdp.call("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, spy);
  // Revealing before connectivity returns must not display cached private information.
  await close(); await reveal(spy);
  assert.equal(await cdp.evaluate(spy, "!!document.querySelector('[role=dialog]')"), false);
  await hide(spy);
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "document.body.innerText.includes('End Night 2') && !document.querySelector('[aria-busy=true]')");
  await cdp.call("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, spy);
  await cdp.evaluate(spy, "window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('focus'))");
  await delay(3000); await safe(spy); await reveal(spy);
  assert.equal(await cdp.evaluate(spy, "!!document.querySelector('[role=dialog]')"), false, "missed information closure replayed");
  await hide(spy);
  // Phase changes expire sessions and public phase/timer/roster still update under the privacy gate.
  await open("evil-witch-poison"); await close(); await cdp.click(gm, "End Night 2");
  await cdp.wait(phone, "document.body.innerText.includes('Day 2')"); await safe(phone);
  await reveal(phone, true); assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-game-body]')"), false);
  await hide(phone);
  // Public updates use each backend's ordinary player/room contract (no new checkpoint semantics).
  const timer = { version: 2, revision: 100, phase: "day", phaseNumber: 2, status: "running", remainingMs: 90000, deadlineAt: new Date(Date.now()+90000).toISOString(), lastMutationId: "privacy-public-timer" };
  if (hosted) {
    await environment.rest(`rooms?id=eq.${roomId}`, { method: "PATCH", body: JSON.stringify({ timer_state: timer }) });
    await environment.rest(`players?id=eq.${ids.Other}`, { method: "PATCH", body: JSON.stringify({ name: "Public seating update", seat_position: 1 }) });
  } else {
    for (const [table, id, values] of [["rooms", roomId, { timer_state: timer }], ["players", ids.Other, { name: "Public seating update", seat_position: 1 }]])
      await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:${JSON.stringify(table)},operation:'update',filters:[['id',${JSON.stringify(id)}]],values:${JSON.stringify(values)}})})`);
  }
  await cdp.wait(phone, "document.body.innerText.includes('Public seating update') && /01:[0-5][0-9]/.test(document.body.innerText)"); await safe(phone);
  await reload(phone); await safe(phone);
  if (!hosted) {
    const port = lan.server.address().port;
    await lan.close();
    lan = createLanServer({ distDir: resolve('.build/app'), dataDir: resolve(temporary, 'data'), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(port, '127.0.0.1', done));
    await reload(phone); await safe(phone);
    await cdp.wait(phone, "document.body.innerText.includes('Public seating update') && /01:[0-5][0-9]/.test(document.body.innerText)");
    await reveal(phone, true);
    assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-game-body]')"), false, 'server restart reopened an expired action');
    await hide(phone);
  }
  const shots = resolve('.build/verification/hidden-screen'); await mkdir(shots, { recursive: true });
  await cdp.evaluate(phone, "window.scrollTo(0,0)");
  await delay(500);
  await writeFile(resolve(shots, `${hosted ? 'hosted' : 'lan'}-hidden.png`), Buffer.from((await cdp.call('Page.captureScreenshot', {}, phone)).data, 'base64'));
  p = await press(phone, true); await delay(200);
  await writeFile(resolve(shots, `${hosted ? 'hosted' : 'lan'}-hold.png`), Buffer.from((await cdp.call('Page.captureScreenshot', {}, phone)).data, 'base64'));
  await release(phone, p, true); await safe(phone);
  // Public-only reveal label and layout in all supported languages, including narrow phones.
  for (const [language, label] of [['en', 'Hold to Show Role'], ['pt', 'Manter premido para mostrar papel'], ['fr', 'Maintenir pour montrer le rôle']]) {
    if (hosted) await environment.rest(`rooms?id=eq.${roomId}`, { method: 'PATCH', body: JSON.stringify({ language }) });
    else await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'rooms',operation:'update',filters:[['id',${JSON.stringify(roomId)}]],values:{language:${JSON.stringify(language)}}})})`);
    await reload(phone);
    await cdp.wait(phone, `document.querySelector('[data-hold-reveal]')?.textContent.trim()===${JSON.stringify(label)}`);
    for (const [width, height] of [[320,740], [768,1024], [844,390], [1440,1000]]) {
      await cdp.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 }, phone);
      assert.equal(await cdp.evaluate(phone, "document.documentElement.scrollWidth<=innerWidth"), true, `${language}/${width} overflow`);
      assert.equal(await cdp.evaluate(phone, "(()=>{const b=document.querySelector('[data-hold-reveal]');return b.scrollHeight<=b.clientHeight})()"), true, `${language}/${width} label clipped`);
    }
  }
  // Some hosted Realtime versions send binary frames; receipt uniqueness above
  // verifies application independently of the observable JSON frame count.
  assert.ok(phoneCommands.length <= 1, "disclosure must not send extra gameplay commands");
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log(`PASS ${hosted ? 'local hosted Supabase' : 'prepared offline LAN'}: mouse/touch holds, tap/move/scroll/cancel/multitouch interruption, private actions/results, GM close/resolve/correct, refresh/offline/reconnect/GM recovery, expired actions and public phase/timer/seating; one explicit hidden-action submission; no disclosure gameplay commands.`);
} catch (error) {
  console.log("Browser diagnostics", errors, externalRequests.map(u => new URL(u).origin));
  throw error;
} finally {
  await closeBrowser(cdp, browser); await lan?.close(); if (vite) await new Promise(done => vite.httpServer.close(done));
  if (environment && roomId) await environment.rest(`rooms?id=eq.${roomId}`, { method: 'DELETE' });
  await removeBrowserRunDirectory(temporary, "wotct-hidden-screen-");
}
