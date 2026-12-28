// Continuous room commands through ordinary controls; no checkpoint fixtures.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { openBrowser, closeBrowser, requireBrowser, removeBrowserRunDirectory } from "./helpers/browser.mjs";
import { localHostedEnvironment, stopLocalHostedApp } from "./helpers/localSupabase.mjs";

const deployed = process.argv.find(arg => arg.startsWith("--deployed="))?.slice(11);
const resume = process.argv.find(arg => arg.startsWith("--resume="))?.slice(9);
if (deployed && !["https://wotct.pages.dev", "https://werewolvesontheclocktower.pages.dev"].includes(deployed)) throw Error("Unexpected deployed origin");
const hosted = !!deployed || process.argv.includes("--hosted");
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-room-update-"));
const output = resolve(".build/verification/room-update", deployed ? new URL(deployed).hostname : hosted ? "hosted" : process.env.ROOM_UPDATE_DIST ? "baseline-lan" : "lan");
const errors = [], externalRequests = [], receipts = [], warnings = [];
let base = deployed, lan, environment, vite, browser, cdp, gm, roomId, api, publicKey;
let rejectOpening = !deployed, rejectedOpening = false;
try {
  await mkdir(output, { recursive: true });
  if (hosted && !deployed) {
    environment = localHostedEnvironment(process.cwd(), 4213); base = environment.base;
    vite = await environment.start(resolve(".build/room-update-hosted-app"));
  } else if (!hosted) {
    lan = createLanServer({ distDir: resolve(process.env.ROOM_UPDATE_DIST ?? ".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests,
    allowedOrigins: deployed ? ["https://ahbkwclivorvwndnmblz.supabase.co", "https://rpyvtgprvuuapywbwfiv.supabase.co"] : hosted ? [environment.api] : [],
    interceptRequest: (message, client) => {
      const request = message.params.request;
      if (hosted && request.url.includes("/rest/v1/")) {
        api = new URL(request.url).origin;
        publicKey = Object.entries(request.headers).find(([key]) => key.toLowerCase() === "apikey")?.[1] ?? publicKey;
      }
      if (rejectOpening && request.method === "POST" && /\/rpc\/commit_gm_checkpoint$|\/api\/lan\/rpc$/.test(request.url)) {
        const body = JSON.parse(request.postData ?? "{}");
        const command = hosted ? body.p_command : body.name === "commit_gm_checkpoint" ? body.args?.p_command : null;
        if (Object.values(command?.checkpoint?.state?.phoneSessions ?? {}).some(s => s.mode === "vigilante-assassination" && s.visible)) {
          rejectedOpening = true;
          // Exercise the real storage validator, without writing malformed state.
          command.checkpoint.version = 0;
          void client.call("Fetch.continueRequest", { requestId: message.params.requestId,
            postData: Buffer.from(JSON.stringify(body)).toString("base64") }, message.sessionId);
          return true;
        }
      }
      return false;
    },
  }));
  const responses = new Map();
  cdp.socket.addEventListener("message", ({ data }) => {
    const { method, params, sessionId } = JSON.parse(data);
    if (method === "Page.javascriptDialogOpening") void cdp.call("Page.handleJavaScriptDialog", { accept: true }, sessionId);
    if (method === "Runtime.consoleAPICalled" && params.type === "warning") warnings.push(params.args.map(a => a.value ?? a.description));
    if (method === "Network.responseReceived" && /\/rpc\/|\/api\/lan\/rpc/.test(params.response.url)) responses.set(sessionId + params.requestId, { endpoint: new URL(params.response.url).pathname, status: params.response.status });
    if (method === "Network.loadingFinished") {
      const response = responses.get(sessionId + params.requestId);
      if (!response) return;
      responses.delete(sessionId + params.requestId);
      void cdp.call("Network.getResponseBody", { requestId: params.requestId }, sessionId).then(result => {
        const body = JSON.parse(result.body), value = hosted ? body : body.data;
        receipts.push({ ...response, result: value?.status, revision: value?.revision, code: body.code ?? body.error?.code });
      }).catch(() => undefined);
    }
  });
  const rpc = async (name, args) => {
    const response = await fetch(hosted ? `${api}/rest/v1/rpc/${name}` : `${base}/api/lan/rpc`, {
      method: "POST", headers: { "Content-Type": "application/json", ...(hosted && { apikey: publicKey, Authorization: `Bearer ${publicKey}` }) },
      body: JSON.stringify(hosted ? args : { name, args }),
    });
    assert.equal(response.ok, true);
    const body = await response.json(); return hosted ? body : body.data;
  };
  const read = () => rpc("read_gm_checkpoint", { p_room_id: roomId });
  async function saved(predicate) {
    for (let attempt = 0; attempt < 80; attempt++) {
      const current = await read(); if (current.checkpoint && predicate(current.checkpoint.state)) return current;
      await delay(deployed ? 250 : 100);
    }
    throw Error("Expected room command did not become durable");
  }
  gm = await cdp.page(base);
  await cdp.call("Network.enable", {}, gm);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','default')");
  await cdp.call("Page.reload", {}, gm);
  if (resume) {
    await cdp.wait(gm, "!!document.querySelector('#home-room-code')");
    await cdp.evaluate(gm, "document.querySelector('#home-room-code').focus()");
    await cdp.call("Input.insertText", { text: resume }, gm);
    await cdp.click(gm, "Recover as GM");
    await cdp.wait(gm, "!!document.querySelector('[role=dialog]')");
    await cdp.click(gm, "Confirm");
    await cdp.wait(gm, "location.pathname.startsWith('/gm/') && !!document.querySelector('.gm-layout')");
    roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  } else {
  await cdp.click(gm, hosted ? "Create Room" : "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('.game-mode-selector')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  await cdp.wait(gm, "(()=>{if(document.querySelector('[data-development-tools]'))return true;if(document.querySelector('[aria-busy=true]'))return false;document.querySelector('button[aria-label=\"Narrator emblem\"]').click();return false})()");
  await cdp.click(gm, "+8 Test Players");
  await cdp.wait(gm, "document.querySelectorAll('[data-seated-player]').length===8");
  await cdp.click(gm, "Confirm & Assign Roles");
  await saved(state => state.rolesAssigned);
  const playerIds = await cdp.evaluate(gm, "[...document.querySelectorAll('[data-seated-player]')].map(e=>e.dataset.seatedPlayer)");
  const roles = ["v32", "e01", "e02", "e03", "v02", "v11", "v29", "v18"];
  for (const [index, role] of roles.entries()) {
    await cdp.wait(gm, "!document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(gm, `[...document.querySelectorAll('button[role=combobox]')].filter(e=>/^[a-z]+[0-9]+[a-z]?\\./.test(e.textContent.trim()))[${index}].click()`);
    await cdp.wait(gm, "!!document.querySelector('[role=option]')");
    await cdp.evaluate(gm, `[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith(${JSON.stringify(role + ".")})).click()`);
    await saved(state => state.roleAssignments[playerIds[index]] === role);
  }
  await cdp.click(gm, "Send Roles to Players");
  await saved(state => state.rolesAssigned && !state.pendingChanges);
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1')");
  }
  async function nextNight(number) {
    await cdp.click(gm, `End Night ${number}`); await saved(s => s.gameCyclePhase === "day");
    await cdp.click(gm, "Start Tribunal"); await saved(s => s.dayPhase === "tribunal");
    await cdp.click(gm, "Next Night"); await saved(s => s.nightNumber === number + 1 && s.gameCyclePhase === "night");
  }
  if (!resume) await nextNight(1);
  // Owner reproduction: skip directly to Night 2, without checking preceding calls.
  assert.equal(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-line-checkbox]')].some(b=>b.getAttribute('aria-checked')==='false')"), true);
  if (process.argv.includes("--complete-earlier")) {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await cdp.evaluate(gm, "(()=>{const b=[...document.querySelectorAll('[data-script-line]')].filter(l=>!l.querySelector('[data-phone-mode=vigilante-assassination]')).map(l=>l.querySelector('[data-line-checkbox]')).find(b=>b?.getAttribute('aria-checked')==='false');if(!b)return true;if(!document.querySelector('[aria-busy=true]'))b.click();return false})()")) break;
      await delay(100);
    }
  }
  await cdp.wait(gm, "!!document.querySelector('button[data-phone-mode=vigilante-assassination]:not(:disabled)') && !document.querySelector('[aria-busy=true]')");
  await delay(300);
  if (!deployed) {
    const before = await read();
    await cdp.evaluate(gm, "document.querySelector('button[data-phone-mode=vigilante-assassination]').click()");
    await cdp.wait(gm, "document.body.innerText.includes('The room could not be updated.') && !document.querySelector('[aria-busy=true]')");
    assert.equal(rejectedOpening, true);
    rejectOpening = false;
    assert.equal((await read()).revision, before.revision, "Rejected opening cannot write gameplay");
    // A different phone authorization must work after equal-revision recovery.
    await cdp.evaluate(gm, "document.querySelector('button[data-phone-mode=evil-witch-poison]').click()");
    await cdp.wait(gm, "!!document.querySelector('[role=dialog]')");
    await cdp.evaluate(gm, "document.querySelector('[role=dialog] button[aria-label=Close]').click()");
    await cdp.wait(gm, "!document.querySelector('[role=dialog]') && !document.querySelector('[aria-busy=true]')");
  }
  await cdp.evaluate(gm, "document.querySelector('button[data-phone-mode=vigilante-assassination]').click()");
  await cdp.wait(gm, "!!document.querySelector('[role=dialog]')");
  await cdp.click(gm, "Ignore");
  await saved(s => Object.values(s.phoneSessions).some(s => s.mode === "vigilante-assassination" && s.completed));
  await cdp.evaluate(gm, "document.querySelector('[role=dialog] button[aria-label=Close]').click()");
  await nextNight(2);
  await saved(s => s.nightNumber === 3);
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log(`PASS continuous room controls: ${deployed ?? (hosted ? "hosted local" : "prepared LAN")}, eight generated players, assignment, Night 1/2, Vigilante open/decline, dawn, day, Tribunal, Night 3.`);
} catch (error) {
  if (cdp && gm) {
    const { data } = await cdp.call("Page.captureScreenshot", { format: "png" }, gm);
    await writeFile(resolve(output, "failure.png"), Buffer.from(data, "base64"));
    await writeFile(resolve(output, "failure.txt"), await cdp.evaluate(gm, "document.body.innerText"));
  }
  throw error;
} finally {
  await writeFile(resolve(output, "network.json"), JSON.stringify({ receipts, warnings }, null, 2));
  // Stop only the room this run created, through the existing application control.
  if (deployed && gm && roomId) {
    try {
      await cdp.wait(gm, "!document.querySelector('[aria-busy=true]')");
      await cdp.evaluate(gm, "document.querySelector('[data-gm-controls=room] button').click()");
      await cdp.wait(gm, "location.pathname==='/'");
    } catch { /* Preserve the diagnostic room if ordinary controls are blocked. */ }
  }
  await closeBrowser(cdp, browser); await lan?.close();
  if (environment && roomId) await environment.rest(`rooms?id=eq.${roomId}`, { method: "DELETE" });
  await stopLocalHostedApp(vite);
  await removeBrowserRunDirectory(temporary, "wotct-room-update-");
}
