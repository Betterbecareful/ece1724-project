import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import {
  readSpacesConfig,
  SpacesStore,
} from "../src/features/portfolios/assets/storage";

const keys = { SPACES_KEY: "key", SPACES_SECRET: "secret" };

test("an empty SPACES_BUCKET selects the local store", () => {
  assert.equal(readSpacesConfig({}), null);
  assert.equal(readSpacesConfig({ ...keys, SPACES_BUCKET: "  " }), null);
});

test("Spaces settings accept a region endpoint, a bare region, or the console's origin endpoint", () => {
  const expected = {
    bucket: "launchbridge",
    endpoint: "https://tor1.digitaloceanspaces.com",
    region: "tor1",
    accessKeyId: "key",
    secretAccessKey: "secret",
  };
  for (const env of [
    { SPACES_ENDPOINT: "https://tor1.digitaloceanspaces.com", SPACES_REGION: "tor1" },
    { SPACES_REGION: "tor1" },
    { SPACES_ENDPOINT: "tor1.digitaloceanspaces.com" },
    { SPACES_ENDPOINT: "https://launchbridge.tor1.digitaloceanspaces.com/" },
  ])
    assert.deepEqual(
      readSpacesConfig({ ...keys, SPACES_BUCKET: "launchbridge", ...env }),
      expected,
    );
});

test("a bucket without credentials fails with the missing variable names and no secret values", () => {
  assert.throws(
    () => readSpacesConfig({ SPACES_BUCKET: "launchbridge", SPACES_SECRET: "s3cr3t" }),
    (error: Error) =>
      error.message.includes("SPACES_KEY") &&
      error.message.includes("SPACES_ENDPOINT or SPACES_REGION") &&
      !error.message.includes("SPACES_SECRET") &&
      !error.message.includes("s3cr3t"),
  );
});

test("Spaces requests omit the SDK's optional checksum headers", async (t) => {
  const seen: { url: string; headers: string[] }[] = [];
  const server = createServer((request, response) => {
    seen.push({ url: request.url ?? "", headers: Object.keys(request.headers) });
    response.writeHead(200, { ETag: '"etag"' }).end();
  }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as { port: number };

  const store = new SpacesStore({
    bucket: "launchbridge",
    endpoint: `http://127.0.0.1:${port}`,
    region: "tor1",
    accessKeyId: "key",
    secretAccessKey: "secret",
  });
  // An IP endpoint makes the SDK address the bucket by path, so requests reach this server.
  await store.put("assets/a/original.png", Buffer.from("image"), "image/png");
  assert.deepEqual(seen.map((request) => request.url.split("?")[0]), ["/launchbridge/assets/a/original.png"]);
  assert.equal(
    seen[0].headers.some((name) => name.startsWith("x-amz-checksum") || name === "x-amz-sdk-checksum-algorithm"),
    false,
  );
  const signed = new URL(await store.signedUrl("assets/a/original.png", 300));
  assert.equal(signed.pathname, "/launchbridge/assets/a/original.png");
  assert.equal(signed.searchParams.has("x-amz-checksum-mode"), false);
  assert.equal(signed.searchParams.get("X-Amz-Expires"), "300");
});
