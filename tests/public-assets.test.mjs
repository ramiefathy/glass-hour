import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const deployableAssets = [
  "index.html",
  "styles.css",
  "game.js",
  "core.js",
  "vendor/three.module.min.js",
  "vendor/THREE-LICENSE.txt"
];

for (const asset of deployableAssets) {
  test(`published ${asset} exactly matches the reviewed source asset`, async () => {
    const source = await readFile(asset);
    const published = await readFile(join("public", "murder-mystery", asset));
    assert.deepEqual(published, source);
  });
}
