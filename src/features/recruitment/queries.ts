import { z } from "zod";
import { getPool } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";
import { getMyApplication, type Application } from "./applications/queries";
import {
  campaignColumns,
  remainingSlotsSql,
  type ManagedCampaign,
} from "./campaigns/records";
import { campaignType, resourceId, type CampaignType } from "./contract";

export const campaignFilters = z.object({
  type: campaignType.optional(),
  product: resourceId.optional(),
  platform: z.string().trim().max(80).optional(),
  category: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
export type CampaignSummary = {
  id: string;
  productId: string;
  product: string;
  brief: string;
  type: CampaignType;
  platform: string;
  category: string;
  remainingSlots: number;
  deadline: Date;
  /** Fixed pay for one accepted contributor, or null when the campaign is unpaid or takes quotes. */
  pay: { amountMinor: number; currency: string } | null;
};

/**
 * @param filters - Optional campaign type, product ID, platform, category, and one-based page.
 * @returns Up to 20 open campaigns with their remaining capacity and fixed pay, plus whether another page exists.
 * @throws ZodError for invalid filters, or a database error if the query fails.
 */
export async function listCampaigns(filters: z.input<typeof campaignFilters>) {
  const { type, product, platform, category, page } =
    campaignFilters.parse(filters);
  const { rows } = await getPool().query<CampaignSummary>(
    `
    SELECT c.id, c.product_id AS "productId", p.name AS product, c.type, c.brief, c.platform, c.category,
           c.application_deadline AS deadline,
           ${remainingSlotsSql} AS "remainingSlots",
           (SELECT jsonb_build_object('amountMinor', sum(i.amount_minor), 'currency', c.pay_currency)
            FROM campaign_pay_items i WHERE i.campaign_id = c.id
            HAVING count(*) > 0) AS pay
    FROM campaigns c JOIN products p ON p.id = c.product_id
    WHERE c.status = 'open' AND ($1::text IS NULL OR c.type = $1)
      AND ($2::text IS NULL OR c.platform = $2) AND ($3::text IS NULL OR c.category = $3)
      AND ($4::text IS NULL OR c.product_id = $4)
    ORDER BY c.application_deadline, c.id LIMIT 21 OFFSET $5
  `,
    [type, platform, category, product, (page - 1) * 20],
  );
  return { items: rows.slice(0, 20), page, hasNextPage: rows.length > 20 };
}

export type Availability = "closed" | "expired" | "full" | "available";

type CampaignDetail = Omit<ManagedCampaign, "status"> & {
  status: "open" | "closed";
  productDescription: string;
  availability: Availability;
  application: Application | null;
};

/**
 * @param campaignId - Campaign to look up.
 * @param actor - Optional verified session actor for a contributor's private application state.
 * @returns Public details and availability for a published campaign, with the viewer's own application when present, or null for a draft or missing campaign.
 * @throws If a database read fails.
 */
export async function getCampaignDetail(
  campaignId: string,
  actor?: Actor | null,
): Promise<CampaignDetail | null> {
  if (!resourceId.safeParse(campaignId).success) return null;
  const {
    rows: [campaign],
  } = await getPool().query<
    Omit<CampaignDetail, "availability" | "application"> & {
      deadlinePassed: boolean;
    }
  >(
    `SELECT ${campaignColumns}, p.description AS "productDescription",
            ${remainingSlotsSql} AS "remainingSlots",
            c.application_deadline <= now() AS "deadlinePassed"
     FROM campaigns c JOIN products p ON p.id = c.product_id
     WHERE c.id = $1 AND c.status IN ('open', 'closed')`,
    [campaignId],
  );
  if (!campaign) return null;
  const { deadlinePassed, ...detail } = campaign;
  const availability =
    detail.status === "closed"
      ? "closed"
      : deadlinePassed
        ? "expired"
        : detail.remainingSlots <= 0
          ? "full"
          : "available";
  return {
    ...detail,
    availability,
    application: actor ? await getMyApplication(actor, campaignId) : null,
  };
}
