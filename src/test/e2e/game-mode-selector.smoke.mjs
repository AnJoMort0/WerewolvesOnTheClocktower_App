// Real rendered selection/animation, native input and current-version recovery against disposable LAN data.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import sharp from "sharp";
import { build, preview } from "vite";
import { execFileSync } from "node:child_process";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment } from "./helpers/localSupabase.mjs";

const hosted = process.argv.includes("--hosted");
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-mode-selector-"));
const artifacts = resolve(".build/verification/waiting-room-mode-selector", hosted ? "hosted" : ".");
const errors = [], externalRequests = [], writes = [];
let base, lan, browser, cdp, environment, vite, roomId, publicKey, phaseDelay = 0;
try {
  const start = async port => {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(port, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  };
  if (hosted) {
    environment = localHostedEnvironment(resolve("."), 4199);
    base = environment.base;
    const status = JSON.parse(execFileSync(process.execPath, ["node_modules/supabase/dist/supabase.js", "status", "-o", "json", ...(process.env.LOCAL_SUPABASE_WORKDIR ? ["--workdir", process.env.LOCAL_SUPABASE_WORKDIR] : [])], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    publicKey = status.ANON_KEY || status.PUBLISHABLE_KEY;
    process.env.VITE_SUPABASE_URL = environment.api;
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = publicKey;
    process.env.VITE_PUBLIC_APP_URL = base;
    await build({ configFile: "config/vite.config.ts", build: { outDir: resolve(".build/mode-selector-hosted-app") }, logLevel: "error" });
    vite = await preview({ configFile: "config/vite.config.ts", build: { outDir: resolve(".build/mode-selector-hosted-app") }, preview: { host: "127.0.0.1", port: 4199, strictPort: true } });
  } else await start(0);
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests,
    allowedOrigins: hosted ? [environment.api] : [],
    interceptRequest: (message, client) => {
      const request = message.params.request;
      if (request.method === "POST" && (request.url.includes("/rest/v1/rpc/") || request.url.endsWith("/api/lan/rpc"))) {
        const posted = JSON.parse(request.postData || "{}");
        const body = hosted ? { name: new URL(request.url).pathname.split("/").pop(), args: posted } : posted;
        if (body.name === "commit_gm_checkpoint" || body.name === "transition_room_timer") writes.push(body);
        if (body.name === "transition_room_timer" && phaseDelay) {
          void delay(phaseDelay).then(() => client.call("Fetch.continueRequest", { requestId: message.params.requestId }, message.sessionId)).catch(error => errors.push(error.message));
          return true;
        }
      }
      return false;
    },
  }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','default')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('.game-mode-selector')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const read = hosted ? `fetch(${JSON.stringify(environment.api + "/rest/v1/rpc/read_gm_checkpoint")},{method:'POST',headers:${JSON.stringify({ "Content-Type": "application/json", apikey: publicKey, Authorization: `Bearer ${publicKey}` })},body:JSON.stringify({p_room_id:${JSON.stringify(roomId)}})}).then(r=>r.json())` : readLanCheckpoint(roomId);
  const query = async body => {
    if (hosted) {
      const params = new URLSearchParams((body.filters ?? []).map(([field, value]) => [field, `eq.${value}`]));
      return environment.rest(`${body.table}?${params}`, { method: body.operation === "update" ? "PATCH" : body.operation === "insert" ? "POST" : "GET", ...(body.values ? { body: JSON.stringify(body.values) } : {}) });
    }
    const result = await fetch(`${base}/api/lan/query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json());
    assert.equal(result.error, null);
    return result.data;
  };
  const room = (await query({ table: "rooms", filters: [["id", roomId]] }))[0];
  const radio = mode => `document.querySelector('input[data-game-mode=${mode}]')`;
  const label = mode => `${radio(mode)}.closest('label')`;
  const current = () => cdp.evaluate(gm, "document.querySelector('.game-mode-selector input:checked').value");
  const saved = mode => cdp.wait(gm, `(${read}).then(r=>r?.checkpoint?.state?.beginnerMode===${mode === "beginner"} && r.checkpoint.state.advancedEnabled===${mode === "advanced"})`);
  const point = async expression => {
    await cdp.evaluate(gm, `(${expression}).scrollIntoView({block:'center',behavior:'instant'})`);
    return cdp.evaluate(gm, `(()=>{const r=(${expression}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  };
  const mouse = (type, p) => cdp.call("Input.dispatchMouseEvent", { type, ...p, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 }, gm);
  const touch = (type, p) => cdp.call("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" || type === "touchCancel" ? [] : [{ ...p, id: 1 }] }, gm);
  async function click(mode, tapping = false) {
    const p = await point(label(mode));
    if (tapping) { await touch("touchStart", p); await touch("touchEnd"); }
    else { await mouse("mousePressed", p); await mouse("mouseReleased", p); }
  }
  const key = async (key, code = key) => {
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key, code }, gm);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key, code }, gm);
  };
  const settled = async mode => {
    const expected = ["beginner", "normal", "advanced"].indexOf(mode) * 48;
    await cdp.wait(gm, `(()=>{const root=document.querySelector('.game-mode-options').getBoundingClientRect(),handle=document.querySelector('.game-mode-handle').getBoundingClientRect(),ball=document.querySelector('.game-mode-ball').getBoundingClientRect();return Math.abs(handle.top-root.top-${expected})<.2 && Math.abs(ball.height/ball.width-1)<.03})()`);
  };

  await query({ table: "players", operation: "insert", values: Array.from({ length: 8 }, (_, seat_position) => ({ room_id: roomId, name: `Teste${seat_position + 1}`, seat_position })) });
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "document.body.innerText.includes('8 players in the room')");
  assert.equal(await cdp.evaluate(gm, "document.querySelector('.game-mode-selector p,[role=tooltip]')===null"), true, "No visible instructional hint or tooltip");
  assert.deepEqual(await cdp.evaluate(gm, "(()=>{const b=getComputedStyle(document.querySelector('.game-mode-ball'));return {image:b.backgroundImage,shadow:b.boxShadow,themeMatches:b.backgroundColor===getComputedStyle(document.querySelector('button.bg-primary')).backgroundColor}})()"),
    { image: "none", shadow: "none", themeMatches: true }, "Flat existing primary-red ball");
  await mkdir(artifacts, { recursive: true });
  const sizes = [[320, 740], [390, 844], [768, 1024], [844, 390], [1440, 1000]];
  for (const [width, height] of sizes) {
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, gm);
    await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: width < 500, maxTouchPoints: 2 }, gm);
    for (const language of ["en", "pt", "fr"]) {
      await query({ table: "rooms", operation: "update", filters: [["id", roomId]], values: { language } });
      await cdp.wait(gm, `document.querySelector('.game-mode-selector legend').textContent===${JSON.stringify({ en: "Game mode", pt: "Modo de jogo", fr: "Mode de jeu" }[language])}`);
      for (const mode of ["beginner", "advanced", "normal"]) {
        await click(mode, width < 500);
        await cdp.wait(gm, `${radio(mode)}.checked`);
        await settled(mode);
        const toggleLabel = { en: "Beginner player", pt: "Jogador principiante", fr: "Joueur débutant" }[language];
        assert.equal(await cdp.evaluate(gm, `document.querySelectorAll('[data-beginner-player][aria-label^="${toggleLabel}"]').length`), mode === "beginner" ? 0 : 8);
      }
      assert.equal(await cdp.evaluate(gm, "document.documentElement.scrollWidth<=innerWidth"), true, `${language}/${width}: page overflow`);
      assert.equal(await cdp.evaluate(gm, `(()=>{const card=document.querySelector('.game-mode-selector').getBoundingClientRect();return [...document.querySelectorAll('.game-mode-label')].every(e=>{const r=e.getBoundingClientRect();return r.right<=card.right-10 && r.left>=card.left && r.height<=48})})()`), true, `${language}/${width}: labels fit`);
      await cdp.evaluate(gm, "document.querySelector('.game-mode-selector').scrollIntoView({block:'center',behavior:'instant'});document.activeElement.blur()");
      await delay(120);
      const shot = await cdp.call("Page.captureScreenshot", {}, gm);
      await writeFile(resolve(artifacts, `waiting-room-${language}-${width}.png`), Buffer.from(shot.data, "base64"));
    }
  }
  await query({ table: "rooms", operation: "update", filters: [["id", roomId]], values: { language: "en" } });
  await cdp.wait(gm, "document.querySelector('.game-mode-selector legend').textContent==='Game mode'");
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false }, gm);
  await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 }, gm);
  await saved("normal"); await delay(700);

  // Drag follows the actual finger; neither React selection nor storage changes mid-gesture.
  const before = writes.length;
  const p = await point("document.querySelector('.game-mode-handle')");
  await touch("touchStart", p);
  await touch("touchMove", { x: p.x, y: p.y + 37 });
  await delay(500);
  assert.equal(await current(), "normal");
  const position = await cdp.evaluate(gm, "document.querySelector('.game-mode-handle').getBoundingClientRect().top-document.querySelector('.game-mode-options').getBoundingClientRect().top");
  assert.ok(Math.abs(position - 85) < 1, `finger tracking: ${position}`);
  assert.equal(await cdp.evaluate(gm, "(()=>{const b=document.querySelector('.game-mode-ball').getBoundingClientRect();return Math.abs(b.height/b.width-1)<.03})()"), true, "Paused finger lets the ball settle back into a circle");
  assert.equal(writes.length, before, "No configuration writes while dragging");
  await touch("touchEnd");
  assert.equal(await cdp.evaluate(gm, "document.activeElement.value"), "advanced", "Drag release focuses the selected native radio");
  await saved("advanced"); await settled("advanced"); await delay(700);
  assert.equal(writes.length, before + 1, "One checkpoint commit on drag completion");

  // Cancellation, Escape, lost capture and window interruption preserve the committed mode.
  for (const interruption of ["touchCancel", "Escape", "lostCapture", "blur"]) {
    const count = writes.length;
    const start = await point("document.querySelector('.game-mode-handle')");
    await touch("touchStart", start);
    await touch("touchMove", { x: start.x, y: start.y - 85 });
    if (interruption === "touchCancel") await touch("touchCancel");
    else {
      if (interruption === "Escape") await key("Escape");
      if (interruption === "lostCapture") await cdp.evaluate(gm, `(()=>{const h=document.querySelector('.game-mode-handle');h.dispatchEvent(new PointerEvent('lostpointercapture',{bubbles:true}))})()`);
      if (interruption === "blur") await cdp.evaluate(gm, "window.dispatchEvent(new Event('blur'))");
      await touch("touchEnd");
    }
    await settled("advanced"); await delay(300);
    assert.equal(await current(), "advanced", interruption);
    assert.equal(writes.length, count, `${interruption}: no writes`);
  }
  await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: false }, gm);
  const mp = await point("document.querySelector('.game-mode-handle')");
  await mouse("mousePressed", mp);
  await mouse("mouseMoved", { x: mp.x + 100, y: mp.y - 95 }); // Pointer capture outside the handle.
  await mouse("mouseReleased", { x: mp.x + 100, y: mp.y - 95 });
  assert.equal(await current(), "beginner", "Mouse drag retains pointer capture outside the handle");
  await saved("beginner"); await settled("beginner");

  // Browser-native radio keyboard behavior, including single-tab entry and Space.
  await cdp.evaluate(gm, `${radio("beginner")}.focus()`);
  await key("ArrowDown");
  await cdp.wait(gm, `${radio("normal")}.checked && document.activeElement===${radio("normal")}`);
  await key("ArrowUp");
  await cdp.wait(gm, `${radio("beginner")}.checked`);
  await key("ArrowUp");
  await cdp.wait(gm, `${radio("advanced")}.checked`);
  await cdp.evaluate(gm, `${radio("normal")}.focus()`);
  await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: " ", code: "Space", windowsVirtualKeyCode: 32, text: " " }, gm);
  await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: " ", code: "Space", windowsVirtualKeyCode: 32 }, gm);
  await cdp.wait(gm, `${radio("normal")}.checked`);
  await key("Tab");
  assert.equal(await cdp.evaluate(gm, "document.activeElement.closest('.game-mode-selector')===null"), true);

  // A late response for Normal must not revert a newer completed Beginner selection.
  await click("beginner"); await settled("beginner"); await saved("beginner"); await delay(400);
  phaseDelay = 350;
  const transitions = writes.filter(w => w.name === "transition_room_timer").length;
  await click("normal");
  for (let attempt = 0; writes.filter(w => w.name === "transition_room_timer").length === transitions && attempt < 50; attempt++) await delay(20);
  assert.ok(writes.filter(w => w.name === "transition_room_timer").length > transitions, "Phase write is in flight");
  await click("beginner"); await delay(1100);
  assert.equal(await current(), "beginner", "Late phase response preserves the newest completed choice");
  await saved("beginner");
  assert.equal((await query({ table: "rooms", filters: [["id", roomId]] }))[0].phase_state.beginnerMode, true);
  phaseDelay = 0;

  // Observe real frames for visible stretch, impact squash, overshoot and constant apparent area.
  await click("normal");
  await settled("normal");
  await click("beginner"); await settled("beginner");
  await cdp.evaluate(gm, `window.modeFrames=[];window.modeRecording=true;(()=>{function frame(){const b=document.querySelector('.game-mode-ball').getBoundingClientRect(),h=document.querySelector('.game-mode-handle').getBoundingClientRect(),r=document.querySelector('.game-mode-options').getBoundingClientRect();window.modeFrames.push({y:h.top-r.top,w:b.width,h:b.height});if(window.modeRecording)requestAnimationFrame(frame)}requestAnimationFrame(frame)})()`);
  await click("advanced"); await settled("advanced");
  await cdp.evaluate(gm, "window.modeRecording=false");
  const frames = await cdp.evaluate(gm, "window.modeFrames");
  assert.ok(frames.some(f => f.h / f.w > 1.3), "Visible softened vertical stretch");
  assert.ok(frames.some(f => f.h / f.w < 0.95), "Gentle arrival squash");
  assert.ok(frames.some(f => f.y > 96.2), "Gentle spring overshoot");
  assert.ok(frames.every(f => f.y < 101), "Overshoot stays restrained");
  assert.ok(frames.every(f => Math.abs(f.w * f.h - 576) < 4), "Apparent ball area preserved");
  await writeFile(resolve(artifacts, "animation-metrics.json"), JSON.stringify(frames, null, 2));
  // Interrupt before landing, repeatedly. The last choice must win and stay settled.
  for (const mode of ["beginner", "advanced", "normal", "beginner", "normal"]) { await click(mode); await delay(30); }
  await settled("normal"); await saved("normal");

  await cdp.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }, gm);
  await click("advanced");
  await settled("advanced");
  assert.equal(await cdp.evaluate(gm, "document.querySelector('.game-mode-ball').getBoundingClientRect().height"), 24);
  await saved("advanced");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, `${radio("advanced")}?.checked`);
  await settled("advanced");
  // GM recovery uses the same persisted checkpoint even if the fallback preference is absent.
  await cdp.evaluate(gm, `localStorage.removeItem('wotct_gm_advanced_${roomId}')`);
  await cdp.call("Page.navigate", { url: base }, gm);
  await cdp.wait(gm, "!!document.querySelector('#home-room-code')");
  await cdp.evaluate(gm, "document.querySelector('#home-room-code').focus()");
  await cdp.call("Input.insertText", { text: room.code }, gm);
  await cdp.click(gm, "Recover as GM"); await cdp.click(gm, "Confirm");
  await cdp.wait(gm, `${radio("advanced")}?.checked`);
  if (!hosted) {
    const port = new URL(base).port;
    await lan.close(); lan = null;
    await start(Number(port));
    await cdp.call("Page.reload", {}, gm);
    await cdp.wait(gm, `${radio("advanced")}?.checked`);
    await saved("advanced");
  }

  // Capture a short GIF of the actual browser render, with clicks, interruption and a drag.
  await cdp.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] }, gm);
  await click("normal"); await settled("normal");
  await cdp.evaluate(gm, "document.querySelector('.game-mode-selector').scrollIntoView({block:'center',behavior:'instant'});document.activeElement.blur()");
  const clip = await cdp.evaluate(gm, "(()=>{const r=document.querySelector('.game-mode-selector').getBoundingClientRect();return {x:Math.floor(r.x-4),y:Math.floor(r.y+scrollY-4),width:Math.ceil(r.width+8),height:Math.ceil(r.height+8),scale:1}})()");
  const images = [], times = [];
  const record = async () => {
    const end = Date.now() + 4800;
    while (Date.now() < end) {
      times.push(Date.now());
      const shot = await cdp.call("Page.captureScreenshot", { clip }, gm);
      images.push(Buffer.from(shot.data, "base64"));
      await delay(25);
    }
  };
  const recording = record();
  await delay(400); await click("beginner"); await delay(750); await click("advanced");
  await delay(180); await click("normal"); await delay(800);
  const rp = await point("document.querySelector('.game-mode-handle')");
  await mouse("mousePressed", rp);
  for (let i = 1; i <= 12; i++) { await mouse("mouseMoved", { x: rp.x, y: rp.y - i * 3.3 }); await delay(22); }
  await mouse("mouseReleased", { x: rp.x, y: rp.y - 40 });
  await recording;
  const pixels = await Promise.all(images.map(data => sharp(data).removeAlpha().raw().toBuffer()));
  const durations = times.map((time, index) => index === times.length - 1 ? 600 : times[index + 1] - time);
  await sharp(Buffer.concat(pixels), { raw: { width: clip.width, height: clip.height * images.length, channels: 3, pageHeight: clip.height } })
    .gif({ loop: 0, delay: durations }).toFile(resolve(artifacts, "selector-motion.gif"));

  // Existing assignment restrictions and character allocations survive the new presentation.
  await click("normal"); await settled("normal"); await saved("normal");
  await cdp.click(gm, "Confirm & Assign Roles");
  await cdp.wait(gm, `${radio("beginner")}.disabled && !${radio("normal")}.disabled && !${radio("advanced")}.disabled`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.rolesAssigned && Object.keys(r.checkpoint.state.roleAssignments).length===8)`);
  const assignments = await cdp.evaluate(gm, `(${read}).then(r=>r.checkpoint.state.roleAssignments)`);
  await click("advanced"); await settled("advanced"); await saved("advanced");
  const assignedDrag = await point("document.querySelector('.game-mode-handle')");
  await mouse("mousePressed", assignedDrag);
  await mouse("mouseMoved", { x: assignedDrag.x, y: assignedDrag.y - 96 });
  await mouse("mouseReleased", { x: assignedDrag.x, y: assignedDrag.y - 96 });
  await settled("normal"); await saved("normal");
  assert.deepEqual(await cdp.evaluate(gm, `(${read}).then(r=>r.checkpoint.state.roleAssignments)`), assignments, "Changing character eligibility does not reroll assigned characters");

  assert.deepEqual(errors, [], "Browser exceptions");
  assert.deepEqual(externalRequests, [], "Unexpected external requests");
  console.log(`PASS (${hosted ? "local hosted" : "prepared LAN"}): EN/PT-PT/FR at 320/390/768/844/1440px; click/tap/mouse and touch drag/cancel/capture; rapid interruption and delayed phase response; native keyboard; reduced motion; one release commit, zero drag/cancel writes; refresh/GM recovery${hosted ? "" : "/server restart"}; rendered animation metrics and review screenshots/GIF.`);
} finally {
  await closeBrowser(cdp, browser);
  if (hosted && roomId) await environment.rest(`rooms?id=eq.${roomId}`, { method: "DELETE" });
  await vite?.httpServer.close();
  await lan?.close();
  await removeBrowserRunDirectory(temporary, "wotct-mode-selector-");
}
