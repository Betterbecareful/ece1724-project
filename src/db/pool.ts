import { Pool, type ClientConfig, type PoolClient } from "pg";

const cache = globalThis as typeof globalThis & { launchBridgePool?: Pool };

/**
 * Connection settings shared by the pool and the LISTEN client.
 * When DATABASE_CA_CERT holds a PEM certificate (a managed database's CA), the server
 * certificate is verified against it. The URL's own SSL parameters are dropped because
 * node-postgres lets them override an explicit `ssl` option.
 * @returns Settings for DATABASE_URL.
 * @throws If the application has no database connection string.
 */
export function connectionConfig(): ClientConfig {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString)
    throw new Error("Set DATABASE_URL before accessing the database.");
  const ca = process.env.DATABASE_CA_CERT?.trim();
  if (!ca) return { connectionString };
  const url = new URL(connectionString);
  for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey"])
    url.searchParams.delete(key);
  return { connectionString: url.toString(), ssl: { ca } };
}

/**
 * Open the shared PostgreSQL pool on first use.
 * @returns A pool for DATABASE_URL, reused across development reloads.
 * @throws If the application has no database connection string.
 */
export function getPool(): Pool {
  return (cache.launchBridgePool ??= new Pool(connectionConfig()));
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
