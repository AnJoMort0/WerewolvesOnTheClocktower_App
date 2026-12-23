// Real Chromium interactions against a built app and disposable offline LAN storage.
// Optional HOME_REVIEW_DIST captures a separately built hosted home (local-only config suffices).
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-home-rulebook-"));
const screenshots = resolve(".build/verification/home-rulebook");
const errors = [], externalRequests = [];
let base, lan, browser, cdp, hosted;
try {
  const dist = process.env.HOME_REVIEW_DIST ? resolve(process.env.HOME_REVIEW_DIST) : null;
  if (dist) hosted = createServer((request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
      const file = resolve(dist, pathname === "/" ? "index.html" : pathname.slice(1));
      if (!file.startsWith(dist + sep)) throw new Error("Invalid static path");
      const body = readFileSync(file);
      const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".woff": "font/woff", ".woff2": "font/woff2" };
      response.writeHead(200, { "Content-Type": mime[extname(file)] ?? "application/octet-stream" });
      response.end(body);
    } catch { response.writeHead(404); response.end(); }
  });
  if (hosted) await new Promise(done => hosted.listen(0, "127.0.0.1", done));
  const hostedBase = hosted ? `http://127.0.0.1:${hosted.address().port}` : null;
  lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
  await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${lan.server.address().port}`;
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, allowedOrigins: hostedBase ? [hostedBase] : [], errors, externalRequests }));
  let page = await cdp.page(base);
  await cdp.evaluate(page, "localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','default')");
  await cdp.call("Page.reload", {}, page);
  await cdp.wait(page, "!!document.querySelector('#home-room-code')");
  const byText = text => `[...document.querySelectorAll('button,a')].find(e=>e.textContent.trim()===${JSON.stringify(text)})`;
  async function click(expression, touch = false) {
    await cdp.wait(page, `!!(${expression})`);
    await cdp.evaluate(page, `(${expression}).scrollIntoView({block:'center',behavior:'instant'})`);
    await delay(200);
    const point = await cdp.evaluate(page, `(()=>{const e=${expression};e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    if (touch) {
      await cdp.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...point, id: 1 }] }, page);
      await cdp.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }, page);
    } else {
      await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...point }, page);
      await cdp.call("Input.dispatchMouseEvent", { type: "mousePressed", button: "left", clickCount: 1, ...point }, page);
      await cdp.call("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", clickCount: 1, ...point }, page);
    }
    await delay(150);
  }
  async function home(url = base) {
    await cdp.call("Page.navigate", { url }, page);
    await cdp.wait(page, "!!document.querySelector('#home-room-code')");
    await delay(900); // Let the home entrance transition settle before measuring/clicking.
  }
  async function geometry(stage) {
    assert.equal(await cdp.evaluate(page, "document.documentElement.scrollWidth <= innerWidth"), true, `${stage}: horizontal overflow`);
    assert.deepEqual(await cdp.evaluate(page, `[...document.querySelectorAll('button,[role=combobox],input')].filter(e=>{
      const r=e.getBoundingClientRect();return r.width && (r.left < -1 || r.right > innerWidth+1);
    }).map(e=>e.textContent||e.getAttribute('aria-label'))`), [], `${stage}: clipped controls`);
  }
  await mkdir(screenshots, { recursive: true });
  const sizes = [[320,740], [390,844], [768,1024], [844,390], [1440,1000]];
  for (const [width, height] of sizes) {
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 }, page);
    await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: width < 500, maxTouchPoints: 1 }, page);
    for (const [language, label, rulebook] of [["en", "English", "Rulebook"], ["pt", "Português", "Livro de Regras"], ["fr", "Français", "Livret de Règles"]]) {
      await home();
      await click("document.querySelector('nav [role=combobox]')", width < 500);
      await click(`[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim()===${JSON.stringify(label)})`);
      await cdp.wait(page, `localStorage.getItem('preferred_language')===${JSON.stringify(language)}`);
      await geometry(`home ${language} ${width}`);
      // Verify skin selection opens and dismisses without navigating.
      await click("document.querySelector('nav button:has(svg.lucide-shirt)')", width < 500);
      await cdp.wait(page, "!!document.querySelector('[data-skin-preferences] [role=combobox] img')");
      await geometry(`home skin settings ${language} ${width}`);
      if (language === "en") {
        const shot = await cdp.call("Page.captureScreenshot", {}, page);
        await writeFile(resolve(screenshots, `skin-${width}.png`), Buffer.from(shot.data, "base64"));
      }
      await click("document.querySelector('[data-skin-preferences] [role=combobox]')", width < 500);
      await cdp.wait(page, "!!document.querySelector('[role=listbox]')");
      assert.equal(await cdp.evaluate(page, "new Set([...document.querySelectorAll('[role=option] img')].map(img=>img.src)).size"), 2);
      if (language === "en") {
        const shot = await cdp.call("Page.captureScreenshot", {}, page);
        await writeFile(resolve(screenshots, `skin-expanded-${width}.png`), Buffer.from(shot.data, "base64"));
      }
      await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, page);
      await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape" }, page);
      await cdp.wait(page, "!document.querySelector('[role=listbox]')");
      await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, page);
      await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape" }, page);
      await cdp.wait(page, "!document.querySelector('[data-skin-preferences]')");
      if (language === "en") {
        await cdp.evaluate(page, "window.scrollTo(0,0)");
        const shot = await cdp.call("Page.captureScreenshot", {}, page);
        await writeFile(resolve(screenshots, `home-${width}.png`), Buffer.from(shot.data, "base64"));
      }
      // Navigate by the existing book icon, independent of translated wording.
      await click("document.querySelector('nav button:has(svg.lucide-book-open)')");
      await cdp.wait(page, `!!document.querySelector('article[lang=${language}]') && window.scrollY===0`);
      await cdp.evaluate(page, "document.querySelector('[data-seasonal-skin-notice] button')?.click()");
      await geometry(`rulebook ${language} ${width}`);
      assert.equal(await cdp.evaluate(page, "document.querySelector('nav').getBoundingClientRect().top >= 0"), true);
      const mode = "document.querySelector('nav button[aria-pressed]')";
      await click(mode, width < 500);
      await cdp.wait(page, "new URLSearchParams(location.search).get('mode')==='beginner' && !document.getElementById('t01')");
      assert.equal(await cdp.evaluate(page, `(${mode}).getAttribute('aria-pressed')`), "true");
      await click(mode);
      await cdp.wait(page, "!!document.getElementById('t01') && window.scrollY===0");
      if (language === "en") {
        const shot = await cdp.call("Page.captureScreenshot", {}, page);
        await writeFile(resolve(screenshots, `rulebook-${width}.png`), Buffer.from(shot.data, "base64"));
      }
      await click("document.querySelector('a[href=\"#v27\"]')");
      await cdp.wait(page, "location.hash==='#v27' && document.getElementById('v27').getBoundingClientRect().top < 32");
      await cdp.call("Page.reload", {}, page);
      await cdp.wait(page, "!!document.getElementById('v27') && document.getElementById('v27').getBoundingClientRect().top >= 0 && document.getElementById('v27').getBoundingClientRect().top < 32");
      await click("document.querySelector('a[href=\"/\"]')");
      await cdp.wait(page, "!!document.querySelector('#home-room-code')");
      assert.equal(await cdp.evaluate(page, "location.pathname"), "/", rulebook);
    }
  }
  await cdp.evaluate(page, "localStorage.setItem('preferred_language','en')");
  await home();
  await click(byText("Create Beginner Room"));
  await cdp.wait(page, "document.querySelector('input[data-game-mode=beginner]')?.checked===true");
  const roomId = await cdp.evaluate(page, "location.pathname.split('/').pop()");
  await cdp.call("Page.reload", {}, page);
  await cdp.wait(page, "document.querySelector('input[data-game-mode=beginner]')?.checked===true");
  const rooms = await cdp.evaluate(page, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'rooms',filters:[['id',${JSON.stringify(roomId)}]]})}).then(r=>r.json())`);
  assert.equal(rooms.error, null);
  assert.equal(rooms.data[0].phase_state.beginnerMode, true);
  const code = rooms.data[0].code;
  await home();
  assert.equal(await cdp.evaluate(page, `${byText("Recover as GM")} === undefined`), true);
  await click("document.querySelector('#home-room-code')");
  await cdp.call("Input.insertText", { text: "AB!" }, page);
  assert.equal(await cdp.evaluate(page, `${byText("Recover as GM")} === undefined`), true);
  await cdp.evaluate(page, "document.querySelector('#home-room-code').select()");
  await cdp.call("Input.insertText", { text: code }, page);
  assert.equal(await cdp.evaluate(page, "document.querySelector('#home-room-code').value"), code);
  await click(byText("Recover as GM"));
  await cdp.wait(page, "!!document.querySelector('[role=dialog]')");
  assert.equal(await cdp.evaluate(page, "document.activeElement.textContent"), "Cancel");
  await click(byText("Cancel"));
  assert.equal(await cdp.evaluate(page, "location.pathname"), "/");
  await click(byText("Recover as GM"));
  await click(byText("Confirm"));
  await cdp.wait(page, `location.pathname==='/gm/${roomId}' && !!document.querySelector('input[data-game-mode=beginner]')`);
  await home();
  await click(byText("Start LAN game"));
  await cdp.wait(page, "document.querySelector('input[data-game-mode=beginner]')?.checked===false");
  await home();
  await click("document.querySelector('#home-room-code')");
  await cdp.call("Input.insertText", { text: code }, page);
  await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" }, page);
  await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }, page);
  await cdp.wait(page, `location.pathname==='/join/${code}' && !!document.querySelector('input')`);
  await home();
  await click(byText("Generate Characters"));
  await cdp.wait(page, "location.pathname==='/characters'");
  // Review the real hosted home presentation too, without creating production rooms.
  if (hostedBase) {
    page = await cdp.page(hostedBase);
    await cdp.evaluate(page, "localStorage.setItem('preferred_skin_pack','default')");
    for (const [width, height] of [[390, 844], [1440, 1000], [720, 1000]]) {
      await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 }, page);
      for (const [language, label] of [["en", "English"], ["pt", "Português"], ["fr", "Français"]]) {
        await home(hostedBase);
        await click("document.querySelector('nav [role=combobox]')");
        await click(`[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim()===${JSON.stringify(label)})`);
        await cdp.wait(page, `localStorage.getItem('preferred_language')===${JSON.stringify(language)}`);
        await geometry(`hosted home ${language} ${width}`);
        await cdp.evaluate(page, "document.activeElement.blur();window.scrollTo(0,0)");
        await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 }, page);
        await delay(200);
        const metrics = await cdp.call("Page.getLayoutMetrics", {}, page);
        const shot = await cdp.call("Page.captureScreenshot", { captureBeyondViewport: true,
          clip: { x: 0, y: 0, width, height: Math.max(height, metrics.cssContentSize.height), scale: 1 } }, page);
        await writeFile(resolve(screenshots, `home-review-${language}-${width}.png`), Buffer.from(shot.data, "base64"));
      }
    }
  }
  assert.deepEqual(errors, [], "Browser exceptions");
  assert.deepEqual(externalRequests, [], "External requests");
  console.log("PASS: home/rulebook 320–1440px, portrait/landscape, EN/PT/FR, mouse/touch, navigation, anchors/refresh, beginner room persistence, recovery confirmation/cancel, normal creation/join, generator. Screenshots: .build/verification/home-rulebook");
} finally {
  await closeBrowser(cdp, browser);
  if (lan) await lan.close();
  if (hosted) await new Promise(done => { hosted.close(done); hosted.closeAllConnections(); });
  await removeBrowserRunDirectory(temporary, "wotct-home-rulebook-");
}
