import { mkdir, readdir, stat, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const assets = path.join(root, "src/assets");
const imageExtension = /\.(png|jpe?g)$/i;
const inventoryPath = path.join(assets, "display/inventory.json");
// Bump this when conversion settings change. Timestamps are never authoritative.
const recipe = "sharp-0.35.6:webp-82-alpha100-effort6:cards512-icons128";
const digest = async file => createHash("sha256").update(await readFile(file)).digest("hex");
const relative = file => path.relative(assets, file).split(path.sep).join("/");
let inventory = {};
try { inventory = JSON.parse(await readFile(inventoryPath, "utf8")); }
catch (error) { if (error.code !== "ENOENT") throw error; }

function displayPath(source) {
  const relative = path.relative(assets, source);
  return path.join(assets, "display", relative.replace(imageExtension, ".webp"));
}

async function displayInfo(destination) {
  try {
    const info = await stat(destination);
    if (!info.isFile()) throw new Error(`Expected a display image file at ${path.relative(root, destination)}`);
    return info;
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function optimizeAsset(sharp, source, destination, unchanged, force) {
  if (unchanged && !force) return false;
  await mkdir(path.dirname(destination), { recursive: true });
  // A 512px edge supports 256px cards at 2x density. Icons need only 128px.
  const edge = path.relative(assets, source).split(path.sep)[0] === "icons" ? 128 : 512;
  await sharp(source).resize(edge, edge, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 100, effort: 6 }).toFile(destination);
  return true;
}

async function* sourceImages(directory) {
  for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    const source = path.join(directory, entry.name);
    if (entry.isDirectory() && !(directory === assets && entry.name === "display")) yield* sourceImages(source);
    else if (entry.isFile() && imageExtension.test(entry.name)) yield source;
  }
}

async function collectImages() {
  const images = new Map();
  for await (const source of sourceImages(assets)) {
    const destination = displayPath(source);
    const key = path.relative(assets, destination).toLowerCase();
    const collision = images.get(key);
    if (collision) {
      throw new Error(`${path.relative(root, collision.source)} and ${path.relative(root, source)} share the display path ${path.relative(root, destination)}`);
    }
    const existing = await displayInfo(destination);
    const sourceHash = await digest(source);
    const displayHash = existing ? await digest(destination) : null;
    const recorded = inventory.images?.[relative(source)];
    const unchanged = inventory.recipe === recipe && recorded?.source === sourceHash && recorded?.display === displayHash && existing !== null;
    images.set(key, { source, destination, existing, sourceHash, displayHash, unchanged });
  }
  return [...images.values()];
}

async function* displayImages(directory) {
  let entries;
  try { entries = await readdir(directory, { withFileTypes: true }); }
  catch (error) { if (error.code === "ENOENT") return; throw error; }
  for (const entry of entries) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) yield* displayImages(file);
    else if (entry.isFile() && entry.name.endsWith(".webp")) yield file;
  }
}

const { values: { check, force } } = parseArgs({ options: { check: { type: "boolean" }, force: { type: "boolean" } } });
if (check && force) throw new Error("Choose either --check or --force.");

const images = await collectImages();
const expectedPaths = new Set(images.map(image => image.destination));
const orphans = [];
for await (const file of displayImages(path.join(assets, "display"))) {
  if (!expectedPaths.has(file)) orphans.push(file);
}
if (orphans.length) {
  for (const file of orphans) console.error(`Obsolete generated image: ${path.relative(root, file)}`);
  console.error("Remove these obsolete display copies after confirming their originals were deliberately moved or removed, then rerun assets:optimize.");
  process.exitCode = 1;
}
if (check) {
  const inconsistent = images.filter(image => !image.unchanged);
  const removed = Object.keys(inventory.images ?? {}).filter(source => !images.some(image => relative(image.source) === source));
  if (inconsistent.length || removed.length) {
    for (const { destination, existing } of inconsistent) console.error(`${existing ? "Outdated/unrecorded" : "Missing"} ${path.relative(root, destination)}`);
    for (const source of removed) console.error(`Removed source in inventory: ${source}`);
    console.error("Run npm run assets:optimize and include the resulting display copies.");
    process.exitCode = 1;
  } else {
    console.log(`Verified all ${images.length} display images and source hashes.`);
  }
} else {
  let sharp;
  try { ({ default: sharp } = await import("sharp")); }
  catch (error) {
    console.error("Cannot load sharp. Run npm ci with the repository Node/npm versions, then npm run assets:optimize. If Windows reports esbuild.exe locked, stop this repository's dev/build process before retrying npm ci.");
    throw error;
  }
  // On Windows, Sharp's file cache can keep a source image locked after conversion.
  sharp.cache({ files: 0 });
  let updated = 0;
  const entries = {};
  for (const { source, destination, sourceHash, unchanged } of images) {
    if (await optimizeAsset(sharp, source, destination, unchanged, force)) updated++;
    entries[relative(source)] = { source: sourceHash, display: await digest(destination) };
  }
  await writeFile(inventoryPath, JSON.stringify({ recipe, images: entries }, null, 2) + "\n");
  console.log(`${updated} display image${updated === 1 ? "" : "s"} updated.`);
}
