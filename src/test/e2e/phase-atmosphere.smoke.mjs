// Public phase presentation on actual routes; disposable LAN or loopback-only Supabase.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { build, preview } from "vite";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment } from "./helpers/localSupabase.mjs";

const hosted = process.argv.includes("--hosted");
const miller = process.argv.includes("--miller");
const publicScreens = process.argv.includes("--public");
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-phase-screens-"));
const output = resolve(".build/verification/phase-atmosphere", (hosted ? "hosted" : "lan") + (miller ? "-miller" : ""));
const errors = [], externalRequests = [];
let base, lan, vite, environment, roomId, browser, cdp;
function contrastRatio(foreground, background) {
  const luminance = value => value.match(/[\d.]+/g).slice(0, 3).map(Number)
    .map(channel => channel / 255).map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4)
    .reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}
try {
  await mkdir(output, { recursive: true });
  if (hosted) {
    environment = localHostedEnvironment(resolve("."), 4198);
    base = environment.base;
    const apiKey = await import("node:child_process").then(({ execFileSync }) => JSON.parse(execFileSync(process.execPath,
      ["node_modules/supabase/dist/supabase.js", "status", "-o", "json", ...(process.env.LOCAL_SUPABASE_WORKDIR ? ["--workdir", process.env.LOCAL_SUPABASE_WORKDIR] : [])],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })));
    process.env.VITE_SUPABASE_URL = environment.api;
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = apiKey.ANON_KEY || apiKey.PUBLISHABLE_KEY;
    process.env.VITE_PUBLIC_APP_URL = base;
    await build({ configFile: "config/vite.config.ts", build: { outDir: resolve(".build/phase-hosted-app") }, logLevel: "error" });
    vite = await preview({ configFile: "config/vite.config.ts", build: { outDir: resolve(".build/phase-hosted-app") }, preview: { host: "127.0.0.1", port: 4198, strictPort: true } });
  } else {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, allowedOrigins: hosted ? [environment.api] : [], errors, externalRequests }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, `localStorage.setItem("preferred_language","en");localStorage.setItem("preferred_skin_pack",${JSON.stringify(miller ? "thiercelieux" : "default")})`);
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=normal]')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  async function query(body) {
    const result = await fetch(`${base}/api/lan/query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json());
    assert.equal(result.error, null); return result.data;
  }
  const roles = { Witch: "e02", Villager: "v01", Wolf: "m01", Seer: "v02", Hunter: "v08", Cupid: "s01", Elder: "v15", Other: "v03" };
  const values = Object.keys(roles).map((name, seat_position) => ({ room_id: roomId, name, seat_position }));
  const players = hosted ? await environment.rest("players", { method: "POST", body: JSON.stringify(values) }) : await query({ table: "players", operation: "insert", values });
  const ids = Object.fromEntries(players.map(p => [p.name, p.id]));
  await cdp.click(gm, "Confirm & Assign Roles");
  await cdp.wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  for (const [name, role] of Object.entries(roles)) {
    await cdp.wait(gm, "!document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(gm, `[...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.querySelector('span.font-body.text-sm.flex-1')?.textContent.trim().startsWith('${name}')).querySelector('[role=combobox]').click()`);
    await cdp.wait(gm, `!![...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${role}.'))`);
    await cdp.evaluate(gm, `[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${role}.')).click()`);
    await delay(150);
  }
  await cdp.click(gm, "Send Roles to Players");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1') && !document.querySelector('[aria-busy=true]')");
  const phones = await Promise.all([ids.Witch, ids.Villager].map(id => cdp.page(`${base}/play/${id}`)));
  const phone = phones[0];
  for (const page of phones) await cdp.call("Network.enable", {}, page);
  const publicPages = [];
  if (publicScreens) {
    const display = await cdp.page(`${base}/display/${roomId}`, gm);
    const hidden = await cdp.page(`${base}/play/${ids.Other}`);
    await cdp.evaluate(hidden, `localStorage.setItem('wotct_hidden_${ids.Other}','1')`);
    await cdp.call("Page.reload", {}, hidden);
    await cdp.call("Network.enable", {}, hidden);
    publicPages.push(["display", display], ["hidden", hidden]);
  }
  async function setLanguage(language) {
    const values = { language };
    if (hosted) await environment.rest(`rooms?id=eq.${roomId}`, { method: "PATCH", body: JSON.stringify(values) });
    else await query({ table: "rooms", operation: "update", filters: [["id", roomId]], values });
  }
  const phaseOf = page => cdp.evaluate(page, "document.querySelector('.phase-atmosphere')?.dataset.phase");
  const cardStyle = page => cdp.evaluate(page, "(()=>{const s=getComputedStyle(document.querySelector('[data-character-card]'));return [s.backgroundColor,s.color,s.borderColor]})()");
  await cdp.wait(phone, "!!document.querySelector('[data-character-card]')");
  const originalCard = await cardStyle(phone);
  const gmPalette = () => cdp.evaluate(gm, "[getComputedStyle(document.body).backgroundColor,getComputedStyle(document.querySelector('[data-roster-player]')).backgroundColor]");
  const originalGM = publicScreens ? await gmPalette() : null;
  const publicOnly = async page => {
    await cdp.call("Page.bringToFront", {}, page);
    await cdp.wait(page, "document.querySelector('.phase-atmosphere')?.dataset.atmosphere==='public'");
    await cdp.wait(page, "!document.querySelector('main') || document.querySelector('main').scrollWidth<=document.querySelector('main').clientWidth");
    assert.equal(await cdp.evaluate(page, "!!document.querySelector('[data-character-card],[data-phone-action],[data-game-body],[role=dialog],[data-effect-glow]')"), false, "private content on a public screen");
    assert.equal(await cdp.evaluate(page, "document.querySelector('.phase-atmosphere')?.dataset.atmosphere"), "public", await cdp.evaluate(page, "location.pathname+document.body.innerText.slice(0,600)"));
    const palette = await cdp.evaluate(page, "(()=>{const s=getComputedStyle(document.querySelector('.phase-indicator'));return [s.color,s.backgroundColor]})()");
    assert.ok(contrastRatio(...palette) >= 4.5, `phase label contrast: ${palette}`);
  };
  for (const phase of ["night", "day", "tribunal"]) {
    await cdp.evaluate(phone, "window.phaseCard=document.querySelector('[data-character-card]');void 0");
    if (phase === "day") await cdp.click(gm, "End Night 1");
    if (phase === "tribunal") await cdp.click(gm, "Start Tribunal");
    for (const page of phones) await cdp.wait(page, `document.querySelector('.phase-atmosphere')?.dataset.phase==='${phase}'`);
    // Phase changes must retain the card DOM, selection affordances and focus.
    assert.equal(await cdp.evaluate(phone, "document.querySelector('[data-character-card]')===window.phaseCard"), true);
    assert.deepEqual(await cardStyle(phone), originalCard);
    if (publicScreens) {
      await cdp.wait(gm, `document.querySelector('[data-phase]')?.dataset.phase==='${phase}'`);
      assert.deepEqual(await gmPalette(), originalGM, "GM background/roster changed with phase");
      assert.equal(await cdp.evaluate(gm, "!!document.querySelector('.phase-atmosphere')"), false);
      for (const [, page] of publicPages) {
        await cdp.wait(page, `document.querySelector('.phase-atmosphere')?.dataset.phase==='${phase}'`);
        await publicOnly(page);
      }
    }
    for (const language of process.argv.includes("--interactions-only") ? [] : ["en", "pt", "fr"]) {
      await setLanguage(language);
      if (publicScreens) {
        await cdp.call("Page.bringToFront", {}, gm);
        const emblem = { en: "Narrator emblem", pt: "Emblema do Narrador", fr: "Emblème du Narrateur" }[language];
        await cdp.wait(gm, `!!document.querySelector('button[aria-label="${emblem}"]')`);
        for (const [width, height] of [[320, 740], [844, 390], [768, 1024], [1440, 960]]) {
          await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 }, gm);
          await cdp.evaluate(gm, "document.fonts.ready");
          await cdp.wait(gm, `document.documentElement.scrollWidth <= ${width}`);
          assert.deepEqual(await cdp.evaluate(gm, `[...document.querySelectorAll('.gm-layout button, .gm-layout [role=combobox]')]
            .filter(e => e.clientWidth && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2))
            .map(e => e.getAttribute('aria-label') || e.textContent)`), [], `GM ${phase}/${language}/${width} clipped controls`);
          if (width === 320) {
            await cdp.evaluate(gm, "document.querySelector('.phase-indicator').scrollIntoView({block:'start'})");
            await writeFile(resolve(output, `gm-${phase}-${language}-${width}.png`), Buffer.from((await cdp.call("Page.captureScreenshot", {}, gm)).data, "base64"));
          }
        }
      }
      for (let i = 0; i < phones.length; i++) {
        const page = phones[i];
        await cdp.call("Page.reload", {}, page);
        await cdp.wait(page, `document.querySelector('.phase-atmosphere')?.dataset.phase==='${phase}' && !!document.querySelector('[data-character-card] img')`);
        await cdp.wait(page, "getComputedStyle(document.querySelector('[data-character-card]').parentElement).opacity==='1' && document.querySelector('[data-character-card]').parentElement.style.transform==='none'");
        for (const width of [320, 390, 768, 1440]) {
          await cdp.call("Page.bringToFront", {}, page);
          await cdp.call("Emulation.setDeviceMetricsOverride", { width, height: 1000, deviceScaleFactor: 1, mobile: width < 500 }, page);
          await cdp.evaluate(page, "document.fonts.ready");
          await cdp.wait(page, "document.documentElement.scrollWidth<=innerWidth");
          assert.deepEqual(await cardStyle(page), originalCard, `${phase}/${language}/${width} card changed`);
          assert.equal(await cdp.evaluate(page, "[...document.querySelectorAll('[data-character-card] img')].every(i=>i.complete&&i.naturalWidth>0)"), true);
          if (i === 0 && [390, 1440].includes(width)) await writeFile(resolve(output, `character-${phase}-${language}-${width}.png`), Buffer.from((await cdp.call("Page.captureScreenshot", {}, page)).data, "base64"));
        }
      }
      for (const [name, page] of publicPages) {
        await cdp.call("Page.reload", {}, page);
        const label = { en: { night: "Night", day: "Day", tribunal: "Tribunal" }, pt: { night: "Noite", day: "Dia", tribunal: "Tribunal" }, fr: { night: "Nuit", day: "Jour", tribunal: "Tribunal" } }[language][phase];
        await cdp.wait(page, `document.querySelector('.phase-atmosphere')?.dataset.phase==='${phase}' && document.querySelector('.phase-indicator')?.textContent.includes('${label}')`);
        if (name === "hidden") await cdp.wait(page, "getComputedStyle(document.querySelector('[data-hidden-player-circle]').parentElement).opacity==='1' && document.querySelector('[data-hidden-player-circle]').parentElement.style.transform==='none'");
        for (const width of [320, 390, 768, 1440, ...(name === "display" ? [1920] : [])]) {
          await cdp.call("Page.bringToFront", {}, page);
          await cdp.call("Emulation.setDeviceMetricsOverride", { width, height: 1080, deviceScaleFactor: 1, mobile: width < 500 }, page);
          // Allow the existing ResizeObserver and 200ms seating motion to settle.
          await delay(250);
          await cdp.wait(page, "document.documentElement.scrollWidth<=innerWidth");
          await cdp.wait(page, `getComputedStyle(document.querySelector('[data-phase-layer=${phase}]')).opacity==='1'`);
          await publicOnly(page);
          assert.equal(await cdp.evaluate(page, "getComputedStyle(document.querySelector('.phase-atmosphere__sky')).pointerEvents"), "none");
          if (language === "en" && [390, 1440, 1920].includes(width)) await writeFile(resolve(output, `${name}-${phase}-${language}-${width}.png`), Buffer.from((await cdp.call("Page.captureScreenshot", {}, page)).data, "base64"));
        }
      }
    }
    await setLanguage("en");
    await cdp.call("Page.reload", {}, gm);
    await cdp.wait(gm, "!document.querySelector('[aria-busy=true]') && !!document.querySelector('[data-roster-player]')");
    if (publicScreens) {
      await cdp.call("Page.bringToFront", {}, gm);
      await cdp.evaluate(gm, "document.querySelector('.phase-indicator').scrollIntoView({block:'center',behavior:'instant'})");
      const palette = await cdp.evaluate(gm, "(()=>{const s=getComputedStyle(document.querySelector('.phase-indicator'));return [s.color,s.backgroundColor]})()");
      assert.ok(contrastRatio(...palette) >= 4.5, `GM phase label contrast: ${palette}`);
      if (phase !== "day") {
        const selector = phase === "night" ? "[data-script-section]" : "[data-votes-needed]";
        const colour = await cdp.evaluate(gm, `getComputedStyle(document.querySelector('${selector}')).color`);
        assert.equal(colour, palette[0], `GM ${phase} detail should match the readable phase label`);
      }
      await writeFile(resolve(output, `gm-${phase}.png`), Buffer.from((await cdp.call("Page.captureScreenshot", {}, gm)).data, "base64"));
    }
    console.log(`PASS ${phase}: ${publicScreens ? "character/public/GM" : "character"} ${process.argv.includes("--interactions-only") ? "phase interactions" : "language/width matrix and refresh"}`);
  }
  await cdp.click(gm, "Next Night");
  await cdp.wait(phone, "document.querySelector('.phase-atmosphere')?.dataset.phase==='night'");
  for (const width of [320, 1440]) {
    await cdp.call("Page.bringToFront", {}, gm);
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height: 1080, deviceScaleFactor: 1, mobile: width < 500 }, gm);
    await cdp.wait(gm, "document.querySelectorAll('[data-script-uses] [role=checkbox]').length>=2");
    assert.equal(await cdp.evaluate(gm, `[...document.querySelectorAll('[data-script-uses] [role=checkbox]')].every(e=>getComputedStyle(e).borderColor==='rgb(96, 165, 250)')`), true);
    assert.equal(await cdp.evaluate(gm, `(()=>{const right=[...document.querySelectorAll('[data-line-checkbox]')].map(e=>e.getBoundingClientRect().right);return Math.max(...right)-Math.min(...right)<2})()`), true, 'completion controls must stay aligned');
    await cdp.evaluate(gm, "document.querySelector('[data-script-uses] [role=checkbox]').scrollIntoView({block:'center'})");
    await writeFile(resolve(output, `gm-script-uses-${width}.png`), Buffer.from((await cdp.call('Page.captureScreenshot', {}, gm)).data, 'base64'));
  }
  // A missed public phase event recovers through the existing explicit online sync.
  await cdp.call("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, phone);
  for (const [name, page] of publicPages) if (name === "hidden") await cdp.call("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, page);
  await cdp.click(gm, "End Night 2");
  await cdp.call("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, phone);
  await cdp.evaluate(phone, "window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('focus'))");
  await cdp.wait(phone, "document.querySelector('.phase-atmosphere')?.dataset.phase==='day'");
  for (const [name, page] of publicPages) {
    if (name === "hidden") {
      await cdp.call("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, page);
      await cdp.evaluate(page, "window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('focus'))");
    }
    await cdp.wait(page, "document.querySelector('.phase-atmosphere')?.dataset.phase==='day'");
    await publicOnly(page);
  }
  await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night");
  await cdp.wait(phone, "document.querySelector('.phase-atmosphere')?.dataset.phase==='night'");
  await cdp.wait(gm, "!!document.querySelector('[data-phone-mode=evil-witch-poison]') && !document.querySelector('[aria-busy=true]')");
  await cdp.evaluate(gm, "document.querySelector('[data-phone-mode=evil-witch-poison]').click()");
  await cdp.wait(phone, "!!document.querySelector('[data-phone-action]')");
  for (const [, page] of publicPages) {
    await cdp.wait(page, "document.querySelector('.phase-atmosphere')?.dataset.phase==='night'");
    await publicOnly(page); // A newly opened private action must never alter public scenery or content.
  }
  const actionStyle = await cdp.evaluate(phone, "getComputedStyle(document.querySelector('[data-phone-action]')).backgroundColor");
  assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-seasonal-skin-notice]')"), false, "seasonal receipt covered a private action");
  assert.ok(/^rgb\(/.test(actionStyle), "private action surface must be fully opaque");
  await cdp.evaluate(phone, "document.querySelector('[data-phone-action] button[aria-label=Villager]').click()");
  await cdp.wait(phone, "[...document.querySelectorAll('[data-phone-action] button')].some(b=>b.textContent.trim()==='Confirm'&&!b.disabled)");
  await cdp.call("Page.bringToFront", {}, phone);
  for (const [width, height] of [[844, 390], [320, 740], [390, 844]]) {
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: true }, phone);
    await cdp.evaluate(phone, "document.querySelector('[data-phone-action]').scrollIntoView({block:'start'})");
    await cdp.wait(phone, `document.documentElement.scrollWidth <= ${width}`);
    assert.ok(await cdp.evaluate(phone, `[...document.querySelectorAll('[data-phone-action], [data-phone-action] button')]
      .every(e => e.scrollWidth <= e.clientWidth + 1)`), `private action clipped at ${width}px`);
    await writeFile(resolve(output, `private-action-${width}.png`), Buffer.from((await cdp.call("Page.captureScreenshot", {}, phone)).data, "base64"));
  }
  await cdp.click(phone, "Hide Role");
  assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-phone-action],[data-character-card],[role=dialog]')"), false, "private content lingered on hide");
  await cdp.wait(phone, "!!document.querySelector('[data-hold-reveal]')");
  await cdp.call("Page.bringToFront", {}, phone);
  await delay(650);
  const reveal = "document.querySelector('[data-hold-reveal]')";
  await cdp.evaluate(phone, `${reveal}.focus()`);
  await delay(100);
  // An interrupted first press also warms the browser's first scale/raster frame.
  // The control deliberately cancels a hold after any frame gap above 250ms.
  await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }, phone);
  await delay(100);
  await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }, phone);
  await delay(650);
  assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-phone-action]')"), false);
  await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }, phone);
  await delay(200);
  assert.equal(await cdp.evaluate(phone, "document.querySelector('[data-hold-reveal]')?.dataset.holding"), "true");
  assert.equal(await cdp.evaluate(phone, "!!document.querySelector('[data-phone-action]')"), false);
  await delay(450);
  await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 }, phone);
  await cdp.wait(phone, "!!document.querySelector('[data-phone-action]')");
  assert.equal(await cdp.evaluate(phone, "getComputedStyle(document.querySelector('[data-phone-action]')).backgroundColor"), actionStyle);
  await cdp.evaluate(gm, "document.querySelector('[role=dialog] button[aria-label=Close]').click()");
  await cdp.wait(phone, "!!document.querySelector('[data-character-card]')");
  assert.equal(await phaseOf(phone), "night");
  if (publicScreens && !hosted) {
    const port = lan.server.address().port;
    await lan.close();
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(port, "127.0.0.1", done));
    for (const [, page] of publicPages) {
      await cdp.call("Page.reload", {}, page);
      await cdp.wait(page, "document.querySelector('.phase-atmosphere')?.dataset.phase==='night'");
      await publicOnly(page);
    }
  }
  for (const [, page] of publicPages) {
    await cdp.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }, page);
    assert.equal(await cdp.evaluate(page, "getComputedStyle(document.querySelector('[data-phase-layer=night]')).transitionDuration"), "0s");
    await cdp.call("Emulation.setEmulatedMedia", { features: [{ name: "forced-colors", value: "active" }] }, page);
    assert.equal(await cdp.evaluate(page, "getComputedStyle(document.querySelector('.phase-atmosphere__sky')).display"), "none");
    await publicOnly(page);
  }
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log(`PASS ${hosted ? "hosted local" : "prepared offline LAN"}: live Night/Day/Tribunal, refresh, missed-event reconnect, ${process.argv.includes("--interactions-only") ? "interaction-only run" : "two character cards, EN/PT/FR at 320/390/768/1440px"}, opaque action, immediate hide and interrupted/completed 0.5s reveal.${publicScreens ? ` Shared Display/hidden screen public boundaries, GM palette, contrast, reduced motion and forced colours passed${process.argv.includes("--interactions-only") ? "" : ", including 1920px TV layouts"}${hosted ? "." : "; LAN restart passed."}` : ""}`);
} catch (error) {
  console.log("Browser diagnostics", errors, externalRequests.map(u => new URL(u).origin)); throw error;
} finally {
  await closeBrowser(cdp, browser); await lan?.close(); if (vite) await new Promise(done => vite.httpServer.close(done));
  if (environment && roomId) await environment.rest(`rooms?id=eq.${roomId}`, { method: "DELETE" });
  await removeBrowserRunDirectory(temporary, "wotct-phase-screens-");
}
