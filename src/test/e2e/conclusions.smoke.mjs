// Manual Tie through the prepared LAN app. Automatic victories use objectives.smoke.mjs.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment, stopLocalHostedApp } from "./helpers/localSupabase.mjs";
import { recoverIndependentGM } from "./helpers/multiGM.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-conclusion-"));
const hosted = process.argv.includes("--hosted");
const multiGM = process.argv.includes("--multi-gm");
const output = resolve(".build/verification/conclusions", hosted ? "hosted" : ".");
const errors = [], externalRequests = [];
let base, browser, cdp, environment, vite;
const lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
try {
  await mkdir(output, { recursive: true });
  if (hosted) {
    environment = localHostedEnvironment(process.cwd(), 4187);
    base = environment.base;
    vite = await environment.start(resolve(".build/conclusions-hosted"));
  } else {
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests, allowedOrigins: hosted ? [environment.api] : [] }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=normal]')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const roles = ["v01", "m01", "v02", "v03", "v05", "s01", "v08", "e02"];
  const values = roles.map((_, seat_position) => ({ room_id: roomId, seat_position, name: "Guest" + seat_position }));
  const { data } = hosted ? { data: await environment.rest("players", { method: "POST", body: JSON.stringify(values) }) } : await fetch(base + "/api/lan/query", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ table: "players", operation: "insert", values }),
  }).then(r => r.json());
  await cdp.click(gm, "Confirm & Assign Roles");
  const assignments = Object.fromEntries(data.map(p => [p.id, roles[p.seat_position]]));
  if (hosted) {
    await cdp.wait(gm, "!document.querySelector('[aria-busy=true]')");
    const saved = await environment.rest("rpc/read_gm_checkpoint", { method: "POST", body: JSON.stringify({ p_room_id: roomId }) });
    saved.checkpoint.state.roleAssignments = assignments;
    const reply = await environment.rest("rpc/commit_gm_checkpoint", { method: "POST", body: JSON.stringify({ p_room_id: roomId,
      p_command: { id: "fixture-roles", expectedRevision: saved.revision, checkpoint: saved.checkpoint } }) });
    assert.equal(reply.status, "saved");
    await cdp.call("Page.reload", {}, gm);
    await cdp.click(gm, "Send Roles to Players");
  } else await deliverFixtureRoles(cdp, gm, roomId, assignments);
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1')");
  const historical = { room_id: roomId, name: "ExiledTraveller", seat_position: null, character: "t01", is_alive: false, is_traveller: true, traveller_state: "exiled", traveller_role: "t01" };
  if (hosted) await environment.rest("players",{method:"POST",body:JSON.stringify(historical)});
  else await fetch(base+"/api/lan/query",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({table:"players",operation:"insert",values:historical})});
  const code = await cdp.evaluate(gm, "[...document.querySelectorAll('button')].map(b=>b.innerText.trim()).find(t=>/^[A-HJ-NP-Z2-9]{5}$/.test(t))");
  const gmB = multiGM ? await recoverIndependentGM(cdp, base, code, roomId) : null;
  const openIndependent = async () => {
    const page = await cdp.page(base);
    await cdp.evaluate(page, "localStorage.setItem('preferred_language','en')");
    await cdp.call("Page.reload", {}, page);
    await cdp.wait(page, "!!document.querySelector('#home-room-code')");
    await cdp.evaluate(page, "document.querySelector('#home-room-code').focus()");
    await cdp.call("Input.insertText", { text: code }, page);
    await cdp.click(page, "Room display");
    await cdp.wait(page, "location.pathname==='/display/" + roomId + "' && document.body.innerText.includes('Night 1')");
    assert.equal(await cdp.evaluate(page, "!!document.querySelector('[data-display-reveal],[data-character-card]') || !!localStorage.getItem('wotct_player_session')"), false);
    return page;
  };
  const display = await openIndependent(), secondDisplay = await openIndependent();
  // Capture actual mounted nodes throughout private GM commands.
  for (const page of [display, secondDisplay]) await cdp.evaluate(page, `window.displayScroller=document.querySelector('main');window.displayScroller.scrollTop=100;window.displayScroll=window.displayScroller.scrollTop;window.displayCircle=document.querySelector('[data-player-circle]'); window.displaySky=document.querySelector('.phase-atmosphere__sky'); window.displayChanges=0; window.displayObserver=new MutationObserver(m=>window.displayChanges+=m.length);window.displayObserver.observe(window.displayCircle,{subtree:true,childList:true,attributes:true,characterData:true});`);
  for (let i = 0; i < 4; i++) {
    await cdp.wait(gm, "!document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(gm, "document.querySelector('[data-script-line] button[role=checkbox]').click()");
    await new Promise(done=>setTimeout(done,250));
  }
  for (const target of ['Guest3','Guest4']) {
    await cdp.wait(gm,"!document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(gm,`[...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.querySelector('span.font-body.text-sm.flex-1')?.textContent==='${target}').querySelector('[data-status-trigger]').click()`);
    await cdp.contextAction(gm,'drag:role-s01:'+data.find(p=>p.seat_position===5).id);
    await cdp.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',windowsVirtualKeyCode:27},gm);
    await cdp.wait(gm,"!document.querySelector('[aria-busy=true]')");
  }
  for (const page of [display, secondDisplay]) {
    assert.equal(await cdp.evaluate(page, "window.displayCircle===document.querySelector('[data-player-circle]') && window.displaySky===document.querySelector('.phase-atmosphere__sky') && window.displayCircle.isConnected"),true);
    assert.equal(await cdp.evaluate(page,"window.displayScroller===document.querySelector('main') && window.displayScroller.scrollTop===window.displayScroll && window.displayScroll>0"),true);
    assert.equal(await cdp.evaluate(page,"window.displayChanges"),0,"private script checks must not mutate the village");
    await writeFile(resolve(output, page===display?'stable-display-a.png':'stable-display-b.png'),Buffer.from((await cdp.call('Page.captureScreenshot',{},page)).data,'base64'));
  }
  // Original on-demand Game Log, opened by the independent display operator.
  await cdp.evaluate(display,"document.querySelector('button[aria-label=\"Game log\"]').click()");
  await cdp.wait(display,"!!document.querySelector('[role=dialog]') && /Cupid/i.test(document.querySelector('[role=dialog]').innerText)");
  await writeFile(resolve(output,'display-log.png'),Buffer.from((await cdp.call('Page.captureScreenshot',{},display)).data,'base64'));
  await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", windowsVirtualKeyCode: 27 }, display);
  await cdp.wait(display,"!document.querySelector('[role=dialog]')");
  const phones = await Promise.all([0, 1].map(i => cdp.page(base + "/play/" + data.find(p => p.seat_position === i).id)));
  for (const phone of phones) await cdp.wait(phone, "!!document.querySelector('[data-character-card]')");
  assert.equal(await cdp.evaluate(display, "!!document.querySelector('img[alt=\"Little Girl\"]')"), false);
  if (gmB) {
    // Both initial intents name Night 1; no stale command may create a second phase.
    await Promise.all([gm, gmB].map(page => cdp.evaluate(page, "[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='End Night 1').click()")));
    for (const page of [gm, gmB]) await cdp.wait(page, "document.body.innerText.includes('Start Tribunal') && !document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(gmB, "document.querySelector('button[aria-label=Rulebook]').click()");
    await cdp.wait(gmB, "!!document.querySelector('[role=dialog] article')");
    await cdp.evaluate(gmB, "(()=>{const article=document.querySelector('[role=dialog] article');let node=article;while(node&&node.scrollHeight<=node.clientHeight)node=node.parentElement;if(!node)throw Error('No rulebook scroller');node.scrollTop=400;window.localRulebookScroller=node;window.localRulebookScroll=node.scrollTop;})()");
    // A durable write from A must not replace B's mounted rulebook or scroll.
    const victimRow = "([...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.querySelector('span.font-body.text-sm.flex-1')?.textContent==='Guest1'))";
    await cdp.evaluate(gm, victimRow+".querySelector('[data-status-trigger]').click()");
    await cdp.contextAction(gm,"manual-kill::manual");
    await cdp.call("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",windowsVirtualKeyCode:27},gm);
    await cdp.wait(gm,"!document.querySelector('[aria-busy=true]')");
    assert.equal(await cdp.evaluate(display,"document.querySelector('[data-chronicle]')?.innerText.includes('Guest1')"),false);
    await cdp.click(gm, "Start Tribunal");
    await cdp.wait(display,"document.querySelector('[data-chronicle]')?.innerText.includes('Died during the day') && document.querySelector('[data-chronicle]').innerText.includes('Guest1')");
    await cdp.wait(secondDisplay,"document.querySelector('[data-chronicle]')?.innerText.includes('Died during the day') && document.querySelector('[data-chronicle]').innerText.includes('Guest1')");
    await cdp.wait(gmB, "document.querySelector('[data-phase=tribunal]') && !document.querySelector('[aria-busy=true]')");
    assert.equal(await cdp.evaluate(gmB, "window.localRulebookScroller?.isConnected && window.localRulebookScroller.scrollTop===window.localRulebookScroll && window.localRulebookScroll>0"),true);
  } else await cdp.click(gm, "End Night 1");
  await cdp.wait(display, "!!document.querySelector('[role=timer]')");
  for (const phone of phones) await cdp.wait(phone, "document.body.innerText.includes('"+(multiGM?"03:00":"05:00")+"')");
  await cdp.wait(gm, "!document.querySelector('[aria-busy=true]')");
  await cdp.evaluate(gm,"document.querySelector('button[aria-label=\"Start timer\"]').click()");
  await cdp.wait(display,"!!document.querySelector('[role=timer] .lucide-hourglass')");
  await cdp.evaluate(display,"window.runningTimer=document.querySelector('[role=timer]'); window.runningCircle=document.querySelector('[data-player-circle]'); window.initialTime=window.runningTimer.querySelector('span').textContent; window.dispatchEvent(new Event('focus'))");
  await cdp.call("Network.enable",{},display);
  await cdp.call("Network.emulateNetworkConditions",{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1},display);
  await cdp.evaluate(display,"window.dispatchEvent(new Event('offline'))");
  await cdp.wait(display,"!!document.querySelector('[role=status]')");
  await cdp.wait(display,"window.runningTimer.querySelector('span').textContent!==window.initialTime");
  assert.equal(await cdp.evaluate(display,"window.runningTimer===document.querySelector('[role=timer]') && window.runningCircle===document.querySelector('[data-player-circle]')"),true);
  await cdp.call("Network.emulateNetworkConditions",{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1},display);
  await cdp.evaluate(display,"window.dispatchEvent(new Event('online'))");
  await cdp.wait(display,"!document.querySelector('[role=status]')");
  assert.equal(await cdp.evaluate(display,"window.runningTimer===document.querySelector('[role=timer]')"),true);
  if (gmB) {
    assert.equal(await cdp.evaluate(gmB, "!!document.querySelector('[role=dialog] article')"), true);
    await cdp.evaluate(gmB, "document.querySelector('[role=dialog] button[aria-label=Close]').click()");
    await cdp.call("Network.enable", {}, gmB);
    await cdp.call("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, gmB);
  }
  await cdp.evaluate(gm, `document.querySelector('button[aria-label="End Game Manually"]').click()`);
  await cdp.click(gm, "Tie");
  await cdp.wait(gm, "document.querySelectorAll('[role=checkbox]').length >= 5");
  await cdp.evaluate(gm, `[...document.querySelectorAll('label')].filter(e=>['Village Victory',"Lovers' Victory"].includes(e.textContent.trim())).forEach(e=>e.click())`);
  await cdp.click(gm, "Yes, end it");
  if (gmB) {
    await cdp.wait(gm, "!!document.querySelector('[data-display-reveal]')");
    await cdp.call("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, gmB);
    await cdp.evaluate(gmB, "window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('focus'))");
    await cdp.wait(gmB, "!!document.querySelector('[data-display-reveal]') && !document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(gmB, "document.querySelector('[data-conclusion] button')?.click()");
  }

  const modal = "document.querySelector('[data-conclusion]')";
  for (const [name, page, title, width, height] of [
    ["gm", gm, "Tie", 844, 390], ["display", display, "Tie", 1440, 900],
    ["winner", phones[0], "Victory!", 320, 568], ["defeat", phones[1], "Defeat", 390, 844],
  ]) {
    await cdp.call("Page.bringToFront", {}, page);
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 }, page);
    for (const refresh of [false, true]) {
      if (refresh) await cdp.call("Page.reload", {}, page);
      await cdp.wait(page, `${modal}?.querySelector('h2')?.textContent===${JSON.stringify(title)}`);
      const text = await cdp.evaluate(page, modal + ".innerText");
      assert.match(text, /Tie/);
      assert.match(text, /Village Victory/);
      assert.match(text, /Lovers' Victory/);
      assert.doesNotMatch(text, /Guest|Werewolf Victory/);
      if (title === "Tie") assert.doesNotMatch(text, /Victory!|Defeat/);
      await cdp.wait(page, `${modal}.scrollWidth <= ${modal}.clientWidth && getComputedStyle(${modal}).opacity==='1'`);
      await cdp.wait(page, `(() => {
        const button = ${modal}.querySelector('button');
        const box = button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(box.right - 10, box.bottom - 10));
      })()`);
      if (!refresh) await writeFile(resolve(output, name + ".png"), Buffer.from((await cdp.call("Page.captureScreenshot", {}, page)).data, "base64"));
      await cdp.evaluate(page, modal + ".querySelector('button').click()");
      await cdp.wait(page, "!" + modal);
      if (name !== "gm") {
        assert.equal(await cdp.evaluate(page, "!!document.querySelector('[role=timer]') || document.body.innerText.includes('05:00')"), false,
          `${name}: no stopwatch after conclusion or refresh`);
      }
    }
  }
  for (const page of [display, secondDisplay]) assert.equal(await cdp.evaluate(page, "!!document.querySelector('img[alt=\"Little Girl\"]')"), false);
  await cdp.click(display, "Show all roles");
  for (const page of [display, secondDisplay]) {
    await cdp.wait(page, "!!document.querySelector('img[alt=\"Little Girl\"]')");
    await cdp.wait(page,"document.querySelector('[data-player-circle]')?.innerText.includes('ExiledTraveller')");
    assert.equal(await cdp.evaluate(page,"!!document.querySelector('[data-player-circle] .grayscale,[data-player-circle] .opacity-50,[data-player-circle] .lucide-x')"),false);
    await writeFile(resolve(output,'final-cast-'+(page===display?'a':'b')+'.png'),Buffer.from((await cdp.call('Page.captureScreenshot',{},page)).data,'base64'));
    await cdp.call("Page.reload", {}, page);
    await cdp.wait(page, "!!document.querySelector('img[alt=\"Little Girl\"]')");
  }
  await cdp.click(secondDisplay, "Hide all roles");
  await cdp.wait(gm, "document.querySelector('[data-display-reveal]')?.getAttribute('aria-pressed')==='false'");
  for (const page of [display, secondDisplay]) await cdp.wait(page, "!document.querySelector('img[alt=\"Little Girl\"]') && document.body.innerText.includes('"+(multiGM?"Tribunal 1":"Day 1")+"')");
  await cdp.click(gm, "Show all roles");
  await cdp.wait(gm, "document.querySelector('[data-display-reveal]')?.getAttribute('aria-pressed')==='true'");
  await cdp.call("Page.navigate", { url: base }, gm);
  await cdp.call("Page.reload", {}, secondDisplay);
  await cdp.wait(secondDisplay, "!!document.querySelector('img[alt=\"Little Girl\"]')");
  await cdp.call("Page.navigate", { url: base + "/gm/" + roomId }, gm);
  await cdp.wait(gm, "document.querySelector('[data-display-reveal]')?.getAttribute('aria-pressed')==='true'");
  await cdp.evaluate(gm, "document.querySelector('[data-conclusion] button')?.click(); window.confirm=()=>true;document.querySelectorAll('[data-gm-controls=room] button')[1].click()");
  await cdp.wait(gm, "location.pathname.startsWith('/gm/') && !location.pathname.endsWith('" + roomId + "') && !!document.querySelector('input[data-game-mode=normal]')");
  const freshId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const fresh = hosted ? await environment.rest("rpc/read_gm_checkpoint", { method: "POST", body: JSON.stringify({ p_room_id: freshId }) })
    : await fetch(base + "/api/lan/rpc", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "read_gm_checkpoint", args: { p_room_id: freshId } }) }).then(r=>r.json()).then(r=>r.data);
  assert.equal(fresh.checkpoint.state.displayRoles, null);
  for (const page of [display, secondDisplay]) {
    await cdp.wait(page, "document.body.innerText.includes('The Narrator has closed this room.')");
    assert.equal(await cdp.evaluate(page, "!!document.querySelector('img[alt=\"Little Girl\"]')"), false);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  console.log("PASS independent displays, manual Tie, private outcomes, durable role reveal/disable, refresh and display without GM", hosted ? "local Supabase" : "prepared LAN", multiGM ? "with independent GM recovery, conflicting phase commands and offline GM conclusion recovery" : "");
} finally {
  await closeBrowser(cdp, browser);
  if (!hosted) await lan.close();
  await stopLocalHostedApp(vite);
  await removeBrowserRunDirectory(temporary, "wotct-conclusion-");
}
