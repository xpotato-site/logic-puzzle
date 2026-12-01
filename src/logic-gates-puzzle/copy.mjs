import { copyFileSync, lstatSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const assets = ["app.mjs", "circuit.mjs", "diagram.mjs", "index.html", "puzzles.mjs", "signal.svg", "style.css"];
const source = fileURLToPath(new URL(".", import.meta.url));
const destination = fileURLToPath(new URL("../../dist/logic-gates-puzzle", import.meta.url));

export function syncAssets(checkOnly = true) {
  for (const path of [dirname(destination), destination]) {
    const entry = lstatSync(path, { throwIfNoEntry: false });
    if (entry && !entry.isDirectory()) throw new Error("Expected a directory: " + path);
  }
  const exists = lstatSync(destination, { throwIfNoEntry: false });
  const present = exists ? readdirSync(destination, { withFileTypes: true }) : [];
  for (const entry of present) {
    if (!entry.isFile() || !assets.includes(entry.name)) throw new Error("Unexpected dist entry: " + entry.name);
  }
  const changed = assets.filter(name => {
    const original = readFileSync(join(source, name));
    return !present.some(entry => entry.name === name) || !original.equals(readFileSync(join(destination, name)));
  });
  if (checkOnly) {
    if (changed.length) throw new Error("Missing or different: " + changed.join(", "));
    return { changed: 0, total: assets.length };
  }
  if (!exists) mkdirSync(destination, { recursive: true });
  for (const name of changed) copyFileSync(join(source, name), join(destination, name));
  return { changed: changed.length, total: assets.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 1 || args[0] !== "--check")) {
      throw new Error("Usage: node copy.mjs [--check]");
    }
    const checkOnly = args.length === 1;
    const result = syncAssets(checkOnly);
    console.log(checkOnly ? "Verified " + result.total + " byte-identical assets."
      : "Copied " + result.changed + " of " + result.total + " assets.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
