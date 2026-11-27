import { notFound } from "next/navigation";
import { ActionLink } from "@/components/ui/action";
import { listCampaignApplications } from "@/features/recruitment/applications/queries";
import {
  getManagedCampaign,
  listMyProducts,
} from "@/features/recruitment/campaigns/queries";
import { formatQuote } from "@/shared/currency";
import { CampaignType } from "../../../_components/campaign-type";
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
  const [campaign, products, applicants] = await Promise.all([
    getManagedCampaign(actor, campaignId),
    listMyProducts(actor),
    listCampaignApplications(actor, campaignId),
  ]);
  if (!campaign || !applicants) notFound();

  return (
    <>
      <ActionLink
        variant="inline"
        className="back-link"
        href="/builder"
        arrow="left"
      >
        Dashboard
      </ActionLink>
      <div className="page-heading detail-heading">
        <h1 className="[overflow-wrap:anywhere]">{campaign.product}</h1>
        <CampaignType type={campaign.type} />
        <CampaignStatusBadge status={campaign.status} />
      </div>
      <div className="detail-grid">
        <section
          className="panel detail-panel min-w-0"
          aria-labelledby="campaign-editor"
        >
          <h2 id="campaign-editor">Campaign editor</h2>
          <CampaignEditor
            key={campaign.id}
            campaign={campaign}
            products={products}
          />
        </section>
        <section
          className="panel detail-panel min-w-0"
          aria-labelledby="campaign-publication"
        >
          <h2 id="campaign-publication">Publication</h2>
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
                className="w-fit"
                href={campaignPath(campaign.id)}
                arrow="right"
              >
                View public campaign
              </ActionLink>
            )}
          </div>
        </section>
      </div>
      <section
        className="mt-8"
        id="applicants"
        aria-labelledby="applicant-title"
      >
        <h2 id="applicant-title" className="mb-3 text-lg">
          Applicants
        </h2>
        {applicants.length ? (
          <ul className="listing">
            {applicants.map((applicant) => {
              const canReject =
                campaign.status === "open" && applicant.status === "pending";
              return (
                <li key={applicant.id} className="grid gap-3 p-5">
                  <div className="flex min-w-0 flex-wrap items-center gap-3">
                    <h3 className="[overflow-wrap:anywhere]">
                      {applicant.displayName}
                    </h3>
                    <ApplicationStatusBadge status={applicant.status} />
                  </div>
                  {applicant.profile && (
                    <div className="tag-list">
                      {[
                        ...new Set([
                          ...applicant.profile.platforms,
                          ...applicant.profile.interests,
                        ]),
                      ].map((label) => (
                        <span
                          key={label}
                          className="tag [overflow-wrap:anywhere]"
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {applicant.pitch}
                  </p>
                  {applicant.quote && (
                    <p>Quote: {formatQuote(applicant.quote)}</p>
                  )}
                  {applicant.collaborationId && (
                    <ActionLink
                      variant="inline"
                      className="w-fit"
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
          </ul>
        ) : (
          <p className="empty-state">No applications yet.</p>
        )}
      </section>
    </>
  );
}
