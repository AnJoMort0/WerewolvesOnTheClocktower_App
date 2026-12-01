import { mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const assets = path.join(root, "src/assets");
const imageExtension = /\.(png|jpe?g)$/i;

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

async function optimizeAsset(sharp, source, destination, existing, force) {
  if (existing && !force) {
    const sourceInfo = await stat(source);
    if (existing.mtimeMs >= sourceInfo.mtimeMs) return false;
  }
  await mkdir(path.dirname(destination), { recursive: true });
  // A 512px edge supports 256px cards at 2x density. Icons need only 128px.
  const edge = path.relative(assets, source).split(path.sep)[0] === "icons" ? 128 : 512;
  await sharp(source).resize(edge, edge, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 100, effort: 6 }).toFile(destination);
  return true;
}

async function* sourceImages(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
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
    const existing = images.get(key);
    if (existing) {
      throw new Error(`${path.relative(root, existing.source)} and ${path.relative(root, source)} share the display path ${path.relative(root, destination)}`);
    }
    images.set(key, { source, destination, existing: await displayInfo(destination) });
  }
  return [...images.values()];
}

const { values: { check, force } } = parseArgs({ options: { check: { type: "boolean" }, force: { type: "boolean" } } });
if (check && force) throw new Error("Choose either --check or --force.");

const images = await collectImages();
if (check) {
  const missing = images.filter(image => !image.existing);
  if (missing.length) {
    for (const { destination } of missing) console.error(`Missing ${path.relative(root, destination)}`);
    console.error("Run npm run assets:optimize and include the resulting display copies.");
    process.exitCode = 1;
  } else {
    console.log(`Found all ${images.length} display images.`);
  }
} else {
  const { default: sharp } = await import("sharp");
  // On Windows, Sharp's file cache can keep a source image locked after conversion.
  sharp.cache({ files: 0 });
  let updated = 0;
  for (const { source, destination, existing } of images) {
    if (await optimizeAsset(sharp, source, destination, existing, force)) updated++;
  }
  console.log(`${updated} display image${updated === 1 ? "" : "s"} updated.`);
}
