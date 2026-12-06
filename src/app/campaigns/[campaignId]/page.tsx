import type { ReactNode } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ActionLink } from "@/components/ui/action";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { getPayPlan } from "@/features/payments/plans";
import { getCampaignDetail } from "@/features/recruitment/queries";
import { getActor } from "@/platform/auth/server";
import { accentProps } from "@/shared/accent";
import { formatQuote } from "@/shared/currency";
import { CampaignType } from "../../_components/campaign-type";
import { AppIcon } from "../../_components/home/app-icon";
import { BackLink, PageHeading } from "../../_components/page-heading";
import { PayBreakdown } from "../../_components/payments/pay-summary";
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

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <dt className="text-[0.84rem] text-muted-foreground">{label}</dt>
      <dd className="mt-1.5 whitespace-pre-wrap">{children}</dd>
    </div>
  );
}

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
  const pay = await getPayPlan(campaign.id);
  const unit = campaign.type === "beta" ? "tester" : "creator";

  const { application, availability } = campaign;
  const available = availability === "available";
  return (
    <div {...accentProps(campaign.productId)}>
      <BackLink href="/campaigns">Campaigns</BackLink>
      <PageHeading
        title={
          <span className="inline-flex items-center gap-3">
            <AppIcon
              name={campaign.product}
              seed={campaign.productId}
              className="size-11 text-base"
            />
            {campaign.product}
          </span>
        }
      >
        <CampaignType type={campaign.type} />
        <CampaignStatusBadge status={campaign.status} />
      </PageHeading>
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-4">
          <Card aria-labelledby="campaign-brief">
            <CardTitle id="campaign-brief">Campaign brief</CardTitle>
            <CardContent className="whitespace-pre-wrap wrap-anywhere">
              {campaign.brief}
            </CardContent>
          </Card>
          <Card aria-labelledby="campaign-product">
            <CardTitle id="campaign-product">About the product</CardTitle>
            <CardContent className="whitespace-pre-wrap wrap-anywhere">
              {campaign.productDescription}
            </CardContent>
          </Card>
          <Card aria-labelledby="campaign-application">
            <CardTitle id="campaign-application">
              {application ? "Your application" : "Apply to this campaign"}
            </CardTitle>
            {(!application || !available) && (
              <p className="mt-3 text-muted-foreground">
                {availabilityLabels[availability]}
              </p>
            )}
            {application && (
              <div className="mt-3 grid gap-2">
                <ApplicationStatusBadge status={application.status} />
                <p className="whitespace-pre-wrap wrap-anywhere">
                  {application.pitch}
                </p>
                {application.quote && (
                  <p>Quote: {formatQuote(application.quote)}</p>
                )}
                {application.collaborationId && (
                  <ActionLink
                    variant="inline"
                    className="min-h-11 w-fit"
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
                acceptsQuotes={!pay}
              />
            )}
          </Card>
        </div>
        <Card aria-labelledby="campaign-details">
          <CardTitle id="campaign-details">Campaign details</CardTitle>
          <dl className="mt-4 divide-y wrap-anywhere">
            <Detail label="Platform">{campaign.platform}</Detail>
            <Detail label="Category">{campaign.category}</Detail>
            <Detail label="Application deadline">
              <Deadline value={campaign.deadline} />
            </Detail>
            <Detail label="Remaining slots">
              {campaign.remainingSlots} of {campaign.capacity}
            </Detail>
            <Detail label={`Pay per ${unit}`}>
              {pay ? (
                <PayBreakdown
                  lines={pay.lines}
                  currency={pay.currency}
                  totalLabel={`Each accepted ${unit} earns`}
                  className="mt-1 whitespace-normal"
                />
              ) : (
                "Set by your quote"
              )}
            </Detail>
            <Detail label="Compensation">
              {campaign.compensationTerms ?? "No terms listed"}
            </Detail>
          </dl>
        </Card>
      </div>
    </div>
  );
}
