import type { PoolClient } from "pg";
import { getPool } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";
import type { CampaignStatus, CampaignType } from "../contract";

export type ManagedCampaign = {
  id: string;
  productId: string;
  product: string;
  type: CampaignType;
  platform: string;
  category: string;
  brief: string;
  deadline: Date;
  capacity: number;
  status: CampaignStatus;
  compensationTerms: string | null;
  remainingSlots: number;
};

type CampaignRecord = Omit<ManagedCampaign, "remainingSlots"> & {
  builderId: string;
};

export const campaignColumns = `
  c.id, c.product_id AS "productId", p.name AS product, c.type, c.platform,
  c.category, c.brief, c.application_deadline AS deadline, c.capacity,
  c.status, c.compensation_terms AS "compensationTerms"`;

export const remainingSlotsSql = `
  c.capacity - (SELECT count(*)::int FROM applications a
                WHERE a.campaign_id = c.id AND a.status = 'accepted')`;

/**
 * @param actor - Verified session actor.
 * @param campaignId - Campaign to authorize.
 * @returns Owner-scoped campaign data, or null when the campaign is missing or inaccessible.
 * @throws If the database read fails.
 */
export async function requireCampaignOwner(
  actor: Actor,
  campaignId: string,
): Promise<ManagedCampaign | null> {
  if (actor.role !== "builder") return null;
  const { rows } = await getPool().query<ManagedCampaign>(
    `SELECT ${campaignColumns}, ${remainingSlotsSql} AS "remainingSlots"
     FROM campaigns c JOIN products p ON p.id = c.product_id
     WHERE c.id = $1 AND p.builder_id = $2`,
    [campaignId, actor.userId],
  );
  return rows[0] ?? null;
}

/**
 * Serialize recruitment writes and read current eligibility after acquiring the lock.
 * @param tx - The caller's recruitment transaction, which owns commit and rollback.
 * @param campaignId - Campaign to lock.
 * @param scope - Verified builder ID for edits and decisions, or public visibility for applications.
 * @returns The locked campaign and current eligibility, or null when missing or inaccessible.
 * @throws If the database read or lock acquisition fails.
 */
export async function lockCampaign(
  tx: PoolClient,
  campaignId: string,
  scope: { builderId: string } | "public",
) {
  const locked = await tx.query(
    "SELECT id FROM campaigns WHERE id = $1 FOR UPDATE",
    [campaignId],
  );
  if (!locked.rowCount) return null;

  const {
    rows: [campaign],
  } = await tx.query<
    CampaignRecord & {
      remainingSlots: number;
      deadlinePassed: boolean;
    }
  >(
    `SELECT ${campaignColumns}, p.builder_id AS "builderId",
            ${remainingSlotsSql} AS "remainingSlots",
            c.application_deadline <= clock_timestamp() AS "deadlinePassed"
     FROM campaigns c JOIN products p ON p.id = c.product_id
     WHERE c.id = $1 AND (
       ($2::text IS NULL AND c.status <> 'draft') OR p.builder_id = $2
     )`,
    [campaignId, scope === "public" ? null : scope.builderId],
  );
  return campaign ?? null;
}
