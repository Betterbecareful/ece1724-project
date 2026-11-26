import { headers } from "next/headers";
import { ActionLink } from "@/components/ui/action";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { getActor } from "@/platform/auth/server";
import {
  getCollaboration,
  type CollaborationDetail,
} from "@/features/delivery/queries";
import { canSubmit } from "@/features/delivery/workflow";
import { CampaignType } from "../../_components/campaign-type";
import { WorkspaceStatus } from "../../_components/workspace-status";
import { LiveUpdates } from "../../_components/live-updates";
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

  return (
    <>
      <ActionLink
        variant="inline"
        className="back-link"
        href="/workspace"
        arrow="left"
      >
        Workspace
      </ActionLink>
      <div className="page-heading detail-heading">
        <h1>{work.product}</h1>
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
                <dd>
                  {new Intl.NumberFormat("en-CA", {
                    style: "currency",
                    currency: work.acceptedQuote.currency,
                  }).format(work.acceptedQuote.amountMinor / 100)}
                </dd>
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
    </>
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
