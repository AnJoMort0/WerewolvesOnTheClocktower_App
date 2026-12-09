// Real controls and persisted roster against prepared LAN or disposable local hosted storage.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { execFileSync } from "node:child_process";
import { build, preview } from "vite";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment } from "./helpers/localSupabase.mjs";

const hosted = process.argv.includes("--hosted");
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-development-"));
const captures = resolve(".build/verification/development-mode", hosted ? "hosted" : "lan");
const errors = [], externalRequests = [];
let lan, vite, environment, base, browser, cdp, roomId, failInsert = false;
try {
  if (hosted) {
    environment = localHostedEnvironment(resolve("."), 4201);
    base = environment.base;
    const status = JSON.parse(execFileSync(process.execPath, ["node_modules/supabase/dist/supabase.js", "status", "-o", "json",
      ...(process.env.LOCAL_SUPABASE_WORKDIR ? ["--workdir", process.env.LOCAL_SUPABASE_WORKDIR] : [])], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    process.env.VITE_SUPABASE_URL = environment.api;
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = status.ANON_KEY || status.PUBLISHABLE_KEY;
    process.env.VITE_PUBLIC_APP_URL = base;
    const outDir = resolve(".build/development-hosted-app");
    await build({ configFile: "config/vite.config.ts", build: { outDir }, logLevel: "error" });
    vite = await preview({ configFile: "config/vite.config.ts", build: { outDir }, preview: { host: "127.0.0.1", port: 4201, strictPort: true } });
  } else {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests,
    allowedOrigins: hosted ? [environment.api] : [],
    interceptRequest: (message, client) => {
      const { request, requestId } = message.params;
      const insert = hosted ? new URL(request.url).pathname.endsWith("/rest/v1/players") && request.method === "POST"
        : request.url.endsWith("/api/lan/query") && JSON.parse(request.postData || "{}").operation === "insert";
      if (!insert || !failInsert) return false;
      failInsert = false;
      void client.call("Fetch.fulfillRequest", { requestId, responseCode: 503,
        responseHeaders: [{ name: "Content-Type", value: "application/json" }],
        body: Buffer.from(JSON.stringify(hosted ? { message: "Test failure" } : { data: null, error: { message: "Test failure" } })).toString("base64") }, message.sessionId);
      return true;
    },
  }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','default')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('.game-mode-selector')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  async function query(body) {
    if (hosted) {
      const params = new URLSearchParams((body.filters || []).map(([field, value]) => [field, `eq.${value}`]));
      return environment.rest(`${body.table}?${params}`, { method: body.operation === "update" ? "PATCH" : body.operation === "insert" ? "POST" : "GET",
        ...(body.values ? { body: JSON.stringify(body.values) } : {}) });
    }
    const result = await fetch(`${base}/api/lan/query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json());
    assert.equal(result.error, null);
    return result.data;
  }
  const roster = () => query({ table: "players", filters: [["room_id", roomId]] });
  const emblem = "document.querySelector('.gm-layout h1').previousElementSibling";
  const tools = () => cdp.evaluate(gm, "!!document.querySelector('[data-development-tools]')");
  assert.equal(await tools(), false);
  const initial = await query({ table: "players", operation: "insert", values: [
    { room_id: roomId, name: "Existing seated", seat_position: 3 },
    { room_id: roomId, name: "tEsTe1", seat_position: null },
  ] });
  await cdp.wait(gm, "document.body.innerText.includes('2 players in the room')");
  // Keyboard activation uses the native button's Enter key. No custom key handlers.
  await cdp.evaluate(gm, `${emblem}.focus()`);
  for (let press = 0; press < 7; press++) {
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" }, gm);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }, gm);
    if (press < 6) assert.equal(await tools(), false);
  }
  await cdp.wait(gm, "!!document.querySelector('[data-development-tools]')");
  await cdp.evaluate(gm, "(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='+8 Test Players');b.click();b.click()})()");
  await cdp.wait(gm, "document.body.innerText.includes('10 players in the room')");
  await cdp.click(gm, "+8 Test Players");
  await cdp.wait(gm, "document.body.innerText.includes('18 players in the room')");
  const added = await roster();
  assert.equal(added.length, 18);
  for (const player of initial) assert.deepEqual(added.find(p => p.id === player.id), player);
  assert.equal(new Set(added.map(p => p.name.toLowerCase())).size, 18);
  assert.deepEqual(added.filter(p => p.seat_position !== null).map(p => p.seat_position).sort((a,b) => a-b), Array.from({ length: 17 }, (_, i) => i));
  // A rejected write must retain the roster and report failure, then allow another addition.
  failInsert = true;
  await cdp.click(gm, "+8 Test Players");
  await cdp.wait(gm, "!!document.querySelector('[data-sonner-toast][data-type=error]')");
  assert.equal((await roster()).length, 18);
  await cdp.click(gm, "+8 Test Players");
  await cdp.wait(gm, "document.body.innerText.includes('26 players in the room')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "!!document.querySelector('[data-development-tools]')");
  await mkdir(captures, { recursive: true });
  for (const [width, height] of [[320,740], [390,844], [768,1024], [844,390], [1440,1000]]) {
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, gm);
    for (const language of ["en", "pt", "fr"]) {
      await query({ table: "rooms", operation: "update", filters: [["id", roomId]], values: { language } });
      await cdp.wait(gm, `document.querySelector('[data-development-tools]').getAttribute('aria-label') === ${JSON.stringify({en:"Development mode",pt:"Modo de desenvolvimento",fr:"Mode développement"}[language])}`);
      await cdp.wait(gm, "document.documentElement.scrollWidth <= innerWidth");
      assert.equal(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-development-tools] button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})"), true);
      if (width === 390 || width === 1440) {
        await cdp.evaluate(gm, "document.querySelector('[data-development-tools]').scrollIntoView({block:'center'})");
        const { data } = await cdp.call("Page.captureScreenshot", { format: "png" }, gm);
        await writeFile(resolve(captures, `${language}-${width}.png`), Buffer.from(data, "base64"));
      }
    }
  }
  await query({ table: "rooms", operation: "update", filters: [["id", roomId]], values: { language: "en" } });
  await cdp.click(gm, "Turn off");
  assert.equal(await tools(), false);
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "!!document.querySelector('.game-mode-selector')");
  assert.equal(await tools(), false);
  // Actual touch-only activation at phone width.
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, gm);
  await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 }, gm);
  await cdp.evaluate(gm, `${emblem}.scrollIntoView({block:'center'})`);
  const p = await cdp.evaluate(gm, `(()=>{const r=${emblem}.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  for (let press = 0; press < 7; press++) {
    await cdp.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...p, id: 1 }] }, gm);
    await cdp.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }, gm);
    await delay(50);
  }
  await cdp.wait(gm, "!!document.querySelector('[data-development-tools]')");
  for (const mode of ["beginner", "advanced", "normal"]) {
    await cdp.evaluate(gm, `document.querySelector('input[data-game-mode=${mode}]').click()`);
    if (hosted) {
      for (let attempt = 0; ; attempt++) {
        const saved = await environment.rest("rpc/read_gm_checkpoint", { method: "POST", body: JSON.stringify({ p_room_id: roomId }) });
        if (saved?.checkpoint?.state?.beginnerMode === (mode === "beginner") && saved.checkpoint.state.advancedEnabled === (mode === "advanced")) break;
        assert.ok(attempt < 100, "Configuration did not persist");
        await delay(100);
      }
    } else await cdp.wait(gm, `(${readLanCheckpoint(roomId)}).then(r=>r?.checkpoint?.state?.beginnerMode === ${mode === "beginner"} && r.checkpoint.state.advancedEnabled === ${mode === "advanced"})`);
  }
  await query({ table: "players", operation: "update", filters: [["id", initial[1].id]], values: { seat_position: 25 } });
  await cdp.wait(gm, "document.body.innerText.includes('All players seated')");
  await cdp.click(gm, "Confirm & Assign Roles");
  await cdp.click(gm, "Send Roles to Players");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1')");
  assert.equal(await cdp.evaluate(gm, "[...document.querySelectorAll('button')].some(b=>b.textContent.includes('+8 Test Players'))"), false);
  // Fresh GM recovery is ordinary gameplay, with tooling hidden in that new tab.
  const recovered = await cdp.page(`${base}/gm/${roomId}`);
  await cdp.wait(recovered, "!!document.querySelector('[data-script-line]')");
  assert.equal(await cdp.evaluate(recovered, "!!document.querySelector('[data-development-tools]')"), false);
  assert.equal((await roster()).length, 26);
  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  console.log(`PASS ${hosted ? "hosted local" : "prepared LAN"}: keyboard/touch activation, hidden/off, +8 repeated, sparse seating, failed write, refresh/recovery, configuration and EN/PT/FR 320–1440px.`);
} finally {
  await closeBrowser(cdp, browser);
  await lan?.close();
  if (environment && roomId) await environment.rest(`rooms?id=eq.${roomId}`, { method: "DELETE" });
  await vite?.close();
  await removeBrowserRunDirectory(temporary, "wotct-development-");
}
