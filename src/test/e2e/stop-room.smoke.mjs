// Exercise the same Stop and recovery controls against disposable storage.
import { localHostedEnvironment, stopLocalHostedApp } from "./helpers/localSupabase.mjs";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { recoverIndependentGM } from "./helpers/multiGM.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-stop-"));
const reset = process.argv.includes("--reset");
const procedure = reset ? "reset_game_room" : "commit_gm_checkpoint";
const hosted = process.argv.includes("--hosted");
const output = resolve(".build/verification/stop", hosted ? "hosted" : ".");
const errors = [], externalRequests = [], attempts = [];
let base, browser, cdp, lan, vite, environment, lostReply;
const post = (path, body) => fetch(base + "/api/lan/" + path, {
  // The fixture reads immediately after restarting the server on the same port.
  method: "POST", headers: { "Content-Type": "application/json", Connection: "close" }, body: JSON.stringify(body),
}).then(r => r.json()).then(result => {
  if (result.error) throw new Error(result.error.message);
  return result.data;
});
const rpc = (name, args) => hosted
  ? environment.rest("rpc/" + name, { method: "POST", body: JSON.stringify(args) })
  : post("rpc", { name, args });
const row = async (table, id) => hosted ? (await environment.rest(table + "?id=eq." + id))[0]
  : post("query", { table, filters: [["id", id]], cardinality: "single" });
try {
  await mkdir(output, { recursive: true });
  if (hosted) {
    environment = localHostedEnvironment(process.cwd(), 4187);
    base = environment.base;
    vite = await environment.start();
  } else {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests,
    allowedOrigins: hosted ? [environment.api] : [],
    interceptRequest: (message, client) => {
      const request = message.params.request;
      if (request.method !== "POST" || !request.url.endsWith(hosted ? "/rest/v1/rpc/" + procedure : "/api/lan/rpc")) return false;
      const body = JSON.parse(message.params.request.postData || "{}");
      const command = hosted ? body.p_command : body.args?.p_command;
      if ((!hosted && body.name !== procedure) || !(reset ? command?.resetCode : command?.gameOver?.closed)) return false;
      attempts.push(command);
      const disconnect = () => client.call("Fetch.failRequest", { requestId: message.params.requestId, errorReason: "Aborted" }, message.sessionId);
      // Drop the first request before storage. Commit the identical retry on the
      // disposable backend but drop its response to force durable recovery.
      if (attempts.length === 1) void disconnect();
      else if (attempts.length === 2) {
        lostReply = rpc(procedure, hosted ? body : body.args)
          .then(async result => { await disconnect(); return result.status; });
      } else return false;
      return true;
    },
  }));
  const gm = await cdp.page(base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=normal]')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const values = Array.from({ length: 8 }, (_, seat_position) => ({ room_id: roomId, seat_position, name: "Guest" + seat_position }));
  const data = hosted ? await environment.rest("players", { method: "POST", body: JSON.stringify(values) })
    : await post("query", { table: "players", operation: "insert", values });
  const flag = "document.querySelector('[data-beginner-player][aria-label$=Guest0]')";
  if (reset) {
    await cdp.wait(gm, "!!" + flag);
    await cdp.evaluate(gm, flag + ".click()");
    await cdp.wait(gm, flag + "?.getAttribute('aria-pressed')==='true'");
  }
  await cdp.click(gm, "Confirm & Assign Roles");
  await cdp.click(gm, "Send Roles to Players");
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1')");
  const room = await row("rooms", roomId);
  const otherGM = await recoverIndependentGM(cdp, base, room.code, roomId);
  const displays = await Promise.all([cdp.page(base + "/display/" + roomId, gm), cdp.page(base + "/display/" + roomId)]);
  await cdp.wait(displays[0], "!!document.querySelector('.player-circle') || document.body.innerText.includes('Night 1')");
  const read = () => rpc("read_gm_checkpoint", { p_room_id: roomId });
  const commit = command => rpc("commit_gm_checkpoint", { p_room_id: roomId, p_command: command });
  const phones = await Promise.all([0,1].map(async i => {
    if (!reset) return cdp.page(base+"/play/"+data[i].id);
    const page = await cdp.page(base+"/join/"+room.code);
    await cdp.click(page, "Return to my player");
    await cdp.wait(page, "!!document.querySelector('form input')");
    await cdp.evaluate(page, "document.querySelector('form input').focus()");
    await cdp.call("Input.insertText", { text: data[i].name }, page);
    await cdp.evaluate(page, "document.querySelector('form').requestSubmit()");
    await cdp.wait(page, "!!document.querySelector('[role=dialog]')");
    await cdp.evaluate(page, "[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()==='Return to my player').click()");
    return page;
  }));
  for (const phone of phones) await cdp.wait(phone, "!!document.querySelector('[data-character-card]')");
  // A rejected roster mutation must leave even the first valid patch and
  // the closure marker unapplied. Use a non-existent UUID in this local fixture.
  const before = await read();
  await assert.rejects(commit({ id: "invalid-stop", expectedRevision: before.revision, checkpoint: before.checkpoint,
    roomStatus: "finished", gameOver: { closed: true }, players: [
      { id: data[0].id, is_alive: false },
      { id: "00000000-0000-4000-8000-000000000000", is_alive: false },
    ] }), /GM_CHECKPOINT_PLAYER_NOT_FOUND/);
  assert.equal((await row("players", data[0].id)).is_alive, true);
  assert.equal((await row("rooms", roomId)).status, "playing");
  assert.equal((await row("rooms", roomId)).game_over_state ?? null, null);
  assert.equal((await read()).revision, before.revision);
  await cdp.call("Network.enable", {}, phones[1]);
  await cdp.call("Network.emulateNetworkConditions", {offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1}, phones[1]);
  if (reset) {
    const move = command => rpc(procedure, { p_room_id: roomId, p_command: command });
    // A code collision occurs after locking the old room. Neither backend may
    // move a single player or advance the revision on that rejected operation.
    await assert.rejects(move({ id: "a".repeat(32), resetCode: room.code, checkpoint: before.checkpoint,
      expectedRevision: before.revision }));
    assert.equal((await read()).revision, before.revision);
    assert.equal((await row("rooms", roomId)).status, "playing");
    assert.equal((await row("players", data[0].id)).room_id, roomId);
    await cdp.wait(gm, `(()=>{if(location.pathname!=='/gm/${roomId}')return true;if(document.querySelector('[aria-busy=true]'))return false;window.confirm=()=>true;document.querySelectorAll('[data-gm-controls=room] button')[1]?.click();return false})()`);
    const lobby = "location.pathname.startsWith('/gm/') && !location.pathname.endsWith('" + roomId
      + "') && " + flag + "?.getAttribute('aria-pressed')==='true'";
    await cdp.wait(gm, lobby);
    await cdp.wait(otherGM, lobby);
    assert.equal(attempts.length, 2);
    assert.deepEqual(attempts[0], attempts[1]);
    assert.equal(await lostReply, "saved");
    const destination = await cdp.evaluate(gm,"location.pathname.split('/').pop()");
    const next = await row("rooms", destination);
    assert.notEqual(next.code, room.code);
    assert.deepEqual(next.timer_defaults, room.timer_defaults);
    assert.equal(next.language, room.language);
    assert.equal(next.status, "lobby");
    assert.equal(next.game_over_state, null);
    assert.equal(next.player_action_state, null);
    assert.deepEqual((await row("rooms",roomId)).game_over_state, { closed:true, successor: destination });
    const closedRevision=(await read()).revision;
    // A second GM may have completed a harmless save before seeing closure.
    // Retrying Reset must neither advance that head nor create another room.
    assert.ok(["duplicate","stale"].includes((await move(attempts[0])).status));
    assert.equal((await read()).revision,closedRevision);
    assert.deepEqual((await row("rooms",roomId)).game_over_state,{closed:true,successor:destination});
    assert.equal((await commit({ id: "stale", expectedRevision: before.revision, checkpoint: before.checkpoint })).status,"stale");
    for (const original of data) {
      const moved = await row("players", original.id);
      for (const key of ["name", "seat_position", "player_token"]) assert.equal(moved[key] === original[key], true, key);
      assert.equal(moved.room_id, destination);
      assert.equal(moved.character, null);
      assert.ok(moved.is_alive && !moved.is_traveller);
      // Live phones mark themselves ready again on joining the new room.
      if (!data.slice(0, 2).includes(original)) assert.equal(moved.is_ready, false);
    }
    const checkFresh = async () => {
      const state = (await rpc("read_gm_checkpoint", { p_room_id: destination })).checkpoint.state;
      assert.deepEqual(state.beginnerPlayerIds,[data.find(p=>p.name==="Guest0").id]);
      assert.deepEqual(state.roleAssignments,{});
      assert.equal(state.rolesAssigned,false);
      assert.equal(state.nightNumber,1);
      assert.deepEqual(state.chronicle,[]);
      assert.deepEqual(state.gameLogEvents,[]);
      assert.deepEqual(state.playerEffects,{});
    };
    await checkFresh();
    const waiting = "document.body.innerText.includes('Waiting for the game to begin') && !document.querySelector('[data-character-card]')";
    await cdp.wait(phones[0], waiting);
    if (!hosted) {
      const port = lan.server.address().port;
      await lan.close();
      lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
      await new Promise(done => lan.server.listen(port, "127.0.0.1", done));
      await checkFresh();
    }
    await cdp.call("Network.emulateNetworkConditions", {offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}, phones[1]);
    await cdp.call("Page.bringToFront", {}, phones[1]);
    await cdp.evaluate(phones[1], "window.dispatchEvent(new Event('online'))");
    await cdp.wait(phones[1],waiting);
    for (const phone of phones) {
      await cdp.wait(phone, "JSON.parse(localStorage.getItem('wotct_current_player_session'))?.roomId==='" + destination + "'");
      const joined = await cdp.page(base + "/join/" + next.code, phone);
      await cdp.wait(joined, waiting);
    }
    // A browser with no saved identity recovers the migrated seat by its
    // original name in the new room; the old room stays closed to joins.
    const fresh = await cdp.page(base + "/join/" + next.code);
    await cdp.wait(fresh, "!!document.querySelector('form input')");
    await cdp.click(fresh, "Return to my player");
    await cdp.evaluate(fresh, "document.querySelector('form input').focus()");
    await cdp.call("Input.insertText", { text: data[0].name }, fresh);
    await cdp.evaluate(fresh, "document.querySelector('form').requestSubmit()");
    await cdp.wait(fresh, "!!document.querySelector('[role=dialog]')");
    await cdp.evaluate(fresh, "[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.trim()==='Return to my player').click()");
    await cdp.wait(fresh, waiting);
    assert.equal(await cdp.evaluate(fresh, "location.pathname"), "/play/" + data[0].id);
    const oldJoin = await cdp.page(base + "/join/" + room.code);
    await cdp.wait(oldJoin, "document.body.innerText.includes('The Narrator has closed this room.')");
    const recovered = await cdp.page(base+"/gm/"+roomId,gm);
    await cdp.wait(recovered,lobby);
    assert.equal(await cdp.evaluate(recovered,"location.pathname"), "/gm/"+destination);
  } else {
    await cdp.wait(gm, `(()=>{if(location.pathname==='/')return true;if(document.querySelector('[aria-busy=true]'))return false;window.confirm=()=>true;document.querySelector('[data-gm-controls=room] button')?.click();return false})()`);
    await cdp.wait(gm, "location.pathname==='/'");
    await cdp.wait(otherGM, "location.pathname==='/'");
    await cdp.wait(phones[0], "document.body.innerText.includes('The Narrator has closed this room.')");
    assert.equal(attempts.length, 2);
    assert.equal(await lostReply, "saved");
    assert.ok(attempts.every(command=>JSON.stringify(command)===JSON.stringify(attempts[0])));
    const saved = await row("rooms", roomId);
    const committed = await read();
    assert.equal(committed.revision, attempts[0].expectedRevision + 1);
    assert.equal(committed.commandId, attempts[0].id);
    assert.equal((await commit(attempts[0])).status, "duplicate");
    assert.equal((await commit({ ...attempts[0], id: "stale-stop" })).status, "stale");
    assert.equal((await read()).revision, committed.revision);
    assert.equal(saved.status, "finished");
    assert.deepEqual(saved.game_over_state, {closed:true});
    await cdp.call("Network.emulateNetworkConditions", {offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}, phones[1]);
    await cdp.call("Page.bringToFront", {}, phones[1]);
    await cdp.evaluate(phones[1], "window.dispatchEvent(new Event('online')); window.dispatchEvent(new Event('focus'))");
    await cdp.wait(phones[1], "document.body.innerText.includes('The Narrator has closed this room.')");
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
    if (!hosted) {
      const port=lan.server.address().port;
      await lan.close();
      lan=createLanServer({distDir:resolve(".build/app"),dataDir:resolve(temporary,"data"),joinBaseUrl:()=>base});
      await new Promise(done=>lan.server.listen(port,"127.0.0.1",done));
      await cdp.call("Page.reload",{},phones[0]);
      await cdp.wait(phones[0],"document.body.innerText.includes('The Narrator has closed this room.')");
    }
    await writeFile(resolve(output,"closed.png"),Buffer.from((await cdp.call("Page.captureScreenshot",{},phones[0])).data,"base64"));

    // Stop also works before assignment and after a second tab has opened the lobby.
    await cdp.call("Page.bringToFront", {}, gm);
    await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
    await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=normal]')");
    const lobbyId = await cdp.evaluate(gm,"location.pathname.split('/').pop()");
    const secondGM = await cdp.page(base+"/gm/"+lobbyId,gm);
    await cdp.wait(secondGM,"!!document.querySelector('input[data-game-mode=normal]')");
    await cdp.evaluate(gm,"window.confirm=()=>true;document.querySelector('[data-gm-controls=room] button').click()");
    await cdp.wait(gm,"location.pathname==='/'");
    await cdp.wait(secondGM,"location.pathname==='/'");
  }
  for (const display of displays) {
    await cdp.call("Page.bringToFront", {}, display);
    await cdp.wait(display, "document.body.innerText.includes('The Narrator has closed this room.')");
    assert.equal(await cdp.evaluate(display, "location.pathname"), "/display/" + roomId);
    for (const event of ["refresh", "reconnect"]) {
      if (event === "refresh") await cdp.call("Page.reload", {}, display);
      else await cdp.evaluate(display, "window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('focus'))");
      await cdp.wait(display, "document.body.innerText.includes('The Narrator has closed this room.')");
      assert.equal(await cdp.evaluate(display, "!!document.querySelector('[role=timer],[data-conclusion]')"), false);
    }
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(externalRequests,[]);
  console.log(reset ? "PASS fresh Reset rollback, lost response, retry, stale writes, GM and phone recovery" : "PASS Stop rollback, retry, stale and duplicate commands, GM tabs, sleeping phones and Join recovery", hosted ? "local Supabase" : "LAN with restart");
} finally {
  await closeBrowser(cdp, browser);
  await lan?.close();
  await stopLocalHostedApp(vite);
  await removeBrowserRunDirectory(temporary, "wotct-stop-");
}
