// Built UI geometry and real touch seating, using disposable LAN data only.
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-responsive-"));
const errors = [], externalRequests = [];
let base, lan, browser, cdp;
try {
  lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
  await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${lan.server.address().port}`;
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','default')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "location.pathname.startsWith('/gm/') && !!document.querySelector('input[data-game-mode=beginner]')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const query = async body => {
    const result = await fetch(`${base}/api/lan/query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json());
    assert.equal(result.error, null);
    return result.data;
  };
  for (let press = 0; press < 7; press++) await cdp.evaluate(gm, "document.querySelector('button[aria-label=\"Narrator emblem\"]').click()");
  await cdp.click(gm, "+8 Test Players");
  await cdp.wait(gm, "document.body.innerText.includes('8 players in the room')");
  const sizes = [[320,740], [390,844], [768,1024], [844,390], [1440,1000]];
  async function checkLayouts(stage) {
    for (const [width, height] of sizes) {
      await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, gm);
      await delay(150);
      // Responsive circle springs can still be crossing the old viewport boundary.
      await cdp.wait(gm, "document.documentElement.scrollWidth <= innerWidth");
      assert.ok(await cdp.evaluate(gm, "document.documentElement.scrollWidth <= innerWidth"), `${stage}: page overflow at ${width}`);
      assert.deepEqual(await cdp.evaluate(gm, `([...document.querySelectorAll('.gm-layout button,.gm-layout [role=combobox]')].filter(e=>{
        const r=e.getBoundingClientRect();return r.width && (r.left < -1 || r.right > innerWidth+1);
      }).map(e=>e.getAttribute('aria-label')||e.textContent))`), [], `${stage}: offscreen controls at ${width}`);
      assert.deepEqual(await cdp.evaluate(gm, `[...document.querySelectorAll('.gm-layout button,.gm-layout [role=combobox]')]
        .filter(e => e.clientWidth && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2))
        .map(e => e.getAttribute('aria-label') || e.textContent)`), [], `${stage}: clipped controls at ${width}`);
      if (stage === "gameplay") {
        assert.ok(await cdp.evaluate(gm, `([...document.querySelectorAll('[data-script-line]')].every(line=>{
          const controls=line.firstElementChild.getBoundingClientRect(),text=line.lastElementChild.getBoundingClientRect();
          return controls.right<=text.left+1 || text.right<=controls.left+1 || controls.bottom<=text.top+1;
        }))`), `script actions overlap prose at ${width}`);
      }
    }
  }
  async function checkTranslations(stage) {
    for (const [language, label] of Object.entries({ pt: "Emblema do Narrador", fr: "Emblème du Narrateur", en: "Narrator emblem" })) {
      await query({table:"rooms",operation:"update",filters:[["id",roomId]],values:{language}});
      await cdp.wait(gm, `!!document.querySelector('button[aria-label="${label}"]')`);
      await checkLayouts(stage);
    }
  }
  await checkTranslations("8-player lobby");
  // A legal unbroken name used to push the remove control beyond a phone edge.
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 320, height: 740, deviceScaleFactor: 1, mobile: true }, gm);
  const longName = "W".repeat(20);
  await cdp.evaluate(gm, `(() => {
    const input = document.querySelector('input[placeholder="Player name…"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '${longName}');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.form.requestSubmit();
  })()`);
  await cdp.wait(gm, `document.body.innerText.includes('${longName}')`);
  await delay(500);
  assert.equal(await cdp.evaluate(gm, "document.documentElement.scrollWidth<=innerWidth"), true, "long name overflow");
  const bounds = await cdp.evaluate(gm, `(() => {
    const source = [...document.querySelectorAll('[draggable=true]')].find(e => e.textContent.includes('${longName}'));
    const toggle = source.parentElement.querySelector('[data-beginner-player]').getBoundingClientRect();
    const remove = source.parentElement.querySelector('button[aria-label="Remove ${longName}"]').getBoundingClientRect();
    return { right: remove.right, separated: source.getBoundingClientRect().right <= toggle.left && toggle.right <= remove.left, nameWidth: source.scrollWidth, available: source.clientWidth };
  })()`);
  assert.ok(bounds.separated && bounds.right <= 320 && bounds.nameWidth <= bounds.available, JSON.stringify(bounds));
  const flag = `document.querySelector('[data-beginner-player][aria-label$="${longName}"]')`;
  await cdp.evaluate(gm, flag + ".click()");
  await cdp.wait(gm, flag + "?.getAttribute('aria-pressed')==='true'");
  const quickSeat = `document.querySelector('button[draggable=true][aria-label$="${longName}"]')`;
  await cdp.call("Page.bringToFront", {}, gm);
  await cdp.evaluate(gm, quickSeat + ".focus()");
  assert.ok(await cdp.evaluate(gm, "document.activeElement===" + quickSeat));
  for (const type of ["keyDown", "keyUp"]) await cdp.call("Input.dispatchKeyEvent", {
    type, key: " ", code: "Space", windowsVirtualKeyCode: 32,
  }, gm);
  const guest = (await query({table:"players",filters:[["room_id",roomId]]})).find(p=>p.name===longName);
  const seated = `document.querySelector('[data-seated-player="${guest.id}"]')`;
  await cdp.wait(gm, seated + "?.dataset.seatPosition==='8'");
  await cdp.wait(gm, flag + "?.getAttribute('aria-pressed')==='true'");
  await cdp.evaluate(gm, seated + ".querySelector('button').click()");
  const remove = `document.querySelector('button[aria-label="Remove ${longName}"]')`;
  await cdp.wait(gm, "!!" + remove);
  await cdp.evaluate(gm, remove + ".click()");
  await cdp.wait(gm, "!" + remove);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false }, gm);
  // Verify double-tap quick seating with actual touch events; single tap is inert.
  await query({table:"players",operation:"insert",values:{room_id:roomId,name:"Touch player",seat_position:null}});
  await cdp.wait(gm, "document.body.innerText.includes('Touch player')");
  await cdp.call("Emulation.setTouchEmulationEnabled", { enabled:true,maxTouchPoints:1 }, gm);
  const point = await cdp.evaluate(gm, `(()=>{const e=[...document.querySelectorAll('[draggable=true]')].find(e=>e.textContent.includes('Touch player'));e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+30,y:r.y+10};})()`);
  async function tap() {
    await cdp.call("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[{...point,id:1,radiusX:2,radiusY:2,force:1}]},gm);
    await cdp.call("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]},gm);
  }
  const player = async () => (await query({table:"players",filters:[["room_id",roomId]]})).find(p=>p.name==="Touch player");
  await tap(); await delay(600); assert.equal((await player()).seat_position,null);
  await tap(); await delay(70); await tap(); await delay(400);
  assert.equal((await player()).seat_position,8);
  for(let seat=9;seat<24;seat++) await query({table:"players",operation:"insert",values:{room_id:roomId,name:`Player ${seat+1}`,seat_position:seat}});
  await cdp.wait(gm,"document.body.innerText.includes('24 players in the room')");
  await checkLayouts("24-player lobby");
  const dragged = (await query({table:"players",filters:[["room_id",roomId]]})).find(p=>p.seat_position===0);
  const source = await cdp.evaluate(gm, `(()=>{const r=document.querySelector('[data-seat-position="0"] [draggable=true]').getBoundingClientRect();return {x:r.x+24,y:r.y+20};})()`);
  const touch = (type,point) => cdp.call("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{...point,id:1,radiusX:2,radiusY:2,force:1}]},gm);
  assert.equal(await cdp.evaluate(gm, "document.querySelector('[data-seat-insertion]') === null"), true);
  await touch("touchStart",source);await delay(350);
  await touch("touchMove",{x:source.x-20,y:source.y-20});
  await cdp.wait(gm, "!!document.querySelector('[data-seat-insertion=\"2\"]')");
  const target = await cdp.evaluate(gm, `(()=>{const r=document.querySelector('[data-seat-insertion="2"]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await touch("touchMove",target);await delay(250);await touch("touchEnd",target);await delay(400);
  assert.equal((await query({table:"players",filters:[["id",dragged.id]]}))[0].seat_position,2,"real touch rearrangement");
  await cdp.click(gm,"Confirm & Assign Roles"); await cdp.click(gm,"Send Roles to Players");
  await cdp.wait(gm,"document.body.innerText.includes('End Night 1')");
  await checkTranslations("gameplay");
  assert.deepEqual(errors,[]); assert.deepEqual(externalRequests,[]);
  console.log("PASS: 320–1440px, 8/24 seats, EN/PT/FR, controls, script layout and single/double touch seating.");
} finally {
  await closeBrowser(cdp,browser);
  if(lan) await lan.close();
  await removeBrowserRunDirectory(temporary,"wotct-responsive-");
}
