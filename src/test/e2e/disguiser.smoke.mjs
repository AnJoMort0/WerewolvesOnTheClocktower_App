// End-to-end smoke check for Disguiser Werewolf (m10) on prepared LAN.
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-disguiser-"));
const errors = [], externalRequests = [];
let lan, browser, cdp, base, gm, roomId;

try {
  lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
  await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${lan.server.address().port}`;

  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, {
    base,
    errors,
    externalRequests,
    allowedOrigins: [],
  }));
  gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','default')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('.game-mode-selector')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");

  const rpc = (name, args) => cdp.evaluate(gm, `fetch('/api/lan/rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify({ name, args })})}).then(r=>r.json()).then(r=>{if(r.error)throw Error(r.error.message);return r.data})`);
  const read = () => rpc("read_gm_checkpoint", { p_room_id: roomId });
  async function saved(predicate) {
    for (let attempt = 0; attempt < 100; attempt++) {
      const current = await read();
      if (current.checkpoint && predicate(current.checkpoint.state)) return current;
      await delay(100);
    }
    assert.fail("Expected Disguiser state did not become durable");
  }

  const ordered = [
    ["Disguiser", "m10"],
    ["Wolf", "e01"],
    ["Bear", "v02"],
    ["Raven", "v03"],
    ["Witch", "e02"],
    ["Shaman", "e03"],
    ["Fortune", "e04"],
    ["Monkey", "v26"],
    ["Priest", "v25"],
    ["Illusionist", "m11"],
  ];
  const values = ordered.map(([name], seat_position) => ({ room_id: roomId, name, seat_position }));
  const players = await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify({ table: "players", operation: "insert", values })})}).then(r=>r.json()).then(r=>r.data)`);
  const id = name => players.find(player => player.name === name).id;

  await cdp.click(gm, "Confirm & Assign Roles");
  const initial = await saved(state => state.rolesAssigned);
  initial.checkpoint.state.roleAssignments = Object.fromEntries(ordered.map(([name, role]) => [id(name), role]));
  assert.equal((await rpc("commit_gm_checkpoint", {
    p_room_id: roomId,
    p_command: { id: "disguiser-fixture", expectedRevision: initial.revision, checkpoint: initial.checkpoint },
  })).status, "saved");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "(() => {if(document.body.innerText.includes('End Night 1'))return true;const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Send Roles to Players');if(b&&!b.disabled&&!document.querySelector('[aria-busy=true]'))b.click();return false})()");

  const display = await cdp.page(`${base}/display/${roomId}`);
  const disguiserPhone = await cdp.page(`${base}/play/${id("Disguiser")}`);
  const monkeyPhone = await cdp.page(`${base}/play/${id("Monkey")}`);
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

  // Night 1: no standalone Disguiser script line, no disguise icon yet.
  await cdp.call("Page.bringToFront", {}, gm);
  assert.equal(await cdp.evaluate(gm, "document.querySelectorAll('[data-status-icon=\"disguise\"]').length"), 0);
  assert.equal(await cdp.evaluate(disguiserPhone, "!!document.querySelector('[data-testid=phone-action-map]')"), false);

  // Advance to Night 2.
  await cdp.wait(gm, "(() => {if(document.body.innerText.includes('Start Tribunal'))return true;const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='End Night 1');if(b&&!b.disabled&&!document.querySelector('[aria-busy=true]'))b.click();return false})()");
  await saved(state => state.gameCyclePhase === "day");
  await cdp.click(gm, "Start Tribunal");
  await cdp.click(gm, "Next Night");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");

  // Werewolves hunt Bear -> Disguise icon appears automatically on Bear (GM circle + roster only).
  await row(gm, "Bear");
  await cdp.contextAction(gm, "drag:kill:manual");
  const hunted = await saved(state => state.disguiser.stack.length === 1 && state.disguiser.stack[0].targetPlayerId === id("Bear"));
  assert.equal(hunted.checkpoint.state.disguiser.stack[0].roleId, "v02");
  await closePopover(gm);
  await cdp.wait(gm, "document.querySelectorAll('[data-status-icon=\"disguise\"]').length === 2");
  assert.equal(await cdp.evaluate(monkeyPhone, "document.querySelectorAll('[data-status-icon=\"disguise\"]').length"), 0, "Disguise icon must be hidden on player phones");
  assert.equal(await cdp.evaluate(display, "document.querySelectorAll('[data-status-icon=\"disguise\"]').length"), 0, "Disguise icon must be hidden on Shared Display");

  // Manual popover override: move Disguise to Raven, then confirm refresh & second GM tab match.
  await row(gm, "Raven");
  await cdp.contextAction(gm, "disguise");
  const overridden = await saved(state => state.disguiser.stack.length === 1 && state.disguiser.stack[0].targetPlayerId === id("Raven"));
  assert.equal(overridden.checkpoint.state.disguiser.stack[0].roleId, "v03");
  await closePopover(gm);

  // Also verify dead player supports Disguise toggle.
  await row(gm, "Fortune");
  await cdp.contextAction(gm, "manual-permanent::manual");
  await saved(state => state.permanentlyDead.includes(id("Fortune")));
  await closePopover(gm);
  await row(gm, "Fortune");
  await cdp.contextAction(gm, "disguise");
  await saved(state => state.disguiser.stack.length === 1 && state.disguiser.stack[0].targetPlayerId === id("Fortune"));
  await closePopover(gm);

  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "document.querySelectorAll('[data-status-icon=\"disguise\"]').length === 2");
  await cdp.call("Page.bringToFront", {}, gm2);
  await cdp.call("Page.reload", {}, gm2);
  await cdp.wait(gm2, "document.querySelectorAll('[data-status-icon=\"disguise\"]').length === 2");

  // Clear Disguise via popover on dead Fortune.
  await row(gm, "Fortune");
  await cdp.contextAction(gm, "disguise");
  await saved(state => state.disguiser.stack.length === 0);
  await closePopover(gm);
  await cdp.wait(gm, "document.querySelectorAll('[data-status-icon=\"disguise\"]').length === 0");

  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  console.log("Disguiser LAN smoke check passed.");
} finally {
  if (browser || cdp) await closeBrowser(cdp, browser);
  if (lan) await new Promise(done => lan.server.close(done));
  await removeBrowserRunDirectory(temporary, "wotct-disguiser-");
}
