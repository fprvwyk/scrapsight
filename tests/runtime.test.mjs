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
