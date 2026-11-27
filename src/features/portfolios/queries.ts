import { z } from "zod";
import { getPool } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";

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

export type PortfolioLink = { label: string; url: string };
export type PortfolioImage = {
  assetId: string;
  mediaType: string;
  width: number;
  height: number;
};

/** Viewer-safe profile. Omits account email, user ID, session data, and storage keys. */
export type ViewerProfile = PublicProfile & {
  bio: string;
  links: PortfolioLink[];
  portfolio: PortfolioImage[];
};

/** The contributor's own editable profile. */
export type MyProfile = {
  profileId: string;
  displayName: string;
  bio: string;
  interests: string[];
  platforms: string[];
  links: PortfolioLink[];
  assets: PortfolioImage[];
};

async function readPortfolio(profileId: string) {
  const [links, images] = await Promise.all([
    getPool().query<PortfolioLink>(
      "SELECT label, url FROM portfolio_links WHERE profile_id = $1 ORDER BY position",
      [profileId],
    ),
    getPool().query<PortfolioImage>(
      `SELECT id AS "assetId", media_type AS "mediaType", width, height FROM assets
       WHERE profile_id = $1 AND state = 'ready' ORDER BY position, created_at`,
      [profileId],
    ),
  ]);
  return { links: links.rows, images: images.rows };
}

/**
 * @param contributorId - The public profile ID from directory links, or the contributor's user ID from an application.
 * @returns The viewer-safe profile with links and attached portfolio images, or null if none exists.
 * @throws If the database read fails.
 */
export async function getProfile(
  contributorId: string,
): Promise<ViewerProfile | null> {
  const { rows } = await getPool().query<
    PublicProfile & { bio: string }
  >(
    `SELECT id, display_name AS "displayName", bio, platforms, interests FROM profiles
     WHERE id = $1 OR contributor_id = $1 LIMIT 1`,
    [contributorId],
  );
  const profile = rows[0];
  if (!profile) return null;
  const { links, images } = await readPortfolio(profile.id);
  return { ...profile, links, portfolio: images };
}

/**
 * @param actor - Verified contributor from the session.
 * @returns The saved fields, links, and attached asset metadata, or null on the first visit.
 * @throws If the database read fails.
 */
export async function getMyProfile(actor: Actor): Promise<MyProfile | null> {
  const { rows } = await getPool().query<{
    profileId: string;
    displayName: string;
    bio: string;
    interests: string[];
    platforms: string[];
  }>(
    `SELECT id AS "profileId", display_name AS "displayName", bio, interests, platforms
     FROM profiles WHERE contributor_id = $1`,
    [actor.userId],
  );
  const profile = rows[0];
  if (!profile) return null;
  const { links, images } = await readPortfolio(profile.profileId);
  return { ...profile, links, assets: images };
}
