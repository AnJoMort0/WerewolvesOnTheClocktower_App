// Render the shared component in isolation; no room, transport or gameplay state.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createServer } from "vite";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary = await mkdtemp(resolve(tmpdir(), "wotct-phase-foundation-"));
const output = resolve(".build/verification/phase-atmosphere/foundation");
const errors = [], externalRequests = [];
let vite, browser, cdp;
try {
  await mkdir(output, { recursive: true });
  await writeFile(resolve(output, "fixture.html"), `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module">
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { PhaseAtmosphere } from '/src/components/game/PhaseAtmosphere.tsx';
    import '/src/index.css';
    const root = createRoot(document.getElementById('root'));
    window.paintPhase = (phase, count = 0, emphasis = "character") => root.render(React.createElement(PhaseAtmosphere, {
      phase, cycle: 1, emphasis, entries: Array.from({length: count}, (_, id) => ({
        id: String(id), cycle: 1, kind: phase === "day" ? "dawn" : "execution", name: "Public"
      })), className:'min-h-screen flex flex-col items-center justify-center gap-6 p-4'},
      React.createElement('h1', {className:'font-display text-3xl'}, 'Werewolves on the Clocktower'),
      React.createElement('div', {className:'phase-indicator rounded-lg border p-4 font-display'}, phase || 'Waiting'),
      React.createElement('button', {className:'bg-card text-foreground border rounded-lg p-4'}, 'Stable game control')));
    window.paintPhase(null);
  </script></body></html>`);
  vite = await createServer({ configFile: "config/vite.config.ts", server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
  await vite.listen();
  const base = `http://127.0.0.1:${vite.httpServer.address().port}`;
  ({ browser, cdp } = await openBrowser(requireBrowser(), temporary, { base, errors, externalRequests }));
  const page = await cdp.page(`${base}/.build/verification/phase-atmosphere/foundation/fixture.html`);
  const stable = () => cdp.evaluate(page, "getComputedStyle(document.querySelector('button')).backgroundColor");
  const originalCard = await stable();
  for (const width of [320, 768, 1440]) {
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 500 }, page);
    for (const phase of ["night", "day", "tribunal"]) {
      await cdp.evaluate(page, `window.paintPhase('${phase}')`);
      await cdp.wait(page, `document.querySelector('[data-phase]')?.dataset.phase==='${phase}'`);
      await cdp.wait(page, `getComputedStyle(document.querySelector('[data-phase-layer=${phase}]')).opacity==='1'`);
      assert.equal(await cdp.evaluate(page, `getComputedStyle(document.querySelector('[data-phase-layer=${phase}]')).opacity`), "1");
      assert.equal(await stable(), originalCard, "phase changed the functional card palette");
      assert.equal(await cdp.evaluate(page, "document.documentElement.scrollWidth<=innerWidth"), true);
      assert.equal(await cdp.evaluate(page, "getComputedStyle(document.querySelector('.phase-atmosphere__sky')).pointerEvents"), "none");
      await writeFile(resolve(output, `${phase}-${width}.png`), Buffer.from((await cdp.call("Page.captureScreenshot", {}, page)).data, "base64"));
    }
  }
  await cdp.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }, page);
  const overlay = "getComputedStyle(document.querySelector('.phase-atmosphere__sky'),'::after')";
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 768, height: 540, deviceScaleFactor: 1, mobile: false }, page);
  for (const phase of ["day", "tribunal"]) {
    let previous = -1;
    for (const count of [0, 1, 2, 3]) {
      await cdp.evaluate(page, `window.paintPhase('${phase}',${count},'public')`);
      const level = [phase === "day" ? "clear" : undefined, "somber", "heavy", "severe"][count];
      await cdp.wait(page, `document.querySelector('[data-phase="${phase}"]')?.dataset.publicMood===${JSON.stringify(level)}`);
      const opacity = Number(await cdp.evaluate(page, overlay + ".opacity"));
      assert.ok(opacity > previous);
      previous = opacity;
      assert.equal(await stable(), originalCard);
      await writeFile(resolve(output, phase + "-public-" + count + ".png"), Buffer.from((await cdp.call("Page.captureScreenshot", {}, page)).data, "base64"));
    }
  }
  assert.equal(await cdp.evaluate(page, overlay + ".transitionDuration"), "0s");
  await cdp.evaluate(page, "window.paintPhase('night')");
  await cdp.wait(page, "document.querySelector('[data-phase]')?.dataset.phase==='night'");
  assert.equal(await cdp.evaluate(page, "getComputedStyle(document.querySelector('[data-phase-layer=night]')).transitionDuration"), "0s");
  assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
  console.log("PASS phase foundation: actual React rendering, three palettes at 320/768/1440px, stable cards, passive layers, reduced motion, zero external requests.");
} finally {
  await closeBrowser(cdp, browser); await vite?.close();
  await removeBrowserRunDirectory(temporary, "wotct-phase-foundation-");
}
