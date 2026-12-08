// Prepared offline app: real use controls, approved queued return, failed write and refresh.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = mkdtempSync(resolve(tmpdir(), "wotct-return-actions-"));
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
      if (body.name !== "commit_gm_checkpoint" || !command?.checkpoint?.state.returnActions.some(a => a.kind === "angel")) return false;
      if (fail || attempts.some(a => a.id === command.id)) attempts.push(command);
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
  await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',operation:'insert',values:
    ['Angel','Judge','Wolf','Villager','Accuser','Fox','Monkey','Robber'].map((name,seat_position)=>({room_id:${JSON.stringify(roomId)},name,seat_position}))})})`);
  const players = await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',filters:[['room_id',${JSON.stringify(roomId)}]],order:'seat_position'})}).then(r=>r.json()).then(r=>r.data)`);
  await cdp.click(gm, "Confirm & Assign Roles");
  await cdp.wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  const roles = ["v18", "v13", "e01", "v01", "v14", "v04", "v26", "a05"];
  await deliverFixtureRoles(cdp, gm, roomId, Object.fromEntries(players.map((p, i) => [p.id, roles[i]])));
  const judge = players.find(p => p.name === "Judge"), angel = players.find(p => p.name === "Angel");
  const saved = () => cdp.evaluate(gm, `(${read}).then(r=>r.checkpoint.state)`);
  const row = name => `([...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.textContent.includes(${JSON.stringify(name)})))`;
  const status = async name => { await cdp.wait(gm, `!!${row(name)}`); await cdp.evaluate(gm, `${row(name)}.click()`); };
  // Role delivery and initial timer recovery can still be settling when the button appears.
  // Click only the old phase's exact control; after commit it no longer exists.
  await cdp.wait(gm, `(${read}).then(r=>{ if(r.checkpoint.state.gameCyclePhase==='day') return true;
    [...document.querySelectorAll('button')].find(b=>!b.disabled&&b.textContent.trim()==='End Night 1')?.click(); return false; })`);
  await cdp.wait(gm, "document.body.innerText.includes('Start Tribunal')");
  // Both Judge charges are consumed before the legitimate return.
  await cdp.evaluate(gm, `${row("Judge")}.querySelectorAll('button[role=checkbox]')[1].click()`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.judgeCharges===2)`);
  await status("Judge"); await cdp.contextAction(gm, "manual-kill::manual");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.playerStatuses[${JSON.stringify(judge.id)}]==='dead-this-night')`);
  await status("Judge"); await cdp.contextAction(gm, "manual-permanent::manual");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.permanentlyDead.includes(${JSON.stringify(judge.id)}))`);
  const phone = await cdp.page(`${base}/play/${angel.id}`);
  await cdp.wait(phone, "document.body.innerText.includes('Resurrect')");
  await cdp.click(phone, "Resurrect");
  await cdp.wait(phone, "!!document.querySelector('button[aria-label=Judge]')");
  await cdp.evaluate(phone, "document.querySelector('button[aria-label=Judge]').click()");
  await cdp.click(phone, "Confirm");
  await cdp.wait(gm, "document.body.innerText.includes('Accept')");
  fail = true;
  await cdp.click(gm, "Accept");
  await cdp.wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.equal((await saved()).returnActions.length, 0);
  fail = false;
  await cdp.click(gm, "Accept");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.returnActions.some(a=>a.kind==='angel'))`);
  assert.ok(attempts.length >= 2);
  assert.ok(attempts.every(command => JSON.stringify(command) === JSON.stringify(attempts[0])), "Approval retry changed its resolved command");
  let state = await saved();
  assert.equal(state.angelCharges, 1); assert.equal(state.judgeCharges, 2);
  assert.ok(state.permanentlyDead.includes(judge.id));
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "document.body.innerText.includes('Start Tribunal')");
  state = await saved(); assert.equal(state.returnActions[0].completed, false);
  await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.nightNumber===2 && r.checkpoint.state.returnActions[0]?.completed)`);
  state = await saved();
  assert.ok(!state.permanentlyDead.includes(judge.id)); assert.equal(state.judgeCharges, 0); assert.equal(state.angelCharges, 1);
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  state = await saved(); assert.equal(state.judgeCharges, 0); assert.equal(state.angelCharges, 1);
  assert.equal(externalRequests.length, 0); assert.equal(errors.length, 0, errors.join("\n"));
  console.log("Return actions passed: prepared offline GM use controls, real Angel phone approval, identical failed-write retry, pending Ghost/GM refresh, next-night return and one fresh Judge allocation.");
} finally {
  await closeBrowser(cdp, browser); await lan?.close();
  await removeBrowserRunDirectory(temporary, "wotct-return-actions-");
}
