import assert from "node:assert/strict";
import test from "node:test";
import fixture from "./fixtures/workflows.json";
import { agreedTerms } from "../src/features/delivery/contract";
import { campaignFilters } from "../src/features/recruitment/queries";
import { contributorFilters } from "../src/features/portfolios/queries";
import { applicationDecision } from "../src/features/recruitment/contract";
import { recruitmentReturnTo } from "../src/app/_components/recruitment/links";
import { formatQuote } from "../src/shared/currency";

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

test("sign-in returns only to an allowed recruitment page", () => {
  for (const path of [
    "/builder",
    "/builder/campaigns/new",
    "/contributor",
    "/campaigns/launch-1",
  ])
    assert.equal(recruitmentReturnTo(path), path);
  for (const path of [
    "https://remote.example",
    "//remote.example",
    "/campaigns/%2f%2fremote.example",
    "/campaigns/%5cremote.example",
    "/campaigns/%2e%2e",
    "/campaigns/%",
    "/api/auth",
  ])
    assert.equal(recruitmentReturnTo(path), undefined);
  assert.equal(recruitmentReturnTo(["/builder", "/contributor"]), undefined);
});

test("quote formatting uses each currency's minor-unit precision", () => {
  assert.equal(formatQuote({ amountMinor: 1250, currency: "CAD" }), "CA$12.50");
  assert.equal(formatQuote({ amountMinor: 1250, currency: "JPY" }), "¥1,250");
  assert.match(formatQuote({ amountMinor: 1250, currency: "KWD" }), /1\.250/);
});

test("pay amounts parse in each currency's units and budgets add the platform fee", async () => {
  const { toMinorUnits, toMajorUnits } = await import("../src/shared/currency");
  const { budgetFor } = await import("../src/features/payments/contract");
  assert.equal(toMinorUnits("12.5", "CAD"), 1250);
  assert.equal(toMinorUnits("1,250", "JPY"), 1250);
  for (const [value, currency] of [
    ["12.345", "CAD"],
    ["12.5", "JPY"],
    ["-3", "CAD"],
    ["", "CAD"],
    ["10", "cad"],
  ])
    assert.equal(toMinorUnits(value, currency), undefined);
  assert.equal(toMajorUnits(1250, "CAD"), "12.50");

  const budget = budgetFor(
    {
      currency: "CAD",
      lines: [
        { label: "Scan two receipts", amountMinor: 1500 },
        { label: "Export expense report", amountMinor: 1500 },
        { label: "Bug report write-up", amountMinor: 1000 },
      ],
      perContributorMinor: 4000,
    },
    3,
  );
  assert.deepEqual(
    budget.lines.map((line) => line.totalMinor),
    [4500, 4500, 3000],
  );
  assert.deepEqual(
    [budget.subtotalMinor, budget.feeMinor, budget.totalMinor],
    [12000, 1200, 13200],
  );
});
