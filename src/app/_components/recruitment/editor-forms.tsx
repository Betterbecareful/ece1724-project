"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Product } from "@/features/recruitment/campaigns/queries";
import type { ManagedCampaign } from "@/features/recruitment/campaigns/records";
import {
  changeCampaignStatusAction,
  saveCampaignAction,
  saveProductAction,
} from "./actions";
import { fieldErrors, FormFeedback, FormField } from "./form-feedback";

export function ProductForm({ product }: { product?: Product }) {
  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [state, action, pending] = useActionState(
    saveProductAction.bind(null, product?.id ?? null),
    null,
  );
  useEffect(() => {
    if (!product && state?.ok) {
      setName("");
      setDescription("");
    }
  }, [product, state]);

  return (
    <form action={action} aria-busy={pending}>
      <FieldSet className="mt-6 gap-4" disabled={pending}>
        <FormField name="name" label="Product name" state={state}>
          {(attributes) => (
            <Input
              {...attributes}
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={120}
            />
          )}
        </FormField>
        <FormField name="description" label="Product description" state={state}>
          {(attributes) => (
            <Textarea
              {...attributes}
              name="description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              required
              maxLength={2000}
            />
          )}
        </FormField>
        <FormFeedback state={state} />
        <Button type="submit" className="w-full">
          {pending ? "Saving…" : product ? "Save product" : "Add product"}
        </Button>
      </FieldSet>
    </form>
  );
}

export function CampaignEditor({
  campaign,
  products,
}: {
  campaign?: ManagedCampaign;
  products: Product[];
}) {
  const saved = {
    productId: campaign?.productId ?? products[0]?.id ?? "",
    type: campaign?.type ?? ("beta" as const),
    platform: campaign?.platform ?? "",
    category: campaign?.category ?? "",
    brief: campaign?.brief ?? "",
    deadline: campaign?.deadline.toISOString().slice(0, 16) ?? "",
    capacity: campaign ? String(campaign.capacity) : "1",
    compensationTerms: campaign?.compensationTerms ?? "",
  };
  const [edits, setEdits] = useState<Partial<typeof saved>>({});
  const [state, action, pending] = useActionState(
    saveCampaignAction.bind(null, campaign?.id ?? null),
    null,
  );
  useEffect(() => {
    if (state?.ok) setEdits({});
  }, [state]);

  const fields = { ...saved, ...edits };
  const fixedType =
    campaign && campaign.status !== "draft" ? campaign.type : null;
  const effectiveType = fixedType ?? fields.type;
  const capacity =
    effectiveType === "ugc"
      ? "1"
      : fields.type !== effectiveType
        ? saved.capacity
        : fields.capacity;

  function change<Field extends keyof typeof saved>(
    field: Field,
    value: (typeof saved)[Field],
  ) {
    setEdits((existing) => ({ ...existing, [field]: value }));
  }

  return (
    <form action={action} aria-busy={pending}>
      <FieldSet className="mt-6 gap-4" disabled={pending}>
        <FormField name="productId" label="Product" state={state}>
          {(attributes) => (
            <Select
              name="productId"
              value={fields.productId}
              onValueChange={(value) => change("productId", value)}
              required
            >
              <SelectTrigger {...attributes} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {products.map((product) => (
                  <SelectItem value={product.id} key={product.id}>
                    {product.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
        {fixedType ? (
          <div className="grid gap-1">
            <span className="text-sm font-medium">Campaign type</span>
            <p>{fixedType === "beta" ? "Beta testing" : "UGC content"}</p>
            <input type="hidden" name="type" value={fixedType} />
            {fieldErrors(state, "type")?.map((error) => (
              <p role="alert" className="text-sm" key={error}>
                {error}
              </p>
            ))}
          </div>
        ) : (
          <FormField name="type" label="Campaign type" state={state}>
            {(attributes) => (
              <Select
                name="type"
                value={effectiveType}
                onValueChange={(value) =>
                  change("type", value === "ugc" ? "ugc" : "beta")
                }
              >
                <SelectTrigger {...attributes} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="beta">Beta testing</SelectItem>
                  <SelectItem value="ugc">UGC content</SelectItem>
                </SelectContent>
              </Select>
            )}
          </FormField>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField name="platform" label="Platform" state={state}>
            {(attributes) => (
              <Input
                {...attributes}
                name="platform"
                value={fields.platform}
                onChange={(event) => change("platform", event.target.value)}
                required
                maxLength={80}
              />
            )}
          </FormField>
          <FormField name="category" label="Category" state={state}>
            {(attributes) => (
              <Input
                {...attributes}
                name="category"
                value={fields.category}
                onChange={(event) => change("category", event.target.value)}
                required
                maxLength={80}
              />
            )}
          </FormField>
        </div>
        <FormField name="brief" label="Campaign brief" state={state}>
          {(attributes) => (
            <Textarea
              {...attributes}
              name="brief"
              value={fields.brief}
              onChange={(event) => change("brief", event.target.value)}
              required
              maxLength={10000}
            />
          )}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            name="deadline"
            label="Application deadline (UTC)"
            state={state}
          >
            {(attributes) => (
              <Input
                {...attributes}
                type="datetime-local"
                step="any"
                name="deadline"
                value={fields.deadline}
                onChange={(event) => change("deadline", event.target.value)}
                required
              />
            )}
          </FormField>
          <FormField name="capacity" label="Capacity" state={state}>
            {(attributes) => (
              <Input
                {...attributes}
                type="number"
                name="capacity"
                min={1}
                step={1}
                value={capacity}
                onChange={(event) => {
                  const value = event.target.value;
                  setEdits((existing) => ({
                    ...existing,
                    type: effectiveType,
                    capacity: value,
                  }));
                }}
                readOnly={effectiveType === "ugc"}
                required
              />
            )}
          </FormField>
        </div>
        <FormField
          name="compensationTerms"
          label="Compensation terms (optional)"
          state={state}
        >
          {(attributes) => (
            <Textarea
              {...attributes}
              name="compensationTerms"
              value={fields.compensationTerms}
              onChange={(event) =>
                change("compensationTerms", event.target.value)
              }
              maxLength={2000}
            />
          )}
        </FormField>
        <FormFeedback state={state} />
        <Button type="submit" className="w-full">
          {pending ? "Saving…" : campaign ? "Save campaign" : "Save draft"}
        </Button>
      </FieldSet>
    </form>
  );
}

export function CampaignStatusForm({
  campaignId,
  status,
}: {
  campaignId: string;
  status: ManagedCampaign["status"];
}) {
  const target = status === "draft" ? "open" : "closed";
  const [state, action, pending] = useActionState(
    changeCampaignStatusAction.bind(null, campaignId, target),
    null,
  );

  return (
    <form
      action={action}
      className="flex flex-wrap items-center gap-3"
      aria-busy={pending}
    >
      {status !== "closed" && (
        <Button type="submit" variant="outline" disabled={pending}>
          {pending
            ? "Saving…"
            : target === "open"
              ? "Publish campaign"
              : "Close campaign"}
        </Button>
      )}
      <FormFeedback state={state} includeFieldErrors />
    </form>
  );
}
