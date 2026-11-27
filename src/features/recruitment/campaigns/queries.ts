import { getPool } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";
import type { ManagedCampaign } from "./records";
import { requireCampaignOwner } from "./records";

export type Product = { id: string; name: string; description: string };

/**
 * @param actor - Verified session actor.
 * @returns The builder's products sorted by name, or an empty list for another role.
 * @throws If the database read fails.
 */
export async function listMyProducts(actor: Actor): Promise<Product[]> {
  if (actor.role !== "builder") return [];
  const { rows } = await getPool().query<Product>(
    `SELECT id, name, description FROM products WHERE builder_id = $1
     ORDER BY lower(name), id`,
    [actor.userId],
  );
  return rows;
}

/**
 * @param actor - Verified session actor.
 * @param campaignId - Campaign to open in the editor.
 * @returns The owner-scoped campaign including unpublished fields, or null if unavailable.
 * @throws If the database read fails.
 */
export async function getManagedCampaign(
  actor: Actor,
  campaignId: string,
): Promise<ManagedCampaign | null> {
  return requireCampaignOwner(actor, campaignId);
}
