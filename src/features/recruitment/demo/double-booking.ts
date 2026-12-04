import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { setTimeout } from "node:timers/promises";
import type { PoolClient } from "pg";
import { z } from "zod";
import { getPool, inTransaction } from "@/db/pool";
import { openAcceptedCollaboration } from "@/features/delivery/collaborations";
import type { OpenAcceptedCollaboration } from "@/features/delivery/contract";
import { reservePayout } from "@/features/payments/payouts";
import { savePayPlan } from "@/features/payments/plans";
import type { Actor } from "@/platform/auth/server";
import { apply, decideApplication } from "../applications/mutations";
import {
  createCampaign,
  createProduct,
  publishCampaign,
} from "../campaigns/mutations";
import { remainingSlotsSql } from "../campaigns/records";
import type { CampaignType, RecruitmentErrorCode } from "../contract";

/** Lab settings from the form or the command line. */
export const raceSettings = z.object({
  contenders: z.coerce.number().int().min(2).max(6),
  holdMs: z.coerce.number().int().min(0).max(2000),
});
export type RaceSettings = z.infer<typeof raceSettings>;

export type RaceAttempt = {
  applicant: string;
  outcome: "accepted" | "rejected" | RecruitmentErrorCode;
  /** Milliseconds after the lane started. */
  startedMs: number;
  /** When the request passed the capacity check and began writing. Absent when it was refused. */
  writingMs?: number;
  finishedMs: number;
};

export type RaceLane = {
  capacity: number;
  attempts: RaceAttempt[];
  /** Read back from PostgreSQL after every request finished. */
  accepted: number;
  collaborations: number;
  currency: string;
  /** Contributor pay for every slot. */
  budgetMinor: number;
  /** Pay reserved by the acceptances that committed. */
  committedMinor: number;
};

/** What the lab campaign pays its one creator, part by part. */
export const labPay = {
  currency: "CAD",
  items: [
    { label: "Walkthrough video", amountMinor: 6000 },
    { label: "Raw footage", amountMinor: 1500 },
  ],
};

export type DoubleBookingRace = RaceSettings & {
  /** ID prefix of the temporary rows. They are deleted before the call returns. */
  sandbox: string;
  locked: RaceLane;
  unlocked: RaceLane;
};

const sandboxPrefix = "race-lab-";

/**
 * The lab writes and deletes rows, so it only runs against the same local
 * databases the seed script accepts.
 * @returns Whether DATABASE_URL points at localhost.
 */
export function raceLabAvailable() {
  try {
    const { hostname } = new URL(process.env.DATABASE_URL ?? "");
    return ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  } catch {
    return false;
  }
}

/**
 * Race simultaneous accepts for the final slot of a one-slot UGC campaign, once
 * through `decideApplication` and once through a copy of the same
 * check-then-write with the campaign row lock removed. Each lane gets its own
 * temporary builder, applicants, and campaign, created through the recruitment
 * mutations and removed afterwards.
 * @param settings - Number of simultaneous accepts, and how long each request keeps its transaction open after the capacity check, standing in for slower workspace creation.
 * @returns Each request's outcome and timing, plus the accepted applications, workspaces, and reserved pay PostgreSQL holds after each lane.
 * @throws If DATABASE_URL is not a local database, or a database write fails. Temporary rows are removed in either case.
 */
export async function runDoubleBookingRace(
  settings: RaceSettings,
): Promise<DoubleBookingRace> {
  if (!raceLabAvailable())
    throw new Error("The double-booking lab needs a local DATABASE_URL.");
  const { contenders, holdMs } = raceSettings.parse(settings);
  await removeSandboxes(
    `SELECT id FROM "user" WHERE id LIKE $1 AND "createdAt" < now() - interval '10 minutes'`,
    [sandboxPrefix + "%"],
  );

  const sandbox = sandboxPrefix + randomUUID().slice(0, 8);
  const withLock: Accept = async (builder, applicationId, workspace) => {
    const result = await decideApplication(
      builder,
      { applicationId, decision: "accept" },
      { openAcceptedCollaboration: workspace },
    );
    return result.ok ? result.data.status : result.code;
  };
  try {
    const lane = (name: string, accept: Accept) =>
      runLane(sandbox + "-" + name, { contenders, holdMs }, accept);
    const locked = await lane("locked", withLock);
    const unlocked = await lane("unlocked", acceptWithoutLock);
    return { contenders, holdMs, sandbox, locked, unlocked };
  } finally {
    await removeSandboxes(`SELECT id FROM "user" WHERE id LIKE $1`, [
      sandbox + "-%",
    ]);
  }
}

/** One way of accepting an application. `workspace` opens its collaboration inside the same transaction. */
type Accept = (
  builder: Actor,
  applicationId: string,
  workspace: OpenAcceptedCollaboration,
) => Promise<RaceAttempt["outcome"]>;

async function runLane(
  lane: string,
  { contenders, holdMs }: RaceSettings,
  accept: Accept,
): Promise<RaceLane> {
  const { builder, campaignId, applicants } = await openFinalSlot(
    lane,
    contenders,
  );
  const start = performance.now();
  const at = () => Math.round(performance.now() - start);

  const attempts = await Promise.all(
    applicants.map(async ({ name, applicationId }) => {
      const startedMs = at();
      let writingMs: number | undefined;
      const slowWorkspace: OpenAcceptedCollaboration = async (tx, ...rest) => {
        writingMs = at();
        await setTimeout(holdMs);
        return openAcceptedCollaboration(tx, ...rest);
      };
      const outcome = await accept(builder, applicationId, slowWorkspace);
      return {
        applicant: name,
        outcome,
        startedMs,
        writingMs: outcome === "accepted" ? writingMs : undefined,
        finishedMs: at(),
      };
    }),
  );

  const {
    rows: [stored],
  } = await getPool().query<{
    accepted: number;
    collaborations: number;
    committedMinor: number;
  }>(
    `SELECT count(*) FILTER (WHERE a.status = 'accepted')::int AS accepted,
            count(w.id)::int AS collaborations,
            coalesce(sum(po.amount_minor), 0)::int AS "committedMinor"
     FROM applications a LEFT JOIN collaborations w ON w.application_id = a.id
     LEFT JOIN payouts po ON po.collaboration_id = w.id
     WHERE a.campaign_id = $1`,
    [campaignId],
  );
  const capacity = 1;
  const perSlot = labPay.items.reduce((sum, item) => sum + item.amountMinor, 0);
  return {
    capacity,
    attempts,
    currency: labPay.currency,
    budgetMinor: perSlot * capacity,
    ...stored,
  };
}

/** Create a published, paid, one-slot UGC campaign with one pending application per contender. */
async function openFinalSlot(lane: string, contenders: number) {
  const builder: Actor = { userId: lane + "-builder", role: "builder" };
  const applicants = Array.from({ length: contenders }, (_, index) => ({
    name: "Applicant " + String.fromCharCode(65 + index),
    actor: { userId: `${lane}-${index}`, role: "contributor" } as Actor,
  }));
  for (const { userId, role } of [
    builder,
    ...applicants.map(({ actor }) => actor),
  ])
    await getPool().query(
      `INSERT INTO "user"(id, name, email, "emailVerified", "createdAt", "updatedAt", role)
       VALUES ($1, $1, $1 || '@race-lab.test', false, now(), now(), $2)`,
      [userId, role],
    );

  const product = expectOk(
    await createProduct(builder, {
      name: "Double-booking lab",
      description: "Temporary product for the double-booking race.",
    }),
  );
  const campaign = expectOk(
    await createCampaign(builder, {
      productId: product.id,
      type: "ugc",
      platform: "Web",
      category: "Demo",
      brief: "Race for the final UGC slot.",
      deadline: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      capacity: 1,
    }),
  );
  expectOk(
    await savePayPlan(builder, { campaignId: campaign.id, ...labPay }),
  );
  expectOk(await publishCampaign(builder, { campaignId: campaign.id }));

  const pending = [];
  for (const { name, actor } of applicants) {
    const application = expectOk(
      await apply(actor, {
        campaignId: campaign.id,
        pitch: `${name} wants the final slot.`,
      }),
    );
    pending.push({ name, applicationId: application.applicationId });
  }
  return { builder, campaignId: campaign.id, applicants: pending };
}

/**
 * DELIBERATELY UNSAFE, for the lab only. This is `decideApplication` without
 * `lockCampaign`: every concurrent request reads the same remaining-slot count
 * before any of them commits, so all of them pass the capacity check and each
 * reserves pay the budget does not have.
 */
async function acceptWithoutLock(
  builder: Actor,
  applicationId: string,
  workspace: OpenAcceptedCollaboration,
): Promise<RaceAttempt["outcome"]> {
  return inTransaction(async (tx: PoolClient) => {
    const {
      rows: [campaign],
    } = await tx.query<{
      id: string;
      type: CampaignType;
      brief: string;
      compensationTerms: string | null;
      contributorId: string;
      remainingSlots: number;
    }>(
      `SELECT c.id, c.type, c.brief, c.compensation_terms AS "compensationTerms",
              a.contributor_id AS "contributorId", ${remainingSlotsSql} AS "remainingSlots"
       FROM applications a JOIN campaigns c ON c.id = a.campaign_id
       JOIN products p ON p.id = c.product_id
       WHERE a.id = $1 AND p.builder_id = $2 AND a.status = 'pending'
         AND c.status = 'open'`,
      [applicationId, builder.userId],
    );
    if (!campaign) return "INVALID_STATE";
    if (campaign.remainingSlots <= 0) return "CAMPAIGN_FULL";

    await tx.query(
      "UPDATE applications SET status = 'accepted' WHERE id = $1",
      [applicationId],
    );
    const collaborationId = await workspace(
      tx,
      applicationId,
      { builderId: builder.userId, contributorId: campaign.contributorId },
      {
        type: campaign.type,
        brief: campaign.brief,
        compensationTerms: campaign.compensationTerms,
        acceptedQuote: null,
      },
    );
    await reservePayout(tx, {
      collaborationId,
      campaignId: campaign.id,
      acceptedQuote: null,
    });
    return "accepted";
  });
}

/** Delete lab users selected by `usersSql` and everything they created, children first. */
async function removeSandboxes(usersSql: string, values: string[]) {
  await inTransaction(async (tx) => {
    const { rows } = await tx.query<{ id: string }>(usersSql, values);
    if (!rows.length) return;
    const users = rows.map(({ id }) => id);
    const campaigns = `SELECT c.id FROM campaigns c JOIN products p ON p.id = c.product_id
                       WHERE p.builder_id = ANY($1)`;
    await tx.query(
      `DELETE FROM payouts WHERE collaboration_id IN (
         SELECT w.id FROM collaborations w JOIN applications a ON a.id = w.application_id
         WHERE a.campaign_id IN (${campaigns}))`,
      [users],
    );
    await tx.query(
      `DELETE FROM campaign_pay_items WHERE campaign_id IN (${campaigns})`,
      [users],
    );
    await tx.query(
      `DELETE FROM collaborations WHERE application_id IN (
         SELECT id FROM applications WHERE campaign_id IN (${campaigns}))`,
      [users],
    );
    await tx.query(
      `DELETE FROM applications WHERE campaign_id IN (${campaigns})`,
      [users],
    );
    await tx.query(`DELETE FROM campaigns WHERE id IN (${campaigns})`, [users]);
    await tx.query("DELETE FROM products WHERE builder_id = ANY($1)", [users]);
    await tx.query('DELETE FROM "user" WHERE id = ANY($1)', [users]);
  });
}

function expectOk<Data>(
  result: { ok: true; data: Data } | { ok: false; code: string },
): Data {
  if (!result.ok)
    throw new Error("Could not prepare the lab sandbox: " + result.code);
  return result.data;
}
