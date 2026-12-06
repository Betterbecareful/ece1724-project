import { ActionLink } from "@/components/ui/action";
import { Card } from "@/components/ui/card";
import { listMyProducts } from "@/features/recruitment/campaigns/queries";
import { EmptyState } from "../../../_components/empty-state";
import { BackLink, PageHeading } from "../../../_components/page-heading";
import { requireRecruitmentRole } from "../../../_components/recruitment/actor";
import { CampaignEditor } from "../../../_components/recruitment/editor-forms";

export default async function NewCampaignPage() {
  const actor = await requireRecruitmentRole(
    "builder",
    "/builder/campaigns/new",
  );
  const products = await listMyProducts(actor);
  return (
    <>
      <BackLink href="/builder">Dashboard</BackLink>
      <PageHeading title="New campaign" />
      {products.length ? (
        <Card className="max-w-3xl [&>form>fieldset]:mt-0" aria-label="Campaign editor">
          <CampaignEditor products={products} />
        </Card>
      ) : (
        <EmptyState title="Add a product before creating its first campaign.">
          <ActionLink href="/builder/products">Add a product</ActionLink>
        </EmptyState>
      )}
    </>
  );
}
