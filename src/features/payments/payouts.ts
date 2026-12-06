import { randomUUID } from "node:crypto";
import { inTransaction } from "@/db/pool";
import {
  invalidInput,
  type RecruitmentResult,
} from "@/features/recruitment/contract";
import type { Actor } from "@/platform/auth/server";
import {
  markPaidInput,
  platformFee,
  type PayLine,
  type ReservePayout,
} from "./contract";
import { getPayPlan } from "./plans";

/**
 * Reserve what the builder owes a newly accepted contributor: their accepted
 * quote when they sent one, otherwise the campaign's fixed pay. Retrying the
 * same acceptance keeps the first reservation.
 */
export const reservePayout: ReservePayout = async (
  tx,
  { collaborationId, campaignId, acceptedQuote },
) => {
  const plan = acceptedQuote
    ? {
        currency: acceptedQuote.currency,
        lines: [
          { label: "Accepted quote", amountMinor: acceptedQuote.amountMinor },
        ] satisfies PayLine[],
      }
    : await getPayPlan(campaignId, tx);
  const amountMinor =
    plan?.lines.reduce((sum, line) => sum + line.amountMinor, 0) ?? 0;
  if (!plan || amountMinor <= 0) return null;

  const { rows } = await tx.query<{ id: string }>(
    `INSERT INTO payouts(id, collaboration_id, currency, lines, amount_minor, fee_minor)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (collaboration_id) DO UPDATE SET collaboration_id = EXCLUDED.collaboration_id
     RETURNING id`,
    [
      randomUUID(),
      collaborationId,
      plan.currency,
      JSON.stringify(plan.lines),
      amountMinor,
      platformFee(amountMinor),
    ],
  );
  return rows[0].id;
};

/**
 * Record that the builder paid an approved contributor outside LaunchBridge.
 * The payout row lock makes a double click or a second tab record one payment.
 * @param actor - Verified session actor or null; only the campaign owner may record payment.
 * @param input - Payout ID and an optional reference such as an e-Transfer number.
 * @returns When the payment was recorded, the same result on a repeat, or a recruitment error. Work that is not yet approved returns `INVALID_STATE`.
 * @throws If the transaction fails.
 */
export async function markPayoutPaid(
  actor: Actor | null,
  input: unknown,
): Promise<RecruitmentResult<{ payoutId: string; paidAt: Date }>> {
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  if (actor.role !== "builder") return { ok: false, code: "NOT_FOUND" };
  const fields = markPaidInput.safeParse(input);
  if (!fields.success) return invalidInput(fields.error);
  const { payoutId, reference } = fields.data;

  return inTransaction(async (tx) => {
    const {
      rows: [payout],
    } = await tx.query<{ paidAt: Date | null; workStatus: string }>(
      `SELECT po.paid_at AS "paidAt", w.status AS "workStatus"
       FROM payouts po JOIN collaborations w ON w.id = po.collaboration_id
       JOIN applications a ON a.id = w.application_id
       JOIN campaigns c ON c.id = a.campaign_id JOIN products p ON p.id = c.product_id
       WHERE po.id = $1 AND p.builder_id = $2
       FOR UPDATE OF po`,
      [payoutId, actor.userId],
    );
    if (!payout) return { ok: false, code: "NOT_FOUND" };
    if (payout.paidAt)
      return { ok: true, data: { payoutId, paidAt: payout.paidAt } };
    if (payout.workStatus !== "approved")
      return { ok: false, code: "INVALID_STATE" };

    const {
      rows: [paid],
    } = await tx.query<{ paidAt: Date }>(
      `UPDATE payouts SET paid_at = now(), paid_reference = $2
       WHERE id = $1 RETURNING paid_at AS "paidAt"`,
      [payoutId, reference || null],
    );
    return { ok: true, data: { payoutId, paidAt: paid.paidAt } };
  });
}
