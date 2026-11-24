import { z } from "zod";
import { getPool } from "@/db/pool";

export const campaignFilters = z.object({
  type: z.enum(["ugc", "beta"]).optional(),
  product: z.string().trim().min(1).max(160).optional(),
  platform: z.string().trim().max(80).optional(),
  category: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
export type CampaignSummary = {
  id: string;
  product: string;
  brief: string;
  type: "ugc" | "beta";
  platform: string;
  category: string;
  remainingSlots: number;
  deadline: Date;
};

/**
 * @param filters - Optional campaign type, product ID, platform, category, and one-based page.
 * @returns Up to 20 open campaigns with remaining capacity, plus whether another page exists.
 * @throws ZodError for invalid filters, or a database error if the query fails.
 */
export async function listCampaigns(filters: z.input<typeof campaignFilters>) {
  const { type, product, platform, category, page } =
    campaignFilters.parse(filters);
  const { rows } = await getPool().query<CampaignSummary>(
    `
    SELECT c.id, p.name AS product, c.type, c.brief, c.platform, c.category,
           c.application_deadline AS deadline,
           c.capacity - (SELECT count(*)::int FROM applications a
                         WHERE a.campaign_id = c.id AND a.status = 'accepted') AS "remainingSlots"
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
