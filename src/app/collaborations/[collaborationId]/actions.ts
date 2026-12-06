"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getActor } from "@/platform/auth/server";
import { reviewSubmission, submitWork } from "@/features/delivery/submissions";
import { attachAssets } from "@/features/portfolios/assets/service";
import type { DeliveryResult } from "@/features/delivery/workflow";

export type FormState = DeliveryResult<{ message: string }> | null;

function text(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : undefined;
}

function refresh(collaborationId: string) {
  revalidatePath("/collaborations/" + encodeURIComponent(collaborationId));
  revalidatePath("/workspace");
}

/**
 * Submit the contributor's next version from the workspace form.
 * @param _previous - Last form state from `useActionState`; unused.
 * @param form - `collaborationId`, `expectedVersion`, `contentUrl` or `report`, and any uploaded `assetIds`. Identity comes from the session cookie, never the form.
 * @returns A success message, or the delivery error code with field errors for the form.
 */
export async function submitWorkAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await getActor(await headers());
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  const collaborationId = text(form, "collaborationId") ?? "";
  const result = await submitWork(actor, {
    collaborationId,
    expectedVersion: text(form, "expectedVersion"),
    contentUrl: text(form, "contentUrl"),
    report: text(form, "report"),
    assetIds: form.getAll("assetIds").filter((id) => typeof id === "string"),
  }, { attachAssets });
  if (!result.ok) return result;
  refresh(collaborationId);
  return {
    ok: true,
    data: { message: `Version ${result.data.version} sent for review.` },
  };
}

/**
 * Record the builder's review decision from the workspace form.
 * @param _previous - Last form state from `useActionState`; unused.
 * @param form - `submissionId`, `decision`, and `feedback`. Identity comes from the session cookie.
 * @returns A success message, or the delivery error code with field errors for the form.
 */
export async function reviewSubmissionAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const actor = await getActor(await headers());
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  const result = await reviewSubmission(actor, {
    submissionId: text(form, "submissionId") ?? "",
    decision: text(form, "decision") as "approve" | "request_changes",
    feedback: text(form, "feedback"),
  });
  if (!result.ok) return result;
  refresh(result.data.collaborationId);
  return {
    ok: true,
    data: {
      message:
        result.data.status === "approved"
          ? "Approved. The collaboration is complete."
          : "Change request sent to the contributor.",
    },
  };
}
