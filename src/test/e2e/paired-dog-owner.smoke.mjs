import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment, stopLocalHostedApp } from "./helpers/localSupabase.mjs";
import { recoverIndependentGM } from "./helpers/multiGM.mjs";

const hosted = process.argv.includes("--hosted");
const washerOnly = process.argv.includes("--washer");
const pairedMode = washerOnly ? "washerwoman-check" : "evil-witch-poison";
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-paired-actions-"));
const output = resolve(".build/verification/paired-dog-owner", hosted ? "hosted" : "lan");
const errors = [], externalRequests = [];
let base, environment, vite, lan, browser, cdp, roomId, diagnostics;
try {
  await mkdir(output, { recursive: true });
  if (hosted) { environment = localHostedEnvironment(process.cwd(), 4196); base = environment.base; vite = await environment.start(resolve(".build/paired-actions-hosted")); }
  else { lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base }); await new Promise(done => lan.server.listen(0, "127.0.0.1", done)); base = `http://127.0.0.1:${lan.server.address().port}`; }
  const rpc = async (name, args) => {
    if (hosted) return environment.rest(`rpc/${name}`, { method: "POST", body: JSON.stringify(args) });
    const reply = await fetch(base + "/api/lan/rpc", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, args }) }).then(r => r.json());
    assert.equal(reply.error, null); return reply.data;
  };
  const read = () => rpc("read_gm_checkpoint", { p_room_id: roomId });
  diagnostics = async () => { const saved = await read(); return { revision: saved.revision, sessions: saved.checkpoint.state.phoneSessions }; };
  async function saved(matches) { for (let i = 0; i < 120; i++) { const value = await read(); if (value?.checkpoint?.state && matches(value.checkpoint.state)) return value.checkpoint.state; await delay(100); } assert.fail("Paired action was not durably saved"); }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests, allowedOrigins: hosted ? [environment.api] : [] }));
  const gm = await cdp.page(base);
  const size = (page, width, height) => cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 }, page);
  await size(gm, 1440, 1000); await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')"); await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game"); await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=normal]')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const roles = { Owner: washerOnly ? "a07" : "e02", Dog: "a02", Wolf: "e01", Shaman: "e03", Fortune: "e04", Target: "v02", Other: "v03", Spare: "v01" };
  const values = Object.keys(roles).map((name, seat_position) => ({ name, seat_position, room_id: roomId }));
  const players = hosted ? await environment.rest("players", { method: "POST", body: JSON.stringify(values) }) : (await fetch(base + "/api/lan/query", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ table: "players", operation: "insert", values }) }).then(r => r.json())).data;
  const id = name => players.find(player => player.name === name).id;
  await cdp.click(gm, "Confirm & Assign Roles"); await saved(state => state.rolesAssigned);
  const initial = await read(); initial.checkpoint.state.roleAssignments = Object.fromEntries(players.map(p => [p.id, roles[p.name]]));
  assert.equal((await rpc("commit_gm_checkpoint", { p_room_id: roomId, p_command: { id: "paired-fixture-roles", expectedRevision: initial.revision, checkpoint: initial.checkpoint } })).status, "saved");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "(() => {if(document.body.innerText.includes('End Night 1'))return true;if(document.querySelector('[aria-busy=true]'))return false;[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Send Roles to Players')?.click();return false;})()");
  const code = await cdp.evaluate(gm, "[...document.querySelectorAll('button')].map(b=>b.innerText.trim()).find(t=>/^[A-HJ-NP-Z2-9]{5}$/.test(t))");
  const gmB = await recoverIndependentGM(cdp, base, code, roomId); await size(gmB, 800, 1100);
  const dog = await cdp.page(`${base}/play/${id("Dog")}`), owner = await cdp.page(`${base}/play/${id("Owner")}`);
  for (const phone of [dog, owner]) { await size(phone, 390, 844); await cdp.call("Network.enable", {}, phone); await cdp.click(phone, "Hide Role"); }
  const panel = name => `[data-game-modal][aria-label="${washerOnly ? "Washerwoman" : "Poison"} · ${name}"]`;
  const session = (state, name) => Object.values(state.phoneSessions).find(s => s.mode === pairedMode && s.sourcePlayerId === id(name));
  const pending = page => cdp.wait(page, "!!document.querySelector('[role=dialog] [data-testid=phone-action-map]')");
  async function foreground(page) { await cdp.call("Page.bringToFront", {}, page); await delay(200); }
  async function reload(page, expression) { await cdp.evaluate(page, "window.pairBeforeReload=true"); await cdp.call("Page.reload", {}, page); await cdp.wait(page, `!window.pairBeforeReload && (${expression})`); }
  async function shot(page, name) { await foreground(page); await cdp.evaluate(page, "document.fonts.ready"); await cdp.wait(page, "!document.querySelector('[data-sonner-toast]')"); const image = await cdp.call("Page.captureScreenshot", { format: "png" }, page); await writeFile(resolve(output, `${name}.png`), Buffer.from(image.data, "base64")); }
  async function nextNight(n) { await foreground(gm); await cdp.click(gm, `End Night ${n}`); await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night"); await cdp.wait(gm, `document.body.innerText.includes('End Night ${n + 1}') && !document.querySelector('[aria-busy=true]')`); }
  async function choose(page, name, source = "") { await foreground(page); const selector = `${source ? panel(source) : "[role=dialog]"} [data-testid=phone-action-map] button[aria-label="${name}"]`; await cdp.wait(page, `!!document.querySelector(${JSON.stringify(selector + ":not(:disabled)")})`); await cdp.evaluate(page, `document.querySelector(${JSON.stringify(selector)}).click()`); }
  async function confirm(page, source = "", twice = false) { await foreground(page); const scope = source ? panel(source) : "[role=dialog]"; await cdp.wait(page, `!![...document.querySelectorAll('${scope} button')].find(b=>b.textContent.trim()==='Confirm'&&!b.disabled)`); await cdp.evaluate(page, `(()=>{const b=[...document.querySelectorAll('${scope} button')].find(b=>b.textContent.trim()==='Confirm');b.click();${twice ? "b.click();" : ""}})()`); }
  async function closePanels(page = gm) { await foreground(page); await cdp.wait(page, "(() => {if(document.querySelector('[aria-busy=true]'))return false;const b=[...document.querySelectorAll('[data-game-modal] button')].find(b=>b.getAttribute('aria-label')==='Close'||b.textContent.trim()==='Close');if(!b)return !document.querySelector('[data-gm-interactions]');b.click();return false;})()"); }
  async function openGroup(pendingPlayers = [dog, owner]) {
    await foreground(gm);
    await cdp.wait(gm, `(() => {if(document.querySelector('[aria-busy=true]'))return false;if(document.querySelectorAll('[data-gm-interactions] [data-game-modal]').length===2)return true;document.querySelector('[data-script-group] [data-phone-mode="${pairedMode}"]')?.click();return false;})()`);
    const state = await saved(s => ["Owner", "Dog"].every(name => session(s, name)?.visible === true));
    assert.equal(session(state, "Owner").groupId, session(state, "Dog").groupId);
    for (const page of [gm, gmB]) { await foreground(page); await cdp.wait(page, `[${originalSessionIds(state).map(sid => JSON.stringify(sid)).join(",")}].every(id=>document.querySelector('[data-interaction-id="'+id+'"]'))`); }
    for (const phone of pendingPlayers) { await foreground(phone); await pending(phone); assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-character-card], img[alt=\"Wolf-Dog\"], img[alt=\"Evil Witch\"]')"), false); }
    return state;
  }
  function originalSessionIds(state) { return [session(state, "Owner").id, session(state, "Dog").id]; }
  await nextNight(1);
  await cdp.evaluate(gm, "document.querySelector('[data-phone-mode=wolf-dog-choose-owner]').click()");
  await pending(dog); await choose(dog, "Owner"); await confirm(dog);
  await saved(state => state.dogWolfStates[id("Dog")]?.ownerPlayerId === id("Owner")); await closePanels();
  await nextNight(2);
  if (washerOnly) {
    const state = await openGroup();
    await choose(gmB, "Target", "Dog");
    await choose(owner, "Other"); await confirm(owner);
    await saved(s => !!session(s, "Owner")?.washerwomanReveal && !session(s, "Dog")?.washerwomanReveal);
    await foreground(gmB); await cdp.wait(gmB, `!!document.querySelector('${panel("Dog")} button[aria-label=Target][aria-pressed=true]')`);
    await confirm(gmB, "Dog");
    const completed = await saved(s => ["Owner", "Dog"].every(name => session(s, name)?.washerwomanReveal));
    for (const name of ["Owner", "Dog"]) {
      const receipt = session(completed, name);
      assert.equal(receipt.id, session(state, name).id);
      assert.deepEqual(receipt.washerwomanReveal.numbers, []);
      assert.ok(completed.gameLogEvents.some(event => receipt.logIds.includes(event.id) && event.actor.id === id(name)
        && event.detail === "Inspected clothes and received: 0."));
    }
    for (const phone of [owner, dog]) {
      await foreground(phone); await cdp.wait(phone, "!!document.querySelector('[data-hold-reveal]') && !document.querySelector('[role=dialog]')");
      await cdp.evaluate(phone, "document.querySelector('[data-hold-reveal]').focus()");
      await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: " ", code: "Space", windowsVirtualKeyCode: 32 }, phone);
      await delay(900);
      await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: " ", code: "Space", windowsVirtualKeyCode: 32 }, phone);
      await cdp.wait(phone, "document.querySelector('section [role=status]')?.textContent.trim()==='0'");
    }
    await foreground(gm); await cdp.wait(gm, `!!document.querySelector('${panel("Dog")} [role=status]')`); await shot(gm, "paired-washerwoman-results");
    await closePanels(); await reload(gmB, "!document.querySelector('[data-gm-interactions]') && !!document.querySelector('[data-script-group]')");
    assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
    console.log(`PASS (${hosted ? "disposable hosted Supabase" : "prepared offline LAN"}): paired dedicated Washerwoman modals, hidden phone delivery, independent GM/player completion, authoritative zero receipts/logs and remote closure recovery.`);
  } else {
  await cdp.wait(gm, "document.querySelector('[data-script-group]')?.querySelectorAll('[data-script-line]').length===2");
  assert.ok(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-script-group] [data-phone-control]')].every(b=>!!b.querySelector('img, svg.lucide-smartphone'))"));
  await cdp.evaluate(gm, "document.querySelector('[data-script-group]').scrollIntoView({block:'center'})"); await shot(gm, "grouped-script-en");
  let state = await openGroup();
  const originalIds = [session(state, "Owner").id, session(state, "Dog").id];
  await choose(gm, "Other", "Owner"); await choose(gm, "Target", "Dog");
  assert.equal(await cdp.evaluate(owner, "!!document.querySelector('[aria-pressed=true]')"), false, "unsubmitted GM draft leaked into the phone");
  const geometry = await cdp.evaluate(gm, `(()=>{const a=document.querySelector('${panel("Owner")}').getBoundingClientRect(),b=document.querySelector('${panel("Dog")}').getBoundingClientRect();return {ax:a.x,bx:b.x,ay:a.y,by:b.y}})()`);
  assert.ok(geometry.bx > geometry.ax + 100 && Math.abs(geometry.ay - geometry.by) < 5);
  await shot(gm, "paired-side-by-side"); await shot(gmB, "paired-stacked"); await shot(dog, "hidden-dog-action"); await shot(owner, "hidden-owner-action");
  await cdp.evaluate(gm, `document.querySelector('${panel("Owner")} button[aria-label=Minimize]').click()`);
  assert.equal(await cdp.evaluate(gm, `!!document.querySelector('${panel("Dog")} button[aria-label=Target][aria-pressed=true]')`), true);
  await cdp.evaluate(gm, "[...document.querySelectorAll('[data-minimized-interactions] button')].find(b=>b.textContent.includes('Owner')).click()");
  assert.equal(await cdp.evaluate(gm, `!!document.querySelector('${panel("Owner")} button[aria-label=Other][aria-pressed=true]')`), true);
  await reload(gm, "document.querySelectorAll('[data-gm-interactions] [data-game-modal]').length===2");
  assert.equal(await cdp.evaluate(gm, `!!document.querySelector('${panel("Dog")} button[aria-label=Target][aria-pressed=true]') && !!document.querySelector('${panel("Owner")} button[aria-label=Other][aria-pressed=true]')`), true);
  await choose(dog, "Target"); await cdp.call("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, owner);
  await confirm(dog, "", true);
  await saved(s => !!session(s, "Dog")?.completed && !session(s, "Owner")?.completed);
  await cdp.call("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, owner);
  await reload(owner, "!!document.querySelector('[role=dialog] [data-testid=phone-action-map]')"); await choose(owner, "Other"); await confirm(owner);
  state = await saved(s => ["Owner", "Dog"].every(name => session(s, name)?.completed));
  assert.equal(state.sourceEffects.applications.filter(a => a.effect === "poison" && !a.reverted && !a.ended && [id("Owner"), id("Dog")].includes(a.source.playerId)).length, 2);
  assert.ok(originalIds.every(sid => state.gameplay.completedPhoneActionIds.filter(key => key.startsWith(sid + ":")).length === 1));
  await closePanels(); await nextNight(3);
  await openGroup(); await choose(dog, "Target");
  await cdp.call("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, dog);
  await choose(owner, "Target"); await confirm(owner);
  await saved(s => !!session(s, "Owner")?.completed && !session(s, "Dog")?.completed);
  await reload(gmB, "document.querySelectorAll('[data-gm-interactions] [data-game-modal]').length===2");
  await cdp.call("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, dog);
  await reload(dog, "!!document.querySelector('[role=dialog] [data-testid=phone-action-map]')");
  assert.equal(await cdp.evaluate(dog, "!!document.querySelector('button[aria-label=Target][aria-pressed=true]')"), true);
  await confirm(dog); await saved(s => ["Owner", "Dog"].every(name => session(s, name)?.completed));
  await closePanels(); await nextNight(4);
  await openGroup(); await choose(gm, "Spare", "Dog"); await choose(gm, "Other", "Owner");
  await choose(gmB, "Target", "Owner"); await confirm(gmB, "Owner");
  await cdp.wait(gm, `!!document.querySelector('${panel("Owner")} [role=status]')`);
  assert.equal(await cdp.evaluate(gm, `!!document.querySelector('${panel("Dog")} button[aria-label=Spare][aria-pressed=true]')`), true);
  await confirm(gm, "Dog", true); state = await saved(s => ["Owner", "Dog"].every(name => session(s, name)?.completed));
  const ownerSession = session(state, "Owner"), dogSession = session(state, "Dog");
  assert.equal(ownerSession.pendingTargetPlayerId, id("Target")); assert.equal(dogSession.pendingTargetPlayerId, id("Spare"));
  await closePanels(); await foreground(gmB); await delay(350);
  await cdp.evaluate(gmB, "document.querySelector('button[data-status-trigger][aria-label^=\"GM actions\"][aria-label$=\" Owner\"]').click()");
  await cdp.contextAction(gmB, `revert:${ownerSession.id}`);
  await saved(s => !Object.values(s.phoneSessions).some(entry => entry.id === ownerSession.id));
  assert.ok((await read()).checkpoint.state.sourceEffects.applications.some(a => a.effect === "poison" && a.source.playerId === id("Dog") && !a.reverted && !a.ended));
  await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, gmB);
  await openGroup([owner]); state = (await read()).checkpoint.state;
  assert.notEqual(session(state, "Owner").id, ownerSession.id); assert.equal(session(state, "Dog").id, dogSession.id);
  assert.equal(await cdp.evaluate(gm, `!!document.querySelector('${panel("Owner")} button[aria-pressed=true]')`), false);
  for (const name of ["Owner", "Dog"]) await cdp.evaluate(gm, `document.querySelector('${panel(name)} button[aria-label=Minimize]').click()`);
  await cdp.wait(gm, "!document.querySelector('[data-gm-interactions]')");
  assert.equal(await cdp.evaluate(gm, "!!document.querySelector('[data-gm-interactions]')"), false);
  await nextNight(5);
  await cdp.wait(gm, "!document.querySelector('[data-minimized-interactions] button')");
  await reload(gmB, "document.body.innerText.includes('End Night 6') && !document.querySelector('[data-gm-interactions]')");
  for (const language of ["en", "pt", "fr"]) {
    if (hosted) await environment.rest(`rooms?id=eq.${roomId}`, { method: "PATCH", body: JSON.stringify({ language }) });
    else { const response = await fetch(base + "/api/lan/query", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ table: "rooms", operation: "update", filters: [["id", roomId]], values: { language } }) }).then(r => r.json()); assert.equal(response.error, null); }
    await size(gm, 1440, 1000); await reload(gm, "!!document.querySelector('[data-script-group]') && !document.querySelector('[aria-busy=true]')");
    assert.equal(await cdp.evaluate(gm, "document.querySelector('[data-script-group]').querySelectorAll('[data-script-line]').length"), 2);
    await cdp.evaluate(gm, "document.querySelector('[data-script-group]').scrollIntoView({block:'center'})"); await shot(gm, `grouped-script-${language}`);
    await cdp.evaluate(gm, "document.querySelector('[data-script-group] [data-phone-control]').click()");
    await cdp.wait(gm, "document.querySelectorAll('[data-gm-interactions] [data-game-modal]').length===2");
    for (const width of [1440, 390]) {
      await size(gm, width, width === 390 ? 844 : 1000);
      const bounds = await cdp.evaluate(gm, "[...document.querySelectorAll('[data-game-modal]')].map(p=>{const r=p.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top}})");
      assert.ok(bounds.every(r => r.left >= 0 && r.right <= width));
      if (width === 390) assert.ok(bounds[1].top > bounds[0].top);
      else assert.ok(bounds[1].left > bounds[0].left && Math.abs(bounds[0].top - bounds[1].top) < 5);
      await shot(gm, `paired-${language}-${width}`);
    }
    await cdp.wait(gm, "(() => {if(document.querySelector('[aria-busy=true]'))return false;const b=document.querySelector('[data-game-modal] header button:last-child');if(b){b.click();return false;}return !document.querySelector('[data-gm-interactions]');})()");
  }
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log(`PASS (${hosted ? "disposable hosted Supabase" : "prepared offline LAN"}): independent GM A/B, hidden Dog/owner simultaneous actions, paired responsive panels, drafts/minimization/refresh, either response order/disconnection, duplicate taps, remote completion/correction, independent effects and obsolete-session removal.`);
  }
} catch (error) { console.error("Paired browser diagnostics", JSON.stringify(await diagnostics?.())); throw error; }
finally { await closeBrowser(cdp, browser); await lan?.close(); await stopLocalHostedApp(vite); if (hosted && roomId) await environment.rest(`rooms?id=eq.${roomId}`, { method: "DELETE" }); await removeBrowserRunDirectory(temporary, "wotct-paired-actions-"); }
