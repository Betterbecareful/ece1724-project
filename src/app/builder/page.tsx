import { notFound } from "next/navigation";
import { ActionLink } from "@/components/ui/action";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { listDeliveryTasks, listWorkspaces } from "@/features/delivery/queries";
import { listPayouts } from "@/features/payments/queries";
import { getBuilderDashboard } from "@/features/recruitment/dashboard";
import { accentProps } from "@/shared/accent";
import { cn } from "@/shared/classnames";
import { CampaignType } from "../_components/campaign-type";
import { EmptyState } from "../_components/empty-state";
import { Listing, listingRow } from "../_components/listing";
import { PayoutList } from "../_components/payments/payout-list";
import { PageHeading } from "../_components/page-heading";
import { requireRecruitmentRole } from "../_components/recruitment/actor";
import { DashboardDelivery } from "../_components/recruitment/dashboard-delivery";
import { managedCampaignPath } from "../_components/recruitment/links";
import { CampaignStatusBadge } from "../_components/recruitment/status";

export default async function BuilderDashboardPage() {
  const actor = await requireRecruitmentRole("builder", "/builder");
  const [dashboard, workspaces, tasks, payouts] = await Promise.all([
    getBuilderDashboard(actor),
    listWorkspaces(actor),
    listDeliveryTasks(actor),
    listPayouts(actor),
  ]);
  if (!dashboard) notFound();

  return (
    <>
      <PageHeading title="Builder dashboard">
        <div className="flex flex-wrap gap-2">
          <ActionLink variant="outline" href="/builder/products">
            Manage products
          </ActionLink>
          <ActionLink href="/builder/campaigns/new">New campaign</ActionLink>
        </div>
      </PageHeading>
      <DashboardDelivery workspaces={workspaces} tasks={tasks} />
      <section className="mb-8" aria-labelledby="dashboard-payments">
        <h2 id="dashboard-payments" className="mb-3 text-lg">
          Contributor payments
        </h2>
        <PayoutList
          payouts={payouts}
          viewer="builder"
          empty="No contributor payments yet. Accepting a paid applicant reserves their pay here."
        />
      </section>
      <section className="mb-8" aria-labelledby="dashboard-campaigns">
        <h2 id="dashboard-campaigns" className="mb-3 text-lg">
          Your campaigns
        </h2>
        {dashboard.campaigns.length ? (
          <Listing>
            {dashboard.campaigns.map((campaign) => (
              <li key={campaign.id} {...accentProps(campaign.productId)}>
                <Item className={cn(listingRow, "justify-between gap-5")}>
                  <ItemContent className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CampaignType type={campaign.type} />
                      <CampaignStatusBadge status={campaign.status} />
                    </div>
                    <ItemTitle className="mt-1">
                      <h3 className="text-lg">
                        <ActionLink
                          variant="inline"
                          href={managedCampaignPath(campaign.id)}
                          arrow="right"
                        >
                          {campaign.product}
                        </ActionLink>
                      </h3>
                    </ItemTitle>
                    <ItemDescription className="text-base">
                      {campaign.remainingSlots} of {campaign.capacity} slots
                      remaining
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions className="max-sm:basis-full">
                    <ActionLink
                      variant="outline"
                      href={managedCampaignPath(campaign.id) + "#applicants"}
                    >
                      {campaign.pendingCount} pending{" "}
                      {campaign.pendingCount === 1
                        ? "application"
                        : "applications"}
                    </ActionLink>
                  </ItemActions>
                </Item>
              </li>
            ))}
          </Listing>
        ) : (
          <EmptyState title="You have no campaigns yet." />
        )}
      </section>
      <section aria-labelledby="dashboard-products">
        <h2 id="dashboard-products" className="mb-3 text-lg">
          Your products
        </h2>
        {dashboard.products.length ? (
          <Listing>
            {dashboard.products.map((product) => (
              <li key={product.id}>
                <Item className={listingRow}>
                  <ItemContent className="min-w-0">
                    <ItemTitle>
                      <h3 className="wrap-anywhere">{product.name}</h3>
                    </ItemTitle>
                    <ItemDescription className="text-base wrap-anywhere">
                      {product.description}
                    </ItemDescription>
                  </ItemContent>
                </Item>
              </li>
            ))}
          </Listing>
        ) : (
          <EmptyState title="You have no products yet." />
        )}
      </section>
    </>
  );
}
