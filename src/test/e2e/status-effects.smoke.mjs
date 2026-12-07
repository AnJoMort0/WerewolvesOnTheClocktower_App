// Focused built-app check: run after npm run lan:prepare.
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = mkdtempSync(resolve(tmpdir(), "wotct-status-effects-"));
let lan, browser, cdp, base;
const errors = [], externalRequests = [];
try {
  lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
  await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${lan.server.address().port}`;
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language', 'en')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "location.pathname.startsWith('/gm/')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const query = async body => {
    const response = await fetch(`${base}/api/lan/query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json();
    assert.equal(result.error, null);
    return result.data;
  };
  const roster = await query({ table: "players", operation: "insert", values: Array.from({ length: 8 }, (_, seat) => ({
    name: `Status ${seat}`, room_id: roomId, seat_position: seat,
  })) });
  await cdp.click(gm, "Confirm & Assign Roles");
  const roles = ["v02", "m01", "s01", "s02", "as01b", "v08", "v10", "t08"];
  await deliverFixtureRoles(cdp, gm, roomId, Object.fromEntries(roster.map((player, seat) => [player.id, roles[seat]])));
  await query({ table: "players", operation: "update", filters: [["id", roster[7].id]],
    values: { is_traveller: true, traveller_state: "placed", traveller_role: "t08", traveller_alignment: "evil" } });
  const read = readLanCheckpoint(roomId);
  await cdp.evaluate(gm, `(async () => {
    const saved = await (${read});
    saved.checkpoint.state.poisonTargetsBySource = { manual: ${JSON.stringify(roster[0].id)}, other: ${JSON.stringify(roster[1].id)} };
    const response = await fetch('/api/lan/rpc', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'commit_gm_checkpoint', args: { p_room_id: ${JSON.stringify(roomId)},
        p_command: { id: 'status-fixture', expectedRevision: saved.revision, checkpoint: saved.checkpoint } } }) });
    if ((await response.json()).data?.status !== 'saved') throw new Error('Status fixture failed');
  })()`);
  for (const skin of ["default", "seasonal", "thiercelieux"]) {
    await cdp.evaluate(gm, `localStorage.setItem('preferred_skin_pack', ${JSON.stringify(skin)})`);
    await cdp.call("Page.reload", {}, gm);
    await cdp.wait(gm, "document.querySelectorAll('.outline-dashed').length === 4");
    for (const width of [390, 1280]) {
      await cdp.call("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 }, gm);
      const styles = await cdp.evaluate(gm, `[...document.querySelectorAll('.outline-dashed')].map(element => {
        const style = getComputedStyle(element);
        return { outline: style.outlineStyle, width: style.outlineWidth, offset: style.outlineOffset,
          border: style.borderTopStyle, borderColor: style.borderTopColor, outlineColor: style.outlineColor };
      })`);
      for (const style of styles) {
        assert.equal(style.outline, "dashed");
        assert.equal(style.width, "2px");
        assert.equal(style.offset, "2px");
        assert.equal(style.border, "solid");
        assert.notEqual(style.borderColor, style.outlineColor);
      }
      assert.equal(new Set(styles.map(style => style.borderColor)).size, 2, "Villager and Evil affiliation borders survive poison");
      for (const view of ["span", "div"]) {
        await cdp.evaluate(gm, `document.querySelector('${view}.outline-dashed').scrollIntoView({ block: 'center', inline: 'center' })`);
        const screenshot = await cdp.call("Page.captureScreenshot", { format: "png" }, gm);
        writeFileSync(resolve(`.build/status-effects-${skin}-${width}-${view}.png`), Buffer.from(screenshot.data, "base64"));
      }
    }
  }
  const openStatus = async seat => {
    await cdp.evaluate(gm, "document.activeElement?.blur()");
    await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 }, gm);
    for (let index=0; index<3; index++) {
      await cdp.call("Input.dispatchKeyEvent", {type:"keyDown",key:"Escape",code:"Escape",windowsVirtualKeyCode:27}, gm);
      await cdp.call("Input.dispatchKeyEvent", {type:"keyUp",key:"Escape",code:"Escape",windowsVirtualKeyCode:27}, gm);
      await delay(220);
    }
    await cdp.wait(gm, "!document.querySelector('[data-context-root]') && !document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(gm, `document.querySelector('button[aria-label="Status ${seat}"]').click()`);
    await cdp.wait(gm, "!!document.querySelector('[role=dialog]')");
  };
  const objectiveSaved = async (seat, objective) => cdp.wait(gm,
    `(${read}).then(saved => saved?.checkpoint?.state?.alignmentOverrides?.[${JSON.stringify(roster[seat].id)}] === ${JSON.stringify(objective)})`);
  // Establish the actual couple before testing support for its objective.
  for (const seat of [5,6]) { await openStatus(seat); await cdp.contextAction(gm, `drag:role-s01:${roster[2].id}`); }
  for (const [objective, source] of [["e02", ""], ["v01", ""], ["s01", ""], ["s02", roster[3].id], ["as01b", roster[4].id]]) {
    await openStatus(0);
    await cdp.contextAction(gm, `objective:${objective}:${source}`);
    await objectiveSaved(0, objective);
    await cdp.call("Page.reload", {}, gm);
    await cdp.wait(gm, "!!document.querySelector('button[aria-label=\"Status 0\"]')");
    const player = (await query({ table: "players", filters: [["id", roster[0].id]] }))[0];
    assert.equal(new URLSearchParams(player.character.split("|")[1]).get("objectiveRole"), objective);
    assert.equal(player.character.split("|")[0], "v02");
  }
  await openStatus(0);
  await cdp.contextAction(gm, "objective:reset");
  await cdp.wait(gm, `(${read}).then(saved => !saved?.checkpoint?.state?.alignmentOverrides?.[${JSON.stringify(roster[0].id)}])`);
  await openStatus(7);
  await cdp.contextAction(gm, "objective:s01:");
  await objectiveSaved(7, "s01");
  await cdp.call("Page.reload", {}, gm);
  await cdp.wait(gm, "!!document.querySelector('button[aria-label=\"Status 7\"]')");
  const recoveredHarlot = await cdp.evaluate(gm, `(${read}).then(saved => saved.checkpoint.state.playerEffects[${JSON.stringify(roster[7].id)}])`);
  assert.ok(!recoveredHarlot.includes("evil_being"), "Traveller recovery must preserve the corrected Solo objective");
  await cdp.evaluate(gm, `(() => {
    const source = document.querySelector('button[aria-label="Status 7"]').closest('[draggable=true]');
    const target = document.querySelector('button[aria-label="Status 1"]');
    const dataTransfer = new DataTransfer();
    source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer }));
    if (dataTransfer.getData('action') !== 'role-t08') throw new Error('Harlot drag action missing');
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
  })()`);
  await objectiveSaved(1, "s01");
  const powered = await cdp.evaluate(gm, `(${read}).then(saved => saved.checkpoint.state)`);
  assert.ok(powered.usedTravellerPowerIds.includes(roster[7].id));
  assert.equal(powered.roleAssignments[roster[1].id], "m01");
  assert.ok(!powered.playerEffects[roster[1].id].includes("evil_being"));
  const display = await cdp.page(`${base}/display/${roomId}`, gm);
  await cdp.wait(display, "document.body.innerText.includes('Status 0')");
  assert.equal(await cdp.evaluate(display, "document.querySelectorAll('.outline-dashed').length"), 0);
  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  console.log("Poison and affiliation remain distinct across three skins at 390/1280px; manual alignment, Solo Harlot resolution, durable reload and phone projection pass; shared display stays private; no external requests.");
} finally {
  await closeBrowser(cdp, browser);
  await lan?.close();
  await removeBrowserRunDirectory(temporary, "wotct-status-effects-");
}
