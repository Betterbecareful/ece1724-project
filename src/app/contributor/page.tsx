import { notFound } from "next/navigation";
import { ActionLink } from "@/components/ui/action";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
} from "@/components/ui/item";
import { listDeliveryTasks, listWorkspaces } from "@/features/delivery/queries";
import { listPayouts } from "@/features/payments/queries";
import { getContributorDashboard } from "@/features/recruitment/dashboard";
import { accentProps } from "@/shared/accent";
import { cn } from "@/shared/classnames";
import { CampaignType } from "../_components/campaign-type";
import { EmptyState } from "../_components/empty-state";
import { Listing, listingRow } from "../_components/listing";
import { PayoutList } from "../_components/payments/payout-list";
import { PageHeading } from "../_components/page-heading";
import { requireRecruitmentRole } from "../_components/recruitment/actor";
import { DashboardDelivery } from "../_components/recruitment/dashboard-delivery";
import {
  campaignPath,
  collaborationPath,
} from "../_components/recruitment/links";
import { ApplicationStatusBadge } from "../_components/recruitment/status";

export default async function ContributorDashboardPage() {
  const actor = await requireRecruitmentRole("contributor", "/contributor");
  const [dashboard, workspaces, tasks, payouts] = await Promise.all([
    getContributorDashboard(actor),
    listWorkspaces(actor),
    listDeliveryTasks(actor),
    listPayouts(actor),
  ]);
  if (!dashboard) notFound();

  return (
    <>
      <PageHeading title="Contributor dashboard">
        <ActionLink variant="outline" href="/campaigns">
          Browse campaigns
        </ActionLink>
      </PageHeading>
      <DashboardDelivery workspaces={workspaces} tasks={tasks} />
      <section className="mb-8" aria-labelledby="dashboard-earnings">
        <h2 id="dashboard-earnings" className="mb-3 text-lg">
          Earnings
        </h2>
        <PayoutList
          payouts={payouts}
          viewer="contributor"
          empty="No earnings yet. When a builder accepts you for paid work, your pay appears here."
        />
      </section>
      <section aria-labelledby="dashboard-applications">
        <h2 id="dashboard-applications" className="mb-3 text-lg">
          Your applications
        </h2>
        {dashboard.applications.length ? (
          <Listing>
            {dashboard.applications.map((application) => (
              <li key={application.id} {...accentProps(application.productId)}>
                <Item className={cn(listingRow, "justify-between gap-5")}>
                  <ItemContent className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CampaignType type={application.type} />
                      <ApplicationStatusBadge status={application.status} />
                    </div>
                    <ItemTitle className="mt-1">
                      <h3 className="text-lg">
                        <ActionLink
                          variant="inline"
                          href={campaignPath(application.campaignId)}
                          arrow="right"
                        >
                          {application.product}
                        </ActionLink>
                      </h3>
                    </ItemTitle>
                  </ItemContent>
                  {application.collaborationId && (
                    <ItemActions className="max-sm:basis-full">
                      <ActionLink
                        variant="outline"
                        href={collaborationPath(application.collaborationId)}
                      >
                        Open collaboration
                      </ActionLink>
                    </ItemActions>
                  )}
                </Item>
              </li>
            ))}
          </Listing>
        ) : (
          <EmptyState title="You have no applications yet." />
        )}
      </section>
    </>
  );
}
