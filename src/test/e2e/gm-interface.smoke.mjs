// Real Chromium clothing regression against prepared offline LAN or disposable local Supabase.
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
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
  await cdp.evaluate(gm, "document.querySelector('input[data-game-mode=advanced]').click()");
  await cdp.wait(gm, "document.querySelector('input[data-game-mode=advanced]').checked && !document.querySelector('[aria-busy=true]')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  // Fixture roster only. Assignment, opening, resolution and correction use actual GM controls.
  const longName = "W".repeat(20);
  const roles = { [longName]: "e02", Wolf: "e01", Spy: "f02", Other: "v02", Monkey: "v26", Investigator: "v29", Washer: "a07", Little: "v01" };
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
  const gm2 = await cdp.page(base + '/gm/' + roomId);
  await cdp.wait(gm2, "document.body.innerText.includes('End Night 2')");
  const openClothes = async page => {
    await cdp.call('Page.bringToFront', {}, page);
    await cdp.wait(page, "!document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(page, "[...document.querySelectorAll('[data-status-trigger]')].find(b=>b.getAttribute('aria-label')?.includes('Other')).click()");
    await cdp.wait(page, "!!document.querySelector('[data-context-root]')");
    await cdp.evaluate(page, "[...document.querySelectorAll('[data-context-category]')].find(b=>b.textContent.includes('Clothing')).click()");
    await cdp.wait(page, "!!document.querySelector('[data-context-action=\"clothing:clothes_damaged\"]')");
  };
  const select = async (page, effect) => {
    await cdp.wait(page, "!document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(page, `document.querySelector('[data-context-action="clothing:${effect}"]').click()`);
  };
  const pressed = effect => `document.querySelector('[data-context-action="clothing:${effect}"]')?.getAttribute("aria-pressed")==="true"`;
  const clothes = (s, effect) => s.playerEffects[ids.Other]?.includes(effect);
  await openClothes(gm); await select(gm, 'clothes_damaged');
  await saved(s=>clothes(s,'clothes_damaged'));
  await openClothes(gm2); await cdp.wait(gm2, pressed('clothes_damaged'));
  await select(gm2, 'clothes_bloodied');
  await saved(s=>clothes(s,'clothes_damaged') && clothes(s,'clothes_bloodied'));
  await select(gm2, 'clothes_damaged');
  await saved(s=>!clothes(s,'clothes_damaged') && clothes(s,'clothes_bloodied'));
  await cdp.call('Page.reload', {}, gm);
  await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  await openClothes(gm); await cdp.wait(gm, pressed('clothes_bloodied'));
  await select(gm, 'clean');
  await saved(s=>!clothes(s,'clothes_damaged') && !clothes(s,'clothes_bloodied'));
  await cdp.evaluate(gm, `document.activeElement?.blur()`);
  await cdp.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' }, gm);
  await cdp.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' }, gm);
  await cdp.evaluate(gm, `document.querySelector('[data-phone-mode="evil-witch-poison"]').click()`);
  await cdp.wait(gm, `!!document.querySelector('[role=dialog] [aria-label="Other"]')`);
  await cdp.evaluate(gm, `document.querySelector('[role=dialog] [aria-label="Other"]').click()`);
  await cdp.evaluate(gm, "document.querySelector('[aria-label=Minimize]').click()");
  await cdp.wait(gm, `!document.querySelector('[role=dialog]')`);
  await cdp.click(gm, 'Reopen');
  await cdp.wait(gm, `document.querySelector('[role=dialog] [aria-label="Other"]')?.getAttribute('aria-pressed')==='true'`);
  await cdp.evaluate(gm, "document.querySelector('[aria-label=Minimize]').click()");
  await cdp.wait(gm2, `!!document.querySelector('[role=dialog]')`);
  await cdp.wait(gm2, `!document.querySelector('[aria-busy=true]')`);
  await cdp.evaluate(gm2, "document.querySelector('[role=dialog] [aria-label=Close]').click()");
  await cdp.wait(gm2, `!document.querySelector('[role=dialog]') && !document.querySelector('[aria-busy=true]')`);
  await cdp.call('Page.bringToFront', {}, gm);
  await cdp.wait(gm, `![...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Reopen')`);
  await cdp.call('Page.reload', {}, gm);
  await cdp.wait(gm, `document.body.innerText.includes('End Night 2') && !document.querySelector('[role=dialog]')`);
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log('PASS two-GM clothing correction, independent tags, refresh and cleaning');
} catch (error) {
  console.log("Browser diagnostics", errors, externalRequests.map(u => new URL(u).origin));
  throw error;
} finally {
  await closeBrowser(cdp, browser); await lan?.close(); if (vite) await new Promise(done => vite.httpServer.close(done));
  if (environment && roomId) await environment.rest(`rooms?id=eq.${roomId}`, { method: 'DELETE' });
  await removeBrowserRunDirectory(temporary, "wotct-hidden-screen-");
}
