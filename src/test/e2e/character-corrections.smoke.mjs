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
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-character-corrections-"));
const output = resolve(".build/verification/character-corrections", hosted ? "hosted" : "lan");
const errors = [], externalRequests = [];
let base, browser, cdp, environment, vite, lan, roomId, diagnostics;
try {
  await mkdir(output, { recursive: true });
  if (hosted) {
    environment = localHostedEnvironment(process.cwd(), 4195); base = environment.base;
    vite = await environment.start(resolve(".build/character-corrections-hosted"));
  } else {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done)); base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  const rpc = async (name, args) => {
    if (hosted) return environment.rest(`rpc/${name}`, { method: "POST", body: JSON.stringify(args) });
    const result = await fetch(base + "/api/lan/rpc", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, args }) }).then(r => r.json());
    assert.equal(result.error, null); return result.data;
  };
  const read = () => rpc("read_gm_checkpoint", { p_room_id: roomId });
  diagnostics = async () => { const result = await read(); return { revision: result.revision, sessions: result.checkpoint.state.phoneSessions,
    dead: result.checkpoint.state.permanentlyDead, coal: result.checkpoint.state.santaCoalCharges }; };
  async function saved(matches) {
    for (let i = 0; i < 100; i++) { const result = await read(); if (result?.checkpoint?.state && matches(result.checkpoint.state)) return result; await delay(100); }
    assert.fail("The character result did not become durable");
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests, allowedOrigins: hosted ? [environment.api] : [] }));
  const gm = await cdp.page(base);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false }, gm);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')"); await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=normal]')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const roles = { Washer: "a07", Santa: "x01", Witch: "e02", Mother: "m07", Lover: "as01b", Cupid: "s01", Target: "v02", Other: "v03" };
  const values = Object.keys(roles).map((name, seat_position) => ({ name, seat_position, room_id: roomId }));
  const players = hosted ? await environment.rest("players", { method: "POST", body: JSON.stringify(values) })
    : (await fetch(base + "/api/lan/query", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ table: "players", operation: "insert", values }) }).then(r => r.json())).data;
  const id = name => players.find(player => player.name === name).id;
  await cdp.click(gm, "Confirm & Assign Roles");
  const initial = await saved(state => state.rolesAssigned);
  initial.checkpoint.state.roleAssignments = Object.fromEntries(players.map(player => [player.id, roles[player.name]]));
  assert.equal((await rpc("commit_gm_checkpoint", { p_room_id: roomId, p_command: { id: "character-corrections-fixture", expectedRevision: initial.revision, checkpoint: initial.checkpoint } })).status, "saved");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "(() => {if(document.body.innerText.includes('End Night 1'))return true;if(document.querySelector('[aria-busy=true]'))return false;const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Send Roles to Players');b?.click();return false;})()");
  const code = await cdp.evaluate(gm, "[...document.querySelectorAll('button')].map(b=>b.innerText.trim()).find(t=>/^[A-HJ-NP-Z2-9]{5}$/.test(t))");
  const gmB = await recoverIndependentGM(cdp, base, code, roomId);
  const washer = await cdp.page(`${base}/play/${id("Washer")}`), santa = await cdp.page(`${base}/play/${id("Santa")}`);
  const secret = await cdp.page(`${base}/play/${id("Lover")}`);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false }, gmB);
  for (const phone of [washer, santa]) await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, phone);
  const ready = "!!document.querySelector('.gm-layout') && !document.querySelector('[aria-busy=true]')";
  async function shot(page, name) {
    await cdp.call("Page.bringToFront", {}, page); await cdp.evaluate(page, "document.fonts.ready"); await delay(250);
    await cdp.wait(page, "!document.querySelector('[data-sonner-toast]')");
    await cdp.evaluate(page, "document.querySelector('[role=dialog] [role=status]')?.scrollIntoView({block:'center',behavior:'instant'})");
    const result = await cdp.call("Page.captureScreenshot", { format: "png" }, page);
    await writeFile(resolve(output, `${name}.png`), Buffer.from(result.data, "base64"));
  }
  async function open(mode, page = gm) {
    await cdp.call("Page.bringToFront", {}, page); await delay(350);
    const title = { "washerwoman-check": "Washerwoman", "evil-witch-poison": "Poison", "santa-deliver": "Santa Claus", "mother-of-werewolves-curse": "Mother of Werewolves", "cupid-pair": "Cupid", "secret-lover-check": "Secret Lover" }[mode];
    await cdp.wait(page, `(() => { if(document.querySelector('[aria-busy=true]'))return false;if(document.querySelector('[role=dialog] h2')?.textContent.startsWith(${JSON.stringify(title)}))return true; const b=document.querySelector('[data-phone-mode="${mode}"]');if(b)b.click();return false;})()`);
    for (const device of [gm, gmB]) { await cdp.call("Page.bringToFront", {}, device); await cdp.wait(device, `document.querySelector('[role=dialog] h2')?.textContent.startsWith(${JSON.stringify(title)}) && !document.querySelector('[aria-busy=true]')`); }
  }
  async function choose(page, name) {
    await cdp.call("Page.bringToFront", {}, page);
    await cdp.wait(page, `!!document.querySelector('[data-testid=phone-action-map] button[aria-label="${name}"]:not(:disabled)')`);
    await cdp.evaluate(page, `document.querySelector('[data-testid=phone-action-map] button[aria-label="${name}"]').click()`);
    await cdp.click(page, "Confirm");
  }
  async function close(page = gm) {
    const button = "[...document.querySelectorAll('[role=dialog] button')].find(b=>b.getAttribute('aria-label')==='Close'||b.textContent.trim()==='Close')";
    await cdp.wait(page, `(() => { if(document.querySelector('[aria-busy=true]')) return false; const b=${button}; if(!b)return !document.querySelector('[role=dialog]'); b.click(); return false; })()`);
  }
  async function nextNight(number) {
    await cdp.click(gm, `End Night ${number}`); await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night");
    await cdp.wait(gm, `document.body.innerText.includes('End Night ${number + 1}') && !document.querySelector('[aria-busy=true]')`);
  }
  async function checkWasher(name) {
    await open("washerwoman-check"); await choose(gmB, name);
    const result = await saved(state => Object.values(state.phoneSessions).some(s => s.washerwomanReveal));
    const session = Object.values(result.checkpoint.state.phoneSessions).find(s => s.washerwomanReveal);
    const numberText = session.washerwomanReveal.numbers.join(", ") || "0";
    const log = result.checkpoint.state.gameLogEvents.find(e => session.logIds.includes(e.id) && e.actorRole === "a07");
    assert.equal(log.detail, `Inspected clothes and received: ${numberText}.`);
    await cdp.wait(washer, "!!document.querySelector('[role=status]')");
    assert.equal((await cdp.evaluate(washer, "document.querySelector('[role=status]').textContent")).replace(/\s/g, ""), session.washerwomanReveal.numbers.join("") || "0");
    await shot(gm, "washer-gm-" + name); await shot(washer, "washer-player-" + name);
    await cdp.call("Page.reload", {}, gmB); await cdp.wait(gmB, ready);
    await cdp.call("Page.reload", {}, washer); await cdp.wait(washer, "!!document.querySelector('[role=status]')");
    assert.equal((await read()).checkpoint.state.gameLogEvents.find(e => e.id === log.id).detail, log.detail);
    await close();
    await cdp.evaluate(gm, "document.querySelector('button[aria-label=\"Game log\"]').click()");
    await cdp.wait(gm, `!!document.querySelector('[role=dialog]') && document.querySelector('[role=dialog]').textContent.includes(${JSON.stringify(log.detail)})`);
    await shot(gm, `washer-log-${numberText.replaceAll(", ", "-")}`); await close();
  }
  await open("cupid-pair");
  for (const name of ["Target", "Other"]) await cdp.evaluate(gmB, `document.querySelector('[data-testid=phone-action-map] button[aria-label="${name}"]').click()`);
  await cdp.click(gmB, "Confirm"); await saved(state => state.playerEffects[id("Target")]?.includes("lover")); await close();
  await nextNight(1);
  await checkWasher("Santa");
  await open("secret-lover-check"); await choose(gmB, "Target");
  await saved(state => state.playerEffects[id("Lover")]?.includes("lover")); await close();
  await nextNight(2);
  for (const page of [gm, gmB]) await cdp.wait(page, "document.body.innerText.includes('call only, no action') && !document.querySelector('[data-phone-mode=secret-lover-check]')");
  await cdp.call("Page.reload", {}, gmB); await cdp.wait(gmB, "document.body.innerText.includes('call only, no action')");
  await cdp.call("Page.reload", {}, secret); await cdp.wait(secret, "document.body.innerText.includes('Night 3')");
  assert.equal(await cdp.evaluate(secret, "!!document.querySelector('[data-testid=phone-action-map]')"), false);
  assert.ok((await read()).checkpoint.state.playerEffects[id("Lover")].includes("lover"));
  await cdp.evaluate(gmB, "[...document.querySelectorAll('[data-script-line]')].find(line=>line.textContent.includes('call only, no action'))?.scrollIntoView({block:'center',behavior:'instant'})");
  await shot(gmB, "secret-lover-call-only");
  await open("evil-witch-poison"); await choose(gmB, "Washer"); await close();
  await checkWasher("Target");
  await open("santa-deliver"); await choose(santa, "Mother");
  await cdp.wait(gm, "document.querySelector('[role=dialog] [role=status]')?.textContent.includes('Naughty Kid')");
  await cdp.wait(santa, "document.querySelector('section [role=status]')?.textContent.includes('Santa chose Mother.')");
  assert.equal(await cdp.evaluate(santa, "/Naughty Kid|Nice Kid/.test(document.body.innerText) || !!document.querySelector('[role=status] img')"), false);
  await shot(gm, "santa-gm-naughty"); await shot(santa, "santa-player-naughty");
  await cdp.call("Page.reload", {}, santa); await cdp.wait(santa, "document.querySelector('section [role=status]')?.textContent.includes('Santa chose Mother.')");
  await close(); await nextNight(3);
  await open("santa-deliver", gmB); await choose(santa, "Washer");
  await cdp.wait(gmB, "document.querySelector('[role=dialog] [role=status]')?.textContent.includes('Nice Kid')");
  assert.equal(await cdp.evaluate(gmB, "getComputedStyle(document.querySelector('[role=dialog] [role=status]')).color"), "rgb(147, 197, 253)");
  await cdp.wait(santa, "document.querySelector('section [role=status]')?.textContent.includes('Santa chose Washer.')");
  assert.equal(await cdp.evaluate(santa, "/Naughty Kid|Nice Kid/.test(document.body.innerText) || !!document.querySelector('[role=status] img')"), false);
  await shot(gmB, "santa-gm-nice"); await shot(santa, "santa-player-nice");
  await close(gmB);
  async function action(page, name, actionId) {
    await cdp.call("Page.bringToFront", {}, page); await delay(500);
    for (let i = 0; i < 2; i++) { await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, page); await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, page); }
    await cdp.wait(page, `(() => {const b=document.querySelector('button[data-status-trigger][aria-label^="GM actions"][aria-label$=" ${name}"]');if(!b||document.querySelector('[aria-busy=true]'))return false;if(b.getAttribute('data-state')!=='open')b.click();return true;})()`);
    await cdp.contextAction(page, actionId);
    await cdp.wait(page, "!document.querySelector('[aria-busy=true]')");
  }
  await open("mother-of-werewolves-curse"); await choose(gmB, "Other"); await close();
  await saved(state => state.playerEffects[id("Other")]?.includes("cursed"));
  await action(gmB, "Mother", "manual-kill::manual");
  await saved(state => state.playerStatuses[id("Mother")] === "dead-this-night");
  assert.ok((await read()).checkpoint.state.playerEffects[id("Other")].includes("cursed"));
  await action(gm, "Mother", "manual-permanent::manual");
  const dead = await saved(state => state.permanentlyDead.includes(id("Mother")) && !state.playerEffects[id("Other")]?.includes("cursed"));
  await cdp.call("Page.reload", {}, gmB); await cdp.wait(gmB, ready);
  assert.ok(!(await read()).checkpoint.state.playerEffects[id("Other")].includes("cursed"));
  const deaths = dead.checkpoint.state.gameplay.attacks.events.filter(e => e.kind === "attack" && e.targetId === id("Mother") && !e.reverted);
  for (const attack of deaths) await action(gmB, "Mother", `revert:${attack.id}`);
  await saved(state => !state.permanentlyDead.includes(id("Mother")) && state.playerEffects[id("Other")]?.includes("cursed"));
  await action(gm, "Mother", "manual-permanent::manual");
  await saved(state => state.permanentlyDead.includes(id("Mother")));
  await action(gmB, "Mother", "manual-resurrect::manual");
  await saved(state => !state.permanentlyDead.includes(id("Mother")) && !state.playerEffects[id("Other")]?.includes("cursed"));
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log(`PASS (${hosted ? "disposable hosted Supabase" : "prepared offline LAN"}): two-GM Washerwoman delivered/log values, zero, poison, refresh; Santa list secrecy, GM styling, player recovery; Mother pending/permanent death, remote correction and resurrection.`);
} catch (error) {
  console.error("Character browser diagnostics", JSON.stringify(await diagnostics?.())); throw error;
} finally {
  await closeBrowser(cdp, browser); await lan?.close(); await stopLocalHostedApp(vite);
  if (hosted && roomId) await environment.rest(`rooms?id=eq.${roomId}`, { method: "DELETE" });
  await removeBrowserRunDirectory(temporary, "wotct-character-corrections-");
}
