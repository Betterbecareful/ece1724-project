import assert from "node:assert/strict";
import test from "node:test";
import {
  canSubmit,
  reviewSubmissionInput,
  statusAfterReview,
  submitWorkInput,
  validateSubmissionContent,
} from "../src/features/delivery/workflow";

test("submit input coerces the form version and treats blank fields as absent", () => {
  const parsed = submitWorkInput.parse({
    collaborationId: "work-1",
    expectedVersion: "0",
    contentUrl: "   ",
    report: " Found a crash when saving. ",
  });
  assert.equal(parsed.expectedVersion, 0);
  assert.equal(parsed.contentUrl, undefined);
  assert.equal(parsed.report, "Found a crash when saving.");
  assert.deepEqual(parsed.assetIds, []);
  for (const expectedVersion of ["-1", "1.5", "abc"])
    assert.equal(
      submitWorkInput.safeParse({ collaborationId: "work-1", expectedVersion })
        .success,
      false,
    );
});

test("UGC submissions require an HTTP or HTTPS content link", () => {
  assert.deepEqual(
    validateSubmissionContent("ugc", { contentUrl: "https://example.com/v" }),
    {
      ok: true,
      content: { contentUrl: "https://example.com/v", report: null },
    },
  );
  for (const contentUrl of [
    undefined,
    "javascript:alert(1)",
    "ftp://example.com/file",
    "example.com/video",
  ])
    assert.equal(validateSubmissionContent("ugc", { contentUrl }).ok, false);
  const wrongField = validateSubmissionContent("ugc", {
    contentUrl: "https://example.com",
    report: "notes",
  });
  assert.equal(wrongField.ok, false);
});

test("beta submissions require a written report and reject links", () => {
  assert.deepEqual(validateSubmissionContent("beta", { report: "Works." }), {
    ok: true,
    content: { contentUrl: null, report: "Works." },
  });
  assert.equal(validateSubmissionContent("beta", {}).ok, false);
  assert.equal(
    validateSubmissionContent("beta", { contentUrl: "https://example.com" }).ok,
    false,
  );
});

test("a change request needs feedback but an approval does not", () => {
  assert.equal(
    reviewSubmissionInput.safeParse({
      submissionId: "s-1",
      decision: "request_changes",
      feedback: "  ",
    }).success,
    false,
  );
  assert.equal(
    reviewSubmissionInput.safeParse({
      submissionId: "s-1",
      decision: "approve",
    }).success,
    true,
  );
  assert.equal(
    reviewSubmissionInput.safeParse({ submissionId: "s-1", decision: "close" })
      .success,
    false,
  );
});

test("status transitions follow the delivery workflow table", () => {
  assert.equal(canSubmit("awaiting_submission"), true);
  assert.equal(canSubmit("changes_requested"), true);
  assert.equal(canSubmit("in_review"), false);
  assert.equal(canSubmit("approved"), false);
  assert.equal(statusAfterReview("request_changes"), "changes_requested");
  assert.equal(statusAfterReview("approve"), "approved");
});
