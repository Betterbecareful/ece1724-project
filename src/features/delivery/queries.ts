import { getPool } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";
import type { CollaborationStatus, ReviewDecision } from "./workflow";

export type WorkspaceSummary = {
  id: string;
  /** Seeds the product's accent color. */
  productId: string;
  product: string;
  brief: string;
  type: "ugc" | "beta";
  status: CollaborationStatus;
};

export type SubmissionVersion = {
  id: string;
  version: number;
  contentUrl: string | null;
  report: string | null;
  submittedAt: Date;
  attachmentIds: string[];
  review: {
    id: string;
    decision: ReviewDecision;
    feedback: string | null;
    reviewedAt: Date;
  } | null;
};

export type CollaborationDetail = WorkspaceSummary & {
  compensationTerms: string | null;
  acceptedQuote: { amountMinor: number; currency: string } | null;
  builder: { id: string; name: string };
  contributor: { id: string; name: string };
  viewerSide: "builder" | "contributor";
  /** Oldest first. Every version keeps its own review after later versions are submitted. */
  submissions: SubmissionVersion[];
};

export type DeliveryTask = WorkspaceSummary & {
  latestVersion: number;
  action: "submit" | "revise" | "review";
};

const scopedWorkspaces = `
    FROM collaborations w JOIN applications a ON a.id = w.application_id
    JOIN campaigns c ON c.id = a.campaign_id JOIN products p ON p.id = c.product_id
    WHERE (p.builder_id = $1 OR a.contributor_id = $1)`;

/**
 * @param actor - Verified participant from the server session.
 * @param collaborationId - Optional workspace ID for a detail lookup.
 * @returns Matching workspaces visible to the actor. Missing and inaccessible IDs both return an empty list.
 * @throws If the database read fails.
 */
export async function listWorkspaces(
  actor: Actor,
  collaborationId?: string,
): Promise<WorkspaceSummary[]> {
  const { rows } = await getPool().query<WorkspaceSummary>(
    `
    SELECT w.id, p.id AS "productId", p.name AS product, w.agreed_terms->>'brief' AS brief,
           w.agreed_terms->>'type' AS type, w.status
    ${scopedWorkspaces}
      AND ($2::text IS NULL OR w.id = $2)
    ORDER BY w.id
  `,
    [actor.userId, collaborationId],
  );
  return rows;
}

/**
 * Private workspace read for either participant.
 * @param actor - Verified participant from the server session.
 * @param collaborationId - Workspace to open.
 * @returns Agreed terms, participants, the viewer's side, status, and every submission in version order with its review; null for a missing ID or a non-participant.
 * @throws If the database read fails.
 */
export async function getCollaboration(
  actor: Actor,
  collaborationId: string,
): Promise<CollaborationDetail | null> {
  const pool = getPool();
  const { rows } = await pool.query<
    Omit<
      CollaborationDetail,
      "submissions" | "viewerSide" | "builder" | "contributor"
    > & {
      builderId: string;
      builderName: string;
      contributorId: string;
      contributorName: string;
    }
  >(
    `
    SELECT w.id, p.id AS "productId", p.name AS product, w.agreed_terms->>'brief' AS brief,
           w.agreed_terms->>'type' AS type, w.status,
           w.agreed_terms->>'compensationTerms' AS "compensationTerms",
           w.agreed_terms->'acceptedQuote' AS "acceptedQuote",
           p.builder_id AS "builderId", bu.name AS "builderName",
           a.contributor_id AS "contributorId", cu.name AS "contributorName"
    FROM collaborations w JOIN applications a ON a.id = w.application_id
    JOIN campaigns c ON c.id = a.campaign_id JOIN products p ON p.id = c.product_id
    JOIN "user" bu ON bu.id = p.builder_id JOIN "user" cu ON cu.id = a.contributor_id
    WHERE (p.builder_id = $1 OR a.contributor_id = $1) AND w.id = $2
  `,
    [actor.userId, collaborationId],
  );
  const work = rows[0];
  if (!work) return null;
  const history = await pool.query<
    Omit<SubmissionVersion, "review"> & {
      reviewId: string | null;
      decision: ReviewDecision | null;
      feedback: string | null;
      reviewedAt: Date | null;
    }
  >(
    `
    SELECT s.id, s.version, s.content_url AS "contentUrl", s.report,
           s.created_at AS "submittedAt",
           ARRAY(SELECT id FROM assets
                 WHERE submission_id = s.id AND state = 'ready'
                 ORDER BY position, created_at) AS "attachmentIds",
           r.id AS "reviewId", r.decision,
           r.feedback, r.created_at AS "reviewedAt"
    FROM submissions s LEFT JOIN reviews r ON r.submission_id = s.id
    WHERE s.collaboration_id = $1
    ORDER BY s.version
  `,
    [collaborationId],
  );
  const { builderId, builderName, contributorId, contributorName, ...terms } =
    work;
  return {
    ...terms,
    builder: { id: builderId, name: builderName },
    contributor: { id: contributorId, name: contributorName },
    viewerSide: builderId === actor.userId ? "builder" : "contributor",
    submissions: history.rows.map(
      ({ reviewId, decision, feedback, reviewedAt, ...submission }) => ({
        ...submission,
        review:
          reviewId && decision && reviewedAt
            ? { id: reviewId, decision, feedback, reviewedAt }
            : null,
      }),
    ),
  };
}

/**
 * Delivery section for both dashboards: collaborations waiting on this actor.
 * @param actor - Verified participant from the server session.
 * @returns For a builder, workspaces in review. For a contributor, workspaces awaiting a first version or a revision. Empty when nothing is waiting.
 * @throws If the database read fails.
 */
export async function listDeliveryTasks(actor: Actor): Promise<DeliveryTask[]> {
  const { rows } = await getPool().query<DeliveryTask>(
    `
    SELECT w.id, p.id AS "productId", p.name AS product, w.agreed_terms->>'brief' AS brief,
           w.agreed_terms->>'type' AS type, w.status,
           COALESCE((SELECT max(version) FROM submissions s WHERE s.collaboration_id = w.id), 0) AS "latestVersion",
           CASE w.status WHEN 'in_review' THEN 'review'
                         WHEN 'changes_requested' THEN 'revise'
                         ELSE 'submit' END AS action
    ${scopedWorkspaces}
      AND ((p.builder_id = $1 AND w.status = 'in_review')
        OR (a.contributor_id = $1 AND w.status IN ('awaiting_submission', 'changes_requested')))
    ORDER BY w.id
  `,
    [actor.userId],
  );
  return rows;
}
