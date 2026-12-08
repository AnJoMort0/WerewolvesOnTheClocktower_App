// Real GM controls/drags and private phone projections on the prepared offline app.
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = mkdtempSync(resolve(tmpdir(), "wotct-objectives-"));
const errors = [], externalRequests = [], attempts = [];
let browser, cdp, lan, base, fail = false;
try {
  lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
  await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${lan.server.address().port}`;
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests,
    interceptRequest: (message, client) => {
      const { request, requestId } = message.params;
      if (!request.url.endsWith("/api/lan/rpc") || request.method !== "POST") return false;
      const body = JSON.parse(request.postData || "{}");
      const command = body.args?.p_command;
      if (body.name !== "commit_gm_checkpoint" || !command?.checkpoint?.state.objectiveActions.some(a => a.source)) return false;
      if (fail || attempts.some(a => a.id === command.id)) attempts.push(command);
      if (!fail) return false;
      void client.call("Fetch.failRequest", { requestId, errorReason: "Aborted" }, message.sessionId).catch(e => errors.push(e.message));
      return true;
    },
  }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')");
  await cdp.call("Page.reload", {}, gm); await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "location.pathname.startsWith('/gm/') && !!document.querySelector('input[data-game-mode=beginner]')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const read = readLanCheckpoint(roomId);
  await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',operation:'insert',values:
    ['Harlot','White','Target','Dog','Wolf','Villager','Witch','Hunter'].map((name,seat_position)=>({room_id:${JSON.stringify(roomId)},name,seat_position}))})})`);
  const players = await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',filters:[['room_id',${JSON.stringify(roomId)}]],order:'seat_position'})}).then(r=>r.json()).then(r=>r.data)`);
  const id = name => players.find(p => p.name === name).id;
  const saved = () => cdp.evaluate(gm, `(${read}).then(r=>r.checkpoint.state)`);
  await cdp.click(gm, "Confirm & Assign Roles");
  await cdp.wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  const roles = ["t08", "s02", "v01", "a02", "e01", "v02", "e02", "v08"];
  await deliverFixtureRoles(cdp, gm, roomId, Object.fromEntries(players.map((p, i) => [p.id, roles[i]])));
  const row = name => `([...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.querySelector('span.font-body.text-sm.flex-1')?.textContent===${JSON.stringify(name)}))`;
  const status = async name => {
    await cdp.evaluate(gm, "document.activeElement?.blur()");
    await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 }, gm);
    for (let index = 0; index < 3; index++) {
      await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, gm);
      await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, gm);
      await delay(220);
    }
    await cdp.wait(gm, "!document.querySelector('[data-radix-popper-content-wrapper]')");
    await cdp.wait(gm, `!!${row(name)} && !document.querySelector('[aria-busy=true]')`);
    await cdp.evaluate(gm, `${row(name)}.click()`);
  };
  const drag = async (source, target) => {
    await cdp.wait(gm, `!!${row(source)} && !!${row(target)}`);
    await cdp.evaluate(gm, `(() => { const dataTransfer=new DataTransfer();
      ${row(source)}.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer}));
      ${row(target)}.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer})); })()`);
  };
  const permanentKill = async name => {
    await status(name); await cdp.contextAction(gm, "manual-kill::manual");
    await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.playerStatuses[${JSON.stringify(id(name))}]==='dead-this-night')`);
    await status(name); await cdp.contextAction(gm, "manual-permanent::manual");
    await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.permanentlyDead.includes(${JSON.stringify(id(name))}))`);
  };
  await cdp.wait(gm, `(${read}).then(r=>{ if(r.checkpoint.state.gameCyclePhase==='day') return true;
    [...document.querySelectorAll('button')].find(b=>!b.disabled&&b.textContent.trim()==='End Night 1')?.click(); return false; })`);
  await status("Harlot"); await cdp.contextAction(gm, `objective:s02:${id("White")}`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.objectiveSupportTargets[${JSON.stringify(id("Harlot"))}]===${JSON.stringify(id("White"))})`);
  // D23 excludes Traveller owners; follow an eligible character whose objective Harlot changes.
  await drag("Dog", "Target");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.dogWolfStates[${JSON.stringify(id("Dog"))}]?.ownerPlayerId===${JSON.stringify(id("Target"))})`);
  const dogPhone = await cdp.page(`${base}/play/${id("Dog")}`);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, dogPhone);
  await cdp.wait(dogPhone, "!!document.querySelector('button[aria-label*=\"win with the Village\"]')");
  fail = true; await drag("Harlot", "Target");
  await cdp.wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.equal((await saved()).alignmentOverrides[id("Target")], undefined);
  fail = false; await drag("Harlot", "Target");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.objectiveActions.some(a=>a.source?.playerId===${JSON.stringify(id("Harlot"))}))`);
  assert.ok(attempts.length >= 2);
  assert.ok(attempts.every(command => JSON.stringify(command) === JSON.stringify(attempts[0])), "Objective retry changed its resolved command");
  let state = await saved(); const action = state.objectiveActions.find(a => a.source);
  assert.equal(state.objectiveSupportTargets[id("Target")], id("White"));
  assert.equal(state.gameLogEvents.filter(l => l.actionId === action.id && l.action === "role_action").length, 1);
  assert.ok(state.usedTravellerPowerIds.includes(id("Harlot")));
  const targetPhone = await cdp.page(`${base}/play/${id("Target")}`);
  await cdp.wait(dogPhone, "!!document.querySelector('button[aria-label*=\"your survival is optional\"][aria-label*=White]')");
  await cdp.wait(targetPhone, "!!document.querySelector('button[aria-label*=\"your survival is optional\"][aria-label*=White]')");
  const privateOther = await cdp.page(`${base}/play/${id("Villager")}`);
  await cdp.wait(privateOther, "!!document.querySelector('button[aria-label^=\"Current objective\"]')");
  assert.equal(await cdp.evaluate(privateOther, "!!document.querySelector('button[aria-label*=\"your survival is optional\"]')"), false);
  await cdp.call("Page.reload", {}, gm); await cdp.wait(gm, "document.body.innerText.includes('Start Tribunal')");
  await status("Target");
  await cdp.contextAction(gm, `revert:${action.id}`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.objectiveActions.find(a=>a.id===${JSON.stringify(action.id)})?.reverted)`);
  state = await saved();
  assert.equal(state.alignmentOverrides[id("Target")], undefined);
  assert.equal(state.usedTravellerPowerIds.includes(id("Harlot")), false);
  assert.equal(state.gameLogEvents.some(l => l.actionId === action.id), false);
  await cdp.wait(targetPhone, "!document.querySelector('button[aria-label*=\"your survival is optional\"]')");
  // Two subsequent owner changes propagate to a phone even after the owner's permanent death.
  await permanentKill("Target");
  await status("Target"); await cdp.contextAction(gm, "objective:e02:");
  await cdp.wait(dogPhone, "!!document.querySelector('button[aria-label*=\"win with the Werewolves\"]')");
  state = await saved();
  const manualObjective = state.objectiveActions.find(a => !a.source && !a.reverted && a.targetId === id("Target") && a.after.role === "e02");
  await status("Target"); await cdp.revealContextAction(gm, `revert:${manualObjective.id}`);
  assert.equal(await cdp.evaluate(gm, `document.querySelector('[data-attack-id="${manualObjective.id}"]').dataset.contextSlot`), "objective:e02:");
  assert.equal(await cdp.evaluate(gm, "!!document.querySelector('[data-context-action=\"objective:e02:\"]')"), false);
  await cdp.contextAction(gm, `revert:${manualObjective.id}`);
  await cdp.wait(dogPhone, "!!document.querySelector('button[aria-label*=\"win with the Village\"]')");
  await status("Target"); await cdp.contextAction(gm, "objective:e02:");
  await cdp.wait(dogPhone, "!!document.querySelector('button[aria-label*=\"win with the Werewolves\"]')");
  await status("Target"); await cdp.contextAction(gm, "objective:v01:");
  await cdp.wait(dogPhone, "!!document.querySelector('button[aria-label*=\"win with the Village\"]')");
  await cdp.call("Page.reload", {}, dogPhone);
  await cdp.wait(dogPhone, "!!document.querySelector('button[aria-label*=\"win with the Village\"]')");
  await status("Target"); await cdp.contextAction(gm, `objective:s02:${id("White")}`);
  await cdp.wait(dogPhone, "!!document.querySelector('button[aria-label*=\"your survival is optional\"]')");
  for (const name of ["Wolf", "Villager", "Witch", "Hunter"]) {
    await permanentKill(name);
    // With no Evil Werewolves, Village can finish before White's objective is
    // fulfilled. Continue this fixture through the GM's ordinary decline flow.
    if (name !== "Hunter") {
      await cdp.wait(gm, "document.body.innerText.includes('Village Victory') && document.body.innerText.includes('No, continue')");
      await cdp.click(gm, "No, continue");
      await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.declinedAutomaticVictory?.kind==='village')`);
    }
  }
  await cdp.wait(gm, "document.body.innerText.includes('White Werewolf Victory') && document.body.innerText.includes('No, continue')");
  await cdp.click(gm, "No, continue");
  await cdp.wait(gm, "!document.body.innerText.includes('No, continue')");
  await permanentKill("Dog");
  await cdp.wait(gm, "document.body.innerText.includes('No, continue')");
  await cdp.click(gm, "No, continue");
  // A legitimate return is another relevant permanent-life change.
  await status("Dog"); await cdp.contextAction(gm, "manual-resurrect::manual");
  await cdp.wait(gm, "document.body.innerText.includes('No, continue')");
  await cdp.click(gm, "Yes, end it");
  await cdp.wait(dogPhone, "document.body.innerText.includes('Victory!')");
  await cdp.wait(privateOther, "document.body.innerText.includes('Defeat')");
  const conclusion = await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'rooms',filters:[['id',${JSON.stringify(roomId)}]]})}).then(r=>r.json()).then(r=>r.data[0].game_over_state)`);
  for (const name of ["White", "Harlot", "Dog", "Target"]) assert.equal(conclusion.perPlayer[id(name)], "victory");
  assert.equal(conclusion.perPlayer[id("Villager")], "defeat");
  assert.equal(externalRequests.length, 0); assert.equal(errors.length, 0, errors.join("\n"));
  console.log("Objectives passed: identified controls, private phones, real Harlot drag, identical failed-write retry, linked use/log/correction after refresh, repeated Dog updates after owner death, declined victory reconsidered after death/return, and correct living/dead supporter outcomes; no external requests.");
} finally {
  await closeBrowser(cdp, browser); await lan?.close();
  await removeBrowserRunDirectory(temporary, "wotct-objectives-");
}
