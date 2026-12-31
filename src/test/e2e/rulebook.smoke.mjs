// Verify the actual Pages artifact, without SPA fallbacks or a game backend.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const dist = resolve(root, ".build/rulebook");
const prefix = process.env.RULEBOOK_BASE_PATH ?? "/WerewolvesOnTheClocktower_App/";
const browserPath = requireBrowser();
if (!existsSync(resolve(dist, "index.html"))) throw new Error("Run npm run rulebook:build first.");
for (const excluded of ["sw.js", "manifest.webmanifest", "server", "docs", "_redirects"]) {
  assert.ok(!existsSync(resolve(dist, excluded)), `Non-rulebook output included: ${excluded}`);
}
const temporary = mkdtempSync(resolve(tmpdir(), "wotct-rulebook-browser-"));
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".woff": "font/woff", ".woff2": "font/woff2" };
const requests = [], missing = [], errors = [], externalRequests = [];
const server = createServer((request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    requests.push(pathname);
    if (!pathname.startsWith(prefix)) throw new Error("Not in Pages path");
    const file = resolve(dist, pathname.slice(prefix.length) || "index.html");
    if (!file.startsWith(dist + sep)) throw new Error("Invalid static path");
    const body = readFileSync(file);
    response.writeHead(200, { "Content-Type": mime[extname(file)] ?? "application/octet-stream" });
    response.end(body);
  } catch {
    missing.push(request.url);
    response.writeHead(404); response.end();
  }
});
let browser, cdp;
try {
  await new Promise(done => server.listen(0, "127.0.0.1", done));
  const base = `http://127.0.0.1:${server.address().port}`;
  ({ browser, cdp } = await openBrowser(browserPath, temporary, { base, errors, externalRequests }));
  const entry = await cdp.page(`${base}${prefix}?lang=en`);
  for (const [width, height] of [[320, 740], [768, 1024], [844, 390], [1440, 1000]]) {
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, entry);
    await cdp.call("Page.reload", {}, entry);
    await cdp.wait(entry, "!!document.querySelector('article') && window.scrollY === 0");
    assert.equal(await cdp.evaluate(entry, "document.querySelector('nav').getBoundingClientRect().top >= 0 && document.documentElement.scrollWidth <= innerWidth"), true, `Pages entry at ${width}`);
  }
  const page = await cdp.page(`${base}${prefix}?lang=en#v27`);
  await cdp.wait(page, "!!document.querySelector('article[lang=en]') && document.getElementById('v27').getBoundingClientRect().top >= 0 && document.getElementById('v27').getBoundingClientRect().top < 32");
  assert.ok((await cdp.evaluate(page, "document.title")).includes("Rulebook"));
  assert.ok(!(await cdp.evaluate(page, "document.body.innerText.includes('Start LAN game')")));
  for (const [label, language] of [["Português", "pt"], ["Français", "fr"], ["English", "en"]]) {
    // Language controls are above the current character anchor.
    await cdp.click(page, label);
    await cdp.wait(page, `!!document.querySelector('article[lang=${language}]')`);
    assert.ok(await cdp.evaluate(page, "!!document.querySelector('#first-v30 .rule-role') && !/[{}]/.test(document.querySelector('#first-v30').textContent)"));
    assert.equal(await cdp.evaluate(page, "getComputedStyle(document.querySelector('#first-v30 .rule-role')).color"), "rgb(36, 93, 189)");
    assert.deepEqual(await cdp.evaluate(page, "[...document.querySelectorAll('.rulebook-night-script-list li')].filter(li=>!li.id.includes('general') && !li.querySelector('.rule-role')).map(li=>li.id)"), []);
    assert.equal(await cdp.evaluate(page, "location.hash"), "#v27");
  }
  await cdp.call("Page.reload", {}, page);
  await cdp.wait(page, "!!document.getElementById('v27') && document.getElementById('v27').getBoundingClientRect().top >= 0 && document.getElementById('v27').getBoundingClientRect().top < 32");
  await cdp.evaluate(page, "[...document.querySelectorAll('a[href=\"#e02\"]')][0].click()");
  await cdp.wait(page, "location.hash === '#e02'");
  await cdp.evaluate(page, "document.querySelector('details[data-character-lore=e02]').open = true");
  await cdp.wait(page, "!!document.querySelector('details[data-character-lore=e02] button[data-lore-explanation]')");
  await cdp.evaluate(page, "document.querySelector('details[data-character-lore=e02] button[data-lore-explanation]').click()");
  await cdp.wait(page, "!!document.querySelector('[role=dialog]')");
  // Load offscreen lazy images too, to check all referenced artwork paths.
  await cdp.evaluate(page, "document.querySelectorAll('img').forEach(image => image.loading = 'eager')");
  await cdp.wait(page, "[...document.images].filter(image => image.getAttribute('src')).every(image => image.complete && image.naturalWidth > 0)");
  await cdp.evaluate(page, "document.fonts.ready");
  const beginnerPage = await cdp.page(`${base}${prefix}?lang=en&mode=beginner`);
  await cdp.wait(beginnerPage, "!!document.querySelector('article[lang=en]') && !!document.getElementById('v03')");
  assert.equal(await cdp.evaluate(beginnerPage, "!!document.getElementById('t01') && document.getElementById('t02') === null && document.getElementById('v28') === null && !!document.getElementById('character-type-lover')"), true);
  // Both build roots must resolve the checked-in skin packs, including the notice's seasonal condition.
  const skinsPage = await cdp.page(`${base}${prefix}?lang=en`);
  const vigilantePage = await cdp.page(`${base}${prefix}?lang=en#v32`);
  mkdirSync(resolve(root, ".build/verification/vigilante"), { recursive: true });
  for (const [language, label, name, poison] of [
    ["en", "English", "Vigilante", "Assassinates another random living player."],
    ["pt", "Português", "Justiceira", "Assassina outro jogador vivo aleatório."],
    ["fr", "Français", "Justicière", "Assassine un autre joueur vivant au hasard."],
  ]) {
    await cdp.call("Page.bringToFront", {}, vigilantePage);
    await cdp.click(vigilantePage, label);
    await cdp.wait(vigilantePage, `!!document.querySelector('article[lang=${language}]') && document.body.innerText.includes(${JSON.stringify(name)}) && document.body.innerText.includes(${JSON.stringify(poison)})`);
    await cdp.wait(vigilantePage, "(()=>{const image=document.querySelector('[data-rulebook-role-image=v32]');return image?.complete && image.naturalWidth>0})()");
    assert.equal(await cdp.evaluate(vigilantePage, "!!document.querySelector('[data-rulebook-skin-select=v32]')"), false, "Only the supplied canonical artwork is available");
    await cdp.evaluate(vigilantePage, "document.getElementById('v32').scrollIntoView({block:'start'})");
    writeFileSync(resolve(root, `.build/verification/vigilante/rulebook-${language}.png`), Buffer.from((await cdp.call("Page.captureScreenshot", { format: "png" }, vigilantePage)).data, "base64"));
  }
  await cdp.call("Page.addScriptToEvaluateOnNewDocument", { source: "const CalendarDate = Date; globalThis.Date = class extends CalendarDate { constructor(...args) { super(...(args.length ? args : [2026,11,8,12])); } };" }, skinsPage);
  await cdp.evaluate(skinsPage, "localStorage.setItem('preferred_skin_pack','default');sessionStorage.clear()");
  await cdp.call("Page.reload", {}, skinsPage);
  await cdp.wait(skinsPage, "!!document.querySelector('[data-rulebook-role-image=v25]')");
  const roleSkinTrigger = id => `document.querySelector('[data-rulebook-skin-select="${id}"] [role=combobox]')`;
  const imageSrc = id => cdp.evaluate(skinsPage, `document.querySelector('[data-rulebook-role-image="${id}"]').getAttribute('src')`);
  const openRoleSkins = async id => {
    await cdp.wait(skinsPage, `!!(${roleSkinTrigger(id)})`);
    await cdp.evaluate(skinsPage, `${roleSkinTrigger(id)}.scrollIntoView({block:'center'}); ${roleSkinTrigger(id)}.focus()`);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown", code: "ArrowDown" }, skinsPage);
    await cdp.wait(skinsPage, "!!document.querySelector('[role=listbox]')");
  };
  const chooseRoleSkin = async value => {
    await cdp.evaluate(skinsPage, `document.querySelector('[role=option][data-skin-value="${value}"]').click()`);
    await cdp.wait(skinsPage, "!document.querySelector('[role=listbox]')");
  };
  mkdirSync(resolve(root, ".build/verification/jester"), { recursive: true });
  for (const [language, label, name] of [["en", "English", "Jester"], ["pt", "Português", "Bobo"], ["fr", "Français", "Bouffon"]]) {
    await cdp.click(skinsPage, label);
    await cdp.wait(skinsPage, `!!document.querySelector('article[lang=${language}]') && document.getElementById('m09').textContent.includes(${JSON.stringify(name)})`);
    assert.equal(await cdp.evaluate(skinsPage, "document.getElementById('normal-v09.1').nextElementSibling.id"), "normal-m09");
    await openRoleSkins("m09");
    assert.deepEqual(await cdp.evaluate(skinsPage, "[...document.querySelectorAll('[role=option][data-skin-value]')].map(o=>o.dataset.skinValue)"), ["device", "default", "thiercelieux"]);
    await chooseRoleSkin("thiercelieux");
    await cdp.wait(skinsPage, "(()=>{const image=document.querySelector('[data-rulebook-role-image=m09]');return image?.complete&&image.naturalWidth>0&&image.src.includes('m09_thiercelieux')})()");
    await openRoleSkins("m09"); await chooseRoleSkin("default");
    await cdp.wait(skinsPage, "(()=>{const image=document.querySelector('[data-rulebook-role-image=m09]');return image?.complete&&image.naturalWidth>0&&!image.src.includes('m09_thiercelieux')})()");
    await cdp.evaluate(skinsPage, "document.getElementById('m09').scrollIntoView({block:'start'})");
    writeFileSync(resolve(root, `.build/verification/jester/rulebook-${language}.png`), Buffer.from((await cdp.call("Page.captureScreenshot", { format: "png" }, skinsPage)).data, "base64"));
  }
  await cdp.click(skinsPage, "English");
  await cdp.wait(skinsPage, "!!document.querySelector('article[lang=en]')");
  const adventImage = await imageSrc("v25");
  await openRoleSkins("v25");
  await chooseRoleSkin("seasonal:advent");
  assert.equal(await imageSrc("v25"), adventImage, "The current seasonal artwork matches its explicit preview");
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false }, skinsPage);
  await openRoleSkins("a02");
  const allVariants = await cdp.evaluate(skinsPage, "[...document.querySelectorAll('[role=option][data-skin-value]')].map(option=>option.dataset.skinValue)");
  assert.deepEqual(allVariants, ["device","default","thiercelieux","dynamic:default:good","dynamic:default:evil","dynamic:default:solo","dynamic:thiercelieux:good","dynamic:thiercelieux:evil","dynamic:thiercelieux:solo"]);
  await chooseRoleSkin("dynamic:default:solo");
  const defaultSolo = await imageSrc("a02");
  await openRoleSkins("a02");
  mkdirSync(resolve(root, ".build/verification/skin-selector"), { recursive: true });
  await delay(250);
  writeFileSync(resolve(root, ".build/verification/skin-selector/role-variants-desktop.png"), Buffer.from((await cdp.call("Page.captureScreenshot", {}, skinsPage)).data, "base64"));
  await chooseRoleSkin("dynamic:thiercelieux:solo");
  const hollowSolo = await imageSrc("a02");
  assert.notEqual(hollowSolo, defaultSolo);
  assert.equal(await cdp.evaluate(skinsPage, "document.querySelector('[data-rulebook-index-image=a02]').getAttribute('src')"), hollowSolo);
  assert.equal(await cdp.evaluate(skinsPage, "localStorage.getItem('preferred_skin_pack')"), "default");
  // Change the device pack while keeping the explicit role preview, then
  // compare the same catalogue at phone width.
  await cdp.evaluate(skinsPage, "window.scrollTo(0,0);document.querySelector('button[aria-label^=\"Choose skinpack:\"]').click()");
  await cdp.wait(skinsPage, "!!document.querySelector('[data-skin-preferences] [role=combobox]')");
  await cdp.evaluate(skinsPage, "document.querySelector('[data-skin-preferences] [role=combobox]').focus()");
  await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown", code: "ArrowDown" }, skinsPage);
  await cdp.wait(skinsPage, "document.querySelectorAll('[role=option]').length===2");
  await cdp.evaluate(skinsPage, "document.querySelectorAll('[role=option]')[1].click()");
  await cdp.wait(skinsPage, "localStorage.getItem('preferred_skin_pack')==='thiercelieux'");
  await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, skinsPage);
  await cdp.wait(skinsPage, "!document.querySelector('[data-skin-preferences]')");
  assert.equal(await imageSrc("a02"), hollowSolo);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 320, height: 844, deviceScaleFactor: 1, mobile: false }, skinsPage);
  await openRoleSkins("a02");
  assert.deepEqual(await cdp.evaluate(skinsPage, "[...document.querySelectorAll('[role=option][data-skin-value]')].map(option=>option.dataset.skinValue)"), allVariants);
  assert.ok(await cdp.evaluate(skinsPage, "(()=>{const r=document.querySelector('[role=listbox]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"));
  await delay(250);
  writeFileSync(resolve(root, ".build/verification/skin-selector/role-variants-mobile.png"), Buffer.from((await cdp.call("Page.captureScreenshot", {}, skinsPage)).data, "base64"));
  await chooseRoleSkin("dynamic:default:solo");
  assert.equal(await imageSrc("a02"), defaultSolo);
  await openRoleSkins("a02");
  await chooseRoleSkin("default");
  assert.notEqual(await imageSrc("a02"), defaultSolo);
  const basePreview = await imageSrc("a02");
  for (const [name, language] of [["Português","pt"],["Français","fr"],["English","en"]]) {
    await cdp.click(skinsPage, name);
    await cdp.wait(skinsPage, `!!document.querySelector('article[lang=${language}]')`);
    await openRoleSkins("a02");
    assert.deepEqual(await cdp.evaluate(skinsPage, "[...document.querySelectorAll('[role=option][data-skin-value]')].map(option=>option.dataset.skinValue)"), allVariants);
    assert.ok(await cdp.evaluate(skinsPage, "(()=>{const r=document.querySelector('[role=listbox]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"));
    await delay(200);
    writeFileSync(resolve(root, `.build/verification/skin-selector/role-variants-${language}-320.png`), Buffer.from((await cdp.call("Page.captureScreenshot", {}, skinsPage)).data, "base64"));
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, skinsPage);
    await cdp.wait(skinsPage, "!document.querySelector('[role=listbox]')");
    assert.equal(await imageSrc("a02"), basePreview);
  }
  await cdp.evaluate(skinsPage, "localStorage.setItem('preferred_skin_pack','thiercelieux');localStorage.setItem('seasonal_skins_enabled','false')");
  await cdp.call("Page.reload", {}, skinsPage);
  await cdp.wait(skinsPage, "[...document.images].some(img=>img.src.includes('e04_thiercelieux'))");
  assert.equal(await cdp.evaluate(skinsPage, "!!document.querySelector('[data-seasonal-skin-notice]')"), false);
  // The actual device menu works at phone width, independently persists both toggles,
  // and uses labelled controls with keyboard focus.
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 320, height: 844, deviceScaleFactor: 1, mobile: false }, skinsPage);
  await cdp.evaluate(skinsPage, "document.querySelector('button[aria-label^=\"Choose skinpack:\"]').click()");
  await cdp.wait(skinsPage, "document.querySelectorAll('[data-skin-preferences] [role=checkbox]').length === 2");
  assert.deepEqual(await cdp.evaluate(skinsPage, "[...document.querySelectorAll('[data-skin-preferences] [role=checkbox]')].map(input=>input.getAttribute('aria-checked'))"), ["false", "true"]);
  assert.equal(await cdp.evaluate(skinsPage, "(()=>{const menu=document.querySelector('[data-skin-preferences]'),r=menu.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth && [...menu.querySelectorAll('[role=checkbox],[role=combobox]')].every(input=>!!document.querySelector('label[for=\"'+CSS.escape(input.id)+'\"]'))})()"), true);
  await cdp.evaluate(skinsPage, "document.querySelector('[data-skin-preferences] button[id$=\"-flexible\"]').click()");
  assert.equal(await cdp.evaluate(skinsPage, "localStorage.getItem('flexible_skins_enabled')"), "false");
  await cdp.evaluate(skinsPage, "document.querySelector('[data-skin-preferences] button[id$=\"-seasonal\"]').click()");
  assert.equal(await cdp.evaluate(skinsPage, "localStorage.getItem('flexible_skins_enabled')"), "false");
  mkdirSync(resolve(root, ".build/verification/skin-selector"), { recursive: true });
  await cdp.wait(skinsPage, "getComputedStyle(document.querySelector('[role=dialog]')).opacity === '1'");
  const capture = await cdp.call("Page.captureScreenshot", { format: "png" }, skinsPage);
  writeFileSync(resolve(root, ".build/verification/skin-selector/menu-320.png"), Buffer.from(capture.data, "base64"));
  await cdp.evaluate(skinsPage, "document.querySelector('[data-skin-preferences] [role=combobox]').focus()");
  await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown", code: "ArrowDown" }, skinsPage);
  await cdp.wait(skinsPage, "document.querySelectorAll('[role=option]').length===2");
  assert.equal(await cdp.evaluate(skinsPage, "new Set([...document.querySelectorAll('[role=option] img')].map(img=>img.src)).size"), 2);
  await delay(250);
  const expanded = await cdp.call("Page.captureScreenshot", { format: "png" }, skinsPage);
  writeFileSync(resolve(root, ".build/verification/skin-selector/menu-expanded-320.png"), Buffer.from(expanded.data, "base64"));
  await cdp.evaluate(skinsPage, "sessionStorage.clear()");
  await cdp.call("Page.reload", {}, skinsPage);
  assert.equal(await cdp.evaluate(skinsPage, "localStorage.getItem('flexible_skins_enabled')"), "false");
  await cdp.click(beginnerPage, "Français");
  await cdp.wait(beginnerPage, "!!document.querySelector('article[lang=fr]')");
  assert.equal(await cdp.evaluate(beginnerPage, "new URLSearchParams(location.search).get('mode')"), "beginner");
  await cdp.click(beginnerPage, "Règles complètes");
  await cdp.wait(beginnerPage, "new URLSearchParams(location.search).get('mode') === null && !!document.getElementById('t01')");
  await cdp.click(beginnerPage, "Mode Débutant");
  await cdp.wait(beginnerPage, "new URLSearchParams(location.search).get('mode') === 'beginner' && !document.getElementById('t01')");
  assert.deepEqual(errors, [], "Browser exceptions");
  assert.deepEqual(externalRequests, [], "External requests");
  assert.deepEqual(missing.filter(path => !path.endsWith('/favicon.ico')), [], "Broken static assets");
  assert.ok(!requests.some(path => /\/api\/|\/gm\/|\/join|\/play\//.test(path)), "Game backend requested");
  console.log("PASS: Pages subpath, beginner link, character anchors and refresh, three languages, artwork, fonts and lore work without game/backend/external requests.");
} finally {
  await closeBrowser(cdp, browser);
  await new Promise(done => { server.close(done); server.closeAllConnections(); });
  await removeBrowserRunDirectory(temporary, "wotct-rulebook-browser-");
}
