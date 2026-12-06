import { headers } from "next/headers";
import { ActionLink } from "@/components/ui/action";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { getActor } from "@/platform/auth/server";
import { accentProps } from "@/shared/accent";
import { formatQuote } from "@/shared/currency";
import {
  getCollaboration,
  type CollaborationDetail,
} from "@/features/delivery/queries";
import { canSubmit } from "@/features/delivery/workflow";
import { getCollaborationPayout } from "@/features/payments/queries";
import { CampaignType } from "../../_components/campaign-type";
import { AppIcon } from "../../_components/home/app-icon";
import { WorkspaceStatus } from "../../_components/workspace-status";
import { LiveUpdates } from "../../_components/live-updates";
import { MarkPaidForm } from "../../_components/payments/pay-forms";
import {
  PayBreakdown,
  PayoutStatusBadge,
} from "../../_components/payments/pay-summary";
import { ReviewForm, SubmitWorkForm } from "./delivery-forms";
import { SubmissionHistory } from "./submission-history";

export default async function Collaboration({
  params,
}: {
  params: Promise<{ collaborationId: string }>;
}) {
  const actor = await getActor(await headers());
  if (!actor) redirect("/sign-in");
  const work = await getCollaboration(actor, (await params).collaborationId);
  if (!work) notFound();
  const payout = await getCollaborationPayout(actor, work.id);

  return (
    <div {...accentProps(work.productId)}>
      <ActionLink
        variant="inline"
        className="back-link"
        href="/workspace"
        arrow="left"
      >
        Workspace
      </ActionLink>
      <div className="page-heading detail-heading">
        <h1 className="inline-flex items-center gap-3">
          <AppIcon
            name={work.product}
            seed={work.productId}
            className="size-11 text-base"
          />
          {work.product}
        </h1>
        <WorkspaceStatus status={work.status} />
      </div>
      <LiveUpdates collaborationId={work.id} />
      <div className="detail-grid">
        <div className="grid gap-4">
          <Card aria-labelledby="brief-title">
            <CardTitle id="brief-title">
              <Icon name="document" /> Agreed brief
            </CardTitle>
            <CardContent className="whitespace-pre-wrap [overflow-wrap:anywhere]">
              {work.brief}
            </CardContent>
          </Card>
          <Card aria-labelledby="action-title">
            <NextStep work={work} />
          </Card>
          {payout && (
            <Card aria-labelledby="payment-title">
              <CardTitle id="payment-title" className="flex-wrap">
                <Icon name="document" /> Payment
                <PayoutStatusBadge status={payout.status} />
              </CardTitle>
              <PayBreakdown
                lines={payout.lines}
                currency={payout.currency}
                totalLabel={
                  work.viewerSide === "contributor"
                    ? "You earn"
                    : `${work.contributor.name} earns`
                }
                className="mt-4 max-w-md"
              />
              <p className="mt-3 text-sm text-muted-foreground">
                {payout.status === "reserved"
                  ? "Reserved when the application was accepted. It becomes due when the work is approved."
                  : payout.status === "due"
                    ? "The work is approved. The builder pays outside LaunchBridge, then records the payment here."
                    : `Paid${payout.paidReference ? ` · ${payout.paidReference}` : ""}.`}
              </p>
              {work.viewerSide === "builder" && payout.status === "due" && (
                <div className="mt-4">
                  <MarkPaidForm
                    payoutId={payout.id}
                    collaborationId={work.id}
                  />
                </div>
              )}
            </Card>
          )}
          <Card aria-labelledby="history-title">
            <CardTitle id="history-title">Version history</CardTitle>
            <SubmissionHistory submissions={work.submissions} />
          </Card>
        </div>
        <section className="panel detail-panel" aria-labelledby="details-title">
          <h2 id="details-title">Details</h2>
          <dl>
            <div>
              <dt>Campaign type</dt>
              <dd>
                <CampaignType type={work.type} />
              </dd>
            </div>
            <div>
              <dt>Builder</dt>
              <dd>{work.builder.name}</dd>
            </div>
            <div>
              <dt>Contributor</dt>
              <dd>{work.contributor.name}</dd>
            </div>
            {work.compensationTerms && (
              <div>
                <dt>Compensation</dt>
                <dd>{work.compensationTerms}</dd>
              </div>
            )}
            {work.acceptedQuote && (
              <div>
                <dt>Accepted quote</dt>
                <dd>{formatQuote(work.acceptedQuote)}</dd>
              </div>
            )}
            <div>
              <dt>Access</dt>
              <dd>
                <Icon name="lock" size={16} /> Participants only
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}

/**
 * @param props - The collaboration as seen by the signed-in participant.
 * @returns The one action available to this viewer at the current stage, or a waiting message.
 */
function NextStep({ work }: { work: CollaborationDetail }) {
  const latest = work.submissions.at(-1);
  const latestVersion = latest?.version ?? 0;
  const contributor = work.viewerSide === "contributor";

  if (work.status === "approved")
    return (
      <>
        <CardTitle id="action-title">Approved</CardTitle>
        <p className="mt-2.5 text-muted-foreground">
          Version {latestVersion} was approved. This collaboration is complete.
        </p>
      </>
    );
  if (contributor && canSubmit(work.status))
    return (
      <>
        <CardTitle id="action-title">
          {latest ? "Submit a revision" : "Submit your work"}
        </CardTitle>
        {latest?.review?.feedback && (
          <p className="mt-2.5 text-muted-foreground">
            The builder asked for changes on version {latestVersion}. Their
            feedback is in the version history below.
          </p>
        )}
        <SubmitWorkForm
          collaborationId={work.id}
          type={work.type}
          latestVersion={latestVersion}
        />
      </>
    );
  if (!contributor && work.status === "in_review" && latest)
    return (
      <>
        <CardTitle id="action-title">Review version {latest.version}</CardTitle>
        <ReviewForm submissionId={latest.id} version={latest.version} />
      </>
    );
  return (
    <>
      <CardTitle id="action-title">Next step</CardTitle>
      <p className="mt-2.5 text-muted-foreground">
        {contributor
          ? `Version ${latestVersion} is with ${work.builder.name} for review.`
          : `Waiting for ${work.contributor.name} to submit ${
              latest ? "a revision" : "the first version"
            }.`}
      </p>
    </>
  );
}
