import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

export function localHostedEnvironment(root, port) {
  const status = JSON.parse(execFileSync(process.execPath,
    [resolve(root, "node_modules/supabase/dist/supabase.js"), "status", "-o", "json",
      ...(process.env.LOCAL_SUPABASE_WORKDIR ? ["--workdir", process.env.LOCAL_SUPABASE_WORKDIR] : [])],
    { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
  const key = status.ANON_KEY || status.PUBLISHABLE_KEY;
  let url;
  try { url = new URL(status.API_URL); }
  catch { throw new Error("The local Supabase API URL is unavailable."); }
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port || url.username || url.password
    || url.pathname !== "/" || url.search || url.hash || typeof key !== "string" || !key) {
    throw new Error("A loopback Supabase API and local publishable key are required.");
  }
  const api = url.origin;
  const base = `http://127.0.0.1:${port}`;
  async function rest(path, init = {}) {
    const response = await fetch(`${api}/rest/v1/${path}`, {
      ...init,
      headers: { apikey: key, Authorization: `Bearer ${key}`,
        "Content-Type": "application/json", Prefer: "return=representation", ...init.headers },
    });
    if (!response.ok) throw new Error(`Local REST ${response.status}: ${await response.text()}`);
    const body = await response.text();
    return body ? JSON.parse(body) : null;
  }

  async function start(previewDir) {
    const cli = resolve(root, "node_modules/vite/bin/vite.js");
    const env = { ...process.env, VITE_SUPABASE_URL: api, VITE_SUPABASE_PUBLISHABLE_KEY: key,
      VITE_PUBLIC_APP_URL: base };
    if (previewDir) {
      execFileSync(process.execPath, [cli, "build", "--config", "config/vite.config.ts",
        "--outDir", previewDir, "--logLevel", "error"], { cwd: root, env, windowsHide: true });
    }
    const vite = spawn(process.execPath, [cli, ...(previewDir ? ["preview", "--outDir", previewDir] : []),
      "--config", "config/vite.config.ts", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
      cwd: root, windowsHide: true, stdio: "ignore",
      env,
    });
    let launchError;
    vite.once("error", error => { launchError = error; });
    try {
      for (let attempt = 0; attempt < 100; attempt++) {
        if (launchError) throw new Error("Unable to start Vite.", { cause: launchError });
        if (vite.exitCode !== null) throw new Error(`Vite exited during startup (${vite.exitCode}).`);
        try { if ((await fetch(base, { signal: AbortSignal.timeout(1000) })).ok) return vite; }
        catch { /* Wait for the local server to listen. */ }
        await delay(100);
      }
      throw new Error("Local Vite server did not start.");
    } catch (error) {
      await stopLocalHostedApp(vite);
      throw error;
    }
  }

  return { api, base, rest, start };
}

export async function stopLocalHostedApp(vite) {
  if (!vite?.pid || vite.exitCode !== null || vite.signalCode !== null) return;
  const exited = once(vite, "exit");
  vite.kill();
  await exited;
}
