// Render the owner's 16-character example using a disposable offline room.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, deliverFixtureRoles, openBrowser, readLanCheckpoint, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const before = process.argv.includes("--before");
const temporary = await mkdtemp(resolve(tmpdir(), "wotct-visual-corrections-"));
const output = resolve(".build/verification/gm-visual-corrections", before ? "before" : "after");
const errors = [], externalRequests = [];
let base, lan, browser, cdp;
try {
  await mkdir(output, { recursive: true });
  lan = createLanServer({ distDir: resolve(".build/app"), dataDir: resolve(temporary, "data"), joinBaseUrl: () => base });
  await new Promise(done => lan.server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${lan.server.address().port}`;
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests }));
  const gm = await cdp.page(base);
  const size = (width, height) => cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, gm);
  await size(1440, 1100);
  await cdp.evaluate(gm, "localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','default')");
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, "Start LAN game");
  await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=beginner]')");
  const roomId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
  const query = async body => {
    const result = await fetch(base + "/api/lan/query", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json());
    assert.equal(result.error, null);
    return result.data;
  };
  const roles = ["v31", "x01", "e03", "v30", "v08b", "v25", "v08", "e01", "e04", "v04", "m08", "m06", "m07", "v03", "m11", "e02"];
  const players = await query({ table: "players", operation: "insert", values: roles.map((_, seat_position) => ({ room_id: roomId, name: "Teste" + (seat_position + 1), seat_position })) });
  const assignments = Object.fromEntries(players.map(p => [p.id, roles[p.seat_position]]));
  await cdp.click(gm, "Confirm & Assign Roles");
  await deliverFixtureRoles(cdp, gm, roomId, assignments);
  await cdp.wait(gm, "document.body.innerText.includes('End Night 1') && !document.querySelector('[aria-busy=true]')");
  await cdp.wait(gm, "!document.querySelector('[data-sonner-toast]')");

  async function screenshot(name, full = false) {
    await cdp.evaluate(gm, "document.fonts.ready");
    await delay(350);
    const metrics = await cdp.call("Page.getLayoutMetrics", {}, gm);
    const clip = full ? { x: 0, y: 0, width: metrics.cssContentSize.width, height: metrics.cssContentSize.height, scale: 1 } : undefined;
    const result = await cdp.call("Page.captureScreenshot", { format: "png", captureBeyondViewport: full, ...(clip ? { clip } : {}) }, gm);
    await writeFile(resolve(output, name + ".png"), Buffer.from(result.data, "base64"));
  }
  const toolbar = "[aria-label^='Choose skinpack:']";
  await cdp.evaluate(gm, "window.scrollTo(0,0)");
  await screenshot("gm-room", true);
  await cdp.evaluate(gm, "document.querySelector('[data-script-line]').scrollIntoView({block:'start'})");
  await screenshot("night-script-roster");
  assert.ok(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-script-actions] button')].every(button=>!!button.querySelector('img, svg.lucide-smartphone'))"));
  assert.equal(await cdp.evaluate(gm, "document.querySelectorAll('[data-character-property=appears-good]').length"), 2);
  await cdp.evaluate(gm, "document.querySelector('[data-gm-controls=presentation] button[aria-pressed]').click()");
  await cdp.wait(gm, "!!document.querySelector('[data-secret-mode-indicator]')");
  await cdp.evaluate(gm, "window.scrollTo(0,document.body.scrollHeight)");
  assert.ok(await cdp.evaluate(gm, "(()=>{const r=document.querySelector('[data-secret-mode-indicator]').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()"));
  await screenshot("secret-mode-floating");
  await cdp.evaluate(gm, "document.querySelector('[data-gm-controls=presentation] button[aria-pressed]').click()");
  await cdp.wait(gm, "!document.querySelector('[data-secret-mode-indicator]')");
  await cdp.evaluate(gm, `window.scrollTo(0,0);document.querySelector(${JSON.stringify(toolbar)}).click()`);
  await cdp.wait(gm, "!!document.querySelector('[role=dialog]')");
  await screenshot("skin-collapsed");
  if (before) {
    await cdp.evaluate(gm, "document.querySelector('[role=dialog] select').focus()");
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown", code: "ArrowDown", modifiers: 1 }, gm);
    await screenshot("skin-expanded");
  } else {
    // The selector opens with keyboard input, exposes the two distinct base artworks,
    // and keeps the surrounding popover usable after selection.
    const selector = "document.querySelector('[data-skin-preferences] [role=combobox]')";
    await cdp.evaluate(gm, selector + ".focus()");
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown", code: "ArrowDown" }, gm);
    await cdp.wait(gm, "document.querySelectorAll('[role=option]').length===2");
    assert.equal(await cdp.evaluate(gm, "new Set([...document.querySelectorAll('[role=option] img')].map(img=>img.src)).size"), 2);
    await screenshot("skin-expanded");
    await cdp.evaluate(gm, "document.querySelectorAll('[role=option]')[1].click()");
    await cdp.wait(gm, "localStorage.getItem('preferred_skin_pack')==='thiercelieux' && !!document.querySelector('[data-skin-preferences]')");
    assert.ok(await cdp.evaluate(gm, selector + ".querySelector('img').src.includes('e04_thiercelieux')"));
    for (const [suffix, storage] of [["seasonal", "seasonal_skins_enabled"], ["flexible", "flexible_skins_enabled"]]) {
      await cdp.evaluate(gm, `document.querySelector('[data-skin-preferences] button[id$="-${suffix}"]').click()`);
      assert.equal(await cdp.evaluate(gm, `localStorage.getItem('${storage}')`), "false");
    }
    await cdp.evaluate(gm, "document.querySelector('[data-skin-preferences] button[id$=\"-seasonal\"]').click()");
    assert.equal(await cdp.evaluate(gm, "localStorage.getItem('seasonal_skins_enabled')"), "true");
    assert.equal(await cdp.evaluate(gm, "localStorage.getItem('flexible_skins_enabled')"), "false");
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);
    await cdp.wait(gm, "!document.querySelector('[data-skin-preferences]')");

    const seat = name => `document.querySelector('[data-seated-player="${players.find(p => p.name === name).id}"]')`;
    const roster = name => `document.querySelector('[data-roster-player="${players.find(p => p.name === name).id}"]')`;
    const script = "[...document.querySelectorAll('[data-script-line]')].find(line=>line.innerText.includes('Shepherd'))";
    const chargeControls = [seat("Teste4"), roster("Teste4"), script].map(surface => `(${surface}).querySelectorAll('[data-power-use]')`);
    for (const controls of chargeControls) {
      assert.deepEqual(await cdp.evaluate(gm, `[...${controls}].map(b=>[b.offsetWidth,b.offsetHeight,getComputedStyle(b).borderColor])`), [[12, 12, "rgb(96, 165, 250)"], [12, 12, "rgb(96, 165, 250)"]]);
      assert.equal(await cdp.evaluate(gm, `${controls}[1].getBoundingClientRect().left-${controls}[0].getBoundingClientRect().right`), 3);
    }
    await cdp.evaluate(gm, chargeControls[0] + "[0].click()");
    for (const controls of chargeControls) {
      await cdp.wait(gm, controls + "[0].getAttribute('aria-checked')==='true'");
      assert.equal(await cdp.evaluate(gm, `getComputedStyle(${controls}[0]).backgroundColor`), "rgb(59, 130, 246)");
    }
    await cdp.evaluate(gm, "window.scrollTo(0,0)");
    await screenshot("checked-uses", true);
    await cdp.evaluate(gm, chargeControls[2] + "[0].click()");
    for (const controls of chargeControls) await cdp.wait(gm, controls + "[0].getAttribute('aria-checked')==='false'");

    const openStatus = async () => {
      await cdp.evaluate(gm, seat("Teste1") + ".querySelector('button[data-drag-handle]').click()");
      await cdp.wait(gm, "!!document.querySelector('[data-context-root]')");
    };
    await openStatus();
    assert.equal(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-context-ids]')].some(b=>b.dataset.contextIds.includes('clothing:'))"), false);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);
    const row = roster("Teste1");
    const assignRole = async role => {
      await cdp.evaluate(gm, row + ".querySelector('[role=combobox]').click()");
      const option = `[...document.querySelectorAll('[role=option]')].find(e=>e.textContent.trim().startsWith('${role}.'))`;
      await cdp.wait(gm, `!!(${option})`);
      await cdp.evaluate(gm, `(${option}).click()`);
      await cdp.wait(gm, row + `.querySelector('[role=combobox]').textContent.includes('${role}.') && !document.querySelector('[aria-busy=true]')`);
    };
    await assignRole("v20"); // Housemaid does not enable clothing-state editing.
    await openStatus();
    assert.equal(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-context-ids]')].some(b=>b.dataset.contextIds.includes('clothing:'))"), false);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);
    await assignRole("a07");
    await openStatus();
    assert.equal(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-context-ids]')].some(b=>b.dataset.contextIds.includes('clothing:clothes_damaged'))"), true);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);
    await cdp.call("Page.reload", {}, gm);
    await cdp.wait(gm, "document.body.innerText.includes('End Night 1') && !document.querySelector('[aria-busy=true]')");
    await openStatus();
    assert.ok(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-context-ids]')].some(b=>b.dataset.contextIds.includes('clothing:clothes_damaged'))"));
    await cdp.contextAction(gm, "manual-permanent::manual");
    await cdp.wait(gm, `(${readLanCheckpoint(roomId)}).then(r=>r.checkpoint.state.permanentlyDead.includes('${players.find(p=>p.name==="Teste1").id}') && !document.querySelector('[aria-busy=true]'))`);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);
    await cdp.wait(gm, "!document.querySelector('[data-context-root]')");
    await openStatus();
    assert.ok(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-context-ids]')].some(b=>b.dataset.contextIds.includes('clothing:clothes_damaged'))"));
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);

    for (const [language, label] of [["en", "Narrator emblem"], ["pt", "Emblema do Narrador"], ["fr", "Emblème du Narrateur"]]) {
      await query({ table: "rooms", operation: "update", filters: [["id", roomId]], values: { language } });
      await cdp.wait(gm, `!!document.querySelector('button[aria-label="${label}"]')`);
      for (const width of [320, 390, 1440]) {
        await size(width, width === 320 ? 740 : width === 390 ? 844 : 1100);
        await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: width < 500, maxTouchPoints: 1 }, gm);
        await delay(350);
        assert.ok(await cdp.evaluate(gm, "document.documentElement.scrollWidth<=innerWidth"));
        const failures = await cdp.evaluate(gm, `[...document.querySelectorAll('[data-script-line]')].flatMap(line=>{
          const text=line.querySelector('[data-script-text]').getBoundingClientRect();
          const completion=line.querySelector('[data-line-checkbox]').getBoundingClientRect();
          const actions=line.querySelector('[data-script-actions]');
          const uses=line.querySelector('[data-script-uses]');
          return (text.right>completion.left || (actions && Math.abs(actions.getBoundingClientRect().top+actions.getBoundingClientRect().height/2-completion.top-completion.height/2)>1)
            || (uses.children.length && Math.abs(uses.getBoundingClientRect().left-text.left)>1)) ? [line.innerText] : [];
        })`);
        assert.deepEqual(failures, [], `${language} ${width} script layout`);
        assert.ok(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-power-use]')].every(b=>getComputedStyle(b).borderColor==='rgb(96, 165, 250)' || b.getAttribute('aria-checked')==='true')"));
        await cdp.evaluate(gm, "document.querySelector('[data-script-line]').scrollIntoView({block:'start'})");
        await screenshot(`${language}-${width}-script`);
        if (width === 390) {
          await cdp.evaluate(gm, roster("Teste4") + ".scrollIntoView({block:'center'})");
          await screenshot(`${language}-${width}-roster`);
          await cdp.evaluate(gm, seat("Teste4") + ".scrollIntoView({block:'center'})");
          await screenshot(`${language}-${width}-circle`);
        }
        await cdp.evaluate(gm, "window.scrollTo(0,0);document.querySelector('button:has(svg.lucide-shirt)').click()");
        await cdp.wait(gm, "!!document.querySelector('[data-skin-preferences]')");
        assert.ok(await cdp.evaluate(gm, "(()=>{const r=document.querySelector('[data-skin-preferences]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"));
        await screenshot(`${language}-${width}-skin`);
        await cdp.evaluate(gm, selector + ".focus()");
        await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown", code: "ArrowDown" }, gm);
        await cdp.wait(gm, "document.querySelectorAll('[role=option]').length===2");
        assert.ok(await cdp.evaluate(gm, "(()=>{const r=document.querySelector('[role=listbox]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"));
        await screenshot(`${language}-${width}-skin-expanded`);
        await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);
        await cdp.wait(gm, "!document.querySelector('[role=listbox]')");
        await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);
        await cdp.wait(gm, "!document.querySelector('[data-skin-preferences]')");
      }
    }
    // Reset clears the old assignment and the successor game's roster controls
    // derive from its own confirmed assignments.
    cdp.socket.addEventListener("message", ({ data }) => {
      const event = JSON.parse(data);
      if (event.method === "Page.javascriptDialogOpening" && event.sessionId === gm) {
        void cdp.call("Page.handleJavaScriptDialog", { accept: true }, gm);
      }
    });
    await cdp.evaluate(gm, "document.querySelectorAll('[data-gm-controls=room] button')[1].click()");
    await cdp.wait(gm, `location.pathname.startsWith('/gm/') && !location.pathname.endsWith('${roomId}')`);
    const successorId = await cdp.evaluate(gm, "location.pathname.split('/').pop()");
    await query({ table: "rooms", operation: "update", filters: [["id", successorId]], values: { language: "en" } });
    await cdp.wait(gm, "!!document.querySelector('input[data-game-mode=beginner]')");
    await cdp.click(gm, "Confirm & Assign Roles");
    await deliverFixtureRoles(cdp, gm, successorId, assignments);
    await cdp.wait(gm, "document.body.innerText.includes('End Night 1') && !document.querySelector('[aria-busy=true]')");
    await openStatus();
    assert.equal(await cdp.evaluate(gm, "[...document.querySelectorAll('[data-context-ids]')].some(b=>b.dataset.contextIds.includes('clothing:'))"), false);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);
    await size(390, 844);
    await cdp.wait(gm, "!document.querySelector('[data-sonner-toast]')");
    await cdp.evaluate(gm, "document.querySelector('[data-gm-controls=reference] button:has(svg.lucide-book-open)').click()");
    const rulebookSkin = "document.querySelector('[role=dialog] [data-rulebook-skin-select=a02] [role=combobox]')";
    await cdp.wait(gm, `!!(${rulebookSkin})`);
    await delay(350);
    await delay(250);
    await cdp.evaluate(gm, `${rulebookSkin}.scrollIntoView({block:'center',behavior:'instant'}); ${rulebookSkin}.focus({preventScroll:true})`);
    await cdp.wait(gm, `(()=>{const r=${rulebookSkin}.getBoundingClientRect();return r.top>0&&r.bottom<innerHeight})()`);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown", code: "ArrowDown" }, gm);
    await cdp.wait(gm, "document.querySelectorAll('[role=option][data-skin-value]').length===9");
    await screenshot("rulebook-modal-role-variants");
    assert.ok(await cdp.evaluate(gm, "(()=>{const r=document.querySelector('[role=listbox]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&r.top>=0})()"));
    await cdp.evaluate(gm, "document.querySelector('[role=option][data-skin-value=\"dynamic:default:solo\"]').click()");
    await cdp.wait(gm, `${rulebookSkin}.textContent.includes('Default · Flexible: solo') && !document.querySelector('[role=listbox]')`);
    await cdp.evaluate(gm, `${rulebookSkin}.focus()`);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowDown", code: "ArrowDown" }, gm);
    await cdp.wait(gm, "!!document.querySelector('[role=listbox]')");
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape" }, gm);
    await cdp.wait(gm, `!!(${rulebookSkin}) && !document.querySelector('[role=listbox]')`);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  console.log("PASS visual captures in " + output);
} finally {
  await closeBrowser(cdp, browser);
  await lan?.close();
  await removeBrowserRunDirectory(temporary, "wotct-visual-corrections-");
}
