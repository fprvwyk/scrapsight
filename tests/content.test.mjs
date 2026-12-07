import assert from "node:assert/strict";
import {readFile, readdir} from "node:fs/promises";
import {test} from "node:test";
import {fileURLToPath} from "node:url";

const root = new URL("../", import.meta.url);
const skippedDirs = new Set([".git", "node_modules"]);

export async function* files(directory = root) {
  for (const entry of await readdir(directory, {withFileTypes: true})) {
    if (entry.isDirectory() && !skippedDirs.has(entry.name)) {
      yield* files(new URL(entry.name + "/", directory));
    } else if (entry.isFile()) {
      yield new URL(entry.name, directory);
    }
  }
}

test("repository text contains no retired terms", async () => {
  const forbidden = new RegExp([
    "get ?me" + "tal", "shred" + "der", "flu" + "ff", "re" + "spark", "\\b89" + "3\\b",
    "ga" + "zette", "GN " + "R\\d", "SA" + "NS", "ann" + "exure",
    "leg" + "al", "regu" + "lation", "mini" + "ster", "compl" + "iance",
    "rules as " + "data", "\\bwaste " + "act\\b", "ex" + "clusion",
  ].join("|"), "i");
  for await (const path of files()) {
    if ([import.meta.url, new URL("LICENSE", root).href, new URL("LICENSE-DATA", root).href].includes(path.href)) continue;
    const bytes = await readFile(path);
    if (bytes.includes(0)) continue;
    assert.doesNotMatch(bytes.toString("utf8"), forbidden, fileURLToPath(path));
  }
});

test("all HTML pages declare a manifest, noindex and a theme color", async () => {
  for await (const path of files()) {
    if (!path.pathname.endsWith(".html")) continue;
    const html = await readFile(path, "utf8");
    const manifest = html.match(/<link rel="manifest" href="([^"]+)"/);
    assert.ok(manifest, path.href);
    const manifestPath = manifest[1].startsWith("/")
      ? new URL(manifest[1].slice(1), root)
      : new URL(manifest[1], path);
    await readFile(manifestPath);
    assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
    assert.match(html, /<meta name="theme-color" content="#1f4a3a">/);
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)|<style[\s>]|\sstyle=/i);
  }
});
