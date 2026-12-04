"use client";

import { useActionState, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { budgetFor, type PayPlan } from "@/features/payments/contract";
import { formatMoney, toMajorUnits, toMinorUnits } from "@/shared/currency";
import {
  FormFeedback,
  FormField,
  fieldErrors,
} from "../recruitment/form-feedback";
import { markPayoutPaidAction, savePayPlanAction } from "./actions";
import { feePercent } from "./pay-summary";

type Row = { key: number; label: string; amount: string };

/**
 * @param props - Campaign ID, the saved pay, the slot count for the live budget, and the noun for one contributor.
 * @returns An editor for up to five paid parts with a running budget. Removing every part makes the campaign quote-based.
 */
export function PayPlanForm({
  campaignId,
  plan,
  slots,
  unit,
}: {
  campaignId: string;
  plan: PayPlan | null;
  slots: number;
  unit: string;
}) {
  const [state, action, pending] = useActionState(
    savePayPlanAction.bind(null, campaignId),
    null,
  );
  const [currency, setCurrency] = useState(plan?.currency ?? "CAD");
  const [rows, setRows] = useState<Row[]>(() =>
    plan
      ? plan.lines.map((line, key) => ({
          key,
          label: line.label,
          amount: toMajorUnits(line.amountMinor, plan.currency),
        }))
      : [{ key: 0, label: "", amount: "" }],
  );
  const update = (key: number, change: Partial<Row>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );

  const code = currency.trim().toUpperCase();
  const lines = rows.map((row) => ({
    label: row.label,
    amountMinor: toMinorUnits(row.amount, code) ?? 0,
  }));
  const perContributorMinor = lines.reduce(
    (sum, line) => sum + line.amountMinor,
    0,
  );
  const preview =
    /^[A-Z]{3}$/.test(code) && perContributorMinor > 0
      ? budgetFor({ currency: code, lines, perContributorMinor }, slots)
      : null;
  const itemErrors = fieldErrors(state, "items");

  return (
    <form action={action} aria-busy={pending} className="mt-5 border-t pt-5">
      <FieldSet disabled={pending} className="gap-4">
        <FormField name="currency" label="Currency" state={state}>
          {(attributes) => (
            <Input
              {...attributes}
              name="currency"
              className="max-w-28 uppercase"
              maxLength={3}
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
              required
            />
          )}
        </FormField>
        {rows.map((row, index) => (
          <div
            key={row.key}
            className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-start gap-2"
          >
            <FormField
              name={`items.${index}.label`}
              label={`Part ${index + 1}`}
              state={state}
            >
              {(attributes) => (
                <Input
                  {...attributes}
                  name="label"
                  maxLength={80}
                  placeholder="e.g. Written report"
                  value={row.label}
                  onChange={(event) =>
                    update(row.key, { label: event.target.value })
                  }
                />
              )}
            </FormField>
            <FormField
              name={`items.${index}.amountMinor`}
              label="Amount"
              state={state}
            >
              {(attributes) => (
                <Input
                  {...attributes}
                  name="amount"
                  inputMode="decimal"
                  placeholder="e.g. 15.00"
                  value={row.amount}
                  onChange={(event) =>
                    update(row.key, { amount: event.target.value })
                  }
                />
              )}
            </FormField>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="mt-[31px]"
              aria-label={`Remove part ${index + 1}`}
              onClick={() =>
                setRows((current) => current.filter((r) => r.key !== row.key))
              }
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        ))}
        {rows.length < 5 && (
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            onClick={() =>
              setRows((current) => [
                ...current,
                {
                  key: Math.max(-1, ...current.map((r) => r.key)) + 1,
                  label: "",
                  amount: "",
                },
              ])
            }
          >
            <Plus aria-hidden="true" />
            Add part
          </Button>
        )}
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {rows.length === 0
            ? "No fixed pay. Applicants can send a quote instead."
            : preview
              ? `${formatMoney(perContributorMinor, code)} per ${unit} × ${slots} = ${formatMoney(preview.subtotalMinor, code)}, plus the ${feePercent} platform fee: ${formatMoney(preview.totalMinor, code)} in total.`
              : "Enter an amount for each part to see the budget."}
        </p>
        {itemErrors?.map((message) => (
          <p key={message} className="text-sm text-destructive">
            {message}
          </p>
        ))}
        <FormFeedback state={state} />
        <Button type="submit" className="w-fit">
          {pending ? "Saving…" : "Save pay"}
        </Button>
      </FieldSet>
    </form>
  );
}

/**
 * @param props - The approved contributor's payout and its collaboration.
 * @returns A reference field and a button that records the payment once.
 */
export function MarkPaidForm({
  payoutId,
  collaborationId,
}: {
  payoutId: string;
  collaborationId: string;
}) {
  const [state, action, pending] = useActionState(
    markPayoutPaidAction.bind(null, payoutId, collaborationId),
    null,
  );
  return (
    <form action={action} aria-busy={pending} className="grid gap-2">
      <FieldSet disabled={pending}>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-64 max-w-full">
            <FormField
              name="reference"
              label="Payment reference (optional)"
              state={state}
            >
              {(attributes) => (
                <Input
                  {...attributes}
                  name="reference"
                  maxLength={120}
                  placeholder="e.g. e-Transfer 4821"
                />
              )}
            </FormField>
          </div>
          <Button type="submit">{pending ? "Saving…" : "Mark paid"}</Button>
        </div>
      </FieldSet>
      <FormFeedback state={state} />
    </form>
  );
}
