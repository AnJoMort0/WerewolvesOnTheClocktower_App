import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createServer } from "vite";
import { openBrowser, closeBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = mkdtempSync(resolve(tmpdir(), "wotct-playtest-"));
const errors = [], externalRequests = [];
let browser, cdp;
const vite = await createServer({ configFile: "config/vite.config.ts", cacheDir: resolve(temporary, "vite-cache"), server: { host: "127.0.0.1", port: 4193, strictPort: true, hmr: false },
  optimizeDeps: { entries: ["src/test/e2e/playtest-corrections.fixture.tsx"] } });
try {
  await vite.listen();
  const base = "http://127.0.0.1:4193";
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests }));
  const page = await cdp.page(`${base}/src/test/e2e/playtest-corrections.html?case=targets`);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }, page);
  await cdp.wait(page, "!!document.querySelector('[data-testid=phone-action-map]')");
  const target = name => `[data-testid=phone-action-map] button[aria-label="${name}"]`;
  assert.equal(await cdp.evaluate(page, `document.querySelector('${target("Ghost")}').disabled`), false);
  assert.equal(await cdp.evaluate(page, `getComputedStyle(document.querySelector('${target("Ghost")}')).opacity`), "1");
  assert.equal(await cdp.evaluate(page, `getComputedStyle(document.querySelector('${target("Source")}')).opacity`), "0.55");
  assert.ok(await cdp.evaluate(page, `!!document.querySelector('${target("Source")} img') && !!document.querySelector('${target("Ghost")} svg')`));
  await cdp.evaluate(page, `document.querySelector('${target("Source")}').click()`);
  assert.equal(await cdp.evaluate(page, `document.querySelector('${target("Source")}').getAttribute('aria-pressed')`), "false");
  await cdp.evaluate(page, `document.querySelector('${target("Ghost")}').click()`);
  assert.equal(await cdp.evaluate(page, `document.querySelector('${target("Ghost")}').dataset.selectionState`), "selected");
  await cdp.click(page, "Colossus");
  assert.equal(await cdp.evaluate(page, `document.querySelector('${target("Source")}').disabled`), true);

  console.log("PASS: selection states");
  const santa = await cdp.page(`${base}/src/test/e2e/playtest-corrections.html?case=santa`);
  for (const [code, nice, naughty] of [["EN", "Nice Kid", "Naughty Kid"], ["PT", "Menino bem-comportado", "Menino malcomportado"], ["FR", "Enfant sage", "Enfant pas sage"]]) {
    await cdp.click(santa, code); await cdp.wait(santa, `document.querySelector('[role=status]')?.textContent.includes(${JSON.stringify(naughty)})`);
    await cdp.click(santa, "Change delivered outcome"); await cdp.wait(santa, `document.querySelector('[role=status]')?.textContent.includes(${JSON.stringify(nice)})`);
    assert.ok(await cdp.evaluate(santa, "!!document.querySelector('[role=status] img')"));
    await cdp.click(santa, "Change delivered outcome");
  }
  console.log("PASS: private Santa labels");
  const skins = await cdp.page(`${base}/src/test/e2e/playtest-corrections.html?case=skins`);
  for (const [code, label] of [["EN", "Close seasonal skin notice"], ["PT", "Fechar aviso de skin sazonal"], ["FR", "Fermer l'avertissement de skin saisonnier"]]) {
    await cdp.click(skins, code);
    // The translated notice and selector share exactly the same active language.
    await cdp.wait(skins, `!![...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===${JSON.stringify(label)})`);
    assert.ok(await cdp.evaluate(skins, `!![...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===${JSON.stringify(label)})`));
  }
  console.log("PASS: skin notice languages");
  const raven = await cdp.page(`${base}/src/test/e2e/playtest-corrections.html?case=raven`);
  await cdp.wait(raven, "document.body.innerText.includes('Raven Tamer')");
  const confused = "The Raven is confused.";
  assert.equal(await cdp.evaluate(raven, `document.body.innerText.includes(${JSON.stringify(confused)})`), false);
  await cdp.click(raven, "Poison Raven");
  assert.equal(await cdp.evaluate(raven, `document.body.innerText.includes(${JSON.stringify(confused)})`), false);
  await cdp.click(raven, "Illusion on Evil"); await cdp.wait(raven, `document.body.innerText.includes(${JSON.stringify(confused)})`);
  await cdp.click(raven, "Toggle Evil death"); await cdp.wait(raven, `!document.body.innerText.includes(${JSON.stringify(confused)})`);
  await cdp.click(raven, "Illusion on Good");
  assert.equal(await cdp.evaluate(raven, `document.body.innerText.includes(${JSON.stringify(confused)})`), false);

  console.log("PASS: Raven confusion");
  const warnings = await cdp.page(`${base}/src/test/e2e/playtest-corrections.html?case=warnings`);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 320, height: 480, deviceScaleFactor: 1, mobile: true }, warnings);
  for (let i = 0; i < 6; i++) await cdp.click(warnings, "Add warning");
  await cdp.wait(warnings, "document.querySelectorAll('[data-sonner-toast][data-mounted=true]').length===6");
  const layout = await cdp.evaluate(warnings, "[...document.querySelectorAll('[data-sonner-toast]')].map(t=>({text:t.innerText,top:t.getBoundingClientRect().top,bottom:t.getBoundingClientRect().bottom})).sort((a,b)=>a.top-b.top)");
  for (let i = 1; i < layout.length; i++) assert.ok(layout[i].top >= layout[i-1].bottom, "Feedback overlaps");
  assert.ok(layout.at(-1).text.includes("Feedback 6"), "Newest feedback must be at the bottom");
  assert.ok(await cdp.evaluate(warnings, "(()=>{const r=document.querySelector('[data-sonner-toaster]').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()"));
  await cdp.evaluate(warnings, "[...document.querySelectorAll('[data-sonner-toast]')].find(t=>t.innerText.includes('Feedback 3')).querySelector('button').click()");
  await cdp.wait(warnings, "document.querySelectorAll('[data-sonner-toast]').length===5");
  await cdp.click(warnings, "Add expiring warning");
  await cdp.wait(warnings, "![...document.querySelectorAll('[data-sonner-toast]')].some(t=>t.innerText.includes('Expiring feedback'))");
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log("PASS: shared live/Ghost selection, Santa EN/PT/FR outcomes, active-language skin notice, resolved Raven confusion and bounded readable feedback stacking/dismissal/expiry.");
} finally {
  await closeBrowser(cdp, browser); await vite.close(); await removeBrowserRunDirectory(temporary, "wotct-playtest-");
}
