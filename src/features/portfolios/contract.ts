import type { PoolClient } from "pg";

export type AttachmentTarget =
  | { context: "profile"; profileId: string }
  | { context: "collaboration"; collaborationId: string; submissionId: string };

/**
 * Port implemented by portfolios for profile saves and delivery submissions.
 * @param tx - The transaction creating or updating the parent record.
 * @param actorId - Verified uploader ID from the session.
 * @param target - The destination profile or submission and its upload context.
 * @param assetIds - Ready assets owned by the actor for that context.
 * @returns Completion after all associations are written in the caller's transaction.
 * @throws If any asset is missing, belongs to another owner or context, or is already bound elsewhere.
 */
export type AttachAssets = (
  tx: PoolClient,
  actorId: string,
  target: AttachmentTarget,
  assetIds: readonly string[],
) => Promise<void>;
