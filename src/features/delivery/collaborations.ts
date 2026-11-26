import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type { z } from "zod";
import { getPool } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";
import { agreedTerms, type OpenAcceptedCollaboration } from "./contract";
import { notifyDeliveryEvent } from "./events";
import type { CollaborationStatus } from "./workflow";

export type LockedCollaboration = {
  id: string;
  status: CollaborationStatus;
  terms: z.infer<typeof agreedTerms>;
  builderId: string;
  contributorId: string;
  latest: { submissionId: string; version: number } | null;
};

const participantsSql = `
  SELECT w.id, w.status, w.agreed_terms AS terms,
         p.builder_id AS "builderId", a.contributor_id AS "contributorId"
  FROM collaborations w JOIN applications a ON a.id = w.application_id
  JOIN campaigns c ON c.id = a.campaign_id JOIN products p ON p.id = c.product_id
  WHERE w.id = $1`;

/**
 * Create the private workspace for an accepted application inside recruitment's acceptance transaction.
 * Retrying the same acceptance returns the existing collaboration instead of creating a second one.
 * @param tx - The caller's open transaction. Recruitment owns commit and rollback.
 * @param applicationId - The accepted application; one collaboration exists per application.
 * @param participants - Builder and contributor IDs resolved from stored records.
 * @param terms - Agreed campaign brief and compensation snapshot, validated before insert.
 * @returns The collaboration ID, created with status `awaiting_submission`.
 * @throws If the terms are invalid, the participants do not match the application, or the insert fails, so the caller rolls back.
 */
export const openAcceptedCollaboration: OpenAcceptedCollaboration = async (
  tx,
  applicationId,
  participants,
  terms,
) => {
  const snapshot = agreedTerms.parse(terms);
  const owner = await tx.query(
    `SELECT 1 FROM applications a JOIN campaigns c ON c.id = a.campaign_id
     JOIN products p ON p.id = c.product_id
     WHERE a.id = $1 AND a.contributor_id = $2 AND p.builder_id = $3`,
    [applicationId, participants.contributorId, participants.builderId],
  );
  if (!owner.rowCount)
    throw new Error("Collaboration participants do not match the application.");
  const { rows } = await tx.query<{ id: string; created: boolean }>(
    `INSERT INTO collaborations(id, application_id, agreed_terms, status)
     VALUES ($1, $2, $3, 'awaiting_submission')
     ON CONFLICT (application_id) DO UPDATE SET application_id = EXCLUDED.application_id
     RETURNING id, (xmax = 0) AS created`,
    [randomUUID(), applicationId, snapshot],
  );
  const { id, created } = rows[0];
  if (created)
    await notifyDeliveryEvent(tx, {
      collaborationId: id,
      kind: "opened",
      status: "awaiting_submission",
      actorId: participants.builderId,
    });
  return id;
};

/**
 * Take the collaboration row lock before reading state for a submission or review write.
 * @param tx - Transaction that will write the submission or review.
 * @param collaborationId - Collaboration to lock.
 * @returns Participants, agreed terms, status, and the latest submission read after the lock, or null if the ID does not exist.
 * @throws If the database read fails.
 */
export async function lockCollaboration(
  tx: PoolClient,
  collaborationId: string,
): Promise<LockedCollaboration | null> {
  const { rows } = await tx.query<Omit<LockedCollaboration, "latest">>(
    participantsSql + " FOR UPDATE OF w",
    [collaborationId],
  );
  if (!rows[0]) return null;
  const latest = await tx.query<{ submissionId: string; version: number }>(
    `SELECT id AS "submissionId", version FROM submissions
     WHERE collaboration_id = $1 ORDER BY version DESC LIMIT 1`,
    [collaborationId],
  );
  return { ...rows[0], latest: latest.rows[0] ?? null };
}

/**
 * Membership guard shared by the workspace, submissions, and private media routes.
 * @param actor - Verified user from the server session.
 * @param collaborationId - Collaboration the actor is trying to read or write.
 * @returns Participant IDs, the actor's side of the collaboration, and current status; null when the collaboration is missing or the actor is not a participant, which callers report as `NOT_FOUND`.
 * @throws If the database read fails.
 */
export async function requireCollaborationParticipant(
  actor: Actor,
  collaborationId: string,
): Promise<{
  collaborationId: string;
  builderId: string;
  contributorId: string;
  viewerSide: "builder" | "contributor";
  status: CollaborationStatus;
} | null> {
  const { rows } = await getPool().query<Omit<LockedCollaboration, "latest">>(
    participantsSql,
    [collaborationId],
  );
  const work = rows[0];
  if (!work) return null;
  const viewerSide =
    work.builderId === actor.userId
      ? "builder"
      : work.contributorId === actor.userId
        ? "contributor"
        : null;
  if (!viewerSide) return null;
  return {
    collaborationId: work.id,
    builderId: work.builderId,
    contributorId: work.contributorId,
    viewerSide,
    status: work.status,
  };
}
