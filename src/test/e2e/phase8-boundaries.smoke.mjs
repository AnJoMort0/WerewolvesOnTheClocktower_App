// Continuous ordinary-control regression: no fixture roles or checkpoint injection.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { createServer, preview } from "vite";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { verifyFloatingControls, dragScriptToCircle, captureControlEvidence } from "./helpers/phase8Controls.mjs";
import { localHostedEnvironment } from "./helpers/localSupabase.mjs";
const temporary = mkdtempSync(resolve(tmpdir(), "wotct-phase8-"));
const errors = [], externalRequests = [], attempts = [];
let failProtection = false, failCorrection = false, failVictoryBoundary = false, failReturn = false;
const correctionAttempts = [], victoryAttempts = [], returnAttempts = [];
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
    if (process.env.PHASE8_HOSTED_BUILD === '1') vite = await preview({ configFile: 'config/vite.config.ts',
      build: { outDir: resolve('.build/phase8-hosted-app') }, preview: { host: '127.0.0.1', port: 4198, strictPort: true } });
    else { vite=await createServer({configFile:'config/vite.config.ts',server:{host:'127.0.0.1',port:4198,strictPort:true,hmr:false}});await vite.listen(); }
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
      if (failReturn || returnAttempts.some(a => a.id === command.id)) returnAttempts.push(command);
      if (!failProtection && !failCorrection && !failVictoryBoundary && !failReturn) return false;
      void client.call('Fetch.failRequest', { requestId, errorReason: 'Aborted' }, message.sessionId).catch(e => errors.push(e.message));
      return true;
    },
  }));
  const reload = async (page, ready) => {
    await cdp.evaluate(page, 'window.phase8BeforeReload=true'); await cdp.call('Page.reload', {}, page);
    await wait(page, `!window.phase8BeforeReload && (${ready})`);
  };
  const english = async page => { await cdp.evaluate(page, "localStorage.setItem('preferred_language','en')"); await reload(page, "!!document.querySelector('#root')?.children.length"); };
  const joinReady = async page => {
    const retry = "[...document.querySelectorAll('button')].find(b=>['Retry','Réessayer','Tentar novamente'].includes(b.textContent.trim()))";
    await wait(page, `!!document.querySelector('input') || !!(${retry})`);
    if (!await cdp.evaluate(page, "!!document.querySelector('input')")) {
      await cdp.evaluate(page, `(${retry}).click()`);
      console.log('Recovered one transient room lookup through the existing Retry control');
    }
    await wait(page, "!!document.querySelector('input')");
  };
  console.log(`Phase 8 ${hosted ? "local hosted" : "prepared LAN"}: ordinary room setup`);
  const gm = await cdp.page(base); await english(gm); await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await wait(gm, "!!document.querySelector('input[data-game-mode=advanced]')");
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
  await wait(gm, "!!document.querySelector('input[data-game-mode=advanced]')");
  if (await cdp.evaluate(gm, "document.querySelector('input[data-game-mode=advanced]').checked===false")) await cdp.evaluate(gm, "document.querySelector('input[data-game-mode=advanced]').click()");
  await wait(gm,`(${read}).then(r=>r?.checkpoint?.state.advancedEnabled===true)`);
  const code = hosted ? (await environment.rest(`rooms?id=eq.${roomId}`))[0].code : await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'rooms',filters:[['id',${JSON.stringify(roomId)}]],cardinality:'single'})}).then(r=>r.json()).then(r=>r.data.code)`);
  const roles = { Actor: "a04", Paranoid: "v10", Knight: "v07", Wolf: "e01", Angel: "v18", Other: "v02", SpareWolf: "m01", Hunter: "v08", Hood: "v08b", Cupid: "s01", Washer: "v12", Bunny: "v21", Investigator: "v28", Thief: "f01", Spy: "f02", Shaman: "e03", Witch: "e02", Dog: "a02" }, phones = {};
  for (const name of Object.keys(roles)) {
    console.log(`Phase 8: joining ${name}`);
    const phone = await cdp.page(`${base}/join/${code}`); await english(phone);
    await joinReady(phone);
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
  // Phase 8B: the ordinarily assigned flexible characters have no faction before choosing.
  const assertNeutral = async name => {
    assert.equal((await state()).playerEffects[ids[name]]?.includes('villager_aligned') ?? false, false);
    assert.equal(await cdp.evaluate(gm, `!!(${row(name)}).querySelector('img[title="Villager"],img[title="Evil Being"]')`), false);
    assert.equal(await cdp.evaluate(phones[name], "!!document.querySelector('button[aria-label*=\"win with the Village\"]')"), false);
  };
  for (const name of ['Thief', 'Spy']) await assertNeutral(name);
  await reload(gm, "document.body.innerText.includes('End Night 1') && !document.querySelector('[aria-busy=true]')");
  for (const name of ['Thief', 'Spy']) { await reload(phones[name], "!!document.querySelector('#root')?.children.length"); await assertNeutral(name); }
  await action("Paranoid", `drag:role-a04:${ids.Actor}`);
  await wait(gm,`(${read}).then(r=>r.checkpoint.state.playerEffects['${ids.Paranoid}']?.includes('idol'))`);
  await cdp.click(gm, "End Night 1");
  await verifyFloatingControls(cdp, gm, async () => {
    await dismiss(); await cdp.evaluate(gm, `(${row('Knight')}).scrollIntoView({block:'center'});(${row('Knight')}).click()`);
  }, dismiss, `drag:role-v10:${ids.Paranoid}`);
  await action("Knight", `drag:role-v10:${ids.Paranoid}`);
  await action("Other", `drag:role-v10:${ids.Paranoid}`);
  await action("Paranoid", "manual-kill::manual");
  // An ordinary day death must expose Angel before Tribunal finalization.
  await action('Investigator', 'manual-permanent::manual');
  await cdp.evaluate(gm, `(${row('Investigator')}).click()`);
  await cdp.revealContextAction(gm, `drag:role-v18:${ids.Angel}`);
  await dismiss();
  failReturn = true; await action('Investigator', `drag:role-v18:${ids.Angel}`);
  await wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.equal((await state()).returnActions.length, 0);
  assert.equal((await state()).angelCharges, 0);
  failReturn = false; await action('Investigator', `drag:role-v18:${ids.Angel}`);
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.returnActions.some(a=>a.source.playerId==='${ids.Angel}'&&!a.reverted))`);
  assert.ok(returnAttempts.length >= 2);
  assert.ok(returnAttempts.every(a=>JSON.stringify(a)===JSON.stringify(returnAttempts[0])), 'Angel retry changed command bytes');
  const dayReturn = (await state()).returnActions.find(a=>!a.reverted);
  assert.equal(dayReturn.targetId, ids.Investigator);
  assert.equal(dayReturn.source.mechanicalRole, 'v18');
  assert.equal(dayReturn.dueNight, 2);
  assert.equal((await state()).angelCharges, 1);
  // Correct only this queue, then its death, before continuing the same game.
  await action('Investigator', `revert:${dayReturn.id}`);
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.angelCharges===0)`);
  assert.ok((await state()).permanentlyDead.includes(ids.Investigator));
  const dayAttack = (await state()).gameplay.attacks.events.find(a=>a.kind==='attack'&&a.targetId===ids.Investigator&&!a.reverted);
  await action('Investigator', `revert:${dayAttack.id}`);
  await wait(gm, `(${read}).then(r=>!r.checkpoint.state.permanentlyDead.includes('${ids.Investigator}'))`);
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
  await wait(gm, "!!document.querySelector('img[title^=" + JSON.stringify("will Resurrect") + "]')");
  s=await state();assert.equal(s.permanentlyDead.includes(ids.Other),true);assert.equal(s.returnActions.filter(a=>a.kind==='angel'&&!a.reverted).length,1);
  await action('Paranoid', `drag:role-v18:${ids.Angel}`);
  s = await state();
  const originalQueue = s.returnActions.find(a=>!a.reverted&&a.source.playerId===ids.Angel);
  const secondQueue = s.returnActions.find(a=>!a.reverted&&a.targetId===ids.Paranoid);
  assert.equal(secondQueue.targetId, ids.Paranoid);
  assert.equal(s.angelCharges, 2);
  await action('Paranoid', `revert:${secondQueue.id}`);
  s = await state();
  assert.deepEqual(s.returnActions.find(a=>a.id===originalQueue.id), originalQueue);
  assert.equal(s.angelCharges, 1);
  await action('Paranoid', `drag:role-v18:${ids.Angel}`);
  await reload(gm,"!!document.querySelector('img[title^=" + JSON.stringify("will Resurrect") + "]') && !document.querySelector('[aria-busy=true]')");
  assert.equal((await state()).returnActions.filter(a=>!a.reverted&&!a.completed).length, 2);
  await cdp.click(gm,"Next Night");await wait(gm,`(${read}).then(r=>r.checkpoint.state.nightNumber===2&&!r.checkpoint.state.permanentlyDead.includes('${ids.Other}'))`);
  s = await state();
  assert.equal(s.permanentlyDead.includes(ids.Paranoid), false);
  assert.equal(s.paranoidCharges, 0); assert.equal(s.actorCopiedRole, null);
  assert.equal(s.angelCharges, 2);
  assert.ok(s.returnActions.filter(a=>!a.reverted).every(a=>a.completed));
  console.log('PASS ordinary day/Tribunal Angel availability, separate queues/correction, failed identical retry, GM refresh and next-night return');
  for (const name of ['Thief', 'Spy']) await assertNeutral(name);
  await action('Thief', `alignment:evil_being:${ids.Thief}`);
  await action('Spy', `alignment:villager_aligned:${ids.Spy}`);
  const factionChoice = (await state()).objectiveActions.find(a=>a.source?.playerId===ids.Thief&&!a.reverted);
  assert.equal(factionChoice.source.mechanicalRole, 'f01');
  await reload(gm, "document.body.innerText.includes('End Night 2') && !document.querySelector('[aria-busy=true]')");
  await reload(phones.Thief, "!!document.querySelector('button[aria-label*=\"win with the Werewolves\"]')");
  await reload(phones.Spy, "!!document.querySelector('button[aria-label*=\"win with the Village\"]')");
  await action('Thief', `revert:${factionChoice.id}`); await assertNeutral('Thief');
  await action('Thief', `alignment:villager_aligned:${ids.Thief}`);
  await wait(phones.Thief, "!!document.querySelector('button[aria-label*=\"win with the Village\"]')");
  console.log('PASS neutral flexible assignment/recovery, actual night-2 Good/Evil choices, source correction and private recovery');
  const inspectAction = async (name,id) => {
    await dismiss(); await cdp.evaluate(gm, `(${row(name)}).click()`); await cdp.revealContextAction(gm,id);
    const result=await cdp.evaluate(gm, `(()=>{const b=document.querySelector('[data-context-action='+CSS.escape(${JSON.stringify(id)})+']');return {text:b.textContent,slot:b.dataset.contextSlot,art:b.querySelector('img')?.getAttribute('src'),undo:!!b.querySelector('svg')}})()`);
    await dismiss(); return result;
  };
  const thiefControl=await inspectAction('Other',`drag:role-f01:${ids.Thief}`);
  const matchesArtwork = (actual,file) => actual?.includes(file) || actual === `data:image/webp;base64,${readFileSync(resolve('src/assets/display/icons',`${file}.webp`)).toString('base64')}`;
  assert.equal(thiefControl.text,'Vote Stolen \u2013 Thief'); assert.ok(matchesArtwork(thiefControl.art,'vote_revoked'));
  const execution=await inspectAction('Other','execute'); assert.ok(matchesArtwork(execution.art,'ghost_executed'));
  await action('Other',`drag:role-f01:${ids.Thief}`);
  const stolen=(await state()).sourceEffects.applications.find(a=>a.source.playerId===ids.Thief&&!a.reverted&&a.effect==='vote_revoked');
  const thiefRevert=await inspectAction('Other',`revert:${stolen.id}`);
  assert.equal(thiefRevert.text,'Revert Vote Stolen \u2013 Thief'); assert.equal(thiefRevert.slot,thiefControl.slot); assert.ok(thiefRevert.undo);
  await action('Other',`revert:${stolen.id}`);
  console.log('PASS established named action/effect artwork, execution artwork and stable Apply/Revert identity');
  // Dog chooses its owner at its approved second-night position.
  await action('Angel', `drag:role-a02:${ids.Dog}`);
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.dogWolfStates['${ids.Dog}']?.ownerPlayerId==='${ids.Angel}')`);
  assert.equal(await cdp.evaluate(gm,"!!document.querySelector('img[title^=" + JSON.stringify("will Resurrect") + "]')"),false);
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
  await joinReady(gamblerPhone);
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
  const travellerModal = "[...document.querySelectorAll('[data-game-modal][data-state=open]')].find(m=>m.querySelector('[data-testid=traveller-role-card]'))";
  for (const page of [gamblerPhone, gm]) {
    await wait(page, `!!(${travellerModal}) && !document.querySelector('[aria-busy=true]')`);
    await delay(250); // Measure and operate the settled Traveller reveal, excluding other/closing panels.
    const bounds = await cdp.evaluate(page, `(()=>{const m=(${travellerModal}),b=m.querySelector('[data-game-body]'),f=m.lastElementChild;return {body:b.getBoundingClientRect().toJSON(),footer:(f===b?m:f).getBoundingClientRect().toJSON(),hasFooter:f!==b,overflow:getComputedStyle(b).overflowY}})()`);
    assert.equal(bounds.overflow, 'auto'); assert.ok(bounds.hasFooter ? bounds.body.bottom <= bounds.footer.top + 1 : bounds.body.bottom <= bounds.footer.bottom);
    await cdp.evaluate(page, `(${travellerModal}).querySelector('button[aria-label=Expand]').click()`);
    await wait(page, `(${travellerModal})?.dataset.expanded==='true'`);
    await cdp.evaluate(page, `(${travellerModal}).querySelector('button[aria-label="Restore size"]').click()`);
    const beforeScroll = await cdp.evaluate(page, 'scrollY');
    await cdp.call('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 1, y: 1, deltaX: 0, deltaY: 300 }, page);
    await delay(200); assert.equal(await cdp.evaluate(page, 'scrollY'), beforeScroll, 'the private modal allowed background scrolling');
  }
  await cdp.click(gamblerPhone, 'I understand');
  await wait(gm, "document.body.innerText.includes('Drag this Traveller between two players to seat them.')");
  await cdp.evaluate(gm, `(async()=>{const source=[...document.querySelectorAll('[draggable=true]')].find(e=>e.title?.startsWith('Gambler'));const dataTransfer=new DataTransfer();source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer}));await new Promise(resolve=>requestAnimationFrame(resolve));const target=document.querySelector('[aria-label="Insert after seat 3"]');target.dispatchEvent(new DragEvent('dragenter',{bubbles:true,dataTransfer}));target.dispatchEvent(new DragEvent('dragover',{bubbles:true,dataTransfer}));target.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer}));})()`);
  await wait(gm, "!document.querySelector('[draggable=true][title^=Gambler]') && !!document.querySelector('[data-phone-mode=gambler-guess]')");
  await cdp.evaluate(gm, "document.querySelector('[data-phone-mode=gambler-guess]').click()");
  await wait(gamblerPhone, "!!document.querySelector('[data-testid=gambler-player-circle] button[aria-label=Other]:not(:disabled)')");
  // Phase 8C: a legal four-player path previously exceeded the checkpoint's
  // completion-identity limit and locked every later command before HTTP.
  await cdp.evaluate(gamblerPhone, "document.querySelector('[data-testid=gambler-player-circle] button[aria-label=Actor]').click()");
  await cdp.evaluate(gamblerPhone, "document.querySelector('[data-testid=gambler-player-circle] button[aria-label=Gambler]').click()"); await cdp.click(gamblerPhone, 'Confirm');
  await wait(gamblerPhone, "!!document.querySelector('[data-testid=gambler-role-grid] button[aria-label=Gambler]')");
  await cdp.evaluate(gamblerPhone, "document.querySelector('[data-testid=gambler-role-grid] button[aria-label=Gambler]').click()"); await cdp.click(gamblerPhone, 'Confirm');
  await wait(gamblerPhone, "document.querySelector('[role=status] strong')?.textContent==='YES'");
  const safeBet = Object.values((await state()).phoneSessions).find(s=>s.gamblerReveal?.roleId==='t02');
  assert.equal(safeBet.gamblerReveal.correct, true); assert.deepEqual(safeBet.gamblerReveal.playerIds,[ids.Actor, ids.Paranoid, ids.Knight, safeBet.sourcePlayerId]);
  assert.ok((await state()).gameplay.completedPhoneActionIds.every(id=>id.length<=200));
  assert.equal((await state()).playerStatuses[safeBet.sourcePlayerId]??'alive','alive');
  await cdp.click(gm, 'Close'); await delay(600); await action('Gambler',`revert:${safeBet.id}`);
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
  // Observation snapshots use the mechanics present at the instant of the action.
  await action('Hood', 'drag:kill:manual');
  const unseenAttack = (await state()).gameplay.attacks.events.find(a=>a.kind==='attack'&&a.targetId===ids.Hood&&!a.reverted);
  const unseenLog = (await state()).gameLogEvents.find(e=>e.actionId===unseenAttack.id&&e.attackOutcome);
  assert.equal(unseenLog.action, 'kill'); assert.equal(unseenLog.attackOutcome, 'prevented');
  for (const participant of [unseenLog.actor,unseenLog.target].filter(Boolean)) assert.ok(participant.effects.every(e=>!e.startsWith('clothes_')&&!['alert','acted_tonight'].includes(e)));
  for (const [name,role] of [['Washer','a07'],['Bunny','v05'],['Investigator','v29']]) {
    await dismiss(); await cdp.evaluate(gm, `(${row(name)}).querySelector('[role=combobox]').click()`);
    await wait(gm, `!![...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${role}.'))`);
    await cdp.evaluate(gm, `[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${role}.')).click()`);
    await wait(gm, `(${read}).then(r=>r.checkpoint.state.roleAssignments['${ids[name]}']==='${role}')`);
  }
  await cdp.click(gm, 'Confirm Changes');
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.pendingChanges===false)`);
  assert.deepEqual((await state()).gameLogEvents.find(e=>e.id===unseenLog.id), unseenLog, 'later observers rewrote the historic snapshot');
  await action('Hood', `revert:${unseenAttack.id}`);
  console.log('PASS snapshots without observer mechanics and unchanged historical snapshots after ordinary role changes');
  // Continue the same ordinary game into observer/protection/use regressions.
  const icons = async (name) => cdp.evaluate(gm, `Array.from((${row(name)}).querySelectorAll('img[title]')).map(i=>i.title)`);
  const check = async (name, label, index = 0) => {
    await dismiss(); await wait(gm, "!document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(gm, `(${row(name)}).querySelectorAll('[role=checkbox][aria-label^=${JSON.stringify(label)}]')[${index}].click()`);
  };
  await action('Other', `drag:role-s01:${ids.Cupid}`);
  await action('Hunter', `drag:role-s01:${ids.Cupid}`);
  const cupidBoxes=await cdp.evaluate(gm, `Array.from(document.querySelectorAll('[role=checkbox][aria-label^="Cupid Immunity"]')).map(b=>{const r=b.getBoundingClientRect(),label=b.closest('label').getBoundingClientRect();return {width:r.width,height:r.height,targetWidth:label.width,targetHeight:label.height,script:!!b.closest('[draggable]')?.querySelector('[data-line-checkbox]')}})`);
  assert.ok(cupidBoxes.length>=4, 'script/list/circle Cupid controls are missing');
  for (const box of cupidBoxes) { assert.equal(box.width,box.script?20:16); assert.equal(box.height,box.width); }
  const immunityControl=await inspectAction('Other',`cupid-protect:immunity_cupid:${ids.Cupid}`);
  assert.equal(immunityControl.text,'Cupid Immunity \u2013 Cupid'); assert.ok(matchesArtwork(immunityControl.art,'immunity_cupid'));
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
  const preventedLog=(await state()).gameLogEvents.find(e=>e.target?.id===ids.Hood&&e.attackOutcome==='prevented');
  assert.equal(preventedLog.action,'kill'); assert.ok(preventedLog.target.effects.includes('clothes_damaged'));
  assert.ok(preventedLog.target.effects.includes('alert'));
  assert.ok((await state()).gameLogEvents.every(e=>!e.effect?.startsWith('clothes_')&&!['alert','acted_tonight'].includes(e.effect)));
  await cdp.evaluate(gm, "document.querySelector('button[aria-label=\"Game log\"]').click()");
  await wait(gm, "[...document.querySelectorAll('[data-log-row]')].some(r=>r.textContent.includes('Hood')&&r.textContent.includes('Prevented'))");
  const namedAttempt=await cdp.evaluate(gm, "(()=>{const r=[...document.querySelectorAll('[data-log-row]')].find(r=>r.textContent.includes('Hood')&&r.textContent.includes('Prevented'));return {text:r.textContent,art:[...r.querySelectorAll('img')].map(i=>i.getAttribute('src'))}})()");
  assert.ok(namedAttempt.text.includes('Kill')); assert.ok(!namedAttempt.text.includes('Character action'));
  assert.ok(namedAttempt.art.some(src=>matchesArtwork(src,'ghost')));
  await cdp.click(gm,'Close'); await delay(500);
  console.log('PASS consistent Cupid checkbox geometry, existing immunity artwork and rendered named prevented-attack log');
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
  const hoodAttack = (await state()).gameplay.attacks.events.find(e => e.kind === 'attack' && e.targetId === ids.Hood && !e.reverted);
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
  await reload(phones.Washer, "document.querySelector('[role=status] strong')?.textContent.trim()==='0'");
  // A different phone never receives the Washerwoman's result.
  assert.equal(await cdp.evaluate(phones.Hunter, "!!document.querySelector('[role=dialog]') || document.body.innerText.includes('Washerwoman')"), false);
  await cdp.click(gm, 'Close'); await delay(600);
  // Acquire an observer after the prevented/saved attacks have already happened.
  // Returning the first Idol ended Actor's old power; the second choice is legal.
  await action('Washer', `drag:role-a04:${ids.Actor}`);
  await action('Washer', 'manual-permanent::manual');
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.actorCopiedRole==='a07')`);
  await wait(phones.Actor, "document.body.innerText.includes('Washerwoman')");
  const acquiredControl = `[...document.querySelectorAll('[data-phone-mode="washerwoman-check"]')].find(b=>b.closest('[data-script-actions]')?.closest('[draggable]')?.innerText.includes('Actor'))`;
  await wait(gm, `!!(${acquiredControl})`);
  await cdp.evaluate(gm, `(${acquiredControl}).click()`);
  await wait(phones.Actor, "!!document.querySelector('button[aria-label=Bunny]:not(:disabled)')");
  await cdp.evaluate(phones.Actor, "document.querySelector('button[aria-label=Bunny]').click()"); await cdp.click(phones.Actor, 'Confirm');
  // The saved attack leaves blood/damage; the independent Witch poison leaves a stain.
  await wait(gm, `(${read}).then(r=>Object.values(r.checkpoint.state.phoneSessions).some(s=>s.sourcePlayerId==='${ids.Actor}'&&s.washerwomanReveal?.numbers.join(',')==='1,2,4'))`);
  const acquiredResult = Object.values((await state()).phoneSessions).find(s=>s.sourcePlayerId===ids.Actor&&s.washerwomanReveal);
  assert.equal(acquiredResult.washerwomanReveal.targetPlayerId, ids.Bunny);
  await cdp.evaluate(phones.Actor, 'window.phase8ObserverReload=true'); await cdp.call('Page.reload', {}, phones.Actor);
  await wait(phones.Actor, "!window.phase8ObserverReload && ['1. Bloodied Clothes','2. Stained Clothes','4. Damaged Clothes'].every(t=>document.querySelector('[role=status]')?.textContent.includes(t))");
  assert.equal(await cdp.evaluate(phones.Hunter, "!!document.querySelector('[role=dialog]')"), false);
  await cdp.click(gm, 'Close'); await delay(600);
  const washerDeath = (await state()).gameplay.attacks.events.find(a=>a.kind==='attack'&&a.targetId===ids.Washer&&!a.reverted);
  await action('Washer', `revert:${washerDeath.id}`);
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.actorCopiedRole===null&&!Object.values(r.checkpoint.state.phoneSessions).some(s=>s.id==='${acquiredResult.id}'))`);
  assert.deepEqual(Object.values((await state()).phoneSessions).find(s=>s.id===washerResult.id).washerwomanReveal.numbers, []);
  await wait(phones.Actor, "!document.querySelector('[role=dialog]')");
  console.log('PASS late Actor observer acquired after saved attacks, private result/refresh and acquisition correction retaining the independent original result');
  const stableLogs = (await state()).gameLogEvents;
  for (let update = 0; update < 3; update++) {
    const revision = await cdp.evaluate(gm, `(${read}).then(r=>r.revision)`);
    await cdp.evaluate(gm, `document.querySelector('[data-line-checkbox]').click()`);
    await wait(gm, `(${read}).then(r=>r.revision>${revision})`);
    assert.deepEqual((await state()).gameLogEvents, stableLogs, 'an unrelated saved script update appended derived logs');
  }
  assert.equal(stableLogs.some(e=>e.effect==='acted_tonight'), false, 'activity was recorded as a log row');
  await reload(gm, "document.body.innerText.includes('End Night 2') && !document.querySelector('[aria-busy=true]')");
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
  // The original's two uses are spent. Dog's acquired uses remain independent.
  await action('Investigator', 'manual-permanent::manual');
  await action('Investigator', `drag:role-v18:${ids.Dog}`);
  s = await state();
  const copiedQueue = s.returnActions.find(a=>!a.reverted&&!a.completed&&a.source.playerId===ids.Dog);
  assert.equal(copiedQueue.targetId, ids.Investigator);
  assert.equal(copiedQueue.dueNight, 3);
  assert.notEqual(copiedQueue.source.powerId, originalQueue.source.powerId);
  assert.equal(s.angelCharges, 2); assert.equal(s.dogWolfStates[ids.Dog].powerState.angelCharges, 1);
  await action('Investigator', `revert:${copiedQueue.id}`);
  s = await state();
  assert.equal(s.dogWolfStates[ids.Dog].powerState.angelCharges, 0); assert.equal(s.angelCharges, 2);
  assert.ok(s.permanentlyDead.includes(ids.Investigator));
  await cdp.click(phones.Dog, 'Resurrect');
  await wait(phones.Dog, "!!document.querySelector('button[aria-label=Investigator]:not(:disabled)')");
  await cdp.evaluate(phones.Dog, "document.querySelector('button[aria-label=Investigator]').click()");
  await cdp.click(phones.Dog, 'Confirm'); await cdp.click(gm, 'Accept');
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.returnActions.some(a=>!a.reverted&&!a.completed&&a.source.playerId==='${ids.Dog}'))`);
  const allocationsBeforeReturn = (await state()).powerAllocationIds;
  for (const page of [gm, phones.Dog, phones.Investigator]) {
    await cdp.evaluate(page, 'window.phase8ReturnReload=true'); await cdp.call('Page.reload', {}, page);
    await wait(page, "!window.phase8ReturnReload && !!document.querySelector('#root')?.children.length");
  }
  await wait(gm, "document.body.innerText.includes('Start Tribunal') && !document.querySelector('[aria-busy=true]')");
  assert.ok((await icons('Investigator')).some(label => label.startsWith('will Resurrect')));
  await cdp.click(gm, 'Start Tribunal'); await cdp.click(gm, 'Next Night');
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.nightNumber===3&&!r.checkpoint.state.permanentlyDead.includes('${ids.Investigator}'))`);
  // The existing structural phase marker follows the phase command. Capture the
  // complete saved section before testing refresh; require exactly one marker.
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.gameLogEvents.some(e=>e.action==='phase'&&e.phase==='night'&&e.phaseNumber===3))`);
  s = await state();
  assert.equal(s.gameLogEvents.filter(e=>e.action==='phase'&&e.phase==='night'&&e.phaseNumber===3).length, 1);
  assert.equal(s.gameLogEvents.filter(e=>e.action==='resurrect'&&e.target?.id===ids.Investigator).length, 1);
  assert.equal(s.angelCharges, 2); assert.equal(s.dogWolfStates[ids.Dog].powerState.angelCharges, 1);
  assert.notEqual(s.powerAllocationIds[ids.Investigator], allocationsBeforeReturn[ids.Investigator]);
  const returnedAllocation = s.powerAllocationIds[ids.Investigator], returnedLogs = s.gameLogEvents;
  await cdp.evaluate(gm, 'window.phase8SettlementReload=true'); await cdp.call('Page.reload', {}, gm);
  await wait(gm, "!window.phase8SettlementReload && document.body.innerText.includes('End Night 3') && !document.querySelector('[aria-busy=true]')");
  assert.equal((await state()).powerAllocationIds[ids.Investigator], returnedAllocation);
  assert.deepEqual((await state()).gameLogEvents, returnedLogs);
  await cdp.click(gm, 'End Night 3'); await wait(gm, "document.body.innerText.includes('Start Tribunal')");
  console.log('PASS independent Dog–Angel contextual/phone queue, source correction/refund, private/GM refresh and exactly-once next-night allocation/log recovery');
  // Retain the earlier continuous game's living/dead Village outcome coverage.
  await action('Paranoid', 'manual-permanent::manual');
  assert.ok((await state()).permanentlyDead.includes(ids.Paranoid));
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
  await wait(display, "!!document.querySelector('button[aria-label=QR]') && document.body.innerText.includes('Tribunal 3')");
  await cdp.click(gm, 'Yes, end it');
  for (const name of ['Washer', 'Paranoid']) await wait(phones[name], "document.body.innerText.includes('Victory!') && document.body.innerText.includes('Village Victory')");
  for (const name of ['Other', 'Hunter', 'Cupid', 'Witch', 'Wolf']) await wait(phones[name], "document.body.innerText.includes('Defeat') && document.body.innerText.includes('Village Victory')");
  await wait(display, "document.body.innerText.includes('Village Victory')");
  const finished = hosted ? (await environment.rest(`rooms?id=eq.${roomId}`))[0] : await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'rooms',filters:[['id',${JSON.stringify(roomId)}]],cardinality:'single'})}).then(r=>r.json()).then(r=>r.data)`);
  assert.equal(finished.status, 'finished'); assert.equal(finished.game_over_state.kind, 'village');
  assert.ok(Object.values(finished.game_over_state.gameLog.playerEffects).every(effects=>!effects.includes('acted_tonight')),
    'the final-circle log snapshot leaked night-only activity into Tribunal');
  for (const name of ['Washer', 'Paranoid']) assert.equal(finished.game_over_state.perPlayer[ids[name]], 'victory');
  for (const name of ['Other', 'Hunter', 'Cupid', 'Witch', 'Wolf']) assert.equal(finished.game_over_state.perPlayer[ids[name]], 'defeat');
  assert.equal((await state()).gameLogEvents.filter(e=>e.action==='game_over').length, 1);
  for (const name of ['Other', 'Washer']) {
    await cdp.evaluate(phones[name], 'window.phase8OutcomeReload=true'); await cdp.call('Page.reload', {}, phones[name]);
    await wait(phones[name], `!window.phase8OutcomeReload && document.body.innerText.includes('${name === 'Other' ? 'Defeat' : 'Victory!'}') && document.body.innerText.includes('Village Victory')`);
  }
  assert.equal(errors.length,0,errors.join('\n'));assert.equal(externalRequests.length,0);
  console.log('PASS continuous setup/join/seating/manual assignment → day/Tribunal deaths/Tetanus/Actor → original Angel failed identical retry, queue correction/refresh and next-night returns → protection, prevention/saved Clothes, real scrolling drags, Traveller/Gambler, private correction/new attempts → late Actor observer acquisition/private refresh/withdrawal → repeated durable unrelated updates and stable logs → independent Dog–Angel contextual/phone correction/refresh/next-night return → pending wolf attacks/failed identical Tribunal retry → Village despite unfulfilled Lovers/Cupid, decline/refresh/death correction/reconsideration → living/dead personal outcomes, shared display and private refresh; no fixture injection/external requests.');
} finally { await closeBrowser(cdp,browser);await lan?.close();if(environment&&roomId)await environment.rest(`rooms?id=eq.${roomId}`,{method:'DELETE'});await vite?.close();await removeBrowserRunDirectory(temporary,'wotct-phase8-'); }
