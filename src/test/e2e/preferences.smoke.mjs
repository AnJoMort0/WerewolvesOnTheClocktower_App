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
    await cdp.wait(page, control + " !== null");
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

  await exercise(gm, "lobby", 390, 844);
  await cdp.click(gm, "Confirm & Assign Roles");
  const read = readLanCheckpoint(roomId);
  await cdp.wait(gm, `(${read}).then(r=>r?.checkpoint?.state.rolesAssigned)`);
  const assignments = await cdp.evaluate(gm, `(${read}).then(r=>Object.values(r.checkpoint.state.roleAssignments))`);
  assert.equal(assignments.length, 8);
  assert.ok(!assignments.includes("a01"), "Normal mode must exclude the preferred Drunkard");
  for (const [lang, width, height] of [["en", 1440, 900], ["fr", 320, 568], ["pt", 844, 390]]) {
    const page = await cdp.page(base + "/characters?lang=" + lang + "&mode=beginner");
    await exercise(page, lang, width, height);
    await cdp.evaluate(page, "document.querySelector('form button[type=submit]').click()");
    await cdp.wait(page, "document.querySelectorAll('article [role=combobox]').length===10");
    assert.equal(await cdp.evaluate(page, "[...document.querySelectorAll('article [role=combobox]')].some(e=>e.textContent.startsWith('a01.'))"), false);
    assert.equal(await cdp.evaluate(page, choices + ".length"), 1);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  console.log("PASS add, duplicate, remove and draw with unavailable preferences in GM and analog setup");
} finally {
  await closeBrowser(cdp, browser);
  await lan.close();
  await removeBrowserRunDirectory(temporary, "wotct-preferences-");
}
