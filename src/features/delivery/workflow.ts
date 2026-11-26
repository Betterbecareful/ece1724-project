import { z } from "zod";

export type CollaborationStatus =
  "awaiting_submission" | "in_review" | "changes_requested" | "approved";
export type CampaignKind = "ugc" | "beta";
export type ReviewDecision = "request_changes" | "approve";

/** Error codes returned as data by delivery operations and their Server Actions. */
export type DeliveryErrorCode =
  | "INVALID_INPUT"
  | "UNAUTHENTICATED"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "INVALID_STATE";

export type DeliveryResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: DeliveryErrorCode;
      fieldErrors?: Record<string, string[]>;
    };

const optionalText = (max: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z.string().trim().max(max).optional(),
  );

/** Form input for `submitWork`. The server resolves the contributor from the session. */
export const submitWorkInput = z.object({
  collaborationId: z.string().min(1),
  expectedVersion: z.coerce.number().int().min(0),
  contentUrl: optionalText(2048),
  report: optionalText(20_000),
  assetIds: z.array(z.string().min(1)).max(10).default([]),
});
export type SubmitWorkInput = z.input<typeof submitWorkInput>;

/** Form input for `reviewSubmission`. The server resolves the builder from the session. */
export const reviewSubmissionInput = z
  .object({
    submissionId: z.string().min(1),
    decision: z.enum(["request_changes", "approve"]),
    feedback: optionalText(5_000),
  })
  .superRefine((value, ctx) => {
    if (value.decision === "request_changes" && !value.feedback)
      ctx.addIssue({
        code: "custom",
        path: ["feedback"],
        message: "Explain what should change in the next version.",
      });
  });
export type ReviewSubmissionInput = z.input<typeof reviewSubmissionInput>;

/**
 * Check submission content against the campaign type saved in the agreed terms.
 * @param type - The collaboration's agreed campaign type.
 * @param input - Parsed optional content link and report text.
 * @returns The stored content for that type, or field errors when the wrong field is used or the link is not HTTP(S).
 */
export function validateSubmissionContent(
  type: CampaignKind,
  input: { contentUrl?: string; report?: string },
):
  | { ok: true; content: { contentUrl: string; report: null } }
  | { ok: true; content: { contentUrl: null; report: string } }
  | { ok: false; fieldErrors: Record<string, string[]> } {
  if (type === "ugc") {
    if (input.report)
      return {
        ok: false,
        fieldErrors: { report: ["UGC campaigns take a content link."] },
      };
    if (!input.contentUrl || !isHttpUrl(input.contentUrl))
      return {
        ok: false,
        fieldErrors: {
          contentUrl: ["Enter a link that starts with http:// or https://."],
        },
      };
    return {
      ok: true,
      content: { contentUrl: input.contentUrl, report: null },
    };
  }
  if (input.contentUrl)
    return {
      ok: false,
      fieldErrors: { contentUrl: ["Beta campaigns take a written report."] },
    };
  if (!input.report)
    return {
      ok: false,
      fieldErrors: { report: ["Write what you tested and what you found."] },
    };
  return { ok: true, content: { contentUrl: null, report: input.report } };
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") && !!url.host
    );
  } catch {
    return false;
  }
}

/**
 * The contributor may submit while waiting for the first version or after a change request.
 * @param status - Current collaboration status read under the collaboration lock.
 * @returns Whether a new version can be created.
 */
export function canSubmit(status: CollaborationStatus) {
  return status === "awaiting_submission" || status === "changes_requested";
}

/**
 * @param decision - The builder's review decision.
 * @returns The collaboration status after the review commits.
 */
export function statusAfterReview(
  decision: ReviewDecision,
): Extract<CollaborationStatus, "changes_requested" | "approved"> {
  return decision === "approve" ? "approved" : "changes_requested";
}

/**
 * Convert a Zod failure into per-field messages for form display.
 * @param error - The failed parse result's error.
 * @returns Messages keyed by the first path segment of each issue.
 */
export function toFieldErrors(error: z.ZodError) {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fieldErrors;
}
