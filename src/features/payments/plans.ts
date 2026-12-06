import type { Pool, PoolClient } from "pg";
import { getPool, inTransaction } from "@/db/pool";
import { lockCampaign } from "@/features/recruitment/campaigns/records";
import {
  invalidInput,
  type RecruitmentResult,
} from "@/features/recruitment/contract";
import type { Actor } from "@/platform/auth/server";
import { payPlanInput, type PayLine, type PayPlan } from "./contract";

/**
 * @param campaignId - Campaign whose pay to read. Callers check visibility first.
 * @param db - The shared pool, or an open transaction that must see its own writes.
 * @returns The per-contributor pay breakdown, or null for an unpaid or quote-based campaign.
 * @throws If the database read fails.
 */
export async function getPayPlan(
  campaignId: string,
  db: Pool | PoolClient = getPool(),
): Promise<PayPlan | null> {
  const { rows } = await db.query<PayLine & { currency: string }>(
    `SELECT c.pay_currency AS currency, i.label, i.amount_minor AS "amountMinor"
     FROM campaign_pay_items i JOIN campaigns c ON c.id = i.campaign_id
     WHERE i.campaign_id = $1 ORDER BY i.position`,
    [campaignId],
  );
  if (!rows.length) return null;
  const lines = rows.map(({ label, amountMinor }) => ({ label, amountMinor }));
  return {
    currency: rows[0].currency,
    lines,
    perContributorMinor: lines.reduce((sum, line) => sum + line.amountMinor, 0),
  };
}

/**
 * Replace the owner's campaign pay under the campaign row lock. Pay is fixed
 * once a contributor is accepted, so every accepted contributor shares the
 * same terms.
 * @param actor - Verified session actor or null.
 * @param input - Campaign ID, currency code, and up to five parts with integer amounts in minor units. An empty list removes fixed pay.
 * @returns The saved plan, or null when fixed pay was removed, or a recruitment error.
 * @throws If the transaction fails.
 */
export async function savePayPlan(
  actor: Actor | null,
  input: unknown,
): Promise<RecruitmentResult<PayPlan | null>> {
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  if (actor.role !== "builder") return { ok: false, code: "NOT_FOUND" };
  const fields = payPlanInput.safeParse(input);
  if (!fields.success) return invalidInput(fields.error);
  const { campaignId, currency, items } = fields.data;

  return inTransaction(async (tx) => {
    const campaign = await lockCampaign(tx, campaignId, {
      builderId: actor.userId,
    });
    if (!campaign) return { ok: false, code: "NOT_FOUND" };
    if (campaign.status === "closed")
      return { ok: false, code: "INVALID_STATE" };
    if (campaign.remainingSlots < campaign.capacity)
      return {
        ok: false,
        code: "INVALID_STATE",
        fieldErrors: {
          items: ["Pay is fixed once a contributor has been accepted."],
        },
      };

    await tx.query("DELETE FROM campaign_pay_items WHERE campaign_id = $1", [
      campaignId,
    ]);
    for (const [index, item] of items.entries())
      await tx.query(
        `INSERT INTO campaign_pay_items(campaign_id, position, label, amount_minor)
         VALUES ($1, $2, $3, $4)`,
        [campaignId, index + 1, item.label, item.amountMinor],
      );
    await tx.query("UPDATE campaigns SET pay_currency = $2 WHERE id = $1", [
      campaignId,
      items.length ? currency : null,
    ]);
    return { ok: true, data: await getPayPlan(campaignId, tx) };
  });
}
