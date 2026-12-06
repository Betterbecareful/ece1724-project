import { ActionLink } from "@/components/ui/action";
import { Badge } from "@/components/ui/badge";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { campaignFilters, listCampaigns } from "@/features/recruitment/queries";
import { accentProps } from "@/shared/accent";
import { EmptyState } from "../_components/empty-state";
import { FilterPanel } from "../_components/filter-panel";
import { Listing, ResultsBar, filterResults } from "../_components/listing";
import { PageHeading } from "../_components/page-heading";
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
        <EmptyState
          role="alert"
          className="mt-5"
          title="These campaign filters are invalid."
        >
          <ActionLink variant="inline" className="min-h-11" href="/campaigns">
            Clear filters
          </ActionLink>
        </EmptyState>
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
    <div {...(product ? accentProps(product) : {})}>
      <PageHeading
        title="Campaigns"
        description={
          productName
            ? `Campaigns for ${productName}.`
            : "Browse product briefs for beta testing and UGC launch content."
        }
      />
      {product && (
        <div className="-mt-3 mb-3 flex flex-wrap items-center gap-3">
          <Badge variant="neutral">{productName ?? "Selected product"}</Badge>
          <ActionLink
            variant="inline"
            className="min-h-11 text-[0.87rem]"
            href={widerDirectory}
          >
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
        <Field>
          <FieldLabel htmlFor="campaign-filter-type">Campaign type</FieldLabel>
          <NativeSelect
            id="campaign-filter-type"
            name="type"
            defaultValue={type ?? ""}
          >
            <NativeSelectOption value="">All types</NativeSelectOption>
            <NativeSelectOption value="beta">Beta testing</NativeSelectOption>
            <NativeSelectOption value="ugc">UGC content</NativeSelectOption>
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="campaign-filter-platform">Platform</FieldLabel>
          <Input
            id="campaign-filter-platform"
            name="platform"
            placeholder="e.g. iOS"
            defaultValue={platform}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="campaign-filter-category">Category</FieldLabel>
          <Input
            id="campaign-filter-category"
            name="category"
            placeholder="e.g. Productivity"
            defaultValue={category}
          />
        </Field>
      </FilterPanel>

      <ResultsBar>
        <ResultCount
          query={JSON.stringify(filters.data)}
          count={result.items.length}
          page={result.page}
          hasNext={result.hasNextPage}
          singular="campaign"
          plural="campaigns"
        />
        {filtered && (
          <ActionLink variant="inline" className="min-h-11" href="/campaigns">
            Clear filters
          </ActionLink>
        )}
      </ResultsBar>

      {result.items.length ? (
        <Listing className={filterResults}>
          {result.items.map((campaign) => (
            <CampaignRow campaign={campaign} now={now} key={campaign.id} />
          ))}
        </Listing>
      ) : (
        <EmptyState
          className={filterResults}
          title={
            filtered
              ? "No campaigns match these filters."
              : "No campaigns to show on this page."
          }
        />
      )}
      <Pagination
        path="/campaigns"
        page={result.page}
        hasNext={result.hasNextPage}
        filters={filters.data}
      />
    </div>
  );
}
