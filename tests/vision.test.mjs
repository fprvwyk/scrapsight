import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {test} from "node:test";
import vm from "node:vm";

test("photo decoding falls back to an HTML image and releases its object URL", async () => {
  const vision = await readFile(new URL("../assets/vision.js", import.meta.url), "utf8");
  const released = [];
  const image = {naturalWidth: 448, naturalHeight: 224};
  const pixels = new Uint8ClampedArray(224 * 224 * 4);
  const canvas = {
    getContext: () => ({
      drawImage: (...args) => assert.deepEqual(args, [image, -112, 0, 448, 224]),
      getImageData: () => ({data: pixels}),
    }),
  };
  const context = {
    createImageBitmap: () => { throw new Error("Format unavailable"); },
    OffscreenCanvas: class { getContext() { return null; } },
    Image: function () { return image; },
    URL: {
      createObjectURL: () => "blob:photo",
      revokeObjectURL: url => released.push(url),
    },
    document: {createElement: tag => {
      assert.equal(tag, "canvas");
      return canvas;
    }},
  };
  vm.createContext(context);
  vm.runInContext(vision.replaceAll(/^export /gm, "").replaceAll("import.meta.url", '"file:///assets/vision.js"') +
    "\nglobalThis.preprocessPhoto = preprocess;", context);

  const decoded = context.preprocessPhoto(new Blob(["photo"]));
  assert.equal(image.src, "blob:photo");
  image.onload();
  assert.equal((await decoded).length, 3 * 224 * 224);
  assert.deepEqual(released, ["blob:photo"]);

  const invalid = context.preprocessPhoto(new Blob(["invalid"]));
  image.onerror();
  await assert.rejects(invalid, /Choose a JPEG or PNG/);
  assert.deepEqual(released, ["blob:photo", "blob:photo"]);
});

test("exact-label benchmark totals match the constituent class counts", async () => {
  const report = JSON.parse(await readFile(new URL("../model/accuracy-exact.json", import.meta.url)));
  assert.equal(report.prompts_version, "0.4.0");
  for (const {overall, groups} of Object.values(report.datasets)) {
    const totals = {n: 0, top1: 0, top3: 0};
    for (const {n, top1, top3} of Object.values(groups)) {
      assert.ok([n, top1, top3].every(Number.isInteger));
      assert.ok(n > 0 && top1 >= 0 && top1 <= top3 && top3 <= n);
      totals.n += n;
      totals.top1 += top1;
      totals.top3 += top3;
    }
    assert.deepEqual(overall, totals);
  }
});
