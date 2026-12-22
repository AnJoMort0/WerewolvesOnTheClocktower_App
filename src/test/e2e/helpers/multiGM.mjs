import assert from "node:assert/strict";

/** Recovery through the ordinary entry flow in a new storage context. */
export async function recoverIndependentGM(cdp, base, code, roomId) {
  const page = await cdp.page(base);
  await cdp.evaluate(page, "localStorage.setItem('preferred_language','en');window.beforeRecoveryReload=true");
  await cdp.call("Page.reload", {}, page);
  await cdp.wait(page, "!window.beforeRecoveryReload && !!document.querySelector('#home-room-code')");
  await cdp.evaluate(page, "document.querySelector('#home-room-code').focus()");
  await cdp.call("Input.insertText", { text: code }, page);
  await cdp.click(page, "Recover as GM");
  await cdp.wait(page, "!!document.querySelector('[role=dialog]')");
  await cdp.click(page, "Confirm");
  await cdp.wait(page, "location.pathname==='/gm/" + roomId + "' && !!document.querySelector('.gm-layout') && !document.querySelector('[aria-busy=true]')");
  assert.equal(await cdp.evaluate(page, "localStorage.getItem('wotct_current_player_session')"), null);
  return page;
}
