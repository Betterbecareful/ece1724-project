import { ActionLink } from "@/components/ui/action";
import { listMyProducts } from "@/features/recruitment/campaigns/queries";
import { requireRecruitmentRole } from "../../_components/recruitment/actor";
import { ProductForm } from "../../_components/recruitment/editor-forms";

export default async function ProductsPage() {
  const actor = await requireRecruitmentRole("builder", "/builder/products");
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
      <div className="page-heading detail-heading">
        <h1>Your products</h1>
        {products.length > 0 && (
          <ActionLink variant="outline" href="/builder/campaigns/new">
            New campaign
          </ActionLink>
        )}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className="panel detail-panel min-w-0 self-start"
          aria-labelledby="new-product"
        >
          <h2 id="new-product">Add a product</h2>
          <ProductForm />
        </section>
        {products.map((product) => (
          <section
            className="panel detail-panel min-w-0"
            key={product.id}
            aria-labelledby={`product-${product.id}`}
          >
            <h2
              className="[overflow-wrap:anywhere]"
              id={`product-${product.id}`}
            >
              {product.name}
            </h2>
            <ProductForm product={product} />
          </section>
        ))}
      </div>
    </>
  );
}
