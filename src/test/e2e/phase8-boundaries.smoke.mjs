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
import { localHostedEnvironment } from "./helpers/localSupabase.mjs";
const temporary = mkdtempSync(resolve(tmpdir(), "wotct-phase8-"));
const errors = [], externalRequests = [];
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
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, allowedOrigins: hosted ? [environment.api] : [], errors, externalRequests }));
  const english = async page => { await cdp.evaluate(page, "localStorage.setItem('preferred_language','en');window.phase8BeforeReload=true"); await cdp.call("Page.reload", {}, page); await wait(page,"!window.phase8BeforeReload && !!document.querySelector('#root')?.children.length"); };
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
  const roles = { Actor: "a04", Paranoid: "v10", Knight: "v07", Wolf: "e01", Angel: "v18", Other: "v02", SpareWolf: "m01", Hunter: "v08" }, phones = {};
  for (const name of Object.keys(roles)) {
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
  const dismiss = async () => { await cdp.evaluate(gm, "document.activeElement?.blur()"); await cdp.call('Input.dispatchMouseEvent',{type:'mouseMoved',x:1,y:1},gm); for (let i=0;i<3;i++) { await cdp.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',windowsVirtualKeyCode:27},gm); await cdp.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',windowsVirtualKeyCode:27},gm); } await wait(gm,"!document.querySelector('[data-radix-popper-content-wrapper]')"); };
  const action = async (name, id) => { await dismiss(); await wait(gm,"!document.querySelector('[aria-busy=true]')"); await cdp.evaluate(gm, `(${row(name)}).click()`); await cdp.contextAction(gm,id); await delay(1200); await dismiss(); };
  await action("Paranoid", `drag:role-a04:${ids.Actor}`);
  await wait(gm,`(${read}).then(r=>r.checkpoint.state.playerEffects['${ids.Paranoid}']?.includes('idol'))`);
  await cdp.click(gm, "End Night 1");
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
  await wait(gm,`!!document.querySelector('[data-attack-id="${knightAttack.id}"]')`);
  await cdp.evaluate(gm,`document.querySelector('[data-attack-id="${knightAttack.id}"]').click()`);await dismiss();
  await wait(gm,`(${read}).then(r=>!r.checkpoint.state.permanentlyDead.includes('${ids.Wolf}')&&!r.checkpoint.state.permanentlyDead.includes('${ids.Knight}'))`);
  assert.equal((await state()).permanentlyDead.includes(ids.Other),true);
  await cdp.evaluate(gm,`(${row('Other')}).click()`);
  await wait(gm,`!!document.querySelector('[data-context-action="drag:role-v18:${ids.Angel}"]')`);await dismiss();
  // Ordinary Tribunal finalization now makes the corpse eligible for Angel.
  await cdp.click(phones.Angel,"Resurrect");
  await wait(phones.Angel,"!!document.querySelector('button[aria-label=Other]')");
  await cdp.evaluate(phones.Angel,"document.querySelector('button[aria-label=Other]').click()"); await cdp.click(phones.Angel,"Confirm"); await cdp.click(gm,"Accept");
  await wait(gm, "!!document.querySelector('img[title=" + JSON.stringify("Will Resurrect") + "]')");
  s=await state();assert.equal(s.permanentlyDead.includes(ids.Other),true);assert.equal(s.returnActions.filter(a=>a.kind==='angel').length,1);
  await cdp.call('Page.reload',{},gm);await wait(gm,"!!document.querySelector('img[title=" + JSON.stringify("Will Resurrect") + "]')");
  await cdp.click(gm,"Next Night");await wait(gm,`(${read}).then(r=>r.checkpoint.state.nightNumber===2&&!r.checkpoint.state.permanentlyDead.includes('${ids.Other}'))`);
  assert.equal(await cdp.evaluate(gm,"!!document.querySelector('img[title=" + JSON.stringify("Will Resurrect") + "]')"),false);
  assert.equal(errors.length,0,errors.join('\n'));assert.equal(externalRequests.length,0);
  console.log('PASS continuous setup/join/seating/manual assignment → night → day attacks → Tribunal deaths/Tetanus/Actor phone → approved Angel queue/refresh → next-night return; no fixture injection/external requests.');
} finally { await closeBrowser(cdp,browser);await lan?.close();if(environment&&roomId)await environment.rest(`rooms?id=eq.${roomId}`,{method:'DELETE'});await vite?.close();await removeBrowserRunDirectory(temporary,'wotct-phase8-'); }
