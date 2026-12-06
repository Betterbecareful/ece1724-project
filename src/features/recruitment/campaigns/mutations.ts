import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPool, inTransaction } from "@/db/pool";
import type { Actor } from "@/platform/auth/server";
import {
  campaignFields,
  invalidInput,
  productFields,
  resourceId,
  type CampaignStatus,
  type RecruitmentResult,
} from "../contract";
import type { Product } from "./queries";
import { lockCampaign, type ManagedCampaign } from "./records";

const productEditFields = productFields.extend({ productId: resourceId });
const campaignEditFields = campaignFields.safeExtend({
  campaignId: resourceId,
});
const campaignIdInput = z.object({ campaignId: resourceId });

type SavedCampaign = Omit<ManagedCampaign, "product">;

/**
 * Insert a product in one statement scoped to the verified builder.
 * @param actor - Verified session actor or null.
 * @param input - Product name and description.
 * @returns The saved product or a recruitment error.
 * @throws If the database write fails.
 */
export async function createProduct(
  actor: Actor | null,
  input: unknown,
): Promise<RecruitmentResult<Product>> {
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  if (actor.role !== "builder") return { ok: false, code: "NOT_FOUND" };

  const fields = productFields.safeParse(input);
  if (!fields.success) return invalidInput(fields.error);

  const { name, description } = fields.data;
  const {
    rows: [product],
  } = await getPool().query<Product>(
    `INSERT INTO products(id, builder_id, name, description) VALUES ($1, $2, $3, $4)
     RETURNING id, name, description`,
    [randomUUID(), actor.userId, name, description],
  );
  return { ok: true, data: product };
}

/**
 * Edit the product in one statement scoped to the verified builder.
 * @param actor - Verified session actor or null.
 * @param input - Product ID, name, and description.
 * @returns The saved product or a recruitment error.
 * @throws If the database write fails.
 */
export async function updateProduct(
  actor: Actor | null,
  input: unknown,
): Promise<RecruitmentResult<Product>> {
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  if (actor.role !== "builder") return { ok: false, code: "NOT_FOUND" };

  const fields = productEditFields.safeParse(input);
  if (!fields.success) return invalidInput(fields.error);

  const { name, description, productId } = fields.data;
  const {
    rows: [product],
  } = await getPool().query<Product>(
    `UPDATE products SET name = $1, description = $2
     WHERE id = $3 AND builder_id = $4 RETURNING id, name, description`,
    [name, description, productId, actor.userId],
  );
  if (!product) return { ok: false, code: "NOT_FOUND" };
  return { ok: true, data: product };
}

/**
 * Insert a draft in one statement scoped to the verified builder's product.
 * @param actor - Verified session actor or null.
 * @param input - Campaign fields with a timezone-aware ISO deadline and integer slot capacity.
 * @returns The saved draft or a recruitment error.
 * @throws If the database write fails.
 */
export async function createCampaign(
  actor: Actor | null,
  input: unknown,
): Promise<RecruitmentResult<SavedCampaign>> {
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  if (actor.role !== "builder") return { ok: false, code: "NOT_FOUND" };

  const fields = campaignFields.safeParse(input);
  if (!fields.success) return invalidInput(fields.error);

  const { productId, type, platform, category, brief, deadline, capacity } =
    fields.data;
  const compensationTerms = fields.data.compensationTerms || null;
  const id = randomUUID();
  const result = await getPool().query(
    `INSERT INTO campaigns(id, product_id, type, platform, category, brief,
                           application_deadline, capacity, compensation_terms, status)
     SELECT $1, p.id, $2, $3, $4, $5, $6, $7, $8, 'draft'
     FROM products p WHERE p.id = $9 AND p.builder_id = $10`,
    [
      id,
      type,
      platform,
      category,
      brief,
      deadline,
      capacity,
      compensationTerms,
      productId,
      actor.userId,
    ],
  );
  if (!result.rowCount) return { ok: false, code: "NOT_FOUND" };
  return {
    ok: true,
    data: {
      ...fields.data,
      id,
      compensationTerms,
      status: "draft",
      remainingSlots: capacity,
    },
  };
}

/**
 * Lock and edit the owner's campaign. Published campaigns keep their type,
 * and capacity always accommodates the existing accepted applications.
 * @param actor - Verified session actor or null.
 * @param input - Campaign ID and editable fields with a timezone-aware ISO deadline and integer slot capacity.
 * @returns The saved campaign and remaining slots or a recruitment error.
 * @throws If the recruitment transaction fails.
 */
export async function updateCampaign(
  actor: Actor | null,
  input: unknown,
): Promise<RecruitmentResult<SavedCampaign>> {
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  if (actor.role !== "builder") return { ok: false, code: "NOT_FOUND" };

  const fields = campaignEditFields.safeParse(input);
  if (!fields.success) return invalidInput(fields.error);

  const {
    campaignId,
    productId,
    type,
    platform,
    category,
    brief,
    deadline,
    capacity,
  } = fields.data;
  const compensationTerms = fields.data.compensationTerms || null;
  return inTransaction(
    async (tx): Promise<RecruitmentResult<SavedCampaign>> => {
      const campaign = await lockCampaign(tx, campaignId, {
        builderId: actor.userId,
      });
      if (!campaign) return { ok: false, code: "NOT_FOUND" };
      if (campaign.status !== "draft" && campaign.type !== type)
        return {
          ok: false,
          code: "INVALID_STATE",
          fieldErrors: { type: ["Campaign type is fixed after publication."] },
        };

      const acceptedCount = campaign.capacity - campaign.remainingSlots;
      if (capacity < acceptedCount)
        return {
          ok: false,
          code: "INVALID_INPUT",
          fieldErrors: {
            capacity: [
              `Capacity needs at least ${acceptedCount} slots for accepted contributors.`,
            ],
          },
        };

      const result = await tx.query(
        `UPDATE campaigns c
       SET product_id = p.id, type = $2, platform = $3, category = $4, brief = $5,
           application_deadline = $6, capacity = $7, compensation_terms = $8
       FROM products p WHERE c.id = $1 AND p.id = $9 AND p.builder_id = $10`,
        [
          campaignId,
          type,
          platform,
          category,
          brief,
          deadline,
          capacity,
          compensationTerms,
          productId,
          actor.userId,
        ],
      );
      if (!result.rowCount) return { ok: false, code: "NOT_FOUND" };
      return {
        ok: true,
        data: {
          id: campaignId,
          productId,
          type,
          platform,
          category,
          brief,
          deadline,
          capacity,
          compensationTerms,
          status: campaign.status,
          remainingSlots: capacity - acceptedCount,
        },
      };
    },
  );
}

async function changeCampaignStatus(
  actor: Actor | null,
  input: unknown,
  target: "open" | "closed",
): Promise<RecruitmentResult<{ id: string; status: CampaignStatus }>> {
  if (!actor) return { ok: false, code: "UNAUTHENTICATED" };
  if (actor.role !== "builder") return { ok: false, code: "NOT_FOUND" };
  const fields = campaignIdInput.safeParse(input);
  if (!fields.success) return invalidInput(fields.error);

  const { campaignId } = fields.data;
  return inTransaction(async (tx) => {
    const campaign = await lockCampaign(tx, campaignId, {
      builderId: actor.userId,
    });
    if (!campaign) return { ok: false, code: "NOT_FOUND" };
    const status = {
      ok: true,
      data: { id: campaignId, status: target },
    } as const;
    if (campaign.status === target) return status;
    if (target === "open") {
      if (campaign.status !== "draft")
        return { ok: false, code: "INVALID_STATE" };
      const saved = campaignFields.safeParse({
        ...campaign,
        deadline: campaign.deadline.toISOString(),
      });
      if (!saved.success) return invalidInput(saved.error);
      if (campaign.deadlinePassed)
        return {
          ok: false,
          code: "INVALID_INPUT",
          fieldErrors: {
            deadline: ["Save a future application deadline before publishing."],
          },
        };
    } else if (campaign.status !== "open") {
      return { ok: false, code: "INVALID_STATE" };
    }

    await tx.query("UPDATE campaigns SET status = $2 WHERE id = $1", [
      campaignId,
      target,
    ]);
    return status;
  });
}

/**
 * Publish the owner's saved draft with a future application deadline in a recruitment transaction.
 * @param actor - Verified session actor or null.
 * @param input - Campaign ID.
 * @returns The open status or a recruitment error.
 * @throws If the recruitment transaction fails.
 */
export async function publishCampaign(actor: Actor | null, input: unknown) {
  return changeCampaignStatus(actor, input, "open");
}

/**
 * Close the owner's published campaign in a recruitment transaction.
 * @param actor - Verified session actor or null.
 * @param input - Campaign ID.
 * @returns The closed status or a recruitment error.
 * @throws If the recruitment transaction fails.
 */
export async function closeCampaign(actor: Actor | null, input: unknown) {
  return changeCampaignStatus(actor, input, "closed");
}
