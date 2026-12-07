import assert from "node:assert/strict";
import {readFile, readdir} from "node:fs/promises";
import {test} from "node:test";
import {fileURLToPath} from "node:url";

const root = new URL("../", import.meta.url);
const skippedDirs = new Set([".git", "node_modules", "_testimg", ".agents", ".aws", ".codex"]);

export async function* files(directory = root) {
  for (const entry of await readdir(directory, {withFileTypes: true})) {
    const path = new URL(entry.name, directory);
    if (["vtest.html", "assets/vtest.js"].some(local => path.href === new URL(local, root).href)) continue;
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
    // Upstream runtime is tracked verbatim, including its licence and minified code.
    if (path.href.startsWith(new URL("assets/vendor/ort/", root).href)) continue;
    if ([import.meta.url, new URL("LICENSE", root).href, new URL("LICENSE-DATA", root).href].includes(path.href)) continue;
    const bytes = await readFile(path);
    if (bytes.includes(0)) continue;
    const text = bytes.toString("utf8");
    const copy = path.pathname.endsWith(".svg")
      ? text.replace(/href="data:image\/png;base64,[A-Za-z0-9+/=]+"/g, 'href=""')
      : text;
    assert.doesNotMatch(copy, forbidden, fileURLToPath(path));
  }
});

test("all HTML pages declare a manifest, noindex and shared branding", async () => {
  for await (const path of files()) {
    if (!path.pathname.endsWith(".html")) continue;
    const html = await readFile(path, "utf8");
    const manifest = html.match(/<link rel="manifest" href="([^"]+)"/);
    assert.ok(manifest, path.href);
    const manifestPath = manifest[1].startsWith("/")
      ? new URL(manifest[1].slice(1), root)
      : new URL(manifest[1], path);
    const {theme_color} = JSON.parse(await readFile(manifestPath, "utf8"));
    const preview = "https://scrapsight-app.pages.dev/assets/social-preview.png";
    assert.ok(html.includes(`<meta property="og:image" content="${preview}">`), path.href);
    assert.ok(html.includes(`<meta name="twitter:image" content="${preview}">`), path.href);
    for (const name of ["favicon.ico", "favicon-32.png", "favicon.svg", "apple-touch-icon.png"]) {
      const href = html.match(new RegExp(`<link rel="(?:icon|apple-touch-icon)" href="([^"]+/${name.replace(".", "\\.")})"`));
      assert.ok(href, `${name} in ${path.href}`);
      const iconPath = href[1].startsWith("/") ? new URL(href[1].slice(1), root) : new URL(href[1], path);
      assert.equal(iconPath.href, new URL(`assets/${name}`, root).href);
    }
    assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
    assert.ok(html.includes(`<meta name="theme-color" content="${theme_color}">`), path.href);
    assert.doesNotMatch(html, /sample[ -]buyer|fictional/i);
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)|<style[\s>]|\sstyle=/i);
  }
});


test("CSP allows the on-device runtime and model download while retaining its default deny and noindex", async () => {
  const headers = await readFile(new URL("_headers", root), "utf8");
  assert.match(headers, /default-src 'none'/);
  assert.match(headers, /script-src[^;]*'wasm-unsafe-eval'/);
  assert.match(headers, /connect-src[^;]*https:\/\/huggingface\.co(?:\s|;)/);
  assert.match(headers, /X-Robots-Tag: noindex, nofollow/);
});
