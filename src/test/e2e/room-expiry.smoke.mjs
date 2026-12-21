// Run against a new temporary LAN database only. Never point this at shared storage.
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-expiry-"));
const errors = [], externalRequests = [];
let base, lan, browser, cdp;
async function start(port = 0) {
  lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
  await new Promise(done => lan.server.listen(port, "127.0.0.1", done));
  base = "http://127.0.0.1:" + lan.server.address().port;
}
try {
  await start();
  ({browser, cdp} = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('[data-game-mode=normal]')");
  const url = await cdp.evaluate(gm,"location.href");
  const port = lan.server.address().port;
  const file = lan.databaseFile;
  await cdp.call("Page.navigate", { url: "about:blank" }, gm);
  await lan.close();
  const data = JSON.parse(await readFile(file, "utf8"));
  data.rooms[0].created_at = new Date(Date.now() - 25 * 3600000).toISOString();
  await writeFile(file, JSON.stringify(data));
  await start(port);
  await cdp.call("Page.navigate", {url}, gm);
  const button = "document.querySelector('[data-gm-controls=room] button[aria-label=\"Clean up old rooms\"]')";
  await cdp.wait(gm, "!!" + button);
  await cdp.evaluate(gm, "window.confirm=text=>{window.warning=text;return false};" + button + ".click()");
  assert.match(await cdp.evaluate(gm,"window.warning"),/created more than 24 hours.*playing/);
  assert.equal(JSON.parse(await readFile(file,"utf8")).rooms.length, 1);
  const display = await cdp.page(base + "/display/" + data.rooms[0].id);
  await cdp.evaluate(gm, "window.confirm=()=>true;" + button + ".click()");
  await cdp.wait(gm,"location.pathname==='/'");
  assert.deepEqual(JSON.parse(await readFile(file,"utf8")).rooms, []);
  await cdp.call("Page.bringToFront", {}, display);
  await cdp.wait(display, "document.body.innerText.includes('The Narrator has closed this room.')");
  await cdp.call("Page.reload", {}, display);
  await cdp.wait(display, "document.body.innerText.includes('The Narrator has closed this room.') || document.body.innerText.includes('O Narrador encerrou esta sala.')");
  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  console.log("PASS cancellation, confirmed cleanup and return home");
} finally {
  await closeBrowser(cdp, browser);
  await lan?.close();
  await removeBrowserRunDirectory(temporary, "wotct-expiry-");
}
