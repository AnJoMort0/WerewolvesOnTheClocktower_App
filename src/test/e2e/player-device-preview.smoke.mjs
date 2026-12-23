// Genuine additional player tabs, ordinary joins/actions and current-version recovery on each transport.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { build, preview } from "vite";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment } from "./helpers/localSupabase.mjs";
import { recoverIndependentGM } from "./helpers/multiGM.mjs";

const hosted=process.argv.includes("--hosted");
const temporary=await mkdtemp(resolve(tmpdir(),"wotct-player-preview-"));
const captures=resolve(".build/verification/player-device-preview",hosted?"hosted":"lan");
const errors=[],externalRequests=[];
let base,lan,vite,environment,browser,cdp,gm,roomId,interceptCommit;
try {
  const startLan=async port=>{
    lan=createLanServer({distDir:resolve(".build/app"),dataDir:resolve(temporary,"data"),joinBaseUrl:()=>base});
    await new Promise(done=>lan.server.listen(port,"127.0.0.1",done));base=`http://127.0.0.1:${lan.server.address().port}`;
  };
  if(hosted) {
    environment=localHostedEnvironment(resolve("."),4203);base=environment.base;
    const status=JSON.parse(execFileSync(process.execPath,["node_modules/supabase/dist/supabase.js","status","-o","json",
      ...(process.env.LOCAL_SUPABASE_WORKDIR?["--workdir",process.env.LOCAL_SUPABASE_WORKDIR]:[])],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}));
    process.env.VITE_SUPABASE_URL=environment.api;
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY=status.ANON_KEY||status.PUBLISHABLE_KEY;
    process.env.VITE_PUBLIC_APP_URL=base;
    const outDir=resolve(".build/player-preview-hosted-app");
    await build({configFile:"config/vite.config.ts",build:{outDir},logLevel:"error"});
    vite=await preview({configFile:"config/vite.config.ts",build:{outDir},preview:{host:"127.0.0.1",port:4203,strictPort:true}});
  }else await startLan(0);
  ({browser,cdp}=await openBrowser(requireBrowser(),temporary,{base,errors,externalRequests,allowedOrigins:hosted?[environment.api]:[],interceptRequest:(message,client)=>interceptCommit?.(message,client)??false}));
  gm=await cdp.page(base);
  await cdp.evaluate(gm,"localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','default')");
  await cdp.call("Page.reload",{},gm);await cdp.click(gm,hosted?"Create Room":"Start LAN game");
  await cdp.wait(gm,"!!document.querySelector('.game-mode-selector')");roomId=await cdp.evaluate(gm,"location.pathname.split('/').pop()");
  async function query(body) {
    if(hosted) {
      const params=new URLSearchParams((body.filters||[]).map(([field,value])=>[field,`eq.${value}`]));
      return environment.rest(`${body.table}?${params}`,{method:body.operation==="update"?"PATCH":"GET",...(body.values?{body:JSON.stringify(body.values)}:{})});
    }
    const result=await fetch(`${base}/api/lan/query`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}).then(r=>r.json());
    assert.equal(result.error,null);return result.data;
  }
  const roster=()=>query({table:"players",filters:[["room_id",roomId]]});
  const room=async()=>(await query({table:"rooms",filters:[["id",roomId]]}))[0];
  const state=async()=>hosted?(await environment.rest("rpc/read_gm_checkpoint",{method:"POST",body:JSON.stringify({p_room_id:roomId})})).checkpoint.state
    :fetch(`${base}/api/lan/rpc`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:"read_gm_checkpoint",args:{p_room_id:roomId}})}).then(r=>r.json()).then(r=>r.data.checkpoint.state);
  async function saved(predicate) {for(let attempt=0;attempt<150;attempt++){const current=await state();if(predicate(current))return current;await delay(100);}throw Error("Checkpoint condition timed out");}
  const row=name=>`[...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.querySelector('span.font-body.text-sm.flex-1')?.textContent.trim().startsWith(${JSON.stringify(name)}))`;
  const enable=async()=>{await cdp.wait(gm,"!!document.querySelector('.gm-layout') && !document.querySelector('[aria-busy=true],[data-checkpoint-retry]')");for(let i=0;i<7;i++)await cdp.evaluate(gm,"document.querySelector('.gm-layout h1').previousElementSibling.click()");};
  await enable();await cdp.click(gm,"+8 Test Players");await cdp.wait(gm,"document.body.innerText.includes('8 players in the room')");
  const code=(await room()).code;
  const gmB = process.argv.includes("--multi-gm") ? await recoverIndependentGM(cdp,base,code,roomId) : null;
  async function join(name, recover = false) {
    const page=await cdp.page(`${base}/join/${code}`);
    await cdp.wait(page,"!!document.querySelector('input')");
    if (recover) {
      assert.equal(await cdp.evaluate(page, "localStorage.getItem('wotct_current_player_session')"), null);
      await cdp.click(page, "Return to my player");
    }
    await cdp.evaluate(page,`(()=>{const input=document.querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(name)});input.dispatchEvent(new Event('input',{bubbles:true}))})()`);
    await cdp.wait(page,"(()=>{const submit=document.querySelector('form button[type=submit]:not(:disabled)');if(!submit)return false;submit.click();return true})()");
    if (recover) {
      await cdp.wait(page, "!!document.querySelector('[role=dialog]')");
      assert.equal(await cdp.evaluate(page, "!!document.querySelector('[data-character-card],[data-phone-action]')"), false);
      await cdp.evaluate(page, "[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()==='Return to my player').click()");
    }
    await cdp.wait(page,"location.pathname.startsWith('/play/')");return page;
  }
  const real=await join("Real phone");
  await cdp.evaluate(real,"localStorage.setItem('preferred_skin_pack','default')");await cdp.call("Page.reload",{},real);
  await cdp.wait(gm,"document.body.innerText.includes('9 players in the room')");
  await cdp.evaluate(gm,"[...document.querySelectorAll('[draggable=true]')].find(e=>e.textContent.includes('Real phone')).dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))");
  await cdp.wait(gm,"document.body.innerText.includes('All players seated')");
  const initial=await roster(),ids=Object.fromEntries(initial.map(p=>[p.name,p.id]));
  const identity=initial.map(p=>({id:p.id,seat:p.seat_position,token:p.player_token}));
  const recovery=await cdp.evaluate(real,"JSON.parse(localStorage.getItem('wotct_current_player_session'))");
  await cdp.click(gm,"Confirm & Assign Roles");
  const roles={"Real phone":"v10",Teste1:"e02",Teste2:"e01",Teste3:"e01",Teste4:"v01",Teste5:"v02",Teste6:"v03",Teste7:"v04",Teste8:"v05"};
  for(const [name,role]of Object.entries(roles)) {
    await cdp.wait(gm, `!!(${row(name)})?.querySelector('[role=combobox]') && !document.querySelector('[aria-busy=true]')`);
    await cdp.evaluate(gm,`(${row(name)}).querySelector('[role=combobox]').click()`);
    await cdp.wait(gm,"!!document.querySelector('[role=option]') && !document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(gm,`[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${role}.')).click()`);
    try { await saved(s=>s.roleAssignments[ids[name]]===role); }
    catch(error) { throw new Error(`Role ${name} -> ${role} was not saved. Current assignments: ${JSON.stringify((await state()).roleAssignments)}. GM: ${await cdp.evaluate(gm,"document.body.innerText")}`,{cause:error}); }
  }
  await cdp.click(gm,"Send Roles to Players");await cdp.wait(real,"document.body.innerText.includes('Paranoid')");
  const openRow=async (name,page=gm)=>{
    await cdp.wait(page,`!!(${row(name)})?.classList.contains('gm-roster-row') && !document.querySelector('[aria-busy=true]')`);
    await cdp.evaluate(page,`(${row(name)}).scrollIntoView({block:'center',behavior:'instant'})`);
    await cdp.evaluate(page,`(${row(name)}).click()`);await cdp.wait(page,"!!document.querySelector('[data-context-root]')");
  };
  await openRow("Real phone");await cdp.wait(gm,`!!document.querySelector('[data-player-device="${ids["Real phone"]}"]')`);
  await cdp.click(gm,"Turn off");assert.equal(await cdp.evaluate(gm,"!!document.querySelector('[data-player-device]')"),false);
  await enable();
  // Open the real anchor and attach to its new tab rather than manufacturing a preview route.
  async function openPreview(name) {
    await cdp.call("Page.bringToFront",{},gm);
    await cdp.call("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",windowsVirtualKeyCode:27},gm);
    await cdp.call("Input.dispatchKeyEvent",{type:"keyUp",key:"Escape",windowsVirtualKeyCode:27},gm);
    await cdp.wait(gm,"!document.querySelector('[data-context-root]')");
    await openRow(name);
    const selector=`[data-player-device="${ids[name]}"]`;
    await cdp.wait(gm,`!!document.querySelector(${JSON.stringify(selector)})`);
    const before=new Set((await cdp.call("Target.getTargets")).targetInfos.map(t=>t.targetId));
    await cdp.wait(gm,`(()=>{const a=document.querySelector(${JSON.stringify(selector)});if(!a)return false;a.scrollIntoView({block:'nearest',behavior:'instant'});const r=a.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('a')===a})()`);
    const point=await cdp.evaluate(gm,`(()=>{const link=document.querySelector(${JSON.stringify(selector)});link.scrollIntoView({block:'center',behavior:'instant'});const r=link.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await cdp.call("Input.dispatchMouseEvent",{type:"mouseMoved",...point},gm);
    await cdp.call("Input.dispatchMouseEvent",{type:"mousePressed",...point,button:"left",buttons:1,clickCount:1},gm);
    await cdp.call("Input.dispatchMouseEvent",{type:"mouseReleased",...point,button:"left",buttons:0,clickCount:1},gm);
    let target;
    for(let i=0;i<100;i++) {target=(await cdp.call("Target.getTargets")).targetInfos.find(t=>!before.has(t.targetId)&&t.type==="page"&&t.url===`${base}/play/${ids[name]}`);if(target)break;await delay(100);}
    assert.ok(target,"preview link did not open a separate player tab");
    const {sessionId}=await cdp.call("Target.attachToTarget",{targetId:target.targetId,flatten:true});
    await cdp.call("Runtime.enable",{},sessionId);await cdp.call("Page.enable",{},sessionId);await cdp.call("Fetch.enable",{patterns:[{urlPattern:"*"}]},sessionId);
    await cdp.wait(sessionId,`document.querySelector('h1')?.textContent===${JSON.stringify(name)}`);
    assert.equal(await cdp.evaluate(sessionId,"window.opener===null && !document.querySelector('[data-development-tools]')"),true);
    return {page:sessionId,targetId:target.targetId};
  }
  const realPreview=await openPreview("Real phone"),witchPreview=await openPreview("Teste1");
  async function stableIdentity() {
    const current=await roster();assert.equal(current.length,initial.length,"no duplicate preview players");
    for(const expected of identity) {const actual=current.find(p=>p.id===expected.id);assert.ok(actual);assert.equal(actual.seat_position,expected.seat);assert.ok(actual.player_token===expected.token,"opening a preview must not rotate a recovery token");}
    const currentRecovery=await cdp.evaluate(real,"JSON.parse(localStorage.getItem('wotct_current_player_session'))");
    assert.ok(currentRecovery.playerId===recovery.playerId&&currentRecovery.playerToken===recovery.playerToken&&currentRecovery.roomCode===recovery.roomCode,"real phone recovery identity changed");
  }
  await stableIdentity();
  console.log("Preview tabs and unchanged player/recovery identities verified.");
  await mkdir(captures,{recursive:true});
  for(const [width,height]of [[320,740],[390,844],[844,390],[1440,1000]]) {
    await cdp.call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false},realPreview.page);
    await cdp.wait(realPreview.page,"document.documentElement.scrollWidth<=innerWidth");
  }
  await cdp.call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true},realPreview.page);
  await writeFile(resolve(captures,"real-player.png"),Buffer.from((await cdp.call("Page.captureScreenshot",{format:"png"},realPreview.page)).data,"base64"));
  await cdp.click(gm,"End Night 1");await cdp.click(gm,"Start Tribunal");await cdp.click(gm,"Next Night");
  await cdp.wait(gm,"document.body.innerText.includes('End Night 2') && !document.querySelector('[aria-busy=true]')");
  await cdp.evaluate(gm,"document.querySelector('[data-phone-mode=evil-witch-poison]').click()");
  await cdp.call("Page.bringToFront",{},witchPreview.page);
  await cdp.wait(witchPreview.page,"!!document.querySelector('button[aria-label=Teste4]:not(:disabled)')");
  const recoveredWitch = await join("Teste1", true);
  assert.equal(await cdp.evaluate(recoveredWitch, "location.pathname"), `/play/${ids.Teste1}`);
  await cdp.wait(recoveredWitch, "!!document.querySelector('button[aria-label=Teste4]:not(:disabled)')");
  await cdp.call("Page.reload",{},witchPreview.page);
  await cdp.wait(witchPreview.page,"!!document.querySelector('button[aria-label=Teste4]:not(:disabled)')");
  await cdp.evaluate(witchPreview.page,"document.querySelector('button[aria-label=Teste4]').click()");await cdp.click(witchPreview.page,"Confirm");
  let current=await saved(s=>s.sourceEffects.applications.some(a=>a.effect==="poison"&&!a.reverted));
  const poison=current.sourceEffects.applications.find(a=>a.effect==="poison"&&!a.reverted);
  assert.equal(poison.targetId,ids.Teste4);
  await cdp.evaluate(gm,"document.querySelector('[role=dialog] button[aria-label=Close]').click()");
  await openRow("Teste4");await cdp.contextAction(gm,`revert:${poison.id}`);
  await saved(s=>s.sourceEffects.applications.find(a=>a.id===poison.id)?.reverted);
  console.log("Preview night action, active-session refresh and GM correction verified.");
  await cdp.call("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",windowsVirtualKeyCode:27},gm);
  await cdp.click(gm,"End Night 2");
  // Another GM can win an autosave/preflight race. Retry the same visible
  // Night 2 intent after hydration; never issue a command for the next phase.
  await cdp.wait(gm,"(()=>{if(document.querySelector('[data-phase=day]'))return true;const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='End Night 2');if(b&&!document.querySelector('[aria-busy=true]'))b.click();return false})()");
  // Two actual views of the same player submit concurrently; ordinary actor/kind deduplication must apply.
  for(const page of [real,realPreview.page]) {
    await cdp.call("Page.bringToFront",{},page);await cdp.wait(page,"document.body.innerText.includes('Day 2')");
    await cdp.click(page,"Assassinate");await cdp.wait(page,"!!document.querySelector('button[aria-label=Teste5]:not(:disabled)')");
    await cdp.evaluate(page,"document.querySelector('button[aria-label=Teste5]').click()");
  }
  await Promise.all([real,realPreview.page].map(page=>cdp.click(page,"Confirm")));
  if(gmB) {
    for(const page of [gm,gmB]) await cdp.wait(page,"[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Accept') && !document.querySelector('[aria-busy=true]')");
    let lostResponse;
    const approvals=new Map();
    interceptCommit=(message,client)=>{
      if(![gm,gmB].includes(message.sessionId)||message.params.request.method!=="POST")return false;
      const request=message.params.request;
      if(!request.url.endsWith(hosted?"/rest/v1/rpc/commit_gm_checkpoint":"/api/lan/rpc"))return false;
      const body=JSON.parse(request.postData||"{}"),command=hosted?body.p_command:body.args?.p_command;
      if(!command?.decision||lostResponse)return false;
      approvals.set(message.sessionId,{message,body});
      if(approvals.size<2)return true;
      const first=approvals.get(gm),second=approvals.get(gmB);
      lostResponse=(hosted?environment.rest("rpc/commit_gm_checkpoint",{method:"POST",body:JSON.stringify(first.body)})
        :fetch(`${base}/api/lan/rpc`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(first.body)}).then(r=>r.json()).then(r=>r.data))
        .then(async result=>{
          await client.call("Network.emulateNetworkConditions",{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1},gm);
          await client.call("Fetch.failRequest",{requestId:first.message.params.requestId,errorReason:"Aborted"},gm);
          await client.call("Fetch.continueRequest",{requestId:second.message.params.requestId},gmB);
          return result;
        });
      return true;
    };
    await cdp.call("Network.enable",{},gm);
    await Promise.all([gm,gmB].map(page=>cdp.evaluate(page,"[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Accept')?.click()")));
    for(let attempt=0;!lostResponse;attempt++){
      assert.ok(attempt<100,"Both GM approval requests must reach the race barrier");
      for(const page of [gm,gmB])if(!approvals.has(page))await cdp.evaluate(page,"if(!document.querySelector('[aria-busy=true]'))[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Accept')?.click()");
      await delay(100);
    }
    assert.ok(["saved","stale","duplicate"].includes((await lostResponse).status));
    await saved(s=>s.playerStatuses[ids.Teste5]==="dead-this-night");
    await cdp.wait(gm,"!!document.querySelector('[data-checkpoint-retry]') && !document.querySelector('[aria-busy=true]')");
    interceptCommit=null;
    await cdp.call("Network.emulateNetworkConditions",{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1},gm);
    await cdp.call("Page.bringToFront",{},gm);
    await cdp.evaluate(gm,"window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('focus'))");
    for(const page of [gm,gmB])await cdp.wait(page,"!document.querySelector('[aria-busy=true],[data-checkpoint-retry]')");
    console.log("Simultaneous independent GM approvals with lost response and disconnected writer reconciled.");
  } else await cdp.click(gm,"Accept");
  current=await saved(s=>s.playerStatuses[ids.Teste5]==="dead-this-night");
  assert.equal((await room()).player_action_state.powerUses.v10[ids["Real phone"]],1,"concurrent views must spend one use");
  const attack=current.gameplay.attacks.events.find(e=>e.kind==="attack"&&e.targetId===ids.Teste5);
  assert.ok(attack);
  assert.equal(current.gameplay.attacks.events.filter(e=>e.kind==="attack"&&e.targetId===ids.Teste5).length,1,"simultaneous approvals execute the attack once");
  await openRow("Teste5",gmB??gm);await cdp.contextAction(gmB??gm,`revert:${attack.id}`);
  await saved(s=>s.playerStatuses[ids.Teste5]!=="dead-this-night");
  for(let attempt=0;(await room()).player_action_state.powerUses.v10?.[ids["Real phone"]]!==0;attempt++){assert.ok(attempt<100);await delay(100);}
  console.log("Concurrent real/preview day submissions, one-use allocation and GM correction verified.");
  for(const page of [real,realPreview.page]) {await cdp.call("Page.reload",{},page);await cdp.wait(page,"document.body.innerText.includes('Day 2') && document.body.innerText.includes('Paranoid')");}
  await cdp.call("Network.enable",{},real);
  await cdp.call("Network.emulateNetworkConditions",{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1},real);
  await cdp.call("Page.reload",{},realPreview.page);await cdp.wait(realPreview.page,"document.body.innerText.includes('Paranoid')");
  await cdp.call("Network.emulateNetworkConditions",{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1},real);
  await cdp.call("Page.reload",{},real);await cdp.wait(real,"document.body.innerText.includes('Paranoid')");
  await stableIdentity();
  const recoveredGM=await cdp.page(`${base}/gm/${roomId}`);await cdp.wait(recoveredGM,"!!document.querySelector('.gm-roster-row')");
  assert.equal((await state()).gameCyclePhase,"day");
  if(!hosted) {
    const port=lan.server.address().port;await lan.close();await startLan(port);
    for(const page of [gm,real,realPreview.page]) {await cdp.call("Page.reload",{},page);await cdp.wait(page,"document.body.innerText.toLowerCase().includes('day 2')");}
  }
  // Release intercepted requests before closing their CDP sessions. Otherwise
  // an in-flight heartbeat can race Target.closeTarget in the test harness.
  await cdp.call("Fetch.disable", {}, realPreview.page);
  await cdp.call("Fetch.disable", {}, witchPreview.page);
  await cdp.call("Target.closeTarget",{targetId:realPreview.targetId});await cdp.call("Target.closeTarget",{targetId:witchPreview.targetId});
  const rejoined=await join("Real phone", true);
  assert.equal(await cdp.evaluate(rejoined,"location.pathname"),`/play/${ids["Real phone"]}`);
  await stableIdentity();
  for(const [language,label] of [["en","See Player's Device"],["pt","Ver dispositivo do jogador"],["fr","Voir l’appareil du joueur"]]) {
    await query({table:"rooms",operation:"update",filters:[["id",roomId]],values:{language}});
    const returning = await cdp.page(`${base}/join/${code}`);
    const recoveryLabel = { en: "Return to my player", pt: "Voltar ao meu jogador", fr: "Retrouver mon joueur" }[language];
    await cdp.click(returning, recoveryLabel);
    await cdp.evaluate(returning, "document.querySelector('form input').focus()");
    await cdp.call("Input.insertText", { text: "Real phone" }, returning);
    await cdp.wait(returning, "(()=>{const submit=document.querySelector('form button[type=submit]:not(:disabled)');if(!submit)return false;submit.click();return true})()");
    await cdp.wait(returning, "!!document.querySelector('[role=dialog]')");
    for (const [width, height] of [[320, 568], [844, 390], [1440, 1000]]) {
      await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 }, returning);
      await cdp.wait(returning, "document.documentElement.scrollWidth<=innerWidth && document.querySelector('[role=dialog]').scrollWidth<=document.querySelector('[role=dialog]').clientWidth");
    }
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", windowsVirtualKeyCode: 27 }, returning);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", windowsVirtualKeyCode: 27 }, returning);
    await cdp.wait(returning, "!document.querySelector('[role=dialog]')");
    assert.equal(await cdp.evaluate(returning, "location.pathname.startsWith('/join/') && !document.querySelector('[data-character-card],[data-phone-action]')"), true);
    await cdp.evaluate(gm,"window.beforePreviewReload=true");await cdp.call("Page.reload",{},gm);
    await cdp.wait(gm,"!window.beforePreviewReload && !!document.querySelector('.gm-roster-row')");
    for(const [width,height]of [[390,844],[1440,1000]]) {
      await cdp.call("Page.bringToFront",{},gm);
      await cdp.call("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",windowsVirtualKeyCode:27},gm);
      await cdp.call("Input.dispatchKeyEvent",{type:"keyUp",key:"Escape",windowsVirtualKeyCode:27},gm);
      await cdp.wait(gm,"!document.querySelector('[data-context-root]')");
      await cdp.call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false},gm);
      await openRow("Real phone");
      await cdp.wait(gm,`document.querySelector('[data-player-device]')?.textContent.trim()===${JSON.stringify(label)}`);
      await cdp.wait(gm,"(()=>{const a=document.querySelector('[data-player-device]');a.scrollIntoView({block:'nearest',behavior:'instant'});const r=a.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight})()");
      await cdp.wait(gm,"document.documentElement.scrollWidth<=innerWidth && Number(getComputedStyle(document.querySelector('[data-context-root]')).opacity)>.99");
      await writeFile(resolve(captures,`${language}-${width}-menu.png`),Buffer.from((await cdp.call("Page.captureScreenshot",{format:"png"},gm)).data,"base64"));
    }
  }
  if(gmB) await cdp.wait(gmB,"!!document.querySelector('.gm-layout') && !document.querySelector('[aria-busy=true],[data-checkpoint-retry]')");
  assert.deepEqual(errors,[]);assert.deepEqual(externalRequests,[]);
  console.log(`PASS ${hosted?"hosted local":"prepared LAN"}: real preview tabs, connected/test players, concurrent submissions/deduplication, night/day actions, corrections, identity/seats/tokens, offline/reconnect, refresh, name rejoin and GM${hosted?"":"/server restart"} recovery.`);
}finally {
  await closeBrowser(cdp,browser);await lan?.close();if(environment&&roomId)await environment.rest(`rooms?id=eq.${roomId}`,{method:"DELETE"});await vite?.close();await removeBrowserRunDirectory(temporary,"wotct-player-preview-");
}
