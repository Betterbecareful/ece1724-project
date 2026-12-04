import assert from "node:assert/strict";
import { after, describe, test } from "node:test";
import { getPool } from "../src/db/pool";
import { runDoubleBookingRace } from "../src/features/recruitment/demo/double-booking";

describe(
  "double-booking lab against PostgreSQL",
  { skip: !process.env.DATABASE_URL },
  () => {
    after(async () => {
      await getPool().end();
    });

    test("the row lock admits one of three simultaneous accepts, the unlocked copy admits all three and triples the reserved pay, and the sandbox is removed", async () => {
      const race = await runDoubleBookingRace({ contenders: 3, holdMs: 150 });

      assert.deepEqual(
        race.locked.attempts.map((attempt) => attempt.outcome).sort(),
        ["CAMPAIGN_FULL", "CAMPAIGN_FULL", "accepted"],
      );
      assert.equal(race.locked.accepted, 1);
      assert.equal(race.locked.collaborations, 1);
      const winner = race.locked.attempts.find(
        (attempt) => attempt.outcome === "accepted",
      )!;
      for (const loser of race.locked.attempts.filter((a) => a !== winner))
        assert.ok(
          loser.finishedMs >= winner.writingMs! + race.holdMs - 1,
          "A refused request waits until the winner stops holding the lock.",
        );

      assert.ok(
        race.unlocked.attempts.every(
          (attempt) => attempt.outcome === "accepted",
        ),
      );
      assert.equal(race.unlocked.accepted, 3);
      assert.equal(race.unlocked.collaborations, 3);
      assert.equal(race.locked.committedMinor, race.locked.budgetMinor);
      assert.equal(race.unlocked.committedMinor, 3 * race.unlocked.budgetMinor);

      const {
        rows: [left],
      } = await getPool().query<{ users: number; products: number }>(
        `SELECT (SELECT count(*)::int FROM "user" WHERE id LIKE $1) AS users,
                (SELECT count(*)::int FROM products WHERE builder_id LIKE $1) AS products`,
        [race.sandbox + "-%"],
      );
      assert.deepEqual(left, { users: 0, products: 0 });
    });
  },
);
