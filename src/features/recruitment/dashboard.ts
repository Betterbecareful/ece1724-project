import { getPool } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";
import { remainingSlotsSql } from "./campaigns/records";
import { listMyProducts } from "./campaigns/queries";
import type {
  ApplicationStatus,
  CampaignStatus,
  CampaignType,
} from "./contract";

type BuilderCampaign = {
  id: string;
  productId: string;
  product: string;
  type: CampaignType;
  status: CampaignStatus;
  capacity: number;
  remainingSlots: number;
  pendingCount: number;
  deadline: Date;
};

type ContributorApplication = {
  id: string;
  campaignId: string;
  productId: string;
  product: string;
  type: CampaignType;
  status: ApplicationStatus;
  collaborationId: string | null;
};

/**
 * @param actor - Verified session actor.
 * @returns The builder's own products, campaigns, and application counts, or null for another role.
 * @throws If a database read fails.
 */
export async function getBuilderDashboard(actor: Actor) {
  if (actor.role !== "builder") return null;
  const [products, campaigns] = await Promise.all([
    listMyProducts(actor),
    getPool().query<BuilderCampaign>(
      `SELECT c.id, c.product_id AS "productId", p.name AS product, c.type, c.status, c.capacity,
              c.application_deadline AS deadline, ${remainingSlotsSql} AS "remainingSlots",
              (SELECT count(*)::int FROM applications a
               WHERE a.campaign_id = c.id AND a.status = 'pending') AS "pendingCount"
       FROM campaigns c JOIN products p ON p.id = c.product_id
       WHERE p.builder_id = $1
       ORDER BY CASE c.status WHEN 'open' THEN 0 WHEN 'draft' THEN 1 ELSE 2 END,
                c.application_deadline, c.id`,
      [actor.userId],
    ),
  ]);
  return { products, campaigns: campaigns.rows };
}

/**
 * @param actor - Verified session actor.
 * @returns The contributor's own applications and accepted workspace links, or null for another role.
 * @throws If the database read fails.
 */
export async function getContributorDashboard(actor: Actor) {
  if (actor.role !== "contributor") return null;
  const { rows } = await getPool().query<ContributorApplication>(
    `SELECT a.id, c.id AS "campaignId", c.product_id AS "productId", p.name AS product, c.type, a.status,
            w.id AS "collaborationId"
     FROM applications a JOIN campaigns c ON c.id = a.campaign_id
     JOIN products p ON p.id = c.product_id
     LEFT JOIN collaborations w ON w.application_id = a.id
     WHERE a.contributor_id = $1 AND c.status <> 'draft'
     ORDER BY CASE a.status WHEN 'pending' THEN 0 WHEN 'accepted' THEN 1 ELSE 2 END,
              c.application_deadline, a.id`,
    [actor.userId],
  );
  return { applications: rows };
}
