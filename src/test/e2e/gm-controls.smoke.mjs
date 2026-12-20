// Presentation and unchanged assignment delivery/recovery, using disposable rooms only.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { build, preview } from "vite";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment } from "./helpers/localSupabase.mjs";

const hosted = process.argv.includes("--hosted");
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-controls-"));
const captures = resolve(".build/verification/gm-controls", hosted ? "hosted" : "lan");
const errors = [], externalRequests = [];
let base, lan, vite, environment, browser, cdp, roomId;
try {
  if (hosted) {
    environment = localHostedEnvironment(resolve("."), 4202); base = environment.base;
    const status = JSON.parse(execFileSync(process.execPath, ["node_modules/supabase/dist/supabase.js", "status", "-o", "json",
      ...(process.env.LOCAL_SUPABASE_WORKDIR ? ["--workdir", process.env.LOCAL_SUPABASE_WORKDIR] : [])], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    process.env.VITE_SUPABASE_URL = environment.api;
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = status.ANON_KEY || status.PUBLISHABLE_KEY;
    process.env.VITE_PUBLIC_APP_URL = base;
    const outDir = resolve(".build/controls-hosted-app");
    await build({ configFile: "config/vite.config.ts", build: { outDir }, logLevel: "error" });
    vite = await preview({ configFile: "config/vite.config.ts", build: { outDir }, preview: { host: "127.0.0.1", port: 4202, strictPort: true } });
  } else {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done)); base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests, allowedOrigins: hosted ? [environment.api] : [] }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','default')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('.game-mode-selector')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  async function query(body) {
    if (hosted) {
      const params = new URLSearchParams((body.filters || []).map(([field,value]) => [field, `eq.${value}`]));
      return environment.rest(`${body.table}?${params}`, { method: body.operation === "insert" ? "POST" : body.operation === "update" ? "PATCH" : "GET", ...(body.values ? { body: JSON.stringify(body.values) } : {}) });
    }
    const result = await fetch(`${base}/api/lan/query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json());
    assert.equal(result.error,null); return result.data;
  }
  async function checkpoint() {
    return hosted ? environment.rest("rpc/read_gm_checkpoint", { method: "POST", body: JSON.stringify({ p_room_id: roomId }) })
      : cdp.evaluate(gm, readLanCheckpoint(roomId));
  }
  async function savedPending(value) {
    for(let attempt=0;;attempt++) {
      if ((await checkpoint())?.checkpoint?.state?.pendingChanges === value) return;
      assert.ok(attempt < 100, "Pending state did not persist"); await delay(100);
    }
  }
  const longName = "W".repeat(20);
  await query({ table: "players", operation: "insert", values: Array.from({ length:8 },(_,seat_position) => ({ room_id:roomId, name: seat_position ? `Player ${seat_position+1}` : longName, seat_position })) });
  await cdp.wait(gm,"document.body.innerText.includes('8 players in the room')");
  const players = await query({ table: "players", filters:[["room_id",roomId]] });
  await mkdir(captures,{recursive:true});
  async function layouts(stage) {
    for(const [width,height] of [[320,740],[390,844],[768,1024],[844,390],[1440,1000]]) {
      await cdp.call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false},gm);
      for(const language of ["en","pt","fr"]) {
        await query({table:"rooms",operation:"update",filters:[["id",roomId]],values:{language}});
        // Also inspect localized GM recovery; fixture updates may precede Realtime subscription.
        if (hosted) await cdp.call("Page.reload",{},gm);
        await cdp.wait(gm,`document.querySelector('[data-gm-controls=room]')?.getAttribute('aria-label') === ${JSON.stringify({en:"Room management",pt:"Gestão da sala",fr:"Gestion de la salle"}[language])}`);
        await cdp.wait(gm,"document.documentElement.scrollWidth <= innerWidth");
        assert.deepEqual(await cdp.evaluate(gm,"[...document.querySelectorAll('[data-gm-controls]')].map(e=>e.dataset.gmControls)"),["room","presentation","victory","reference"]);
        assert.equal(await cdp.evaluate(gm,"[...document.querySelectorAll('.gm-controls button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})"),true);
        if(width===390||width===1440) {
          await cdp.evaluate(gm,stage === "pending" ? "document.querySelector('[data-pending-assignments]').scrollIntoView({block:'center'})" : "scrollTo(0,0)");
          const {data}=await cdp.call("Page.captureScreenshot",{format:"png"},gm);
          await writeFile(resolve(captures,`${stage}-${language}-${width}.png`),Buffer.from(data,"base64"));
        }
      }
    }
    await query({table:"rooms",operation:"update",filters:[["id",roomId]],values:{language:"en"}});
    if(hosted) await cdp.call("Page.reload",{},gm);
    await cdp.wait(gm,"document.querySelector('[data-gm-controls=room]')?.getAttribute('aria-label')==='Room management'");
  }
  await layouts("lobby");
  await cdp.click(gm,"Confirm & Assign Roles"); await cdp.click(gm,"Send Roles to Players");
  await cdp.wait(gm,"!!document.querySelector('.gm-roster-row')");
  await savedPending(false);
  assert.equal(await cdp.evaluate(gm,"!!document.querySelector('[data-pending-assignments]') || document.body.innerText.includes('Change the roles above and confirm to send')"),false);
  const phone = await cdp.page(`${base}/play/${players[0].id}`);
  await cdp.wait(phone,"!!document.querySelector('[data-hold-reveal]') || document.body.innerText.includes('Hide Role')");
  const before = (await query({table:"players",filters:[["id",players[0].id]]}))[0].character;
  await cdp.evaluate(gm,"document.querySelector('.gm-roster-row [role=combobox]').click()");
  await cdp.wait(gm,"!!document.querySelector('[role=option]')");
  await cdp.evaluate(gm,`[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${before?.startsWith("v01") ? "v02" : "v01"}.')).click()`);
  await cdp.wait(gm,"!!document.querySelector('[data-pending-assignments]')");
  await savedPending(true);
  assert.equal((await query({table:"players",filters:[["id",players[0].id]]}))[0].character,before,"unconfirmed roles stay on the GM");
  await layouts("pending");
  await cdp.call("Page.reload",{},gm);
  await cdp.wait(gm,"!!document.querySelector('[data-pending-assignments]')");
  await cdp.click(gm,"Confirm Changes");
  await cdp.wait(gm,"!document.querySelector('[data-pending-assignments]')");
  await savedPending(false);
  assert.ok((await query({table:"players",filters:[["id",players[0].id]]}))[0].character?.startsWith(before?.startsWith("v01") ? "v02" : "v01"));
  assert.equal(await cdp.evaluate(gm,"[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Confirm Changes')"),false);
  const recovery=await cdp.page(`${base}/gm/${roomId}`);
  await cdp.wait(recovery,"!!document.querySelector('.gm-roster-row')");
  assert.equal(await cdp.evaluate(recovery,"!!document.querySelector('[data-pending-assignments]')"),false);
  for (const selector of ['[data-gm-controls=presentation] button:nth-child(3)', '[data-gm-controls=victory] button', '[data-gm-controls=reference] button:first-child']) {
    await cdp.evaluate(gm,`document.querySelector(${JSON.stringify(selector)}).click()`);
    if (selector.includes("victory")) {
      await cdp.wait(gm,"!!document.querySelector('[data-modal-backdrop] h2')");
      await cdp.evaluate(gm,"document.querySelector('[data-modal-backdrop] button[aria-label=Close]').click()");
      await cdp.wait(gm,"!document.querySelector('[data-modal-backdrop] h2')");
      continue;
    }
    await cdp.wait(gm,"!!document.querySelector('[role=dialog]')");
    if (selector.includes("presentation")) {
      await cdp.call("Page.bringToFront", {}, gm);
      await cdp.wait(gm, `document.querySelector('[data-log-row]')?.textContent.includes('${longName}')`);
      for (const [width, height] of [[320,740],[390,844],[844,390],[1440,1000]]) {
        await cdp.call("Emulation.setDeviceMetricsOverride", {width,height,deviceScaleFactor:1,mobile:width<500},gm);
        await delay(250);
        assert.ok(await cdp.evaluate(gm, `[...document.querySelectorAll('[data-log-row] [title]')]
          .every(e => e.scrollWidth <= e.clientWidth + 1)`), `clipped log label at ${width}`);
        await writeFile(resolve(captures,`log-${width}.png`),Buffer.from((await cdp.call("Page.captureScreenshot",{},gm)).data,"base64"));
      }
      await cdp.call("Emulation.setDeviceMetricsOverride",{width:320,height:740,deviceScaleFactor:1,mobile:true},gm);
      await cdp.evaluate(gm,"document.querySelector('[role=dialog] summary').click()");
      const circle = "document.querySelector('[role=dialog] [data-player-circle]')";
      await cdp.wait(gm,`${circle}?.clientWidth > 0 && ${circle}.getBoundingClientRect().right <= 320`);
      await cdp.evaluate(gm,`${circle}.querySelector('button[aria-label="${longName}"]').click()`);
      await cdp.wait(gm,`document.querySelector('[data-selected-player]')?.textContent.includes('${longName}')`);
    }
    await cdp.call("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",code:"Escape",windowsVirtualKeyCode:27},gm);
    await cdp.call("Input.dispatchKeyEvent",{type:"keyUp",key:"Escape",code:"Escape",windowsVirtualKeyCode:27},gm);
    await cdp.wait(gm,"!document.querySelector('[role=dialog]')");
  }
  await cdp.call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true},gm);
  await cdp.call("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:2},gm);
  await cdp.evaluate(gm,"document.querySelector('[data-gm-controls=presentation] button:nth-child(2)').scrollIntoView({block:'center'})");
  const point=await cdp.evaluate(gm,"(()=>{const r=document.querySelector('[data-gm-controls=presentation] button:nth-child(2)').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await cdp.call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{...point,id:1}]},gm);
  await cdp.call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]},gm);
  assert.equal(await cdp.evaluate(gm,"document.querySelector('[data-gm-controls=presentation] button:nth-child(2)').getAttribute('aria-pressed')"),"true");
  await cdp.evaluate(gm,"document.querySelector('[data-gm-controls=presentation] button:nth-child(2)').click()");
  assert.deepEqual(errors,[]); assert.deepEqual(externalRequests,[]);
  console.log(`PASS ${hosted ? "hosted local" : "prepared LAN"}: ordered controls, lobby/pending/confirmed, unsent phone assignment, confirmation, refresh/recovery, EN/PT/FR at 320–1440px.`);
} finally {
  await closeBrowser(cdp,browser); await lan?.close();
  if(environment&&roomId) await environment.rest(`rooms?id=eq.${roomId}`,{method:"DELETE"});
  await vite?.close(); await removeBrowserRunDirectory(temporary,"wotct-controls-");
}
