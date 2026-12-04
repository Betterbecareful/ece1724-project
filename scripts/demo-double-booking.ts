import { getPool } from "../src/db/pool";
import { formatMoney } from "../src/shared/currency";
import {
  raceSettings,
  runDoubleBookingRace,
  type RaceLane,
} from "../src/features/recruitment/demo/double-booking";

// Usage: npm run demo:race -- [simultaneous accepts, 2-6] [hold in ms, 0-2000]
const settings = raceSettings.parse({
  contenders: process.argv[2] ?? 3,
  holdMs: process.argv[3] ?? 400,
});

function print(title: string, lane: RaceLane) {
  console.log("\n" + title);
  for (const attempt of lane.attempts) {
    const detail =
      attempt.outcome === "accepted"
        ? `passed the capacity check at ${attempt.writingMs} ms`
        : "found no slot left";
    console.log(
      `  ${attempt.applicant.padEnd(12)} ${attempt.outcome.padEnd(14)} ` +
        `${attempt.startedMs}–${attempt.finishedMs} ms, ${detail}`,
    );
  }
  const verdict =
    lane.accepted > lane.capacity ? "DOUBLE BOOKED" : "no double booking";
  const money = (amount: number) => formatMoney(amount, lane.currency);
  console.log(
    `  PostgreSQL: ${lane.accepted} accepted, ${lane.collaborations} ` +
      `workspaces, ${lane.capacity} slot → ${verdict}`,
  );
  console.log(
    `  Pay reserved: ${money(lane.committedMinor)} of a ${money(lane.budgetMinor)} budget` +
      (lane.committedMinor > lane.budgetMinor
        ? `, overspent by ${money(lane.committedMinor - lane.budgetMinor)}`
        : ""),
  );
}

try {
  console.log(
    `Racing ${settings.contenders} simultaneous accepts for one UGC slot. ` +
      `Each request keeps its transaction open ${settings.holdMs} ms after the capacity check.`,
  );
  const race = await runDoubleBookingRace(settings);
  print("With the campaign row lock (decideApplication)", race.locked);
  print("Without the lock (same check-then-write, no FOR UPDATE)", race.unlocked);
  console.log("\nTemporary lab rows were removed.");
} finally {
  await getPool().end();
}
