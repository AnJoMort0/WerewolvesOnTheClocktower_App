// End-to-end smoke check for Butler (v33) on prepared LAN or disposable local Supabase (--hosted).
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment, stopLocalHostedApp } from "./helpers/localSupabase.mjs";

const hosted = process.argv.includes("--hosted");
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-butler-"));
const errors = [], externalRequests = [];
let lan, environment, vite, browser, cdp, base, gm, roomId;

try {
  if (hosted) {
    environment = localHostedEnvironment(resolve("."), 4215);
    base = environment.base;
    vite = await environment.start(resolve(".build/butler-hosted-app"));
  } else {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, {
    base,
    errors,
    externalRequests,
    allowedOrigins: hosted ? [environment.api] : [],
  }));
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
      const current = await read();
      if (current.checkpoint && predicate(current.checkpoint.state)) return current;
      await delay(100);
    }
    assert.fail("Expected Butler state did not become durable");
  }

  // Seat order puts Wolf (seat 3) directly next to Bear (seat 2).
  // NormalNight Villager/non-Traveller order: Raven (#1) -> Bear (#2 = Master) -> Priest (#3).
  // Good Traveller Gambler (t02) comes before Raven in normalNight and must be IGNORED.
  const ordered = [
    ["Butler", "v33"],
    ["Raven", "v03"],
    ["Bear", "v02"],
    ["Wolf", "e01"],
    ["Witch", "e02"],
    ["Illusionist", "a06"],
    ["Shaman", "e03"],
    ["Fortune", "e04"],
    ["Priest", "v25"],
    ["Gambler", "t02"],
  ];
  const values = ordered.map(([name, role], seat_position) => ({
    room_id: roomId,
    name,
    seat_position,
    is_traveller: role === "t02",
    traveller_state: role === "t02" ? "placed" : null,
    traveller_role: role === "t02" ? "t02" : null,
    traveller_alignment: role === "t02" ? "villager" : null,
    character: role === "t02" ? "t02" : null,
  }));
  const players = hosted
    ? await environment.rest("players", { method: "POST", body: JSON.stringify(values) })
    : await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify({ table: "players", operation: "insert", values })})}).then(r=>r.json()).then(r=>r.data)`);
  const id = name => players.find(player => player.name === name).id;

  await cdp.click(gm, "Confirm & Assign Roles");
  const initial = await saved(state => state.rolesAssigned);
  initial.checkpoint.state.roleAssignments = Object.fromEntries(ordered.map(([name, role]) => [id(name), role]));
  assert.equal((await rpc("commit_gm_checkpoint", {
    p_room_id: roomId,
    p_command: { id: "butler-fixture", expectedRevision: initial.revision, checkpoint: initial.checkpoint },
  })).status, "saved");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "(() => {if(document.body.innerText.includes('End Night 1'))return true;const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Send Roles to Players');if(b&&!b.disabled&&!document.querySelector('[aria-busy=true]'))b.click();return false})()");

  // Open public Room Display, Butler phone, Bear phone, and a second GM tab.
  const display = await cdp.page(`${base}/display/${roomId}`);
  const butlerPhone = await cdp.page(`${base}/play/${id("Butler")}`);
  const bearPhone = await cdp.page(`${base}/play/${id("Bear")}`);
  const gm2 = await cdp.page(`${base}/gm/${roomId}`, gm);

  const row = async (screen, name) => {
    await cdp.call("Page.bringToFront", {}, screen);
    await cdp.wait(screen, `(() => {const b=document.querySelector('button[data-status-trigger][aria-label^="GM actions"][aria-label$=" ${name}"]');if(!b||document.querySelector('[aria-busy=true]'))return false;if(b.dataset.state==='open')return true;b.scrollIntoView({block:'center'});b.click();return false})()`);
  };
  const closePopover = async screen => {
    await cdp.call("Page.bringToFront", {}, screen);
    await cdp.evaluate(screen, "document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
    await delay(100);
  };

  // Night 1: inactive — no master script annotation, no master icon, no Butler phone modal.
  await cdp.call("Page.bringToFront", {}, gm);
  assert.equal(await cdp.evaluate(gm, "document.querySelectorAll('[data-butler-master]').length"), 0, "Night 1 must be inactive");
  assert.equal(await cdp.evaluate(gm, "document.querySelectorAll('[data-status-icon=\"master\"]').length"), 0, "No Master icon on Night 1");
  assert.equal(await cdp.evaluate(butlerPhone, "!!document.querySelector('[data-testid=phone-action-map]')"), false, "No Butler phone modal on Night 1");

  // Advance to Night 2.
  await cdp.wait(gm, "(() => {if(document.body.innerText.includes('Start Tribunal'))return true;const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='End Night 1');if(b&&!b.disabled&&!document.querySelector('[aria-busy=true]'))b.click();return false})()");
  await saved(state => state.gameCyclePhase === "day");
  await cdp.click(gm, "Start Tribunal");
  await cdp.click(gm, "Next Night");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  await cdp.wait(gm, "document.querySelectorAll('[data-butler-master]').length === 1");

  // Verify Master line is Bear with accompaniment phrase, NO independent Butler line or modal.
  const phrase = "The Butler wakes up alongside his master to assist them.";
  const masterText = await cdp.evaluate(gm, "document.querySelector('[data-butler-master]').textContent");
  assert.ok(masterText.includes("The Bear growls."), `Expected healthy Bear growls, got: ${masterText}`);
  assert.ok(masterText.includes(phrase), `Expected Butler assist phrase, got: ${masterText}`);
  assert.equal(await cdp.evaluate(gm, "document.querySelector('[data-butler-master]').hasAttribute('data-script-poisoned')"), false);
  assert.equal(await cdp.evaluate(gm, "document.querySelectorAll('[data-script-line]').length === [...document.querySelectorAll('[data-script-line]')].filter(l=>l.hasAttribute('data-butler-master')||!l.textContent.includes('Butler')).length"), true, "No independent Butler script line");
  assert.equal(await cdp.evaluate(gm, "document.querySelectorAll('[data-status-icon=\"master\"]').length"), 2, "Master icon shown in both GM circle and GM roster");
  assert.equal(await cdp.evaluate(butlerPhone, "!!document.querySelector('[data-testid=phone-action-map]')"), false, "No Butler phone modal on Night 2");
  assert.equal(await cdp.evaluate(bearPhone, "document.querySelectorAll('[data-status-icon=\"master\"]').length"), 0, "Master icon hidden from player phone");
  assert.equal(await cdp.evaluate(display, "document.querySelectorAll('[data-status-icon=\"master\"]').length"), 0, "Master icon hidden from public Room Display");

  // Healthy Butler + Poisoned Bear -> Bear stays Normal ("growls"), genuine poison icon preserved.
  await row(gm, "Bear");
  await cdp.contextAction(gm, `drag:poison:${id("Witch")}`);
  await saved(state => Object.values(state.poisonTargetsBySource).includes(id("Bear")));
  await closePopover(gm);
  const shieldedText = await cdp.evaluate(gm, "document.querySelector('[data-butler-master]').textContent");
  assert.ok(shieldedText.includes("The Bear growls."), `Expected shielded Bear to growl, got: ${shieldedText}`);
  assert.equal(await cdp.evaluate(gm, "document.querySelector('[data-butler-master]').hasAttribute('data-script-poisoned')"), false, "Shielded Master script line must not appear poisoned");
  assert.equal(await cdp.evaluate(gm, "document.querySelectorAll('[data-status-icon=\"poison\"]').length >= 2"), true, "Genuine poison badge must remain visible");

  // Poisoned Butler + Healthy Bear -> Bear acts Poisoned ("does not growl"), NO genuine poison badge on Bear!
  await row(gm, "Butler");
  await cdp.contextAction(gm, `drag:poison:${id("Witch")}`);
  await saved(state => Object.values(state.poisonTargetsBySource).includes(id("Butler")) && !Object.values(state.poisonTargetsBySource).includes(id("Bear")));
  await closePopover(gm);
  await cdp.wait(gm, "document.querySelector('[data-butler-master]').hasAttribute('data-script-poisoned')");
  const poisonedText = await cdp.evaluate(gm, "document.querySelector('[data-butler-master]').textContent");
  assert.ok(poisonedText.includes("The Bear does not growl."), `Expected poisoned Butler to compromise Bear, got: ${poisonedText}`);
  assert.ok(poisonedText.includes(phrase));
  const afterButlerPoison = await read();
  assert.equal(Object.values(afterButlerPoison.checkpoint.state.poisonTargetsBySource).includes(id("Bear")), false, "Must never add fake genuine poison to Master");

  // Master with Illusion (while Butler is poisoned) -> Illusion always wins ("confused")!
  await row(gm, "Wolf");
  await cdp.contextAction(gm, `drag:illusion:${id("Illusionist")}`);
  await saved(state => Object.values(state.illusionTargetsBySource).includes(id("Wolf")));
  await closePopover(gm);
  await cdp.wait(gm, "document.querySelector('[data-butler-master]').textContent.includes('The Bear is confused.')");

  // Refresh + concurrent second GM tab recovery consistency (no double-counting).
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "document.querySelectorAll('[data-butler-master]').length === 1");
  await cdp.call("Page.bringToFront", {}, gm2);
  await cdp.call("Page.reload", {}, gm2);
  await cdp.wait(gm2, "document.querySelectorAll('[data-butler-master]').length === 1");
  assert.equal(await cdp.evaluate(gm2, "document.querySelectorAll('[data-status-icon=\"master\"]').length"), 2);
  assert.ok((await cdp.evaluate(gm2, "document.querySelector('[data-butler-master]').textContent")).includes("The Bear is confused."));

  // End Night 2 -> Master cleared in UI and checkpoint.
  await cdp.call("Page.bringToFront", {}, gm);
  await cdp.wait(gm, "(() => {if(document.body.innerText.includes('Start Tribunal'))return true;const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='End Night 2');if(b&&!b.disabled&&!document.querySelector('[aria-busy=true]'))b.click();return false})()");
  const ended = await saved(state => state.gameCyclePhase === "day" && state.butlerNight.masterPlayerId === null);
  assert.equal(ended.checkpoint.state.butlerNight.night, null);
  assert.equal(await cdp.evaluate(gm, "document.querySelectorAll('[data-status-icon=\"master\"]').length"), 0, "Master icon cleared at dawn");

  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  console.log(`Butler ${hosted ? "hosted" : "LAN"} smoke check passed.`);
} finally {
  if (browser || cdp) await closeBrowser(cdp, browser);
  if (lan) await new Promise(done => lan.server.close(done));
  if (vite) await stopLocalHostedApp(vite);
  await removeBrowserRunDirectory(temporary, "wotct-butler-");
}
