import { z } from "zod";

export const resourceId = z.string().trim().min(1).max(160);
export const campaignType = z.enum(["ugc", "beta"]);
export type CampaignType = z.infer<typeof campaignType>;
export type CampaignStatus = "draft" | "open" | "closed";
export type ApplicationStatus = "pending" | "accepted" | "rejected";

export const productFields = z.object({
  name: z.string().trim().min(1, "Enter a product name.").max(120),
  description: z.string().trim().min(1, "Describe the product.").max(2000),
});

export const campaignFields = z
  .object({
    productId: resourceId,
    type: campaignType,
    platform: z.string().trim().min(1, "Enter a platform.").max(80),
    category: z.string().trim().min(1, "Enter a category.").max(80),
    brief: z.string().trim().min(1, "Enter a campaign brief.").max(10000),
    deadline: z.iso
      .datetime({ offset: true })
      .transform((date) => new Date(date)),
    capacity: z.number().int().min(1).max(2147483647),
    compensationTerms: z.string().trim().max(2000).nullable().optional(),
  })
  .refine(({ type, capacity }) => type !== "ugc" || capacity === 1, {
    path: ["capacity"],
    message: "UGC campaigns have exactly one slot.",
  });

export const applicationQuote = z.object({
  amountMinor: z.number().int().nonnegative().max(2147483647),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Enter a three-letter currency code."),
});

export type ApplicationQuote = z.infer<typeof applicationQuote>;

export const applicationInput = z.object({
  campaignId: resourceId,
  pitch: z.string().trim().min(1, "Enter a pitch.").max(4000),
  quote: applicationQuote.nullable().optional(),
});

/** Input from the builder's decision form. The server resolves the builder identity. */
export const applicationDecision = z.object({
  applicationId: resourceId,
  decision: z.enum(["accept", "reject"]),
});

export type RecruitmentErrorCode =
  | "INVALID_INPUT"
  | "UNAUTHENTICATED"
  | "NOT_FOUND"
  | "INVALID_STATE"
  | "CAMPAIGN_FULL"
  | "DUPLICATE_APPLICATION";

export type RecruitmentError<
  Code extends RecruitmentErrorCode = RecruitmentErrorCode,
> = {
  ok: false;
  code: Code;
  fieldErrors?: Record<string, string[]>;
};

export type RecruitmentResult<Data> =
  { ok: true; data: Data } | RecruitmentError;

/** Output consumed by campaign pages and the workspace link after the decision commits. */
export type DecisionResult =
  | {
      ok: true;
      data: {
        status: "accepted";
        applicationId: string;
        collaborationId: string;
        remainingSlots: number;
      };
    }
  | { ok: true; data: { status: "rejected"; applicationId: string } }
  | RecruitmentError<Exclude<RecruitmentErrorCode, "DUPLICATE_APPLICATION">>;

export function invalidInput(
  error: z.ZodError,
): RecruitmentError<"INVALID_INPUT"> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const field = issue.path.join(".");
    (fieldErrors[field] ??= []).push(issue.message);
  }
  return { ok: false, code: "INVALID_INPUT", fieldErrors };
}
