import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { getPool } from "../src/db/pool";
import {
  reviewSubmission,
  submitWork,
} from "../src/features/delivery/submissions";
import { markPayoutPaid } from "../src/features/payments/payouts";
import { savePayPlan } from "../src/features/payments/plans";
import {
  getCampaignPayments,
  getCollaborationPayout,
  listPayouts,
} from "../src/features/payments/queries";
import {
  apply,
  decideApplication,
} from "../src/features/recruitment/applications/mutations";
import {
  createCampaign,
  createProduct,
  publishCampaign,
} from "../src/features/recruitment/campaigns/mutations";
import type { Actor } from "../src/platform/auth/server";

const tag = randomUUID().slice(0, 8);
const builder: Actor = { userId: `pay-builder-${tag}`, role: "builder" };
const otherBuilder: Actor = { userId: `pay-other-${tag}`, role: "builder" };
const tester: Actor = { userId: `pay-tester-${tag}`, role: "contributor" };
const otherTester: Actor = {
  userId: `pay-other-tester-${tag}`,
  role: "contributor",
};
const testPay = [
  { label: "Test session", amountMinor: 2000 },
  { label: "Written report", amountMinor: 1500 },
];
let productId: string;

async function newCampaign(type: "beta" | "ugc", pay?: typeof testPay) {
  const draft = await createCampaign(builder, {
    productId,
    type,
    platform: "iOS",
    category: "Finance",
    brief: "Scan a receipt and export the report.",
    deadline: new Date(Date.now() + 86_400_000).toISOString(),
    capacity: type === "ugc" ? 1 : 2,
  });
  assert.ok(draft.ok);
  if (pay)
    assert.ok(
      (
        await savePayPlan(builder, {
          campaignId: draft.data.id,
          currency: "CAD",
          items: pay,
        })
      ).ok,
    );
  assert.ok((await publishCampaign(builder, { campaignId: draft.data.id })).ok);
  return draft.data.id;
}

async function accepted(actor: Actor, campaignId: string, quote?: object) {
  const application = await apply(actor, {
    campaignId,
    pitch: "I can do this.",
    quote,
  });
  assert.ok(application.ok);
  const decision = await decideApplication(builder, {
    applicationId: application.data.applicationId,
    decision: "accept",
  });
  assert.ok(decision.ok && decision.data.status === "accepted");
  return decision.data.collaborationId;
}

describe(
  "payments against PostgreSQL",
  { skip: !process.env.DATABASE_URL },
  () => {
    before(async () => {
      for (const actor of [builder, otherBuilder, tester, otherTester])
        await getPool().query(
          `INSERT INTO "user"(id, name, email, "emailVerified", "createdAt", "updatedAt", role)
           VALUES ($1, $1, $1 || '@payments.test', false, now(), now(), $2)`,
          [actor.userId, actor.role],
        );
      const product = await createProduct(builder, {
        name: "Payments test",
        description: "A product with paid campaigns.",
      });
      assert.ok(product.ok);
      productId = product.data.id;
    });

    after(async () => {
      await getPool().end();
    });

    test("the owner sets pay part by part, the budget adds the fee, and pay is fixed after the first acceptance", async () => {
      const campaignId = await newCampaign("beta");
      for (const actor of [otherBuilder, tester])
        assert.equal(
          (await savePayPlan(actor, { campaignId, currency: "CAD", items: testPay }))
            .ok,
          false,
        );
      const invalid = await savePayPlan(builder, {
        campaignId,
        currency: "CAD",
        items: [{ label: "", amountMinor: 0 }],
      });
      assert.ok(!invalid.ok && invalid.code === "INVALID_INPUT");
      assert.ok(invalid.fieldErrors?.["items.0.label"]);
      assert.ok(invalid.fieldErrors?.["items.0.amountMinor"]);

      const saved = await savePayPlan(builder, {
        campaignId,
        currency: "cad",
        items: testPay,
      });
      assert.ok(saved.ok);
      assert.equal(saved.data?.perContributorMinor, 3500);
      assert.equal(saved.data?.currency, "CAD");
      const before = await getCampaignPayments(builder, campaignId);
      assert.deepEqual(
        {
          subtotal: before?.budget?.subtotalMinor,
          fee: before?.budget?.feeMinor,
          total: before?.budget?.totalMinor,
          editable: before?.editable,
        },
        { subtotal: 7000, fee: 700, total: 7700, editable: true },
      );
      assert.equal(await getCampaignPayments(otherBuilder, campaignId), null);

      assert.deepEqual(
        (
          await apply(otherTester, {
            campaignId,
            pitch: "I quote my own price.",
            quote: { amountMinor: 9900, currency: "CAD" },
          })
        ).ok,
        false,
      );
      const collaborationId = await accepted(tester, campaignId);
      const payout = await getCollaborationPayout(tester, collaborationId);
      assert.deepEqual(
        {
          lines: payout?.lines,
          amount: payout?.amountMinor,
          fee: payout?.feeMinor,
          status: payout?.status,
        },
        { lines: testPay, amount: 3500, fee: 350, status: "reserved" },
      );
      assert.equal(
        await getCollaborationPayout(otherTester, collaborationId),
        null,
      );
      assert.ok(
        (await listPayouts(builder)).some((p) => p.id === payout!.id),
      );
      assert.ok(
        !(await listPayouts(otherBuilder)).some((p) => p.id === payout!.id),
      );

      const locked = await savePayPlan(builder, {
        campaignId,
        currency: "CAD",
        items: [{ label: "Higher pay", amountMinor: 9000 }],
      });
      assert.equal(!locked.ok && locked.code, "INVALID_STATE");
      assert.equal(
        (await getCampaignPayments(builder, campaignId))?.editable,
        false,
      );
    });

    test("a quote-based campaign pays the accepted quote, and an unpaid campaign reserves nothing", async () => {
      const quoted = await newCampaign("ugc");
      const quote = { amountMinor: 12000, currency: "CAD" };
      const quotedWork = await accepted(tester, quoted, quote);
      const payout = await getCollaborationPayout(builder, quotedWork);
      assert.deepEqual(payout?.lines, [
        { label: "Accepted quote", amountMinor: 12000 },
      ]);
      assert.equal(payout?.feeMinor, 1200);

      const unpaid = await newCampaign("ugc");
      const unpaidWork = await accepted(tester, unpaid);
      assert.equal(await getCollaborationPayout(builder, unpaidWork), null);
    });

    test("pay becomes due on approval and two simultaneous 'mark paid' clicks record one payment", async () => {
      const campaignId = await newCampaign("beta", testPay);
      const collaborationId = await accepted(otherTester, campaignId);
      const { id: payoutId } = (await getCollaborationPayout(
        builder,
        collaborationId,
      ))!;
      assert.deepEqual(await markPayoutPaid(builder, { payoutId }), {
        ok: false,
        code: "INVALID_STATE",
      });

      const submission = await submitWork(otherTester, {
        collaborationId,
        expectedVersion: 0,
        report: "Both receipts exported correctly.",
      });
      assert.ok(submission.ok);
      assert.ok(
        (
          await reviewSubmission(builder, {
            submissionId: submission.data.submissionId,
            decision: "approve",
          })
        ).ok,
      );
      assert.equal(
        (await getCollaborationPayout(otherTester, collaborationId))?.status,
        "due",
      );
      for (const actor of [otherBuilder, otherTester])
        assert.deepEqual(await markPayoutPaid(actor, { payoutId }), {
          ok: false,
          code: "NOT_FOUND",
        });

      const clicks = await Promise.all([
        markPayoutPaid(builder, { payoutId, reference: "e-Transfer 1" }),
        markPayoutPaid(builder, { payoutId, reference: "e-Transfer 2" }),
      ]);
      assert.ok(clicks.every((click) => click.ok));
      const [first, second] = clicks.map((click) => click.ok && click.data);
      assert.equal(
        first && first.paidAt.getTime(),
        second && second.paidAt.getTime(),
      );
      const paid = await getCollaborationPayout(otherTester, collaborationId);
      assert.equal(paid?.status, "paid");
      assert.match(paid?.paidReference ?? "", /^e-Transfer [12]$/);
    });
  },
);
