import { ActionLink } from "@/components/ui/action";
import { listMyProducts } from "@/features/recruitment/campaigns/queries";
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
      <ActionLink
        variant="inline"
        className="back-link"
        href="/builder"
        arrow="left"
      >
        Dashboard
      </ActionLink>
      <div className="page-heading">
        <h1>New campaign</h1>
      </div>
      {products.length ? (
        <section
          className="panel detail-panel max-w-3xl"
          aria-label="Campaign editor"
        >
          <CampaignEditor products={products} />
        </section>
      ) : (
        <div className="empty-state">
          <p>Add a product before creating its first campaign.</p>
          <ActionLink href="/builder/products">Add a product</ActionLink>
        </div>
      )}
    </>
  );
}
