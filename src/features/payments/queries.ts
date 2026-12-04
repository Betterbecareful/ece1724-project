import { getPool } from "@/db/pool";
import { requireCampaignOwner } from "@/features/recruitment/campaigns/records";
import type { Actor } from "@/platform/auth/server";
import { budgetFor, type Budget, type Payout, type PayPlan } from "./contract";
import { getPayPlan } from "./plans";

const payoutSql = `
  SELECT po.id, po.collaboration_id AS "collaborationId", pr.id AS "productId",
         pr.name AS product,
         COALESCE(profile.display_name, u.name) AS contributor,
         po.currency, po.lines, po.amount_minor AS "amountMinor",
         po.fee_minor AS "feeMinor",
         CASE WHEN po.paid_at IS NOT NULL THEN 'paid'
              WHEN w.status = 'approved' THEN 'due' ELSE 'reserved' END AS status,
         po.paid_at AS "paidAt", po.paid_reference AS "paidReference"
  FROM payouts po JOIN collaborations w ON w.id = po.collaboration_id
  JOIN applications a ON a.id = w.application_id
  JOIN campaigns c ON c.id = a.campaign_id
  JOIN products pr ON pr.id = c.product_id
  JOIN "user" u ON u.id = a.contributor_id
  LEFT JOIN profiles profile ON profile.contributor_id = a.contributor_id`;

const payoutOrder = `
  ORDER BY CASE WHEN po.paid_at IS NOT NULL THEN 2
                WHEN w.status = 'approved' THEN 0 ELSE 1 END,
           po.reserved_at DESC, po.id`;

/**
 * @param actor - Verified session actor.
 * @returns The builder's payouts across their campaigns, or the contributor's own earnings. Payouts that are due come first.
 * @throws If the database read fails.
 */
export async function listPayouts(actor: Actor): Promise<Payout[]> {
  const owner =
    actor.role === "builder" ? "pr.builder_id" : "a.contributor_id";
  const { rows } = await getPool().query<Payout>(
    `${payoutSql} WHERE ${owner} = $1 ${payoutOrder}`,
    [actor.userId],
  );
  return rows;
}

/**
 * @param actor - Verified session actor.
 * @param collaborationId - Collaboration whose payout to read.
 * @returns The payout for a participant of that collaboration, or null when it pays nothing or the viewer is not a participant.
 * @throws If the database read fails.
 */
export async function getCollaborationPayout(
  actor: Actor,
  collaborationId: string,
): Promise<Payout | null> {
  const { rows } = await getPool().query<Payout>(
    `${payoutSql}
     WHERE po.collaboration_id = $1 AND $2 IN (pr.builder_id, a.contributor_id)`,
    [collaborationId, actor.userId],
  );
  return rows[0] ?? null;
}

export type CampaignPayments = {
  plan: PayPlan | null;
  budget: Budget | null;
  payouts: Payout[];
  editable: boolean;
};

/**
 * @param actor - Verified session actor; only the campaign owner sees the budget.
 * @param campaignId - Campaign to summarize.
 * @returns The pay plan, the budget for every slot, the payouts reserved so far, and whether the pay can still change. Null for anyone but the owner.
 * @throws If a database read fails.
 */
export async function getCampaignPayments(
  actor: Actor,
  campaignId: string,
): Promise<CampaignPayments | null> {
  const campaign = await requireCampaignOwner(actor, campaignId);
  if (!campaign) return null;
  const [plan, { rows: payouts }] = await Promise.all([
    getPayPlan(campaignId),
    getPool().query<Payout>(`${payoutSql} WHERE c.id = $1 ${payoutOrder}`, [
      campaignId,
    ]),
  ]);
  return {
    plan,
    budget: plan ? budgetFor(plan, campaign.capacity) : null,
    payouts,
    editable:
      campaign.status !== "closed" &&
      campaign.remainingSlots === campaign.capacity,
  };
}
