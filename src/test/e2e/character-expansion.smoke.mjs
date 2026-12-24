// Shared user flows against each independent backend; fixtures only choose roster inputs.
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { execFileSync } from "node:child_process";
import { build, createServer, preview } from "vite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";
import { localHostedEnvironment } from "./helpers/localSupabase.mjs";

const hosted = process.argv.includes("--hosted");
const santaSync = process.argv.includes("--santa-sync");
const temporary = mkdtempSync(resolve(tmpdir(), "wotct-characters-"));
const errors = [], externalRequests = [], failedCommands = [];
let browser, cdp, lan, vite, base, rest, roomId, failSanta = false;
async function wait(page, expression) {
  for (let attempt = 0; ; attempt++) {
    try { return await cdp.wait(page, expression); }
    catch (error) { if (attempt >= 10 || !/Inspected target navigated|context was destroyed|Cannot find context/.test(error.message)) throw error; await delay(100); }
  }
}
async function reload(page, ready) {
  await cdp.evaluate(page, "window.charactersBeforeReload=true");
  await cdp.call("Page.reload", {}, page);
  await wait(page, `!window.charactersBeforeReload && (${ready})`);
}
try {
  let allowedOrigins = [];
  if (hosted) {
    const environment = localHostedEnvironment(process.cwd(), 4191);
    ({ base, rest } = environment); allowedOrigins = [environment.api];
    const status = JSON.parse(execFileSync(process.execPath, ["node_modules/supabase/dist/supabase.js", "status", "-o", "json",
      ...(process.env.LOCAL_SUPABASE_WORKDIR ? ["--workdir", process.env.LOCAL_SUPABASE_WORKDIR] : [])], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    process.env.VITE_SUPABASE_URL = environment.api;
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = status.ANON_KEY || status.PUBLISHABLE_KEY;
    process.env.VITE_PUBLIC_APP_URL = base;
    if (santaSync) {
      const buildOptions = { outDir: resolve(temporary, "hosted"), emptyOutDir: true };
      await build({ configFile: "config/vite.config.ts", build: buildOptions, logLevel: "warn" });
      const hostedPreview = await preview({ configFile: "config/vite.config.ts", build: buildOptions,
        preview: { host: "127.0.0.1", port: 4191, strictPort: true } });
      vite = { close: () => new Promise(done => hostedPreview.httpServer.close(done)) };
    } else {
      vite = await createServer({ configFile: "config/vite.config.ts", cacheDir: resolve(temporary, "vite-cache"),
        optimizeDeps: { entries: ["index.html"] }, server: { host: "127.0.0.1", port: 4191, strictPort: true, hmr: false } });
      await vite.listen();
    }
  } else {
    lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  const rpc = async (name, args) => {
    if (hosted) return rest(`rpc/${name}`, { method: "POST", body: JSON.stringify(args) });
    const response = await fetch(`${base}/api/lan/rpc`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, args }) });
    const result = await response.json(); if (result.error) throw Error(result.error.message); return result.data;
  };
  const read = () => rpc("read_gm_checkpoint", { p_room_id: roomId });
  // A visible change can precede its durable checkpoint on a slower transport.
  const waitForSaved = async (matches, message) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      const saved = await read();
      if (saved?.checkpoint?.state && matches(saved.checkpoint.state)) return saved;
      await delay(100);
    }
    assert.fail(message);
  };
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, allowedOrigins, errors, externalRequests,
    interceptRequest: (message, client) => {
      const { request, requestId } = message.params;
      if (!failSanta || request.method !== "POST") return false;
      const body = JSON.parse(request.postData || "{}");
      const command = hosted ? body.p_command : body.args?.p_command;
      if (!command?.checkpoint?.state.sourceEffects.applications.some(a => a.source.mechanicalRole === "x01")) return false;
      failedCommands.push(command);
      void client.call("Fetch.failRequest", { requestId, errorReason: "Aborted" }, message.sessionId).catch(error => errors.push(error.message));
      return true;
    },
  }));
  if (hosted) {
    const room = (await rest("rooms", { method: "POST", body: JSON.stringify({ code: `C${String(Date.now()).slice(-4)}`, language: "en" }) }))[0];
    roomId = room.id;
  }
  const generator = await cdp.page(`${base}/characters?lang=en`);
  await wait(generator, "!!document.querySelector('form button[type=submit]')");
  await cdp.evaluate(generator, "document.querySelector('form button[type=submit]').click()");
  await wait(generator, "!!document.querySelector('article button[role=combobox]')");
  await cdp.evaluate(generator, "document.querySelector('article button[role=combobox]').click()");
  await wait(generator, "[...document.querySelectorAll('[role=option]')].some(o=>o.textContent.includes('v30. Shepherd'))");
  await cdp.evaluate(generator, "[...document.querySelectorAll('[role=option]')].find(o=>o.textContent.includes('v30. Shepherd')).click()");
  await wait(generator, "[...document.querySelectorAll('ol li .text-blue-400')].some(s=>s.textContent==='Shepherd')");
  assert.equal(await cdp.evaluate(generator, "[...document.querySelectorAll('ol li')].some(li=>/[{}]/.test(li.textContent))"), false);
  const gm = await cdp.page(hosted ? `${base}/gm/${roomId}` : base);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en')");
  await reload(gm, "!!document.querySelector('#root')?.children.length");
  if (!hosted) {
    await cdp.click(gm, "Start LAN game");
    await wait(gm, "location.pathname.startsWith('/gm/')");
    roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  }
  const roles = { Santa: "x01", Shepherd: "v30", Fraud: "v31", Medium: "t10", Witch: "e02", Wolf: "e01", Shaman: "e03", Fortune: "e04", Judge: "v13", Investigator: "v29", Villager: "v01", Ankou: "m04" };
  const values = Object.keys(roles).map((name, seat_position) => ({ room_id: roomId, name, seat_position, is_traveller: false, traveller_state: null, traveller_role: null, traveller_alignment: null, character: null,
    ...(name === "Medium" ? { is_traveller: true, traveller_state: "placed", traveller_role: "t10", traveller_alignment: "villager", character: "t10" } : {}) }));
  let players;
  if (hosted) players = await rest("players", { method: "POST", body: JSON.stringify(values) });
  else {
    await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',operation:'insert',values:${JSON.stringify(values)}})})`);
    players = await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'players',filters:[['room_id',${JSON.stringify(roomId)}]],order:'seat_position'})}).then(r=>r.json()).then(r=>r.data)`);
  }
  const id = name => players.find(p => p.name === name).id;
  await cdp.click(gm, "Confirm & Assign Roles");
  await wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  const initial = await waitForSaved(state => state.rolesAssigned, "Fixture assignment checkpoint did not become durable");
  initial.checkpoint.state.roleAssignments = Object.fromEntries(players.map(p => [p.id, roles[p.name]]));
  assert.equal((await rpc("commit_gm_checkpoint", { p_room_id: roomId, p_command: { id: "character-fixture", expectedRevision: initial.revision, checkpoint: initial.checkpoint } })).status, "saved");
  await reload(gm, "document.body.innerText.includes('Send Roles to Players')"); await cdp.click(gm, "Send Roles to Players");
  await wait(gm, "document.body.innerText.includes('End Night 1')");
  const phones = {};
  for (const name of ["Santa", "Shepherd", "Wolf", "Fraud", "Villager", "Medium"]) phones[name] = await cdp.page(`${base}/play/${id(name)}`);
  const mediumReady = "[...document.querySelectorAll('h2')].some(h=>h.textContent==='Medium') && [...document.querySelectorAll('img[alt=Medium]')].some(i=>i.complete&&i.naturalWidth>0)";
  await wait(phones.Medium, mediumReady);
  assert.equal(await cdp.evaluate(phones.Medium, "document.body.innerText.includes('|objective=')"), false);
  assert.ok(await cdp.evaluate(phones.Medium, "!!document.querySelector('button[aria-label=\"Current objective: win with the Village\"]')"));
  assert.ok(await cdp.evaluate(phones.Medium, "document.body.innerText.includes('Public Traveller role')"));
  await reload(phones.Medium, mediumReady);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, phones.Shepherd);
  const open = async mode => {
    await wait(gm, `(() => { const b=document.querySelector('button[data-phone-mode="${mode}"]'); if(!b || document.querySelector('[aria-busy=true]')) return false; b.click(); return true; })()`);
    await wait(gm, "!!document.querySelector('[role=dialog]')");
  };
  const choose = async (screen, name) => {
    await wait(screen, `!!document.querySelector('[data-testid=phone-action-map] button[aria-label="${name}"]:not(:disabled)')`);
    await cdp.evaluate(screen, `document.querySelector('[data-testid=phone-action-map] button[aria-label="${name}"]').click()`);
  };
  const close = async () => {
    await wait(gm, "(() => { const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>b.getAttribute('aria-label')==='Close'||b.textContent.trim()==='Close'); if(!b) return !document.querySelector('[role=dialog]'); if(!document.querySelector('[aria-busy=true]')) b.click(); return false; })()");
  };
  const row = async name => {
    await wait(gm, `(() => {const b=document.querySelector('button[data-status-trigger][aria-label^="GM actions"][aria-label$=" ${name}"]'); if(!b || document.querySelector('[aria-busy=true]'))return false; if(b.getAttribute('data-state')==='open')return document.querySelectorAll('[data-context-root]').length===1;b.click();return false;})()`);
    await wait(gm, `document.querySelector('button[data-status-trigger][aria-label^="GM actions"][aria-label$=" ${name}"]')?.getAttribute('data-state')==='open' && document.querySelectorAll('[data-context-root]').length===1`);
  };
  const nextNight = async number => {
    await cdp.click(gm, `End Night ${number}`); await cdp.click(gm, "Start Tribunal"); await cdp.click(gm, "Next Night");
    await wait(gm, `document.body.innerText.includes('End Night ${number + 1}')`);
  };
  if (santaSync) {
    const useSelector = name => `button[role="checkbox"][aria-label="Power used \u00b7 ${name} \u00b7 1"]`;
    const checkUses = async (count, name = "Santa") => {
      const selector = `button[role="checkbox"][aria-label^="Power used \u00b7 ${name} \u00b7 "]`;
      await wait(gm, `(() => { const boxes=[...document.querySelectorAll(${JSON.stringify(selector)})]; return !document.querySelector('[aria-busy=true]') && boxes.length>0 && boxes.every(b=>b.getAttribute('aria-checked')===String(${count}>=Number(b.getAttribute('aria-label').split(' \u00b7 ').at(-1)))); })()`);
      assert.equal((await read()).checkpoint.state[name === "Santa" ? "santaCoalCharges" : "shepherdCharges"], count);
    };
    const untickScript = async (name = "Santa", mode = "santa-deliver") => {
      await wait(gm, `(() => { const b=document.querySelector('[data-phone-mode=${mode}]')?.parentElement.closest('[draggable]')?.querySelector(${JSON.stringify(useSelector(name))}); if(!b||document.querySelector('[aria-busy=true]'))return false;b.click();return true; })()`);
      await checkUses(0, name);
    };
    const receipt = async () => {
      const state = (await read()).checkpoint.state;
      return Object.values(state.phoneSessions).find(s=>s.sourcePlayerId===id("Santa") && s.santaReveal
        && s.actionIds?.some(id=>state.sourceEffects.applications.some(a=>a.id===id&&!a.reverted)));
    };
    const revertFromPopover = async target => {
      await row(target);
      const control = "[...document.querySelectorAll('[data-context-action]')].find(b=>b.textContent.includes('Santa Claus')&&b.textContent.includes('Revert'))";
      await wait(gm,`!!(${control})`);
      const operation = await cdp.evaluate(gm, `(${control}).dataset.contextAction`);
      assert.ok(operation.startsWith("revert:"));
      await cdp.contextAction(gm, operation);
    };
    const pending = label => `!!document.querySelector('img[title="${label} - Santa Claus"]')`;
    await open("shepherd-compare"); await choose(phones.Shepherd, "Wolf"); await choose(phones.Shepherd, "Villager"); await cdp.click(phones.Shepherd, "Confirm");
    await wait(phones.Shepherd, "!!document.querySelector('section [role=status]')"); await close(); await checkUses(1, "Shepherd");
    await untickScript("Shepherd", "shepherd-compare");
    await nextNight(1);
    await row("Wolf"); await cdp.contextAction(gm, `drag:role-x01:${id("Santa")}`);
    await wait(phones.Santa, "document.querySelector('section [role=status]')?.textContent.includes('Santa chose Wolf.')");
    await close(); await checkUses(1); await wait(gm, pending("will Coal"));
    assert.ok(await cdp.evaluate(gm,"document.querySelector('img[title=\"will Coal - Santa Claus\"]')?.classList.contains('bg-muted/70')"));
    await reload(gm,"document.body.innerText.includes('End Night 2')"); await checkUses(1);
    await untickScript();
    assert.equal((await read()).checkpoint.state.sourceEffects.applications.some(a=>a.source.mechanicalRole==="x01"&&!a.reverted), false);
    console.log("PASS: Shepherd receipt correction and contextual Coal corrected through script uses");
    await open("santa-deliver"); await choose(phones.Santa, "Wolf"); await cdp.click(phones.Santa, "Confirm");
    await wait(phones.Santa, "document.querySelector('section [role=status]')?.textContent.includes('Santa chose Wolf.')"); await close(); await checkUses(1);
    await revertFromPopover("Wolf"); await checkUses(0);
    await cdp.evaluate(gm, `(() => { const data=new DataTransfer(); data.setData('action','role-x01'); data.setData('sourcePlayerId',${JSON.stringify(id("Santa"))}); document.querySelector('button[data-status-trigger][aria-label^="GM actions"][aria-label$=" Villager"]').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:data})); })()`);
    await wait(phones.Santa, "document.querySelector('section [role=status]')?.textContent.includes('Santa chose Villager.')");
    await close(); await checkUses(0); await wait(gm, pending("will Full Immunity"));
    await revertFromPopover("Villager"); await checkUses(0);
    console.log("PASS: phone Coal corrected through popover, drag Full Immunity remains free and source-labelled");
    await row("Wolf"); await cdp.contextAction(gm, `drag:role-x01:${id("Santa")}`);
    await wait(phones.Santa, "document.querySelector('section [role=status]')?.textContent.includes('Santa chose Wolf.')"); await close(); await checkUses(1);
    await cdp.click(gm,"End Night 2"); await wait(gm,pending("Coal"));
    assert.equal(await cdp.evaluate(gm,pending("will Coal")),false);
    await revertFromPopover("Wolf"); await checkUses(0);
    assert.equal((await read()).checkpoint.state.playerEffects[id("Wolf")]?.includes("coal") ?? false,false);
    console.log("PASS: active same-cycle Coal correction removes its effect and use");
    await cdp.click(gm,"Start Tribunal"); await cdp.click(gm,"Next Night");
    await wait(gm,"document.body.innerText.includes('End Night 3')");
    await row("Wolf"); await cdp.contextAction(gm, `drag:role-x01:${id("Santa")}`);
    await wait(phones.Santa,"document.querySelector('section [role=status]')?.textContent.includes('Santa chose Wolf.')"); await close(); await checkUses(1);
    const earlier = await receipt();
    await nextNight(3);
    await open("santa-deliver"); await choose(phones.Santa,"Wolf"); await cdp.click(phones.Santa,"Confirm");
    await wait(phones.Santa,"document.querySelector('section [role=status]')?.textContent.includes('Santa chose Wolf.')"); await close(); await checkUses(2);
    await wait(gm,"!document.querySelector('[data-phone-mode=santa-deliver]')");
    const secondUse = useSelector("Santa").replace('1"]','2"]');
    await wait(gm,`(() => { const b=document.querySelector(${JSON.stringify(secondUse)}); if(!b||document.querySelector('[aria-busy=true]'))return false;b.click();return true;})()`);
    await checkUses(1); await wait(gm,"!!document.querySelector('[data-phone-mode=santa-deliver]')");
    const final = (await read()).checkpoint.state;
    assert.ok(final.sourceEffects.applications.filter(a=>earlier.actionIds.includes(a.id)).every(a=>!a.reverted));
    console.log("PASS: correcting the exhausted current use restores script eligibility and retains earlier-cycle history");
  } else {
  assert.equal(await cdp.evaluate(gm, "!!document.querySelector('[data-phone-mode=santa-deliver]')"), false);
  await open("shepherd-compare"); await choose(phones.Shepherd, "Wolf"); await choose(phones.Shepherd, "Villager"); await cdp.click(phones.Shepherd, "Confirm");
  await wait(phones.Shepherd, "document.querySelector('section[aria-label=Shepherd] [role=status]')?.textContent.includes('NO')");
  assert.match(await cdp.evaluate(phones.Shepherd, "document.querySelector('section[aria-label=Shepherd] [role=status]').textContent"), /NO/);
  assert.equal((await read()).checkpoint.state.shepherdCharges, 1);
  assert.equal(await cdp.evaluate(phones.Villager, "!!document.querySelector('[data-testid=phone-action-map]')"), false);
  await close(); await nextNight(1);
  await open("werewolf-allies");
  await wait(phones.Wolf, "!!document.querySelector('[data-testid=phone-action-map]')");
  const allies = await cdp.evaluate(phones.Wolf, "[...document.querySelectorAll('[data-testid=phone-action-map] button')].filter(b=>b.querySelector('img')).map(b=>({name:b.getAttribute('aria-label'),art:b.querySelector('img').src}))");
  assert.ok(allies.some(a => a.name === "Ankou"));
  assert.ok(allies.some(a => a.name === "Fraud") && allies.some(a => a.name === "Witch"));
  assert.equal(allies.find(a => a.name === "Fraud").art, allies.find(a => a.name === "Witch").art, "Fraud looked different from the legitimate ally");
  assert.equal(await cdp.evaluate(phones.Fraud, "!!document.querySelector('[data-testid=phone-action-map]')"), false); await close();
  await open("shepherd-compare"); await cdp.click(phones.Shepherd, "Ignore"); await close();
  assert.equal((await read()).checkpoint.state.shepherdCharges, 1);
  await open("evil-witch-poison"); await choose(gm, "Fraud"); await cdp.click(gm, "Confirm");
  await wait(gm, "document.querySelector('[role=dialog] [role=status]')?.textContent.includes('Fraud')"); await close();
  await open("santa-deliver"); await choose(phones.Santa, "Wolf"); failSanta = true; await cdp.click(phones.Santa, "Confirm");
  await wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.equal((await read()).checkpoint.state.santaCoalCharges, 0);
  assert.equal(await cdp.evaluate(phones.Santa, "!!document.querySelector('[role=status] img[alt=Coal]')"), false);
  failSanta = false;
  await wait(phones.Santa, "document.querySelector('section [role=status]')?.textContent.includes('Santa chose Wolf.')");
  assert.ok(await cdp.evaluate(phones.Santa, "document.querySelector('section [role=status]').textContent.includes('Santa chose Wolf.')"));
  const delivered = await read();
  assert.equal(delivered.checkpoint.state.santaCoalCharges, 1); assert.ok(!delivered.checkpoint.state.playerEffects[id("Wolf")].includes("coal"));
  assert.ok(failedCommands.length > 0);
  assert.equal(delivered.commandId, failedCommands[0].id, "Retry changed the resolved command identity");
  assert.equal(await cdp.evaluate(phones.Wolf, "!!document.querySelector('[data-testid=phone-action-map]')"), false); await close();
  await cdp.click(gm, "End Night 2");
  await wait(gm, "document.body.innerText.includes('Start Tribunal')");
  let state = (await read()).checkpoint.state;
  assert.ok(state.playerEffects[id("Wolf")].includes("coal")); assert.ok(!state.playerEffects[id("Wolf")].includes("burned")); assert.ok(!state.permanentlyDead.includes(id("Wolf")));
  await reload(gm, "document.body.innerText.includes('Start Tribunal')");
  await cdp.click(gm, "Start Tribunal");
  await wait(gm, "document.body.innerText.includes('Today, only Ghosts and the Medium may participate in the Tribunal.') && document.body.innerText.includes('1 eligible voters')");
  await wait(gm, "document.body.innerText.includes('There is a Fraud in the village.')");
  const tribunalCheck = text => `[...document.querySelectorAll('[data-testid=tribunal-script] > div')].find(row => row.textContent.includes(${JSON.stringify(text)}))?.querySelector('[role=checkbox]')`;
  const fraudCheck = tribunalCheck("There is a Fraud");
  await cdp.evaluate(gm, `${fraudCheck}.click()`);
  await waitForSaved(state => state.completedScriptLineKeys.includes("2:tribunal:fraud"), "Tribunal confirmation was not saved");
  await reload(gm, `${fraudCheck}?.getAttribute('aria-checked') === 'true'`);
  const display = await cdp.page(base + "/display/" + roomId, gm);
  const hidden = phones.Villager;
  await cdp.evaluate(hidden, `localStorage.setItem('wotct_hidden_${id("Villager")}','1')`);
  const emptyBoard = "document.querySelectorAll('[data-chronicle] li').length===1 && document.querySelector('[data-chronicle] li').textContent.includes('Arrived · Medium')";
  const published = "document.querySelector('[data-chronicle] li')?.textContent.includes('There is a Fraud')";
  await reload(hidden, emptyBoard);
  await wait(display, emptyBoard);
  assert.equal((await read()).checkpoint.state.chronicle.filter(n => n.kind === "arrival").length, 1);
  const publish = async label => {
    await cdp.evaluate(gm, `document.querySelector('[data-chronicle-controls] button[aria-label^="${label} · There is a Fraud"]').click()`);
  };
  await publish("Publish");
  await wait(display, published);
  await wait(hidden, published);
  await reload(hidden, published);
  const network = offline => cdp.call("Network.emulateNetworkConditions", { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, hidden);
  await cdp.call("Network.enable", {}, hidden);
  await network(true);
  await publish("Retract");
  await wait(display, emptyBoard);
  await network(false);
  await cdp.evaluate(hidden, "window.dispatchEvent(new Event('online'))");
  await wait(hidden, emptyBoard);
  await publish("Publish");
  await wait(hidden, published);
  await cdp.call("Page.bringToFront", {}, gm);
  const fraudPoison = state.sourceEffects.applications.find(a => a.effect === "poison" && a.targetId === id("Fraud"));
  assert.ok(fraudPoison);
  await row("Fraud"); await cdp.contextAction(gm, `revert:${fraudPoison.id}`);
  await wait(gm, "!document.body.innerText.includes('There is a Fraud in the village.')");
  await wait(display, emptyBoard);
  await wait(hidden, emptyBoard);
  await reload(gm, "document.body.innerText.includes('only Ghosts')");
  assert.equal(await cdp.evaluate(gm, `${tribunalCheck("only Ghosts")}?.getAttribute('aria-checked')`), "false");
  await row("Villager"); await cdp.contextAction(gm, "manual-permanent::manual");
  await wait(gm, "document.body.innerText.includes('2 eligible voters')");
  await row("Medium"); await cdp.contextAction(gm, "manual-permanent::manual");
  await wait(gm, "!document.body.innerText.includes('eligible voters')");
  await row("Medium"); await cdp.contextAction(gm, "manual-resurrect::manual");
  await wait(gm, "document.body.innerText.includes('2 eligible voters')");
  await cdp.click(gm, "Next Night"); await wait(gm, "document.body.innerText.includes('End Night 3')");
  assert.equal(await cdp.evaluate(gm, "!!document.querySelector('[data-phone-mode=werewolf-hunt]')"), false, "Coal allowed the sole Werewolf to hunt");
  await open("santa-deliver"); await choose(phones.Santa, "Wolf"); await cdp.click(phones.Santa, "Confirm");
  await wait(phones.Santa, "document.querySelector('section [role=status]')?.textContent.includes('Santa chose Wolf.')"); await close();
  assert.equal((await read()).checkpoint.state.santaCoalCharges, 2);
  await row("Santa"); await cdp.contextAction(gm, "manual-permanent::manual");
  await nextNight(3);
  state = (await read()).checkpoint.state; assert.ok(state.playerEffects[id("Wolf")].includes("coal"), "Scheduled Coal was lost when Santa died");
  assert.equal(await cdp.evaluate(gm, "!!document.querySelector('[data-phone-mode=santa-deliver]')"), false);
  await open("private-investigator-check");
  await wait(gm, "!document.querySelector('img[alt=Coal]')");
  await waitForSaved(state => !state.playerEffects[id("Wolf")].includes("coal"), "Santa expiry depended on a visible Santa action");
  await close();
  await row("Investigator"); await cdp.contextAction(gm, "manual-kill::manual");
  const overnight = "document.querySelector('[data-chronicle]')?.textContent.includes('Died overnight · Investigator')";
  assert.equal(await cdp.evaluate(hidden, overnight), false);
  await cdp.click(gm, "End Night 4");
  for (const page of [display, hidden]) await wait(page, overnight);
  await cdp.click(gm, "Start Tribunal");
  const judgeLines = "[...document.querySelectorAll('[data-testid=tribunal-script] > div')].filter(row=>/Judge.*has a double vote/.test(row.textContent)).length";
  assert.equal(await cdp.evaluate(gm, judgeLines), 0);
  await row("Judge"); await cdp.contextAction(gm, "manual-permanent::manual");
  await wait(gm, `(${judgeLines})===1`);
  await reload(gm, `(${judgeLines})===1`);
  await row("Judge"); await cdp.contextAction(gm, "manual-resurrect::manual");
  await wait(gm, `(${judgeLines})===0`);

  // Publication is atomic with the execution. Manual retraction survives refresh.
  await row("Judge"); await cdp.contextAction(gm, "execute");
  await waitForSaved(state => state.permanentlyDead.includes(id("Judge")) && state.killSources[id("Judge")] === "executado",
    "Execution must finalize immediately and preserve its source");
  await reload(gm, "!!document.querySelector('[data-testid=tribunal-script]')");
  assert.equal(await cdp.evaluate(gm, judgeLines), 0, "An executed Judge has no double vote");
  const execution = "document.querySelector('[data-chronicle]')?.textContent.includes('Executed · Judge')";
  const button = action => `document.querySelector('[data-chronicle-controls] button[aria-label="${action} · Executed · Judge"]')`;
  await wait(gm, "!!" + button("Retract"));
  for (const page of [display, hidden]) await wait(page, execution);
  assert.equal((await read()).checkpoint.state.chronicle.filter(n => n.kind === "execution" && n.name === "Judge").length, 1);
  for (const action of ["Retract", "Publish", "Retract"]) {
    await wait(gm, button(action) + "?.disabled===false");
    await cdp.evaluate(gm, button(action) + ".click()");
    for (const page of [display, hidden]) await wait(page, execution + "===" + (action === "Publish"));
    const mood = "document.querySelector('[data-phase]')?.dataset.publicMood";
    for (const page of [display, hidden, gm]) await wait(page, mood + (action === "Publish" ? "==='somber'" : "===undefined"));
    if (action === "Publish") await reload(hidden, mood + "==='somber'");
  }
  await reload(gm, "!!" + button("Publish"));
  await row("Medium"); await cdp.contextAction(gm, "exile");
  const departure = "document.querySelector('[data-chronicle] li')?.textContent.includes('Left the village · Medium')";
  await wait(display, departure);
  await wait(hidden, departure);
  await reload(hidden, departure);
  assert.equal(await cdp.evaluate(hidden, execution), false);
  }
  assert.deepEqual(externalRequests, []); assert.deepEqual(errors, [], errors.join("\n"));
  console.log(santaSync
    ? `PASS (${hosted ? "local hosted Supabase" : "prepared offline LAN"}): Santa/Shepherd cross-control correction, charges, pending/active status, exhausted script recovery and cycle boundaries.`
    : `PASS (${hosted ? "local hosted Supabase" : "prepared offline LAN"}): Shepherd phone choice/Ignore, Fraud ally secrecy/current-poison announcement/reversion, Santa failed-write retry/private Coal/Dawn/charges/source death/expiry, Medium participation/death/return and refresh.`);
} catch (error) {
  console.error("Browser diagnostics:", JSON.stringify({ errors, externalOrigins: externalRequests.map(value => { try { return new URL(value).origin; } catch { return "invalid"; } }) }));
  throw error;
} finally {
  await closeBrowser(cdp, browser); await lan?.close();
  if (hosted && roomId) await rest(`rooms?id=eq.${roomId}`, { method: "DELETE" });
  await vite?.close(); await removeBrowserRunDirectory(temporary, "wotct-characters-");
}
