import { rm } from "node:fs/promises";
import { getPool } from "../src/db/pool";

// Return a local demo database to an empty schema so migrate and seed start fresh.
// Rehearsals approve the demo collaboration, and the seed never overwrites existing rows.
const database = new URL(process.env.DATABASE_URL ?? "");
if (
  process.env.NODE_ENV === "production" ||
  !["localhost", "127.0.0.1", "[::1]"].includes(database.hostname)
) {
  throw new Error("Reset only runs against a local development database.");
}

try {
  await getPool().query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
  // Local image storage; a Spaces bucket keeps its objects and they become unreachable.
  await rm(new URL("../.storage", import.meta.url), {
    recursive: true,
    force: true,
  });
  console.log("Reset", database.pathname.slice(1), "and local image storage.");
} finally {
  await getPool().end();
}
