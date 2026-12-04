import { notFound } from "next/navigation";
import { Banknote } from "lucide-react";
import { ActionLink } from "@/components/ui/action";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { listCampaignApplications } from "@/features/recruitment/applications/queries";
import {
  getManagedCampaign,
  listMyProducts,
} from "@/features/recruitment/campaigns/queries";
import { getCampaignPayments } from "@/features/payments/queries";
import { accentProps } from "@/shared/accent";
import { formatQuote } from "@/shared/currency";
import { CampaignType } from "../../../_components/campaign-type";
import { EmptyState } from "../../../_components/empty-state";
import { AppIcon } from "../../../_components/home/app-icon";
import { Listing } from "../../../_components/listing";
import { PayPlanForm } from "../../../_components/payments/pay-forms";
import { BudgetTable } from "../../../_components/payments/pay-summary";
import { PayoutList } from "../../../_components/payments/payout-list";
import { BackLink, PageHeading } from "../../../_components/page-heading";
import { requireRecruitmentRole } from "../../../_components/recruitment/actor";
import { DecisionForm } from "../../../_components/recruitment/application-forms";
import {
  CampaignEditor,
  CampaignStatusForm,
} from "../../../_components/recruitment/editor-forms";
import {
  campaignPath,
  collaborationPath,
  managedCampaignPath,
} from "../../../_components/recruitment/links";
import {
  ApplicationStatusBadge,
  CampaignStatusBadge,
} from "../../../_components/recruitment/status";

export default async function ManageCampaignPage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  const actor = await requireRecruitmentRole(
    "builder",
    managedCampaignPath(campaignId),
  );
  const [campaign, products, applicants, payments] = await Promise.all([
    getManagedCampaign(actor, campaignId),
    listMyProducts(actor),
    listCampaignApplications(actor, campaignId),
    getCampaignPayments(actor, campaignId),
  ]);
  if (!campaign || !applicants || !payments) notFound();
  const unit = campaign.type === "beta" ? "tester" : "creator";

  return (
    <div {...accentProps(campaign.productId)}>
      <BackLink href="/builder">Dashboard</BackLink>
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
        <Card aria-labelledby="campaign-editor">
          <CardTitle id="campaign-editor">Campaign editor</CardTitle>
          <CampaignEditor
            key={campaign.id}
            campaign={campaign}
            products={products}
          />
        </Card>
        <Card aria-labelledby="campaign-publication">
          <CardTitle id="campaign-publication">Publication</CardTitle>
          <div className="mt-3 grid gap-3">
            <p>
              {campaign.remainingSlots} of {campaign.capacity} slots remaining
            </p>
            <CampaignStatusForm
              campaignId={campaign.id}
              status={campaign.status}
            />
            {campaign.status !== "draft" && (
              <ActionLink
                variant="inline"
                className="min-h-11 w-fit"
                href={campaignPath(campaign.id)}
                arrow="right"
              >
                View public campaign
              </ActionLink>
            )}
          </div>
        </Card>
      </div>
      <Card className="mt-4" aria-labelledby="campaign-pay">
        <CardTitle id="campaign-pay">
          <Banknote aria-hidden="true" className="size-5" />
          Pay and budget
        </CardTitle>
        <div className="mt-3 max-w-2xl">
          {payments.budget ? (
            <BudgetTable budget={payments.budget} unit={unit} />
          ) : (
            <p className="text-muted-foreground">
              No fixed pay. Applicants can send a quote, and an accepted quote
              becomes that contributor&apos;s pay.
            </p>
          )}
          {payments.editable ? (
            <PayPlanForm
              key={campaign.id}
              campaignId={campaign.id}
              plan={payments.plan}
              slots={campaign.capacity}
              unit={unit}
            />
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              {campaign.status === "closed"
                ? "This campaign is closed, so its pay can no longer change."
                : "Pay is fixed now that a contributor has been accepted."}
            </p>
          )}
        </div>
      </Card>
      {payments.payouts.length > 0 && (
        <section className="mt-8" aria-labelledby="campaign-payouts">
          <h2 id="campaign-payouts" className="mb-3 text-lg">
            Contributor payments
          </h2>
          <PayoutList
            payouts={payments.payouts}
            viewer="builder"
            empty="No contributor payments yet."
          />
        </section>
      )}
      <section
        className="mt-8 scroll-mt-20"
        id="applicants"
        aria-labelledby="applicant-title"
      >
        <h2 id="applicant-title" className="mb-3 text-lg">
          Applicants
        </h2>
        {applicants.length ? (
          <Listing>
            {applicants.map((applicant) => {
              const canReject =
                campaign.status === "open" && applicant.status === "pending";
              return (
                <li key={applicant.id} className="grid gap-3 p-5">
                  <div className="flex min-w-0 flex-wrap items-center gap-3">
                    <h3 className="wrap-anywhere">{applicant.displayName}</h3>
                    <ApplicationStatusBadge status={applicant.status} />
                  </div>
                  {applicant.profile && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        ...new Set([
                          ...applicant.profile.platforms,
                          ...applicant.profile.interests,
                        ]),
                      ].map((label) => (
                        <Badge
                          key={label}
                          variant="neutral"
                          className="wrap-anywhere"
                        >
                          {label}
                        </Badge>
                      ))}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap wrap-anywhere">
                    {applicant.pitch}
                  </p>
                  {applicant.quote && (
                    <p>Quote: {formatQuote(applicant.quote)}</p>
                  )}
                  {applicant.profile && (
                    <ActionLink
                      variant="inline"
                      className="min-h-11 w-fit"
                      href={`/contributors/${applicant.profile.id}`}
                      arrow="right"
                    >
                      View portfolio
                    </ActionLink>
                  )}
                  {applicant.collaborationId && (
                    <ActionLink
                      variant="inline"
                      className="min-h-11 w-fit"
                      href={collaborationPath(applicant.collaborationId)}
                      arrow="right"
                    >
                      Open collaboration
                    </ActionLink>
                  )}
                  <DecisionForm
                    applicationId={applicant.id}
                    campaignId={campaign.id}
                    canAccept={canReject && campaign.remainingSlots > 0}
                    canReject={canReject}
                  />
                </li>
              );
            })}
          </Listing>
        ) : (
          <EmptyState title="No applications yet." />
        )}
      </section>
    </div>
  );
}
