import { Badge } from "@/components/ui/badge";
import {
  PLATFORM_FEE_BPS,
  type Budget,
  type PayLine,
  type PayoutStatus,
  type PayoutTotals,
} from "@/features/payments/contract";
import { cn } from "@/shared/classnames";
import { formatMoney } from "@/shared/currency";

const statuses = {
  reserved: { label: "Awaiting approval", variant: "info" },
  due: { label: "Payment due", variant: "warning" },
  paid: { label: "Paid", variant: "success" },
} as const;

export const feePercent = `${PLATFORM_FEE_BPS / 100}%`;

export function PayoutStatusBadge({ status }: { status: PayoutStatus }) {
  const { label, variant } = statuses[status];
  return <Badge variant={variant}>{label}</Badge>;
}

/**
 * @param props - Pay lines for one contributor, their currency, and a label for the total row.
 * @returns Each part and its amount, then the total.
 */
export function PayBreakdown({
  lines,
  currency,
  totalLabel,
  className,
}: {
  lines: PayLine[];
  currency: string;
  totalLabel: string;
  className?: string;
}) {
  const total = lines.reduce((sum, line) => sum + line.amountMinor, 0);
  return (
    <dl className={cn("grid gap-1.5 tabular-nums", className)}>
      {lines.map((line, index) => (
        <div key={index} className="flex justify-between gap-4">
          <dt className="wrap-anywhere">{line.label}</dt>
          <dd className="whitespace-nowrap">
            {formatMoney(line.amountMinor, currency)}
          </dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 border-t pt-1.5 font-semibold">
        <dt>{totalLabel}</dt>
        <dd className="whitespace-nowrap">{formatMoney(total, currency)}</dd>
      </div>
    </dl>
  );
}

/**
 * @param props - The campaign budget and the noun for one contributor.
 * @returns A table of each part per contributor and for every slot, then the subtotal, platform fee, and total.
 */
export function BudgetTable({
  budget,
  unit,
}: {
  budget: Budget;
  unit: string;
}) {
  const money = (amount: number) => formatMoney(amount, budget.currency);
  const slots = budget.slots === 1 ? "1 slot" : `${budget.slots} slots`;
  return (
    <table className="w-full text-left tabular-nums">
      <caption className="sr-only">
        Budget for {slots}, in {budget.currency}
      </caption>
      <thead className="text-[0.84rem] text-muted-foreground">
        <tr>
          <th scope="col" className="py-1.5 font-medium">
            Part
          </th>
          <th scope="col" className="py-1.5 text-right font-medium">
            Per {unit}
          </th>
          <th scope="col" className="py-1.5 text-right font-medium">
            {slots}
          </th>
        </tr>
      </thead>
      <tbody className="divide-y border-y">
        {budget.lines.map((line, index) => (
          <tr key={index}>
            <th scope="row" className="py-2 pr-3 font-normal wrap-anywhere">
              {line.label}
            </th>
            <td className="py-2 text-right">{money(line.amountMinor)}</td>
            <td className="py-2 pl-3 text-right">{money(line.totalMinor)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" colSpan={2} className="pt-2 font-normal">
            {unit[0].toUpperCase() + unit.slice(1)} pay
          </th>
          <td className="pt-2 text-right">{money(budget.subtotalMinor)}</td>
        </tr>
        <tr>
          <th scope="row" colSpan={2} className="pt-1 font-normal">
            Platform fee ({feePercent})
          </th>
          <td className="pt-1 text-right">{money(budget.feeMinor)}</td>
        </tr>
        <tr className="font-bold">
          <th scope="row" colSpan={2} className="pt-1">
            Total budget
          </th>
          <td className="pt-1 text-right">{money(budget.totalMinor)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

const totalLabels = {
  builder: { paidMinor: "Paid", dueMinor: "Owed", reservedMinor: "Reserved" },
  contributor: {
    paidMinor: "Paid to you",
    dueMinor: "Owed to you",
    reservedMinor: "Awaiting approval",
  },
} as const;

/**
 * @param props - Totals per currency and whose point of view to label them from.
 * @returns One row of paid, owed, and reserved amounts for each currency.
 */
export function PayoutTotalsRow({
  totals,
  viewer,
}: {
  totals: PayoutTotals[];
  viewer: "builder" | "contributor";
}) {
  const labels = totalLabels[viewer];
  return (
    <div className="grid gap-3">
      {totals.map((total) => (
        <dl
          key={total.currency}
          className="grid grid-cols-3 gap-3 rounded-panel border bg-card p-4 shadow-panel"
        >
          {(["paidMinor", "dueMinor", "reservedMinor"] as const).map((key) => (
            <div key={key} className="min-w-0">
              <dt className="text-[0.84rem] text-muted-foreground">
                {labels[key]}
              </dt>
              <dd className="mt-1 text-lg font-bold tabular-nums wrap-anywhere">
                {formatMoney(total[key], total.currency)}
              </dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  );
}
