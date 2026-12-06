import { headers } from "next/headers";
import { ActionLink } from "@/components/ui/action";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  contributorFilters,
  listContributors,
} from "@/features/portfolios/queries";
import { EmptyState } from "../_components/empty-state";
import { FilterPanel } from "../_components/filter-panel";
import { Listing, ResultsBar, filterResults } from "../_components/listing";
import { PageHeading } from "../_components/page-heading";
import { ResultCount } from "../_components/result-count";
import { ContributorRow } from "./contributor-row";
import { getActor } from "@/platform/auth/server";
import {
  Pagination,
  readFilters,
  type PageParams,
} from "../_components/pagination";

export default async function Contributors({
  searchParams,
}: {
  searchParams: PageParams;
}) {
  const filters = contributorFilters.safeParse(await readFilters(searchParams));

  if (!filters.success) {
    return (
      <>
        <h1>Contributors</h1>
        <EmptyState
          role="alert"
          className="mt-5"
          title="These contributor filters are invalid."
        >
          <ActionLink
            variant="inline"
            className="min-h-11"
            href="/contributors"
          >
            Clear filters
          </ActionLink>
        </EmptyState>
      </>
    );
  }

  const [result, actor] = await Promise.all([
    listContributors(filters.data),
    getActor(await headers()),
  ]);
  const { platform, interest } = filters.data;
  const filtered = Boolean(platform || interest);

  return (
    <>
      <PageHeading
        title="Contributors"
        description="Find people by the platforms and topics they work with."
      >
        {actor?.role === "contributor" && (
          <ActionLink variant="outline" href="/profile/edit">
            Edit your profile
          </ActionLink>
        )}
      </PageHeading>
      <FilterPanel
        key={JSON.stringify([platform, interest])}
        action="/contributors"
        label="Filter contributors"
        columns={2}
      >
        <Field>
          <FieldLabel htmlFor="contributor-filter-platform">
            Platform
          </FieldLabel>
          <Input
            id="contributor-filter-platform"
            name="platform"
            placeholder="e.g. iOS"
            defaultValue={platform}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="contributor-filter-interest">
            Interest
          </FieldLabel>
          <Input
            id="contributor-filter-interest"
            name="interest"
            placeholder="e.g. Productivity"
            defaultValue={interest}
          />
        </Field>
      </FilterPanel>

      <ResultsBar>
        <ResultCount
          query={JSON.stringify(filters.data)}
          count={result.items.length}
          page={result.page}
          hasNext={result.hasNextPage}
          singular="contributor"
          plural="contributors"
        />
        {filtered && (
          <ActionLink
            variant="inline"
            className="min-h-11"
            href="/contributors"
          >
            Clear filters
          </ActionLink>
        )}
      </ResultsBar>

      {result.items.length ? (
        <Listing className={filterResults}>
          {result.items.map((profile) => (
            <ContributorRow profile={profile} key={profile.id} />
          ))}
        </Listing>
      ) : (
        <EmptyState
          className={filterResults}
          title={
            filtered
              ? "No contributors match these filters."
              : "No contributors to show on this page."
          }
        />
      )}
      <Pagination
        path="/contributors"
        page={result.page}
        hasNext={result.hasNextPage}
        filters={filters.data}
      />
    </>
  );
}
