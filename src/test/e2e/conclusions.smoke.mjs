// Manual Tie through the prepared LAN app. Automatic victories use objectives.smoke.mjs.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-conclusion-"));
const output = resolve(".build/verification/conclusions");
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
  const { data } = await fetch(base + "/api/lan/query", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ table: "players", operation: "insert", values }),
  }).then(r => r.json());
  await cdp.click(gm, "Confirm & Assign Roles");
  await deliverFixtureRoles(cdp, gm, roomId, Object.fromEntries(data.map(p => [p.id, roles[p.seat_position]])));
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1')");
  const display = await cdp.page(base + "/display/" + roomId, gm);
  const phones = await Promise.all([0, 1].map(i => cdp.page(base + "/play/" + data.find(p => p.seat_position === i).id)));
  for (const phone of phones) await cdp.wait(phone, "!!document.querySelector('[data-character-card]')");
  await cdp.click(gm, "End Night 1");
  await cdp.wait(display, "!!document.querySelector('[role=timer]')");
  for (const phone of phones) await cdp.wait(phone, "document.body.innerText.includes('05:00')");
  await cdp.evaluate(gm, `document.querySelector('button[aria-label="End Game Manually"]').click()`);
  await cdp.click(gm, "Tie");
  await cdp.wait(gm, "document.querySelectorAll('[role=checkbox]').length >= 5");
  await cdp.evaluate(gm, `[...document.querySelectorAll('label')].filter(e=>['Village Victory',"Lovers' Victory"].includes(e.textContent.trim())).forEach(e=>e.click())`);
  await cdp.click(gm, "Yes, end it");

  const modal = "document.querySelector('[data-conclusion]')";
  for (const [name, page, title, width, height] of [
    ["gm", gm, "Tie", 844, 390], ["display", display, "Tie", 1440, 900],
    ["winner", phones[0], "Victory!", 320, 568], ["defeat", phones[1], "Defeat", 390, 844],
  ]) {
    await cdp.call("Page.bringToFront", {}, page);
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 }, page);
    for (const refresh of [false, true]) {
      if (refresh) await cdp.call("Page.reload", {}, page);
      await cdp.wait(page, `${modal}?.querySelector('h2')?.textContent===${JSON.stringify(title)}`);
      const text = await cdp.evaluate(page, modal + ".innerText");
      assert.match(text, /Tie/);
      assert.match(text, /Village Victory/);
      assert.match(text, /Lovers' Victory/);
      assert.doesNotMatch(text, /Guest|Werewolf Victory/);
      if (title === "Tie") assert.doesNotMatch(text, /Victory!|Defeat/);
      await cdp.wait(page, `${modal}.scrollWidth <= ${modal}.clientWidth && getComputedStyle(${modal}).opacity==='1'`);
      await cdp.wait(page, `(() => {
        const button = ${modal}.querySelector('button');
        const box = button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(box.right - 10, box.bottom - 10));
      })()`);
      if (!refresh) await writeFile(resolve(output, name + ".png"), Buffer.from((await cdp.call("Page.captureScreenshot", {}, page)).data, "base64"));
      await cdp.evaluate(page, modal + ".querySelector('button').click()");
      await cdp.wait(page, "!" + modal);
      if (name !== "gm") {
        assert.equal(await cdp.evaluate(page, "!!document.querySelector('[role=timer]') || document.body.innerText.includes('05:00')"), false,
          `${name}: no stopwatch after conclusion or refresh`);
      }
    }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  console.log("PASS manual Tie, GM/display objectives, private outcomes, dismissal and refresh");
} finally {
  await closeBrowser(cdp, browser);
  await lan.close();
  await removeBrowserRunDirectory(temporary, "wotct-conclusion-");
}
