import { notFound } from "next/navigation";
import { ActionLink } from "@/components/ui/action";
import { listDeliveryTasks, listWorkspaces } from "@/features/delivery/queries";
import { getContributorDashboard } from "@/features/recruitment/dashboard";
import { CampaignType } from "../_components/campaign-type";
import { requireRecruitmentRole } from "../_components/recruitment/actor";
import { DashboardDelivery } from "../_components/recruitment/dashboard-delivery";
import {
  campaignPath,
  collaborationPath,
} from "../_components/recruitment/links";
import { ApplicationStatusBadge } from "../_components/recruitment/status";

export default async function ContributorDashboardPage() {
  const actor = await requireRecruitmentRole("contributor", "/contributor");
  const [dashboard, workspaces, tasks] = await Promise.all([
    getContributorDashboard(actor),
    listWorkspaces(actor),
    listDeliveryTasks(actor),
  ]);
  if (!dashboard) notFound();

  return (
    <>
      <div className="page-heading detail-heading">
        <h1>Contributor dashboard</h1>
        <ActionLink variant="outline" href="/campaigns">
          Browse campaigns
        </ActionLink>
      </div>
      <DashboardDelivery workspaces={workspaces} tasks={tasks} />
      <section aria-labelledby="dashboard-applications">
        <h2 id="dashboard-applications" className="mb-3 text-lg">
          Your applications
        </h2>
        {dashboard.applications.length ? (
          <ul className="listing">
            {dashboard.applications.map((application) => (
              <li
                key={application.id}
                className="listing-row flex-wrap justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CampaignType type={application.type} />
                    <ApplicationStatusBadge status={application.status} />
                  </div>
                  <h3 className="mt-2 text-lg [overflow-wrap:anywhere]">
                    <ActionLink
                      variant="inline"
                      href={campaignPath(application.campaignId)}
                      arrow="right"
                    >
                      {application.product}
                    </ActionLink>
                  </h3>
                </div>
                {application.collaborationId && (
                  <ActionLink
                    variant="outline"
                    href={collaborationPath(application.collaborationId)}
                  >
                    Open collaboration
                  </ActionLink>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">You have no applications yet.</p>
        )}
      </section>
    </>
  );
}
