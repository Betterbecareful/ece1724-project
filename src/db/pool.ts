import { Pool, type PoolClient } from "pg";

const cache = globalThis as typeof globalThis & { launchBridgePool?: Pool };

/**
 * Open the shared PostgreSQL pool on first use.
 * @returns A pool for DATABASE_URL, reused across development reloads.
 * @throws If the application has no database connection string.
 */
export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString)
    throw new Error("Set DATABASE_URL before accessing the database.");
  return (cache.launchBridgePool ??= new Pool({ connectionString }));
}

/**
 * Run related feature writes on one connection.
 * @param work - Operations sharing a transaction-scoped PostgreSQL client.
 * @returns The callback result after commit.
 * @throws The database or callback error after rolling back uncommitted writes.
 */
export async function inTransaction<T>(
  work: (tx: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
