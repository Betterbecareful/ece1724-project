import { readdir, readFile } from "node:fs/promises";
import { getMigrations } from "better-auth/db/migration";
import { getAuth } from "../src/platform/auth/server";
import { getPool } from "../src/db/pool";

const client = await getPool().connect();
try {
  // Serialize both the identity migrations and feature migrations on this database.
  await client.query("SELECT pg_advisory_lock(1724001)");
  const authMigrations = await getMigrations(getAuth().options);
  await authMigrations.runMigrations();
  await client.query(
    "CREATE TABLE IF NOT EXISTS launchbridge_migrations (name text PRIMARY KEY)",
  );
  const dir = new URL("../src/db/migrations/", import.meta.url);
  for (const name of (await readdir(dir))
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    const applied = await client.query(
      "SELECT 1 FROM launchbridge_migrations WHERE name = $1",
      [name],
    );
    if (applied.rowCount) continue;
    await client.query("BEGIN");
    try {
      await client.query(await readFile(new URL(name, dir), "utf8"));
      await client.query(
        "INSERT INTO launchbridge_migrations(name) VALUES ($1)",
        [name],
      );
      await client.query("COMMIT");
      console.log("Applied", name);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
} finally {
  client.release(true);
  await getPool().end();
}
