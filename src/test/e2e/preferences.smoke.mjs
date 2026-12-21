import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { localHostedEnvironment, stopLocalHostedApp } from "./helpers/localSupabase.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-preferences-"));
const hosted = process.argv.includes("--hosted");
const output = resolve(".build/verification/preferences", hosted ? "hosted" : ".");
const errors = [], externalRequests = [];
let base, browser, cdp, lan, environment, vite;
async function lanRequest(path, body) {
  const result = await fetch(base + "/api/lan/" + path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }).then(response => response.json());
  assert.equal(result.error, null);
  return result.data;
}
const insert = values => hosted
  ? environment.rest("players", { method: "POST", body: JSON.stringify(values) })
  : lanRequest("query", { table: "players", operation: "insert", values });
try {
  await mkdir(output, { recursive: true });
  if (hosted) {
    environment = localHostedEnvironment(process.cwd(), 4194);
    base = environment.base;
    vite = await environment.start(resolve(temporary, "hosted"));
  } else {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = "http://127.0.0.1:" + lan.server.address().port;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, {
    base, errors, externalRequests, allowedOrigins: hosted ? [environment.api] : [],
  }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=normal]')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const roles = ["v01", "m01", "v02", "v03", "v05", "v07", "v08", "e02"];
  const values = roles.map((_, seat_position) => ({ room_id: roomId, seat_position, name: "Guest" + seat_position }));
  await insert(values);
  const read = (id = roomId) => hosted
    ? environment.rest("rpc/read_gm_checkpoint", { method: "POST", body: JSON.stringify({ p_room_id: id }) })
    : lanRequest("rpc", { name: "read_gm_checkpoint", args: { p_room_id: id } });
  const control = "document.querySelector('[data-preferred-roles]')";
  const choices = control + ".querySelectorAll('li')";
  async function exercise(page, name, width, height) {
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 }, page);
    await cdp.call("Page.bringToFront", {}, page);
    await cdp.wait(page, control + " !== null");
    await cdp.evaluate(page, "document.fonts.ready");
    await delay(500);
    await cdp.evaluate(page, control + ".scrollIntoView({block:'center',behavior:'instant'})");
    for (const id of ["v30", "a01", "v02"]) {
      // The responsive circle above the roster can grow after the first scroll.
      const trigger = control + ".querySelector('[role=combobox]')";
      // Measure on a later frame than the scroll. Scroll anchoring can still
      // change the coordinates before the next DevTools request.
      let point;
      for (let attempt = 0; attempt < 30 && !point; attempt++) {
        await cdp.evaluate(page, trigger + ".scrollIntoView({block:'center',behavior:'instant'})");
        await delay(120);
        point = await cdp.evaluate(page, `(() => {
          const button = ${trigger};
          const r = button.getBoundingClientRect();
          const x = r.x + r.width / 2, y = r.y + r.height / 2;
          return y > 0 && y < innerHeight && button.contains(document.elementFromPoint(x,y)) ? {x,y} : null;
        })()`);
      }
      assert.ok(point, "Preference picker must be in the viewport");
      if (width < 500) {
        await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: true }, page);
        await cdp.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] }, page);
        await cdp.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }, page);
      } else for (const type of ["mousePressed", "mouseReleased"]) {
        await cdp.call("Input.dispatchMouseEvent", { type, ...point, button: "left", clickCount: 1 }, page);
      }
      const option = role => `[...document.querySelectorAll('[role=option]')].find(o=>o.textContent.startsWith('${role}.'))`;
      await cdp.wait(page, "!!" + option(id), 10_000);
      for (const disabled of id === "a01" ? ["t01", "v30"] : ["t01"]) {
        assert.equal(await cdp.evaluate(page, option(disabled) + ".getAttribute('aria-disabled')"), "true");
      }
      await cdp.evaluate(page, option(id) + ".click()");
      await cdp.wait(page, "!document.querySelector('[role=option]')");
    }
    await cdp.wait(page, choices + ".length===3");
    await cdp.evaluate(page, control + ".scrollIntoView({block:'center',behavior:'instant'})");
    await cdp.wait(page, "document.documentElement.scrollWidth <= innerWidth");
    await writeFile(resolve(output, name + ".png"), Buffer.from((await cdp.call("Page.captureScreenshot", {}, page)).data, "base64"));
    await cdp.evaluate(page, choices + "[0].querySelector('button').click()");
    await cdp.wait(page, choices + ".length===2");
  }

  async function reloadGM(ready) {
    // The old document can still satisfy the assertion while navigation starts.
    await cdp.evaluate(gm, "window.beforeAssignmentReload = true");
    await cdp.call("Page.reload", {}, gm);
    for (let attempt = 0; ; attempt++) {
      try { return await cdp.wait(gm, "!window.beforeAssignmentReload && (" + ready + ")"); }
      catch (error) {
        if (attempt >= 5 || !/Inspected target navigated|context was destroyed|Cannot find context/.test(error.message)) throw error;
        await delay(100);
      }
    }
  }
  const toggles = "document.querySelectorAll('[data-beginner-player]')";
  const marked = "document.querySelector('[data-beginner-player][aria-label$=Guest0]')";
  await cdp.wait(gm, toggles + ".length===8");
  await cdp.evaluate(gm, marked + ".click()");
  await cdp.wait(gm, marked + "?.getAttribute('aria-pressed')==='true'");
  await reloadGM(marked + "?.getAttribute('aria-pressed')==='true'");
  await cdp.evaluate(gm, "document.querySelector('[data-game-mode=beginner]').click()");
  await cdp.wait(gm, toggles + ".length===0");
  await cdp.evaluate(gm, "document.querySelector('[data-game-mode=normal]').click()");
  await cdp.wait(gm, marked + "?.getAttribute('aria-pressed')==='true'");
  await exercise(gm, "lobby", 390, 844);
  await cdp.click(gm, "Confirm & Assign Roles");
  const row = marked + ".closest('.gm-roster-row')";
  await cdp.wait(gm, "!!" + marked + "?.closest('.gm-roster-row')");
  // The roster can render before the assignment transaction reaches storage.
  let deal;
  for (let attempt = 0; attempt < 100; attempt++) {
    deal = (await read()).checkpoint.state;
    if (deal.rolesAssigned) break;
    await delay(100);
  }
  assert.ok(deal.rolesAssigned);
  const assignments = Object.values(deal.roleAssignments);
  assert.equal(assignments.length, 8);
  assert.ok(assignments.includes("v02"));
  assert.ok(!assignments.includes("a01"), "Normal mode must exclude the preferred Drunkard");
  assert.equal(await cdp.evaluate(gm, row + ".innerText.includes('Outside the beginner list')"), false);
  await cdp.evaluate(gm, row + ".querySelector('[role=combobox]').click()");
  const fraud = "[...document.querySelectorAll('[role=option]')].find(o=>o.textContent.startsWith('v31.'))";
  await cdp.wait(gm, "!!" + fraud);
  await cdp.evaluate(gm, fraud + ".click()");
  await cdp.wait(gm, row + ".innerText.includes('Outside the beginner list')");
  const guest = deal.beginnerPlayerIds[0];
  for (let i = 0; i < 100 && (await read()).checkpoint.state.roleAssignments[guest] !== "v31"; i++) await delay(100);
  assert.equal((await read()).checkpoint.state.roleAssignments[guest], "v31");
  await cdp.evaluate(gm, "window.confirm=()=>false");
  await cdp.click(gm, "Reroll roster");
  assert.ok(await cdp.evaluate(gm, row + ".innerText.includes('v31.')"));
  for (let draw = 0; draw < 2; draw++) {
    await cdp.evaluate(gm, "window.confirm=()=>true");
    const before = await read();
    await cdp.click(gm, "Reroll roster");
    let next;
    for (let i = 0; i < 100; i++) {
      next = await read();
      if (next.revision > before.revision) break;
      await delay(100);
    }
    assert.ok(next.revision > before.revision);
    const state = next.checkpoint.state;
    assert.deepEqual(state.preferredRoles, ["a01", "v02"]);
    assert.ok(Object.values(state.roleAssignments).includes("v02"));
    assert.deepEqual(state.beginnerPlayerIds, deal.beginnerPlayerIds);
    assert.equal(Object.keys(state.roleAssignments).length, 8);
    assert.ok(!Object.values(state.roleAssignments).includes("a01"));
    const people = hosted ? await environment.rest("players?room_id=eq." + roomId)
      : await lanRequest("query", { table: "players", filters: [["room_id", roomId]] });
    assert.ok(people.length === 8 && people.every(p => !p.character));
    await reloadGM("!!" + marked + "?.closest('.gm-roster-row') && !" + row + ".innerText.includes('Outside the beginner list')");
  }
  await cdp.evaluate(gm, row + ".querySelector('[role=combobox]').click()");
  await cdp.wait(gm, "!!" + fraud);
  await cdp.evaluate(gm, fraud + ".click()");
  await cdp.wait(gm, row + ".innerText.includes('Outside the beginner list')");
  await cdp.evaluate(gm, marked + ".click()");
  await cdp.wait(gm, marked + ".getAttribute('aria-pressed')==='false'");
  await reloadGM(marked + "?.getAttribute('aria-pressed')==='false' && " + row + ".innerText.includes('v31.')");
  await cdp.click(gm, "Send Roles to Players");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1')");
  assert.equal(await cdp.evaluate(gm, "document.body.innerText.includes('Reroll roster')"), false);
  const late = { room_id: roomId, name: "Late", is_traveller: true, traveller_state: "assigning", traveller_role: "t02", traveller_alignment: "villager" };
  await insert(late);
  const traveller = "document.querySelector('[data-beginner-player][aria-label$=Late]')";
  await cdp.wait(gm, "!!" + traveller);
  await cdp.evaluate(gm, traveller + ".click()");
  await cdp.wait(gm, traveller + "?.getAttribute('aria-pressed')==='true'");
  const assigned = traveller + ".closest('section').querySelector('[role=combobox]').textContent";
  const replacement = await cdp.evaluate(gm, assigned);
  assert.match(replacement, /^t0[1346789]\./);
  await reloadGM(traveller + "?.getAttribute('aria-pressed')==='true'");
  assert.equal(await cdp.evaluate(gm, assigned), replacement);
  const readLate = async () => {
    const players = hosted ? await environment.rest("players?room_id=eq." + roomId)
      : await lanRequest("query", { table: "players", filters: [["room_id", roomId]] });
    return players.find(player => player.name === "Late");
  };
  const pending = await readLate();
  assert.equal(pending.traveller_role, "t02");
  assert.equal(pending.character, null);
  const saved = (await read()).checkpoint.state;
  assert.equal(saved.pendingTravellerRoles[pending.id], replacement.slice(0, 3));
  assert.ok(saved.beginnerPlayerIds.includes(pending.id));
  await cdp.evaluate(gm, "[..." + traveller + ".closest('section').querySelectorAll('button')].find(b=>b.textContent.trim()==='Confirm').click()");
  await cdp.wait(gm, "!" + traveller);
  const confirmed = await readLate();
  assert.equal(confirmed.traveller_role, replacement.slice(0, 3));
  assert.ok(confirmed.character.startsWith(confirmed.traveller_role));
  // The player update can arrive over Realtime before the confirming GM has
  // committed the assignment and released its checkpoint lock.
  for (let i = 0; i < 100 && (await read()).checkpoint.state.pendingTravellerRoles[pending.id]; i++) await delay(100);
  assert.equal((await read()).checkpoint.state.roleAssignments[pending.id], confirmed.traveller_role);
  await cdp.evaluate(gm, "window.confirm=()=>true;document.querySelectorAll('[data-gm-controls=room] button')[1].click()");
  await cdp.wait(gm, "!!document.querySelector('[data-game-mode=normal]') && " + traveller + "?.getAttribute('aria-pressed')==='true'");
  await reloadGM(traveller + "?.getAttribute('aria-pressed')==='true'");
  const freshId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  assert.notEqual(freshId, roomId);
  assert.equal((await read(freshId)).checkpoint.state.rolesAssigned, false);
  for (const [lang, width, height] of [["en", 1440, 900], ["fr", 320, 568], ["pt", 844, 390], ["fr", 768, 1024]]) {
    const page = await cdp.page(base + "/characters?lang=" + lang + "&mode=beginner");
    await exercise(page, lang, width, height);
    await cdp.evaluate(page, "document.querySelector('form button[type=submit]').click()");
    await cdp.wait(page, "document.querySelectorAll('article [role=combobox]').length===10");
    assert.equal(await cdp.evaluate(page, "[...document.querySelectorAll('article [role=combobox]')].some(e=>e.textContent.startsWith('a01.'))"), false);
    assert.equal(await cdp.evaluate(page, choices + ".length"), 2);
    assert.ok(await cdp.evaluate(page, "[...document.querySelectorAll('article [role=combobox]')].some(e=>e.textContent.startsWith('v02.'))"));
    const click = selector => cdp.evaluate(page, `document.querySelector(${JSON.stringify(selector)}).click()`);
    const capture = async (section, selector) => {
      await cdp.evaluate(page, `document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start',behavior:'instant'})`);
      await cdp.wait(page, "document.documentElement.scrollWidth<=innerWidth");
      await writeFile(resolve(output, lang + "-" + width + "-" + section + ".png"), Buffer.from((await cdp.call("Page.captureScreenshot", {}, page)).data, "base64"));
    };
    await click("article summary");
    await cdp.wait(page, "document.querySelector('article details[open] p').textContent.includes('/rulebook/')");
    await capture("deal", "#deal");
    // Exercise both copying paths without touching the operating system clipboard.
    await cdp.evaluate(page, "Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.plain=text},write:async items=>{window.rich=await (await items[0].getType('text/html')).text()}}});void 0");
    await click("article button:has(.lucide-copy)");
    await cdp.wait(page, "window.plain===document.querySelector('article details p').textContent");
    await click("article button:has(.lucide-images)");
    await cdp.wait(page, "window.rich?.includes('<img') && window.rich.includes('/rulebook/')");
    const editIndex = await cdp.evaluate(page, "[...document.querySelectorAll('article [role=combobox]')].findIndex(e=>!e.textContent.startsWith('v02.'))");
    const edited = `document.querySelectorAll('article [role=combobox]')[${editIndex}]`;
    await cdp.evaluate(page, edited + ".click()");
    await cdp.wait(page, "[...document.querySelectorAll('[role=option]')].some(o=>o.textContent.startsWith('v02.'))");
    await cdp.evaluate(page, "[...document.querySelectorAll('[role=option]')].find(o=>o.textContent.startsWith('v02.')).click()");
    await cdp.wait(page, edited + ".textContent.startsWith('v02.')");
    await cdp.evaluate(page, "window.confirm=()=>{window.cancelled=true;return false}");
    await click("form button[type=submit]");
    await cdp.wait(page, "window.cancelled && " + edited + ".textContent.startsWith('v02.')");
    await click("a[href='#night-script']");
    await cdp.wait(page, "location.hash==='#night-script'");
    for (let phase = 0; phase < 3; phase++) {
      await cdp.evaluate(page, `document.querySelectorAll('#night-script div button[aria-pressed]')[${phase}].click()`);
      await cdp.wait(page, `document.querySelectorAll('#night-script div button[aria-pressed]')[${phase}].getAttribute('aria-pressed')==='true'`);
      await cdp.wait(page, "!!document.querySelector('#night-script li [role=checkbox]')");
    }
    await click("#night-script li [role=checkbox]");
    await click("#night-script li button[aria-pressed]");
    await cdp.wait(page, "!!document.querySelector('#night-script li [aria-checked=true]')");
    await click("#night-script button:has(.lucide-rotate-ccw)");
    await cdp.wait(page, "!document.querySelector('#night-script li [aria-checked=true]') && !!document.querySelector('#night-script li [aria-pressed=true]')");
    await capture("script", "#night-script");
    await click("a[href='#deal']");
    await cdp.wait(page, "location.hash==='#deal'");
    await click("input[data-game-mode=advanced]");
    await cdp.wait(page, "!document.querySelector('article') && document.querySelector('input[data-game-mode=advanced]').checked");
    await click("form button[type=submit]");
    await cdp.wait(page, "document.querySelectorAll('article').length===10 && !document.querySelector('#night-script li [aria-pressed=true]')");
    await capture("new", "#deal");
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  console.log("PASS add, duplicate, remove and draw with unavailable preferences in GM and analog setup");
} finally {
  await closeBrowser(cdp, browser);
  await lan?.close();
  await stopLocalHostedApp(vite);
  await removeBrowserRunDirectory(temporary, "wotct-preferences-");
}
