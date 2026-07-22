import assert from "node:assert/strict";
import test from "node:test";

import worker, { assetPathFor } from "../src/worker.js";

test("maps the public game root to its private asset entry point", () => {
  assert.equal(assetPathFor("/murder-mystery/"), "/murder-mystery/index.html");
  assert.equal(assetPathFor("/murder-mystery/game.js"), "/murder-mystery/game.js");
});

test("canonicalizes the public route without a trailing slash", async () => {
  const response = await worker.fetch(
    new Request("https://ramiefathy.com/murder-mystery?source=test"),
    { ASSETS: { fetch: () => { throw new Error("assets should not be fetched"); } } }
  );

  assert.equal(response.status, 308);
  assert.equal(response.headers.get("location"), "https://ramiefathy.com/murder-mystery/?source=test");
});

test("serves static assets with the route-specific security policy", async () => {
  const response = await worker.fetch(
    new Request("https://ramiefathy.com/murder-mystery/game.js"),
    { ASSETS: { fetch: async (request) => {
      assert.equal(new URL(request.url).pathname, "/murder-mystery/game.js");
      return new Response("export {}", { headers: { "Content-Type": "text/javascript" } });
    } } }
  );

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-security-policy"), /script-src 'self'/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("cache-control"), "public, max-age=300");
});

test("rejects methods that cannot serve a static game asset", async () => {
  const response = await worker.fetch(
    new Request("https://ramiefathy.com/murder-mystery/", { method: "POST" }),
    { ASSETS: { fetch: () => { throw new Error("assets should not be fetched"); } } }
  );

  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET, HEAD");
});
