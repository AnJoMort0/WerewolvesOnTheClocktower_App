// Actual GM status/usage rendering and correction on the prepared offline app.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-gm-status-"));
const output = resolve(".build/verification/gm-status-layout");
const errors = [], externalRequests = [];
let base, lan, browser, cdp;
try {
  await mkdir(output, { recursive: true });
  lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
  await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${lan.server.address().port}`;
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "location.pathname.startsWith('/gm/') && !!document.querySelector('input[data-game-mode=beginner]')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const query = async body => {
    const response = await fetch(`${base}/api/lan/query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json());
    assert.equal(response.error, null); return response.data;
  };
  const roles = { Witch: "e02", Illusionist: "a06", Mother: "m07", Saviour: "v17", Cupid: "s01", Wolf: "m01", Target: "v02", Partner: "v01", Actor: "a04", Dog: "a02", Mime: "a03", Shepherd: "v30" };
  await query({ table: "players", operation: "insert", values: Object.keys(roles).map((name, seat_position) => ({ room_id: roomId, name, seat_position })) });
  const players = await query({ table: "players", filters: [["room_id", roomId]], order: "seat_position" });
  const id = name => players.find(p => p.name === name).id;
  const row = name => `document.querySelector('[data-roster-player="${id(name)}"]')`;
  const seat = name => `document.querySelector('[data-seated-player="${id(name)}"]')`;
  const read = readLanCheckpoint(roomId);
  const saved = () => cdp.evaluate(gm, `(${read}).then(r=>r.checkpoint.state)`);
  await cdp.click(gm, "Confirm & Assign Roles");
  await deliverFixtureRoles(cdp, gm, roomId, Object.fromEntries(players.map(p => [p.id, roles[p.name]])));
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1') && !document.querySelector('[aria-busy=true]')");
  const dismiss = async () => {
    await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 }, gm);
    for (let i = 0; i < 3; i++) {
      await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, gm);
      await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, gm);
      await delay(180);
    }
  };
  const action = async (name, actionId) => {
    await dismiss();
    await cdp.evaluate(gm, `${row(name)}.scrollIntoView({block:'center'}); ${row(name)}.querySelector('[data-status-trigger]').click()`);
    await cdp.contextAction(gm, actionId);
    await cdp.wait(gm, "!document.querySelector('[aria-busy=true]')");
  };
  await action("Target", `drag:role-s01:${id("Cupid")}`);
  await action("Partner", `drag:role-s01:${id("Cupid")}`);
  await dismiss();
  await cdp.click(gm, "End Night 1"); await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  await action("Wolf", `drag:role-a02:${id("Dog")}`);
  for (const [source, actionName] of [["Saviour", "role-v17"], ["Witch", "poison"], ["Illusionist", "illusion"], ["Mother", "role-m07"]]) {
    await action("Target", `drag:${actionName}:${id(source)}`);
  }
  await dismiss();
  const expected = ["cursed", "poison", "illusion", "immunity_full", "lover"];
  for (const representation of [row("Target"), seat("Target")]) {
    assert.deepEqual(await cdp.evaluate(gm, `[...${representation}.querySelectorAll('[data-status-icon]')].map(e=>e.dataset.statusIcon)`), expected);
  }
  // The Dog's copied disguise and the original have independent usage. Both surfaces track corrections.
  const box = (representation, index = 0) => `${representation}.querySelectorAll('[data-player-power-usage] [role=checkbox]')[${index}]`;
  await cdp.evaluate(gm, `${box(row("Wolf"))}.click()`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.bigBadWolfCharges===1)`);
  for (const representation of [row("Wolf"), seat("Wolf")]) assert.equal(await cdp.evaluate(gm, `${box(representation)}.getAttribute('aria-checked')`), "true");
  assert.equal(await cdp.evaluate(gm, `${box(row("Dog"))}.getAttribute('aria-checked')`), "false");
  const grant = (await saved()).sourceEffects.applications.find(a => a.source.playerId === id("Wolf") && a.effect === "immunity_full" && !a.reverted);
  assert.ok(grant);
  await action("Wolf", `revert:${grant.id}`);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.bigBadWolfCharges===0)`);
  for (const representation of [row("Wolf"), seat("Wolf")]) assert.equal(await cdp.evaluate(gm, `${box(representation)}.getAttribute('aria-checked')`), "false");
  await dismiss();
  // Real touch activation on the reserved left column must not open a contextual popover.
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false }, gm);
  await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 }, gm);
  const point = await cdp.evaluate(gm, `(()=>{const b=${box(row("Wolf"))};b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await cdp.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...point, id: 1, radiusX: 2, radiusY: 2, force: 1 }] }, gm);
  await cdp.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }, gm);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.bigBadWolfCharges===1)`);
  assert.equal(await cdp.evaluate(gm, "!!document.querySelector('[data-context-root]')"), false);
  await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: false }, gm);
  await cdp.evaluate(gm, `${box(row("Wolf"))}.focus()`);
  await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: " ", code: "Space", windowsVirtualKeyCode: 32 }, gm);
  await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: " ", code: "Space", windowsVirtualKeyCode: 32 }, gm);
  await cdp.wait(gm, `(${read}).then(r=>r.checkpoint.state.bigBadWolfCharges===0)`);
  const before = await saved();
  for (const language of ["en", "pt", "fr"]) {
    await query({ table: "rooms", operation: "update", filters: [["id", roomId]], values: { language } });
    await delay(200);
    for (const [width, height] of [[320, 740], [390, 844], [768, 1024], [844, 390], [1440, 1100]]) {
      await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, gm);
      await cdp.wait(gm, "document.documentElement.scrollWidth<=innerWidth");
      assert.deepEqual(await cdp.evaluate(gm, `([...document.querySelectorAll('.gm-roster-row')].flatMap(row=>{
        const usage=row.querySelector('[data-player-power-usage]').getBoundingClientRect();
        const next=row.lastElementChild.getBoundingClientRect();
        const icons=[...row.querySelectorAll('[data-status-icon]')];
        return usage.right>next.left+1 || icons.some(icon=>{const r=icon.getBoundingClientRect();return r.right>next.right+1||r.left<next.left-1;}) ? [row.dataset.rosterPlayer] : [];
      }))`), [], `usage/status overlap: ${language} ${width}`);
      if ([390, 1440].includes(width)) {
        await cdp.evaluate(gm, `${row("Target")}.scrollIntoView({block:'center'})`);
        await cdp.evaluate(gm, "document.fonts.ready"); await delay(350);
        const screenshot = await cdp.call("Page.captureScreenshot", { format: "png" }, gm);
        await writeFile(resolve(output, `${language}-${width}.png`), Buffer.from(screenshot.data, "base64"));
        await cdp.evaluate(gm, "document.querySelector('[data-player-circle]').scrollIntoView({block:'center'})");
        await delay(250);
        const circleScreenshot = await cdp.call("Page.captureScreenshot", { format: "png" }, gm);
        await writeFile(resolve(output, `${language}-${width}-circle.png`), Buffer.from(circleScreenshot.data, "base64"));
      }
    }
  }
  assert.deepEqual(await saved(), before, "layout/language changes must not mutate mechanics");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, `!!${row("Target")}?.querySelector('[data-status-icon=poison]')`);
  assert.deepEqual(await saved(), before, "refresh must retain current gameplay");
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log("PASS: simultaneous ordered statuses, separate usage, original/Dog charge ownership, contextual correction, real touch, EN/PT/FR 320–1440px, refresh, unchanged mechanics, offline requests.");
} finally {
  await closeBrowser(cdp, browser); if (lan) await lan.close();
  await removeBrowserRunDirectory(temporary, "wotct-gm-status-");
}
