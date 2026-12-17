// Actual GM status/usage rendering and correction on the prepared offline app.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import sharp from "sharp";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-gm-status-"));
const output = resolve(".build/verification/gm-effect-script-integration");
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
  const roles = { Witch: "e02", Illusionist: "a06", Mother: "m07", Saviour: "v17", Cupid: "s01", Wolf: "m01", Target: "v02", Partner: "v01", Actor: "a04", Dog: "a02", Mime: "a03", Shepherd: "v30", Hood: "v08b", Hunter: "v08", Advocate: "t04", Host: "v16", Soldier: "v09", Prophet: "v19", Ankou: "m04", Vintner: "v24" };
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
  await action("Hunter", `drag:role-a04:${id("Actor")}`);
  await dismiss();
  await cdp.click(gm, "End Night 1"); await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  await action("Wolf", `drag:role-a02:${id("Dog")}`);
  for (const [source, actionName] of [["Saviour", "role-v17"], ["Witch", "poison"], ["Illusionist", "illusion"], ["Mother", "role-m07"], ["Host", "role-v16"]]) {
    await action("Target", `drag:${actionName}:${id(source)}`);
  }
  await dismiss();
  await action("Target", `cupid-protect:immunity_cupid:${id("Cupid")}`);
  await action("Hood", `drag:role-t04:${id("Advocate")}`);
  await dismiss();
  const expected = ["cursed", "host", "poison", "illusion", "immunity_full", "immunity_cupid", "lover"];
  for (const representation of [row("Target"), seat("Target")]) {
    assert.deepEqual(await cdp.evaluate(gm, `[...${representation}.querySelectorAll('[data-status-icon]')].map(e=>e.dataset.statusIcon)`), expected);
    assert.equal(await cdp.evaluate(gm, `${representation}.querySelector('[data-effect-glow]').dataset.effectGlow`), "poison illusion blocker full");
    assert.equal(await cdp.evaluate(gm, `${representation}.querySelectorAll('[data-effect-glow] rect').length`), 4);
  }
  assert.equal(await cdp.evaluate(gm, `${row("Partner")}.querySelector('[data-effect-glow]').dataset.effectGlow`), "cupid");
  assert.equal(await cdp.evaluate(gm, `${row("Hood")}.querySelector('[data-effect-glow]').dataset.effectGlow`), "execution werewolf");
  assert.equal(await cdp.evaluate(gm, `${seat("Witch")}.querySelector('[data-effect-glow]')===null`), true, "alignment alone has no glow");
  // The fixture lacks an activity observer. Developer inspection must be reversible and local.
  const observation = "[data-status-icon=acted_tonight]";
  const showTools = "for(let n=0;n<7;n++) document.querySelector('button[aria-label=\"Narrator emblem\"]').click()";
  const toggle = "document.querySelector('[data-development-tools] [role=checkbox]')";
  assert.equal(await cdp.evaluate(gm, `!!document.querySelector('${observation}')`), false);
  const beforeInspection = await saved();
  const displayLog = () => cdp.evaluate(gm, `JSON.parse(localStorage.getItem('wotct_room_display_${roomId}')).liveLog?.playerEffects`);
  const ordinaryLog = await displayLog();
  await cdp.evaluate(gm, showTools);
  await cdp.wait(gm, "!!" + toggle);
  await cdp.evaluate(gm, toggle + ".click()");
  for (const representation of [row("Witch"), seat("Witch")]) {
    await cdp.wait(gm, `!!${representation}.querySelector('${observation}')`);
  }
  assert.deepEqual(await displayLog(), ordinaryLog);
  await cdp.evaluate(gm, "document.querySelector('[data-development-tools]').scrollIntoView({block:'start',behavior:'instant'})");
  await writeFile(resolve(output, "observations.png"), Buffer.from((await cdp.call("Page.captureScreenshot", {}, gm)).data, "base64"));
  await cdp.evaluate(gm, toggle + ".click()");
  await cdp.wait(gm, `!document.querySelector('${observation}')`);
  await cdp.evaluate(gm, toggle + ".click()");
  await cdp.wait(gm, `!!document.querySelector('${observation}')`);
  await cdp.evaluate(gm, "document.querySelector('[data-development-tools] > button:last-child').click()");
  await cdp.wait(gm, `!document.querySelector('[data-development-tools],${observation}')`);
  assert.deepEqual(await saved(), beforeInspection);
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
  await action("Target", "manual-kill:override");
  await dismiss();
  assert.equal((await saved()).playerStatuses[id("Target")], "dead-this-night");
  assert.equal(await cdp.evaluate(gm, `${seat("Target")}.querySelector('[data-effect-glow]').dataset.effectGlow`), "poison illusion blocker full");
  const before = await saved();
  for (const language of ["en", "pt", "fr"]) {
    await query({ table: "rooms", operation: "update", filters: [["id", roomId]], values: { language } });
    await delay(200);
    for (const [width, height] of [[320, 740], [390, 844], [768, 1024], [844, 390], [1440, 1100]]) {
      await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, gm);
      await cdp.wait(gm, "document.documentElement.scrollWidth<=innerWidth");
      assert.equal(await cdp.evaluate(gm, "getComputedStyle(document.querySelector('[data-script-poisoned]')).backgroundColor"), "rgb(37, 64, 33)");
      assert.equal(await cdp.evaluate(gm, "!!document.querySelector('[data-script-line] [data-effect-glow],.gm-roster-row.gm-script-poisoned,[data-player-circle].gm-script-poisoned')"), false);
      await delay(300);
      assert.deepEqual(await cdp.evaluate(gm, `(()=>{const nodes=[...document.querySelectorAll('[data-player-circle] [data-seated-player]')];return nodes.flatMap((node,i)=>{const a=node.getBoundingClientRect();return nodes.slice(i+1).filter(other=>{const b=other.getBoundingClientRect();return Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;}).map(other=>({first:node.textContent,second:other.textContent,a:{x:a.x,y:a.y,w:a.width,h:a.height},b:(()=>{const b=other.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height};})()}));});})()`), [], `circle conditions/labels overlap at ${width} ${language}`);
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
        if (language === "en") {
          // Verify actual painted segment colours, not only the SVG's declared paths.
          await cdp.evaluate(gm, `${seat("Target")}.scrollIntoView({block:'center',behavior:'instant'})`);
          await delay(350);
          const ring = await cdp.evaluate(gm, `(()=>{const svg=${seat("Target")}.querySelector('[data-effect-glow]');const r=svg.getBoundingClientRect();return {x:r.x-2,y:r.y-2,width:r.width+4,height:r.height+4,colors:[...svg.children].map(path=>getComputedStyle(path).color.match(/\\d+/g).map(Number))};})()`);
          const { colors, ...clip } = ring;
          const capture = await cdp.call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }, gm);
          const bytes = Buffer.from(capture.data, "base64");
          await writeFile(resolve(output, `segments-${width}.png`), bytes);
          const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
          for (const color of colors) {
            let pixels = 0;
            for (let y = Math.max(0, Math.floor(clip.y)); y < Math.min(info.height, Math.ceil(clip.y + clip.height)); y++) {
              for (let x = Math.max(0, Math.floor(clip.x)); x < Math.min(info.width, Math.ceil(clip.x + clip.width)); x++) {
                const offset = (y * info.width + x) * info.channels;
                if (color.every((channel, i) => Math.abs(data[offset + i] - channel) < 10)) pixels++;
              }
            }
            assert.ok(pixels > 12, `missing painted segment ${color} at ${width}: ${pixels} pixels`);
          }
        }
      }
    }
  }
  assert.deepEqual(await saved(), before, "layout/language changes must not mutate mechanics");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, `!!${row("Target")}?.querySelector('[data-status-icon=poison]')`);
  assert.deepEqual(await saved(), before, "refresh must retain current gameplay");
  await query({ table: "rooms", operation: "update", filters: [["id", roomId]], values: { language: "en" } });
  await cdp.wait(gm, "document.body.innerText.includes('End Night 2')");
  const glow = name => cdp.evaluate(gm, `${row(name)}.querySelector('[data-effect-glow]')?.dataset.effectGlow ?? null`);
  const waitState = expression => cdp.wait(gm, `(${read}).then(r=>${expression})`);
  // Correct the actual pending attack, then distinguish permanent death and legitimate return.
  const pending = (await saved()).gameplay.attacks.events.find(e => e.kind === "attack" && e.targetId === id("Target") && !e.reverted);
  await action("Target", `revert:${pending.id}`);
  await waitState(`r.checkpoint.state.playerStatuses[${JSON.stringify(id("Target"))}]==='alive'`);
  assert.equal(await glow("Target"), "poison illusion blocker full");
  await action("Target", "manual-permanent:override");
  await waitState(`r.checkpoint.state.permanentlyDead.includes(${JSON.stringify(id("Target"))})`);
  await cdp.wait(gm, `${row("Target")}.querySelector('[data-effect-glow]')===null`);
  assert.ok((await saved()).playerEffects[id("Target")].includes("cursed"), "suppressing a glow retains its effect");
  await action("Target", "manual-resurrect::manual");
  await waitState(`!r.checkpoint.state.permanentlyDead.includes(${JSON.stringify(id("Target"))})`);
  assert.ok((await glow("Target"))?.includes("blocker"));
  // Actual source-owned effects prepare retained power and original/copied dead-acting windows.
  await action("Hunter", `drag:role-v24:${id("Vintner")}`);
  await action("Hunter", `drag:role-v09:${id("Soldier")}`);
  await action("Hunter", `drag:poison:${id("Witch")}`);
  await action("Actor", `drag:illusion:${id("Illusionist")}`);
  await action("Target", "manual-kill:override");
  await action("Target", `drag:role-v19:${id("Prophet")}`);
  await action("Hunter", "manual-kill:override");
  await dismiss(); await cdp.click(gm, "End Night 2");
  await cdp.wait(gm, "document.body.innerText.includes('Start Tribunal')");
  assert.ok((await saved()).permanentlyDead.includes(id("Hunter")));
  assert.equal((await saved()).actorCopiedRole, "v08");
  assert.equal((await saved()).prophecyDeadAtNight[id("Target")], 2);
  assert.equal(await glow("Hunter"), null, "ordinary death has no daytime retaliation glow");
  assert.ok((await glow("Target"))?.includes("blocker"), "Prophet-retained dead power keeps its current conditions");
  await action("Actor", "manual-permanent::manual");
  assert.equal(await glow("Actor"), null);
  await dismiss(); await cdp.click(gm, "Start Tribunal");
  await action("Ankou", "execute");
  await waitState(`r.checkpoint.state.killSources[${JSON.stringify(id("Ankou"))}]==='executado'`);
  await dismiss(); await cdp.click(gm, "Next Night");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 3')");
  await cdp.wait(gm, `${row("Hunter")}.querySelector('[data-effect-glow]')?.dataset.effectGlow.includes('poison')`);
  await cdp.wait(gm, `${row("Actor")}.querySelector('[data-effect-glow]')?.dataset.effectGlow.includes('illusion')`);
  assert.equal(await glow("Ankou"), null, "a dead Ghost voter is not a night actor");
  assert.ok(Object.values((await saved()).poisonTargetsBySource).includes(id("Hunter")), "Witch poison survives the Vintner's established night-boundary expiry");
  assert.equal(await cdp.evaluate(gm, `${seat("Actor")}.querySelector('[data-effect-glow]').closest('.grayscale')===null`), true);
  for (const [width, height] of [[390, 844], [1440, 1100]]) {
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, gm);
    await cdp.evaluate(gm, `${row("Hunter")}.scrollIntoView({block:'center',behavior:'instant'})`); await delay(350);
    const capture = await cdp.call("Page.captureScreenshot", { format: "png" }, gm);
    await writeFile(resolve(output, `night3-dead-actors-${width}.png`), Buffer.from(capture.data, "base64"));
  }
  const display = await cdp.page(`${base}/display/${roomId}`, gm);
  const phone = await cdp.page(`${base}/play/${id("Hunter")}`);
  for (const publicView of [display, phone]) {
    assert.equal(await cdp.evaluate(publicView, "!!document.querySelector('[data-effect-glow],.gm-script-poisoned')"), false);
  }
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, `${row("Actor")}?.querySelector('[data-effect-glow]')?.dataset.effectGlow.includes('illusion')`);
  await dismiss(); await cdp.click(gm, "End Night 3");
  await cdp.wait(gm, "document.body.innerText.includes('Start Tribunal')");
  assert.equal(await glow("Target"), null, "the Prophet window expires at the actual day boundary");
  assert.ok((await saved()).playerEffects[id("Target")].includes("cursed"));
  await action("Target", "manual-resurrect::manual");
  await waitState(`!r.checkpoint.state.permanentlyDead.includes(${JSON.stringify(id("Target"))})`);
  assert.ok((await glow("Target"))?.includes("blocker"), "legitimate return restores the current effect presentation");
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log("PASS: ordered statuses, painted glow segments, EN/PT/FR 320–1440px, poison script tint, usage/correction, pending/permanent death, original Hunter/Soldier and copied Actor actions, Prophet retention/expiry, execution, resurrection, refresh, GM-only presentation, unchanged layout mechanics and offline requests.");
} finally {
  await closeBrowser(cdp, browser); if (lan) await lan.close();
  await removeBrowserRunDirectory(temporary, "wotct-gm-status-");
}
