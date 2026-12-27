// Shared user flows against each independent backend; fixtures only choose roster inputs.
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { execFileSync } from "node:child_process";
import { build, createServer, preview } from "vite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment } from "./helpers/localSupabase.mjs";

const hosted = process.argv.includes("--hosted");
const santaSync = process.argv.includes("--santa-sync");
const temporary = mkdtempSync(resolve(tmpdir(), "wotct-doomsayer-"));
const errors = [], externalRequests = [], failedCommands = [];
let browser, cdp, lan, vite, base, rest, roomId, failSanta = false;
async function wait(page, expression) {
  for (let attempt = 0; ; attempt++) {
    try { return await cdp.wait(page, expression); }
    catch (error) { if (attempt >= 10 || !/Inspected target navigated|context was destroyed|Cannot find context/.test(error.message)) throw error; await delay(100); }
  }
}
async function reload(page, ready) {
  await cdp.evaluate(page, "window.charactersBeforeReload=true");
  await cdp.call("Page.reload", {}, page);
  await wait(page, `!window.charactersBeforeReload && (${ready})`);
}
try {
  let allowedOrigins = [];
  if (hosted) {
    const environment = localHostedEnvironment(process.cwd(), 4191);
    ({ base, rest } = environment); allowedOrigins = [environment.api];
    const status = JSON.parse(execFileSync(process.execPath, ["node_modules/supabase/dist/supabase.js", "status", "-o", "json",
      ...(process.env.LOCAL_SUPABASE_WORKDIR ? ["--workdir", process.env.LOCAL_SUPABASE_WORKDIR] : [])], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    process.env.VITE_SUPABASE_URL = environment.api;
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = status.ANON_KEY || status.PUBLISHABLE_KEY;
    process.env.VITE_PUBLIC_APP_URL = base;
    if (santaSync) {
      const buildOptions = { outDir: resolve(temporary, "hosted"), emptyOutDir: true };
      await build({ configFile: "config/vite.config.ts", build: buildOptions, logLevel: "warn" });
      const hostedPreview = await preview({ configFile: "config/vite.config.ts", build: buildOptions,
        preview: { host: "127.0.0.1", port: 4191, strictPort: true } });
      vite = { close: () => new Promise(done => hostedPreview.httpServer.close(done)) };
    } else {
      vite = await createServer({ configFile: "config/vite.config.ts", cacheDir: resolve(temporary, "vite-cache"),
        optimizeDeps: { entries: ["index.html"] }, server: { host: "127.0.0.1", port: 4191, strictPort: true, hmr: false } });
      await vite.listen();
    }
  } else {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  const rpc = async (name, args) => {
    if (hosted) return rest(`rpc/${name}`, { method: "POST", body: JSON.stringify(args) });
    const response = await fetch(`${base}/api/lan/rpc`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, args }) });
    const result = await response.json(); if (result.error) throw Error(result.error.message); return result.data;
  };
  const read = () => rpc("read_gm_checkpoint", { p_room_id: roomId });
  // A visible change can precede its durable checkpoint on a slower transport.
  const waitForSaved = async (matches, message) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      const saved = await read();
      if (saved?.checkpoint?.state && matches(saved.checkpoint.state)) return saved;
      await delay(100);
    }
    assert.fail(message);
  };
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, allowedOrigins, errors, externalRequests,
    interceptRequest: (message, client) => {
      const { request, requestId } = message.params;
      if (!failSanta || request.method !== "POST") return false;
      const body = JSON.parse(request.postData || "{}");
      const command = hosted ? body.p_command : body.args?.p_command;
      if (!command?.checkpoint?.state.sourceEffects.applications.some(a => a.source.mechanicalRole === "x01")) return false;
      failedCommands.push(command);
      void client.call("Fetch.failRequest", { requestId, errorReason: "Aborted" }, message.sessionId).catch(error => errors.push(error.message));
      return true;
    },
  }));
  if (hosted) {
    const room = (await rest("rooms", { method: "POST", body: JSON.stringify({ code: `C${String(Date.now()).slice(-4)}`, language: "en" }) }))[0];
    roomId = room.id;
  }
  const generator = await cdp.page(`${base}/characters?lang=en`);
  await wait(generator, "!!document.querySelector('form button[type=submit]')");
  await cdp.evaluate(generator, "document.querySelector('form button[type=submit]').click()");
  await wait(generator, "!!document.querySelector('article button[role=combobox]')");
  await cdp.evaluate(generator, "document.querySelector('article button[role=combobox]').click()");
  await wait(generator, "[...document.querySelectorAll('[role=option]')].some(o=>o.textContent.includes('v30. Shepherd'))");
  await cdp.evaluate(generator, "[...document.querySelectorAll('[role=option]')].find(o=>o.textContent.includes('v30. Shepherd')).click()");
  await wait(generator, "[...document.querySelectorAll('ol li .text-blue-400')].some(s=>s.textContent==='Shepherd')");
  assert.equal(await cdp.evaluate(generator, "[...document.querySelectorAll('ol li')].some(li=>/[{}]/.test(li.textContent))"), false);
  const gm = await cdp.page(hosted ? `${base}/gm/${roomId}` : base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')");
  await reload(gm, "!!document.querySelector('#root')?.children.length");
  if (!hosted) {
    await cdp.click(gm, "Start LAN game");
    await wait(gm, "location.pathname.startsWith('/gm/')");
    roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  }
  const roles = { Santa: "x01", Shepherd: "v30", Fraud: "v31", Doomsayer: "t11", Witch: "e02", Wolf: "e01", Shaman: "e03", Fortune: "e04", Judge: "v13", Investigator: "v29", Villager: "v01", Ankou: "m04" };
  const values = Object.keys(roles).map((name, seat_position) => ({ room_id: roomId, name, seat_position, is_traveller: false, traveller_state: null, traveller_role: null, traveller_alignment: null, character: null,
    ...(name === "Doomsayer" ? { is_traveller: true, traveller_state: "placed", traveller_role: "t11", traveller_alignment: "villager", character: "t11" } : {}) }));
  let players;
  if (hosted) players = await rest("players", { method: "POST", body: JSON.stringify(values) });
  else {
    await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',operation:'insert',values:${JSON.stringify(values)}})})`);
    players = await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',filters:[['room_id',${JSON.stringify(roomId)}]],order:'seat_position'})}).then(r=>r.json()).then(r=>r.data)`);
  }
  const id = name => players.find(p => p.name === name).id;
  await cdp.click(gm, "Confirm & Assign Roles");
  await wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  const initial = await waitForSaved(state => state.rolesAssigned, "Fixture assignment checkpoint did not become durable");
  initial.checkpoint.state.roleAssignments = Object.fromEntries(players.map(p => [p.id, roles[p.name]]));
  assert.equal((await rpc("commit_gm_checkpoint", { p_room_id: roomId, p_command: { id: "character-fixture", expectedRevision: initial.revision, checkpoint: initial.checkpoint } })).status, "saved");
  await reload(gm, "document.body.innerText.includes('Send Roles to Players')"); await cdp.click(gm, "Send Roles to Players");
  await wait(gm, "document.body.innerText.includes('End Night 1')");
  const phones = {};
  for (const name of ["Santa", "Shepherd", "Wolf", "Fraud", "Villager", "Doomsayer", "Witch"]) phones[name] = await cdp.page(`${base}/play/${id(name)}`);

  const phone = phones.Doomsayer;
  const gm2 = await cdp.page(base + "/gm/" + roomId, gm);
  await wait(gm2, "document.body.innerText.includes('End Night 1')");
  await wait(phone, "document.body.innerText.includes('Doomsayer')");
  await cdp.click(gm, "End Night 1");
  await wait(gm, "document.body.innerText.includes('Start Tribunal')");
  if (process.argv.includes("--poisoned")) {
    await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night");
    await wait(gm, "document.body.innerText.includes('End Night 2')");
    await wait(gm, "(() => {const b=document.querySelector('button[data-phone-mode=evil-witch-poison]'); if(!b || document.querySelector('[aria-busy=true]'))return false;b.click();return true;})()");
    await wait(phones.Witch, "!!document.querySelector('[data-testid=phone-action-map] button[aria-label=Doomsayer]')");
    await cdp.evaluate(phones.Witch, "document.querySelector('[data-testid=phone-action-map] button[aria-label=Doomsayer]').click()");
    await cdp.click(phones.Witch, "Confirm");
    await wait(gm, "document.querySelector('[role=dialog]')?.textContent.includes('Doomsayer')");
    await cdp.evaluate(gm, "document.querySelector('[role=dialog] button[aria-label=Close]').click()");
    await cdp.click(gm, "End Night 2");
    await wait(gm, "document.body.innerText.includes('Start Tribunal')");
  }
  await cdp.click(phone, "Assassinate");
  await wait(phone, "document.body.innerText.includes('Confirm that you want to kill a random player.')");
  assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-selection-state]')"), false);
  await cdp.click(phone, "Confirm");
  await wait(gm, "document.body.innerText.includes('wants to activate')");
  await wait(gm2, "document.body.innerText.includes('wants to activate')");
  await Promise.all([gm, gm2].map(page => cdp.evaluate(page, "[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Accept')?.click()")));
  const saved = await waitForSaved(state => state.travellerUses[id("Doomsayer")] === 1, "Activation must consume one use");
  const attacks = saved.checkpoint.state.gameplay.attacks.events.filter(a => a.kind === "attack" && a.source.mechanicalRole === "t11");
  assert.equal(attacks.length, process.argv.includes("--poisoned") ? 2 : 1);
  assert.equal(new Set(attacks.map(a => a.targetId)).size, attacks.length);
  assert.notEqual(attacks[0].targetId, id("Doomsayer"));
  const victim = players.find(p => p.id === attacks[0].targetId).name;
  await reload(gm, "document.body.innerText.includes('Start Tribunal')");
  assert.equal((await read()).checkpoint.state.gameplay.attacks.events.filter(a => a.kind === "attack" && a.source.mechanicalRole === "t11").length, attacks.length);
  await cdp.click(gm, "Start Tribunal");
  await wait(gm, "document.querySelector('[data-testid=tribunal-script]')?.textContent.includes("+JSON.stringify(victim)+")");
  await reload(phone, "document.body.innerText.includes('Doomsayer')");
  assert.deepEqual(externalRequests, []);
  assert.deepEqual(errors, []);
  console.log("PASS: Doomsayer role, target-free confirmation, concurrent GM approvals, one charge per healthy/poisoned activation, distinct durable victims and Tribunal announcement ("+(hosted?"hosted":"offline LAN")+").");

} catch (error) {
  console.error("Browser diagnostics:", JSON.stringify({ errors, externalOrigins: externalRequests.map(value => { try { return new URL(value).origin; } catch { return "invalid"; } }) }));
  throw error;
} finally {
  await closeBrowser(cdp, browser); await lan?.close();
  if (hosted && roomId) await rest(`rooms?id=eq.${roomId}`, { method: "DELETE" });
  await vite?.close(); await removeBrowserRunDirectory(temporary, "wotct-doomsayer-");
}
