"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { markPayoutPaid } from "@/features/payments/payouts";
import { savePayPlan } from "@/features/payments/plans";
import type { RecruitmentResult } from "@/features/recruitment/contract";
import { getActor, type Actor } from "@/platform/auth/server";
import { toMinorUnits } from "@/shared/currency";
import type { RecruitmentFormState } from "../recruitment/actions";
import {
  campaignPath,
  collaborationPath,
  managedCampaignPath,
} from "../recruitment/links";

async function write<Data>(
  operation: (actor: Actor | null) => Promise<RecruitmentResult<Data>>,
  message: (data: Data) => string,
): Promise<RecruitmentFormState> {
  try {
    const result = await operation(await getActor(await headers()));
    return result.ok
      ? { ok: true, data: { message: message(result.data) } }
      : result;
  } catch (error) {
    console.error("Payment action failed.", {
      name: error instanceof Error ? error.name : undefined,
    });
    return { ok: false, code: "TEMPORARY_FAILURE" };
  }
}

function strings(form: FormData, field: string) {
  return form
    .getAll(field)
    .map((value) => (typeof value === "string" ? value : ""));
}

/** Save the verified owner's per-contributor pay, read as amounts in major units. */
export async function savePayPlanAction(
  campaignId: string,
  _previous: RecruitmentFormState,
  form: FormData,
): Promise<RecruitmentFormState> {
  const currency = strings(form, "currency")[0]?.trim().toUpperCase() ?? "";
  const amounts = strings(form, "amount");
  const items = strings(form, "label").map((label, index) => ({
    label,
    amountMinor: toMinorUnits(amounts[index] ?? "", currency),
  }));
  const result = await write(
    (actor) => savePayPlan(actor, { campaignId, currency, items }),
    (plan) => (plan ? "Pay saved." : "Fixed pay removed."),
  );
  if (result?.ok) {
    revalidatePath(managedCampaignPath(campaignId));
    revalidatePath(campaignPath(campaignId));
    revalidatePath("/campaigns");
    revalidatePath("/builder");
  }
  return result;
}

/** Record that the verified owner paid an approved contributor. */
export async function markPayoutPaidAction(
  payoutId: string,
  collaborationId: string,
  _previous: RecruitmentFormState,
  form: FormData,
): Promise<RecruitmentFormState> {
  const reference = strings(form, "reference")[0] ?? "";
  const result = await write(
    (actor) => markPayoutPaid(actor, { payoutId, reference }),
    () => "Payment recorded.",
  );
  revalidatePath("/builder");
  revalidatePath("/contributor");
  revalidatePath(collaborationPath(collaborationId));
  revalidatePath("/builder/campaigns/[campaignId]", "page");
  return result;
}
