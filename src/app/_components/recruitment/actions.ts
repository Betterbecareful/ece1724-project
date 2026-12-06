"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getActor, type Actor } from "@/platform/auth/server";
import {
  closeCampaign,
  createCampaign,
  createProduct,
  publishCampaign,
  updateCampaign,
  updateProduct,
} from "@/features/recruitment/campaigns/mutations";
import {
  apply,
  decideApplication,
} from "@/features/recruitment/applications/mutations";
import type { RecruitmentResult } from "@/features/recruitment/contract";
import { campaignPath, collaborationPath, managedCampaignPath } from "./links";

type TemporaryFailure = {
  ok: false;
  code: "TEMPORARY_FAILURE";
  fieldErrors?: never;
};

export type RecruitmentFormState =
  RecruitmentResult<{ message: string }> | TemporaryFailure | null;

async function write<Result>(
  operation: (actor: Actor | null) => Promise<Result>,
): Promise<Result | TemporaryFailure> {
  try {
    return await operation(await getActor(await headers()));
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? error.code
        : undefined;
    console.error("Recruitment action failed.", {
      name: error instanceof Error ? error.name : undefined,
      code,
    });
    return { ok: false, code: "TEMPORARY_FAILURE" };
  }
}

function text(form: FormData, field: string) {
  const value = form.get(field);
  return typeof value === "string" ? value : "";
}

function integer(value: string) {
  return /^-?\d+$/.test(value) ? Number(value) : undefined;
}

function refreshDiscovery() {
  revalidatePath("/");
  revalidatePath("/campaigns");
}

function refreshCampaign(campaignId: string) {
  refreshDiscovery();
  revalidatePath(campaignPath(campaignId));
  revalidatePath(managedCampaignPath(campaignId));
  revalidatePath("/builder");
  revalidatePath("/contributor");
}

/** Save a product using the verified builder session. */
export async function saveProductAction(
  productId: string | null,
  _previous: RecruitmentFormState,
  form: FormData,
): Promise<RecruitmentFormState> {
  const fields = {
    name: text(form, "name"),
    description: text(form, "description"),
  };
  const result = await write((actor) =>
    productId
      ? updateProduct(actor, { ...fields, productId })
      : createProduct(actor, fields),
  );
  if (!result.ok) return result;

  refreshDiscovery();
  revalidatePath("/builder");
  revalidatePath("/builder/products");
  revalidatePath("/builder/campaigns/[campaignId]", "page");
  revalidatePath("/campaigns/[campaignId]", "page");
  revalidatePath("/contributor");
  revalidatePath("/workspace");
  return {
    ok: true,
    data: { message: productId ? "Product updated." : "Product added." },
  };
}

/** Save a campaign. New drafts open in the campaign editor. */
export async function saveCampaignAction(
  campaignId: string | null,
  _previous: RecruitmentFormState,
  form: FormData,
): Promise<RecruitmentFormState> {
  const deadline = text(form, "deadline");
  const hasMinutePrecision = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(deadline);
  const fields = {
    productId: text(form, "productId"),
    type: text(form, "type"),
    platform: text(form, "platform"),
    category: text(form, "category"),
    brief: text(form, "brief"),
    deadline: deadline + (hasMinutePrecision ? ":00Z" : "Z"),
    capacity: integer(text(form, "capacity")),
    compensationTerms: text(form, "compensationTerms"),
  };
  const result = await write((actor) =>
    campaignId
      ? updateCampaign(actor, { ...fields, campaignId })
      : createCampaign(actor, fields),
  );
  if (!result.ok) {
    if (campaignId && result.code === "INVALID_STATE")
      refreshCampaign(campaignId);
    return result;
  }
  refreshCampaign(result.data.id);
  if (!campaignId) redirect(managedCampaignPath(result.data.id));
  return { ok: true, data: { message: "Campaign updated." } };
}

/** Publish or close the verified builder's campaign. */
export async function changeCampaignStatusAction(
  campaignId: string,
  target: "open" | "closed",
  _previous: RecruitmentFormState,
): Promise<RecruitmentFormState> {
  const result = await write((actor) =>
    target === "open"
      ? publishCampaign(actor, { campaignId })
      : closeCampaign(actor, { campaignId }),
  );
  if (result.ok || result.code === "INVALID_STATE") refreshCampaign(campaignId);
  if (!result.ok) return result;
  return {
    ok: true,
    data: {
      message: target === "open" ? "Campaign published." : "Campaign closed.",
    },
  };
}

/** Submit the verified contributor's application and optional quote. */
export async function applyToCampaignAction(
  campaignId: string,
  _previous: RecruitmentFormState,
  form: FormData,
): Promise<RecruitmentFormState> {
  const amountMinor = text(form, "amountMinor").trim();
  const currency = text(form, "currency").trim();
  const result = await write((actor) =>
    apply(actor, {
      campaignId,
      pitch: text(form, "pitch"),
      quote:
        amountMinor || currency
          ? { amountMinor: integer(amountMinor), currency }
          : undefined,
    }),
  );
  if (
    result.ok ||
    ["INVALID_STATE", "CAMPAIGN_FULL", "DUPLICATE_APPLICATION"].includes(
      result.code,
    )
  )
    refreshCampaign(campaignId);
  if (!result.ok) return result;
  return { ok: true, data: { message: "Application submitted." } };
}

/** Decide an application from the campaign editor. */
export async function decideApplicationAction(
  campaignId: string,
  applicationId: string,
  _previous: RecruitmentFormState,
  form: FormData,
): Promise<RecruitmentFormState> {
  const result = await write((actor) =>
    decideApplication(actor, {
      applicationId,
      decision: text(form, "decision"),
    }),
  );
  if (
    result.ok ||
    result.code === "INVALID_STATE" ||
    result.code === "CAMPAIGN_FULL"
  )
    refreshCampaign(campaignId);
  if (!result.ok) return result;
  if (result.data.status === "accepted") {
    revalidatePath("/workspace");
    revalidatePath(collaborationPath(result.data.collaborationId));
  }
  return {
    ok: true,
    data: {
      message:
        result.data.status === "accepted"
          ? "Applicant accepted."
          : "Applicant rejected.",
    },
  };
}
