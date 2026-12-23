// Focused rendered seating contract. Disposable offline storage; no cloud requests.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-seating-"));
const captures = resolve(".build/verification/seating-improvements");
const errors = [], externalRequests = [];
let base, lan, browser, cdp;
try {
  await mkdir(captures, { recursive: true });
  lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
  await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${lan.server.address().port}`;
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','default')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=normal]')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const query = async body => {
    const result = await fetch(`${base}/api/lan/query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json());
    assert.equal(result.error, null);
    return result.data;
  };
  const roster = () => query({ table: "players", filters: [["room_id", roomId]] });
  const display = await cdp.page(`${base}/display/${roomId}`, gm);
  const dimensions = [[320, 740], [390, 844], [768, 1024], [844, 390], [1440, 1100]];
  const size = (page, width, height) => cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, page);
  const screenshot = async (page, name) => {
    const hidden = await cdp.evaluate(page, "!!document.querySelector('[data-hidden-player-circle]')");
    await geometry(page, hidden ? "[data-hidden-player-circle]" : "[data-player-circle]",
      hidden ? "[data-public-player]" : "[data-seat-position]");
    const { data } = await cdp.call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }, page);
    await writeFile(resolve(captures, `${name}.png`), Buffer.from(data, "base64"));
  };
  async function geometry(page, selector = "[data-player-circle]", item = "[data-seat-position]") {
    await cdp.call("Page.bringToFront", {}, page);
    await cdp.wait(page, `!!document.querySelector(${JSON.stringify(selector)})`);
    await cdp.wait(page, "document.documentElement.scrollWidth <= innerWidth");
    await delay(250);
    await cdp.wait(page, `document.querySelector(${JSON.stringify(selector)}).getAnimations({subtree:true}).every(a=>a.playState !== 'running')`);
    const state = await cdp.evaluate(page, `(() => {
      const circle = document.querySelector(${JSON.stringify(selector)}), r = circle.getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth > innerWidth,
        width: innerWidth, centre: r.x+r.width/2, bottom: r.y+r.height/2,
        seats: [...circle.querySelectorAll(${JSON.stringify(item)})].map(e=>{
          const b=e.getBoundingClientRect();return {seat:Number(e.dataset.seatPosition),x:b.x+b.width/2,y:b.y+b.height/2,left:b.left,right:b.right};
        }), labels: [...circle.querySelectorAll('[data-public-player] > span, [data-display-name]')].map(e=>{
          const b=e.getBoundingClientRect();return {name:e.textContent,left:b.left,right:b.right,top:b.top,bottom:b.bottom};
        }) };
    })()`);
    assert.equal(state.overflow, false, `page overflow: ${JSON.stringify(state)}`);
    const first = state.seats.find(s => s.seat === 0);
    assert.ok(first && Math.abs(first.x - state.centre) < 1 && first.y > state.bottom, `seat 1 nearest Narrator: ${JSON.stringify(state)}`);
    const second = state.seats.find(s => s.seat === 1);
    assert.ok(!second || second.x < first.x, "seat 2 towards displayed left");
    for (const seat of state.seats) assert.ok(seat.left >= -1 && seat.right <= state.width + 1, `seat outside viewport: ${JSON.stringify(seat)}`);
    state.labels.forEach((label, index) => state.labels.slice(index + 1).forEach(other => {
      assert.ok(label.right <= other.left || other.right <= label.left || label.bottom <= other.top || other.bottom <= label.top,
        `public circle names overlap: ${label.name}, ${other.name}`);
    }));
    assert.equal(await cdp.evaluate(page, "document.querySelector('[data-seat-insertion]') === null"), true, "idle insertion markers");
    return state;
  }
  async function layouts(pages, label) {
    // Reuse the verified layout matrix when diagnosing an interaction failure.
    if (process.argv.includes("--interactions-only")) return;
    if (process.argv.includes("--gameplay-layouts") && !pages.some(([, selector]) => selector === "[data-hidden-player-circle]")) return;
    for (const language of ["en", "pt", "fr"]) {
      await query({ table: "rooms", operation: "update", filters: [["id", roomId]], values: { language } });
      await delay(100);
      for (const [width, height] of dimensions) {
        for (const [page, selector, item] of pages) {
          await size(page, width, height);
          await geometry(page, selector, item);
        }
      }
    }
    console.log(`PASS layouts: ${label}, all consumers, EN/PT-PT/FR, 320–1440px and landscape`);
  }
  const seed = async (count, sparse = false) => {
    await query({ table: "players", operation: "delete", filters: [["room_id", roomId]] });
    await query({ table: "players", operation: "insert", values: Array.from({ length: count }, (_, index) => ({
      room_id: roomId, name: `Player ${index + 1}`, seat_position: sparse && ![0, 1, 3, 6].includes(index) ? null : index,
    })) });
    await cdp.wait(gm, `document.querySelectorAll('[data-player-circle] [data-seat-position]').length === ${count}`);
    await cdp.wait(display, `document.querySelectorAll('[data-player-circle] [data-seat-position]').length === ${count}`);
  };
  await seed(7, true);
  await layouts([[gm], [display]], "7 seats, sparse");
  await size(gm, 1440, 1100);
  await cdp.call("Page.bringToFront", {}, gm);
  await screenshot(gm, "sparse-waiting-room");
  const unseated = (await roster()).find(p => p.seat_position === null);
  const point = await cdp.evaluate(gm, `(() => {const e=[...document.querySelectorAll('[draggable=true]')].find(e=>e.textContent.includes(${JSON.stringify(unseated.name)}));e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+20,y:r.y+15}})()`);
  const mouse = (type, p, clickCount = 1, buttons = 0) => cdp.call("Input.dispatchMouseEvent", { type, ...p, button: type === "mouseMoved" ? "none" : "left", buttons, clickCount }, gm);
  const click = async count => { await mouse("mousePressed", point, count, 1); await mouse("mouseReleased", point, count); };
  await click(1); await delay(450);
  assert.equal((await roster()).find(p => p.id === unseated.id).seat_position, null, "single click must not seat");
  await click(1); await delay(70); await click(2);
  await cdp.wait(gm, `document.querySelector('[data-seated-player="${unseated.id}"]')?.dataset.seatPosition === '2'`);
  assert.equal((await roster()).find(p => p.id === unseated.id).seat_position, 2, "double click fills earliest vacancy");

  for (const count of [7, 8, 24, 25]) {
    await seed(count);
    await layouts([[gm], [display]], `${count} full seats`);
  }
  await seed(8);
  await query({ table: "rooms", operation: "update", filters: [["id", roomId]], values: { language: "en" } });
  await size(gm, 1440, 1100); await delay(300);
  await cdp.call("Page.bringToFront", {}, gm);
  await geometry(gm);
  const before = (await roster()).sort((a, b) => a.seat_position - b.seat_position);
  await cdp.evaluate(gm, `window.retainedSeat=document.querySelector('[data-seated-player="${before[0].id}"]');window.seatingAnimations=[];window.seatingFrames=[];
    const animate=Element.prototype.animate;Element.prototype.animate=function(frames,options){
      const animation=animate.call(this,frames,options);if(this.matches('[data-seated-player]')){
        window.seatingAnimations.push({frames,options});requestAnimationFrame(()=>window.seatingFrames.push(getComputedStyle(this).translate));
      }return animation;}`);
  const source = await cdp.evaluate(gm, `(() => {const e=document.querySelector('[data-seat-position="0"] [draggable=true]');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+20}})()`);
  await mouse("mouseMoved", source);
  await mouse("mousePressed", source, 1, 1);
  await mouse("mouseMoved", { x: source.x - 25, y: source.y - 25 }, 1, 1);
  await cdp.wait(gm, "!!document.querySelector('[data-seat-insertion=\"2\"]')");
  assert.equal(await cdp.evaluate(gm, "window.retainedSeat.getAnimations().length"), 0, "drag targets must not animate");
  const target = await cdp.evaluate(gm, "(()=>{const r=document.querySelector('[data-seat-insertion=\"2\"]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await mouse("mouseMoved", target, 1, 1); await delay(80); await mouse("mouseReleased", target);
  await cdp.wait(gm, `document.querySelector('[data-seated-player="${before[0].id}"]')?.dataset.seatPosition === '2'`);
  await delay(250);
  assert.equal(await cdp.evaluate(gm, `window.retainedSeat === document.querySelector('[data-seated-player="${before[0].id}"]')`), true);
  assert.ok(await cdp.evaluate(gm, "window.seatingAnimations.some(a=>a.options.duration===200) && window.seatingFrames.some(t=>t!=='0px 0px' && t!=='none')"), `rearrangement must visibly animate: ${JSON.stringify(await cdp.evaluate(gm, "({animations:window.seatingAnimations,frames:window.seatingFrames})"))}`);
  assert.equal(await cdp.evaluate(gm, "window.seatingAnimations.every(a=>!/NaN|Infinity/.test(JSON.stringify(a.frames)))"), true,
    "Responsive calc() coordinates must resolve to finite seating keyframes");
  assert.deepEqual((await roster()).sort((a, b) => a.seat_position - b.seat_position).map(p => p.id),
    [before[1], before[2], before[0], ...before.slice(3)].map(p => p.id), "authoritative order after pointer insertion");
  await cdp.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }, gm);
  const animationCount = await cdp.evaluate(gm, "window.seatingAnimations.length");
  await size(gm, 390, 844); await geometry(gm);
  assert.equal(await cdp.evaluate(gm, "window.seatingAnimations.length"), animationCount, "reduced motion skips movement");
  await cdp.call("Emulation.setEmulatedMedia", { features: [] }, gm);
  await size(gm, 1440, 1100); await geometry(gm);
  console.log("PASS actual mouse: single/double quick seating, earliest vacancy, drag insertion, retained identity, movement and reduced motion");

  await size(gm, 390, 844); await geometry(gm);
  await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 }, gm);
  const touchSourcePlayer = (await roster()).find(p => p.seat_position === 7);
  const touchSource = await cdp.evaluate(gm, `(() => {const e=document.querySelector('[data-seat-position="7"] [draggable=true]');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+20}})()`);
  const touch = (type, p) => cdp.call("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ ...p, id: 1, radiusX: 2, radiusY: 2, force: 1 }] }, gm);
  await touch("touchStart", touchSource); await delay(350);
  await touch("touchMove", { x: touchSource.x - 20, y: touchSource.y - 20 });
  await cdp.wait(gm, "!!document.querySelector('[data-seat-insertion=\"0\"]')");
  const touchTarget = await cdp.evaluate(gm, "(()=>{const r=document.querySelector('[data-seat-insertion=\"0\"]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await touch("touchMove", touchTarget); await delay(250); await touch("touchEnd", touchTarget);
  await cdp.wait(gm, `document.querySelector('[data-seated-player="${touchSourcePlayer.id}"]')?.dataset.seatPosition === '1'`);
  assert.equal((await roster()).find(p => p.id === touchSourcePlayer.id).seat_position, 1, "precise insertion on a narrow phone ellipse");
  console.log("PASS actual touch: precise 390px waiting-room insertion");

  await cdp.click(gm, "Confirm & Assign Roles"); await cdp.click(gm, "Send Roles to Players");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1')");
  const seated = (await roster()).find(p => p.seat_position === 0);
  const phone = await cdp.page(`${base}/play/${seated.id}`);
  await cdp.evaluate(phone, `localStorage.setItem('wotct_hidden_${seated.id}','1');localStorage.setItem('preferred_skin_pack','default')`);
  await cdp.call("Page.reload", {}, phone);
  await cdp.wait(phone, "!!document.querySelector('[data-hidden-player-circle]')");
  const consumers = [[gm], [display], [phone, "[data-hidden-player-circle]", "[data-public-player]"]];
  await layouts(consumers, "8-player gameplay");
  // Use a configured, acknowledged Traveller fixture; placement uses the actual touch source and GM operation.
  const [traveller] = await query({ table: "players", operation: "insert", values: { room_id: roomId, name: "Late Traveller",
    is_traveller: true, traveller_state: "ready", traveller_role: "t01", traveller_alignment: "villager", character: "t01", seat_position: null } });
  await query({ table: "rooms", operation: "update", filters: [["id", roomId]], values: { language: "en" } });
  await size(gm, 1440, 1100);
  await cdp.call("Page.bringToFront", {}, gm);
  await cdp.wait(gm, "!!document.querySelector('[draggable=true][title^=\"Late Traveller\"]')");
  assert.equal(await cdp.evaluate(gm, "document.querySelector('[data-seat-insertion]') === null"), true, "Traveller must not expose idle markers");
  await cdp.evaluate(gm, "window.seatingAnimations=[];window.seatingFrames=[]");
  await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 }, gm);
  const travellerPoint = await cdp.evaluate(gm, `(() => {const e=document.querySelector('[draggable=true][title^="Late Traveller"]');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await touch("touchStart", travellerPoint); await delay(350);
  await touch("touchMove", { x: travellerPoint.x - 25, y: travellerPoint.y - 25 });
  await cdp.wait(gm, "!!document.querySelector('[data-seat-insertion=\"2\"]')");
  const gap = await cdp.evaluate(gm, "(()=>{const e=document.querySelector('[data-seat-insertion=\"2\"]');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await touch("touchMove", gap); await delay(250); await touch("touchEnd", gap);
  await cdp.wait(gm, `document.querySelector('[data-seated-player="${traveller.id}"]')?.dataset.seatPosition === '3'`);
  await cdp.wait(phone, `!!document.querySelector('[data-public-player="${traveller.id}"]')`);
  await delay(300);
  assert.equal((await roster()).find(p => p.id === traveller.id).traveller_state, "placed");
  assert.ok(await cdp.evaluate(gm, "window.seatingAnimations.some(a=>a.options.duration===200) && window.seatingFrames.some(t=>t!=='0px 0px' && t!=='none')"), "Traveller uses rearrangement feedback");
  await cdp.wait(phone, "document.querySelector('[data-chronicle] li')?.textContent.includes('Late Traveller')");
  await layouts(consumers, "9-player gameplay after real touch Traveller insertion");
  await size(phone, 390, 844); await screenshot(phone, "hidden-phone-traveller");
  await size(display, 390, 844); await screenshot(display, "shared-display-phone");
  await size(display, 1920, 1080); await screenshot(display, "shared-display-tv");
  assert.ok(await cdp.evaluate(display, "parseFloat(getComputedStyle(document.querySelector('[data-display-name]')).fontSize)>=20"));
  await size(gm, 1440, 1100); await screenshot(gm, "gameplay-traveller");
  // Render-only sparse and larger gameplay fixtures retain the current phone session.
  const temporarilyUnseated = (await roster()).find(p => p.seat_position === 4);
  await query({ table: "players", operation: "update", filters: [["id", temporarilyUnseated.id]], values: { seat_position: null } });
  await layouts(consumers, "9 numbered gameplay seats with an empty seat");
  await query({ table: "players", operation: "update", filters: [["id", temporarilyUnseated.id]], values: { seat_position: 4 } });
  await query({ table: "players", operation: "insert", values: Array.from({ length: 15 }, (_, i) => ({
    room_id: roomId, name: `Large room ${i + 10}`, seat_position: i + 9, character: "v01",
  })) });
  await cdp.wait(phone, "document.querySelectorAll('[data-public-player]').length === 24");
  await layouts(consumers, "24-player gameplay");
  await query({ table: "players", operation: "insert", values: { room_id: roomId, name: "Large room 25", seat_position: 24, character: "v01" } });
  await cdp.wait(phone, "document.querySelectorAll('[data-public-player]').length === 25");
  await layouts(consumers, "25-player gameplay");
  await size(phone, 390, 844); await screenshot(phone, "hidden-phone-25-players");
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log("PASS: waiting room, GM gameplay, Shared Display, hidden phone; unchanged seat identities, real pointer/touch seating and Traveller movement; zero external requests");
} finally {
  await closeBrowser(cdp, browser);
  await lan?.close();
  await removeBrowserRunDirectory(temporary, "wotct-seating-");
}
