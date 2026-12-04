import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";
import { getPool } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";
import type { AttachAssets, AttachmentTarget } from "../contract";
import { AttachmentRejected } from "@/features/delivery/contract";
import { requireCollaborationParticipant } from "@/features/delivery/collaborations";
import { getObjectStore } from "./storage";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const THUMBNAIL_SIZE = 480;
const URL_TTL_SECONDS = 300;
const STALE_PENDING_MS = 10 * 60 * 1000;

/** Upload destination from the multipart form. */
export const uploadContext = z.discriminatedUnion("context", [
  z.object({ context: z.literal("profile") }),
  z.object({
    context: z.literal("collaboration"),
    collaborationId: z.string().trim().min(1).max(100),
  }),
]);
export type UploadContext = z.infer<typeof uploadContext>;

export type ReadyAsset = {
  assetId: string;
  mediaType: string;
  width: number;
  height: number;
};

export type UploadResult =
  | { ok: true; data: ReadyAsset }
  | {
      ok: false;
      code:
        | "INVALID_INPUT"
        | "TOO_LARGE"
        | "UNAUTHENTICATED"
        | "NOT_FOUND"
        | "INVALID_STATE"
        | "UPLOAD_FAILED";
    };

/**
 * Raised by attachAssets so the owning transaction rolls back. Extends delivery's
 * AttachmentRejected, so submitWork reports it as INVALID_INPUT on assetIds.
 */
export class AttachmentError extends AttachmentRejected {
  constructor(readonly assetIds: string[]) {
    super("Some images cannot be attached here. Upload them again.");
  }
}

const KEPT_FORMATS = { jpeg: "jpg", png: "png", webp: "webp" } as const;

async function processImage(bytes: Buffer) {
  let format: string | undefined;
  try {
    ({ format } = await sharp(bytes).metadata());
  } catch {
    return null;
  }
  if (!format || !["jpeg", "png", "webp", "gif", "avif", "tiff"].includes(format))
    return null;
  const keep = format in KEPT_FORMATS ? (format as keyof typeof KEPT_FORMATS) : "png";
  try {
    // rotate() applies the EXIF orientation; re-encoding drops EXIF, including any location data.
    const original = await sharp(bytes, { animated: false })
      .rotate()
      .toFormat(keep)
      .toBuffer({ resolveWithObject: true });
    const thumbnail = await sharp(bytes, { animated: false })
      .rotate()
      .resize(THUMBNAIL_SIZE, THUMBNAIL_SIZE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    return {
      original: original.data,
      thumbnail,
      extension: KEPT_FORMATS[keep],
      mediaType: `image/${keep}`,
      width: original.info.width,
      height: original.info.height,
    };
  } catch {
    return null;
  }
}

async function removeObjects(keys: string[]) {
  const store = getObjectStore();
  for (const key of keys) await store.delete(key);
}

/**
 * Remove partial uploads left by failed requests: delete their objects, then their pending rows.
 * @param ownerId - Optional uploader to limit the sweep to.
 * @param olderThanMs - Only rows pending at least this long (default 10 minutes).
 * @returns The number of pending rows removed. Rows whose objects cannot be deleted stay for the next sweep.
 */
export async function cleanupPendingUploads(
  ownerId?: string,
  olderThanMs = STALE_PENDING_MS,
) {
  const { rows } = await getPool().query<{ id: string; original_key: string; thumbnail_key: string }>(
    `SELECT id, original_key, thumbnail_key FROM assets
     WHERE state = 'pending' AND created_at < now() - $1 * interval '1 millisecond'
       AND ($2::text IS NULL OR owner_id = $2)`,
    [olderThanMs, ownerId ?? null],
  );
  let removed = 0;
  for (const row of rows) {
    try {
      await removeObjects([row.original_key, row.thumbnail_key]);
      await getPool().query("DELETE FROM assets WHERE id = $1 AND state = 'pending'", [row.id]);
      removed++;
    } catch {
      // Keep the pending row so a later sweep can retry.
    }
  }
  return removed;
}

/**
 * Validate, process, and store an image with its WebP thumbnail.
 * @param actor - Verified uploader from the session, or null when signed out.
 * @param bytes - Raw uploaded bytes. At most 5 MB.
 * @param context - Profile upload, or a collaboration the actor can currently submit to.
 * @returns The ready asset ID and display metadata after both objects and the ready state are committed.
 *   Returns UNAUTHENTICATED without a session, TOO_LARGE over 5 MB, INVALID_INPUT for undecodable bytes,
 *   NOT_FOUND when the actor is not a participant, INVALID_STATE when the actor cannot upload in the current state,
 *   and UPLOAD_FAILED when storage or metadata writes fail. A failed upload leaves no ready asset;
 *   partial objects are deleted, or their pending row is kept so cleanupPendingUploads can retry.
 */
export async function uploadImage(
  actor: Actor | null,
  bytes: Buffer,
  context: UploadContext,
): Promise<UploadResult> {
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  if (bytes.length > MAX_IMAGE_BYTES) return { ok: false, code: "TOO_LARGE" };
  if (bytes.length === 0) return { ok: false, code: "INVALID_INPUT" };

  if (context.context === "profile") {
    if (actor.role !== "contributor") return { ok: false, code: "INVALID_STATE" };
  } else {
    const participants = await requireCollaborationParticipant(actor, context.collaborationId);
    if (!participants) return { ok: false, code: "NOT_FOUND" };
    if (
      participants.viewerSide !== "contributor" ||
      !["awaiting_submission", "changes_requested"].includes(participants.status)
    )
      return { ok: false, code: "INVALID_STATE" };
  }

  const image = await processImage(bytes);
  if (!image) return { ok: false, code: "INVALID_INPUT" };

  await cleanupPendingUploads(actor.userId).catch(() => 0);

  const id = randomUUID();
  const originalKey = `assets/${id}/original.${image.extension}`;
  const thumbnailKey = `assets/${id}/thumbnail.webp`;
  try {
    await getPool().query(
      `INSERT INTO assets (id, owner_id, context, collaboration_id, state, original_key, thumbnail_key)
       VALUES ($1, $2, $3, $4, 'pending', $5, $6)`,
      [
        id,
        actor.userId,
        context.context,
        context.context === "collaboration" ? context.collaborationId : null,
        originalKey,
        thumbnailKey,
      ],
    );
  } catch {
    return { ok: false, code: "UPLOAD_FAILED" };
  }

  try {
    const store = getObjectStore();
    await store.put(originalKey, image.original, image.mediaType);
    await store.put(thumbnailKey, image.thumbnail, "image/webp");
    await getPool().query(
      `UPDATE assets SET state = 'ready', media_type = $2, width = $3, height = $4, byte_size = $5
       WHERE id = $1 AND state = 'pending'`,
      [id, image.mediaType, image.width, image.height, image.original.length],
    );
  } catch {
    try {
      await removeObjects([originalKey, thumbnailKey]);
      await getPool().query("DELETE FROM assets WHERE id = $1 AND state = 'pending'", [id]);
    } catch {
      // Cleanup failed: the pending row keeps both keys for cleanupPendingUploads.
    }
    return { ok: false, code: "UPLOAD_FAILED" };
  }

  return {
    ok: true,
    data: { assetId: id, mediaType: image.mediaType, width: image.width, height: image.height },
  };
}

/**
 * Link ready assets to a profile or submission inside the owner's transaction.
 * Implements the AttachAssets port in ../contract.ts.
 * @param tx - The transaction creating or updating the parent record.
 * @param actorId - Verified uploader ID from the session.
 * @param target - The destination profile or submission and its upload context.
 * @param assetIds - Ready assets owned by the actor for that context, in display order.
 * @returns Completion after all associations are written in the caller's transaction.
 * @throws AttachmentError if any asset is missing, not ready, owned by someone else,
 *   from another context or collaboration, or already linked to a different record.
 */
export const attachAssets: AttachAssets = async (tx, actorId, target, assetIds) => {
  const ids = [...new Set(assetIds)];
  if (!ids.length) return;
  const { rows } = await tx.query<{
    id: string;
    owner_id: string;
    context: string;
    collaboration_id: string | null;
    state: string;
    profile_id: string | null;
    submission_id: string | null;
  }>(
    `SELECT id, owner_id, context, collaboration_id, state, profile_id, submission_id
     FROM assets WHERE id = ANY($1) FOR UPDATE`,
    [ids],
  );
  const byId = new Map(rows.map((row) => [row.id, row]));
  const rejected = ids.filter((id) => {
    const row = byId.get(id);
    if (!row || row.owner_id !== actorId || row.state !== "ready") return true;
    if (target.context === "profile")
      return row.context !== "profile" || (row.profile_id !== null && row.profile_id !== target.profileId);
    return (
      row.context !== "collaboration" ||
      row.collaboration_id !== target.collaborationId ||
      (row.submission_id !== null && row.submission_id !== target.submissionId)
    );
  });
  if (rejected.length) throw new AttachmentError(rejected);

  const column = target.context === "profile" ? "profile_id" : "submission_id";
  const value = target.context === "profile" ? target.profileId : target.submissionId;
  await tx.query(
    `UPDATE assets SET ${column} = $1, position = array_position($2::text[], id) - 1
     WHERE id = ANY($2)`,
    [value, ids],
  );
};

/**
 * @param target - A saved profile or submission.
 * @returns Display metadata for its attached assets in order. Never includes storage keys.
 * @throws If the database read fails.
 */
export async function listAttachedAssets(target: AttachmentTarget): Promise<ReadyAsset[]> {
  const [column, value] =
    target.context === "profile"
      ? ["profile_id", target.profileId]
      : ["submission_id", target.submissionId];
  const { rows } = await getPool().query<ReadyAsset>(
    `SELECT id AS "assetId", media_type AS "mediaType", width, height FROM assets
     WHERE ${column} = $1 AND state = 'ready' ORDER BY position, created_at`,
    [value],
  );
  return rows;
}

/**
 * Resolve a short-lived read URL after checking access.
 * @param assetId - Asset to read.
 * @param variant - "original" or "thumbnail".
 * @param viewer - Verified viewer, or null for anonymous requests.
 * @returns A URL that expires in 5 minutes, or null (NOT_FOUND) when the asset is missing, not ready,
 *   or not visible to the viewer. Profile-attached assets are public. Unlinked uploads are visible only
 *   to their uploader. Submission assets are visible only to the collaboration's two participants.
 * @throws If the database or storage service fails.
 */
export async function getAssetUrl(
  assetId: string,
  variant: "original" | "thumbnail",
  viewer: Actor | null,
): Promise<string | null> {
  const { rows } = await getPool().query<{
    owner_id: string;
    context: string;
    collaboration_id: string | null;
    profile_id: string | null;
    submission_id: string | null;
    original_key: string;
    thumbnail_key: string;
  }>(
    `SELECT owner_id, context, collaboration_id, profile_id, submission_id, original_key, thumbnail_key
     FROM assets WHERE id = $1 AND state = 'ready'`,
    [assetId],
  );
  const asset = rows[0];
  if (!asset) return null;

  let visible = false;
  if (asset.profile_id) visible = true;
  else if (viewer && asset.owner_id === viewer.userId) visible = true;
  else if (viewer && asset.submission_id && asset.collaboration_id)
    visible = (await requireCollaborationParticipant(viewer, asset.collaboration_id)) !== null;
  if (!visible) return null;

  const key = variant === "original" ? asset.original_key : asset.thumbnail_key;
  return getObjectStore().signedUrl(key, URL_TTL_SECONDS);
}
