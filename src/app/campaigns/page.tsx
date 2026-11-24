import { ActionLink } from "@/components/ui/action";
import { Input } from "@/components/ui/input";
import { campaignFilters, listCampaigns } from "@/features/recruitment/queries";
import { FilterPanel } from "../_components/filter-panel";
import { ResultCount } from "../_components/result-count";
import { CampaignRow } from "./campaign-row";
import {
  Pagination,
  readFilters,
  type PageParams,
} from "../_components/pagination";

export default async function Campaigns({
  searchParams,
}: {
  searchParams: PageParams;
}) {
  const filters = campaignFilters.safeParse(await readFilters(searchParams));

  if (!filters.success) {
    return (
      <>
        <h1>Campaigns</h1>
        <div className="empty-state">
          <p role="alert">These campaign filters are invalid.</p>
          <ActionLink variant="inline" href="/campaigns">
            Clear filters
          </ActionLink>
        </div>
      </>
    );
  }

  const result = await listCampaigns(filters.data);
  const { type, product, platform, category } = filters.data;
  const productName = product ? result.items[0]?.product : undefined;
  const filtered = Boolean(type || product || platform || category);
  const now = Date.now();
  const widerSearch = new URLSearchParams();
  if (type) widerSearch.set("type", type);
  if (platform) widerSearch.set("platform", platform);
  if (category) widerSearch.set("category", category);
  const widerDirectory = widerSearch.size
    ? "/campaigns?" + widerSearch
    : "/campaigns";

  return (
    <>
      <div className="page-heading">
        <h1>Campaigns</h1>
        <p>
          {productName
            ? `Campaigns for ${productName}.`
            : "Browse product briefs for beta testing and UGC launch content."}
        </p>
      </div>
      {product && (
        <div className="product-scope">
          <span className="tag">{productName ?? "Selected product"}</span>
          <ActionLink variant="inline" href={widerDirectory}>
            Show all products
          </ActionLink>
        </div>
      )}
      <FilterPanel
        key={JSON.stringify([type, product, platform, category])}
        action="/campaigns"
        label="Filter campaigns"
        columns={3}
      >
        {product && <input type="hidden" name="product" value={product} />}
        <label>
          Campaign type
          <select name="type" defaultValue={type ?? ""}>
            <option value="">All types</option>
            <option value="beta">Beta testing</option>
            <option value="ugc">UGC content</option>
          </select>
        </label>
        <label>
          Platform
          <Input
            name="platform"
            placeholder="e.g. iOS"
            defaultValue={platform}
          />
        </label>
        <label>
          Category
          <Input
            name="category"
            placeholder="e.g. Productivity"
            defaultValue={category}
          />
        </label>
      </FilterPanel>

      <div className="results-heading">
        <ResultCount
          query={JSON.stringify(filters.data)}
          count={result.items.length}
          page={result.page}
          hasNext={result.hasNextPage}
          singular="campaign"
          plural="campaigns"
        />
        {filtered && (
          <ActionLink variant="inline" href="/campaigns">
            Clear filters
          </ActionLink>
        )}
      </div>

      {result.items.length ? (
        <ul className="listing" data-filter-results="">
          {result.items.map((campaign) => (
            <CampaignRow campaign={campaign} now={now} key={campaign.id} />
          ))}
        </ul>
      ) : (
        <p className="empty-state" data-filter-results="">
          {filtered
            ? "No campaigns match these filters."
            : "No campaigns to show on this page."}
        </p>
      )}
      <Pagination
        path="/campaigns"
        page={result.page}
        hasNext={result.hasNextPage}
        filters={filters.data}
      />
    </>
  );
}
