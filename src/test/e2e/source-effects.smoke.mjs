// Prepared offline application: real input adapters, failed commit, refresh and expiry.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = mkdtempSync(resolve(tmpdir(), "wotct-source-effects-"));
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
      if (body.name !== "commit_gm_checkpoint") return false;
      const command = body.args?.p_command;
      if (!command?.checkpoint?.state.sourceEffects.applications.some(a => a.source.mechanicalRole === "v24")) return false;
      if (fail || attempts.some(attempt => attempt.id === command.id)) attempts.push(command);
      if (!fail) return false;
      void client.call("Fetch.failRequest", { requestId, errorReason: "Aborted" }, message.sessionId).catch(e => errors.push(e.message));
      return true;
    },
  }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "location.pathname.startsWith('/gm/') && !!document.querySelector('input[data-game-mode=beginner]')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const read = readLanCheckpoint(roomId);
  const roster = await cdp.evaluate(gm, `(async () => {
    const response = await fetch('/api/lan/query', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({table:'players',operation:'insert',values:
      ['Wine','Witch','Target','Saviour','Gypsy','Wolf','Villager','Evil Cupid'].map((name,seat_position)=>({room_id:${JSON.stringify(roomId)},name,seat_position}))}) });
    const result=await response.json(); if(result.error) throw new Error('Fixture insertion failed'); return result.data;
  })()`);
  // Read the roster independently because inserts may return no representation.
  const players = roster?.length ? roster : await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',filters:[['room_id',${JSON.stringify(roomId)}]],order:'seat_position'})}).then(r=>r.json()).then(r=>r.data)`);
  await cdp.click(gm, "Confirm & Assign Roles");
  await cdp.wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  const roles = ["v24", "e02", "v01", "v17", "v12", "e01", "v01", "m05"];
  await deliverFixtureRoles(cdp, gm, roomId, Object.fromEntries(players.map((p, index) => [p.id, roles[index]])));
  const targetId = players.find(p => p.name === "Target").id;
  const drag = async (source, targetName = "Target") => {
    await cdp.wait(gm, "document.querySelectorAll('div.bg-card.border.rounded-lg.p-2').length >= 8");
    await cdp.evaluate(gm, `(() => { const rows=[...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')];
      const source=rows.find(r=>r.textContent.includes(${JSON.stringify(source)})); const target=rows.find(r=>r.textContent.includes(${JSON.stringify(targetName)}));
      const dataTransfer=new DataTransfer(); source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer})); target.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer})); })()`);
  };
  const saved = () => cdp.evaluate(gm, `(${read}).then(r=>r.checkpoint.state)`);
  await cdp.click(gm, "End Night 1");
  await cdp.click(gm, "Start Tribunal");
  await cdp.wait(gm, "document.body.innerText.includes('Next Night')");
  await cdp.click(gm, "Next Night");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  fail = true;
  await drag("Wine");
  await cdp.wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.equal((await saved()).sourceEffects.applications.length, 0);
  fail = false;
  await drag("Wine");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.sourceEffects.applications.some(a=>a.source.mechanicalRole==='v24'))`);
  assert.ok(attempts.length >= 2);
  assert.ok(attempts.every(command => JSON.stringify(command) === JSON.stringify(attempts[0])), "Retry changed the resolved command");
  await drag("Witch");
  await cdp.wait(gm, `(${read}).then(r=>Object.values(r.checkpoint.state.poisonTargetsBySource).filter(id=>id===${JSON.stringify(targetId)}).length===2)`);
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  assert.equal(Object.values((await saved()).poisonTargetsBySource).length, 2);
  // A renewed selection is a distinct current-cycle use, never a toggle-off.
  await drag("Wine");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.sourceEffects.applications.filter(a=>a.source.mechanicalRole==='v24'&&a.effect==='poison').length===2)`);
  let state = await saved();
  assert.equal(Object.values(state.poisonTargetsBySource).length, 2);
  assert.ok(state.playerEffects[targetId].includes("immunity_full"));
  await cdp.click(gm, "End Night 2");
  await cdp.click(gm, "Start Tribunal");
  await cdp.wait(gm, "document.body.innerText.includes('Next Night')");
  await cdp.click(gm, "Next Night");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 3')");
  state = await saved();
  assert.ok(!state.playerEffects[targetId].includes("immunity_full"));
  assert.equal(Object.values(state.poisonTargetsBySource).length, 1, "Vintner poison outlived its boundary");
  assert.equal(state.sourceEffects.applications.find(a => a.effect === "poison" && !a.ended).source.mechanicalRole, "e02");
  await drag("Witch", "Evil Cupid");
  await cdp.wait(gm, `(${read}).then(r=>Object.values(r.checkpoint.state.poisonTargetsBySource).includes(${JSON.stringify(players.find(p=>p.name==='Evil Cupid').id)}))`);
  await drag("Evil Cupid");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.playerEffects[${JSON.stringify(targetId)}]?.includes('enemy'))`);
  await drag("Evil Cupid", "Villager");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.playerEffects[${JSON.stringify(players.find(p=>p.name==='Villager').id)}]?.includes('enemy'))`);
  await cdp.evaluate(gm, `([...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.textContent.includes('Target'))).click()`);
  assert.equal(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-context-action]')].some(b=>b.dataset.contextAction.includes('poison')&&b.dataset.contextAction.includes('manual'))"), false);
  await cdp.contextAction(gm, "manual-kill::manual");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.playerStatuses[${JSON.stringify(targetId)}]==='dead-this-night')`);
  await cdp.click(gm, "End Night 3");
  await cdp.click(gm, "Start Tribunal");
  await cdp.wait(gm, "document.body.innerText.includes('Next Night')");
  await cdp.click(gm, "Next Night");
  await cdp.wait(gm, "!!document.querySelector('[data-phone-mode=evil-cupid-replace]')");
  assert.equal(externalRequests.length, 0);
  assert.equal(errors.length, 0, errors.join("\n"));
  console.log("Source effects passed: real GM drags, identical failed-write retry, overlapping poison, renewal, refresh, Vintner expiry, poisoned Evil Cupid and death-history replacement in prepared offline LAN.");
} finally {
  await closeBrowser(cdp, browser);
  await lan?.close();
  await removeBrowserRunDirectory(temporary, "wotct-source-effects-");
}
