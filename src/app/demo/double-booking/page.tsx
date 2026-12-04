import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ActionLink } from "@/components/ui/action";
import { Card, CardTitle } from "@/components/ui/card";
import { raceLabAvailable } from "@/features/recruitment/demo/double-booking";
import { CampaignType } from "../../_components/campaign-type";
import { Listing } from "../../_components/listing";
import { PageHeading } from "../../_components/page-heading";
import { managedCampaignPath } from "../../_components/recruitment/links";
import { RaceLab } from "./race-lab";

export const metadata: Metadata = { title: "Double-booking lab · LaunchBridge" };

/** Seeded campaigns where more applicants are pending than slots remain. */
const examples = [
  {
    id: "ugc-1",
    product: "Notebook",
    type: "ugc",
    owner: "builder-1",
    slots: "1 slot",
    applicants: "Alex and Sam",
  },
  {
    id: "beta-3",
    product: "Receipt Relay",
    type: "beta",
    owner: "builder-1",
    slots: "Last 1 of 3 slots",
    applicants: "Alex, Sam, and Morgan",
  },
  {
    id: "ugc-2",
    product: "Palette Bench",
    type: "ugc",
    owner: "builder-2",
    slots: "1 slot",
    applicants: "Alex, Jordan, and Priya",
  },
  {
    id: "beta-4",
    product: "Trail Cache",
    type: "beta",
    owner: "builder-2",
    slots: "Already full",
    applicants: "Alex, still pending",
  },
] as const;

export default async function DoubleBookingLabPage() {
  await connection();
  if (!raceLabAvailable()) notFound();

  return (
    <>
      <PageHeading
        title="Double-booking lab"
        description="Fire simultaneous accepts at the final slot of a paid campaign and compare LaunchBridge's locked transaction with the same code without the lock. Every acceptance reserves the creator's pay, so a double booking also overspends the budget. Each run uses temporary records and deletes them afterwards."
      />
      <RaceLab />

      <section className="mt-10" aria-labelledby="seeded-races">
        <h2 id="seeded-races" className="mb-1 text-lg">
          Try it in the app
        </h2>
        <p className="mb-4 text-muted-foreground">
          The seed leaves these campaigns with more pending applicants than
          slots. Sign in as the owner with your local demo password.
        </p>
        <Listing>
          {examples.map((example) => (
            <li
              key={example.id}
              className="flex flex-wrap items-center justify-between gap-3 p-5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <CampaignType type={example.type} />
                  <span className="text-sm text-muted-foreground">
                    {example.slots} · {example.applicants}
                  </span>
                </div>
                <h3 className="mt-1 text-lg">{example.product}</h3>
                <p className="text-sm text-muted-foreground">
                  Owner: {example.owner}@example.test
                </p>
              </div>
              <ActionLink
                variant="outline"
                href={managedCampaignPath(example.id)}
                arrow="right"
              >
                Open applicants
              </ActionLink>
            </li>
          ))}
        </Listing>
        <Card className="mt-4" aria-labelledby="two-tab-check">
          <CardTitle id="two-tab-check" className="text-lg">
            Two-tab check
          </CardTitle>
          <ol className="mt-3 grid list-decimal gap-1.5 pl-5">
            <li>Open one of the campaigns above in two browser tabs.</li>
            <li>In the first tab, accept one applicant for the last slot.</li>
            <li>
              In the second tab, which still shows Accept, accept a different
              applicant.
            </li>
            <li>
              The second tab reports that the campaign has no remaining slots,
              and its applicant stays pending.
            </li>
          </ol>
        </Card>
      </section>
    </>
  );
}
