import { test } from "node:test";
import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink, utimes, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { basename, dirname, resolve } from "node:path";

test("asset inventory detects content changes despite timestamps and skips unchanged originals", async () => {
  const fixture = await mkdtemp(resolve(tmpdir(), "wotct-asset-inventory-"));
  const run = (...args) => spawnSync(process.execPath, [resolve(fixture, "scripts/optimize-assets.mjs"), ...args], { encoding: "utf8", windowsHide: true });
  try {
    await mkdir(resolve(fixture, "scripts"));
    await mkdir(resolve(fixture, "src/assets/icons"), { recursive: true });
    await copyFile("scripts/optimize-assets.mjs", resolve(fixture, "scripts/optimize-assets.mjs"));
    await symlink(resolve("node_modules"), resolve(fixture, "node_modules"), process.platform === "win32" ? "junction" : "dir");
    const source = resolve(fixture, "src/assets/icons/point.png");
    const display = resolve(fixture, "src/assets/display/icons/point.webp");
    await copyFile("src/assets/icons/point.png", source);
    const original = await readFile(source);
    assert.equal(run("--check").status, 1);
    assert.equal(run().status, 0);
    assert.deepEqual(await readFile(source), original);
    assert.match(run().stdout, /0 display images updated/);
    await utimes(source, new Date(0), new Date(0));
    assert.equal(run("--check").status, 0);
    await copyFile("src/assets/icons/inspect.png", source);
    await utimes(source, new Date(0), new Date(0));
    assert.equal(run("--check").status, 1, "old timestamps cannot hide changed source bytes");
    assert.equal(run().status, 0);
    assert.equal(run("--check").status, 0);
    await writeFile(display, "broken generated image");
    assert.equal(run("--check").status, 1, "damaged display copy is detected");
    assert.equal(run().status, 0);
    assert.equal(run("--check").status, 0);
  } finally {
    assert.equal(dirname(fixture), resolve(tmpdir()));
    assert.ok(basename(fixture).startsWith("wotct-asset-inventory-"));
    await rm(fixture, { recursive: true, force: true });
  }
});
