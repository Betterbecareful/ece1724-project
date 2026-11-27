import { notFound } from "next/navigation";
import { ActionLink } from "@/components/ui/action";
import { listDeliveryTasks, listWorkspaces } from "@/features/delivery/queries";
import { getBuilderDashboard } from "@/features/recruitment/dashboard";
import { CampaignType } from "../_components/campaign-type";
import { requireRecruitmentRole } from "../_components/recruitment/actor";
import { DashboardDelivery } from "../_components/recruitment/dashboard-delivery";
import { managedCampaignPath } from "../_components/recruitment/links";
import { CampaignStatusBadge } from "../_components/recruitment/status";

export default async function BuilderDashboardPage() {
  const actor = await requireRecruitmentRole("builder", "/builder");
  const [dashboard, workspaces, tasks] = await Promise.all([
    getBuilderDashboard(actor),
    listWorkspaces(actor),
    listDeliveryTasks(actor),
  ]);
  if (!dashboard) notFound();

  return (
    <>
      <div className="page-heading detail-heading">
        <h1>Builder dashboard</h1>
        <div className="flex flex-wrap gap-2">
          <ActionLink variant="outline" href="/builder/products">
            Manage products
          </ActionLink>
          <ActionLink href="/builder/campaigns/new">New campaign</ActionLink>
        </div>
      </div>
      <DashboardDelivery workspaces={workspaces} tasks={tasks} />
      <section className="mb-8" aria-labelledby="dashboard-campaigns">
        <h2 id="dashboard-campaigns" className="mb-3 text-lg">
          Your campaigns
        </h2>
        {dashboard.campaigns.length ? (
          <ul className="listing">
            {dashboard.campaigns.map((campaign) => (
              <li
                key={campaign.id}
                className="listing-row flex-wrap justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CampaignType type={campaign.type} />
                    <CampaignStatusBadge status={campaign.status} />
                  </div>
                  <h3 className="mt-2 text-lg [overflow-wrap:anywhere]">
                    <ActionLink
                      variant="inline"
                      href={managedCampaignPath(campaign.id)}
                      arrow="right"
                    >
                      {campaign.product}
                    </ActionLink>
                  </h3>
                  <p className="listing-copy">
                    {campaign.remainingSlots} of {campaign.capacity} slots
                    remaining
                  </p>
                </div>
                <ActionLink
                  variant="outline"
                  href={managedCampaignPath(campaign.id) + "#applicants"}
                >
                  {campaign.pendingCount} pending{" "}
                  {campaign.pendingCount === 1 ? "application" : "applications"}
                </ActionLink>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">You have no campaigns yet.</p>
        )}
      </section>
      <section aria-labelledby="dashboard-products">
        <h2 id="dashboard-products" className="mb-3 text-lg">
          Your products
        </h2>
        {dashboard.products.length ? (
          <ul className="listing">
            {dashboard.products.map((product) => (
              <li key={product.id} className="listing-row">
                <div className="min-w-0">
                  <h3 className="[overflow-wrap:anywhere]">{product.name}</h3>
                  <p className="listing-copy">{product.description}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">You have no products yet.</p>
        )}
      </section>
    </>
  );
}
