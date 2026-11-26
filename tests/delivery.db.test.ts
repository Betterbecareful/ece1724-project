import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { getPool, inTransaction } from "../src/db/pool";
import type { Actor } from "../src/platform/auth/server";
import { AttachmentRejected } from "../src/features/delivery/contract";
import {
  closeDeliveryEvents,
  subscribeToDeliveryEvents,
  type DeliveryEvent,
} from "../src/features/delivery/events";
import {
  openAcceptedCollaboration,
  requireCollaborationParticipant,
} from "../src/features/delivery/collaborations";
import {
  getCollaboration,
  listDeliveryTasks,
} from "../src/features/delivery/queries";
import {
  reviewSubmission,
  submitWork,
} from "../src/features/delivery/submissions";

// Runs against a migrated database: set DATABASE_URL and run `npm run db:migrate` first.
const enabled = !!process.env.DATABASE_URL;
const run = randomUUID().slice(0, 8);

const builder: Actor = { userId: `b-${run}`, role: "builder" };
const contributor: Actor = { userId: `c-${run}`, role: "contributor" };
const outsider: Actor = { userId: `o-${run}`, role: "contributor" };

let campaignSeq = 0;

/** Insert a product, campaign, and accepted application, then open its collaboration. */
async function newCollaboration(type: "ugc" | "beta") {
  const id = `${run}-${++campaignSeq}`;
  const pool = getPool();
  await pool.query(
    "INSERT INTO products(id, builder_id, name, description) VALUES ($1, $2, 'Test product', 'Test')",
    ["p-" + id, builder.userId],
  );
  await pool.query(
    `INSERT INTO campaigns(id, product_id, type, platform, category, brief, application_deadline, capacity, status)
     VALUES ($1, $2, $3, 'iOS', 'Testing', 'Try the editor.', now() + interval '1 day', 1, 'open')`,
    ["camp-" + id, "p-" + id, type],
  );
  await pool.query(
    "INSERT INTO applications(id, campaign_id, contributor_id, pitch, status) VALUES ($1, $2, $3, 'Pitch', 'accepted')",
    ["app-" + id, "camp-" + id, contributor.userId],
  );
  return inTransaction((tx) =>
    openAcceptedCollaboration(
      tx,
      "app-" + id,
      { builderId: builder.userId, contributorId: contributor.userId },
      {
        type,
        brief: "Try the editor.",
        compensationTerms: null,
        acceptedQuote: null,
      },
    ),
  );
}

async function countSubmissions(collaborationId: string) {
  const { rows } = await getPool().query<{ n: number }>(
    "SELECT count(*)::int AS n FROM submissions WHERE collaboration_id = $1",
    [collaborationId],
  );
  return rows[0].n;
}

async function statusOf(collaborationId: string) {
  const { rows } = await getPool().query<{ status: string }>(
    "SELECT status FROM collaborations WHERE id = $1",
    [collaborationId],
  );
  return rows[0].status;
}

describe("delivery workflow against PostgreSQL", { skip: !enabled }, () => {
  before(async () => {
    for (const actor of [builder, contributor, outsider])
      await getPool().query(
        `INSERT INTO "user"(id, name, email, "emailVerified", "createdAt", "updatedAt", role)
         VALUES ($1, $1, $1 || '@delivery.test', false, now(), now(), $2)`,
        [actor.userId, actor.role],
      );
  });
  after(async () => {
    await closeDeliveryEvents();
    await getPool().end();
  });

  test("beta revision flow keeps version 1 and its feedback", async () => {
    const id = await newCollaboration("beta");

    const v1 = await submitWork(contributor, {
      collaborationId: id,
      expectedVersion: 0,
      report: "The editor crashes when I paste an image.",
    });
    assert.ok(v1.ok);
    assert.equal(v1.data.version, 1);
    assert.equal(await statusOf(id), "in_review");

    const missingFeedback = await reviewSubmission(builder, {
      submissionId: v1.data.submissionId,
      decision: "request_changes",
    });
    assert.equal(missingFeedback.ok, false);
    assert.equal(!missingFeedback.ok && missingFeedback.code, "INVALID_INPUT");

    const change = await reviewSubmission(builder, {
      submissionId: v1.data.submissionId,
      decision: "request_changes",
      feedback: "Add the device model and OS version.",
    });
    assert.ok(change.ok);
    assert.equal(change.data.status, "changes_requested");

    const stale = await submitWork(contributor, {
      collaborationId: id,
      expectedVersion: 0,
      report: "Resent from an old tab.",
    });
    assert.equal(!stale.ok && stale.code, "INVALID_STATE");

    const v2 = await submitWork(contributor, {
      collaborationId: id,
      expectedVersion: 1,
      report: "Crash on iPhone 15, iOS 26.1, when pasting a PNG.",
    });
    assert.ok(v2.ok);
    assert.equal(v2.data.version, 2);

    const oldTab = await reviewSubmission(builder, {
      submissionId: v1.data.submissionId,
      decision: "approve",
    });
    assert.equal(!oldTab.ok && oldTab.code, "INVALID_STATE");

    const approve = await reviewSubmission(builder, {
      submissionId: v2.data.submissionId,
      decision: "approve",
    });
    assert.ok(approve.ok);
    assert.equal(approve.data.status, "approved");

    const afterApproval = await submitWork(contributor, {
      collaborationId: id,
      expectedVersion: 2,
      report: "One more thing.",
    });
    assert.equal(!afterApproval.ok && afterApproval.code, "INVALID_STATE");
    const reReview = await reviewSubmission(builder, {
      submissionId: v2.data.submissionId,
      decision: "request_changes",
      feedback: "Actually, one more change.",
    });
    assert.equal(!reReview.ok && reReview.code, "INVALID_STATE");

    for (const viewer of [builder, contributor]) {
      const detail = await getCollaboration(viewer, id);
      assert.ok(detail);
      assert.equal(detail.status, "approved");
      assert.deepEqual(
        detail.submissions.map((s) => [s.version, s.review?.decision]),
        [
          [1, "request_changes"],
          [2, "approve"],
        ],
      );
      assert.equal(
        detail.submissions[0].review?.feedback,
        "Add the device model and OS version.",
      );
    }
  });

  test("only the contributor submits, only the builder reviews, outsiders see NOT_FOUND", async () => {
    const id = await newCollaboration("ugc");

    assert.equal(await getCollaboration(outsider, id), null);
    assert.equal(await requireCollaborationParticipant(outsider, id), null);
    assert.equal(
      (await requireCollaborationParticipant(builder, id))?.viewerSide,
      "builder",
    );

    const byOutsider = await submitWork(outsider, {
      collaborationId: id,
      expectedVersion: 0,
      contentUrl: "https://example.com/video",
    });
    assert.equal(!byOutsider.ok && byOutsider.code, "NOT_FOUND");
    const byBuilder = await submitWork(builder, {
      collaborationId: id,
      expectedVersion: 0,
      contentUrl: "https://example.com/video",
    });
    assert.equal(!byBuilder.ok && byBuilder.code, "FORBIDDEN");

    const v1 = await submitWork(contributor, {
      collaborationId: id,
      expectedVersion: 0,
      contentUrl: "https://example.com/video",
    });
    assert.ok(v1.ok);

    for (const [actor, code] of [
      [outsider, "NOT_FOUND"],
      [contributor, "FORBIDDEN"],
    ] as const) {
      const result = await reviewSubmission(actor, {
        submissionId: v1.data.submissionId,
        decision: "approve",
      });
      assert.equal(!result.ok && result.code, code);
    }
    assert.equal(await statusOf(id), "in_review");
  });

  test("submission content must match the agreed campaign type", async () => {
    const id = await newCollaboration("ugc");
    for (const input of [
      { report: "A written report." },
      { contentUrl: "javascript:alert(1)" },
    ]) {
      const result = await submitWork(contributor, {
        collaborationId: id,
        expectedVersion: 0,
        ...input,
      });
      assert.equal(!result.ok && result.code, "INVALID_INPUT");
    }
    assert.equal(await countSubmissions(id), 0);
  });

  test("concurrent submissions from the same version create one version", async () => {
    const id = await newCollaboration("beta");
    const results = await Promise.all(
      [1, 2, 3].map((n) =>
        submitWork(contributor, {
          collaborationId: id,
          expectedVersion: 0,
          report: `Report from tab ${n}`,
        }),
      ),
    );
    assert.equal(results.filter((r) => r.ok).length, 1);
    assert.ok(results.every((r) => r.ok || r.code === "INVALID_STATE"));
    assert.equal(await countSubmissions(id), 1);
  });

  test("concurrent reviews of the same version create one review", async () => {
    const id = await newCollaboration("beta");
    const v1 = await submitWork(contributor, {
      collaborationId: id,
      expectedVersion: 0,
      report: "Everything worked.",
    });
    assert.ok(v1.ok);
    const results = await Promise.all([
      reviewSubmission(builder, {
        submissionId: v1.data.submissionId,
        decision: "approve",
      }),
      reviewSubmission(builder, {
        submissionId: v1.data.submissionId,
        decision: "request_changes",
        feedback: "Please add screenshots.",
      }),
    ]);
    assert.equal(results.filter((r) => r.ok).length, 1);
    const { rows } = await getPool().query(
      "SELECT 1 FROM reviews WHERE submission_id = $1",
      [v1.data.submissionId],
    );
    assert.equal(rows.length, 1);
  });

  test("a failed attachment rolls back the submission and status together", async () => {
    const id = await newCollaboration("beta");
    const input = {
      collaborationId: id,
      expectedVersion: 0,
      report: "Report with a screenshot.",
      assetIds: ["image-1"],
    };

    const rejected = await submitWork(contributor, input, {
      attachAssets: async () => {
        throw new AttachmentRejected("Asset is not ready.");
      },
    });
    assert.equal(!rejected.ok && rejected.code, "INVALID_INPUT");
    assert.deepEqual(!rejected.ok && rejected.fieldErrors, {
      assetIds: ["Asset is not ready."],
    });

    await assert.rejects(
      submitWork(contributor, input, {
        attachAssets: async () => {
          throw new Error("storage offline");
        },
      }),
      /storage offline/,
    );
    assert.equal(await countSubmissions(id), 0);
    assert.equal(await statusOf(id), "awaiting_submission");

    const attached: string[][] = [];
    const ok = await submitWork(contributor, input, {
      attachAssets: async (_tx, actorId, target, assetIds) => {
        assert.equal(actorId, contributor.userId);
        assert.equal(target.context, "collaboration");
        attached.push([...assetIds]);
      },
    });
    assert.ok(ok.ok);
    assert.deepEqual(attached, [["image-1"]]);
  });

  test("opening a collaboration is idempotent and checks participants", async () => {
    const id = await newCollaboration("ugc");
    const appId = `app-${run}-${campaignSeq}`;
    const again = await inTransaction((tx) =>
      openAcceptedCollaboration(
        tx,
        appId,
        { builderId: builder.userId, contributorId: contributor.userId },
        {
          type: "ugc",
          brief: "Try the editor.",
          compensationTerms: null,
          acceptedQuote: null,
        },
      ),
    );
    assert.equal(again, id);
    await assert.rejects(
      inTransaction((tx) =>
        openAcceptedCollaboration(
          tx,
          appId,
          { builderId: builder.userId, contributorId: outsider.userId },
          {
            type: "ugc",
            brief: "Try the editor.",
            compensationTerms: null,
            acceptedQuote: null,
          },
        ),
      ),
    );
  });

  test("delivery queues show who needs to act next", async () => {
    const id = await newCollaboration("beta");
    const has = async (actor: Actor) =>
      (await listDeliveryTasks(actor)).find((task) => task.id === id)?.action;

    assert.equal(await has(contributor), "submit");
    assert.equal(await has(builder), undefined);
    const v1 = await submitWork(contributor, {
      collaborationId: id,
      expectedVersion: 0,
      report: "Done.",
    });
    assert.ok(v1.ok);
    assert.equal(await has(builder), "review");
    assert.equal(await has(contributor), undefined);
    await reviewSubmission(builder, {
      submissionId: v1.data.submissionId,
      decision: "request_changes",
      feedback: "More detail please.",
    });
    assert.equal(await has(contributor), "revise");
    assert.equal(await has(outsider), undefined);
  });

  test("committed changes are broadcast live and rolled-back writes are not", async () => {
    const id = await newCollaboration("beta");
    const events: DeliveryEvent[] = [];
    const unsubscribe = await subscribeToDeliveryEvents((event) => {
      if (event.collaborationId === id) events.push(event);
    });
    try {
      const rejected = await submitWork(contributor, {
        collaborationId: id,
        expectedVersion: 0,
        report: "With an attachment the stand-in rejects.",
        assetIds: ["image-1"],
      });
      assert.equal(rejected.ok, false);

      const v1 = await submitWork(contributor, {
        collaborationId: id,
        expectedVersion: 0,
        report: "Everything worked.",
      });
      assert.ok(v1.ok);
      await reviewSubmission(builder, {
        submissionId: v1.data.submissionId,
        decision: "approve",
      });

      for (let waited = 0; events.length < 2 && waited < 3000; waited += 50)
        await new Promise((resolve) => setTimeout(resolve, 50));
      assert.deepEqual(
        events.map((e) => [e.kind, e.status, e.version, e.actorId]),
        [
          ["submitted", "in_review", 1, contributor.userId],
          ["approved", "approved", 1, builder.userId],
        ],
      );
    } finally {
      unsubscribe();
    }
  });
});
