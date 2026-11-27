"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/action";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { applyToCampaignAction, decideApplicationAction } from "./actions";
import { FormFeedback, FormField } from "./form-feedback";

export function ApplicationForm({
  campaignId,
  enabled,
}: {
  campaignId: string;
  enabled: boolean;
}) {
  const [pitch, setPitch] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("");
  const [state, action, pending] = useActionState(
    applyToCampaignAction.bind(null, campaignId),
    null,
  );

  if (!enabled && !state) return null;
  return (
    <form action={action} aria-busy={pending}>
      {enabled && (
        <fieldset className="form-column !mb-0" disabled={pending}>
          <FormField name="pitch" label="Pitch" state={state}>
            {(attributes) => (
              <Textarea
                {...attributes}
                name="pitch"
                value={pitch}
                onChange={(event) => setPitch(event.target.value)}
                required
                maxLength={4000}
              />
            )}
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              name="quote.amountMinor"
              label="Quote in minor units (optional)"
              state={state}
            >
              {(attributes) => (
                <Input
                  {...attributes}
                  name="amountMinor"
                  type="number"
                  min={0}
                  step={1}
                  placeholder="e.g. 7500 for $75"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                />
              )}
            </FormField>
            <FormField
              name="quote.currency"
              label="Currency code (for quotes)"
              state={state}
            >
              {(attributes) => (
                <Input
                  {...attributes}
                  name="currency"
                  maxLength={3}
                  placeholder="e.g. CAD"
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                />
              )}
            </FormField>
          </div>
          <FormFeedback state={state} />
          <Button type="submit">
            {pending ? "Submitting…" : "Submit application"}
          </Button>
        </fieldset>
      )}
      {!enabled && <FormFeedback state={state} includeFieldErrors />}
    </form>
  );
}

export function DecisionForm({
  applicationId,
  campaignId,
  canAccept,
  canReject,
}: {
  applicationId: string;
  campaignId: string;
  canAccept: boolean;
  canReject: boolean;
}) {
  const [state, action, pending] = useActionState(
    decideApplicationAction.bind(null, campaignId, applicationId),
    null,
  );
  if (!canReject && !state) return null;
  return (
    <form action={action} className="grid gap-2" aria-busy={pending}>
      {canReject && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            name="decision"
            value="accept"
            disabled={pending || !canAccept}
          >
            Accept
          </Button>
          <Button
            type="submit"
            variant="outline"
            name="decision"
            value="reject"
            disabled={pending}
          >
            Reject
          </Button>
        </div>
      )}
      {pending && <p role="status">Saving decision…</p>}
      <FormFeedback state={state} />
    </form>
  );
}
