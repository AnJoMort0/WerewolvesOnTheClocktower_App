// Phase 6: actual contextual controls on the prepared offline app, with external HTTP blocked.
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = mkdtempSync(resolve(tmpdir(), "wotct-contextual-"));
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
      if (body.name !== "commit_gm_checkpoint" || !command?.checkpoint?.state.sourceEffects.applications.some(a => a.effect === "poison")) return false;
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
  const roles = { Witch: "e02", Vintner: "v24", Dog: "a02", Saviour: "v17", Wolf: "e01", Target: "v02", Hunter: "v08", Paranoid: "v10" };
  await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',operation:'insert',values:
    ${JSON.stringify(Object.keys(roles))}.map((name,seat_position)=>({room_id:${JSON.stringify(roomId)},name,seat_position}))})})`);
  const players = await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',filters:[['room_id',${JSON.stringify(roomId)}]],order:'seat_position'})}).then(r=>r.json()).then(r=>r.data)`);
  const id = name => players.find(p => p.name === name).id;
  const saved = () => cdp.evaluate(gm, `(${read}).then(r=>r.checkpoint.state)`);
  await cdp.click(gm, "Confirm & Assign Roles"); await cdp.wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  await deliverFixtureRoles(cdp, gm, roomId, Object.fromEntries(players.map(p => [p.id, roles[p.name]])));
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1') && !document.querySelector('[aria-busy=true]')");
  await cdp.click(gm, "End Night 1"); await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  const row = name => `([...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.querySelector('span.font-body.text-sm.flex-1')?.textContent===${JSON.stringify(name)}))`;
  const key = async value => {
    const windowsVirtualKeyCode = { Enter: 13, Escape: 27, ArrowLeft: 37, ArrowRight: 39 }[value];
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: value, code: value, windowsVirtualKeyCode,
      ...(value === "Enter" ? { text: "\r", unmodifiedText: "\r" } : {}) }, gm);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: value, code: value, windowsVirtualKeyCode }, gm);
    // Let Radix's animated dismiss layer dispose before the next key targets its parent.
    await delay(220);
  };
  const dismiss = async () => {
    await cdp.evaluate(gm, "document.activeElement?.blur()");
    await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 }, gm);
    for (let i = 0; i < 3; i++) { await key("Escape"); await delay(220); }
    await cdp.wait(gm, "!document.querySelector('[data-radix-popper-content-wrapper]')");
  };
  const status = async name => { await dismiss(); await cdp.wait(gm, `!!${row(name)}`); await cdp.evaluate(gm, `${row(name)}.scrollIntoView({block:'center'}); ${row(name)}.click()`);
    await cdp.wait(gm, "!!document.querySelector('[data-context-action]')"); };
  const action = async (name, actionId) => { await status(name); await cdp.contextAction(gm, actionId); };
  const revert = async (name, actionId) => {
    await status(name); await cdp.contextAction(gm, `revert:${actionId}`);
  };
  await status("Target");
  const descriptors = await cdp.evaluate(gm, "[...document.querySelectorAll('[data-context-action],[data-context-ids]')].flatMap(b=>b.dataset.contextIds?JSON.parse(b.dataset.contextIds).map(id=>[id,b.textContent]):[[b.dataset.contextAction,b.textContent]]).sort()");
  assert.ok(!descriptors.some(([a]) => a.includes("v10") || a.includes("v08")), "Irrelevant daytime/death-only powers appeared");
  assert.ok(!descriptors.some(([a]) => a.includes("poison") && a.includes("manual")), "Manual Poison appeared");
  assert.ok(descriptors.some(([a]) => a === `drag:role-v24:${id("Vintner")}`));
  // Desktop hover opens a category without clicking; native buttons remain keyboard accessible.
  const categoryPoint = await cdp.evaluate(gm, `(() => {const b=[...document.querySelectorAll('[aria-controls][aria-expanded=false]')].find(b=>b.textContent==='Poison'); const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...categoryPoint }, gm);
  await cdp.wait(gm, "[...document.querySelectorAll('button[aria-expanded=true]')].some(b=>b.textContent==='Poison')");
  await cdp.evaluate(gm, "[...document.querySelectorAll('button')].find(b=>b.textContent==='Poison').focus()");
  await key("ArrowRight"); await cdp.wait(gm, "document.activeElement?.hasAttribute('data-context-action')");
  await key("Escape");
  assert.equal(await cdp.evaluate(gm, "document.activeElement?.textContent"), "Poison");
  assert.equal(await cdp.evaluate(gm, "!!document.querySelector('[data-radix-popper-content-wrapper]')"), true);
  // First contextual poison fails. Retry keeps the byte-identical command and resolved action.
  fail = true; await cdp.contextAction(gm, `drag:poison:${id("Witch")}`);
  await cdp.wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.equal((await saved()).sourceEffects.applications.filter(a => a.effect === "poison").length, 0);
  fail = false; await action("Target", `drag:poison:${id("Witch")}`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.sourceEffects.applications.some(a=>a.effect==='poison'))`);
  assert.ok(attempts.length >= 2); assert.ok(attempts.every(command => JSON.stringify(command) === JSON.stringify(attempts[0])));
  await action("Target", `drag:role-v24:${id("Vintner")}`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.sourceEffects.applications.filter(a=>a.effect==='poison').length===2)`);
  await action("Witch", `drag:role-a02:${id("Dog")}`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.dogWolfStates[${JSON.stringify(id("Dog"))}]?.ownerPlayerId===${JSON.stringify(id("Witch"))})`);
  await action("Target", `drag:poison:${id("Dog")}`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.sourceEffects.applications.filter(a=>a.effect==='poison').length===3)`);
  let state = await saved();
  const poison = state.sourceEffects.applications.find(a => a.source.playerId === id("Witch") && a.effect === "poison");
  await action("Witch", "manual-permanent::manual");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.permanentlyDead.includes(${JSON.stringify(id("Witch"))}))`);
  await cdp.call("Page.reload", {}, gm); await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  await revert("Target", poison.id);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.sourceEffects.applications.find(a=>a.id===${JSON.stringify(poison.id)})?.reverted)`);
  state = await saved(); assert.equal(Object.values(state.poisonTargetsBySource).filter(p => p === id("Target")).length, 2);
  assert.equal(state.gameLogEvents.some(l => l.actionId === poison.actionId), false);
  // Vintner's full immunity prevents both normal Manual Kill and live-target Perma-Kill.
  await action("Target", "manual-kill::manual");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.gameplay.attacks.events.some(a=>a.source?.label==='manual'&&a.targetId===${JSON.stringify(id("Target"))}))`);
  await action("Target", "manual-permanent::manual");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.gameplay.attacks.events.some(a=>a.attackKind==='permanent'&&a.targetId===${JSON.stringify(id("Target"))}))`);
  assert.equal((await saved()).permanentlyDead.includes(id("Target")), false);
  await action("Target", "manual-permanent:override");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.permanentlyDead.includes(${JSON.stringify(id("Target"))}))`);
  state = await saved(); const permanent = state.gameplay.attacks.events.find(a => a.attackKind === "permanent" && a.bypassProtection);
  await revert("Target", permanent.id);
  await cdp.wait(gm, `(${read}).then(r=>!r.checkpoint.state.permanentlyDead.includes(${JSON.stringify(id("Target"))}))`);
  // The circle and list expose exactly the same descriptors.
  await status("Saviour");
  const listEntries = await cdp.evaluate(gm, "[...document.querySelectorAll('[data-context-action],[data-context-ids]')].flatMap(b=>b.dataset.contextIds?JSON.parse(b.dataset.contextIds):[b.dataset.contextAction]).sort()");
  await dismiss();
  await cdp.evaluate(gm, "document.querySelector('button[aria-label=Saviour]').click()");
  assert.deepEqual(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-context-action],[data-context-ids]')].flatMap(b=>b.dataset.contextIds?JSON.parse(b.dataset.contextIds):[b.dataset.contextAction]).sort()"), listEntries);
  await dismiss();
  await cdp.evaluate(gm, `${row("Saviour")}.querySelector('[data-status-trigger]').focus()`);
  await cdp.wait(gm, "document.activeElement?.hasAttribute('data-status-trigger')");
  await key("Enter");
  await cdp.wait(gm, "!!document.querySelector('[data-context-action]')");
  await key("Escape");
  // A category preview under the pointer closes before its containing popover.
  await cdp.wait(gm, "!document.querySelector('[data-context-submenu]')");
  if (await cdp.evaluate(gm, "!!document.querySelector('[data-radix-popper-content-wrapper]')")) await key("Escape");
  await cdp.wait(gm, "!document.querySelector('[data-radix-popper-content-wrapper]')");
  assert.equal(await cdp.evaluate(gm, "document.activeElement?.hasAttribute('data-status-trigger')"), true);
  // Real touch dispatch opens the submenu; all commands fit the touch viewport and have 44px targets.
  await cdp.evaluate(gm, `window.addEventListener("resize", () => {
    window.firstResizeWidth = document.documentElement.scrollWidth;
  }, { once: true })`);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, gm);
  await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: true }, gm);

  async function tapControl(selector) {
    await cdp.wait(gm, `(() => {
      const button = ${selector};
      if (!button) return false;
      const r = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
    })()`);
    const point = await cdp.evaluate(gm, `(() => {
      const r = ${selector}.getBoundingClientRect();
      return {x:r.x+r.width/2, y:r.y+r.height/2};
    })()`);
    await cdp.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...point, id: 1 }] }, gm);
    await cdp.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }, gm);
  }
  const trigger = `${row("Saviour")}.querySelector('[data-status-trigger]')`;
  await cdp.wait(gm, "window.firstResizeWidth !== undefined");
  assert.ok(await cdp.evaluate(gm, "window.firstResizeWidth <= 390"), "first mobile frame overflowed");
  await cdp.wait(gm, "innerWidth === 390 && innerHeight === 844 && matchMedia('(pointer: coarse)').matches");
  await cdp.evaluate(gm, `${trigger}.scrollIntoView({block:'center',behavior:'instant'})`);
  await tapControl(trigger);
  await cdp.wait(gm, "!!document.querySelector('[data-context-root]')");
  await cdp.evaluate(gm, "Promise.all(document.querySelector('[data-context-root]').getAnimations().map(a=>a.finished)).then(()=>true)");
  await tapControl(`document.querySelector('[data-context-category="Kill"]')`);
  await cdp.wait(gm, "[...document.querySelectorAll('button[aria-expanded=true]')].some(b=>b.textContent==='Kill')");
  await cdp.wait(gm, "[...document.querySelectorAll('[data-context-action]')].filter(b=>!b.closest('[hidden]')).every(b=>Math.round(b.getBoundingClientRect().height)>=44)");
  assert.equal(await cdp.evaluate(gm, "document.querySelector('[data-radix-popper-content-wrapper]').getBoundingClientRect().width<=390"), true);
  assert.equal(externalRequests.length, 0); assert.equal(errors.length, 0, errors.join("\n"));
  console.log("Contextual controls passed: source-specific original/copied poison, identical failed-write retry, source-death/refresh correction, independent effects/logs, prevented Kill/Perma-Kill, explicit Override and correction, circle/list parity, hover, keyboard focus/escape, touch submenu and target sizes; no external requests.");
} finally {
  await closeBrowser(cdp, browser); await lan?.close();
  await removeBrowserRunDirectory(temporary, "wotct-contextual-");
}
