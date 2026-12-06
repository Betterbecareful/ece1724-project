import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, describe, test } from "node:test";
import sharp from "sharp";
import { getPool, inTransaction } from "../../src/db/pool";
import type { Actor } from "../../src/platform/auth/server";
import {
  attachAssets,
  AttachmentError,
  cleanupPendingUploads,
  getAssetUrl,
  uploadImage,
} from "../../src/features/portfolios/assets/service";
import { MemoryStore, setObjectStore } from "../../src/features/portfolios/assets/storage";
import { saveProfile } from "../../src/features/portfolios/mutations";
import { getMyProfile, getProfile, listContributors } from "../../src/features/portfolios/queries";
import { submitWork } from "../../src/features/delivery/submissions";
import { getCollaboration } from "../../src/features/delivery/queries";

// Runs against DATABASE_URL with uniquely named records, removed afterwards. Run: npm run test:db
const run = randomUUID().slice(0, 8);
const store = new MemoryStore();
const userIds: string[] = [];
let creator: Actor, outsider: Actor, builder: Actor;
let collaborationId: string;

async function makeUser(role: Actor["role"]): Promise<Actor> {
  const id = `t-${run}-${userIds.length}`;
  await getPool().query(
    `INSERT INTO "user" (id, name, email, "emailVerified", role) VALUES ($1, $1, $2, false, $3)`,
    [id, `${id}@example.test`, role],
  );
  userIds.push(id);
  return { userId: id, role };
}

const png = (width = 64, height = 48) =>
  sharp({ create: { width, height, channels: 3, background: "#d9480f" } }).png().toBuffer();

async function setCollaborationStatus(status: string) {
  await getPool().query("UPDATE collaborations SET status = $2 WHERE id = $1", [collaborationId, status]);
}

before(async () => {
  setObjectStore(store);
  creator = await makeUser("contributor");
  outsider = await makeUser("contributor");
  builder = await makeUser("builder");
  collaborationId = `work-${run}`;
  await inTransaction(async (tx) => {
    await tx.query("INSERT INTO products VALUES ($1, $2, 'Test product', 'Test')", [`product-${run}`, builder.userId]);
    await tx.query(
      `INSERT INTO campaigns (id, product_id, type, platform, category, brief, application_deadline, capacity, status)
       VALUES ($1, $2, 'ugc', 'iOS', 'Test', 'Brief', now() + interval '1 day', 1, 'open')`,
      [`campaign-${run}`, `product-${run}`],
    );
    await tx.query("INSERT INTO applications VALUES ($1, $2, $3, 'Pitch', 'accepted')", [
      `app-${run}`,
      `campaign-${run}`,
      creator.userId,
    ]);
    await tx.query(
      `INSERT INTO collaborations VALUES ($1, $2, '{"type":"ugc","brief":"Brief","compensationTerms":null,"acceptedQuote":null}', 'awaiting_submission')`,
      [collaborationId, `app-${run}`],
    );
  });
});

beforeEach(async () => {
  store.failPut = null;
  store.failDelete = false;
  await setCollaborationStatus("awaiting_submission");
});

after(async () => {
  const pool = getPool();
  await pool.query("DROP TRIGGER IF EXISTS fail_ready ON assets");
  await pool.query("DELETE FROM assets WHERE owner_id = ANY($1)", [userIds]);
  await pool.query("DELETE FROM profiles WHERE contributor_id = ANY($1)", [userIds]);
  await pool.query("DELETE FROM submissions WHERE collaboration_id = $1", [collaborationId]);
  await pool.query("DELETE FROM collaborations WHERE id = $1", [collaborationId]);
  await pool.query("DELETE FROM applications WHERE id = $1", [`app-${run}`]);
  await pool.query("DELETE FROM campaigns WHERE id = $1", [`campaign-${run}`]);
  await pool.query("DELETE FROM products WHERE id = $1", [`product-${run}`]);
  await pool.query(`DELETE FROM "user" WHERE id = ANY($1)`, [userIds]);
  await pool.end();
});

const profileFields = {
  displayName: `Creator ${run}`,
  bio: "I film short walkthroughs.",
  interests: ["Productivity", `interest-${run}`],
  platforms: ["iOS", `platform-${run}`],
  links: [{ label: "Reel", url: "https://example.com/reel" }],
};

describe("profiles", () => {
  test("a first-time contributor gets an empty editor, saves, and reopens their values", async () => {
    assert.equal(await getMyProfile(creator), null);
    const saved = await saveProfile(creator, profileFields);
    assert.ok(saved.ok);
    const reopened = await getMyProfile(creator);
    assert.equal(reopened?.displayName, profileFields.displayName);
    assert.deepEqual(reopened?.links, profileFields.links);
    assert.deepEqual(reopened?.assets, []);

    const edited = await saveProfile(creator, { ...profileFields, bio: "Edited bio" });
    assert.ok(edited.ok);
    assert.equal(edited.data.profileId, saved.data.profileId);
    assert.equal(edited.data.bio, "Edited bio");
  });

  test("another account cannot edit the profile, and builders have no profile editor", async () => {
    const mine = await getMyProfile(creator);
    const theirs = await saveProfile(outsider, { ...profileFields, displayName: `Other ${run}` });
    assert.ok(theirs.ok);
    assert.notEqual(theirs.data.profileId, mine?.profileId);
    assert.equal((await getMyProfile(creator))?.displayName, profileFields.displayName);
    assert.deepEqual(await saveProfile(builder, profileFields), { ok: false, code: "NOT_FOUND" });
    assert.deepEqual(await saveProfile(null, profileFields), { ok: false, code: "UNAUTHENTICATED" });
  });

  test("portfolio links must use HTTP or HTTPS", async () => {
    for (const url of ["ftp://example.com", "javascript:alert(1)", "not a url"]) {
      const result = await saveProfile(creator, { ...profileFields, links: [{ label: "", url }] });
      assert.equal(result.ok, false);
      assert.ok(!result.ok && result.fieldErrors?.links);
    }
  });

  test("the directory filters by platform and interest together", async () => {
    const both = await listContributors({ platform: `platform-${run}`, interest: `interest-${run}` });
    assert.deepEqual(
      both.items.map((p) => p.displayName).sort(),
      [`Creator ${run}`, `Other ${run}`],
    );
    const none = await listContributors({ platform: `platform-${run}`, interest: "Design" });
    assert.equal(none.items.length, 0);
  });

  test("public profiles omit account email, user ID, and storage keys", async () => {
    const mine = await getMyProfile(creator);
    const byProfileId = await getProfile(mine!.profileId);
    const byUserId = await getProfile(creator.userId);
    assert.deepEqual(byProfileId, byUserId);
    const json = JSON.stringify(byProfileId);
    for (const secret of ["@example.test", creator.userId, "assets/", "key"])
      assert.ok(!json.includes(secret), `profile leaked ${secret}`);
  });
});

describe("uploads", () => {
  test("rejects missing sessions, oversized files, and bytes that are not images", async () => {
    assert.deepEqual(await uploadImage(null, await png(), { context: "profile" }), {
      ok: false,
      code: "UNAUTHENTICATED",
    });
    const big = Buffer.alloc(5 * 1024 * 1024 + 1);
    assert.deepEqual(await uploadImage(creator, big, { context: "profile" }), { ok: false, code: "TOO_LARGE" });
    const text = Buffer.from("definitely not an image");
    assert.deepEqual(await uploadImage(creator, text, { context: "profile" }), {
      ok: false,
      code: "INVALID_INPUT",
    });
  });

  test("corrects EXIF orientation and stores a WebP thumbnail", async () => {
    // 200x100 pixels tagged with orientation 6 (rotate 90°) should display as 100x200.
    const rotated = await sharp({ create: { width: 200, height: 100, channels: 3, background: "#123" } })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const result = await uploadImage(creator, rotated, { context: "profile" });
    assert.ok(result.ok);
    assert.equal(result.data.width, 100);
    assert.equal(result.data.height, 200);
    const keys = [...store.objects.keys()].filter((k) => k.includes(result.data.assetId));
    const thumbKey = keys.find((k) => k.endsWith("thumbnail.webp"))!;
    const thumb = await sharp(store.objects.get(thumbKey)!.body).metadata();
    assert.equal(thumb.format, "webp");
    assert.ok(thumb.height! > thumb.width!);
    const original = await sharp(store.objects.get(keys.find((k) => k.includes("original"))!)!.body).metadata();
    assert.equal(original.orientation ?? 1, 1);
  });

  test("a storage failure returns UPLOAD_FAILED and leaves no asset or objects", async () => {
    const before = store.objects.size;
    store.failPut = (key) => key.endsWith("thumbnail.webp");
    const result = await uploadImage(creator, await png(), { context: "profile" });
    assert.deepEqual(result, { ok: false, code: "UPLOAD_FAILED" });
    assert.equal(store.objects.size, before);
    const { rowCount } = await getPool().query(
      "SELECT 1 FROM assets WHERE owner_id = $1 AND state = 'pending'",
      [creator.userId],
    );
    assert.equal(rowCount, 0);
  });

  test("if cleanup also fails, the pending row keeps its keys until a later sweep removes them", async () => {
    store.failPut = (key) => key.endsWith("thumbnail.webp");
    store.failDelete = true;
    assert.deepEqual(await uploadImage(creator, await png(), { context: "profile" }), {
      ok: false,
      code: "UPLOAD_FAILED",
    });
    const pending = await getPool().query<{ original_key: string }>(
      "SELECT original_key FROM assets WHERE owner_id = $1 AND state = 'pending'",
      [creator.userId],
    );
    assert.equal(pending.rowCount, 1);
    assert.ok(store.objects.has(pending.rows[0].original_key), "partial original is still stored");

    store.failDelete = false;
    assert.equal(await cleanupPendingUploads(creator.userId, 0), 1);
    assert.ok(!store.objects.has(pending.rows[0].original_key));
  });

  test("a metadata failure after storage returns UPLOAD_FAILED and removes the stored objects", async () => {
    const pool = getPool();
    await pool.query(`
      CREATE OR REPLACE FUNCTION fail_ready_fn() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'simulated metadata failure'; END $$ LANGUAGE plpgsql`);
    await pool.query(`
      CREATE TRIGGER fail_ready BEFORE UPDATE ON assets FOR EACH ROW
      WHEN (NEW.state = 'ready' AND NEW.owner_id LIKE 't-${run}-%') EXECUTE FUNCTION fail_ready_fn()`);
    try {
      const before = store.objects.size;
      assert.deepEqual(await uploadImage(creator, await png(), { context: "profile" }), {
        ok: false,
        code: "UPLOAD_FAILED",
      });
      assert.equal(store.objects.size, before);
    } finally {
      await pool.query("DROP TRIGGER fail_ready ON assets");
      await pool.query("DROP FUNCTION fail_ready_fn()");
    }
  });

  test("collaboration uploads are limited to the accepted contributor while submission is open", async () => {
    const context = { context: "collaboration" as const, collaborationId };
    assert.deepEqual(await uploadImage(outsider, await png(), context), { ok: false, code: "NOT_FOUND" });
    assert.deepEqual(await uploadImage(builder, await png(), context), { ok: false, code: "INVALID_STATE" });
    await setCollaborationStatus("in_review");
    assert.deepEqual(await uploadImage(creator, await png(), context), { ok: false, code: "INVALID_STATE" });
    await setCollaborationStatus("changes_requested");
    assert.ok((await uploadImage(creator, await png(), context)).ok);
    const missing = { context: "collaboration" as const, collaborationId: "missing" };
    assert.deepEqual(await uploadImage(creator, await png(), missing), { ok: false, code: "NOT_FOUND" });
  });
});

describe("attachments and access", () => {
  async function upload(actor: Actor, context: Parameters<typeof uploadImage>[2] = { context: "profile" }) {
    const result = await uploadImage(actor, await png(), context);
    assert.ok(result.ok);
    return result.data.assetId;
  }

  test("a profile shows attached images to everyone; an unlinked upload only to its uploader", async () => {
    const assetId = await upload(creator);
    assert.ok(await getAssetUrl(assetId, "thumbnail", creator));
    assert.equal(await getAssetUrl(assetId, "thumbnail", outsider), null);
    assert.equal(await getAssetUrl(assetId, "original", null), null);

    const saved = await saveProfile(creator, { ...profileFields, assetIds: [assetId] });
    assert.ok(saved.ok);
    assert.deepEqual(saved.data.assets.map((a) => a.assetId), [assetId]);
    const publicProfile = await getProfile(saved.data.profileId);
    assert.deepEqual(publicProfile?.portfolio.map((a) => a.assetId), [assetId]);
    assert.ok(await getAssetUrl(assetId, "thumbnail", null));
    assert.ok(await getAssetUrl(assetId, "original", outsider));
  });

  test("another user's asset is rejected and the previous profile stays intact", async () => {
    const before = await getMyProfile(creator);
    const foreign = await upload(outsider);
    const result = await saveProfile(creator, {
      ...profileFields,
      displayName: "Should not save",
      assetIds: [foreign],
    });
    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.fieldErrors?.assetIds);
    assert.deepEqual(await getMyProfile(creator), before);
  });

  test("an asset linked to another profile, or a collaboration asset, cannot be attached to a profile", async () => {
    const outsiderAsset = await upload(outsider);
    const outsiderProfile = await saveProfile(outsider, { ...profileFields, assetIds: [outsiderAsset] });
    assert.ok(outsiderProfile.ok);
    await assert.rejects(
      inTransaction((tx) =>
        attachAssets(tx, outsider.userId, { context: "profile", profileId: "some-other-profile" }, [outsiderAsset]),
      ),
      AttachmentError,
    );
    const collaborationAsset = await upload(creator, { context: "collaboration", collaborationId });
    const result = await saveProfile(creator, { ...profileFields, assetIds: [collaborationAsset] });
    assert.equal(result.ok, false);
  });

  test("submission assets: same collaboration only, visible to both participants, NOT_FOUND for outsiders", async () => {
    const assetId = await upload(creator, { context: "collaboration", collaborationId });
    for (const [id, version] of [[`sub-${run}`, 1], [`sub-${run}-2`, 2]] as const)
      await getPool().query(
        "INSERT INTO submissions (id, collaboration_id, version, submitted_by, report) VALUES ($1, $2, $3, $4, 'Report')",
        [id, collaborationId, version, creator.userId],
      );
    const target = { context: "collaboration" as const, collaborationId, submissionId: `sub-${run}` };
    await assert.rejects(
      inTransaction((tx) =>
        attachAssets(tx, creator.userId, { ...target, collaborationId: "work-1" }, [assetId]),
      ),
      AttachmentError,
    );
    await assert.rejects(
      inTransaction((tx) => attachAssets(tx, builder.userId, target, [assetId])),
      AttachmentError,
    );
    await inTransaction((tx) => attachAssets(tx, creator.userId, target, [assetId]));
    await assert.rejects(
      inTransaction((tx) => attachAssets(tx, creator.userId, { ...target, submissionId: `sub-${run}-2` }, [assetId])),
      AttachmentError,
    );

    for (const variant of ["original", "thumbnail"] as const) {
      assert.ok(await getAssetUrl(assetId, variant, creator));
      assert.ok(await getAssetUrl(assetId, variant, builder));
      assert.equal(await getAssetUrl(assetId, variant, outsider), null);
      assert.equal(await getAssetUrl(assetId, variant, null), null);
    }
  });

  test("a failed attachment rolls back the caller's transaction", async () => {
    const foreign = await upload(outsider);
    const marker = `rollback-${run}`;
    await assert.rejects(
      inTransaction(async (tx) => {
        await tx.query("UPDATE profiles SET bio = $1 WHERE contributor_id = $2", [marker, creator.userId]);
        await attachAssets(tx, creator.userId, { context: "profile", profileId: "x" }, [foreign]);
      }),
      AttachmentError,
    );
    assert.notEqual((await getMyProfile(creator))?.bio, marker);
  });

  test("integration: submitWork attaches real images and both participants see them in the workspace", async () => {
    const mine = await upload(creator, { context: "collaboration", collaborationId });
    const foreign = await upload(outsider);
    const latest = async (): Promise<number> =>
      (await getPool().query("SELECT coalesce(max(version), 0) AS v FROM submissions WHERE collaboration_id = $1", [collaborationId])).rows[0].v;
    await setCollaborationStatus("changes_requested");

    const rejected = await submitWork(
      creator,
      { collaborationId, expectedVersion: await latest(), contentUrl: "https://example.com/v-foreign", assetIds: [foreign] },
      { attachAssets },
    );
    assert.equal(!rejected.ok && rejected.code, "INVALID_INPUT");
    assert.ok(!rejected.ok && rejected.fieldErrors?.assetIds);

    const submitted = await submitWork(
      creator,
      { collaborationId, expectedVersion: await latest(), contentUrl: "https://example.com/v-mine", assetIds: [mine] },
      { attachAssets },
    );
    assert.ok(submitted.ok);
    const submissionId: string = submitted.data.submissionId;
    for (const viewer of [creator, builder]) {
      const work = await getCollaboration(viewer, collaborationId);
      const entry = work?.submissions.find((s) => s.id === submissionId);
      assert.deepEqual(entry?.attachmentIds, [mine]);
      assert.ok(await getAssetUrl(mine, "thumbnail", viewer));
    }
    assert.equal(await getAssetUrl(mine, "thumbnail", outsider), null);
  });
});
