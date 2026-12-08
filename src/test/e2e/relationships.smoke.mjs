// Phase 4B: real GM/phone inputs on the prepared offline app, with failed-write recovery.
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = mkdtempSync(resolve(tmpdir(), "wotct-relationships-"));
const errors = [], externalRequests = [], attempts = [];
let browser, cdp, lan, base, fail = false;
try {
  lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
  await new Promise(done => lan.server.listen(0, "127.0.0.1", done)); base = `http://127.0.0.1:${lan.server.address().port}`;
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests,
    interceptRequest: (message, client) => {
      const { request, requestId } = message.params;
      if (!request.url.endsWith("/api/lan/rpc") || request.method !== "POST") return false;
      const body = JSON.parse(request.postData || "{}"), command = body.args?.p_command;
      if (body.name !== "commit_gm_checkpoint" || !command?.checkpoint?.state.sourceEffects.applications.some(a => a.effect === "immunity_cupid")) return false;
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
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()"), read = readLanCheckpoint(roomId);
  await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',operation:'insert',values:
    ['Cupid','Actor','Dog','Collector','Lover A','Lover B','Secret','Traveller','Wolf','Robber'].map((name,seat_position)=>({room_id:${JSON.stringify(roomId)},name,seat_position}))})})`);
  const players = await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',filters:[['room_id',${JSON.stringify(roomId)}]],order:'seat_position'})}).then(r=>r.json()).then(r=>r.data)`);
  const id = name => players.find(p => p.name === name).id;
  const saved = () => cdp.evaluate(gm, `(${read}).then(r=>r.checkpoint.state)`);
  await cdp.click(gm, "Confirm & Assign Roles"); await cdp.wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  const roles = ["s01", "a04", "a02", "t05", "v02", "v03", "as01b", "t08", "e01", "a05"];
  await deliverFixtureRoles(cdp, gm, roomId, Object.fromEntries(players.map((p, i) => [p.id, roles[i]])));
  const row = name => `([...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.querySelector('span.font-body.text-sm.flex-1')?.textContent===${JSON.stringify(name)}))`;
  const dismiss = async () => {
    await cdp.evaluate(gm, "document.activeElement?.blur()");
    await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 }, gm);
    for (let index = 0; index < 3; index++) {
      await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, gm);
      await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, gm);
      await delay(220);
    }
    await cdp.wait(gm, "!document.querySelector('[data-radix-popper-content-wrapper]')");
  };
  const status = async name => { await dismiss(); await cdp.wait(gm, `!!${row(name)}`); await cdp.evaluate(gm, `${row(name)}.click()`); };
  const drag = async (source, target) => {
    await dismiss();
    await cdp.wait(gm, `(() => { const source = ${row(source)}, target = ${row(target)};
      if (!source || !target || document.querySelector('[aria-busy=true]')) return false;
      const dataTransfer = new DataTransfer(); source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer})); target.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer})); return true; })()`);
  };
  await drag("Cupid", "Lover A"); await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.playerEffects[${JSON.stringify(id("Lover A"))}]?.includes('lover'))`);
  await drag("Cupid", "Lover B"); await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.relationships.actions.length===2)`);
  await drag("Dog", "Cupid"); await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.dogWolfStates[${JSON.stringify(id("Dog"))}]?.ownerPlayerId===${JSON.stringify(id("Cupid"))})`);
  await status("Traveller");
  assert.equal(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-radix-popper-content-wrapper] button')].some(b=>['Idol','Owner'].includes(b.textContent.trim()))"), false);
  await dismiss();
  // Actual phone selection excludes Travellers and commits an eligible Idol.
  await cdp.evaluate(gm, "document.querySelector('[data-phone-mode=actor-choose-idol]').click()");
  const actorPhone = await cdp.page(`${base}/play/${id("Actor")}`);
  await cdp.wait(actorPhone, "!!document.querySelector('button[aria-label=Traveller]')");
  assert.equal(await cdp.evaluate(actorPhone, "document.querySelector('button[aria-label=Traveller]').disabled"), true);
  await cdp.evaluate(actorPhone, "document.querySelector('button[aria-label=Cupid]').click()"); await cdp.click(actorPhone, "Confirm");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.playerEffects[${JSON.stringify(id("Cupid"))}]?.includes('idol'))`);
  await cdp.evaluate(gm, "document.querySelector('[role=dialog] button[aria-label=Close]')?.click()");
  const cupidPhone = await cdp.page(`${base}/play/${id("Cupid")}`), dogPhone = await cdp.page(`${base}/play/${id("Dog")}`);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, dogPhone);
  for (const phone of [cupidPhone, dogPhone]) await cdp.wait(phone, "document.querySelector('[data-cupid-couple]')?.textContent.includes('Lover A') && document.querySelector('[data-cupid-couple]')?.textContent.includes('Lover B')");
  const otherPhone = await cdp.page(`${base}/play/${id("Wolf")}`);
  const secretPhone = await cdp.page(`${base}/play/${id("Secret")}`);
  const formerLoverPhone = await cdp.page(`${base}/play/${id("Lover B")}`);
  const secretCheck = async expected => {
    await dismiss();
    await cdp.wait(gm, "(() => { const button=document.querySelector('[data-phone-mode=secret-lover-check]'); if(!button) return false; button.click(); return true; })()");
    await cdp.wait(secretPhone, "!!document.querySelector('button[aria-label=\"Lover A\"]:not(:disabled)')");
    await cdp.evaluate(secretPhone, "document.querySelector('button[aria-label=\"Lover A\"]').click()");
    await cdp.click(secretPhone, "Confirm");
    await cdp.wait(secretPhone, `!![...document.querySelectorAll('[role=status] strong')].find(s=>s.textContent===${JSON.stringify(expected)})`);
    await cdp.evaluate(gm, "document.querySelector('[role=dialog] button[aria-label=Close]')?.click()");
    await cdp.wait(gm, `JSON.parse(localStorage.getItem(${JSON.stringify(`wotct_phone_${roomId}`)}) ?? '{}').session === null`);
    await cdp.wait(secretPhone, "!document.querySelector('[role=dialog]')");
  };
  await cdp.wait(otherPhone, "!!document.querySelector('button[aria-label^=\"Current objective\"]')");
  assert.equal(await cdp.evaluate(otherPhone, "!!document.querySelector('[data-cupid-couple]')"), false);
  await cdp.wait(gm, `(${read}).then(r=>{ if(r.checkpoint.state.gameCyclePhase==='day') return true; [...document.querySelectorAll('button')].find(b=>!b.disabled&&b.textContent.trim()==='End Night 1')?.click(); return false; })`);
  await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night"); await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  const usageGeometry = async (coarse = false) => {
    await cdp.wait(gm, "[...document.querySelectorAll('[role=checkbox][aria-label^=\"Cupid Immunity\"]')].every(b=>{const r=b.getBoundingClientRect(),s=getComputedStyle(b);return Math.abs(r.width-parseFloat(s.width))<0.01&&Math.abs(r.height-parseFloat(s.height))<0.01})");
    const boxes = await cdp.evaluate(gm, `Array.from(document.querySelectorAll('[role=checkbox][aria-label^="Cupid Immunity"]')).map(b=>{const r=b.getBoundingClientRect(),t=b.closest('label').getBoundingClientRect();return {width:r.width,height:r.height,targetWidth:t.width,targetHeight:t.height,script:!!b.closest('[draggable]')?.querySelector('[data-line-checkbox]')}})`);
    assert.ok(boxes.length >= 4, 'original/copied Cupid controls are absent');
    for (const box of boxes) {
      assert.equal(Math.round(box.width), box.script ? 20 : 16); assert.equal(Math.round(box.height), Math.round(box.width));
      if (coarse) assert.ok(Math.round(box.targetWidth) >= 44 && Math.round(box.targetHeight) >= 44, 'coarse-pointer usage target shrank');
    }
  };
  await usageGeometry();
  await cdp.call('Emulation.setTouchEmulationEnabled', { enabled: true }, gm); await usageGeometry(true);
  await cdp.call('Emulation.setTouchEmulationEnabled', { enabled: false }, gm);
  for (const name of ["Cupid", "Dog"]) {
    await cdp.evaluate(gm, `${row(name)}.querySelector('[role=checkbox][aria-label^="Cupid Immunity"]').click()`);
    await cdp.wait(gm, `(${read}).then(r=>${name === "Cupid" ? "r.checkpoint.state.cupidCharges" : `r.checkpoint.state.dogWolfStates[${JSON.stringify(id(name))}].powerState.cupidCharges`}===1)`);
    assert.equal((await saved()).sourceEffects.applications.some(a => a.effect === "immunity_cupid" && !a.reverted), true,
      "The protection checkbox did not apply its source-owned arrow");
    await cdp.evaluate(gm, `${row(name)}.querySelector('[role=checkbox][aria-label^="Cupid Immunity"]').click()`);
    await cdp.wait(gm, `(${read}).then(r=>${name === "Cupid" ? "r.checkpoint.state.cupidCharges" : `r.checkpoint.state.dogWolfStates[${JSON.stringify(id(name))}].powerState.cupidCharges`}===0)`);
  }
  const clickArrow = async name => { await status("Lover A"); await cdp.contextAction(gm, `cupid-protect:immunity_cupid:${id(name)}`); };
  fail = true; await clickArrow("Cupid"); await cdp.wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.equal((await saved()).cupidCharges, 0);
  fail = false; await clickArrow("Cupid"); await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.cupidCharges===1)`);
  assert.ok(attempts.length >= 2); assert.ok(attempts.every(command => JSON.stringify(command) === JSON.stringify(attempts[0])), "Arrow retry changed its command");
  await clickArrow("Dog"); await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.dogWolfStates[${JSON.stringify(id("Dog"))}]?.powerState.cupidCharges===1)`);
  let state = await saved(); const originalArrow = state.sourceEffects.applications.find(a => a.source.playerId === id("Cupid") && a.effect === "immunity_cupid" && !a.reverted);
  for (const name of ["Lover A", "Lover B"]) assert.ok(state.playerEffects[id(name)].includes("immunity_cupid"));
  await secretCheck("NO"); state = await saved(); assert.ok(!state.playerEffects[id("Secret")]?.includes("lover"));
  await cdp.call("Page.reload", {}, gm); await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  await status("Lover A"); await cdp.contextAction(gm, `revert:${originalArrow.id}`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.cupidCharges===0)`);
  state = await saved(); assert.ok(state.playerEffects[id("Lover B")].includes("immunity_cupid"));
  const dogArrow = state.sourceEffects.applications.find(a => a.source.playerId === id("Dog") && a.targetId === id("Lover B") && a.effect === "immunity_cupid" && !a.reverted);
  await status("Lover B"); await cdp.contextAction(gm, `revert:${dogArrow.id}`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.dogWolfStates[${JSON.stringify(id("Dog"))}]?.powerState.cupidCharges===0)`);
  const deniedCheck = Object.values((await saved()).phoneSessions).find(s => s.mode === 'secret-lover-check');
  await status("Secret"); await cdp.contextAction(gm, `revert:${deniedCheck.id}`);
  await cdp.wait(gm, `(${read}).then(r=>!Object.values(r.checkpoint.state.phoneSessions).some(s=>s.id===${JSON.stringify(deniedCheck.id)}))`);
  await secretCheck("YES"); await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.playerEffects[${JSON.stringify(id("Secret"))}]?.includes('lover'))`);
  assert.notEqual(Object.values((await saved()).phoneSessions).find(s => s.mode === 'secret-lover-check').id, deniedCheck.id);
  state = await saved(); const replacement = state.relationships.actions.find(a => a.source?.mechanicalRole === "as01b");
  assert.equal(Object.values(state.playerEffects).filter(e => e.includes("lover")).length, 2);
  await cdp.call("Page.reload", {}, formerLoverPhone);
  await cdp.wait(formerLoverPhone, "!!document.querySelector('button[aria-label*=\"Lovers\"]')");
  assert.equal(await cdp.evaluate(formerLoverPhone, "document.body.innerText.includes('Secret')"), false);
  await cdp.wait(dogPhone, "document.querySelector('[data-cupid-couple]')?.textContent.includes('Secret')");
  await status("Secret"); await cdp.contextAction(gm, `revert:${replacement.id}`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.relationships.actions.find(a=>a.id===${JSON.stringify(replacement.id)})?.reverted)`);
  await cdp.call("Page.reload", {}, dogPhone); await cdp.wait(dogPhone, "document.querySelector('[data-cupid-couple]')?.textContent.includes('Lover B')");
  await dismiss(); await cdp.click(gm, "End Night 2"); await cdp.wait(gm, "document.body.innerText.includes('Start Tribunal')");
  const markPending = async name => {
    await status(name); await cdp.contextAction(gm, "manual-kill::manual");
    await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.playerStatuses[${JSON.stringify(id(name))}]==='dead-this-night')`);
  };
  const finalize = async name => {
    await status(name); await cdp.contextAction(gm, "manual-permanent::manual");
    await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.permanentlyDead.includes(${JSON.stringify(id(name))}))`);
  };
  await markPending("Cupid"); await finalize("Cupid"); await drag("Collector", "Cupid");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.collectorCopies[${JSON.stringify(id("Collector"))}]?.role==='s01')`);
  await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.nightNumber===3 && r.checkpoint.state.actorCopiedRole==='s01')`);
  const collectorPhone = await cdp.page(`${base}/play/${id("Collector")}`);
  for (const phone of [actorPhone, collectorPhone]) await cdp.wait(phone, "document.querySelector('[data-cupid-couple]')?.textContent.includes('Lover B')");
  await clickArrow("Actor"); await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.actorPowerState.cupidCharges===1)`);
  await clickArrow("Collector"); await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.collectorCopies[${JSON.stringify(id("Collector"))}]?.powerState.cupidCharges===1)`);
  await usageGeometry();
  await status("Cupid"); await cdp.contextAction(gm, "manual-resurrect::manual");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.actorCopiedRole===null && !r.checkpoint.state.collectorCopies[${JSON.stringify(id("Collector"))}])`);
  for (const phone of [actorPhone, collectorPhone]) await cdp.wait(phone, "document.querySelector('[data-cupid-couple]')?.textContent.includes('Lover A')");
  state = await saved();
  assert.ok(state.playerEffects[id("Lover A")].includes("immunity_cupid"));
  assert.ok(state.relationships.cupidSupport.some(s => s.source.playerId === id("Actor")));
  // The copy prohibition leaves a real Grave Robber/Traveller exchange available.
  await markPending("Traveller"); await drag("Robber", "Traveller");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.playerEffects[${JSON.stringify(id("Traveller"))}]?.includes('dug_up'))`);
  await finalize("Traveller"); await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.roleAssignments[${JSON.stringify(id("Robber"))}]==='t08' && r.checkpoint.state.roleAssignments[${JSON.stringify(id("Traveller"))}]==='a05')`);
  await status("Traveller"); await cdp.contextAction(gm, "manual-resurrect::manual");
  await cdp.wait(gm, `(${read}).then(r=>!r.checkpoint.state.permanentlyDead.includes(${JSON.stringify(id("Traveller"))}))`);
  await cdp.call("Page.reload", {}, gm); await cdp.wait(gm, "document.body.innerText.includes('End Night 3')");
  assert.equal((await saved()).roleAssignments[id("Robber")], "t08");
  assert.equal(externalRequests.length, 0); assert.equal(errors.length, 0, errors.join("\n"));
  console.log("Relationships passed: real pair/owner/phone Idol choices, Traveller exclusion, private mobile pair identities, independent Cupid/Dog/Actor/Collector arrows, identical failed-write retry, refresh/source-specific reversion, protected Secret Lover discovery, single-pair replacement/correction, copy-source revival and real Traveller role exchange/return/recovery; no external requests.");
} finally {
  await closeBrowser(cdp, browser); await lan?.close();
  await removeBrowserRunDirectory(temporary, "wotct-relationships-");
}
