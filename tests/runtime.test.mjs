import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {test} from "node:test";
import {gunzipSync} from "node:zlib";

test("compressed runtime restores the same bytes the worker verifies", async () => {
  const read = path => readFile(new URL(`../assets/${path}`, import.meta.url));
  const path = "vendor/ort/ort-wasm-simd-threaded.wasm";
  const [wasm, gzip, worker] = await Promise.all([read(path), read(path + ".gz"), read("vision-worker.js")]);
  assert.ok(gzip.length < wasm.length);
  assert.deepEqual(gunzipSync(gzip), wasm);
  assert.ok(worker.includes(createHash("sha256").update(wasm).digest("hex")));
});

test("the model is verified once all pinned bytes arrive, even if the download stream stays open", async () => {
  const {webcrypto} = await import("node:crypto");
  const {runInNewContext} = await import("node:vm");
  const source = await readFile(new URL("../assets/vision-worker.js", import.meta.url), "utf8");
  const bytes = new Uint8Array([1, 2, 3]);
  let reads = 0;
  let cancelled = false;
  const context = {
    crypto: webcrypto,
    MODEL: {url: "https://example.test/model", bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex")},
    fetch: async () => ({ok: true, body: {getReader: () => ({
      read: async () => {
        assert.equal(++reads, 1);
        return {done: false, value: bytes};
      },
      cancel: async () => { cancelled = true; },
    })}}),
  };
  const start = source.indexOf("const hex =");
  const end = source.indexOf("async function modelBytes");
  const result = await runInNewContext(source.slice(start, end) + "\ndownload(() => {});", context);
  assert.deepEqual([...result], [...bytes]);
  assert.equal(cancelled, true);
});
