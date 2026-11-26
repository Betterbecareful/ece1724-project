import type { PoolClient } from "pg";
import { z } from "zod";

export const agreedTerms = z.object({
  type: z.enum(["ugc", "beta"]),
  brief: z.string().trim().min(1),
  compensationTerms: z.string().nullable(),
  acceptedQuote: z
    .object({
      amountMinor: z.number().int().nonnegative(),
      currency: z.string().regex(/^[A-Z]{3}$/),
    })
    .nullable(),
});

/**
 * Port implemented by delivery and consumed by recruitment during acceptance.
 * @param tx - The caller's open acceptance transaction.
 * @param applicationId - The accepted application, uniquely identifying its collaboration.
 * @param participants - Builder and contributor IDs resolved from stored records.
 * @param terms - The agreed campaign brief and compensation snapshot.
 * @returns The collaboration ID belonging to the accepted application.
 * @throws On persistence failure so the caller rolls back the decision and slot allocation.
 */
/**
 * Thrown by an `AttachAssets` implementation when a requested asset fails the owner,
 * readiness, context, or association check. `submitWork` reports it as `INVALID_INPUT`
 * on `assetIds` after rolling back the submission. Any other error propagates.
 */
export class AttachmentRejected extends Error {
  constructor(message = "One or more attachments cannot be used here.") {
    super(message);
    this.name = "AttachmentRejected";
  }
}

export type OpenAcceptedCollaboration = (
  tx: PoolClient,
  applicationId: string,
  participants: { builderId: string; contributorId: string },
  terms: z.infer<typeof agreedTerms>,
) => Promise<string>;
