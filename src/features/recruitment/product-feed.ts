import { z } from "zod";
import { getPool } from "@/db/pool";

export const productFeedFilters = z.object({
  platform: z.string().trim().max(80).optional(),
  category: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export type DiscoverableProduct = {
  id: string;
  name: string;
  description: string;
  platforms: string[];
  categories: string[];
  opportunities: ("beta" | "ugc")[];
};

type FeedRows = {
  items: DiscoverableProduct[];
  platforms: string[];
  categories: string[];
};

/**
 * @param filters - Optional platform and category on a recruiting campaign, plus a one-based page.
 * @returns One entry per public product with at least one available campaign, its recruiting campaign types, and unfiltered select options.
 * @throws ZodError for invalid filters, or a database error if discovery fails.
 */
export async function listDiscoverableProducts(
  filters: z.input<typeof productFeedFilters>,
) {
  const { platform, category, page } = productFeedFilters.parse(filters);
  const {
    rows: [feed],
  } = await getPool().query<FeedRows>(
    `
    WITH recruiting AS (
      SELECT c.product_id, c.type, c.platform, c.category
      FROM campaigns c
      WHERE c.status = 'open' AND c.application_deadline > now()
        AND c.capacity > (
          SELECT count(*) FROM applications a
          WHERE a.campaign_id = c.id AND a.status = 'accepted'
        )
    ), matching_products AS (
      SELECT p.id, p.name, p.description,
             array_agg(DISTINCT r.platform ORDER BY r.platform) AS platforms,
             array_agg(DISTINCT r.category ORDER BY r.category) AS categories,
             array_agg(DISTINCT r.type ORDER BY r.type) AS opportunities
      FROM products p JOIN recruiting r ON r.product_id = p.id
      GROUP BY p.id
      HAVING bool_or(
        ($1::text IS NULL OR r.platform = $1)
          AND ($2::text IS NULL OR r.category = $2)
      )
      ORDER BY lower(p.name), p.id
      LIMIT 21 OFFSET $3
    )
    SELECT
      COALESCE((SELECT jsonb_agg(m ORDER BY lower(m.name), m.id) FROM matching_products m), '[]') AS items,
      ARRAY(SELECT DISTINCT r.platform FROM recruiting r ORDER BY r.platform) AS platforms,
      ARRAY(SELECT DISTINCT r.category FROM recruiting r ORDER BY r.category) AS categories
  `,
    [platform, category, (page - 1) * 20],
  );

  return {
    ...feed,
    items: feed.items.slice(0, 20),
    page,
    hasNextPage: feed.items.length > 20,
  };
}
