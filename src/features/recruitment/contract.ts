import { z } from "zod";

/** Input from the builder's decision form. The server resolves the builder identity. */
export const applicationDecision = z.object({
  applicationId: z.string().min(1),
  decision: z.enum(["accept", "reject"]),
});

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
  | {
      ok: false;
      code:
        | "INVALID_INPUT"
        | "UNAUTHENTICATED"
        | "NOT_FOUND"
        | "INVALID_STATE"
        | "CAMPAIGN_FULL";
    };
