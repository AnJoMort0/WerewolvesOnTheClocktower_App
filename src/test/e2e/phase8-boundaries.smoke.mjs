// Continuous ordinary-control regression: no fixture roles or checkpoint injection.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { createServer } from "vite";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { verifyFloatingControls, dragScriptToCircle, captureControlEvidence } from "./helpers/phase8Controls.mjs";
import { localHostedEnvironment } from "./helpers/localSupabase.mjs";
const temporary = mkdtempSync(resolve(tmpdir(), "wotct-phase8-"));
const errors = [], externalRequests = [], attempts = [];
let failProtection = false, failCorrection = false, failVictoryBoundary = false;
const correctionAttempts = [], victoryAttempts = [];
let lan, browser, cdp, base, environment, vite, roomId;
const hosted = process.env.PHASE8_HOSTED === "1";
async function wait(page, expression) {
  for (let attempt=0; ; attempt++) {
    try { return await cdp.wait(page,expression); }
    catch(error) { if(attempt>=10||!/Inspected target navigated|context was destroyed|Cannot find context/.test(error.message))throw error;await delay(100); }
  }
}
try {
  let publicKey;
  if (hosted) {
    environment=localHostedEnvironment(resolve('.'),4198);base=environment.base;
    const status=JSON.parse(execFileSync(process.execPath,['node_modules/supabase/dist/supabase.js','status','-o','json','--workdir',process.env.LOCAL_SUPABASE_WORKDIR],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
    publicKey=status.ANON_KEY||status.PUBLISHABLE_KEY;
    process.env.VITE_SUPABASE_URL=environment.api;process.env.VITE_SUPABASE_PUBLISHABLE_KEY=publicKey;process.env.VITE_PUBLIC_APP_URL=base;
    vite=await createServer({configFile:'config/vite.config.ts',server:{host:'127.0.0.1',port:4198,strictPort:true,hmr:false}});await vite.listen();
  }
  else { lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done)); base = `http://127.0.0.1:${lan.server.address().port}`; }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, allowedOrigins: hosted ? [environment.api] : [], errors, externalRequests,
    interceptRequest: (message, client) => {
      const { request, requestId } = message.params;
      if (request.method !== "POST" || !(request.url.endsWith('/api/lan/rpc') || request.url.endsWith('/rpc/commit_gm_checkpoint'))) return false;
      const body = JSON.parse(request.postData || '{}'), command = hosted ? body.p_command : body.args?.p_command;
      if (!command) return false;
      if (failCorrection || correctionAttempts.some(a => a.id === command.id)) correctionAttempts.push(command);
      if (failProtection || attempts.some(a => a.id === command.id)) attempts.push(command);
      if (failVictoryBoundary || victoryAttempts.some(a => a.id === command.id)) victoryAttempts.push(command);
      if (!failProtection && !failCorrection && !failVictoryBoundary) return false;
      void client.call('Fetch.failRequest', { requestId, errorReason: 'Aborted' }, message.sessionId).catch(e => errors.push(e.message));
      return true;
    },
  }));
  const english = async page => { await cdp.evaluate(page, "localStorage.setItem('preferred_language','en');window.phase8BeforeReload=true"); await cdp.call("Page.reload", {}, page); await wait(page,"!window.phase8BeforeReload && !!document.querySelector('#root')?.children.length"); };
  console.log(`Phase 8 ${hosted ? "local hosted" : "prepared LAN"}: ordinary room setup`);
  const gm = await cdp.page(base); await english(gm); await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await wait(gm, "!!document.querySelector('#advanced-toggle')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  if (hosted) {
    const frames=[];
    cdp.socket.addEventListener('message',({data})=>{const m=JSON.parse(data);if(m.method==='Network.webSocketFrameReceived')frames.push(m.params.response.payloadData);});
    await cdp.call('Network.enable',{},gm);await cdp.call('Page.reload',{},gm);
    const deadline=Date.now()+15000;
    while(!frames.some(p=>p.includes(`realtime:room-${roomId}-players`)&&p.includes('Subscribed to PostgreSQL'))&&Date.now()<deadline)await delay(100);
    assert.ok(frames.some(p=>p.includes(`realtime:room-${roomId}-players`)&&p.includes('Subscribed to PostgreSQL')),'GM roster subscription not ready');
  }
  let read = readLanCheckpoint(roomId);
  if (hosted) {
    const key=publicKey;
    read=`fetch(${JSON.stringify(environment.api+'/rest/v1/rpc/read_gm_checkpoint')},{method:'POST',headers:${JSON.stringify({'Content-Type':'application/json',apikey:key,Authorization:`Bearer ${key}`})},body:JSON.stringify({p_room_id:${JSON.stringify(roomId)}})}).then(r=>r.json())`;
  }
  if (await cdp.evaluate(gm, "document.querySelector('#advanced-toggle').getAttribute('aria-checked')==='false'")) await cdp.evaluate(gm, "document.querySelector('#advanced-toggle').click()");
  await wait(gm,`(${read}).then(r=>r?.checkpoint?.state.advancedEnabled===true)`);
  const code = hosted ? (await environment.rest(`rooms?id=eq.${roomId}`))[0].code : await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'rooms',filters:[['id',${JSON.stringify(roomId)}]],cardinality:'single'})}).then(r=>r.json()).then(r=>r.data.code)`);
  const roles = { Actor: "a04", Paranoid: "v10", Knight: "v07", Wolf: "e01", Angel: "v18", Other: "v02", SpareWolf: "m01", Hunter: "v08", Hood: "v08b", Cupid: "s01", Washer: "a07", Bunny: "v05", Investigator: "v29", Shaman: "e03", Witch: "e02" }, phones = {};
  for (const name of Object.keys(roles)) {
    console.log(`Phase 8: joining ${name}`);
    const phone = await cdp.page(`${base}/join/${code}`); await english(phone);
    await wait(phone, "!!document.querySelector('input')");
    await cdp.evaluate(phone, `(()=>{const i=document.querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(name)});i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await cdp.click(phone, "Enter"); await wait(phone, "location.pathname.startsWith('/play/')"); phones[name] = phone;
    await wait(gm, `!![...document.querySelectorAll('[draggable=true]')].find(e=>e.querySelector('span.font-body.text-lg')?.textContent===${JSON.stringify(name)})`);
    await cdp.evaluate(gm, `[...document.querySelectorAll('[draggable=true]')].find(e=>e.querySelector('span.font-body.text-lg')?.textContent===${JSON.stringify(name)}).dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))`);
  }
  await cdp.click(gm, "Confirm & Assign Roles"); await wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  const row = name => `[...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.querySelector('span.font-body.text-sm.flex-1')?.textContent.trim().startsWith(${JSON.stringify(name)}))`;
  for (const [name, role] of Object.entries(roles)) {
    await cdp.evaluate(gm, `(${row(name)}).querySelector('[role=combobox]').click()`);
    await wait(gm, `!![...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${role}.'))`);
    await cdp.evaluate(gm, `[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${role}.')).click()`);
    await delay(350);
  }
  await cdp.click(gm, "Send Roles to Players");
  await wait(gm, "document.body.innerText.includes('End Night 1') && !document.querySelector('[aria-busy=true]')");
  const state = () => cdp.evaluate(gm, `(${read}).then(r=>r.checkpoint.state)`);
  const ids = hosted ? Object.fromEntries((await environment.rest(`players?room_id=eq.${roomId}`)).map(p=>[p.name,p.id])) : await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',filters:[['room_id',${JSON.stringify(roomId)}]]})}).then(r=>r.json()).then(r=>Object.fromEntries(r.data.map(p=>[p.name,p.id])))`);
  const assigned=(await state()).roleAssignments;
  assert.deepEqual(Object.fromEntries(Object.keys(roles).map(n=>[n,assigned[ids[n]]])),roles);
  const dismiss = async () => { await cdp.evaluate(gm, "document.activeElement?.blur()"); await cdp.call('Input.dispatchMouseEvent',{type:'mouseMoved',x:1,y:1},gm); for (let i=0;i<3;i++) { await cdp.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',windowsVirtualKeyCode:27},gm); await cdp.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',windowsVirtualKeyCode:27},gm); await delay(220); } await wait(gm,"!document.querySelector('[data-radix-popper-content-wrapper]')"); };
  const action = async (name, id) => { await dismiss(); await wait(gm,"!document.querySelector('[aria-busy=true]')"); await cdp.evaluate(gm, `(${row(name)}).click()`); await cdp.contextAction(gm,id); await delay(1200); await dismiss(); };
  await action("Paranoid", `drag:role-a04:${ids.Actor}`);
  await wait(gm,`(${read}).then(r=>r.checkpoint.state.playerEffects['${ids.Paranoid}']?.includes('idol'))`);
  await cdp.click(gm, "End Night 1");
  await verifyFloatingControls(cdp, gm, async () => {
    await dismiss(); await cdp.evaluate(gm, `(${row('Knight')}).scrollIntoView({block:'center'});(${row('Knight')}).click()`);
  }, dismiss, `drag:role-v10:${ids.Paranoid}`);
  await action("Knight", `drag:role-v10:${ids.Paranoid}`);
  await action("Other", `drag:role-v10:${ids.Paranoid}`);
  await action("Paranoid", "manual-kill::manual");
  assert.equal((await state()).actorCopiedRole, null);
  await cdp.click(gm, "Start Tribunal");
  await wait(gm, `(${read}).then(r=>['Knight','Other','Paranoid','Wolf'].every(n=>r.checkpoint.state.permanentlyDead.includes(${JSON.stringify(ids)}[n])))`);
  let s = await state(); assert.equal(s.actorCopiedRole,"v10"); assert.equal(s.actorPowerState.paranoidCharges,0);
  await wait(phones.Actor, "document.body.innerText.includes('Paranoid')");
  const knightAttack=s.gameplay.attacks.events.find(e=>e.kind==='attack'&&e.targetId===ids.Knight&&e.source.mechanicalRole==='v10');
  await cdp.evaluate(gm,`(${row('Knight')}).click()`);
  await cdp.contextAction(gm, `revert:${knightAttack.id}`);await dismiss();
  await wait(gm,`(${read}).then(r=>!r.checkpoint.state.permanentlyDead.includes('${ids.Wolf}')&&!r.checkpoint.state.permanentlyDead.includes('${ids.Knight}'))`);
  assert.equal((await state()).permanentlyDead.includes(ids.Other),true);
  await cdp.evaluate(gm,`(${row('Other')}).click()`);
  await cdp.revealContextAction(gm, `drag:role-v18:${ids.Angel}`);await dismiss();
  // Ordinary Tribunal finalization now makes the corpse eligible for Angel.
  await cdp.click(phones.Angel,"Resurrect");
  await wait(phones.Angel,"!!document.querySelector('button[aria-label=Other]')");
  await cdp.evaluate(phones.Angel,"document.querySelector('button[aria-label=Other]').click()"); await cdp.click(phones.Angel,"Confirm"); await cdp.click(gm,"Accept");
  await wait(gm, "!!document.querySelector('img[title=" + JSON.stringify("Will Resurrect") + "]')");
  s=await state();assert.equal(s.permanentlyDead.includes(ids.Other),true);assert.equal(s.returnActions.filter(a=>a.kind==='angel').length,1);
  await cdp.call('Page.reload',{},gm);await wait(gm,"!!document.querySelector('img[title=" + JSON.stringify("Will Resurrect") + "]')");
  await cdp.click(gm,"Next Night");await wait(gm,`(${read}).then(r=>r.checkpoint.state.nightNumber===2&&!r.checkpoint.state.permanentlyDead.includes('${ids.Other}'))`);
  assert.equal(await cdp.evaluate(gm,"!!document.querySelector('img[title=" + JSON.stringify("Will Resurrect") + "]')"),false);
  // Real script drags in the continuous game, followed by their own source corrections.
  for (const touch of [false, true]) {
    await dismiss(); await dragScriptToCircle(cdp, gm, 'Investigator', ids.Witch, touch);
    await wait(gm, `(${read}).then(r=>r.checkpoint.state.sourceEffects.applications.some(a=>!a.reverted&&a.source.playerId==='${ids.Witch}'&&a.targetId==='${ids.Investigator}'&&a.effect==='poison'))`);
    const dragged = (await state()).sourceEffects.applications.find(a=>!a.reverted&&a.source.playerId===ids.Witch&&a.targetId===ids.Investigator&&a.effect==='poison');
    await action('Investigator', `revert:${dragged.id}`);
    await wait(gm, `(${read}).then(r=>r.checkpoint.state.sourceEffects.applications.find(a=>a.id==='${dragged.id}')?.reverted)`);
  }
  // A real late Traveller supplies both shared-modal and Gambler selection coverage.
  console.log('Phase 8: ordinary Traveller/Gambler join and shared scrolling shells');
  const gamblerPhone = await cdp.page(`${base}/join/${code}`); await english(gamblerPhone);
  await wait(gamblerPhone, "document.body.innerText.includes('Join as a Traveller?')");
  await cdp.evaluate(gamblerPhone, `(()=>{const i=document.querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Gambler');i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await cdp.click(gamblerPhone, 'Ask to join as a Traveller');
  await wait(gm, "document.body.innerText.includes('Gambler wants to join as a Traveller.')"); await cdp.click(gm, 'Accept');
  const gamblerSection = `[...document.querySelectorAll('h3')].find(h=>h.textContent==='Gambler')?.closest('section')`;
  await wait(gm, `!!(${gamblerSection})?.querySelector('[role=combobox]')`);
  await cdp.evaluate(gm, `(${gamblerSection}).querySelector('[role=combobox]').click()`);
  await wait(gm, "[...document.querySelectorAll('[role=option]')].some(o=>o.textContent.includes('t02. Gambler'))");
  await cdp.evaluate(gm, "[...document.querySelectorAll('[role=option]')].find(o=>o.textContent.includes('t02. Gambler')).click()");
  await wait(gm, `(()=>{const b=[...(${gamblerSection})?.querySelectorAll('button')??[]].find(b=>b.textContent.trim()==='Evil Being');return b&&!b.disabled})()`);
  await cdp.evaluate(gm, `[...(${gamblerSection}).querySelectorAll('button')].find(b=>b.textContent.trim()==='Evil Being').click()`);
  await wait(gm, `(${gamblerSection})?.querySelector('button[aria-pressed=true]')?.textContent.trim()==='Evil Being'`);
  await cdp.click(gm, 'Confirm');
  await cdp.call('Emulation.setDeviceMetricsOverride', { width: 390, height: 650, deviceScaleFactor: 1, mobile: true }, gamblerPhone);
  await wait(gamblerPhone, "document.body.innerText.includes('You are an Evil Being')");
  await captureControlEvidence(cdp, gamblerPhone, 'traveller-phone');
  for (const page of [gamblerPhone, gm]) {
    await wait(page, "!!document.querySelector('[data-game-modal] [data-game-body]')");
    const bounds = await cdp.evaluate(page, "(()=>{const m=document.querySelector('[data-game-modal]'),b=m.querySelector('[data-game-body]'),f=m.lastElementChild;return {body:b.getBoundingClientRect().toJSON(),footer:(f===b?m:f).getBoundingClientRect().toJSON(),hasFooter:f!==b,overflow:getComputedStyle(b).overflowY}})()");
    assert.equal(bounds.overflow, 'auto'); assert.ok(bounds.hasFooter ? bounds.body.bottom <= bounds.footer.top + 1 : bounds.body.bottom <= bounds.footer.bottom);
    await cdp.evaluate(page, "document.querySelector('button[aria-label=Expand]').click()");
    await wait(page, "document.querySelector('[data-game-modal]')?.dataset.expanded==='true'");
    await cdp.evaluate(page, "document.querySelector('button[aria-label=\"Restore size\"]').click()");
    const beforeScroll = await cdp.evaluate(page, 'scrollY');
    await cdp.call('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 1, y: 1, deltaX: 0, deltaY: 300 }, page);
    await delay(200); assert.equal(await cdp.evaluate(page, 'scrollY'), beforeScroll, 'the private modal allowed background scrolling');
  }
  await cdp.click(gamblerPhone, 'I understand');
  await wait(gm, "document.body.innerText.includes('Drag this Traveller between two players to seat them.')");
  await cdp.evaluate(gm, `(()=>{const source=[...document.querySelectorAll('[draggable=true]')].find(e=>e.title?.startsWith('Gambler'));const target=document.querySelector('[aria-label="Insert after seat 3"]');const dataTransfer=new DataTransfer();source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer}));target.dispatchEvent(new DragEvent('dragenter',{bubbles:true,dataTransfer}));target.dispatchEvent(new DragEvent('dragover',{bubbles:true,dataTransfer}));target.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer}));})()`);
  await wait(gm, "!document.querySelector('[draggable=true][title^=Gambler]') && !!document.querySelector('[data-phone-mode=gambler-guess]')");
  await cdp.evaluate(gm, "document.querySelector('[data-phone-mode=gambler-guess]').click()");
  await wait(gamblerPhone, "!!document.querySelector('[data-testid=gambler-player-circle] button[aria-label=Other]:not(:disabled)')");
  await cdp.evaluate(gamblerPhone, "document.querySelector('[data-testid=gambler-player-circle] button[aria-label=Other]').click()"); await cdp.click(gamblerPhone, 'Confirm');
  await wait(gamblerPhone, "!!document.querySelector('[data-testid=gambler-role-grid]')");
  await captureControlEvidence(cdp, gamblerPhone, 'gambler-phone');
  const selectionBounds = await cdp.evaluate(gamblerPhone, "(()=>{const g=document.querySelector('[data-testid=gambler-role-grid]'),b=g.closest('[data-game-body]'),p=b.parentElement,f=p.lastElementChild;return {body:b.getBoundingClientRect().toJSON(),footer:f.getBoundingClientRect().toJSON(),overflow:getComputedStyle(b).overflowY,scrollHeight:b.scrollHeight,clientHeight:b.clientHeight}})()");
  assert.equal(selectionBounds.overflow, 'auto'); assert.ok(selectionBounds.body.bottom <= selectionBounds.footer.top + 1);
  assert.ok(selectionBounds.scrollHeight > selectionBounds.clientHeight);
  // Scroll the real body to a late role, then select and confirm through the phone.
  await cdp.evaluate(gamblerPhone, "document.querySelector('[data-game-body]').scrollTop=100000");
  const rolePoint = await cdp.evaluate(gamblerPhone, "(()=>{const b=document.querySelector('[data-testid=gambler-role-grid] button[aria-label=\"Bear Tamer\"]');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  assert.equal(await cdp.evaluate(gamblerPhone, `document.elementFromPoint(${rolePoint.x},${rolePoint.y})?.closest('button')?.getAttribute('aria-label')`), 'Bear Tamer');
  await cdp.call('Emulation.setTouchEmulationEnabled', { enabled: true }, gamblerPhone);
  await cdp.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...rolePoint, id: 1 }] }, gamblerPhone);
  await cdp.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }, gamblerPhone);
  await wait(gamblerPhone, "document.querySelector('[aria-label=\"Bear Tamer\"]')?.getAttribute('aria-pressed')==='true'");
  const confirmPoint = await cdp.evaluate(gamblerPhone, "(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Confirm');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  assert.equal(await cdp.evaluate(gamblerPhone, `document.elementFromPoint(${confirmPoint.x},${confirmPoint.y})?.closest('button')?.textContent.trim()`), 'Confirm');
  await captureControlEvidence(cdp, gamblerPhone, 'gambler-phone');
  await cdp.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...confirmPoint, id: 1 }] }, gamblerPhone);
  await cdp.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }, gamblerPhone);
  await wait(gamblerPhone, "document.querySelector('[role=status] strong')?.textContent==='YES'");
  await cdp.click(gm, 'Close'); await delay(600);
  console.log('PASS ordinary Evil Traveller expansion/restore, bounded shared body/footer and nonoverlapping scrollable Gambler phone selection');
  // Continue the same ordinary game into observer/protection/use regressions.
  const icons = async (name) => cdp.evaluate(gm, `Array.from((${row(name)}).querySelectorAll('img[title]')).map(i=>i.title)`);
  const check = async (name, label, index = 0) => {
    await dismiss(); await wait(gm, "!document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(gm, `(${row(name)}).querySelectorAll('[role=checkbox][aria-label^=${JSON.stringify(label)}]')[${index}].click()`);
  };
  await action('Other', `drag:role-s01:${ids.Cupid}`);
  await action('Hunter', `drag:role-s01:${ids.Cupid}`);
  // The first checkbox commit fails; retry the same UI intent without rerolling its payload.
  failProtection = true; await check('Cupid', 'Cupid Immunity');
  await wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.equal((await state()).cupidCharges, 0);
  failProtection = false; await check('Cupid', 'Cupid Immunity');
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.cupidCharges===1)`);
  assert.ok(attempts.length >= 2); assert.ok(attempts.every(a=>JSON.stringify(a)===JSON.stringify(attempts[0])), 'protection retry changed command bytes');
  assert.ok((await icons('Other')).includes('Cupid Immunity'));
  // Script and list reflect the same saved source; untick through the script.
  await cdp.evaluate(gm, `Array.from(document.querySelectorAll('[draggable]')).find(e=>e.querySelector('[data-line-checkbox]')&&e.querySelector('[role=checkbox][aria-label^="Cupid Immunity"]'))?.querySelector('[role=checkbox][aria-label^="Cupid Immunity"]').click()`);
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.cupidCharges===0)`);
  assert.equal((await icons('Other')).includes('Cupid Immunity'), false);
  // Real intrinsic protection, attempted clothes and Bunny alert; no false red-X.
  assert.ok((await icons('Hood')).includes('Werewolf Immunity'));
  await action('Hood', 'drag:kill:manual');
  assert.equal((await state()).playerStatuses[ids.Hood], 'alive');
  assert.ok((await icons('Hood')).includes('Damaged Clothes'));
  assert.equal((await icons('Hood')).includes('Bloodied Clothes'), false);
  assert.ok((await icons('Hood')).includes('Alert'));
  assert.ok(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-sonner-toast]')].some(e=>e.innerText.includes('immune'))"));
  // Independent successful attempt and Shaman save retain bloodied/damaged clothes.
  await action('Bunny', 'drag:kill:manual');
  await action('Bunny', `drag:shaman:${ids.Shaman}`);
  assert.equal((await state()).playerStatuses[ids.Bunny], 'alive');
  assert.ok((await icons('Bunny')).includes('Bloodied Clothes'));
  assert.ok((await icons('Wolf')).includes('Acted Tonight'));
  assert.equal((await icons('Wolf')).includes('Evil Being'), false);
  // Disguise is also source-owned, and one source's checkbox cannot remove another shield.
  await check('SpareWolf', 'Full Immunity');
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.bigBadWolfCharges===1)`);
  assert.ok((await icons('SpareWolf')).includes('Full Immunity'));
  // An actual Washerwoman phone selection sees the prevented attack's saved facts.
  await cdp.evaluate(gm, `document.querySelector('[data-phone-mode="washerwoman-check"]').click()`);
  await wait(phones.Washer, `!!document.querySelector('button[aria-label="Hood"]:not(:disabled)')`);
  await cdp.evaluate(phones.Washer, `document.querySelector('button[aria-label="Hood"]').click()`);
  await cdp.click(phones.Washer, 'Confirm');
  await wait(gm, `(${read}).then(r=>Object.values(r.checkpoint.state.phoneSessions).some(s=>s.washerwomanReveal?.targetPlayerId==='${ids.Hood}'&&s.washerwomanReveal.numbers.join(',')==='4'))`);
  assert.equal(await cdp.evaluate(gm, "document.body.innerText.includes('Replace this information')"), false);
  await cdp.click(gm, 'Close'); await delay(600);
  await dismiss(); await cdp.evaluate(gm, `(${row('Cupid')}).click()`);
  const poisonSlot = await cdp.evaluate(gm, `(()=>{const b=document.querySelector('[data-context-action="drag:poison:${ids.Witch}"]');return {id:b.dataset.contextSlot,index:[...document.querySelector('[data-context-root]').querySelectorAll('button')].indexOf(b)}})()`);
  await dismiss();
  // A real phone action loses its result and script completion when corrected;
  // reopening the same line starts a new attempt, independently of deduplication.
  await cdp.evaluate(gm, `document.querySelector('[data-phone-mode="evil-witch-poison"]').click()`);
  await wait(phones.Witch, `!!document.querySelector('button[aria-label="Cupid"]:not(:disabled)')`);
  await cdp.evaluate(phones.Witch, `document.querySelector('button[aria-label="Cupid"]').click()`); await cdp.click(phones.Witch, 'Confirm');
  await wait(gm, `(${read}).then(r=>Object.values(r.checkpoint.state.phoneSessions).some(s=>s.mode==='evil-witch-poison'&&s.completed))`);
  const witchSession = Object.values((await state()).phoneSessions).find(s=>s.mode==='evil-witch-poison');
  const poison = (await state()).sourceEffects.applications.find(a=>a.source.playerId===ids.Witch&&a.targetId===ids.Cupid&&a.effect==='poison');
  await cdp.evaluate(gm, `document.querySelector('[role=dialog] button[aria-label=Close]').click()`); await dismiss(); await cdp.evaluate(gm, `(${row('Cupid')}).click()`);
  const revertedSlot = await cdp.evaluate(gm, `(()=>{const b=document.querySelector('[data-attack-id="${poison.id}"]');return {id:b.dataset.contextSlot,index:[...document.querySelector('[data-context-root]').querySelectorAll('button')].indexOf(b),label:b.textContent}})()`);
  assert.equal(revertedSlot.id, poisonSlot.id); assert.equal(revertedSlot.index, poisonSlot.index);
  assert.equal(revertedSlot.label.trim(), 'Revert Poison \u2013 Evil Witch');
  assert.equal(await cdp.evaluate(gm, `!!document.querySelector('[data-context-action="drag:poison:${ids.Witch}"]')`), false);
  await cdp.contextAction(gm, `revert:${poison.id}`); await dismiss();
  await wait(gm, `(${read}).then(r=>!Object.values(r.checkpoint.state.phoneSessions).some(s=>s.id==='${witchSession.id}'))`);
  assert.equal((await state()).completedScriptLineKeys.includes(witchSession.lineKey), false);
  await cdp.evaluate(gm, "window.phase8CorrectionReload=true");
  await cdp.call('Page.reload', {}, gm);
  await wait(gm, "!window.phase8CorrectionReload && document.body.innerText.includes('End Night 2') && !document.querySelector('[aria-busy=true]') && !!document.querySelector('[data-phone-mode=evil-witch-poison]')");
  await cdp.evaluate(gm, `document.querySelector('[data-phone-mode="evil-witch-poison"]').click()`);
  await wait(phones.Witch, `!!document.querySelector('button[aria-label="Bunny"]:not(:disabled)')`);
  await cdp.evaluate(phones.Witch, `document.querySelector('button[aria-label="Bunny"]').click()`); await cdp.click(phones.Witch, 'Confirm');
  await wait(gm, `(${read}).then(r=>Object.values(r.checkpoint.state.phoneSessions).some(s=>s.mode==='evil-witch-poison'&&s.id!=='${witchSession.id}'&&s.completed))`);
  await cdp.evaluate(gm, `document.querySelector('[role=dialog] button[aria-label=Close]').click()`); await delay(600);
  // Correct the actual prevented attack: its private answer and linked log change
  // atomically, retaining the same result and no extra selection/use.
  const washerResult = Object.values((await state()).phoneSessions).find(s => s.washerwomanReveal);
  const hoodAttack = (await state()).gameplay.attacks.events.find(e => e.kind === 'attack' && e.targetId === ids.Hood);
  const revertHood = async () => {
    await dismiss(); await cdp.evaluate(gm, `(${row('Hood')}).click()`);
    await cdp.contextAction(gm, `revert:${hoodAttack.id}`); await dismiss();
  };
  failCorrection = true; await revertHood();
  await wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.deepEqual(Object.values((await state()).phoneSessions).find(s=>s.id===washerResult.id).washerwomanReveal.numbers, [4]);
  failCorrection = false; await revertHood();
  await wait(gm, `(${read}).then(r=>Object.values(r.checkpoint.state.phoneSessions).some(s=>s.id==='${washerResult.id}'&&s.resultRevision===2&&s.washerwomanReveal.numbers.length===0))`);
  assert.ok(correctionAttempts.length >= 2);
  assert.ok(correctionAttempts.every(a=>JSON.stringify(a)===JSON.stringify(correctionAttempts[0])), 'correction retry changed resolved command bytes');
  await cdp.evaluate(gm, `document.querySelector('[data-phone-mode="washerwoman-check"]').click()`);
  await wait(phones.Washer, "document.querySelector('[role=status] strong')?.textContent.trim()==='0'");
  assert.equal(Object.values((await state()).phoneSessions).find(s=>s.id===washerResult.id).resultRevision, 2);
  await cdp.call('Page.reload', {}, phones.Washer);
  await wait(phones.Washer, "document.querySelector('[role=status] strong')?.textContent.trim()==='0'");
  // A different phone never receives the Washerwoman's result.
  assert.equal(await cdp.evaluate(phones.Hunter, "!!document.querySelector('[role=dialog]') || document.body.innerText.includes('Washerwoman')"), false);
  await cdp.click(gm, 'Close'); await delay(600);
  const stableLogs = (await state()).gameLogEvents;
  await cdp.evaluate(gm, `document.querySelector('[data-line-checkbox]').click()`);
  await delay(600);
  assert.deepEqual((await state()).gameLogEvents, stableLogs, 'an unrelated script tick appended derived logs');
  assert.equal(stableLogs.some(e=>e.effect==='acted_tonight'), false, 'activity was recorded as a log row');
  await cdp.call('Page.reload', {}, gm);
  await wait(gm, "document.body.innerText.includes('End Night 2') && !document.querySelector('[aria-busy=true]')");
  await delay(1800);
  assert.deepEqual((await state()).gameLogEvents, stableLogs, 'refresh or projection appended derived logs');
  assert.equal((await icons('Hood')).includes('Damaged Clothes'), false);
  await check('SpareWolf', 'Full Immunity');
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.bigBadWolfCharges===0)`);
  assert.equal((await icons('SpareWolf')).includes('Full Immunity'), false);
  await cdp.click(gm, 'End Night 2');
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.gameCyclePhase==='day')`);
  await wait(gm, `!(${row('Wolf')}).querySelector('img[title="Acted Tonight"]')`);
  assert.equal((await icons('Wolf')).includes('Acted Tonight'), false, 'dawn retained a night activity marker');
  // The same game reaches a Village endgame with both Lovers, Cupid and the
  // non-Werewolf Evil Witch still alive. Red-X alone cannot satisfy Village.
  console.log('Phase 8: ordinary victory boundary, correction and personal outcomes');
  await action('Wolf', 'manual-kill::manual');
  await action('SpareWolf', 'manual-kill::manual');
  s = await state();
  for (const name of ['Wolf', 'SpareWolf']) {
    assert.equal(s.playerStatuses[ids[name]], 'dead-this-night');
    assert.equal(s.permanentlyDead.includes(ids[name]), false);
  }
  assert.equal(await cdp.evaluate(gm, "document.body.innerText.includes('No, continue')"), false);
  failVictoryBoundary = true; await cdp.click(gm, 'Start Tribunal'); await delay(1200);
  assert.ok(victoryAttempts.length > 0, 'failed Tribunal command was not observed');
  assert.equal((await state()).gameCyclePhase, 'day');
  assert.equal(await cdp.evaluate(gm, "document.body.innerText.includes('No, continue')"), false);
  assert.equal(await cdp.evaluate(phones.Washer, "document.body.innerText.includes('Victory!')"), false);
  failVictoryBoundary = false; await cdp.click(gm, 'Start Tribunal');
  await wait(gm, `(${read}).then(r=>['Wolf','SpareWolf'].every(n=>r.checkpoint.state.permanentlyDead.includes(${JSON.stringify(ids)}[n])))`);
  await wait(gm, "document.body.innerText.includes('Village Victory') && document.body.innerText.includes('No, continue')");
  assert.ok(victoryAttempts.length >= 2);
  assert.ok(victoryAttempts.every(a=>JSON.stringify(a)===JSON.stringify(victoryAttempts[0])), 'victory boundary retry changed command bytes');
  s = await state();
  for (const name of ['Other', 'Hunter']) {
    assert.ok(s.playerEffects[ids[name]].includes('lover'));
    assert.equal(s.permanentlyDead.includes(ids[name]), false);
  }
  for (const name of ['Cupid', 'Witch']) assert.equal(s.permanentlyDead.includes(ids[name]), false);
  await cdp.click(gm, 'No, continue');
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.declinedAutomaticVictory?.kind==='village')`);
  await cdp.evaluate(gm, 'window.phase8VictoryReload=true'); await cdp.call('Page.reload', {}, gm);
  await wait(gm, "!window.phase8VictoryReload && document.body.innerText.includes('Next Night') && !document.querySelector('[aria-busy=true]')");
  assert.equal(await cdp.evaluate(gm, "document.body.innerText.includes('No, continue')"), false, 'unchanged declined suggestion reopened after refresh');
  // Correct one actual wolf death, then apply a fresh death. Relevant state
  // changes reconsider the declined suggestion without changing relationships.
  const wolfAttack = (await state()).gameplay.attacks.events.find(e=>e.kind==='attack'&&e.targetId===ids.SpareWolf&&!e.reverted&&e.source.kind==='manual');
  await dismiss(); await cdp.evaluate(gm, `(${row('SpareWolf')}).click()`);
  await cdp.contextAction(gm, `revert:${wolfAttack.id}`); await dismiss();
  await wait(gm, `(${read}).then(r=>!r.checkpoint.state.permanentlyDead.includes('${ids.SpareWolf}')&&r.checkpoint.state.declinedAutomaticVictory===null)`);
  assert.equal(await cdp.evaluate(gm, "document.body.innerText.includes('No, continue')"), false);
  await action('SpareWolf', 'manual-kill::manual');
  await action('SpareWolf', 'manual-permanent::manual');
  await wait(gm, "document.body.innerText.includes('Village Victory') && document.body.innerText.includes('No, continue')");
  const display = await cdp.page(`${base}/display/${roomId}`, gm);
  await wait(display, "!!document.querySelector('button[aria-label=QR]') && document.body.innerText.includes('Tribunal 2')");
  await cdp.click(gm, 'Yes, end it');
  for (const name of ['Washer', 'Paranoid']) await wait(phones[name], "document.body.innerText.includes('Victory!') && document.body.innerText.includes('Village Victory')");
  for (const name of ['Other', 'Hunter', 'Cupid', 'Witch', 'Wolf']) await wait(phones[name], "document.body.innerText.includes('Defeat') && document.body.innerText.includes('Village Victory')");
  await wait(display, "document.body.innerText.includes('Village Victory')");
  const finished = hosted ? (await environment.rest(`rooms?id=eq.${roomId}`))[0] : await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'rooms',filters:[['id',${JSON.stringify(roomId)}]],cardinality:'single'})}).then(r=>r.json()).then(r=>r.data)`);
  assert.equal(finished.status, 'finished'); assert.equal(finished.game_over_state.kind, 'village');
  for (const name of ['Washer', 'Paranoid']) assert.equal(finished.game_over_state.perPlayer[ids[name]], 'victory');
  for (const name of ['Other', 'Hunter', 'Cupid', 'Witch', 'Wolf']) assert.equal(finished.game_over_state.perPlayer[ids[name]], 'defeat');
  assert.equal((await state()).gameLogEvents.filter(e=>e.action==='game_over').length, 1);
  for (const name of ['Other', 'Washer']) {
    await cdp.evaluate(phones[name], 'window.phase8OutcomeReload=true'); await cdp.call('Page.reload', {}, phones[name]);
    await wait(phones[name], `!window.phase8OutcomeReload && document.body.innerText.includes('${name === 'Other' ? 'Defeat' : 'Victory!'}') && document.body.innerText.includes('Village Victory')`);
  }
  assert.equal(errors.length,0,errors.join('\n'));assert.equal(externalRequests.length,0);
  console.log('PASS continuous setup/join/seating/manual assignment → night → day attacks → Tribunal deaths/Tetanus/Actor phone → approved Angel queue/refresh → next-night return; failed/identical protection retry, script/list correction, intrinsic prevention, saved Clothes/Alert/activity, disguise, phone correction/new attempt/GM refresh, failed/identical information correction retry, private refresh, stable log refresh and dawn → pending wolf attacks/failed identical Tribunal retry → Village despite unfulfilled Lovers/Cupid, decline/refresh/death correction/reconsideration → saved personal outcomes, shared display and private refresh; no fixture injection/external requests.');
} finally { await closeBrowser(cdp,browser);await lan?.close();if(environment&&roomId)await environment.rest(`rooms?id=eq.${roomId}`,{method:'DELETE'});await vite?.close();await removeBrowserRunDirectory(temporary,'wotct-phase8-'); }
