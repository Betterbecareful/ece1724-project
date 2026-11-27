import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { setTimeout } from "node:timers/promises";
import { getPool } from "../src/db/pool";
import { openAcceptedCollaboration } from "../src/features/delivery/collaborations";
import { getCollaboration } from "../src/features/delivery/queries";
import {
  apply,
  decideApplication,
} from "../src/features/recruitment/applications/mutations";
import {
  getMyApplication,
  listCampaignApplications,
} from "../src/features/recruitment/applications/queries";
import {
  closeCampaign,
  createCampaign,
  createProduct,
  publishCampaign,
  updateCampaign,
  updateProduct,
} from "../src/features/recruitment/campaigns/mutations";
import {
  getManagedCampaign,
  listMyProducts,
} from "../src/features/recruitment/campaigns/queries";
import {
  getBuilderDashboard,
  getContributorDashboard,
} from "../src/features/recruitment/dashboard";
import {
  getCampaignDetail,
  listCampaigns,
} from "../src/features/recruitment/queries";
import type { Actor } from "../src/platform/auth/server";

const tag = randomUUID().slice(0, 8);
const builder: Actor = { userId: `recruit-builder-${tag}`, role: "builder" };
const otherBuilder: Actor = {
  userId: `recruit-other-builder-${tag}`,
  role: "builder",
};
const contributor: Actor = {
  userId: `recruit-contributor-${tag}`,
  role: "contributor",
};
const otherContributor: Actor = {
  userId: `recruit-other-contributor-${tag}`,
  role: "contributor",
};
const lateContributor: Actor = {
  userId: `recruit-late-${tag}`,
  role: "contributor",
};

const future = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const past = () => new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
let productId: string;
let otherProductId: string;

function fields() {
  return {
    productId,
    type: "ugc",
    platform: "iOS",
    category: "Productivity",
    brief: "Create a video showing the launch workflow.",
    deadline: future(),
    capacity: 1,
    compensationTerms: "Budget is set after reviewing quotes.",
  };
}

async function newOpenCampaign(overrides = {}) {
  const draft = await createCampaign(builder, { ...fields(), ...overrides });
  assert.ok(draft.ok);
  const campaignId = draft.data.id;
  assert.ok((await publishCampaign(builder, { campaignId })).ok);
  return campaignId;
}

async function newApplication(
  actor: Actor,
  campaignId: string,
  overrides = {},
) {
  const application = await apply(actor, {
    campaignId,
    pitch: "I can test the launch.",
    ...overrides,
  });
  assert.ok(application.ok);
  return application.data.applicationId;
}

describe(
  "campaign recruitment against PostgreSQL",
  { skip: !process.env.DATABASE_URL },
  () => {
    before(async () => {
      for (const actor of [
        builder,
        otherBuilder,
        contributor,
        otherContributor,
        lateContributor,
      ]) {
        await getPool().query(
          `INSERT INTO "user"(id, name, email, "emailVerified", "createdAt", "updatedAt", role)
         VALUES ($1, $1, $1 || '@recruitment.test', false, now(), now(), $2)`,
          [actor.userId, actor.role],
        );
      }
      const product = await createProduct(builder, {
        name: "Recruitment test",
        description: "An owned product.",
      });
      const otherProduct = await createProduct(otherBuilder, {
        name: "Other product",
        description: "An unrelated product.",
      });
      assert.ok(product.ok && otherProduct.ok);
      productId = product.data.id;
      otherProductId = otherProduct.data.id;
    });

    after(async () => {
      await getPool().end();
    });

    test("only the owner can manage products and drafts, and publication fixes the campaign type", async () => {
      assert.deepEqual(
        (await listMyProducts(builder)).map((product) => product.id),
        [productId],
      );
      assert.deepEqual(await listMyProducts(contributor), []);
      assert.deepEqual(
        await updateProduct(otherBuilder, {
          productId,
          name: "Changed",
          description: "Changed",
        }),
        { ok: false, code: "NOT_FOUND" },
      );
      assert.ok(
        (
          await updateProduct(builder, {
            productId,
            name: "Recruitment test",
            description: "An updated product.",
          })
        ).ok,
      );
      assert.deepEqual(
        await createCampaign(builder, {
          ...fields(),
          productId: otherProductId,
        }),
        { ok: false, code: "NOT_FOUND" },
      );
      const wrongCapacity = await createCampaign(builder, {
        ...fields(),
        capacity: 2,
      });
      assert.equal(!wrongCapacity.ok && wrongCapacity.code, "INVALID_INPUT");
      const draft = await createCampaign(builder, {
        ...fields(),
        deadline: past(),
      });
      assert.ok(draft.ok);
      const campaignId = draft.data.id;

      assert.equal(await getCampaignDetail(campaignId), null);
      assert.equal(
        (await getManagedCampaign(builder, campaignId))?.status,
        "draft",
      );
      assert.equal(await getManagedCampaign(otherBuilder, campaignId), null);
      assert.deepEqual(await publishCampaign(otherBuilder, { campaignId }), {
        ok: false,
        code: "NOT_FOUND",
      });
      assert.deepEqual(await closeCampaign(builder, { campaignId }), {
        ok: false,
        code: "INVALID_STATE",
      });
      const wrongDeadline = await publishCampaign(builder, { campaignId });
      assert.equal(!wrongDeadline.ok && wrongDeadline.code, "INVALID_INPUT");
      assert.ok(
        (await updateCampaign(builder, { ...fields(), campaignId })).ok,
      );
      assert.ok((await publishCampaign(builder, { campaignId })).ok);

      assert.equal((await getCampaignDetail(campaignId))?.status, "open");
      const listing = await listCampaigns({
        product: productId,
        type: "ugc",
        platform: "iOS",
      });
      assert.ok(listing.items.some((campaign) => campaign.id === campaignId));
      const newType = await updateCampaign(builder, {
        ...fields(),
        campaignId,
        type: "beta",
      });
      assert.equal(!newType.ok && newType.code, "INVALID_STATE");
      assert.deepEqual(
        await updateCampaign(builder, {
          ...fields(),
          campaignId,
          productId: otherProductId,
        }),
        { ok: false, code: "NOT_FOUND" },
      );
    });

    test("concurrent duplicate applications create one row and only the applicant or owner can read it", async () => {
      const campaignId = await newOpenCampaign();
      const quote = { amountMinor: 7500, currency: "CAD" };
      const data = {
        campaignId,
        pitch: "I would show the launch in a short video.",
        quote,
      };
      const results = await Promise.all([
        apply(contributor, data),
        apply(contributor, data),
      ]);

      assert.equal(results.filter((result) => result.ok).length, 1);
      assert.deepEqual(
        results.find((result) => !result.ok),
        { ok: false, code: "DUPLICATE_APPLICATION" },
      );
      assert.equal(
        (await listCampaignApplications(builder, campaignId))?.length,
        1,
      );
      assert.equal(
        await listCampaignApplications(otherBuilder, campaignId),
        null,
      );
      assert.equal(
        await listCampaignApplications(contributor, campaignId),
        null,
      );
      assert.equal(await getMyApplication(otherContributor, campaignId), null);
      assert.equal(
        (await getCampaignDetail(campaignId, builder))?.application,
        null,
      );
      assert.deepEqual(
        (await getCampaignDetail(campaignId, contributor))?.application?.quote,
        quote,
      );
      assert.deepEqual(
        (await getContributorDashboard(otherContributor))?.applications,
        [],
      );
      assert.equal(await getContributorDashboard(builder), null);
      assert.equal(await getBuilderDashboard(contributor), null);
      assert.ok(
        (await getBuilderDashboard(builder))?.campaigns.some(
          (campaign) =>
            campaign.id === campaignId && campaign.pendingCount === 1,
        ),
      );
    });

    test("expiry blocks new applications while closure blocks decisions and keeps existing collaborations", async () => {
      const campaignId = await newOpenCampaign({ type: "beta", capacity: 2 });
      const first = await newApplication(contributor, campaignId);
      const second = await newApplication(otherContributor, campaignId);
      assert.ok(
        (
          await updateCampaign(builder, {
            ...fields(),
            type: "beta",
            capacity: 2,
            deadline: past(),
            campaignId,
          })
        ).ok,
      );
      assert.equal(
        (await getCampaignDetail(campaignId))?.availability,
        "expired",
      );
      assert.deepEqual(
        await apply(lateContributor, { campaignId, pitch: "Late pitch." }),
        { ok: false, code: "INVALID_STATE" },
      );
      const accepted = await decideApplication(builder, {
        applicationId: first,
        decision: "accept",
      });
      assert.ok(accepted.ok && accepted.data.status === "accepted");
      assert.ok((await closeCampaign(builder, { campaignId })).ok);
      assert.equal(
        (await getCampaignDetail(campaignId))?.availability,
        "closed",
      );
      assert.deepEqual(
        await decideApplication(builder, {
          applicationId: second,
          decision: "reject",
        }),
        { ok: false, code: "INVALID_STATE" },
      );
      assert.deepEqual(
        await decideApplication(builder, {
          applicationId: first,
          decision: "accept",
        }),
        accepted,
      );
      assert.equal(
        (await getCollaboration(contributor, accepted.data.collaborationId))
          ?.status,
        "awaiting_submission",
      );
    });

    test("an application started before its deadline is refused if it crosses the cutoff waiting on the lock", async () => {
      const campaignId = await newOpenCampaign();
      const pool = getPool();
      const blocker = await pool.connect();
      let application: ReturnType<typeof apply> | undefined;
      try {
        await blocker.query("BEGIN");
        const {
          rows: [gate],
        } = await blocker.query<{ deadline: Date; pid: number }>(
          `UPDATE campaigns SET application_deadline = clock_timestamp() + interval '2 seconds'
         WHERE id = $1 RETURNING application_deadline AS deadline, pg_backend_pid() AS pid`,
          [campaignId],
        );
        application = apply(contributor, {
          campaignId,
          pitch: "Application from a waiting request.",
        });
        let waiting = false;
        for (let attempt = 0; attempt < 50 && !waiting; attempt++) {
          const { rows } = await pool.query<{ waiting: boolean }>(
            `SELECT clock_timestamp() < $2::timestamptz AND EXISTS (
             SELECT 1 FROM pg_stat_activity
             WHERE wait_event_type = 'Lock' AND $1 = ANY(pg_blocking_pids(pid))
           ) AS waiting`,
            [gate.pid, gate.deadline],
          );
          waiting = rows[0].waiting;
          if (!waiting) await setTimeout(20);
        }
        assert.ok(
          waiting,
          "The application must be waiting before its deadline.",
        );
        await blocker.query(
          "SELECT pg_sleep(GREATEST(0, EXTRACT(EPOCH FROM $1::timestamptz - clock_timestamp())) + 0.05)",
          [gate.deadline],
        );
        await blocker.query("COMMIT");
        assert.deepEqual(await application, {
          ok: false,
          code: "INVALID_STATE",
        });
        assert.equal(await getMyApplication(contributor, campaignId), null);
      } finally {
        await blocker.query("ROLLBACK");
        blocker.release();
        await application;
      }
    });

    test("accepted beta applicants set the lower bound for capacity edits", async () => {
      const campaignId = await newOpenCampaign({ type: "beta", capacity: 2 });
      for (const actor of [contributor, otherContributor]) {
        const applicationId = await newApplication(actor, campaignId);
        const result = await decideApplication(builder, {
          applicationId,
          decision: "accept",
        });
        assert.ok(result.ok && result.data.status === "accepted");
      }
      const result = await updateCampaign(builder, {
        ...fields(),
        campaignId,
        type: "beta",
        capacity: 1,
      });
      assert.equal(!result.ok && result.code, "INVALID_INPUT");
      assert.equal(
        (await getManagedCampaign(builder, campaignId))?.capacity,
        2,
      );
    });

    test("workspace failure rolls back and racing for the final slot opens exactly one collaboration", async () => {
      const campaignId = await newOpenCampaign();
      const quote = { amountMinor: 1250, currency: "JPY" };
      const first = await newApplication(contributor, campaignId, { quote });
      const second = await newApplication(otherContributor, campaignId);
      assert.deepEqual(
        await decideApplication(otherBuilder, {
          applicationId: first,
          decision: "accept",
        }),
        { ok: false, code: "NOT_FOUND" },
      );

      await assert.rejects(
        decideApplication(
          builder,
          { applicationId: first, decision: "accept" },
          {
            openAcceptedCollaboration: async (...args) => {
              await openAcceptedCollaboration(...args);
              throw new Error("simulated workspace failure");
            },
          },
        ),
        /simulated workspace failure/,
      );
      assert.equal(
        (await getMyApplication(contributor, campaignId))?.status,
        "pending",
      );
      assert.equal(
        (await getMyApplication(contributor, campaignId))?.collaborationId,
        null,
      );
      assert.equal(
        (await getManagedCampaign(builder, campaignId))?.remainingSlots,
        1,
      );

      const decisions = await Promise.all(
        [first, second].map((applicationId) =>
          decideApplication(builder, { applicationId, decision: "accept" }),
        ),
      );
      const winner = decisions.find((result) => result.ok);
      assert.ok(winner?.ok && winner.data.status === "accepted");
      assert.equal(winner.data.remainingSlots, 0);
      assert.deepEqual(
        decisions.find((result) => !result.ok),
        { ok: false, code: "CAMPAIGN_FULL" },
      );
      const winnerActor =
        winner.data.applicationId === first ? contributor : otherContributor;
      const loserActor =
        winnerActor === contributor ? otherContributor : contributor;
      const workspace = await getCollaboration(
        winnerActor,
        winner.data.collaborationId,
      );
      assert.ok(workspace);
      assert.equal(
        await getCollaboration(loserActor, winner.data.collaborationId),
        null,
      );
      assert.equal(
        (await getMyApplication(loserActor, campaignId))?.status,
        "pending",
      );
      assert.deepEqual(
        workspace.acceptedQuote,
        winnerActor === contributor ? quote : null,
      );

      assert.ok(
        (
          await updateCampaign(builder, {
            ...fields(),
            campaignId,
            brief: "A new public brief.",
          })
        ).ok,
      );
      assert.equal(
        (await getCollaboration(builder, workspace.id))?.brief,
        fields().brief,
      );
      const loser = winnerActor === contributor ? second : first;
      const rejected = await decideApplication(builder, {
        applicationId: loser,
        decision: "reject",
      });
      assert.ok(rejected.ok && rejected.data.status === "rejected");
      assert.deepEqual(
        await decideApplication(builder, {
          applicationId: loser,
          decision: "accept",
        }),
        { ok: false, code: "INVALID_STATE" },
      );
    });
  },
);
