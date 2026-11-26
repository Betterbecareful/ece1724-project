import { randomUUID } from "node:crypto";
import { getPool, inTransaction } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";
import type { AttachAssets } from "@/features/portfolios/contract";
import { AttachmentRejected } from "./contract";
import { lockCollaboration } from "./collaborations";
import { notifyDeliveryEvent } from "./events";
import {
  canSubmit,
  reviewSubmissionInput,
  statusAfterReview,
  submitWorkInput,
  toFieldErrors,
  validateSubmissionContent,
  type DeliveryResult,
  type ReviewSubmissionInput,
  type SubmitWorkInput,
} from "./workflow";

/**
 * Stand-in used until the portfolio asset store is wired in. Submissions without
 * attachments succeed; any attachment ID is rejected so no unverified file is bound.
 */
export const attachAssetsUnavailable: AttachAssets = async (
  _tx,
  _actorId,
  _target,
  assetIds,
) => {
  if (assetIds.length)
    throw new AttachmentRejected("Attachments are not available yet.");
};

class Rollback extends Error {
  constructor(readonly result: DeliveryResult<never>) {
    super(result.ok ? "" : result.code);
  }
}

function isUniqueViolation(error: unknown) {
  return (error as { code?: unknown } | null)?.code === "23505";
}

/**
 * Create the next version of a contributor's deliverable.
 * Locks the collaboration, checks the expected version, inserts the submission,
 * attaches assets, and moves the collaboration to `in_review` in one transaction owned here.
 * @param actor - Verified user from the server session; must be the collaboration's contributor.
 * @param input - Collaboration ID, the latest version the contributor saw (0 before the first), a content link for UGC or a report for beta, and optional ready asset IDs from this collaboration.
 * @param deps - Optional `attachAssets` port; defaults to the stand-in that rejects attachments.
 * @returns The new submission ID, its version, and `in_review`. Returns `NOT_FOUND` for a missing collaboration or an outsider, `FORBIDDEN` for the builder, `INVALID_INPUT` with field errors for bad content or rejected attachments, and `INVALID_STATE` when the collaboration is in review, approved, or the expected version is stale.
 * @throws If the database or attachment port fails unexpectedly; nothing is committed.
 */
export async function submitWork(
  actor: Actor,
  input: SubmitWorkInput,
  deps: { attachAssets?: AttachAssets } = {},
): Promise<
  DeliveryResult<{ submissionId: string; version: number; status: "in_review" }>
> {
  const parsed = submitWorkInput.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      code: "INVALID_INPUT",
      fieldErrors: toFieldErrors(parsed.error),
    };
  const { collaborationId, expectedVersion, assetIds } = parsed.data;
  const attachAssets = deps.attachAssets ?? attachAssetsUnavailable;
  try {
    return await inTransaction(async (tx) => {
      const work = await lockCollaboration(tx, collaborationId);
      if (
        !work ||
        (work.builderId !== actor.userId && work.contributorId !== actor.userId)
      )
        throw new Rollback({ ok: false, code: "NOT_FOUND" });
      if (work.contributorId !== actor.userId)
        throw new Rollback({ ok: false, code: "FORBIDDEN" });
      const content = validateSubmissionContent(work.terms.type, parsed.data);
      if (!content.ok)
        throw new Rollback({
          ok: false,
          code: "INVALID_INPUT",
          fieldErrors: content.fieldErrors,
        });
      const latestVersion = work.latest?.version ?? 0;
      if (!canSubmit(work.status) || latestVersion !== expectedVersion)
        throw new Rollback({ ok: false, code: "INVALID_STATE" });

      const submissionId = randomUUID();
      const version = latestVersion + 1;
      await tx.query(
        `INSERT INTO submissions(id, collaboration_id, version, submitted_by, content_url, report)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          submissionId,
          collaborationId,
          version,
          actor.userId,
          content.content.contentUrl,
          content.content.report,
        ],
      );
      try {
        await attachAssets(
          tx,
          actor.userId,
          { context: "collaboration", collaborationId, submissionId },
          assetIds,
        );
      } catch (error) {
        if (!(error instanceof AttachmentRejected)) throw error;
        throw new Rollback({
          ok: false,
          code: "INVALID_INPUT",
          fieldErrors: { assetIds: [error.message] },
        });
      }
      await tx.query(
        "UPDATE collaborations SET status = 'in_review' WHERE id = $1",
        [collaborationId],
      );
      await notifyDeliveryEvent(tx, {
        collaborationId,
        kind: "submitted",
        status: "in_review",
        version,
        actorId: actor.userId,
      });
      return {
        ok: true as const,
        data: { submissionId, version, status: "in_review" as const },
      };
    });
  } catch (error) {
    if (error instanceof Rollback) return error.result;
    if (isUniqueViolation(error)) return { ok: false, code: "INVALID_STATE" };
    throw error;
  }
}

/**
 * Record the builder's decision on the latest submission.
 * Locks the collaboration, verifies the submission is the current version awaiting review,
 * inserts one review, and updates the collaboration status in one transaction owned here.
 * @param actor - Verified user from the server session; must be the collaboration's builder.
 * @param input - Submission ID, `request_changes` or `approve`, and feedback (required for a change request).
 * @returns The review ID and the new status (`changes_requested` or `approved`). Returns `NOT_FOUND` for a missing submission or an outsider, `FORBIDDEN` for the contributor, `INVALID_INPUT` for missing feedback, and `INVALID_STATE` for an earlier version, an already reviewed version, or an approved collaboration.
 * @throws If the database fails unexpectedly; nothing is committed.
 */
export async function reviewSubmission(
  actor: Actor,
  input: ReviewSubmissionInput,
): Promise<
  DeliveryResult<{
    reviewId: string;
    collaborationId: string;
    status: "changes_requested" | "approved";
  }>
> {
  const parsed = reviewSubmissionInput.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      code: "INVALID_INPUT",
      fieldErrors: toFieldErrors(parsed.error),
    };
  const { submissionId, decision, feedback } = parsed.data;
  const target = await getPool().query<{ collaborationId: string }>(
    `SELECT collaboration_id AS "collaborationId" FROM submissions WHERE id = $1`,
    [submissionId],
  );
  const collaborationId = target.rows[0]?.collaborationId;
  if (!collaborationId) return { ok: false, code: "NOT_FOUND" };
  try {
    return await inTransaction(async (tx) => {
      const work = await lockCollaboration(tx, collaborationId);
      if (
        !work ||
        (work.builderId !== actor.userId && work.contributorId !== actor.userId)
      )
        throw new Rollback({ ok: false, code: "NOT_FOUND" });
      if (work.builderId !== actor.userId)
        throw new Rollback({ ok: false, code: "FORBIDDEN" });
      if (
        work.status !== "in_review" ||
        work.latest?.submissionId !== submissionId
      )
        throw new Rollback({ ok: false, code: "INVALID_STATE" });

      const reviewId = randomUUID();
      const status = statusAfterReview(decision);
      await tx.query(
        `INSERT INTO reviews(id, submission_id, reviewer_id, decision, feedback)
         VALUES ($1, $2, $3, $4, $5)`,
        [reviewId, submissionId, actor.userId, decision, feedback ?? null],
      );
      await tx.query("UPDATE collaborations SET status = $2 WHERE id = $1", [
        collaborationId,
        status,
      ]);
      await notifyDeliveryEvent(tx, {
        collaborationId,
        kind: status,
        status,
        version: work.latest.version,
        actorId: actor.userId,
      });
      return { ok: true as const, data: { reviewId, collaborationId, status } };
    });
  } catch (error) {
    if (error instanceof Rollback) return error.result;
    if (isUniqueViolation(error)) return { ok: false, code: "INVALID_STATE" };
    throw error;
  }
}
