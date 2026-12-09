// Warning contexts and public/private separation in the real prepared app.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createLanServer } from "../../../server/lan/server.mjs";
import { closeBrowser, openBrowser, removeBrowserRunDirectory, requireBrowser } from "./helpers/browser.mjs";

const temporary=await mkdtemp(resolve(tmpdir(),"wotct-skin-warning-"));
const captures=resolve(".build/verification/skin-warning");
const errors=[],externalRequests=[];
let base,lan,browser,cdp;
try {
  lan=createLanServer({distDir:resolve(".build/app"),dataDir:resolve(temporary,"data"),joinBaseUrl:()=>base});
  await new Promise(done=>lan.server.listen(0,"127.0.0.1",done));base=`http://127.0.0.1:${lan.server.address().port}`;
  ({browser,cdp}=await openBrowser(requireBrowser(),temporary,{base,errors,externalRequests}));
  const notice="document.querySelector('[data-seasonal-skin-notice]')";
  const freezeCalendar="const CalendarDate = Date; globalThis.Date = class extends CalendarDate { constructor(...args) { super(...(args.length ? args : [2026,11,8,12])); } };";
  async function configure(page) {
    await cdp.call("Page.addScriptToEvaluateOnNewDocument",{source:freezeCalendar},page);
    await cdp.evaluate(page,"localStorage.setItem('preferred_language','en');localStorage.setItem('preferred_skin_pack','seasonal');sessionStorage.clear()");
    await cdp.call("Page.reload",{},page);
  }
  const gm=await cdp.page(base);await configure(gm);
  await cdp.wait(gm,"!!document.querySelector('#home-room-code')");
  assert.equal(await cdp.evaluate(gm,`!!${notice}`),false,"no launch warning");
  await cdp.click(gm,"Start LAN game");await cdp.wait(gm,"!!document.querySelector('.game-mode-selector')");
  assert.equal(await cdp.evaluate(gm,`!!${notice}`),false,"no GM waiting-room warning");
  const roomId=await cdp.evaluate(gm,"location.pathname.split('/').pop()");
  async function query(body) {
    const result=await fetch(`${base}/api/lan/query`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}).then(r=>r.json());
    assert.equal(result.error,null);return result.data;
  }
  for(let press=0;press<7;press++)await cdp.evaluate(gm,"document.querySelector('button[aria-label=\"Narrator emblem\"]').click()");
  await cdp.click(gm,"+8 Test Players");await cdp.wait(gm,"document.body.innerText.includes('8 players in the room')");
  const players=await query({table:"players",filters:[["room_id",roomId]]});
  const phone=await cdp.page(`${base}/play/${players[0].id}`);await configure(phone);
  await cdp.wait(phone,"document.body.innerText.includes('Waiting')");
  assert.equal(await cdp.evaluate(phone,`!!${notice}`),false,"no warning before receipt");
  await cdp.click(gm,"Confirm & Assign Roles");await cdp.click(gm,"Send Roles to Players");
  await cdp.wait(phone,`!!${notice}`);
  await mkdir(captures,{recursive:true});
  const labels={en:{title:"Seasonal skin"},pt:{title:"Skin sazonal"},fr:{title:"Skin saisonnier"}};
  async function hide() {
    await cdp.evaluate(phone,"[...document.querySelectorAll('button')].find(b=>b.querySelector('svg.lucide-eye-off') && !b.closest('[data-seasonal-skin-notice]')).click()");
    assert.equal(await cdp.evaluate(phone,`!${notice} && !!document.querySelector('[data-hold-reveal]')`),true,"hide removes warning immediately");
  }
  async function hold(ms) {
    await cdp.call("Page.bringToFront",{},phone);
    await cdp.evaluate(phone,"document.querySelector('[data-hold-reveal]').scrollIntoView({block:'center'})");
    await delay(150);
    const p=await cdp.evaluate(phone,"(()=>{const r=document.querySelector('[data-hold-reveal]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
    await cdp.call("Input.dispatchMouseEvent",{type:"mousePressed",...p,button:"left",buttons:1,clickCount:1},phone);
    await delay(ms);
    await cdp.call("Input.dispatchMouseEvent",{type:"mouseReleased",...p,button:"left",buttons:0,clickCount:1},phone);
  }
  for(const language of ["en","pt","fr"]) {
    await query({table:"rooms",operation:"update",filters:[["id",roomId]],values:{language}});
    await cdp.evaluate(phone,"sessionStorage.clear()");await cdp.call("Page.reload",{},phone);
    await cdp.wait(phone,`!!${notice}`);
    assert.equal(await cdp.evaluate(phone,`${notice}.firstElementChild.textContent`),labels[language].title);
    await cdp.call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false},phone);
    const {data}=await cdp.call("Page.captureScreenshot",{format:"png"},phone);
    await writeFile(resolve(captures,`${language}-receipt.png`),Buffer.from(data,"base64"));
    await hide();
    await cdp.call("Page.reload",{},phone);await cdp.wait(phone,"!!document.querySelector('[data-hold-reveal]')");
    assert.equal(await cdp.evaluate(phone,`!!${notice}`),false,"hidden refresh stays public");
    await hold(500);await delay(1500);
    assert.equal(await cdp.evaluate(phone,`!${notice} && !!document.querySelector('[data-hold-reveal]')`),true,"short reveal hold remains public");
    // Explicit rulebook entry may show its generic warning while retaining the public screen underneath.
    await cdp.evaluate(phone,"document.querySelector('button:has(svg.lucide-book-open)').click()");
    await cdp.wait(phone,`!!${notice}?.closest('[role=dialog]')`);
    await cdp.wait(phone,`(()=>{const b=${notice}.querySelector('button'),r=b.getBoundingClientRect();return r.top>=0 && r.bottom<=innerHeight && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('[data-seasonal-skin-notice]')===${notice}})()`);
    const modalCapture=await cdp.call("Page.captureScreenshot",{format:"png"},phone);
    await writeFile(resolve(captures,`${language}-rulebook.png`),Buffer.from(modalCapture.data,"base64"));
    await cdp.evaluate(phone,`${notice}.querySelector('button').click()`);
    assert.equal(await cdp.evaluate(phone,`!!${notice}`),false);
    await cdp.call("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",code:"Escape",windowsVirtualKeyCode:27},phone);
    await cdp.call("Input.dispatchKeyEvent",{type:"keyUp",key:"Escape",code:"Escape",windowsVirtualKeyCode:27},phone);
    await cdp.wait(phone,"!document.querySelector('[role=dialog]')");
    assert.equal(await cdp.evaluate(phone,"!!document.querySelector('[data-hold-reveal]')"),true);
    await cdp.evaluate(phone,"sessionStorage.clear()");
    await hold(1950);await cdp.wait(phone,`!!${notice} && !document.querySelector('[data-hold-reveal]')`);
    await cdp.call("Page.reload",{},phone);await cdp.wait(phone,`!!${notice}`);
    await cdp.evaluate(phone,`${notice}.querySelector('button').click()`);
    await cdp.call("Page.reload",{},phone);await cdp.wait(phone,"!!document.querySelector('button:has(svg.lucide-eye-off)')");
    assert.equal(await cdp.evaluate(phone,`!!${notice}`),false,"existing session dismissal survives refresh");
    const rulebook=await cdp.page(`${base}/rulebook?lang=${language}`);await configure(rulebook);
    await cdp.wait(rulebook,`!!${notice}`);
    assert.equal(await cdp.evaluate(rulebook,`${notice}.firstElementChild.textContent`),labels[language].title);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(externalRequests,[]);
  console.log("PASS: launch/waiting quiet; seasonal receipt, modal/page rulebook, dismissal/refresh, EN/PT/FR, immediate hide, interrupted and 1.8s reveal holds.");
} finally {await closeBrowser(cdp,browser);await lan?.close();await removeBrowserRunDirectory(temporary,"wotct-skin-warning-");}
