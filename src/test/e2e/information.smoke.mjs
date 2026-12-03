// Phase 5: actual reveal controls and private recovery on the prepared offline app.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = mkdtempSync(resolve(tmpdir(), "wotct-information-"));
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
      if (body.name !== "commit_gm_checkpoint" || !command?.checkpoint?.state.informationResults?.some(r => r.role === "e04" && r.visible)) return false;
      if (fail || attempts.some(a => a.id === command.id)) attempts.push(command);
      if (!fail) return false;
      void client.call("Fetch.failRequest", { requestId, errorReason: "Aborted" }, message.sessionId).catch(e => errors.push(e.message));
      return true;
    },
  }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')");
  await cdp.call("Page.reload", {}, gm); await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "location.pathname.startsWith('/gm/') && !!document.querySelector('#beginner-toggle')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()"), read = readLanCheckpoint(roomId);
  const roles = { Fortune: "e04", Little: "v01", Lamp: "v21", Spider: "v23", Seer: "m02", Spy: "f02", Mime: "a03", Monkey: "v26", Witch: "e02", Illusionist: "a06", Hunter: "v08", Wolf: "e01", Bear: "v02", Victim: "v03" };
  await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',operation:'insert',values:
    ${JSON.stringify(Object.keys(roles))}.map((name,seat_position)=>({room_id:${JSON.stringify(roomId)},name,seat_position}))})})`);
  const players = await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',filters:[['room_id',${JSON.stringify(roomId)}]],order:'seat_position'})}).then(r=>r.json()).then(r=>r.data)`);
  const id = name => players.find(p => p.name === name).id;
  const saved = () => cdp.evaluate(gm, `(${read}).then(r=>r.checkpoint.state)`);
  await cdp.click(gm, "Confirm & Assign Roles"); await cdp.wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  await deliverFixtureRoles(cdp, gm, roomId, Object.fromEntries(players.map(p => [p.id, roles[p.name]])));
  await cdp.call("Page.navigate", { url: "about:blank" }, gm);
  const fixture = await cdp.page(base);
  // Seed only legal input conditions. All result resolution and delivery below
  // use the real GM/phone controls, never precomputed fixture answers.
  await cdp.evaluate(fixture, `(async()=>{
    const saved=await (${read}), checkpoint=saved.checkpoint, s=checkpoint.state;
    s.nightNumber=2; s.gameplay.cycle.nightNumber=2; s.lastNightDeadPlayerIds=${JSON.stringify([id("Wolf"), id("Bear"), id("Fortune")])};
    s.permanentlyDead=${JSON.stringify([id("Wolf"), id("Bear"), id("Fortune")])};
    s.prophecyDeadAtNight[${JSON.stringify(id("Fortune"))}]=1;
    for(const dead of s.permanentlyDead) s.playerStatuses[dead]='dead';
    s.gameplay.deaths.records=s.permanentlyDead.map(playerId=>({id:'prior-death-'+playerId,playerId,cycleId:'prior-cycle',nightNumber:1,attackIds:[],role:s.roleAssignments[playerId],ability:s.roleAssignments[playerId],effects:[],finalized:true,returned:false,revoked:false,exile:false,knightResolved:true,loverResolved:true}));
    const effect=(key,source,role,target,effect)=>({id:key,actionId:key,cycleId:s.gameplay.cycle.id,source:{kind:'player',playerId:source,powerId:source+':'+role+':'+role,mechanicalRole:role,label:role},targetId:target,selectedTargetId:target,effect,expires:{boundary:effect==='caught'?'dawn':'turn',night:effect==='caught'?2:3,role},ended:false,reverted:false,observations:[],requiredDeathIds:[],costs:[],allocationId:null});
    s.sourceEffects.applications=[effect('fixture-poison',${JSON.stringify(id("Witch"))},'e02',${JSON.stringify(id("Fortune"))},'poison'),effect('fixture-illusion',${JSON.stringify(id("Illusionist"))},'a06',${JSON.stringify(id("Wolf"))},'illusion'),effect('fixture-catch',${JSON.stringify(id("Spider"))},'v23',${JSON.stringify(id("Bear"))},'caught')];
    s.poisonTargetsBySource={'fixture-poison':${JSON.stringify(id("Fortune"))}}; s.illusionTargetsBySource={'fixture-illusion':${JSON.stringify(id("Wolf"))}};
    s.playerEffects[${JSON.stringify(id("Bear"))}]=['caught']; s.spiderCaughtBySource[${JSON.stringify(id("Spider"))}]=[${JSON.stringify(id("Bear"))}];
    const r=await fetch('/api/lan/rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'commit_gm_checkpoint',args:{p_room_id:${JSON.stringify(roomId)},p_command:{id:'fixture-inputs',expectedRevision:saved.revision,checkpoint,players:s.permanentlyDead.map(id=>({id,is_alive:false})),phase:{phase:'night',number:2,beginnerMode:false,expectedTimerRevision:saved.timerState?.revision??0}}}})});
    const response=await r.json(); if(response.data?.status!=='saved') throw Error('Input fixture did not save: '+JSON.stringify({status:response.data?.status,error:response.error}));
  })()`);
  await cdp.call("Page.navigate", { url: `${base}/gm/${roomId}` }, gm); await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  const fortunePhone = await cdp.page(`${base}/play/${id("Fortune")}`), otherPhone = await cdp.page(`${base}/play/${id("Witch")}`);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, fortunePhone);
  const eye = async title => {
    await cdp.wait(gm, `(() => {const b=[...document.querySelectorAll('button[data-information-control]')].find(b=>b.getAttribute('aria-label')===${JSON.stringify(title)}); if(!b||document.querySelector('[aria-busy=true]'))return false;b.click();return true;})()`);
  };
  const close = async () => { await cdp.evaluate(gm, "document.querySelector('[role=dialog] button[aria-label=Close]')?.click()"); await cdp.wait(gm, "!document.querySelector('[role=dialog]')"); };
  fail = true; await eye("Fortune Teller Vision");
  await cdp.wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.equal((await saved()).informationResults.length, 0);
  assert.equal(await cdp.evaluate(fortunePhone, "!!document.querySelector('[role=dialog]')"), false);
  fail = false; await eye("Fortune Teller Vision");
  await cdp.wait(fortunePhone, "!!document.querySelector('[role=dialog] img[alt=Illusionist]')");
  assert.ok(attempts.length >= 2); assert.ok(attempts.every(command => JSON.stringify(command) === JSON.stringify(attempts[0])), "Reveal retry changed its resolved command");
  let result = (await saved()).informationResults.find(r => r.role === "e04");
  assert.equal(result.cards[0].roleId, "a06"); assert.notEqual(result.cards[1].roleId, "v02");
  assert.equal(await cdp.evaluate(otherPhone, "!!document.querySelector('[role=dialog]')"), false);
  const identity = result.id, cards = result.cards;
  await cdp.call("Page.reload", {}, fortunePhone); await cdp.wait(fortunePhone, "!!document.querySelector('[role=dialog] img[alt=Illusionist]')");
  await cdp.call("Page.reload", {}, gm); await cdp.wait(gm, "!!document.querySelector('[role=dialog]')");
  await close(); await eye("Fortune Teller Vision");
  result = (await saved()).informationResults.find(r => r.id === identity); assert.deepEqual(result.cards, cards); assert.equal(result.revision, 1);
  await cdp.click(gm, "Replace this information"); await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.informationResults.find(x=>x.id===${JSON.stringify(identity)})?.revision===2)`);
  await close();
  const row = name => `([...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.querySelector('span.font-body.text-sm.flex-1')?.textContent===${JSON.stringify(name)}))`;
  // Hunter's ordinary assassination produces the pending victim observed below.
  await cdp.wait(gm, `(() => { const source=${row("Hunter")}, target=${row("Victim")}; if(!source||!target||document.querySelector('[aria-busy=true]'))return false;const dataTransfer=new DataTransfer();source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer}));target.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer}));return true;})()`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.playerStatuses[${JSON.stringify(id("Victim"))}]==='dead-this-night')`);
  for (const [role, name, title] of [["v01", "Little", "Little Girl Vision"], ["v21", "Lamp", "Lamplighter Vision"], ["v23", "Spider", "Spider Tamer Vision"], ["f02", "Spy", "Spy Vision"], ["a03", "Mime", "Mime"]]) {
    const phone = await cdp.page(`${base}/play/${id(name)}`);
    await eye(title); await cdp.wait(phone, "!!document.querySelector('[role=dialog]')");
    let s = await saved(), receipt = s.informationResults.find(r => r.role === role);
    assert.ok(receipt, `${name} result did not persist`); const original = receipt.cards;
    const history = s.sourceEffects.applications.filter(a => a.effect === "spied_on").length;
    const mime = JSON.stringify(s.mimePowerState), copied = s.mimeMechanicalRole;
    await close(); await eye(title); await cdp.wait(gm, "!!document.querySelector('[role=dialog]')");
    s = await saved(); receipt = s.informationResults.find(r => r.id === receipt.id); assert.deepEqual(receipt.cards, original);
    assert.equal(s.sourceEffects.applications.filter(a => a.effect === "spied_on").length, history);
    if (role === "a03") { assert.equal(JSON.stringify(s.mimePowerState), mime); assert.equal(s.mimeMechanicalRole, copied); }
    await cdp.call("Page.reload", {}, phone); await cdp.wait(phone, "!!document.querySelector('[role=dialog]')");
    await close();
  }
  // A real pack attempt supplies the Seer's save target; its resend must not
  // spend again or require a victim who is no longer pending.
  await cdp.wait(gm, "(() => { const b=document.querySelector('[data-phone-mode=werewolf-hunt]'); if(!b||document.querySelector('[aria-busy=true]'))return false;b.click();return true;})()");
  await cdp.wait(gm, "!!document.querySelector('[role=dialog] button[aria-label=Victim]:not(:disabled)')");
  await cdp.evaluate(gm, "document.querySelector('[role=dialog] button[aria-label=Victim]').click()"); await cdp.click(gm, "Confirm");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.gameplay.attacks.events.some(a=>a.attackKind==='group-hunt'))`);
  await close();
  const seerPhone = await cdp.page(`${base}/play/${id("Seer")}`);
  await eye("Werewolf Seer Vision");
  await cdp.click(gm, "Victim"); await cdp.click(gm, "Confirm");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.informationResults.some(x=>x.role==='m02'))`);
  await cdp.wait(seerPhone, "!!document.querySelector('[role=dialog]')");
  const seerReceipt = (await saved()).informationResults.find(r => r.role === "m02");
  // Close the committed eye result before its underlying completed selection.
  // Dispatching both closes together races their separate checkpoint commands.
  await cdp.evaluate(gm, "[...document.querySelectorAll('[role=dialog] button[aria-label=Close]')].at(-1)?.click()");
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.informationResults.every(x=>!x.visible))`);
  await close();
  await eye("Werewolf Seer Vision"); await cdp.wait(gm, "!!document.querySelector('[role=dialog]')");
  assert.deepEqual((await saved()).informationResults.find(r => r.role === "m02"), seerReceipt);
  assert.equal((await saved()).werewolfSeerUsed, true);
  assert.equal(externalRequests.length, 0); assert.equal(errors.length, 0, errors.join("\n"));
  console.log("PASS: private eye results including a Prophet-retained Ghost, failed-write identical retry, per-item illusion/poison, intentional revision, phone/GM refresh, stable Little Girl/Lamplighter/Spider/Spy/Mime/Seer and unchanged history/acquisition/uses; prepared LAN with external requests blocked.");
} finally {
  await closeBrowser(cdp, browser); await lan?.close();
  await removeBrowserRunDirectory(temporary, "wotct-information-");
}
