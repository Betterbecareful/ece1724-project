import { randomUUID } from "node:crypto";
import { inTransaction } from "@/db/pool";
import { openAcceptedCollaboration } from "@/features/delivery/collaborations";
import type { OpenAcceptedCollaboration } from "@/features/delivery/contract";
import { reservePayout } from "@/features/payments/payouts";
import type { Actor } from "@/platform/auth/server";
import { lockCampaign } from "../campaigns/records";
import {
  applicationDecision,
  applicationInput,
  invalidInput,
  type ApplicationQuote,
  type ApplicationStatus,
  type DecisionResult,
  type RecruitmentResult,
} from "../contract";
import { applicationQuoteSql } from "./queries";

/**
 * Insert a pending application in a recruitment transaction under the campaign lock.
 * @param actor - Verified session actor or null.
 * @param input - Campaign ID, pitch, and optional quote with an integer amount in minor currency units and a three-letter currency code.
 * @returns The pending application ID or a recruitment error. A quote on a fixed-pay campaign returns `INVALID_INPUT`.
 * @throws If the recruitment transaction fails.
 */
export async function apply(
  actor: Actor | null,
  input: unknown,
): Promise<RecruitmentResult<{ applicationId: string; status: "pending" }>> {
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  if (actor.role !== "contributor") return { ok: false, code: "NOT_FOUND" };
  const fields = applicationInput.safeParse(input);
  if (!fields.success) return invalidInput(fields.error);
  const { campaignId, pitch, quote } = fields.data;

  return inTransaction(async (tx) => {
    const campaign = await lockCampaign(tx, campaignId, "public");
    if (!campaign) return { ok: false, code: "NOT_FOUND" };
    const existing = await tx.query(
      "SELECT 1 FROM applications WHERE campaign_id = $1 AND contributor_id = $2",
      [campaignId, actor.userId],
    );
    if (existing.rowCount) return { ok: false, code: "DUPLICATE_APPLICATION" };
    if (campaign.status !== "open" || campaign.deadlinePassed)
      return { ok: false, code: "INVALID_STATE" };
    if (campaign.remainingSlots <= 0)
      return { ok: false, code: "CAMPAIGN_FULL" };
    if (quote) {
      const fixedPay = await tx.query(
        "SELECT 1 FROM campaign_pay_items WHERE campaign_id = $1 LIMIT 1",
        [campaignId],
      );
      if (fixedPay.rowCount)
        return {
          ok: false,
          code: "INVALID_INPUT",
          fieldErrors: {
            "quote.amountMinor": [
              "This campaign pays a fixed amount, so leave the quote empty.",
            ],
          },
        };
    }

    const applicationId = randomUUID();
    const result = await tx.query(
      `INSERT INTO applications(id, campaign_id, contributor_id, pitch, status,
                                quote_amount_minor, quote_currency)
       SELECT $1, c.id, $3, $4, 'pending', $5, $6
       FROM campaigns c WHERE c.id = $2 AND c.application_deadline > clock_timestamp()`,
      [
        applicationId,
        campaignId,
        actor.userId,
        pitch,
        quote?.amountMinor ?? null,
        quote?.currency ?? null,
      ],
    );
    if (!result.rowCount) return { ok: false, code: "INVALID_STATE" };
    return { ok: true, data: { applicationId, status: "pending" } };
  });
}

/**
 * Decide as the verified campaign owner. An acceptance, its delivery workspace,
 * and the contributor's reserved pay use one transaction. A successful retry
 * returns the saved workspace.
 * @param actor - Verified session actor or null.
 * @param input - Application ID and accept or reject decision.
 * @param options - Optional replacement for the delivery workspace writer, called inside recruitment's transaction.
 * @returns The stored decision, with a workspace ID and remaining slots for acceptance, or a recruitment error.
 * @throws If the recruitment transaction or delivery writer fails. Recruitment rolls back both writes.
 */
export async function decideApplication(
  actor: Actor | null,
  input: unknown,
  options?: { openAcceptedCollaboration?: OpenAcceptedCollaboration },
): Promise<DecisionResult> {
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  if (actor.role !== "builder") return { ok: false, code: "NOT_FOUND" };
  const fields = applicationDecision.safeParse(input);
  if (!fields.success) return invalidInput(fields.error);
  const { applicationId, decision } = fields.data;

  return inTransaction(async (tx) => {
    const {
      rows: [target],
    } = await tx.query<{ campaignId: string }>(
      `SELECT a.campaign_id AS "campaignId" FROM applications a
       JOIN campaigns c ON c.id = a.campaign_id JOIN products p ON p.id = c.product_id
       WHERE a.id = $1 AND p.builder_id = $2`,
      [applicationId, actor.userId],
    );
    if (!target) return { ok: false, code: "NOT_FOUND" };
    const campaign = await lockCampaign(tx, target.campaignId, {
      builderId: actor.userId,
    });
    if (!campaign) return { ok: false, code: "NOT_FOUND" };

    const {
      rows: [application],
    } = await tx.query<{
      status: ApplicationStatus;
      contributorId: string;
      quote: ApplicationQuote | null;
      collaborationId: string | null;
    }>(
      `SELECT a.status, a.contributor_id AS "contributorId",
              ${applicationQuoteSql} AS quote, w.id AS "collaborationId"
       FROM applications a LEFT JOIN collaborations w ON w.application_id = a.id
       WHERE a.id = $1 AND a.campaign_id = $2`,
      [applicationId, campaign.id],
    );
    if (!application) return { ok: false, code: "NOT_FOUND" };

    if (application.status !== "pending") {
      if (
        decision === "accept" &&
        application.status === "accepted" &&
        application.collaborationId
      )
        return {
          ok: true,
          data: {
            status: "accepted",
            applicationId,
            collaborationId: application.collaborationId,
            remainingSlots: campaign.remainingSlots,
          },
        };
      if (decision === "reject" && application.status === "rejected")
        return { ok: true, data: { status: "rejected", applicationId } };
      return { ok: false, code: "INVALID_STATE" };
    }
    if (campaign.status !== "open") return { ok: false, code: "INVALID_STATE" };

    if (decision === "reject") {
      await tx.query(
        "UPDATE applications SET status = 'rejected' WHERE id = $1",
        [applicationId],
      );
      return { ok: true, data: { status: "rejected", applicationId } };
    }
    if (campaign.remainingSlots <= 0)
      return { ok: false, code: "CAMPAIGN_FULL" };

    await tx.query(
      "UPDATE applications SET status = 'accepted' WHERE id = $1",
      [applicationId],
    );
    const openCollaboration =
      options?.openAcceptedCollaboration ?? openAcceptedCollaboration;
    const collaborationId = await openCollaboration(
      tx,
      applicationId,
      {
        builderId: campaign.builderId,
        contributorId: application.contributorId,
      },
      {
        type: campaign.type,
        brief: campaign.brief,
        compensationTerms: campaign.compensationTerms,
        acceptedQuote: application.quote,
      },
    );
    await reservePayout(tx, {
      collaborationId,
      campaignId: campaign.id,
      acceptedQuote: application.quote,
    });
    return {
      ok: true,
      data: {
        status: "accepted",
        applicationId,
        collaborationId,
        remainingSlots: campaign.remainingSlots - 1,
      },
    };
  });
}
