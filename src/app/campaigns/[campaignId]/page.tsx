import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ActionLink } from "@/components/ui/action";
import { getCampaignDetail } from "@/features/recruitment/queries";
import { getActor } from "@/platform/auth/server";
import { formatQuote } from "@/shared/currency";
import { CampaignType } from "../../_components/campaign-type";
import { ApplicationForm } from "../../_components/recruitment/application-forms";
import { Deadline } from "../../_components/recruitment/deadline";
import {
  campaignPath,
  collaborationPath,
  signInPath,
} from "../../_components/recruitment/links";
import {
  ApplicationStatusBadge,
  CampaignStatusBadge,
} from "../../_components/recruitment/status";

const availabilityLabels = {
  available: "Applications open",
  closed: "Campaign closed",
  expired: "The application deadline has passed.",
  full: "Campaign full",
} as const;

export default async function CampaignPage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const [{ campaignId }, requestHeaders] = await Promise.all([
    params,
    headers(),
  ]);
  const actor = await getActor(requestHeaders);
  const campaign = await getCampaignDetail(campaignId, actor);
  if (!campaign) notFound();

  const { application, availability } = campaign;
  const available = availability === "available";
  return (
    <>
      <ActionLink
        variant="inline"
        className="back-link"
        href="/campaigns"
        arrow="left"
      >
        Campaigns
      </ActionLink>
      <div className="page-heading detail-heading">
        <h1 className="[overflow-wrap:anywhere]">{campaign.product}</h1>
        <CampaignType type={campaign.type} />
        <CampaignStatusBadge status={campaign.status} />
      </div>
      <div className="detail-grid">
        <div className="grid min-w-0 gap-4">
          <section
            className="panel detail-panel"
            aria-labelledby="campaign-brief"
          >
            <h2 id="campaign-brief">Campaign brief</h2>
            <p className="brief-copy">{campaign.brief}</p>
          </section>
          <section
            className="panel detail-panel"
            aria-labelledby="campaign-product"
          >
            <h2 id="campaign-product">About the product</h2>
            <p className="brief-copy">{campaign.productDescription}</p>
          </section>
          <section
            className="panel detail-panel min-w-0"
            aria-labelledby="campaign-application"
          >
            <h2 id="campaign-application">
              {application ? "Your application" : "Apply to this campaign"}
            </h2>
            {(!application || !available) && (
              <p className="mt-3 text-muted-foreground">
                {availabilityLabels[availability]}
              </p>
            )}
            {application && (
              <div className="mt-3 grid gap-2">
                <ApplicationStatusBadge status={application.status} />
                <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {application.pitch}
                </p>
                {application.quote && (
                  <p>Quote: {formatQuote(application.quote)}</p>
                )}
                {application.collaborationId && (
                  <ActionLink
                    variant="inline"
                    className="w-fit"
                    href={collaborationPath(application.collaborationId)}
                    arrow="right"
                  >
                    Open collaboration
                  </ActionLink>
                )}
              </div>
            )}
            {!actor && available && (
              <ActionLink
                className="mt-4"
                href={signInPath(campaignPath(campaign.id))}
              >
                Sign in to apply
              </ActionLink>
            )}
            {actor?.role === "builder" && available && (
              <p className="mt-2 text-muted-foreground">
                Contributors can apply to this campaign.
              </p>
            )}
            {actor?.role === "contributor" && (
              <ApplicationForm
                key={campaign.id}
                campaignId={campaign.id}
                enabled={available && !application}
              />
            )}
          </section>
        </div>
        <section
          className="panel detail-panel min-w-0"
          aria-labelledby="campaign-details"
        >
          <h2 id="campaign-details">Campaign details</h2>
          <dl className="[overflow-wrap:anywhere]">
            <div>
              <dt>Platform</dt>
              <dd>{campaign.platform}</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd>{campaign.category}</dd>
            </div>
            <div>
              <dt>Application deadline</dt>
              <dd>
                <Deadline value={campaign.deadline} />
              </dd>
            </div>
            <div>
              <dt>Remaining slots</dt>
              <dd>
                {campaign.remainingSlots} of {campaign.capacity}
              </dd>
            </div>
            <div>
              <dt>Compensation</dt>
              <dd className="whitespace-pre-wrap">
                {campaign.compensationTerms ?? "No terms listed"}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </>
  );
}
