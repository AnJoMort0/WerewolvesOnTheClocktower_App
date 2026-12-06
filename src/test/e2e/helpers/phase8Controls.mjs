import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { writeFileSync } from "node:fs";

export async function captureControlEvidence(cdp, page, name) {
  const screenshot = await cdp.call("Page.captureScreenshot", { format: "png" }, page);
  writeFileSync(`.build/phase8-slice5-${name}.png`, Buffer.from(screenshot.data, "base64"));
}

export async function verifyFloatingControls(cdp, gm, openTarget, dismiss, actionId) {
  for (const width of [1280, 640, 390]) {
    await cdp.call("Emulation.setDeviceMetricsOverride", { width, height: 700, deviceScaleFactor: 1, mobile: false }, gm);
    await openTarget();
    const category = `[...document.querySelectorAll('[data-context-ids]')].find(b=>JSON.parse(b.dataset.contextIds).includes(${JSON.stringify(actionId)}))`;
    await cdp.wait(gm, `!!(${category})`);
    await delay(250); // Measure settled geometry, after the existing root opening animation.
    const before = await cdp.evaluate(gm, "document.querySelector('[data-context-root]').getBoundingClientRect().toJSON()");
    await cdp.evaluate(gm, `(${category}).focus();(${category}).dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))`);
    await cdp.wait(gm, "!!document.querySelector('[data-context-submenu]') && document.activeElement?.hasAttribute('data-context-action')");
    await delay(250);
    const geometry = await cdp.evaluate(gm, `(()=>{const root=document.querySelector('[data-context-root]').getBoundingClientRect(),panel=document.querySelector('[data-context-submenu]').getBoundingClientRect(),trigger=(${category}).getBoundingClientRect();return {root:root.toJSON(),panel:panel.toJSON(),trigger:trigger.toJSON(),viewport:innerWidth}})()`);
    console.log("Context geometry", width, JSON.stringify({ before, ...geometry }));
    await captureControlEvidence(cdp, gm, `controls-${width}`);
    for (const key of ["x", "y", "width", "height"]) assert.ok(Math.abs(geometry.root[key] - before[key]) < 1, `submenu moved parent: ${width}/${key}`);
    assert.ok(geometry.panel.x >= 7 && geometry.panel.right <= width - 7, `submenu left viewport at ${width}`);
    if (width === 1280) {
      assert.ok(geometry.panel.x >= geometry.root.right - 1 || geometry.panel.right <= geometry.root.x + 1, "desktop submenu overlaps parent");
      assert.ok(Math.abs(geometry.panel.y - geometry.trigger.y) < 2, "submenu is detached from its entry");
    }
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", windowsVirtualKeyCode: 27 }, gm);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", windowsVirtualKeyCode: 27 }, gm);
    await cdp.wait(gm, "!document.querySelector('[data-context-submenu]') && !!document.querySelector('[data-context-root]') && document.activeElement?.hasAttribute('data-context-category')");
    await dismiss();
  }
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }, gm);
  console.log("PASS floating controls: stable parent, adjacent desktop entry, viewport collision, ArrowRight/Escape focus at 1280/640/390px");
}

/** Actual script gesture, wheel/edge scrolling and circle hit testing. No gameplay injection. */
export async function dragScriptToCircle(cdp, gm, targetName, sourceId, touch = false) {
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 1000, height: 650, deviceScaleFactor: 1, mobile: false }, gm);
  await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: touch, maxTouchPoints: 1 }, gm);
  const source = `document.querySelector('[data-phone-mode="evil-witch-poison"]').closest('[draggable=true]')`;
  const target = `document.querySelector('button[data-drag-handle][aria-label=${JSON.stringify(targetName)}]')`;
  const point = await cdp.evaluate(gm, `(()=>{const source=${source};source.scrollIntoView({block:'center'});const r=source.getBoundingClientRect();window.phase8DragEvents=[];window.phase8RecordDrag=e=>window.phase8DragEvents.push({type:e.type,action:e.dataTransfer.getData('action'),source:e.dataTransfer.getData('sourcePlayerId'),script:e.dataTransfer.getData('fromScriptLine')});document.addEventListener('dragstart',window.phase8RecordDrag);document.addEventListener('drop',window.phase8RecordDrag);return {x:r.x+30,y:r.y+r.height/2}})()`);
  const startScroll = await cdp.evaluate(gm, "scrollY");
  if (touch) {
    await cdp.evaluate(gm, "window.phase8TouchTrace=[];window.phase8TouchRecorder=e=>{window.phase8TouchTrace.push({type:e.type,x:e.clientX??e.changedTouches?.[0]?.clientX,y:e.clientY??e.changedTouches?.[0]?.clientY,scroll:scrollY,target:e.target.closest?.('button')?.getAttribute('aria-label')??e.target.tagName,prevented:e.defaultPrevented});window.phase8TouchTrace=window.phase8TouchTrace.slice(-12)};['touchmove','dragenter','dragover','dragend'].forEach(type=>document.addEventListener(type,window.phase8TouchRecorder))");
    await cdp.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...point, id: 1 }] }, gm);
    await delay(350);
    await cdp.call("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: point.x + 15, y: point.y - 20, id: 1 }] }, gm);
    await delay(200);
    assert.ok(await cdp.evaluate(gm, "window.phase8DragEvents.some(e=>e.type==='dragstart')"), "touch hold did not start the real script drag");
    await cdp.call("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: point.x + 15, y: 8, id: 1 }] }, gm);
    await cdp.wait(gm, `scrollY < ${startScroll - 30}`);
    // The existing touch polyfill scrolls while the held pointer stays at the edge.
    await cdp.wait(gm, `(()=>{const r=${target}?.getBoundingClientRect();return r&&r.y>25&&r.bottom<innerHeight-20})()`);
    // Leave the edge before measuring the drop target, so it stops moving under the finger.
    await cdp.call("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 500, y: 325, id: 1 }] }, gm);
    await delay(250);
  } else {
    // Cancelling the same real line must publish no drop and leave no drag image.
    await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...point }, gm);
    await cdp.call("Input.dispatchMouseEvent", { type: "mousePressed", ...point, button: "left", buttons: 1, clickCount: 1 }, gm);
    await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: point.x + 15, y: point.y - 15, buttons: 1 }, gm);
    await cdp.wait(gm, "!!document.querySelector('.pointer-drag-image')");
    const preview = await cdp.evaluate(gm, "document.querySelector('.pointer-drag-image').getBoundingClientRect().toJSON()");
    const pointer = { x: point.x + 15, y: point.y - 15 };
    assert.ok(preview.left <= pointer.x && preview.right >= pointer.x && preview.top <= pointer.y && preview.bottom >= pointer.y,
      'the preview is detached from the grab point');
    await cdp.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", windowsVirtualKeyCode: 27 }, gm);
    await cdp.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", windowsVirtualKeyCode: 27 }, gm);
    await cdp.call("Input.dispatchMouseEvent", { type: "mouseReleased", ...point, button: "left", buttons: 0, clickCount: 1 }, gm);
    await cdp.wait(gm, "!document.querySelector('.pointer-drag-image')");
    assert.equal(await cdp.evaluate(gm, "window.phase8DragEvents.some(e=>e.type==='drop')"), false);
    await cdp.evaluate(gm, "window.phase8DragEvents=[]");
    await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...point }, gm);
    await cdp.call("Input.dispatchMouseEvent", { type: "mousePressed", ...point, button: "left", buttons: 1, clickCount: 1 }, gm);
    await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: point.x + 15, y: point.y - 15, buttons: 1 }, gm);
    await cdp.wait(gm, "!!document.querySelector('.pointer-drag-image')");
    for (let count = 0; count < 20; count++) {
      const visible = await cdp.evaluate(gm, `(()=>{const r=${target}?.getBoundingClientRect();return r&&r.y>25&&r.bottom<innerHeight-20})()`);
      if (visible) break;
      await cdp.call("Input.dispatchMouseEvent", { type: "mouseWheel", ...point, buttons: 1, deltaX: 0, deltaY: -350 }, gm);
      await delay(150);
    }
    assert.ok(await cdp.evaluate(gm, `scrollY < ${startScroll - 30}`), "wheel/trackpad did not scroll during script drag");
    const scrolledPreview = await cdp.evaluate(gm, "document.querySelector('.pointer-drag-image').getBoundingClientRect().toJSON()");
    assert.ok(scrolledPreview.left <= point.x + 15 && scrolledPreview.right >= point.x + 15
      && scrolledPreview.top <= point.y - 15 && scrolledPreview.bottom >= point.y - 15, 'scrolling detached the preview from the pointer');
  }
  const destination = await cdp.evaluate(gm, `(()=>{const r=${target}.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  console.log("Drag destination", touch, destination, await cdp.evaluate(gm, `document.elementFromPoint(${destination.x},${destination.y})?.closest('button')?.getAttribute('aria-label')`));
  assert.ok(destination.y > 0 && destination.y < 650, "circle target remained outside the viewport");
  if (touch) {
    await cdp.call("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...destination, id: 1 }] }, gm);
    await delay(250);
    await cdp.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }, gm);
    await delay(400);
    if (!await cdp.evaluate(gm, "window.phase8DragEvents.some(e=>e.type==='drop')")) console.log("Touch trace", await cdp.evaluate(gm, "JSON.stringify({events:window.phase8DragEvents,trace:window.phase8TouchTrace,scroll:scrollY})"));
    await cdp.evaluate(gm, "['touchmove','dragenter','dragover','dragend'].forEach(type=>document.removeEventListener(type,window.phase8TouchRecorder))");
  } else {
    await cdp.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...destination, buttons: 1 }, gm);
    await delay(80);
    const geometry = await cdp.evaluate(gm, `(()=>{const r=document.querySelector('.pointer-drag-image').getBoundingClientRect();return {rect:r.toJSON(),hit:document.elementFromPoint(${destination.x},${destination.y})?.closest('button')?.getAttribute('aria-label')}})()`);
    assert.ok(geometry.rect.left <= destination.x && geometry.rect.right >= destination.x
      && geometry.rect.top <= destination.y && geometry.rect.bottom >= destination.y, 'preview detached before drop');
    assert.equal(geometry.hit, targetName, 'the preview intercepted or displaced the actual pointer drop target');
    await cdp.call("Input.dispatchMouseEvent", { type: "mouseReleased", ...destination, button: "left", buttons: 0, clickCount: 1 }, gm);
  }
  await cdp.wait(gm, "window.phase8DragEvents.some(e=>e.type==='drop')");
  const events = await cdp.evaluate(gm, "window.phase8DragEvents");
  for (const event of events) assert.deepEqual({ action: event.action, source: event.source, script: event.script }, { action: "poison", source: sourceId, script: "1" });
  await cdp.evaluate(gm, "document.removeEventListener('dragstart',window.phase8RecordDrag);document.removeEventListener('drop',window.phase8RecordDrag)");
  await cdp.call("Emulation.setTouchEmulationEnabled", { enabled: false }, gm);
  await cdp.call("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }, gm);
  console.log(`PASS actual script → circle ${touch ? "touch hold/edge" : "mouse wheel/trackpad"} drag retained source/action/script identity`);
}
