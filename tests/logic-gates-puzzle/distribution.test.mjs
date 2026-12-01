import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { syncAssets } from "../../src/logic-gates-puzzle/copy.mjs";

const source = fileURLToPath(new URL("../../src/logic-gates-puzzle/", import.meta.url));
const dist = fileURLToPath(new URL("../../dist/logic-gates-puzzle/", import.meta.url));
const assets = ["app.mjs", "circuit.mjs", "diagram.mjs", "index.html", "puzzles.mjs", "signal.svg", "style.css"];
const read = name => readFileSync(join(dist, name), "utf8");

test("dist consists of the seven source assets, identical down to the last byte", () => {
  assert.deepEqual(readdirSync(dist).sort(), assets);
  assert.deepEqual(readdirSync(source).filter(name => name !== "copy.mjs").sort(), assets);
  for (const name of assets) {
    assert.ok(readFileSync(join(dist, name)).equals(readFileSync(join(source, name))), name);
  }
});

test("repeating the copy operation changes zero files and preserves exact distribution bytes", () => {
  // Fail on drift before exercising the no-op copy path in the real checkout.
  assert.deepEqual(syncAssets(true), { changed: 0, total: 7 });
  for (let pass = 0; pass < 2; pass++) {
    assert.deepEqual(syncAssets(false), { changed: 0, total: 7 });
    assert.deepEqual(syncAssets(true), { changed: 0, total: 7 });
  }
});

test("entry point has Japanese language, external module and style, and restrictive static CSP", () => {
  const html = read("index.html");
  assert.match(html, /<html lang="ja">/);
  const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  const directives = new Map(policy.split(";").map(part => {
    const [directive, ...values] = part.trim().split(/\s+/);
    return [directive, values];
  }));
  for (const directive of ["default-src", "connect-src", "base-uri", "form-action", "object-src"]) {
    assert.deepEqual(directives.get(directive), ["'none'"]);
  }
  for (const directive of ["script-src", "style-src", "img-src"]) {
    assert.deepEqual(directives.get(directive), ["'self'"]);
  }
  assert.match(html, /<script type="module" src="\.\/app\.mjs"><\/script>/);
  assert.doesNotMatch(html, /<style\b|\son[a-z]+\s*=|\sstyle\s*=|<base\b/i);
  assert.match(html, /role="status"/);
});

test("the entry point reaches all assets using local references; runtime has no remote or persistence APIs", () => {
  const seen = new Set();
  function visit(name) {
    if (seen.has(name)) return;
    seen.add(name);
    const body = read(name);
    // An XML namespace identifies SVG elements. It is never fetched.
    const withoutNamespace = body.replaceAll("http://www.w3.org/2000/svg", "");
    assert.doesNotMatch(withoutNamespace, /(?:https?:|wss?:|data:|file:|["']\/\/)/i, name);
    assert.doesNotMatch(body, /\p{Extended_Pictographic}/u, name);
    assert.doesNotMatch(body, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB|serviceWorker|cookie|Worker|RTCPeerConnection)\b/, name);
    let references = [];
    if (name.endsWith(".html") || name.endsWith(".svg")) {
      references = body.matchAll(/\b(?:href|src)=["']([^"']+)["']/g);
    } else if (name.endsWith(".mjs")) {
      references = body.matchAll(/\b(?:from\s+|import\s*\(?\s*)["']([^"']+)["']/g);
    } else {
      references = body.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g);
      assert.doesNotMatch(body, /@import\b/i);
    }
    for (const [, reference] of references) {
      assert.match(reference, /^\.\/[\w.-]+$/);
      const asset = reference.slice(2);
      assert.ok(assets.includes(asset), reference);
      visit(asset);
    }
  }
  visit("index.html");
  assert.deepEqual([...seen].sort(), assets);
});
