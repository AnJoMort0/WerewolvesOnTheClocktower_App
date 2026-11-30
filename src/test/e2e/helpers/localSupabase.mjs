import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

export function readLocalSupabase(root) {
  const status = JSON.parse(execFileSync(process.execPath,
    [resolve(root, "node_modules/supabase/dist/supabase.js"), "status", "-o", "json"],
    { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
  const key = status.ANON_KEY || status.PUBLISHABLE_KEY;
  let url;
  try { url = new URL(status.API_URL); }
  catch { throw new Error("The local Supabase API URL is unavailable."); }
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port || url.username || url.password
    || url.pathname !== "/" || url.search || url.hash || typeof key !== "string" || !key) {
    throw new Error("A loopback Supabase API and local publishable key are required.");
  }
  return { api: url.origin, key };
}
