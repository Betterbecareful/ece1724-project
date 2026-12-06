import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/** Object storage used for image originals and thumbnails. Keys never leave the server. */
export interface ObjectStore {
  /**
   * @param key - Server-generated object key.
   * @param body - Encoded image bytes.
   * @param contentType - MIME type served with the object.
   * @returns Completion once the object is durable.
   * @throws If the write fails.
   */
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /**
   * @param key - Object key to remove. Removing a missing key succeeds.
   * @throws If the store cannot be reached.
   */
  delete(key: string): Promise<void>;
  /**
   * @param key - Object key to read.
   * @param expiresInSeconds - Lifetime of the returned URL.
   * @returns A time-limited URL for the object.
   */
  signedUrl(key: string, expiresInSeconds: number): Promise<string>;
}

/** In-memory store for tests. Set `failPut` to simulate a storage outage for matching keys. */
export class MemoryStore implements ObjectStore {
  objects = new Map<string, { body: Buffer; contentType: string }>();
  failPut: ((key: string) => boolean) | null = null;
  failDelete = false;

  async put(key: string, body: Buffer, contentType: string) {
    if (this.failPut?.(key)) throw new Error("Simulated storage failure");
    this.objects.set(key, { body, contentType });
  }
  async delete(key: string) {
    if (this.failDelete) throw new Error("Simulated cleanup failure");
    this.objects.delete(key);
  }
  async signedUrl(key: string, expiresInSeconds: number) {
    return `memory://${key}?expires=${expiresInSeconds}`;
  }
}

const LOCAL_ROOT = path.resolve(process.cwd(), ".storage");

function signLocal(key: string, expires: number) {
  const secret = process.env.BETTER_AUTH_SECRET ?? "";
  return createHmac("sha256", secret).update(`${key}:${expires}`).digest("hex");
}

/**
 * @param key - Object key from the signed URL path.
 * @param expires - Unix expiry in seconds from the URL.
 * @param signature - Hex HMAC from the URL.
 * @returns Whether the local download URL is authentic and unexpired.
 */
export function verifyLocalSignature(
  key: string,
  expires: number,
  signature: string,
) {
  if (!Number.isFinite(expires) || expires < Date.now() / 1000) return false;
  const expected = Buffer.from(signLocal(key, expires), "hex");
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Development store that writes to ./.storage and serves files through /api/storage. */
export class LocalDiskStore implements ObjectStore {
  private file(key: string) {
    const full = path.resolve(LOCAL_ROOT, key);
    if (!full.startsWith(LOCAL_ROOT + path.sep))
      throw new Error("Invalid key");
    return full;
  }
  async put(key: string, body: Buffer, contentType: string) {
    const full = this.file(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, body);
    await writeFile(full + ".type", contentType);
  }
  async delete(key: string) {
    await rm(this.file(key), { force: true });
    await rm(this.file(key) + ".type", { force: true });
  }
  async signedUrl(key: string, expiresInSeconds: number) {
    const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
    return `/api/storage/${key}?expires=${expires}&sig=${signLocal(key, expires)}`;
  }
  /**
   * @param key - Object key verified by the caller.
   * @returns The stored bytes and content type, or null if absent.
   */
  async read(key: string) {
    try {
      const full = this.file(key);
      return {
        body: await readFile(full),
        contentType: await readFile(full + ".type", "utf8"),
      };
    } catch {
      return null;
    }
  }
}

export type SpacesConfig = {
  bucket: string;
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
};

/**
 * Read the DigitalOcean Spaces settings from the environment.
 * @param env - Environment to read; defaults to `process.env`.
 * @returns The settings, or null when `SPACES_BUCKET` is empty and the local store applies.
 * @throws If `SPACES_BUCKET` is set but the access key, secret, or endpoint is missing. The message names the variables, never their values.
 */
export function readSpacesConfig(
  env: Record<string, string | undefined> = process.env,
): SpacesConfig | null {
  const bucket = env.SPACES_BUCKET?.trim();
  if (!bucket) return null;
  const region = env.SPACES_REGION?.trim() || undefined;
  const rawEndpoint =
    env.SPACES_ENDPOINT?.trim() ||
    (region ? `https://${region}.digitaloceanspaces.com` : "");
  const missing = [
    !env.SPACES_KEY?.trim() && "SPACES_KEY",
    !env.SPACES_SECRET?.trim() && "SPACES_SECRET",
    !rawEndpoint && "SPACES_ENDPOINT or SPACES_REGION",
  ].filter(Boolean);
  if (missing.length)
    throw new Error(`SPACES_BUCKET is set, so Spaces also needs ${missing.join(", ")}.`);
  const endpoint = new URL(
    /^https?:\/\//.test(rawEndpoint) ? rawEndpoint : `https://${rawEndpoint}`,
  );
  // The console's "Origin Endpoint" includes the bucket; the client adds it itself.
  if (endpoint.hostname.startsWith(`${bucket}.`))
    endpoint.hostname = endpoint.hostname.slice(bucket.length + 1);
  return {
    bucket,
    endpoint: endpoint.origin,
    region: region ?? endpoint.hostname.split(".")[0],
    accessKeyId: env.SPACES_KEY!.trim(),
    secretAccessKey: env.SPACES_SECRET!.trim(),
  };
}

/** DigitalOcean Spaces store, using the S3-compatible API. Objects stay private and are read through signed URLs. */
export class SpacesStore implements ObjectStore {
  private client: S3Client;
  private bucket: string;
  constructor(config: SpacesConfig) {
    this.bucket = config.bucket;
    this.client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      forcePathStyle: false,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      // The SDK's default CRC32 upload headers and x-amz-checksum-mode on signed
      // GET URLs are AWS extensions; send checksums only where S3 requires them.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  async put(key: string, body: Buffer, contentType: string) {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        ACL: "private",
      }),
    );
  }
  async delete(key: string) {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }
  async signedUrl(key: string, expiresInSeconds: number) {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: expiresInSeconds },
    );
  }
}

const cache = globalThis as typeof globalThis & {
  launchBridgeStore?: ObjectStore;
};

/**
 * @returns Spaces when SPACES_BUCKET is set, otherwise the local development store.
 * @throws If SPACES_BUCKET is set without the rest of the Spaces settings.
 */
export function getObjectStore(): ObjectStore {
  if (cache.launchBridgeStore) return cache.launchBridgeStore;
  const spaces = readSpacesConfig();
  return (cache.launchBridgeStore = spaces
    ? new SpacesStore(spaces)
    : new LocalDiskStore());
}

/**
 * Replace the store for tests.
 * @param store - The store to use until replaced again.
 */
export function setObjectStore(store: ObjectStore) {
  cache.launchBridgeStore = store;
}
