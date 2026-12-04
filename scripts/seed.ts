import { readFile } from "node:fs/promises";
import { getAuth } from "../src/platform/auth/server";
import sharp from "sharp";
import { getPool, inTransaction } from "../src/db/pool";
import { reservePayout } from "../src/features/payments/payouts";
import { getObjectStore } from "../src/features/portfolios/assets/storage";
import type sample from "../tests/fixtures/workflows.json";

const fixture: typeof sample = JSON.parse(
  await readFile(
    new URL("../tests/fixtures/workflows.json", import.meta.url),
    "utf8",
  ),
);
const database = new URL(process.env.DATABASE_URL ?? "");
const password = process.env.DEMO_PASSWORD;
// A hosted demo opts in explicitly (DEMO_SEED=hosted, set by the deploy's pre-deploy job).
const hostedDemo = process.env.DEMO_SEED === "hosted";
if (
  !hostedDemo &&
  (process.env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(database.hostname))
) {
  throw new Error("Demo accounts require a local development database.");
}
if (!password || password.length < 12)
  throw new Error("Set a DEMO_PASSWORD of at least 12 characters.");

/** A cover card for a seeded image, drawn as SVG so the demo needs no binary fixtures. */
function coverArt(a: (typeof fixture.assets)[number]) {
  const escape = (text: string) =>
    text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const unit = a.width / 32;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${a.width}" height="${a.height}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${a.color}"/><stop offset="1" stop-color="#14201c"/>
  </linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <circle cx="${a.width * 0.82}" cy="${a.height * 0.22}" r="${unit * 5}" fill="#ffffff" opacity="0.12"/>
  <circle cx="${a.width * 0.9}" cy="${a.height * 0.42}" r="${unit * 2.4}" fill="#ffffff" opacity="0.08"/>
  <text x="${unit * 2}" y="${a.height - unit * 5.6}" font-family="Helvetica, Arial, sans-serif" font-size="${unit * 2.1}" font-weight="700" fill="#ffffff">${escape(a.title)}</text>
  <text x="${unit * 2}" y="${a.height - unit * 2.6}" font-family="Helvetica, Arial, sans-serif" font-size="${unit * 1.4}" fill="#ffffff" opacity="0.78">${escape(a.caption)}</text>
</svg>`;
}

const ids = new Map<string, string>();
try {
  const auth = getAuth();
  for (const actor of fixture.actors) {
    const email = actor.userId + "@example.test";
    const existing = await getPool().query(
      'SELECT id FROM "user" WHERE email = $1',
      [email],
    );
    const { user } = existing.rowCount
      ? await auth.api.signInEmail({ body: { email, password } })
      : await auth.api.signUpEmail({
          body: {
            email,
            password,
            name: actor.name,
            role: actor.role as "builder" | "contributor",
          },
        });
    if (user.role !== actor.role)
      throw new Error("Unexpected role for demo account " + email);
    ids.set(actor.userId, user.id);
  }
  await inTransaction(async (tx) => {
    for (const p of fixture.products) {
      await tx.query(
        "INSERT INTO products(id,builder_id,name,description) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING",
        [p.id, ids.get(p.builderId), p.name, p.description],
      );
    }
    for (const c of fixture.campaigns) {
      // Keep the fixture's lead time from today, rounded up to the hour for readable deadlines.
      const hour = 60 * 60 * 1000;
      const deadline = new Date(
        Math.ceil(
          (Date.now() +
            Date.parse(c.applicationDeadline) -
            Date.parse(fixture.asOf)) /
            hour,
        ) * hour,
      );
      const created = await tx.query(
        "INSERT INTO campaigns(id,product_id,type,platform,category,brief,application_deadline,capacity,status,compensation_terms,pay_currency) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (id) DO NOTHING",
        [
          c.id,
          c.productId,
          c.type,
          c.platform,
          c.category,
          c.brief,
          deadline,
          c.capacity,
          c.status,
          c.compensationTerms ?? null,
          c.payCurrency ?? null,
        ],
      );
      if (created.rowCount)
        for (const [index, item] of (c.payItems ?? []).entries())
          await tx.query(
            "INSERT INTO campaign_pay_items(campaign_id,position,label,amount_minor) VALUES ($1,$2,$3,$4)",
            [c.id, index + 1, item.label, item.amountMinor],
          );
    }
    for (const p of fixture.profiles) {
      await tx.query(
        "INSERT INTO profiles(id,contributor_id,display_name,interests,platforms,bio) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING",
        [
          p.id,
          ids.get(p.contributorId),
          p.displayName,
          p.interests,
          p.platforms,
          p.bio,
        ],
      );
      for (const [position, link] of p.links.entries())
        await tx.query(
          "INSERT INTO portfolio_links(profile_id,position,label,url) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING",
          [p.id, position, link.label, link.url],
        );
    }
    for (const a of fixture.applications) {
      await tx.query(
        "INSERT INTO applications(id,campaign_id,contributor_id,pitch,status,quote_amount_minor,quote_currency) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING",
        [
          a.id,
          a.campaignId,
          ids.get(a.contributorId),
          a.pitch,
          a.status,
          a.quote?.amountMinor ?? null,
          a.quote?.currency ?? null,
        ],
      );
    }
    for (const w of fixture.collaborations) {
      await tx.query(
        "INSERT INTO collaborations(id,application_id,agreed_terms,status) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING",
        [w.id, w.applicationId, w.agreedTerms, w.status],
      );
    }
    for (const v of fixture.submissions) {
      await tx.query(
        "INSERT INTO submissions(id,collaboration_id,version,submitted_by,report) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING",
        [v.id, v.collaborationId, v.version, ids.get(v.submittedBy), v.report],
      );
    }
    for (const r of fixture.reviews) {
      await tx.query(
        "INSERT INTO reviews(id,submission_id,reviewer_id,decision) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING",
        [r.id, r.submissionId, ids.get(r.reviewerId), r.decision],
      );
    }
    // Reserve pay the way an acceptance does, then record the payments already made.
    for (const w of fixture.collaborations) {
      const application = fixture.applications.find(
        (a) => a.id === w.applicationId,
      )!;
      await reservePayout(tx, {
        collaborationId: w.id,
        campaignId: application.campaignId,
        acceptedQuote: application.quote ?? null,
      });
      if (w.paidReference)
        await tx.query(
          "UPDATE payouts SET paid_at = now(), paid_reference = $2 WHERE collaboration_id = $1 AND paid_at IS NULL",
          [w.id, w.paidReference],
        );
    }
  });
  for (const [position, a] of fixture.assets.entries()) {
    const exists = await getPool().query("SELECT 1 FROM assets WHERE id = $1", [a.assetId]);
    if (exists.rowCount) continue;
    const image = sharp(Buffer.from(coverArt(a)));
    const originalKey = `assets/${a.assetId}/original.png`;
    const thumbnailKey = `assets/${a.assetId}/thumbnail.webp`;
    const original = await image.clone().png().toBuffer();
    await getObjectStore().put(originalKey, original, "image/png");
    await getObjectStore().put(
      thumbnailKey,
      // Match the upload pipeline's 480 px WebP thumbnail.
      await image.clone().resize({ width: 480, withoutEnlargement: true }).webp().toBuffer(),
      "image/webp",
    );
    await getPool().query(
      `INSERT INTO assets (id, owner_id, context, collaboration_id, profile_id, position, state, original_key, thumbnail_key, media_type, width, height, byte_size)
       VALUES ($1, $2, $3, $4, $5, $6, 'ready', $7, $8, $9, $10, $11, $12) ON CONFLICT (id) DO NOTHING`,
      [a.assetId, ids.get(a.ownerId), a.context, a.collaborationId, a.profileId, position, originalKey, thumbnailKey, a.mediaType, a.width, a.height, original.length],
    );
  }
  console.log(
    "Demo ready. Participant: creator-1@example.test. Outsider: tester-2@example.test.",
  );
  console.log(
    "Live demo: as builder-1, accept Alex Kim on the Receipt Relay beta. See docs/demo.md.",
  );
  console.log(
    "Last-slot races: builder-1 owns Notebook UGC and Receipt Relay beta; builder-2 owns Palette Bench UGC and the full Trail Cache beta. See /demo/double-booking.",
  );
  console.log(
    "Payments: builder-1 has paid Priya and owes Jordan for Receipt Relay. Palette Bench takes quotes.",
  );
} finally {
  await getPool().end();
}
