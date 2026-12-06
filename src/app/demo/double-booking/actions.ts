"use server";

import {
  raceLabAvailable,
  raceSettings,
  runDoubleBookingRace,
  type DoubleBookingRace,
} from "@/features/recruitment/demo/double-booking";

export type RaceLabState =
  | { ok: true; race: DoubleBookingRace }
  | { ok: false; message: string }
  | null;

/** Run both lanes of the double-booking race in a temporary sandbox on a local database. */
export async function runRaceAction(
  _previous: RaceLabState,
  form: FormData,
): Promise<RaceLabState> {
  if (!raceLabAvailable())
    return {
      ok: false,
      message: "The lab only runs against a local development database.",
    };
  const settings = raceSettings.safeParse({
    contenders: form.get("contenders"),
    holdMs: form.get("holdMs"),
  });
  if (!settings.success)
    return {
      ok: false,
      message: "Choose 2 to 6 requests and a hold time up to 2000 ms.",
    };
  try {
    return { ok: true, race: await runDoubleBookingRace(settings.data) };
  } catch (error) {
    console.error("Double-booking lab failed.", {
      name: error instanceof Error ? error.name : undefined,
    });
    return {
      ok: false,
      message: "The race could not run. Check the database and try again.",
    };
  }
}
