import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, readLanCheckpoint, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-preferences-"));
const output = resolve(".build/verification/preferences");
const errors = [], externalRequests = [];
let base, browser, cdp;
const lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
try {
  await mkdir(output, { recursive: true });
  await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${lan.server.address().port}`;
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=normal]')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const roles = ["v01", "m01", "v02", "v03", "v05", "v07", "v08", "e02"];
  const values = roles.map((_, seat_position) => ({ room_id: roomId, seat_position, name: "Guest" + seat_position }));
  const { error } = await fetch(base + "/api/lan/query", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ table: "players", operation: "insert", values }),
  }).then(r => r.json());
  assert.equal(error, null);
  const control = "document.querySelector('[data-preferred-roles]')";
  const choices = control + ".querySelectorAll('li')";
  async function exercise(page, name, width, height) {
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 }, page);
    await cdp.call("Page.bringToFront", {}, page);
    await cdp.wait(page, control + " !== null");
    await cdp.evaluate(page, "document.fonts.ready");
    await cdp.evaluate(page, control + ".scrollIntoView({block:'center',behavior:'instant'})");
    for (const id of ["v30", "a01"]) {
      await cdp.evaluate(page, control + ".querySelector('[role=combobox]').click()");
      const option = role => `[...document.querySelectorAll('[role=option]')].find(o=>o.textContent.startsWith('${role}.'))`;
      await cdp.wait(page, "!!" + option(id));
      for (const disabled of id === "a01" ? ["t01", "v30"] : ["t01"]) {
        assert.equal(await cdp.evaluate(page, option(disabled) + ".getAttribute('aria-disabled')"), "true");
      }
      await cdp.evaluate(page, option(id) + ".click()");
      await cdp.wait(page, "!document.querySelector('[role=option]')");
    }
    await cdp.wait(page, choices + ".length===2");
    await cdp.evaluate(page, control + ".scrollIntoView({block:'center',behavior:'instant'})");
    await cdp.wait(page, "document.documentElement.scrollWidth <= innerWidth");
    await writeFile(resolve(output, name + ".png"), Buffer.from((await cdp.call("Page.captureScreenshot", {}, page)).data, "base64"));
    await cdp.evaluate(page, choices + "[0].querySelector('button').click()");
    await cdp.wait(page, choices + ".length===1");
  }

  const toggles = "document.querySelectorAll('[data-beginner-player]')";
  const marked = "document.querySelector('[data-beginner-player][aria-label$=Guest0]')";
  await cdp.wait(gm, toggles + ".length===8");
  await cdp.evaluate(gm, marked + ".click()");
  await cdp.wait(gm, marked + "?.getAttribute('aria-pressed')==='true'");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, marked + "?.getAttribute('aria-pressed')==='true'");
  await cdp.evaluate(gm, "document.querySelector('[data-game-mode=beginner]').click()");
  await cdp.wait(gm, toggles + ".length===0");
  await cdp.evaluate(gm, "document.querySelector('[data-game-mode=normal]').click()");
  await cdp.wait(gm, marked + "?.getAttribute('aria-pressed')==='true'");
  await exercise(gm, "lobby", 390, 844);
  await cdp.click(gm, "Confirm & Assign Roles");
  const read = readLanCheckpoint(roomId);
  await cdp.wait(gm, `(${read}).then(r=>r?.checkpoint?.state.rolesAssigned)`);
  const assignments = await cdp.evaluate(gm, `(${read}).then(r=>Object.values(r.checkpoint.state.roleAssignments))`);
  assert.equal(assignments.length, 8);
  assert.ok(!assignments.includes("a01"), "Normal mode must exclude the preferred Drunkard");
  const row = marked + ".closest('.gm-roster-row')";
  await cdp.wait(gm, "!!" + marked + "?.closest('.gm-roster-row')");
  await cdp.evaluate(gm, row + ".querySelector('[role=combobox]').click()");
  const fraud = "[...document.querySelectorAll('[role=option]')].find(o=>o.textContent.startsWith('v31.'))";
  await cdp.wait(gm, "!!" + fraud);
  await cdp.evaluate(gm, fraud + ".click()");
  await cdp.wait(gm, row + ".innerText.includes('Outside the beginner list')");
  await cdp.evaluate(gm, marked + ".click()");
  await cdp.wait(gm, marked + ".getAttribute('aria-pressed')==='false'");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, marked + "?.getAttribute('aria-pressed')==='false' && " + row + ".innerText.includes('v31.')");
  await cdp.click(gm, "Send Roles to Players");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1')");
  const late = { room_id: roomId, name: "Late", is_traveller: true, traveller_state: "assigning", traveller_role: "t02", traveller_alignment: "villager" };
  const inserted = await fetch(base + "/api/lan/query", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ table: "players", operation: "insert", values: late }) }).then(r => r.json());
  assert.equal(inserted.error, null);
  const traveller = "document.querySelector('[data-beginner-player][aria-label$=Late]')";
  await cdp.wait(gm, "!!" + traveller);
  await cdp.evaluate(gm, traveller + ".click()");
  await cdp.wait(gm, traveller + "?.getAttribute('aria-pressed')==='true'");
  const assigned = traveller + ".closest('section').querySelector('[role=combobox]').textContent";
  const replacement = await cdp.evaluate(gm, assigned);
  assert.match(replacement, /^t0[1346789]\./);
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, traveller + "?.getAttribute('aria-pressed')==='true'");
  assert.equal(await cdp.evaluate(gm, assigned), replacement);
  const readLate = () => fetch(base + "/api/lan/query", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ table: "players", filters: [["room_id", roomId]] }) }).then(r => r.json()).then(r => r.data.find(p => p.name === "Late"));
  const pending = await readLate();
  assert.equal(pending.traveller_role, "t02");
  assert.equal(pending.character, null);
  const saved = await cdp.evaluate(gm, `(${read}).then(r => r.checkpoint.state)`);
  assert.equal(saved.pendingTravellerRoles[pending.id], replacement.slice(0, 3));
  assert.ok(saved.beginnerPlayerIds.includes(pending.id));
  await cdp.evaluate(gm, "[..." + traveller + ".closest('section').querySelectorAll('button')].find(b=>b.textContent.trim()==='Confirm').click()");
  await cdp.wait(gm, "!" + traveller);
  const confirmed = await readLate();
  assert.equal(confirmed.traveller_role, replacement.slice(0, 3));
  assert.ok(confirmed.character.startsWith(confirmed.traveller_role));
  for (const [lang, width, height] of [["en", 1440, 900], ["fr", 320, 568], ["pt", 844, 390], ["fr", 768, 1024]]) {
    const page = await cdp.page(base + "/characters?lang=" + lang + "&mode=beginner");
    await exercise(page, lang, width, height);
    await cdp.evaluate(page, "document.querySelector('form button[type=submit]').click()");
    await cdp.wait(page, "document.querySelectorAll('article [role=combobox]').length===10");
    assert.equal(await cdp.evaluate(page, "[...document.querySelectorAll('article [role=combobox]')].some(e=>e.textContent.startsWith('a01.'))"), false);
    assert.equal(await cdp.evaluate(page, choices + ".length"), 1);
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
    await click("article [role=combobox]");
    await cdp.wait(page, "[...document.querySelectorAll('[role=option]')].some(o=>o.textContent.startsWith('v02.'))");
    await cdp.evaluate(page, "[...document.querySelectorAll('[role=option]')].find(o=>o.textContent.startsWith('v02.')).click()");
    await cdp.wait(page, "document.querySelector('article [role=combobox]').textContent.startsWith('v02.')");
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
  await lan.close();
  await removeBrowserRunDirectory(temporary, "wotct-preferences-");
}
