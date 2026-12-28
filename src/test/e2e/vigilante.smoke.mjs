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
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-vigilante-"));
const captures = resolve(".build/verification/vigilante", hosted ? "hosted" : "lan");
const errors = [], externalRequests = [];
let lan, environment, vite, browser, cdp, base, gm, roomId;
try {
  if (hosted) {
    environment = localHostedEnvironment(resolve("."), 4211); base = environment.base;
    vite = await environment.start(resolve(".build/vigilante-hosted-app"));
  } else {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests, allowedOrigins: hosted ? [environment.api] : [] }));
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
    assert.fail("Expected state did not become durable");
  }
  const roles = { Vigilante: "v32", Wolf: "e01", Witch: "e02", Shaman: "e03", Fortune: "e04", Target: "v02", Other: "v11", Doomsayer: "t11" };
  const values = Object.keys(roles).map((name, seat_position) => ({ room_id: roomId, name, seat_position,
    is_traveller: false, traveller_state: null, traveller_role: null, traveller_alignment: null, character: null,
    ...(name === "Doomsayer" ? { is_traveller: true, traveller_state: "placed", traveller_role: "t11", traveller_alignment: "villager", character: "t11" } : {}) }));
  const players = hosted ? await environment.rest("players", { method: "POST", body: JSON.stringify(values) })
    : await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify({ table: "players", operation: "insert", values })})}).then(r=>r.json()).then(r=>r.data)`);
  const id = name => players.find(player => player.name === name).id;
  await cdp.click(gm, "Confirm & Assign Roles");
  const initial = await saved(state => state.rolesAssigned);
  initial.checkpoint.state.roleAssignments = Object.fromEntries(players.map(player => [player.id, roles[player.name]]));
  assert.equal((await rpc("commit_gm_checkpoint", { p_room_id: roomId, p_command: { id: "vigilante-fixture", expectedRevision: initial.revision, checkpoint: initial.checkpoint } })).status, "saved");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "(() => {if(document.body.innerText.includes('End Night 1'))return true;const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Send Roles to Players');if(b&&!b.disabled&&!document.querySelector('[aria-busy=true]'))b.click();return false})()");
  const phone = await cdp.page(`${base}/play/${id("Vigilante")}`);
  const gm2 = await cdp.page(`${base}/gm/${roomId}`, gm);
  await mkdir(captures, { recursive: true });
  const capture = async name => {
    await cdp.call("Page.bringToFront", {}, gm);
    const { data } = await cdp.call("Page.captureScreenshot", { format: "png" }, gm);
    await writeFile(resolve(captures, `${name}.png`), Buffer.from(data, "base64"));
  };
  const button = mode => `document.querySelector('button[data-phone-mode="${mode}"]')`;
  const open = async mode => {
    await cdp.call("Page.bringToFront", {}, gm);
    await cdp.wait(gm, `(() => {if(document.querySelector('[data-game-modal] [data-testid=phone-action-map]'))return true;const b=${button(mode)};if(b&&!b.disabled&&!document.querySelector('[aria-busy=true]'))b.click();return false})()`);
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
  const completeEarlier = async () => {
    for (let attempt = 0; attempt < 150; attempt++) {
      if (await cdp.evaluate(gm, "(() => {const b=[...document.querySelectorAll('[data-script-line]')].filter(line=>!line.querySelector('[data-phone-mode=vigilante-assassination]')).map(line=>line.querySelector('[data-line-checkbox]')).find(b=>b?.getAttribute('aria-checked')==='false');if(!b)return true;if(!document.querySelector('[aria-busy=true]'))b.click();return false})()")) return;
      await delay(100);
    }
    assert.fail("Earlier script lines did not complete");
  };
  const ignore = async () => {
    await cdp.wait(gm, "(() => {if([...document.querySelectorAll('[role=status]')].some(e=>e.textContent.includes('chose not to use this action')))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()==='Ignore');if(b&&!b.disabled&&!document.querySelector('[aria-busy=true]'))b.click();return false})()");
    await saved(state => Object.values(state.phoneSessions).some(session => session.mode === "vigilante-assassination" && session.ignored));
  };
  const nextNight = async number => {
    await cdp.call("Page.bringToFront", {}, gm);
    await cdp.wait(gm, `(() => {if(document.body.innerText.includes('Start Tribunal'))return true;const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='End Night ${number}');if(b&&!b.disabled&&!document.querySelector('[aria-busy=true]'))b.click();return false})()`);
    await saved(state => state.gameCyclePhase === "day");
    await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night");
    await cdp.wait(gm, `document.body.innerText.includes('End Night ${number + 1}')`);
  };
  assert.equal(await cdp.evaluate(gm, `!!${button("vigilante-assassination")}`), false, "Night 1 remains setup-only");
  await nextNight(1);
  assert.equal(await cdp.evaluate(gm, `${button("vigilante-assassination")}.disabled`), false, "Checkbox completion is not gameplay eligibility");
  assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-testid=phone-action-map]')"), false);
  await open("vigilante-assassination"); await close(gm);
  await row("Target"); await cdp.contextAction(gm, `manual-kill:role-v32:${id("Vigilante")}`);
  const vigilanteManual = await saved(state => state.killSources[id("Target")] === "v32");
  const vigilanteManualAttack = vigilanteManual.checkpoint.state.gameplay.attacks.events.find(e => e.kind === "attack" && e.source.mechanicalRole === "v32");
  await row("Target"); await cdp.contextAction(gm, `revert:${vigilanteManualAttack.id}`);
  await saved(state => state.playerStatuses[id("Target")] === "alive");
  // Doomsayer's manual source exists and uses the ordinary reversible attack.
  await row("Target");
  await cdp.revealContextAction(gm, `drag:role-t11:${id("Doomsayer")}`); await capture("doomsayer-menu");
  await cdp.contextAction(gm, `drag:role-t11:${id("Doomsayer")}`);
  const manual = await saved(state => state.killSources[id("Target")] === "t11");
  assert.equal(manual.checkpoint.state.travellerUses[id("Doomsayer")] ?? 0, 0);
  assert.equal(await cdp.evaluate(gm, `!!${button("vigilante-assassination")}`), false);
  const manualAttack = manual.checkpoint.state.gameplay.attacks.events.find(event => event.kind === "attack" && event.source.mechanicalRole === "t11");
  await row("Target"); await cdp.contextAction(gm, `revert:${manualAttack.id}`);
  await saved(state => state.playerStatuses[id("Target")] === "alive");
  await open("werewolf-hunt"); await choose(gm, "Target"); await cdp.click(gm, "Kill Manually"); await close(gm);
  await saved(state => state.killSources[id("Target")] === "e01");
  assert.equal(await cdp.evaluate(gm, `!!${button("vigilante-assassination")}`), false);
  await open("shaman-save"); await choose(gm, "Target"); await cdp.click(gm, "Confirm"); await close(gm);
  await saved(state => state.playerStatuses[id("Target")] === "alive");
  await completeEarlier();
  await cdp.wait(gm, `!${button("vigilante-assassination")}.disabled`);
  await cdp.click(gm, "End Night 2"); await delay(150);
  assert.equal((await read()).checkpoint.state.gameCyclePhase, "night", "Dawn cannot bypass an eligible unresolved Vigilante");
  await capture("final-script");
  await row("Target"); await cdp.revealContextAction(gm, `manual-kill:role-v32:${id("Vigilante")}`); await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);
  await open("vigilante-assassination");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "!!document.querySelector('[data-testid=phone-action-map]')");
  await cdp.call("Page.reload", {}, phone);
  await cdp.wait(phone, "!!document.querySelector('[data-testid=phone-action-map]')");
  await choose(phone, "Target"); await cdp.click(phone, "Confirm");
  const healthy = await saved(state => state.killSources[id("Target")] === "v32");
  const healthyAttack = healthy.checkpoint.state.gameplay.attacks.events.find(event => event.kind === "attack" && event.source.mechanicalRole === "v32" && !event.reverted);
  assert.equal(healthyAttack.targetId, id("Target"));
  await cdp.wait(gm2, "!!document.querySelector('[data-resolved-victims]')");
  await capture("healthy-modal"); await close(gm);
  await row("Target"); await cdp.contextAction(gm, `revert:${healthyAttack.id}`);
  await saved(state => state.playerStatuses[id("Target")] === "alive");
  await open("vigilante-assassination"); await ignore(); await close(gm);
  await nextNight(2);
  await open("evil-witch-poison"); await choose(gm, "Vigilante"); await cdp.click(gm, "Confirm"); await close(gm);
  await saved(state => Object.values(state.poisonTargetsBySource).includes(id("Vigilante")));
  await completeEarlier(); await open("vigilante-assassination");
  await cdp.call("Network.enable", {}, phone);
  await cdp.call("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, phone);
  await delay(200);
  await cdp.call("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, phone);
  await choose(phone, "Target"); await choose(gm2, "Target");
  await Promise.all([phone, gm2].map(screen => cdp.evaluate(screen, "[...document.querySelectorAll('button')].find(button=>button.textContent.trim()==='Confirm' && !button.disabled)?.click()")));
  const poisoned = await saved(state => state.gameplay.attacks.events.some(event => event.kind === "attack" && event.source.mechanicalRole === "v32"));
  const attacks = poisoned.checkpoint.state.gameplay.attacks.events.filter(event => event.kind === "attack" && event.source.mechanicalRole === "v32");
  assert.equal(attacks.length, 1); assert.notEqual(attacks[0].targetId, id("Target")); assert.notEqual(attacks[0].targetId, id("Vigilante"));
  const actualName = players.find(player => player.id === attacks[0].targetId).name;
  await cdp.wait(gm, `document.querySelector('[data-resolved-victims]')?.textContent.includes(${JSON.stringify(actualName)})`);
  assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-resolved-victims]')"), false);
  await capture("poisoned-modal");
  await cdp.call("Page.reload", {}, gm2);
  await cdp.wait(gm2, `document.querySelector('[data-resolved-victims]')?.textContent.includes(${JSON.stringify(actualName)})`);
  assert.equal((await read()).checkpoint.state.gameplay.attacks.events.filter(event => event.kind === "attack" && event.source.mechanicalRole === "v32").length, 1);
  await close(gm); await cdp.click(gm, "End Night 3");
  const dawn = await saved(state => state.gameCyclePhase === "day");
  assert.equal(dawn.checkpoint.state.permanentlyDead.includes(attacks[0].targetId), true);
  assert.equal(dawn.checkpoint.state.chronicle.some(entry => entry.kind === "dawn" && entry.name === actualName), true);
  await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night");
  await saved(state => state.nightNumber === 4 && state.gameCyclePhase === "night");
  await row("Target"); await cdp.contextAction(gm, "manual-kill::manual");
  await saved(state => state.killSources[id("Target")] === "manual");
  assert.equal(await cdp.evaluate(gm, `!!${button("vigilante-assassination")}`), false);
  await nextNight(4);
  await saved(state => state.nightNumber === 5 && state.gameCyclePhase === "night");
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log(`PASS ${hosted ? "hosted local" : "prepared LAN"}: Doomsayer menu/attribution/revert without charge; final Vigilante scheduling, phone healthy/decline/poison, one durable different victim, two GM views, refresh and dawn.`);
} finally {
  await closeBrowser(cdp, browser); await lan?.close();
  if (hosted && roomId) await environment.rest(`rooms?id=eq.${roomId}`, { method: "DELETE" });
  await stopLocalHostedApp(vite);
  await removeBrowserRunDirectory(temporary, "wotct-vigilante-");
}
