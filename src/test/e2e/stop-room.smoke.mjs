// Manual Tie through the prepared LAN app. Automatic victories use objectives.smoke.mjs.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-stop-"));
const output = resolve(".build/verification/stop");
const errors = [], externalRequests = [], attempts = [];
let base, browser, cdp;
let lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
try {
  await mkdir(output, { recursive: true });
  await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${lan.server.address().port}`;
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests,
    interceptRequest: (message, client) => {
      if (!message.params.request.url.endsWith("/api/lan/rpc")) return false;
      const body = JSON.parse(message.params.request.postData || "{}");
      const command = body.args?.p_command;
      if (body.name !== "commit_gm_checkpoint" || !command?.gameOver?.closed) return false;
      attempts.push(command);
      if (attempts.length !== 1) return false;
      void client.call("Fetch.failRequest", { requestId: message.params.requestId, errorReason: "Aborted" }, message.sessionId);
      return true;
    },
  }));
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

  const room = await fetch(base + "/api/lan/query", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ table: "rooms", filters: [["id", roomId]], cardinality: "single" }) }).then(r=>r.json()).then(r=>r.data);
  const phones = await Promise.all([0,1].map(i=>cdp.page(base+"/play/"+data[i].id)));
  for (const phone of phones) await cdp.wait(phone, "!!document.querySelector('[data-character-card]')");
  await cdp.call("Network.enable", {}, phones[1]);
  await cdp.call("Network.emulateNetworkConditions", {offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1}, phones[1]);
  await cdp.evaluate(gm, "window.confirm=()=>true;document.querySelector('[data-gm-controls=room] button').click()");
  await cdp.wait(gm, "location.pathname==='/'");
  await cdp.wait(phones[0], "document.body.innerText.includes('The Narrator has closed this room.')");
  assert.ok(attempts.length>=2);
  assert.ok(attempts.every(command=>JSON.stringify(command)===JSON.stringify(attempts[0])));
  const saved = await fetch(base + "/api/lan/query", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ table: "rooms", filters: [["id", roomId]], cardinality: "single" }) }).then(r=>r.json()).then(r=>r.data);
  assert.equal(saved.status, "finished");
  assert.deepEqual(saved.game_over_state, {closed:true});
  await cdp.call("Network.emulateNetworkConditions", {offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}, phones[1]);
  for (const phone of phones) {
    await cdp.call("Page.reload", {}, phone);
    await cdp.wait(phone, "document.body.innerText.includes('The Narrator has closed this room.')");
    assert.equal(await cdp.evaluate(phone,"!!document.querySelector('[data-character-card],[data-phone-action],[data-conclusion]')"),false);
  }
  const join = await cdp.page(base+"/join/"+room.code);
  await cdp.wait(join, "document.body.innerText.includes('The Narrator has closed this room.')");
  assert.equal(await cdp.evaluate(join,"!!document.querySelector('input')"),false);
  const recovered = await cdp.page(base+"/gm/"+roomId,gm);
  await cdp.wait(recovered, "location.pathname==='/'");
  const port=lan.server.address().port;
  await lan.close();
  lan=createLanServer({distDir:resolve(".build/app"),dataDir:resolve(temporary,"data"),joinBaseUrl:()=>base});
  await new Promise(done=>lan.server.listen(port,"127.0.0.1",done));
  await cdp.call("Page.reload",{},phones[0]);
  await cdp.wait(phones[0],"document.body.innerText.includes('The Narrator has closed this room.')");
  await writeFile(resolve(output,"closed.png"),Buffer.from((await cdp.call("Page.captureScreenshot",{},phones[0])).data,"base64"));

  // Stop also works before assignment and after a second tab has opened the lobby.
  await cdp.call("Page.bringToFront", {}, gm);
  await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=normal]')");
  const lobbyId = await cdp.evaluate(gm,"location.pathname.split('/').pop()");
  const secondGM = await cdp.page(base+"/gm/"+lobbyId,gm);
  await cdp.wait(secondGM,"!!document.querySelector('input[data-game-mode=normal]')");
  await cdp.evaluate(gm,"window.confirm=()=>true;document.querySelector('[data-gm-controls=room] button').click()");
  await cdp.wait(gm,"location.pathname==='/'");
  await cdp.wait(secondGM,"location.pathname==='/'");
  assert.deepEqual(errors,[]);
  assert.deepEqual(externalRequests,[]);
  console.log("PASS Stop atomic retry, GM home, phone closure, sleep/reconnect, join and GM recovery, LAN restart");
} finally {
  await closeBrowser(cdp, browser);
  await lan.close();
  await removeBrowserRunDirectory(temporary, "wotct-stop-");
}
