import { readFile } from "node:fs/promises";
import { getAuth } from "../src/platform/auth/server";
import { getPool, inTransaction } from "../src/db/pool";
import type sample from "../tests/fixtures/workflows.json";

const fixture: typeof sample = JSON.parse(
  await readFile(
    new URL("../tests/fixtures/workflows.json", import.meta.url),
    "utf8",
  ),
);
const database = new URL(process.env.DATABASE_URL ?? "");
const password = process.env.DEMO_PASSWORD;
if (
  process.env.NODE_ENV === "production" ||
  !["localhost", "127.0.0.1", "[::1]"].includes(database.hostname)
) {
  throw new Error("Demo accounts require a local development database.");
}
if (!password || password.length < 12)
  throw new Error("Set a local DEMO_PASSWORD of at least 12 characters.");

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
            name: actor.userId,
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
      const deadline = new Date(
        Date.now() +
          Date.parse(c.applicationDeadline) -
          Date.parse(fixture.asOf),
      );
      await tx.query(
        "INSERT INTO campaigns(id,product_id,type,platform,category,brief,application_deadline,capacity,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (id) DO NOTHING",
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
        ],
      );
    }
    for (const p of fixture.profiles) {
      await tx.query(
        "INSERT INTO profiles(id,contributor_id,display_name,interests,platforms) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING",
        [
          p.id,
          ids.get(p.contributorId),
          p.displayName,
          p.interests,
          p.platforms,
        ],
      );
    }
    for (const a of fixture.applications) {
      await tx.query(
        "INSERT INTO applications(id,campaign_id,contributor_id,pitch,status) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING",
        [a.id, a.campaignId, ids.get(a.contributorId), a.pitch, a.status],
      );
    }
    for (const w of fixture.collaborations) {
      await tx.query(
        "INSERT INTO collaborations(id,application_id,agreed_terms,status) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING",
        [w.id, w.applicationId, w.agreedTerms, w.status],
      );
    }
  });
  console.log(
    "Demo ready. Participant: creator-1@example.test. Outsider: tester-2@example.test.",
  );
} finally {
  await getPool().end();
}
