import { getPool } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";

export type WorkspaceSummary = {
  id: string;
  product: string;
  brief: string;
  type: "ugc" | "beta";
  status:
    "awaiting_submission" | "in_review" | "changes_requested" | "approved";
};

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
    SELECT w.id, p.name AS product, w.agreed_terms->>'brief' AS brief,
           w.agreed_terms->>'type' AS type, w.status
    FROM collaborations w JOIN applications a ON a.id = w.application_id
    JOIN campaigns c ON c.id = a.campaign_id JOIN products p ON p.id = c.product_id
    WHERE (p.builder_id = $1 OR a.contributor_id = $1)
      AND ($2::text IS NULL OR w.id = $2)
    ORDER BY w.id
  `,
    [actor.userId, collaborationId],
  );
  return rows;
}
