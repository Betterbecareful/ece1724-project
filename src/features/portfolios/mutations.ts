import { randomUUID } from "node:crypto";
import { z } from "zod";
import { inTransaction } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";
import { AttachmentError, attachAssets } from "./assets/service";
import { getMyProfile, type MyProfile } from "./queries";

const tagList = z
  .array(z.string().trim().min(1).max(40))
  .max(10)
  .transform((items) => [...new Set(items)]);

/** Fields from the profile editor. The server resolves the contributor from the session. */
export const profileInput = z.object({
  displayName: z.string().trim().min(1, "Enter a display name.").max(80),
  bio: z.string().trim().max(1000).default(""),
  interests: tagList,
  platforms: tagList,
  links: z
    .array(
      z.object({
        label: z.string().trim().max(80).default(""),
        url: z
          .url({ protocol: /^https?$/, message: "Use an http:// or https:// link." })
          .trim()
          .max(500),
      }),
    )
    .max(10)
    .default([]),
  assetIds: z.array(z.string().min(1).max(100)).max(12).default([]),
});
export type ProfileInput = z.input<typeof profileInput>;

export type SaveProfileResult =
  | { ok: true; data: MyProfile }
  | {
      ok: false;
      code: "INVALID_INPUT" | "UNAUTHENTICATED" | "NOT_FOUND";
      fieldErrors?: Record<string, string[]>;
    };

/**
 * Create or update the actor's profile, links, and portfolio images in one transaction.
 * Owns the transaction and calls attachAssets inside it.
 * @param actor - Verified contributor from the session, or null when signed out.
 * @param input - Editor fields. Image IDs must be the contributor's ready profile uploads, in display order.
 * @returns The saved profile. Returns UNAUTHENTICATED without a session, NOT_FOUND for a builder account,
 *   and INVALID_INPUT with field errors for invalid fields or images that cannot be attached.
 *   A failed attachment rolls back the whole save, so the previous profile stays intact.
 * @throws If the database fails for any other reason.
 */
export async function saveProfile(
  actor: Actor | null,
  input: unknown,
): Promise<SaveProfileResult> {
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  if (actor.role !== "contributor") return { ok: false, code: "NOT_FOUND" };
  const parsed = profileInput.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      code: "INVALID_INPUT",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
    };
  const fields = parsed.data;

  try {
    await inTransaction(async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        `INSERT INTO profiles (id, contributor_id, display_name, bio, interests, platforms)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (contributor_id) DO UPDATE SET
           display_name = EXCLUDED.display_name, bio = EXCLUDED.bio,
           interests = EXCLUDED.interests, platforms = EXCLUDED.platforms, updated_at = now()
         RETURNING id`,
        [randomUUID(), actor.userId, fields.displayName, fields.bio, fields.interests, fields.platforms],
      );
      const profileId = rows[0].id;

      await tx.query("DELETE FROM portfolio_links WHERE profile_id = $1", [profileId]);
      for (const [position, link] of fields.links.entries())
        await tx.query(
          "INSERT INTO portfolio_links (profile_id, position, label, url) VALUES ($1, $2, $3, $4)",
          [profileId, position, link.label, link.url],
        );

      // Images removed in the editor return to unlinked uploads visible only to their owner.
      await tx.query(
        "UPDATE assets SET profile_id = NULL WHERE profile_id = $1 AND NOT (id = ANY($2))",
        [profileId, fields.assetIds],
      );
      await attachAssets(tx, actor.userId, { context: "profile", profileId }, fields.assetIds);
    });
  } catch (error) {
    if (error instanceof AttachmentError)
      return {
        ok: false,
        code: "INVALID_INPUT",
        fieldErrors: { assetIds: ["Some images could not be attached. Upload them again."] },
      };
    throw error;
  }

  return { ok: true, data: (await getMyProfile(actor))! };
}
