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

/** DigitalOcean Spaces store, using the S3-compatible API. */
export class SpacesStore implements ObjectStore {
  private client: S3Client;
  constructor(private bucket: string) {
    this.client = new S3Client({
      endpoint: process.env.SPACES_ENDPOINT,
      region: process.env.SPACES_REGION ?? "us-east-1",
      forcePathStyle: false,
      credentials: {
        accessKeyId: process.env.SPACES_KEY ?? "",
        secretAccessKey: process.env.SPACES_SECRET ?? "",
      },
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
 */
export function getObjectStore(): ObjectStore {
  const bucket = process.env.SPACES_BUCKET;
  return (cache.launchBridgeStore ??= bucket
    ? new SpacesStore(bucket)
    : new LocalDiskStore());
}

/**
 * Replace the store for tests.
 * @param store - The store to use until replaced again.
 */
export function setObjectStore(store: ObjectStore) {
  cache.launchBridgeStore = store;
}
