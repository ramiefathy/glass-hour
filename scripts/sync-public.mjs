import { cp, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";

const assets = [
  "index.html",
  "styles.css",
  "game.js",
  "core.js",
  "vendor/three.module.min.js",
  "vendor/THREE-LICENSE.txt"
];

for (const asset of assets) {
  const destination = join("public", "murder-mystery", asset);
  await mkdir(dirname(destination), { recursive: true });
  await cp(asset, destination);
}

console.log(`Synchronized ${assets.length} deployable game assets.`);
