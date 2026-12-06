import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  getObjectStore,
  readSpacesConfig,
} from "../src/features/portfolios/assets/storage";

// Copy images uploaded while SPACES_BUCKET was empty from ./.storage to the
// configured bucket under the same keys, so existing asset rows keep working.
// Local files are left in place. Rerunning overwrites objects with the same bytes.
const spaces = readSpacesConfig();
if (!spaces) throw new Error("Set SPACES_BUCKET and the other SPACES_* values first.");

const root = path.resolve(process.cwd(), ".storage");
const files = await readdir(root, { recursive: true, withFileTypes: true }).catch(() => []);
const objects = files
  .filter((file) => file.isFile() && !file.name.endsWith(".type"))
  .map((file) => path.join(file.parentPath, file.name));

const store = getObjectStore();
for (const file of objects) {
  const key = path.relative(root, file).split(path.sep).join("/");
  const contentType = await readFile(`${file}.type`, "utf8").catch(
    () => "application/octet-stream",
  );
  await store.put(key, await readFile(file), contentType);
  console.log(`  copied ${key} (${contentType})`);
}
console.log(`Copied ${objects.length} local objects to "${spaces.bucket}".`);
