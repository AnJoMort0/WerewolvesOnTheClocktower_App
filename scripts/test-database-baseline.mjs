import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

// Docker exec is deliberately the only database connection path: never a hosted URL.
const root = resolve(import.meta.dirname, "..");
const config = readFileSync(resolve(process.env.LOCAL_SUPABASE_WORKDIR || root, "supabase/config.toml"), "utf8");
const projectId = config.match(/^project_id\s*=\s*"([a-zA-Z0-9_-]+)"/m)?.[1];
if (!projectId) throw new Error("No valid local Supabase project ID.");
const container = `supabase_db_${projectId}`;
const prefix = `baseline_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
const referenceDir = process.argv[2];
const databases = [];
const report = {};
function sql(database, body) {
  const result = spawnSync("docker", ["exec", "-i", container, "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-At"],
    { input: body, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr || `psql exited ${result.status}`);
  return result.stdout.trim();
}
function create(suffix, source) {
  const database = `${prefix}_${suffix}`;
  sql("postgres", `CREATE DATABASE ${database} TEMPLATE template0;`);
  databases.push(database);
  sql(database, "CREATE PUBLICATION supabase_realtime;\n" + source);
  return database;
}
function read(path) { return readFileSync(resolve(root, path), "utf8"); }
function contracts(database) {
  for (const filename of ["timer_rpc.sql", "player_actions_rpc.sql", "gm_checkpoint.sql", "database_baseline.sql"])
    sql(database, read(`supabase/tests/${filename}`));
}
function catalog(database) { return JSON.parse(sql(database, read("supabase/tests/catalog.sql"))); }
try {
  const baseline = read("supabase/migrations/20261205171508_baseline.sql");
  const fresh = create("fresh", baseline);
  contracts(fresh);
  const freshCatalog = catalog(fresh);
  report.freshContracts = "PASS";
  if (referenceDir) {
    const directory = resolve(referenceDir);
    const chain = readdirSync(directory).filter(name => name.endsWith(".sql")).sort()
      .map(name => readFileSync(resolve(directory, name), "utf8")).join("\n");
    const reference = create("reference", chain);
    const referenceCatalog = catalog(reference);
    const differences = Object.keys(freshCatalog).filter(key => JSON.stringify(freshCatalog[key]) !== JSON.stringify(referenceCatalog[key]));
    assert.equal(differences.join(", "), "", "Consolidated baseline differs in these catalog groups.");
    contracts(reference);
    report.referenceCatalogAndContracts = "PASS";
  }
  const acl = create("acl", baseline);
  sql(acl, `REVOKE ALL ON public.rooms,public.players,public.gm_checkpoints FROM anon,authenticated,service_role;
    GRANT ALL ON public.rooms,public.players TO anon,authenticated;
    GRANT SELECT,INSERT,UPDATE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN ON public.gm_checkpoints TO anon,authenticated,service_role;
    GRANT TRUNCATE,REFERENCES,TRIGGER,MAINTAIN ON public.rooms,public.players TO service_role;`);
  const before = catalog(acl).tablePrivileges;
  contracts(acl);
  // Keep the original baseline comparison independent of subsequent migrations.
  for (const database of [fresh, acl]) {
    sql(database, read("supabase/migrations/20261219030000_reset_game_room.sql"));
    sql(database, read("supabase/tests/reset_game_room.sql"));
    sql(database, read("supabase/migrations/20261219100000_delete_expired_game_rooms.sql"));
    sql(database, read("supabase/tests/delete_expired_game_rooms.sql"));
    const cleanup = sql(database, read("supabase/tests/verify_expired_game_rooms.sql"));
    assert.deepEqual(cleanup.split(/\r?\n/).sort(), ["anon|t|t|t", "authenticated|t|t|t"]);
    const checks = sql(database, read("supabase/tests/verify_reset_game_room.sql"));
    assert.deepEqual(checks.split(/\r?\n/).sort(), ["anon|t|t|t", "authenticated|t|t|t"]);
    sql(database, read("supabase/migrations/20261221213452_checkpoint_revision_signal.sql"));
    sql(database, read("supabase/tests/checkpoint_revision_signal.sql"));
    const signalChecks = sql(database, read("supabase/tests/verify_checkpoint_revision_signal.sql"));
    assert.ok(signalChecks.split(/\r?\n/).includes("t|0|t|t|t"), "Owner revision verification did not pass.");
    sql(database, read("supabase/migrations/20261223192545_room_display_reveal.sql"));
    sql(database, read("supabase/tests/room_display.sql"));
    const displayChecks = sql(database, read("supabase/tests/verify_room_display.sql"));
    assert.deepEqual(displayChecks.split(/\r?\n/).filter(line => /^(anon|authenticated)\|/.test(line)).sort(),
      ["anon|t|t|t|t", "authenticated|t|t|t|t"]);
    contracts(database);
  }
  report.expirationContracts = "PASS";
  report.resetContracts = "PASS";
  report.checkpointRevisionSignalContracts = "PASS";
  report.roomDisplayContracts = "PASS";
  assert.deepEqual(catalog(acl).tablePrivileges, before, "Contracts changed the production-profile table ACLs.");
  report.productionProfileContractsAndAclPreservation = "PASS";
  console.log(JSON.stringify(report, null, 2));
} finally {
  for (const database of databases.reverse()) sql("postgres", `DROP DATABASE ${database};`);
}
