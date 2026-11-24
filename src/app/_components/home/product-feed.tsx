import { ActionLink } from "@/components/ui/action";
import {
  listDiscoverableProducts,
  productFeedFilters,
} from "@/features/recruitment/product-feed";
import { FilterPanel } from "../filter-panel";
import { Pagination, readFilters, type PageParams } from "../pagination";
import { ResultCount } from "../result-count";
import { ProductRow } from "./product-row";
import styles from "./product-feed.module.css";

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
  return (
    <label>
      {label}
      <select name={name} defaultValue={value ?? ""}>
        <option value="">Any {name}</option>
        {value && !options.includes(value) && (
          <option value={value}>{value}</option>
        )}
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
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
    <section className={styles.feed} aria-labelledby="product-feed-title">
      <h2 id="product-feed-title">Products recruiting now</h2>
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
      <div className="results-heading">
        <ResultCount
          query={JSON.stringify(filters)}
          count={feed.items.length}
          page={feed.page}
          hasNext={feed.hasNextPage}
          singular="product"
          plural="products"
        />
        {(platform || category || !parsed.success) && (
          <ActionLink variant="inline" href="/">
            Clear filters
          </ActionLink>
        )}
      </div>
      {!parsed.success && (
        <p className={styles.filterError} role="alert">
          These product filters are invalid. Showing all products.
        </p>
      )}
      {feed.items.length ? (
        <ul className="listing" data-filter-results="">
          {feed.items.map((product) => (
            <ProductRow product={product} key={product.id} />
          ))}
        </ul>
      ) : (
        <p className="empty-state" data-filter-results="">
          {platform || category
            ? "No products match these filters."
            : "There are no products to show on this page."}
        </p>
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
