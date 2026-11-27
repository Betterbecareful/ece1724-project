import { getPool } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";
import type { ApplicationQuote, ApplicationStatus } from "../contract";
import type { PublicProfile } from "@/features/portfolios/queries";

export type Application = {
  id: string;
  status: ApplicationStatus;
  pitch: string;
  quote: ApplicationQuote | null;
  collaborationId: string | null;
};

type Applicant = Application & {
  displayName: string;
  profile: PublicProfile | null;
};

export const applicationQuoteSql = `
  CASE WHEN a.quote_currency IS NOT NULL
       THEN jsonb_build_object('amountMinor', a.quote_amount_minor, 'currency', a.quote_currency)
  END`;

/**
 * @param actor - Verified session actor.
 * @param campaignId - Public campaign to look up.
 * @returns The contributor's own application and workspace link, or null when unavailable.
 * @throws If the database read fails.
 */
export async function getMyApplication(
  actor: Actor,
  campaignId: string,
): Promise<Application | null> {
  if (actor.role !== "contributor") return null;
  const { rows } = await getPool().query<Application>(
    `SELECT a.id, a.status, a.pitch, ${applicationQuoteSql} AS quote,
            w.id AS "collaborationId"
     FROM applications a JOIN campaigns c ON c.id = a.campaign_id
     LEFT JOIN collaborations w ON w.application_id = a.id
     WHERE a.campaign_id = $1 AND a.contributor_id = $2 AND c.status <> 'draft'`,
    [campaignId, actor.userId],
  );
  return rows[0] ?? null;
}

/**
 * @param actor - Verified session actor.
 * @param campaignId - Campaign whose applicants the builder wants to review.
 * @returns Applicant pitches, quotes, and profile summaries, or null when the campaign is missing or inaccessible.
 * @throws If the database read fails.
 */
export async function listCampaignApplications(
  actor: Actor,
  campaignId: string,
): Promise<Applicant[] | null> {
  if (actor.role !== "builder") return null;
  const {
    rows: [result],
  } = await getPool().query<{ applicants: Applicant[] }>(
    `SELECT COALESCE((
       SELECT jsonb_agg(applicant ORDER BY applicant.status <> 'pending', applicant."displayName", applicant.id)
       FROM (
         SELECT a.id, a.status, a.pitch, ${applicationQuoteSql} AS quote,
                w.id AS "collaborationId", COALESCE(profile.display_name, u.name) AS "displayName",
                CASE WHEN profile.id IS NOT NULL THEN jsonb_build_object(
                  'id', profile.id, 'displayName', profile.display_name,
                  'platforms', profile.platforms, 'interests', profile.interests
                ) END AS profile
         FROM applications a
         JOIN "user" u ON u.id = a.contributor_id
         LEFT JOIN profiles profile ON profile.contributor_id = a.contributor_id
         LEFT JOIN collaborations w ON w.application_id = a.id
         WHERE a.campaign_id = c.id
       ) applicant
     ), '[]') AS applicants
     FROM campaigns c JOIN products p ON p.id = c.product_id
     WHERE c.id = $1 AND p.builder_id = $2`,
    [campaignId, actor.userId],
  );
  return result?.applicants ?? null;
}
