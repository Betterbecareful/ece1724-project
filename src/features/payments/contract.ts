import type { PoolClient } from "pg";
import { z } from "zod";
import { resourceId } from "@/features/recruitment/contract";

/** LaunchBridge's fee on contributor pay, in basis points (10%). The builder pays it on top. */
export const PLATFORM_FEE_BPS = 1000;

export const currencyCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Enter a three-letter currency code.");

export const payLine = z.object({
  label: z.string().trim().min(1, "Name this part.").max(80),
  amountMinor: z
    .number("Enter an amount such as 25 or 12.50.")
    .int()
    .positive("Enter an amount above zero.")
    .max(100_000_000),
});
export type PayLine = z.infer<typeof payLine>;

/** Builder input for a campaign's pay. No items makes the campaign unpaid or quote-based. */
export const payPlanInput = z.object({
  campaignId: resourceId,
  currency: currencyCode,
  items: z.array(payLine).max(5, "Use at most five parts."),
});

export const markPaidInput = z.object({
  payoutId: resourceId,
  reference: z.string().trim().max(120).optional(),
});

export type PayPlan = {
  currency: string;
  lines: PayLine[];
  /** Sum of the lines: what one accepted contributor earns. */
  perContributorMinor: number;
};

export type Budget = {
  currency: string;
  slots: number;
  lines: (PayLine & { totalMinor: number })[];
  /** Contributor pay for every slot. */
  subtotalMinor: number;
  feeMinor: number;
  totalMinor: number;
};

/** reserved: accepted, work not yet approved. due: approved, not yet paid. paid: the builder recorded the payment. */
export type PayoutStatus = "reserved" | "due" | "paid";

export type Payout = {
  id: string;
  collaborationId: string;
  productId: string;
  product: string;
  contributor: string;
  currency: string;
  lines: PayLine[];
  amountMinor: number;
  feeMinor: number;
  status: PayoutStatus;
  paidAt: Date | null;
  paidReference: string | null;
};

/** Money totals for one currency. */
export type PayoutTotals = {
  currency: string;
  reservedMinor: number;
  dueMinor: number;
  paidMinor: number;
};

/**
 * Port implemented by payments and called by recruitment inside the acceptance
 * transaction, right after the collaboration opens.
 * @param tx - The open acceptance transaction. Recruitment owns commit and rollback.
 * @param acceptance - The new collaboration, its campaign, and the applicant's quote if they sent one.
 * @returns The payout ID, or null when the campaign pays nothing.
 * @throws If the insert fails, so the caller rolls back the acceptance.
 */
export type ReservePayout = (
  tx: PoolClient,
  acceptance: {
    collaborationId: string;
    campaignId: string;
    acceptedQuote: { amountMinor: number; currency: string } | null;
  },
) => Promise<string | null>;

/** @returns The platform fee on an amount of contributor pay, rounded to the nearest minor unit. */
export function platformFee(amountMinor: number) {
  return Math.round((amountMinor * PLATFORM_FEE_BPS) / 10_000);
}

/** @returns The cost of filling every slot: each part times the slot count, the platform fee, and the total. */
export function budgetFor(plan: PayPlan, slots: number): Budget {
  const lines = plan.lines.map((line) => ({
    ...line,
    totalMinor: line.amountMinor * slots,
  }));
  const subtotalMinor = plan.perContributorMinor * slots;
  const feeMinor = platformFee(subtotalMinor);
  return {
    currency: plan.currency,
    slots,
    lines,
    subtotalMinor,
    feeMinor,
    totalMinor: subtotalMinor + feeMinor,
  };
}

/** @returns Reserved, due, and paid amounts per currency, in first-seen order. */
export function totalsByCurrency(payouts: Payout[]): PayoutTotals[] {
  const totals = new Map<string, PayoutTotals>();
  for (const payout of payouts) {
    const total = totals.get(payout.currency) ?? {
      currency: payout.currency,
      reservedMinor: 0,
      dueMinor: 0,
      paidMinor: 0,
    };
    total[`${payout.status}Minor`] += payout.amountMinor;
    totals.set(payout.currency, total);
  }
  return [...totals.values()];
}
