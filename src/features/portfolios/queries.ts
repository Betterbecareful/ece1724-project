import { z } from "zod";
import { getPool } from "@/db/pool";

export const contributorFilters = z.object({
  platform: z.string().trim().max(80).optional(),
  interest: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
export type PublicProfile = {
  id: string;
  displayName: string;
  platforms: string[];
  interests: string[];
};

/**
 * @param filters - Optional platform, interest, and one-based page.
 * @returns Up to 20 public profile summaries in name order, plus pagination state.
 * @throws ZodError for invalid filters, or a database error if the query fails.
 */
export async function listContributors(
  filters: z.input<typeof contributorFilters>,
) {
  const { platform, interest, page } = contributorFilters.parse(filters);
  const { rows } = await getPool().query<PublicProfile>(
    `
    SELECT id, display_name AS "displayName", platforms, interests FROM profiles
    WHERE ($1::text IS NULL OR $1 = ANY(platforms))
      AND ($2::text IS NULL OR $2 = ANY(interests))
    ORDER BY display_name, id LIMIT 21 OFFSET $3
  `,
    [platform, interest, (page - 1) * 20],
  );
  return { items: rows.slice(0, 20), page, hasNextPage: rows.length > 20 };
}
