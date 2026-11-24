import assert from "node:assert/strict";
import test from "node:test";
import fixture from "./fixtures/workflows.json";
import { agreedTerms } from "../src/features/delivery/contract";
import { campaignFilters } from "../src/features/recruitment/queries";
import { contributorFilters } from "../src/features/portfolios/queries";
import { applicationDecision } from "../src/features/recruitment/contract";

test("directory and campaign queries accept URL page numbers and reject invalid pages", () => {
  for (const schema of [campaignFilters, contributorFilters]) {
    assert.equal(schema.parse({ page: "2" }).page, 2);
    assert.equal(schema.parse({}).page, 1);
    for (const page of ["0", "1.5", ["1", "2"]])
      assert.equal(schema.safeParse({ page }).success, false);
  }
  assert.equal(campaignFilters.safeParse({ type: "other" }).success, false);
});

test("the seeded agreement and builder decision match the delivery handoff", () => {
  const application = fixture.applications.find(
    (item) => item.status === "accepted",
  )!;
  const workspace = fixture.collaborations.find(
    (item) => item.applicationId === application.id,
  )!;
  assert.equal(agreedTerms.parse(workspace.agreedTerms).type, "beta");
  assert.deepEqual(
    applicationDecision.parse({
      applicationId: application.id,
      decision: "accept",
      builderId: "client",
    }),
    { applicationId: application.id, decision: "accept" },
  );
  assert.equal(
    applicationDecision.safeParse({ applicationId: "", decision: "close" })
      .success,
    false,
  );
});
