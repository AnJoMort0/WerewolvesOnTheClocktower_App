// Real setup controls and native confirmation dialogs; never seed a checkpoint.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment, stopLocalHostedApp } from "./helpers/localSupabase.mjs";
import { recoverIndependentGM } from "./helpers/multiGM.mjs";

const deployed = process.argv.find(arg => arg.startsWith("--deployed="))?.slice(11);
if (deployed && !["https://wotct.pages.dev", "https://werewolvesontheclocktower.pages.dev"].includes(deployed)) {
  throw new Error("Deployed verification requires one of the owner's two Cloudflare sites.");
}
const hosted = !!deployed || process.argv.includes("--hosted");
const displayCorrections = process.argv.includes("--display-corrections");
const withPhone = process.argv.includes("--phone");
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-room-management-"));
const errors = [], externalRequests = [], receipts = [], failures = [], dialogs = [], commands = [];
const output = resolve(".build/verification/room-management", deployed ? new URL(deployed).hostname : hosted ? "hosted-local" : "lan", withPhone ? "phone" : "sixteen");
let base = deployed, lan, browser, cdp, environment, vite, api, publicKey, roomId;
let animationFailures = [];
let lastCheckpoint;
const rooms = [];
async function rpc(name, args) {
  const response = await fetch(hosted ? `${api}/rest/v1/rpc/${name}` : `${base}/api/lan/rpc`, {
    method: "POST", headers: { "Content-Type": "application/json", ...(hosted && { apikey: publicKey, Authorization: `Bearer ${publicKey}` }) },
    body: JSON.stringify(hosted ? args : { name, args }),
  });
  assert.ok(response.ok, `Read RPC failed: ${response.status}`);
  const body = await response.json();
  return hosted ? body : body.data;
}
const read = () => rpc("read_gm_checkpoint", { p_room_id: roomId });
async function until(check, description) {
  for (let attempt = 0; attempt < 150; attempt++) {
    const result = await check();
    if (result) return result;
    await delay(100);
  }
  throw new Error(`Timeout: ${description}`);
}
async function committed(action, description) {
  const before = await read();
  await action();
  const after = await until(async () => { const saved = await read(); return saved.revision > before.revision && saved; }, description);
  assert.ok(after.commandId, `${description}: durable command identity`);
  console.log(`PASS ${description}: revision ${before.revision} -> ${after.revision}`);
  return after;
}
async function selectRole(page, role) {
  await cdp.wait(page, "!document.querySelector('[aria-busy=true]')");
  await cdp.evaluate(page, "[...document.querySelectorAll('button[role=combobox]')].find(e=>/^[a-z]+[0-9]+[a-z]?\\./.test(e.textContent.trim())).click()");
  await cdp.wait(page, "!!document.querySelector('[role=option]')");
  await cdp.evaluate(page, `[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith(${JSON.stringify(role + ".")})).click()`);
}
try {
  await mkdir(output, { recursive: true });
  if (hosted && !deployed) {
    environment = localHostedEnvironment(process.cwd(), 4191); base = environment.base;
    vite = await environment.start();
  } else if (!hosted) {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests,
    allowedOrigins: deployed ? ["https://ahbkwclivorvwndnmblz.supabase.co", "https://rpyvtgprvuuapywbwfiv.supabase.co"] : hosted ? [environment.api] : [],
    interceptRequest: message => {
      const request = message.params.request;
      if (request.method === "POST" && (request.url.includes("/rest/v1/rpc/") || request.url.endsWith("/api/lan/rpc"))) {
        const body = JSON.parse(request.postData || "{}");
        const command = hosted ? body.p_command : body.args?.p_command;
        if (command) {
          const state = command.checkpoint?.state;
          commands.push({ revision: command.expectedRevision, roomStatus: command.roomStatus, phase: command.phase?.phase,
            changed: state && lastCheckpoint ? Object.keys(state).filter(key=>JSON.stringify(state[key])!==JSON.stringify(lastCheckpoint[key])) : [],
            reset: !!command.resetCode, sessionId: message.sessionId });
          lastCheckpoint = state;
        }
      }
      if (hosted && request.url.includes("/rest/v1/")) {
        api = new URL(request.url).origin;
        publicKey = Object.entries(request.headers).find(([key]) => key.toLowerCase() === "apikey")?.[1] ?? publicKey;
      }
      return false;
    },
  }));
  const responses = new Map(), tasks = [];
  cdp.socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data), { method, params, sessionId } = message;
    if (method === "Page.javascriptDialogOpening") {
      dialogs.push(params.type);
      tasks.push(delay(100).then(() => cdp.call("Page.handleJavaScriptDialog", { accept: true }, sessionId)));
    }
    if (method === "Network.responseReceived" && /\/rpc\/|\/api\/lan\/rpc/.test(params.response.url)) {
      responses.set(sessionId + params.requestId, { endpoint: new URL(params.response.url).pathname, status: params.response.status });
    }
    if (method === "Network.loadingFinished") {
      const response = responses.get(sessionId + params.requestId);
      if (!response) return;
      responses.delete(sessionId + params.requestId);
      tasks.push(cdp.call("Network.getResponseBody", { requestId: params.requestId }, sessionId).then(result => {
        const body = JSON.parse(result.body), value = hosted ? body : body.data;
        const receipt = { ...response, result: value?.status, revision: value?.revision };
        if (response.status >= 400 || body.error) {
          const message = body.message ?? body.error?.message;
          failures.push({ ...receipt, code: body.code ?? body.error?.code,
            reason: typeof message === "string" && /^[A-Z][A-Z0-9_]{1,63}$/.test(message) ? message : undefined });
        }
        else if (value?.commandId) receipts.push(receipt);
      }).catch(() => { /* Navigation can discard an already observed response body. */ }));
    }
  });
  const gm = await cdp.page(base);
  await cdp.call("Network.enable", {}, gm);
  await cdp.call("Page.addScriptToEvaluateOnNewDocument", { source: `
    window.invalidSeatingFrames=[];
    const animate=Element.prototype.animate;
    Element.prototype.animate=function(frames,options){
      if(this.matches('[data-seated-player]') && /NaN|Infinity/.test(JSON.stringify(frames))) window.invalidSeatingFrames.push(frames);
      return animate.call(this,frames,options);
    };` }, gm);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','default')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=normal]')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()"); rooms.push(roomId);
  const code = await cdp.evaluate(gm, "[...document.querySelectorAll('button')].map(e=>e.textContent.trim()).find(t=>/^[A-Z0-9]{5}$/.test(t))");
  assert.ok(code, "Room code comes from the rendered UI");
  // Use the real hidden development-mode entry, not a gameplay-state fixture.
  await cdp.wait(gm, "(()=>{if(document.querySelector('[data-development-tools]'))return true;if(document.querySelector('[aria-busy=true]'))return false;document.querySelector('button[aria-label=\"Narrator emblem\"]').click();return false})()");
  await cdp.click(gm, "+8 Test Players");
  let phone;
  if (withPhone) {
    phone = await cdp.page(`${base}/join/${code}`);
    await cdp.wait(phone, "!!document.querySelector('form input')");
    await cdp.evaluate(phone, "document.querySelector('form input').focus()");
    await cdp.call("Input.insertText", { text: "Diagnostic Phone" }, phone);
    await cdp.click(phone, "Enter");
    await cdp.wait(phone, "location.pathname.startsWith('/play/')");
    await cdp.wait(gm, "[...document.querySelectorAll('[draggable=true]')].some(e=>e.textContent.includes('Diagnostic Phone'))");
    await cdp.evaluate(gm, "[...document.querySelectorAll('[draggable=true]')].find(e=>e.textContent.includes('Diagnostic Phone')).dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))");
  } else await cdp.click(gm, "+8 Test Players");
  const count = withPhone ? 9 : 16;
  await cdp.wait(gm, `document.querySelectorAll('[data-seated-player]').length===${count}`);
  const initialInvalid = await cdp.evaluate(gm, "window.invalidSeatingFrames");
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false }, gm);
  await cdp.wait(gm, "document.documentElement.scrollWidth<=innerWidth");
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false }, gm);
  animationFailures = [...initialInvalid, ...await cdp.evaluate(gm, "window.invalidSeatingFrames")];
  await cdp.wait(gm,"!document.querySelector('[aria-busy=true]') && !document.querySelector('input[data-game-mode=beginner]').disabled");
  await committed(() => cdp.evaluate(gm, "document.querySelector('input[data-game-mode=beginner]').click()"), "change configuration");
  await committed(() => cdp.evaluate(gm, "document.querySelector('input[data-game-mode=normal]').click()"), "restore normal mode");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, `document.querySelectorAll('[data-seated-player]').length===${count} && !document.querySelector('[aria-busy=true]')`);
  await committed(() => cdp.click(gm, "Confirm & Assign Roles"), "generate roles after lobby refresh");
  await committed(() => cdp.click(gm, "Reroll roster"), "reroll through native confirmation");
  const manualRole = await cdp.evaluate(gm, "[...document.querySelectorAll('button[role=combobox]')].find(e=>/^[a-z]+[0-9]+[a-z]?\\./.test(e.textContent.trim())).textContent.trim().startsWith('v01.') ? 'v03' : 'v01'");
  await committed(() => selectRole(gm, manualRole), "manual character change");
  const otherGM = await recoverIndependentGM(cdp, base, code, roomId);
  await cdp.call("Network.enable", {}, otherGM);
  await cdp.wait(otherGM, "document.body.innerText.includes('Send Roles to Players')");
  await committed(() => selectRole(otherGM, "v02"), "independent GM character change");
  await until(async () => cdp.evaluate(gm, "[...document.querySelectorAll('button[role=combobox]')].some(e=>e.textContent.trim().startsWith('v02.'))"), "original GM receives role change");
  await cdp.call("Page.bringToFront", {}, gm);
  await cdp.wait(gm, "!document.querySelector('[aria-busy=true]')");
  await committed(() => cdp.click(gm, "Send Roles to Players"), "start game");
  await Promise.all([gm, otherGM].map(page => cdp.wait(page, "document.body.innerText.includes('End Night 1')")));
  if (phone) await cdp.wait(phone, "!!document.querySelector('[data-character-card]')");
  const displays = [];
  if (displayCorrections) {
    for (let i = 0; i < 2; i++) {
      const display = await cdp.page(base + '/display/' + roomId);
      displays.push(display);
      await cdp.call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false},display);
      await cdp.wait(display,"!!document.querySelector('[data-player-circle]') && !!document.querySelector('[data-display-phase]')");
      await cdp.evaluate(display,"window.originalCircle=document.querySelector('[data-player-circle]');window.originalSky=document.querySelector('.phase-atmosphere__sky');window.displayMutations=0;new MutationObserver(m=>window.displayMutations+=m.length).observe(window.originalCircle,{subtree:true,childList:true,attributes:true})");
      assert.equal(await cdp.evaluate(display,"!!document.querySelector('[data-display-reveal]')"),false);
    }
    for (const display of displays) await cdp.evaluate(display,"document.fonts.ready.then(()=>true)");
    await delay(800); // Exclude the initial viewport/font seating animation.
    for (const display of displays) await cdp.evaluate(display,"window.displayMutations=0");
    for (let i=0;i<4;i++) {
      await cdp.wait(gm,"!document.querySelector('[aria-busy=true]')");
      await committed(()=>cdp.evaluate(gm,"document.querySelector('[data-script-line] button[role=checkbox]').click()"),'private script change');
    }
    for (const display of displays) {
      assert.deepEqual(await cdp.evaluate(display,"({circle:window.originalCircle===document.querySelector('[data-player-circle]'),sky:window.originalSky===document.querySelector('.phase-atmosphere__sky'),mutations:window.displayMutations})"),{circle:true,sky:true,mutations:0});
    }
    await committed(()=>cdp.click(gm,'End Night 1'),'public Day transition');
    for (const display of displays) await cdp.wait(display,"!!document.querySelector('[role=timer]')");
    await delay(1200); // Allow the committed phase's derived log to settle.
    const idleBefore = await read();
    await delay(2200);
    assert.equal((await read()).revision,idleBefore.revision,'idle independent GMs must not alternate unchanged checkpoint writes');
    await cdp.evaluate(displays[0],"document.querySelector('button[aria-label=\"Game log\"]').click()");
    await cdp.wait(displays[0],"!!document.querySelector('[role=dialog]')");
    await writeFile(resolve(output,'restored-display-log.png'),Buffer.from((await cdp.call('Page.captureScreenshot',{},displays[0])).data,'base64'));
    await cdp.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',windowsVirtualKeyCode:27},displays[0]);
    await cdp.evaluate(gm,"document.querySelector('button[aria-label=\"End Game Manually\"]').click()");
    await cdp.click(gm,'Tie');
    await cdp.evaluate(gm,"[...document.querySelectorAll('label')].filter(e=>['Village Victory',\"Lovers' Victory\"].includes(e.textContent.trim())).forEach(e=>e.click())");
    await committed(()=>cdp.click(gm,'Yes, end it'),'confirmed conclusion');
    await cdp.wait(gm,"!!document.querySelector('[data-display-reveal]')");
    for (const page of [gm,otherGM,...displays]) {
      await cdp.wait(page,"!!document.querySelector('[data-conclusion]')");
      await cdp.evaluate(page,"document.querySelector('[data-conclusion] button').click()");
    }
    for (const [operator, label, revealed] of [[displays[0],'Show all roles',true],[otherGM,'Hide all roles',false],[displays[1],'Show all roles',true]]) {
      await cdp.wait(operator,"!document.querySelector('[aria-busy=true]')");
      await committed(()=>cdp.click(operator,label),'synchronized '+label);
      for (const page of displays) await cdp.wait(page,`document.querySelector('[data-display-reveal]')?.getAttribute('aria-pressed')==='${revealed}'`);
    }
    for (const display of displays) {
      assert.equal(await cdp.evaluate(display,"!!document.querySelector('[data-player-circle] img') && !document.querySelector('[role=timer]') && !!document.querySelector('[data-display-phase]')"),true);
      await writeFile(resolve(output,'final-display-'+displays.indexOf(display)+'.png'),Buffer.from((await cdp.call('Page.captureScreenshot',{},display)).data,'base64'));
    }
  }
  animationFailures.push(...await cdp.evaluate(gm, "window.invalidSeatingFrames"));
  // Both operations must use genuine native confirm(), including its focus events.
  await cdp.wait(gm, "!document.querySelector('[aria-busy=true]')");
  await cdp.evaluate(gm, "document.querySelectorAll('[data-gm-controls=room] button')[1].click()");
  await cdp.wait(gm, `location.pathname.startsWith('/gm/') && !location.pathname.endsWith('${roomId}')`);
  const oldRoom = roomId;
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()"); rooms.push(roomId);
  await cdp.wait(otherGM, `location.pathname.endsWith('${roomId}')`);
  assert.notEqual(roomId, oldRoom);
  for (const display of displays) await cdp.wait(display,"document.body.innerText.includes('The Narrator has closed this room.')");
  await cdp.wait(gm, `document.querySelectorAll('[data-seated-player]').length===${count} && !document.querySelector('[aria-busy=true]')`);
  await committed(() => cdp.evaluate(gm, "document.querySelectorAll('[data-gm-controls=room] button')[0].click()"), "stop room through native confirmation");
  await cdp.wait(gm, "location.pathname==='/' && !!document.querySelector('#home-room-code')");
  assert.ok(dialogs.length >= 3, "Reroll, Reset and Stop used native confirmations");
  await Promise.all(tasks);
  assert.deepEqual(animationFailures, [], "Seating keyframes must contain finite coordinates");
  assert.deepEqual(failures.filter(failure => failure.code !== "TIMER_STALE_REVISION"
    && !(failure.code === "P0001" && failure.reason === "TIMER_STALE_REVISION")), [], "Unexpected RPC failures");
  assert.deepEqual(errors, [], "Browser exceptions");
  assert.deepEqual(externalRequests, [], "Unexpected external requests");
  console.log(`PASS ${base}: ${count} players, two GMs, native dialogs, durable start/Reset/Stop; database ${api ?? 'LAN'}`);
} finally {
  await writeFile(resolve(output, "results.json"), JSON.stringify({ base, api, rooms, dialogs, receipts, failures, errors, animationFailures, commands }, null, 2));
  await closeBrowser(cdp, browser);
  await stopLocalHostedApp(vite);
  if (lan) await lan.close();
  await removeBrowserRunDirectory(temporary, "wotct-room-management-");
}
