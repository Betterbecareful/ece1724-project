import { ActionLink } from "@/components/ui/action";
import { Card, CardTitle } from "@/components/ui/card";
import { listMyProducts } from "@/features/recruitment/campaigns/queries";
import { BackLink, PageHeading } from "../../_components/page-heading";
import { requireRecruitmentRole } from "../../_components/recruitment/actor";
import { ProductForm } from "../../_components/recruitment/editor-forms";

export default async function ProductsPage() {
  const actor = await requireRecruitmentRole("builder", "/builder/products");
  const products = await listMyProducts(actor);
  return (
    <>
      <BackLink href="/builder">Dashboard</BackLink>
      <PageHeading title="Your products">
        {products.length > 0 && (
          <ActionLink variant="outline" href="/builder/campaigns/new">
            New campaign
          </ActionLink>
        )}
      </PageHeading>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="self-start" aria-labelledby="new-product">
          <CardTitle id="new-product">Add a product</CardTitle>
          <ProductForm />
        </Card>
        {products.map((product) => (
          <Card key={product.id} aria-labelledby={`product-${product.id}`}>
            <CardTitle className="wrap-anywhere" id={`product-${product.id}`}>
              {product.name}
            </CardTitle>
            <ProductForm product={product} />
          </Card>
        ))}
      </div>
    </>
  );
}
