import { CircleAlert } from "lucide-react";
import { ActionLink } from "@/components/ui/action";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  listDiscoverableProducts,
  productFeedFilters,
} from "@/features/recruitment/product-feed";
import { EmptyState } from "../empty-state";
import { FilterPanel } from "../filter-panel";
import { Listing, ResultsBar, filterResults } from "../listing";
import { Pagination, readFilters, type PageParams } from "../pagination";
import { ResultCount } from "../result-count";
import { ProductRow } from "./product-row";

function FilterSelect({
  name,
  label,
  value,
  options,
}: {
  name: "platform" | "category";
  label: string;
  value?: string;
  options: string[];
}) {
  const id = "product-filter-" + name;
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect id={id} name={name} defaultValue={value ?? ""}>
        <NativeSelectOption value="">Any {name}</NativeSelectOption>
        {value && !options.includes(value) && (
          <NativeSelectOption value={value}>{value}</NativeSelectOption>
        )}
        {options.map((option) => (
          <NativeSelectOption key={option} value={option}>
            {option}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );
}

/**
 * @param props - Raw home URL filters and pagination supplied by Next.js.
 * @returns The product directory, its filters, and real recruiting opportunities from PostgreSQL.
 */
export async function ProductFeed({
  searchParams,
}: {
  searchParams: PageParams;
}) {
  const parsed = productFeedFilters.safeParse(await readFilters(searchParams));
  const filters = parsed.success ? parsed.data : { page: 1 };
  const { platform, category } = filters;
  const feed = await listDiscoverableProducts(filters);

  return (
    <section aria-labelledby="product-feed-title">
      <h2 id="product-feed-title" className="mb-3.5">
        Products recruiting now
      </h2>
      <FilterPanel
        key={JSON.stringify([platform, category])}
        action="/"
        label="Filter products"
        columns={2}
        compact
      >
        <FilterSelect
          name="platform"
          label="Platform"
          value={platform}
          options={feed.platforms}
        />
        <FilterSelect
          name="category"
          label="Category"
          value={category}
          options={feed.categories}
        />
      </FilterPanel>
      <ResultsBar>
        <ResultCount
          query={JSON.stringify(filters)}
          count={feed.items.length}
          page={feed.page}
          hasNext={feed.hasNextPage}
          singular="product"
          plural="products"
        />
        {(platform || category || !parsed.success) && (
          <ActionLink variant="inline" className="min-h-11" href="/">
            Clear filters
          </ActionLink>
        )}
      </ResultsBar>
      {!parsed.success && (
        <Alert variant="destructive" className="mb-3">
          <CircleAlert aria-hidden="true" />
          <AlertDescription>
            These product filters are invalid. Showing all products.
          </AlertDescription>
        </Alert>
      )}
      {feed.items.length ? (
        <Listing className={filterResults}>
          {feed.items.map((product) => (
            <ProductRow product={product} key={product.id} />
          ))}
        </Listing>
      ) : (
        <EmptyState
          className={filterResults}
          title={
            platform || category
              ? "No products match these filters."
              : "There are no products to show on this page."
          }
        />
      )}
      <Pagination
        path="/"
        page={feed.page}
        hasNext={feed.hasNextPage}
        filters={filters}
      />
    </section>
  );
}
