import { randomUUID } from "node:crypto";
import {
  getObjectStore,
  LocalDiskStore,
  readSpacesConfig,
} from "../src/features/portfolios/assets/storage";

// Round-trip one small object through the configured store: write, read it back
// through a signed URL, confirm an unsigned read is refused, then delete it.
// Prints the bucket and endpoint, never the access key or secret.
const spaces = readSpacesConfig();
const store = getObjectStore();
const key = `healthchecks/${randomUUID()}.txt`;
const body = Buffer.from(`LaunchBridge storage check ${new Date().toISOString()}`);

function check(ok: boolean, message: string) {
  if (!ok) throw new Error(message);
  console.log(`  ok  ${message}`);
}

if (!spaces) {
  console.log("SPACES_BUCKET is empty: checking the local ./.storage store.");
  await store.put(key, body, "text/plain");
  const object = await (store as LocalDiskStore).read(key);
  check(object?.body.equals(body) === true, "wrote and read back a test object");
  await store.delete(key);
  check((await (store as LocalDiskStore).read(key)) === null, "deleted the test object");
  process.exit(0);
}

console.log(
  `Checking DigitalOcean Spaces bucket "${spaces.bucket}" at ${spaces.endpoint} (region ${spaces.region}).`,
);
let stored = false;
try {
  await store.put(key, body, "text/plain");
  stored = true;
  check(true, `uploaded ${key}`);

  const signed = await store.signedUrl(key, 60);
  const read = await fetch(signed);
  check(read.ok, `signed URL returns the object (HTTP ${read.status})`);
  check(Buffer.from(await read.arrayBuffer()).equals(body), "downloaded bytes match the upload");
  check(
    read.headers.get("content-type") === "text/plain",
    `content type is kept (${read.headers.get("content-type")})`,
  );

  const unsigned = new URL(signed);
  unsigned.search = "";
  const anonymous = await fetch(unsigned);
  check(
    anonymous.status === 403,
    `the object is private: an unsigned URL is refused (HTTP ${anonymous.status})`,
  );
} finally {
  if (stored) {
    await store.delete(key);
    const gone = await fetch(await store.signedUrl(key, 60));
    check(gone.status === 404, `deleted the test object (HTTP ${gone.status} afterwards)`);
  }
}
console.log("Spaces is connected. Uploads and downloads will use this bucket.");
