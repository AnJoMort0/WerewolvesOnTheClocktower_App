import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

/** Load a deterministic assignment through the GM's normal recovery and delivery flow. */
export async function deliverFixtureRoles(cdp, gm, roomId, assignments) {
  const read = readLanCheckpoint(roomId);
  await cdp.wait(gm, `(${read}).then(saved => saved?.checkpoint?.state?.rolesAssigned === true)`);
  await cdp.evaluate(gm, `(async () => {
    const saved = await (${read});
    const checkpoint = saved.checkpoint;
    checkpoint.state.roleAssignments = ${JSON.stringify(assignments)};
    const response = await fetch("/api/lan/rpc", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "commit_gm_checkpoint", args: { p_room_id: ${JSON.stringify(roomId)},
        p_command: { id: "fixture-roles", expectedRevision: saved.revision, checkpoint } } }),
    });
    if ((await response.json()).data?.status !== "saved") throw new Error("Could not save fixture roles.");
  })()`);
  await cdp.call("Page.reload", {}, gm);
  await cdp.click(gm, "Send Roles to Players");
}

export function readLanCheckpoint(roomId) {
  return `fetch("/api/lan/rpc", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "read_gm_checkpoint", args: { p_room_id: ${JSON.stringify(roomId)} } }),
  }).then(response => response.json()).then(result => result.data)`;
}

export function requireBrowser() {
  const path = process.env.LAN_BROWSER ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  if (!existsSync(path)) throw new Error("Set LAN_BROWSER to an installed Edge, Chrome, or Chromium executable.");
  return path;
}

export async function openBrowser(path, temporary, options) {
  const profile = resolve(temporary, "profile");
  const child = spawn(path, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--disable-component-update", "--disable-extensions",
    "--remote-debugging-port=0", `--user-data-dir=${profile}`], { windowsHide: true, stdio: "ignore" });
  let launchError;
  child.once("error", error => { launchError = error; });
  let socket;
  try {
    const portFile = resolve(profile, "DevToolsActivePort");
    for (let attempt = 0; !existsSync(portFile); attempt++) {
      if (launchError) throw new Error("Could not start Chromium", { cause: launchError });
      if (attempt === 100 || child.exitCode !== null) throw new Error("Chromium did not open its debugging port");
      await delay(100);
    }
    const port = Number(readFileSync(portFile, "utf8").split("\n")[0]);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Chromium reported an invalid debugging port");
    const response = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Could not read Chromium debugging information (${response.status})`);
    const { webSocketDebuggerUrl } = await response.json();
    socket = new WebSocket(webSocketDebuggerUrl);
    await new Promise((done, reject) => {
      const signal = AbortSignal.timeout(5000);
      socket.addEventListener("open", done, { once: true, signal });
      socket.addEventListener("error", () => reject(new Error("Could not connect to Chromium")), { once: true, signal });
      signal.addEventListener("abort", () => reject(new Error("Chromium debugging connection timed out")), { once: true });
    });
    return { browser: child, cdp: new CDP(socket, options) };
  } catch (error) {
    socket?.close();
    await closeBrowser(undefined, child);
    throw error;
  }
}

export async function closeBrowser(cdp, browser) {
  if (cdp) {
    if (cdp.socket.readyState === WebSocket.OPEN) {
      try { await cdp.call("Browser.close"); }
      catch { /* The browser may exit before it acknowledges this command. */ }
    }
    cdp.socket.close();
  }
  if (browser?.pid && browser.exitCode === null && browser.signalCode === null) {
    await new Promise(done => { browser.once("exit", done); browser.kill(); });
  }
}

export async function removeBrowserRunDirectory(directory, prefix) {
  const root = await realpath(tmpdir());
  const target = await realpath(directory);
  if (dirname(target) !== root || !basename(target).startsWith(prefix)) {
    throw new Error("Unexpected browser run directory");
  }
  await rm(target, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

class CDP {
  constructor(socket, { base, allowedOrigins = [], interceptRequest = null, errors = [], externalRequests = [] }) {
    this.socket = socket; this.next = 0; this.pending = new Map();
    this.errors = errors;
    socket.addEventListener("close", () => {
      for (const pending of this.pending.values()) {
        clearTimeout(pending.timeout);
        pending.reject(new Error("Chromium disconnected"));
      }
      this.pending.clear();
    });
    socket.addEventListener("message", ({ data }) => {
      const message = JSON.parse(data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        clearTimeout(pending.timeout); this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message)); else pending.resolve(message.result);
      } else if (message.method === "Runtime.exceptionThrown") {
        errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
      } else if (message.method === "Fetch.requestPaused") {
        if (interceptRequest?.(message, this)) return;
        const url = message.params.request.url;
        const remote = /^https?:/.test(url) && ![base, ...allowedOrigins].includes(new URL(url).origin);
        if (remote) externalRequests.push(url);
        void this.call(remote ? "Fetch.failRequest" : "Fetch.continueRequest", {
          requestId: message.params.requestId, ...(remote ? { errorReason: "BlockedByClient" } : {}),
        }, message.sessionId).catch(error => {
          // Reloads can cancel the paused request before the reply reaches Chromium.
          if (socket.readyState === WebSocket.OPEN && error.message !== "Invalid InterceptionId.") {
            errors.push(`Failed to handle a browser request: ${error.message}`);
          }
        });
      }
    });
  }
  call(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++this.next;
      const timeout = setTimeout(() => { this.pending.delete(id); reject(new Error(`Browser timeout: ${method}`)); }, 15000);
      this.pending.set(id, { resolve, reject, timeout });
      try {
        this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
      } catch (error) {
        clearTimeout(timeout);
        this.pending.delete(id);
        reject(error);
      }
    });
  }
  async evaluate(session, expression) {
    const result = await this.call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, session);
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }
  async wait(session, expression, timeout = 15_000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (await this.evaluate(session, expression)) return;
      await delay(100);
    }
    const browserError = this.errors.at(-1);
    throw new Error(`UI timeout: ${expression}\n${await this.evaluate(session, "document.body.innerText")}${browserError ? `\nBrowser error: ${browserError}` : ""}`);
  }
  async click(session, text) {
    const expression = `[...document.querySelectorAll('button')].find(button => !button.disabled
      && !button.closest('[aria-busy="true"]') && button.textContent.trim() === ${JSON.stringify(text)})`;
    await this.wait(session, `(() => {
      const button = ${expression};
      if (!button) return false;
      const collapsed = button.closest('[hidden]');
      if (collapsed) { collapsed.previousElementSibling.click(); return false; }
      button.click();
      return true;
    })()`);
  }
  async revealContextAction(session, id) {
    await this.wait(session, `(() => {
      const button = [...document.querySelectorAll('[data-context-action]')].find(b => b.dataset.contextAction === ${JSON.stringify(id)});
      if (document.querySelector('[aria-busy="true"]')) return false;
      if (!button) {
        const category = [...document.querySelectorAll('[data-context-ids]')].find(b => JSON.parse(b.dataset.contextIds).includes(${JSON.stringify(id)}));
        if (category && category.getAttribute('aria-expanded') !== 'true') category.click();
        return false;
      }
      if (button.disabled) return false;
      const collapsed = button.closest('[hidden]');
      if (collapsed) { collapsed.previousElementSibling.click(); return false; }
      return true;
    })()`);
  }
  async contextAction(session, id) {
    await this.revealContextAction(session, id);
    await this.evaluate(session, `[...document.querySelectorAll('[data-context-action]')].find(b=>b.dataset.contextAction===${JSON.stringify(id)}).click()`);
  }
  async page(url, sharedWith) {
    const browserContextId = sharedWith
      ? (await this.call("Target.getTargetInfo", {}, sharedWith)).targetInfo.browserContextId
      : (await this.call("Target.createBrowserContext")).browserContextId;
    const { targetId } = await this.call("Target.createTarget", { url: "about:blank", browserContextId });
    const { sessionId } = await this.call("Target.attachToTarget", { targetId, flatten: true });
    await this.call("Runtime.enable", {}, sessionId);
    await this.call("Page.enable", {}, sessionId);
    await this.call("Fetch.enable", { patterns: [{ urlPattern: "*" }] }, sessionId);
    await this.call("Page.navigate", { url }, sessionId);
    // A fresh Vite server may still be compiling the app after it serves the HTML.
    await this.wait(sessionId, "!!document.querySelector('#root')?.children.length", 30_000);
    return sessionId;
  }
}

