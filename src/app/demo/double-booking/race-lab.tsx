"use client";

import { useActionState } from "react";
import { CircleAlert, LockKeyhole, LockKeyholeOpen, Play } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import type {
  RaceAttempt,
  RaceLane,
} from "@/features/recruitment/demo/double-booking";
import { cn } from "@/shared/classnames";
import { formatMoney } from "@/shared/currency";
import { runRaceAction } from "./actions";

const contenderOptions = [2, 3, 4, 5, 6];
const holdOptions = [0, 200, 400, 800, 1500];

/**
 * @returns The race form and, after a run, both lanes on one time scale with the counts PostgreSQL reported.
 */
export function RaceLab() {
  const [state, action, pending] = useActionState(runRaceAction, null);
  const race = state?.ok ? state.race : null;
  const scale = race
    ? Math.max(
        1,
        ...[...race.locked.attempts, ...race.unlocked.attempts].map(
          (attempt) => attempt.finishedMs,
        ),
      )
    : 1;

  return (
    <>
      <form
        action={action}
        aria-busy={pending}
        aria-label="Race settings"
        className="grid items-end gap-3.5 rounded-panel border bg-card p-4 shadow-panel min-[481px]:grid-cols-2 md:grid-cols-[repeat(2,minmax(0,1fr))_auto]"
      >
        <Field>
          <FieldLabel htmlFor="race-contenders">
            Simultaneous accepts for the last slot
          </FieldLabel>
          <NativeSelect id="race-contenders" name="contenders" defaultValue="3">
            {contenderOptions.map((count) => (
              <NativeSelectOption key={count} value={count}>
                {count} requests
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="race-hold">
            Time each request spends writing
          </FieldLabel>
          <NativeSelect id="race-hold" name="holdMs" defaultValue="400">
            {holdOptions.map((ms) => (
              <NativeSelectOption key={ms} value={ms}>
                {ms === 0 ? "0 ms (no added delay)" : `${ms} ms`}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Button
          type="submit"
          disabled={pending}
          className="min-[481px]:max-md:col-span-full"
        >
          <Play aria-hidden="true" />
          {pending ? "Racing…" : "Run the race"}
        </Button>
      </form>

      <div role="status" aria-live="polite" className="mt-6 grid gap-4">
        {state && !state.ok && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertDescription className="font-medium">
              {state.message}
            </AlertDescription>
          </Alert>
        )}
        {race && (
          <>
            <p className="text-muted-foreground">
              {race.contenders} requests accepted different applicants for the
              same final UGC slot at the same moment. Each kept its transaction
              open {race.holdMs} ms after its capacity check.
            </p>
            <div className="grid items-start gap-4 md:grid-cols-2">
              <LaneCard
                title="With the campaign row lock"
                detail="decideApplication takes SELECT … FOR UPDATE on the campaign before counting slots."
                locked
                lane={race.locked}
                scale={scale}
              />
              <LaneCard
                title="Without the lock"
                detail="The same check-then-write with FOR UPDATE removed, kept only for this lab."
                locked={false}
                lane={race.unlocked}
                scale={scale}
              />
            </div>
            <Legend />
          </>
        )}
      </div>
    </>
  );
}

function LaneCard({
  title,
  detail,
  locked,
  lane,
  scale,
}: {
  title: string;
  detail: string;
  locked: boolean;
  lane: RaceLane;
  scale: number;
}) {
  const doubleBooked = lane.accepted > lane.capacity;
  const Icon = locked ? LockKeyhole : LockKeyholeOpen;
  const money = (amount: number) => formatMoney(amount, lane.currency);
  const overspent = lane.committedMinor - lane.budgetMinor;
  return (
    <Card aria-label={title}>
      <CardTitle className="text-lg">
        <Icon aria-hidden="true" className="size-5" />
        {title}
      </CardTitle>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <p>
          <span className="text-4xl font-bold tabular-nums">
            {lane.accepted}
          </span>{" "}
          accepted for {lane.capacity} slot
        </p>
        <Badge variant={doubleBooked ? "warning" : "success"}>
          {doubleBooked ? "Double booked" : "No double booking"}
        </Badge>
      </div>
      <p className="mt-2 tabular-nums">
        Pay reserved: <strong>{money(lane.committedMinor)}</strong> of a{" "}
        {money(lane.budgetMinor)} budget
        {overspent > 0 && (
          <span className="font-semibold text-destructive">
            {" "}
            · overspent by {money(overspent)}
          </span>
        )}
      </p>
      <ol className="mt-5 grid gap-3.5">
        {lane.attempts.map((attempt) => (
          <AttemptRow
            key={attempt.applicant}
            attempt={attempt}
            locked={locked}
            scale={scale}
          />
        ))}
      </ol>
      <p className="mt-5 border-t pt-4 text-sm">
        PostgreSQL after the race: {lane.accepted} accepted{" "}
        {lane.accepted === 1 ? "application" : "applications"} and{" "}
        {lane.collaborations} private{" "}
        {lane.collaborations === 1 ? "workspace" : "workspaces"}, with{" "}
        {money(lane.committedMinor)} of creator pay reserved.
      </p>
    </Card>
  );
}

function AttemptRow({
  attempt,
  locked,
  scale,
}: {
  attempt: RaceAttempt;
  locked: boolean;
  scale: number;
}) {
  const accepted = attempt.outcome === "accepted";
  const writeStart = attempt.writingMs ?? attempt.finishedMs;
  const percent = (ms: number) => `${(ms / scale) * 100}%`;
  const summary = accepted
    ? "Accepted, workspace opened"
    : attempt.outcome === "CAMPAIGN_FULL" && locked
      ? "Waited for the lock, then CAMPAIGN_FULL"
      : attempt.outcome;

  return (
    <li>
      <div className="flex flex-wrap justify-between gap-x-3 text-sm">
        <span className="font-semibold">{attempt.applicant}</span>
        <span className={cn(!accepted && "text-destructive")}>
          {summary} · {attempt.finishedMs} ms
        </span>
      </div>
      <div
        aria-hidden="true"
        className="relative mt-1.5 h-3 overflow-hidden rounded-full bg-muted"
      >
        <span
          className="absolute inset-y-0 bg-[var(--control-line)]/45"
          style={{
            left: percent(attempt.startedMs),
            width: percent(writeStart - attempt.startedMs),
          }}
        />
        {accepted && (
          <span
            className="absolute inset-y-0 rounded-full bg-primary"
            style={{
              left: percent(writeStart),
              width: percent(attempt.finishedMs - writeStart),
            }}
          />
        )}
        {!accepted && (
          <span
            className="absolute inset-y-0 w-1.5 -translate-x-full rounded-full bg-destructive"
            style={{ left: percent(attempt.finishedMs) }}
          />
        )}
      </div>
    </li>
  );
}

function Legend() {
  const items = [
    ["bg-[var(--control-line)]/45", "Waiting or checking capacity"],
    ["bg-primary", "Passed the check, writing the acceptance"],
    ["bg-destructive", "Refused"],
  ];
  return (
    <ul
      aria-label="Timeline legend"
      className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground"
    >
      {items.map(([swatch, label]) => (
        <li key={label} className="flex items-center gap-2">
          <span aria-hidden="true" className={cn("size-3 rounded-full", swatch)} />
          {label}
        </li>
      ))}
    </ul>
  );
}
