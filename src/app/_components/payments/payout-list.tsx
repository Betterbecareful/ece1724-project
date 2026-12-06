import { ActionLink } from "@/components/ui/action";
import {
  totalsByCurrency,
  type Payout,
} from "@/features/payments/contract";
import { accentProps } from "@/shared/accent";
import { formatMoney } from "@/shared/currency";
import { EmptyState } from "../empty-state";
import { Listing } from "../listing";
import { collaborationPath } from "../recruitment/links";
import { MarkPaidForm } from "./pay-forms";
import { PayoutStatusBadge, PayoutTotalsRow } from "./pay-summary";

const dateFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});

/**
 * @param props - Payouts visible to the viewer, the viewer's side, and copy for an empty list.
 * @returns Paid, owed, and reserved totals, then one row per payout with its parts. Builders can record payment for approved work.
 */
export function PayoutList({
  payouts,
  viewer,
  empty,
}: {
  payouts: Payout[];
  viewer: "builder" | "contributor";
  empty: string;
}) {
  if (!payouts.length) return <EmptyState title={empty} />;
  return (
    <div className="grid gap-3">
      <PayoutTotalsRow totals={totalsByCurrency(payouts)} viewer={viewer} />
      <Listing>
        {payouts.map((payout) => (
          <li
            key={payout.id}
            {...accentProps(payout.productId)}
            className="grid gap-3 p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg wrap-anywhere">
                    {viewer === "builder"
                      ? `${payout.contributor} · ${payout.product}`
                      : payout.product}
                  </h3>
                  <PayoutStatusBadge status={payout.status} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground wrap-anywhere">
                  {payout.lines
                    .map(
                      (line) =>
                        `${line.label} ${formatMoney(line.amountMinor, payout.currency)}`,
                    )
                    .join(" · ")}
                </p>
              </div>
              <p className="text-right tabular-nums">
                <span className="text-lg font-bold">
                  {formatMoney(payout.amountMinor, payout.currency)}
                </span>
                {viewer === "builder" && (
                  <span className="block text-sm text-muted-foreground">
                    + {formatMoney(payout.feeMinor, payout.currency)} fee
                  </span>
                )}
              </p>
            </div>
            {payout.paidAt && (
              <p className="text-sm">
                Paid {dateFormat.format(payout.paidAt)}
                {payout.paidReference && ` · ${payout.paidReference}`}
              </p>
            )}
            {viewer === "builder" && payout.status === "due" && (
              <MarkPaidForm
                payoutId={payout.id}
                collaborationId={payout.collaborationId}
              />
            )}
            <ActionLink
              variant="inline"
              className="min-h-11 w-fit"
              href={collaborationPath(payout.collaborationId)}
              arrow="right"
            >
              Open collaboration
            </ActionLink>
          </li>
        ))}
      </Listing>
    </div>
  );
}
