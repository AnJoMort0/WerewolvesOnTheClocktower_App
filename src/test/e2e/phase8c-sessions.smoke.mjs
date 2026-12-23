// Ordinary setup and a legitimately joined Traveller; no gameplay fixtures.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer, preview } from 'vite';
import { createLanServer } from '../../../server/lan/server.mjs';
import { closeBrowser, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from './helpers/browser.mjs';
import { localHostedEnvironment } from './helpers/localSupabase.mjs';

const hosted = process.env.PHASE8_HOSTED === '1';
const temporary = mkdtempSync(resolve(tmpdir(), 'wotct-phase8c-'));
const errors = [], externalRequests = [], warnings = [], commands = [], requests = [];
let lan, vite, browser, cdp, base, environment, gm, roomId, failGuess = false, loseGuessReply = false;
try {
  let publicKey;
  if (hosted) {
    environment = localHostedEnvironment(resolve('.'), 4199); base = environment.base;
    const status = JSON.parse(execFileSync(process.execPath, ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json', '--workdir', process.env.LOCAL_SUPABASE_WORKDIR], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
    publicKey = status.ANON_KEY || status.PUBLISHABLE_KEY;
    process.env.VITE_SUPABASE_URL = environment.api; process.env.VITE_SUPABASE_PUBLISHABLE_KEY = publicKey; process.env.VITE_PUBLIC_APP_URL = base;
    if (process.env.PHASE8_HOSTED_BUILD === '1') vite = await preview({ configFile: 'config/vite.config.ts', build: { outDir: resolve('.build/phase8c-hosted-app') }, preview: { host: '127.0.0.1', port: 4199, strictPort: true } });
    else { vite = await createServer({ configFile: 'config/vite.config.ts', server: { host: '127.0.0.1', port: 4199, strictPort: true, hmr: false } }); await vite.listen(); }
  } else {
    lan = createLanServer({ distDir: resolve('.build/app'), dataDir: resolve(temporary, 'data'), joinBaseUrl: () => base });
    await new Promise(done => lan.server.listen(0, '127.0.0.1', done)); base = `http://127.0.0.1:${lan.server.address().port}`;
  }
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, allowedOrigins: hosted ? [environment.api] : [], errors, externalRequests,
    interceptRequest: (message, client) => {
      const { request, requestId } = message.params;
      requests.push({ url: new URL(request.url).pathname, method: request.method });
      if (request.method !== 'POST' || !(request.url.endsWith('/api/lan/rpc') || request.url.endsWith('/rpc/commit_gm_checkpoint'))) return false;
      const body = JSON.parse(request.postData || '{}'), command = hosted ? body.p_command : body.args?.p_command;
      if (!command) return false;
      commands.push(command);
      const guess = Object.values(command.checkpoint.state.phoneSessions).some(s => s.mode === 'gambler-guess' && s.completed);
      if (!guess || !failGuess && !loseGuessReply) return false;
      if (loseGuessReply) {
        loseGuessReply = false;
        // Commit the identical intercepted HTTP request but discard its response.
        void fetch(request.url, { method: request.method, headers: request.headers, body: request.postData }).then(() =>
          client.call('Fetch.failRequest', { requestId, errorReason: 'Aborted' }, message.sessionId)).catch(e => errors.push(e.message));
      } else void client.call('Fetch.failRequest', { requestId, errorReason: 'Aborted' }, message.sessionId).catch(e => errors.push(e.message));
      return true;
    },
  }));
  cdp.socket.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'warning') warnings.push(m.params.args.map(a => a.value).join(' '));
  });
  const wait = async (page, expression) => {
    for (let attempt = 0; ; attempt++) {
      try { return await cdp.wait(page, expression); }
      catch (error) { if (attempt >= 10 || !/Inspected target navigated|context was destroyed|Cannot find context/.test(error.message)) throw error; await delay(100); }
    }
  };
  const reload = async (page, ready) => { await cdp.evaluate(page, 'window.beforeReload=true'); await cdp.call('Page.reload', {}, page); await wait(page, `!window.beforeReload && (${ready})`); };
  const english = async page => { await cdp.evaluate(page, "localStorage.setItem('preferred_language','en')"); await reload(page, "!!document.querySelector('#root')?.children.length"); };
  console.log('Phase 8C: launching ordinary setup');
  gm = await cdp.page(base); await english(gm); await cdp.click(gm, hosted ? 'Create Room' : 'Start LAN game');
  await wait(gm, "!!document.querySelector('input[data-game-mode=advanced]')");
  roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  if (hosted) {
    const frames = [];
    cdp.socket.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.method === 'Network.webSocketFrameReceived') frames.push(m.params.response.payloadData); });
    await cdp.call('Network.enable', {}, gm); await cdp.call('Page.reload', {}, gm);
    const deadline = Date.now() + 15000;
    while (!frames.some(p => p.includes(`realtime:room-${roomId}-players`) && p.includes('Subscribed to PostgreSQL')) && Date.now() < deadline) await delay(100);
    assert.ok(frames.some(p => p.includes(`realtime:room-${roomId}-players`) && p.includes('Subscribed to PostgreSQL')), 'GM roster subscription not ready');
  }
  const read = hosted ? `fetch(${JSON.stringify(environment.api + '/rest/v1/rpc/read_gm_checkpoint')},{method:'POST',headers:${JSON.stringify({ 'Content-Type': 'application/json', apikey: publicKey, Authorization: `Bearer ${publicKey}` })},body:JSON.stringify({p_room_id:${JSON.stringify(roomId)}})}).then(r=>r.json())` : readLanCheckpoint(roomId);
  const state = () => cdp.evaluate(gm, `(${read}).then(r=>r.checkpoint.state)`);
  await wait(gm, "!!document.querySelector('input[data-game-mode=advanced]')");
  if (await cdp.evaluate(gm, "document.querySelector('input[data-game-mode=advanced]').checked===false")) await cdp.evaluate(gm, "document.querySelector('input[data-game-mode=advanced]').click()");
  await wait(gm, `(${read}).then(r=>r.checkpoint?.state.advancedEnabled===true)`);
  const room = hosted ? (await environment.rest(`rooms?id=eq.${roomId}`))[0] : await cdp.evaluate(gm, `fetch('/api/lan/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table:'rooms',filters:[['id','${roomId}']],cardinality:'single'})}).then(r=>r.json()).then(r=>r.data)`);
  const phones = {}, ids = {}, roles = { Witch: 'e02', Wolf: 'e01', Spy: 'f02', Other: 'v02', Dog: 'a02', Paranoid: 'v10', Angel: 'v18', Knight: 'v07' };
  const join = async name => {
    const page = await cdp.page(`${base}/join/${room.code}`); await english(page); await wait(page, "!!document.querySelector('input')");
    await cdp.evaluate(page, `(()=>{const i=document.querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(name)});i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await cdp.click(page, name === 'Gambler' ? 'Ask to join as a Traveller' : 'Enter'); await wait(page, "location.pathname.startsWith('/play/')"); phones[name] = page;
    ids[name] = await cdp.evaluate(page, "location.pathname.split('/').pop()"); return page;
  };
  for (const name of Object.keys(roles)) {
    console.log('Joining', name);
    await join(name);
    const seat = `[...document.querySelectorAll('[draggable=true]')].find(e=>e.querySelector('span.font-body.text-lg')?.textContent==='${name}')`;
    await wait(gm, `!!(${seat})`); await cdp.evaluate(gm, `(${seat}).dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))`);
  }
  await cdp.click(gm, 'Confirm & Assign Roles');
  await wait(gm, "document.body.innerText.includes('Send Roles to Players')");
  const row = name => `[...document.querySelectorAll('div.bg-card.border.rounded-lg.p-2')].find(r=>r.querySelector('span.font-body.text-sm.flex-1')?.textContent.trim().startsWith('${name}'))`;
  for (const [name, role] of Object.entries(roles)) {
    await wait(gm, "!document.querySelector('[aria-busy=true]')");
    await cdp.evaluate(gm, `(${row(name)}).querySelector('[role=combobox]').click()`);
    await wait(gm, `!![...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${role}.'))`);
    await cdp.evaluate(gm, `[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${role}.')).click()`);
    await wait(gm, `(${read}).then(r=>r.checkpoint.state.roleAssignments[${JSON.stringify(ids[name])}]===${JSON.stringify(role)})`);
  }
  await cdp.click(gm, 'Send Roles to Players'); await wait(gm, "document.body.innerText.includes('End Night 1') && !document.querySelector('[aria-busy=true]')");
  await cdp.click(gm, 'End Night 1'); await cdp.click(gm, 'Start Tribunal'); await cdp.click(gm, 'Next Night');
  await wait(gm, "document.body.innerText.includes('End Night 2') && !document.querySelector('[aria-busy=true]')");
  console.log(`Phase 8C ${hosted ? 'hosted' : 'prepared LAN'}: ordinary setup complete`);
  console.log('Spied-on rows before actual Spy use:', (await state()).gameLogEvents.filter(e => e.effect === 'spied_on').length);
  assert.equal((await state()).gameLogEvents.filter(e => e.effect === 'spied_on').length, 0);
  // A Traveller joins through the actual GM assignment, alignment and reveal controls.
  const gamblerPhone = await join('Gambler');
  await wait(gm, "document.body.innerText.includes('Gambler wants to join as a Traveller.')"); await cdp.click(gm, 'Accept');
  const gamblerSection = `[...document.querySelectorAll('h3')].find(h=>h.textContent==='Gambler')?.closest('section')`;
  await wait(gm, `!!(${gamblerSection})?.querySelector('[role=combobox]')`);
  await cdp.evaluate(gm, `(${gamblerSection}).querySelector('[role=combobox]').click()`);
  await wait(gm, "!![...document.querySelectorAll('[role=option]')].find(e=>e.textContent.includes('Gambler'))");
  await cdp.evaluate(gm, "[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.includes('Gambler')).click()");
  await cdp.evaluate(gm, `[...(${gamblerSection}).querySelectorAll('button')].find(b=>b.textContent.trim()==='Evil Being').click()`); await cdp.click(gm, 'Confirm');
  await cdp.click(gamblerPhone, 'I understand');
  await wait(gm, "!![...document.querySelectorAll('[draggable=true]')].find(e=>e.title?.startsWith('Gambler'))");
  await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1200, deviceScaleFactor: 1, mobile: false }, gm);
  await cdp.evaluate(gm, "[...document.querySelectorAll('[draggable=true]')].find(e=>e.title?.startsWith('Gambler')).scrollIntoView({block:'center'})"); await delay(400);
  const centre = selector => cdp.evaluate(gm, `(() => {
    const r = (${selector}).getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })()`);
  const source = await centre("[...document.querySelectorAll('[draggable=true]')].find(e => e.title?.startsWith('Gambler'))");
  assert.ok(await cdp.evaluate(gm, `document.elementFromPoint(${source.x},${source.y})?.closest('[draggable=true]')?.title.startsWith('Gambler')`), 'Traveller drag start is obscured');
  await cdp.call('Input.dispatchMouseEvent', { type: 'mouseMoved', ...source }, gm);
  await cdp.call('Input.dispatchMouseEvent', { type: 'mousePressed', ...source, button: 'left', buttons: 1, clickCount: 1 }, gm);
  await cdp.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: source.x + 15, y: source.y - 15, buttons: 1 }, gm);
  // Insertion controls exist only while the Traveller is being dragged.
  const marker = `document.querySelector('[aria-label="Insert after seat 3"]')`;
  await wait(gm, `!!${marker}`);
  const target = await centre(marker);
  assert.ok(await cdp.evaluate(gm, `${marker}.contains(document.elementFromPoint(${target.x},${target.y}))`), 'Traveller drop target is obscured');
  await cdp.call('Input.dispatchMouseEvent', { type: 'mouseMoved', ...target, buttons: 1 }, gm);
  await delay(150);
  await cdp.call('Input.dispatchMouseEvent', { type: 'mouseReleased', ...target, button: 'left', buttons: 0, clickCount: 1 }, gm);
  await wait(gm, "!document.querySelector('[draggable=true][title^=Gambler]') && !!document.querySelector('[data-phone-mode=gambler-guess]') && !document.querySelector('[aria-busy=true]')");
  const open = async () => { await wait(gm, "!document.querySelector('[aria-busy=true]')"); await cdp.evaluate(gm, "document.querySelector('[data-phone-mode=gambler-guess]').click()"); await wait(gamblerPhone, "!!document.querySelector('[data-testid=gambler-player-circle]')"); };
  await open();
  const startCount = commands.length;
  await delay(1500);
  assert.equal(commands.length, startCount, 'opening started repeating checkpoint commands');
  await reload(gamblerPhone, "!!document.querySelector('[data-testid=gambler-player-circle]')");
  await reload(gm, "!!document.querySelector('[data-testid=gambler-player-circle]') && !document.querySelector('[aria-busy=true]')");
  await wait(gamblerPhone, "!!document.querySelector('[data-testid=gambler-player-circle] button[aria-label=Gambler]:not(:disabled)')");
  await cdp.evaluate(gamblerPhone, "document.querySelector('[data-testid=gambler-player-circle] button[aria-label=Witch]').click()");
  await cdp.evaluate(gamblerPhone, "document.querySelector('[data-testid=gambler-player-circle] button[aria-label=Gambler]').click()"); await cdp.click(gamblerPhone, 'Confirm');
  await wait(gamblerPhone, "!!document.querySelector('[data-testid=gambler-role-grid]')");
  await cdp.evaluate(gamblerPhone, "document.querySelector('[data-testid=gambler-role-grid] button[aria-label=Gambler]').click()"); await cdp.click(gamblerPhone, 'Confirm');
  await wait(gamblerPhone, "document.querySelector('[role=status] strong')?.textContent==='YES'");
  console.log('PASS Gambler legitimate first use', Object.values((await state()).phoneSessions).map(s => s.mode));
  const first = Object.values((await state()).phoneSessions).find(s => s.mode === 'gambler-guess');
  assert.equal(first.gamblerReveal.playerIds.length, 4);
  assert.ok((await state()).gameplay.completedPhoneActionIds.every(id => id.length <= 200));
  const close = async () => {
    await cdp.click(gm, 'Close');
    await wait(gm, "!document.querySelector('[role=dialog]') && !document.querySelector('[aria-busy=true]')");
    await wait(gamblerPhone, "!document.querySelector('[data-testid=gambler-role-grid]') && !document.querySelector('[data-testid=gambler-player-circle]')");
    for (const page of [gm, gamblerPhone]) assert.equal(await cdp.evaluate(page, "[...document.querySelectorAll('button')].some(b=>['Open','Reopen'].includes(b.textContent.trim()))"), false);
  };
  const dismiss = async () => { for (let i = 0; i < 3; i++) { await cdp.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', windowsVirtualKeyCode: 27 }, gm); await delay(180); } };
  const action = async (name, id) => { await dismiss(); await wait(gm, "!document.querySelector('[aria-busy=true]')"); await cdp.evaluate(gm, `(${row(name)}).click()`); await cdp.contextAction(gm, id); await dismiss(); };
  await close();
  await reload(gamblerPhone, "!!document.querySelector('#root')?.children.length");
  await reload(gm, "document.body.innerText.includes('End Night 2') && !document.querySelector('[aria-busy=true]')");
  assert.equal(await cdp.evaluate(gm, "!!document.querySelector('[data-testid=gambler-role-grid]')"), false);
  for (let i = 0; i < 3; i++) {
    const count = commands.length;
    await cdp.evaluate(gm, "document.querySelector('[data-phone-mode=gambler-guess]').click()");
    await wait(gamblerPhone, "document.querySelector('[role=status] strong')?.textContent==='YES'");
    await close(); await delay(700);
    assert.ok(commands.length - count <= 2, 'cached opening/closing generated extra commands');
    assert.equal(Object.values((await state()).phoneSessions).find(s => s.mode === 'gambler-guess').id, first.id);
    await cdp.evaluate(gm, "document.querySelector('[data-phone-mode=evil-witch-poison]').click()");
    await wait(phones.Witch, "!!document.querySelector('button[aria-label=Other]:not(:disabled)')");
    await cdp.evaluate(phones.Witch, "document.querySelector('button[aria-label=Other]').click()"); await cdp.click(phones.Witch, 'Confirm');
    await wait(gm, `(${read}).then(r=>r.checkpoint.state.sourceEffects.applications.some(a=>a.effect==='poison'&&!a.reverted))`);
    const poison = (await state()).sourceEffects.applications.find(a => a.effect === 'poison' && !a.reverted);
    await cdp.evaluate(gm, "document.querySelector('[role=dialog] button[aria-label=Close]').click()");
    await wait(gm, "!document.querySelector('[role=dialog]') && !document.querySelector('[aria-busy=true]')");
    await action('Other', `revert:${poison.id}`);
    await wait(gm, `(${read}).then(r=>r.checkpoint.state.sourceEffects.applications.find(a=>a.id==='${poison.id}')?.reverted)`);
  }
  console.log('PASS repeated GM script reopen/close preserves result identity and unrelated Witch commands');
  await action('Spy', `drag:role-a02:${ids.Dog}`);
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.dogWolfStates['${ids.Dog}']?.ownerPlayerId==='${ids.Spy}')`);
  const spyControl = `document.querySelector('[data-information-role=f02][data-information-source="${ids.Spy}"]')`;
  await wait(gm, `!!(${spyControl})`); await cdp.evaluate(gm, `(${spyControl}).click()`);
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.informationResults.filter(r=>r.role==='f02').length===2)`);
  await wait(phones.Spy, "!!document.querySelector('[role=dialog]')"); await wait(phones.Dog, "!!document.querySelector('[role=dialog]')");
  let spyState = await state(); const originalSpy = spyState.informationResults.find(r => r.receiverId === ids.Spy), copiedSpy = spyState.informationResults.find(r => r.receiverId === ids.Dog);
  assert.equal(spyState.gameLogEvents.filter(e => e.effect === 'spied_on').length, 2);
  assert.equal(spyState.gameLogEvents.filter(e => e.action === 'role_action' && [originalSpy.id, copiedSpy.id].includes(e.actionId)).length, 0, 'Spy result produced redundant generic use logs');
  await cdp.evaluate(gm, "document.querySelector('[role=dialog] button[aria-label=Close]').click()"); await wait(gm, "!document.querySelector('[role=dialog]') && !document.querySelector('[aria-busy=true]')");
  await cdp.evaluate(gm, `(${spyControl}).click()`); await wait(phones.Spy, "!!document.querySelector('[role=dialog]')");
  await cdp.evaluate(gm, "document.querySelector('[role=dialog] button[aria-label=Close]').click()"); await wait(gm, "!document.querySelector('[role=dialog]') && !document.querySelector('[aria-busy=true]')");
  await reload(gm, "document.body.innerText.includes('End Night 2') && !document.querySelector('[aria-busy=true]')");
  assert.equal((await state()).gameLogEvents.filter(e => e.effect === 'spied_on').length, 2);
  await action('Spy', `revert:${originalSpy.id}`);
  await wait(gm, `(${read}).then(r=>!r.checkpoint.state.informationResults.some(r=>r.id==='${originalSpy.id}'))`);
  spyState = await state(); assert.ok(spyState.informationResults.some(r => r.id === copiedSpy.id));
  assert.equal(spyState.gameLogEvents.filter(e => e.effect === 'spied_on').length, 1);
  console.log('PASS passive Spy history has no logs; original/Dog actual use, reopen/refresh stability and independent correction');
  const freshGuess = async (character = 'Gambler') => {
    await action('Gambler', `revert:${Object.values((await state()).phoneSessions).find(s => s.mode === 'gambler-guess').id}`);
    await wait(gamblerPhone, "!document.querySelector('[data-testid=gambler-role-grid]')");
    assert.equal(await cdp.evaluate(gamblerPhone, "[...document.querySelectorAll('button')].some(b=>['Open','Reopen'].includes(b.textContent.trim()))"), false);
    await open();
    await cdp.evaluate(gamblerPhone, "document.querySelector('[data-testid=gambler-player-circle] button[aria-label=Gambler]').click()"); await cdp.click(gamblerPhone, 'Confirm');
    await wait(gamblerPhone, "!!document.querySelector('[data-testid=gambler-role-grid]')");
    await cdp.evaluate(gamblerPhone, `document.querySelector('[data-testid=gambler-role-grid] button[aria-label=${JSON.stringify(character)}]').click()`);
  };
  await freshGuess('Werewolf');
  await cdp.call('Emulation.setDeviceMetricsOverride', { width: 390, height: 700, deviceScaleFactor: 1, mobile: true }, gamblerPhone);
  assert.ok(await cdp.evaluate(gamblerPhone, "(()=>{const b=document.querySelector('[data-game-body]'); b.scrollTop=b.scrollHeight; return b.scrollTop>0})()"), 'long character grid did not scroll');
  failGuess = true;
  const failedStart = commands.length;
  await cdp.click(gamblerPhone, 'Confirm'); await wait(gm, "document.body.innerText.includes('The room could not be updated.')");
  assert.ok(Object.values((await state()).phoneSessions).every(s => s.mode !== 'gambler-guess' || !s.completed));
  failGuess = false;
  await wait(gamblerPhone, "document.querySelector('[role=status] strong')?.textContent==='NO'");
  assert.equal((await state()).playerStatuses[ids.Gambler], 'dead-this-night');
  assert.ok(await cdp.evaluate(gamblerPhone, "(()=>{const b=document.querySelector('[data-game-body]'),r=document.querySelector('[role=status] strong').getBoundingClientRect(),v=b.getBoundingClientRect();return b.scrollTop===0&&r.top>=v.top&&r.bottom<=v.bottom})()"), 'Gambler answer remained outside the scrolling viewport');
  const failedAttempts = commands.slice(failedStart);
  assert.ok(failedAttempts.length >= 3); assert.ok(failedAttempts.every(c => JSON.stringify(c) === JSON.stringify(failedAttempts[0])), 'failed guess retry changed command identity/payload');
  assert.notEqual(Object.values((await state()).phoneSessions).find(s => s.mode === 'gambler-guess').id, first.id);
  await close(); await freshGuess('Werewolf'); loseGuessReply = true;
  const lostStart = commands.length;
  await cdp.click(gamblerPhone, 'Confirm'); await wait(gamblerPhone, "document.querySelector('[role=status] strong')?.textContent==='NO'");
  const lostAttempts = commands.slice(lostStart); assert.ok(lostAttempts.length >= 2);
  assert.ok(lostAttempts.every(c => JSON.stringify(c) === JSON.stringify(lostAttempts[0])), 'lost response retried a different guess');
  await close();
  // An independently activated daytime ability still requests GM approval.
  await cdp.click(gm, 'End Night 2');
  for (const page of [gm, phones.Paranoid]) {
    await cdp.call('Emulation.setDeviceMetricsOverride', { width: 320, height: 740, deviceScaleFactor: 1, mobile: true }, page);
  }
  await cdp.click(phones.Paranoid, 'Assassinate'); await wait(phones.Paranoid, "!!document.querySelector('button[aria-label=Other]:not(:disabled)')");
  assert.equal(await cdp.evaluate(phones.Paranoid, "!!document.querySelector('[data-seasonal-skin-notice]')"), false);
  await cdp.evaluate(phones.Paranoid, "document.querySelector('button[aria-label=Other]').click()"); await cdp.click(phones.Paranoid, 'Confirm');
  await wait(phones.Paranoid, "document.body.innerText.includes('Wait for the Narrator to confirm.')");
  await wait(gm, "document.body.innerText.includes('Accept')");
  for (const page of [gm, phones.Paranoid]) {
    assert.ok(await cdp.evaluate(page, "document.documentElement.scrollWidth <= 320"), "day approval overflow");
  }
  await cdp.click(gm, 'Accept');
  await wait(phones.Paranoid, "!document.body.innerText.includes('Wait for the Narrator to confirm.')");
  await wait(gm, `(${read}).then(r=>r.checkpoint.state.playerStatuses['${ids.Other}']==='dead-this-night')`);
  console.log('PASS failed and lost-response Gambler commands recover with identical payloads; fresh corrected session and independent daytime approval work');
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log('Realtime fallback warnings:', warnings.filter(w => w.includes('falling back')).length);
  assert.equal(warnings.filter(w => w.includes('falling back')).length, 0);
  console.log('Checkpoint requests:', commands.length, 'Broadcast HTTP requests:', requests.filter(r => r.method === 'POST' && /\/broadcast$/.test(r.url)).length);
} catch (error) {
  if (cdp && gm) console.error('GM at failure:', await cdp.evaluate(gm, 'document.body.innerText').catch(() => 'unavailable'));
  if (cdp && gm) console.error('Session identity bounds:', await cdp.evaluate(gm, `(()=>{const s=JSON.parse(localStorage.getItem('wotct_phone_'+location.pathname.split('/').pop())??'null')?.session;return s?{mode:s.mode,targets:s.pendingTargetPlayerIds?.length,completionIdentityLength:(s.id+':'+s.mode+':'+(s.pendingTargetPlayerIds??[]).join(':')).length}:null})()`).catch(() => null));
  console.error('Observed checkpoint requests:', commands.length, 'console errors:', errors, 'fallback warnings:', warnings.filter(w => w.includes('falling back')).length);
  throw error;
} finally {
  await closeBrowser(cdp, browser); if (environment && roomId) await environment.rest(`rooms?id=eq.${roomId}`, { method: 'DELETE' });
  if (vite?.close) await vite.close(); else if (vite?.httpServer) await new Promise(done => vite.httpServer.close(done));
  if (lan) await lan.close(); await removeBrowserRunDirectory(temporary, 'wotct-phase8c-');
}
