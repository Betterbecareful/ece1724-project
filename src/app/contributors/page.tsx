import { headers } from "next/headers";
import { ActionLink } from "@/components/ui/action";
import { getActor } from "@/platform/auth/server";
import { FilterPanel } from "../_components/filter-panel";
import { ResultCount } from "../_components/result-count";
import { ContributorRow } from "./contributor-row";
import { Input } from "@/components/ui/input";
import {
  contributorFilters,
  listContributors,
} from "@/features/portfolios/queries";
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
        <div className="empty-state">
          <p role="alert">These contributor filters are invalid.</p>
          <ActionLink variant="inline" href="/contributors">
            Clear filters
          </ActionLink>
        </div>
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
      <div className="page-heading">
        <h1>Contributors</h1>
        <p>Find people by the platforms and topics they work with.</p>
        {actor?.role === "contributor" && (
          <ActionLink variant="outline" href="/profile/edit">
            Edit your profile
          </ActionLink>
        )}
      </div>
      <FilterPanel
        key={JSON.stringify([platform, interest])}
        action="/contributors"
        label="Filter contributors"
        columns={2}
      >
        <label>
          Platform
          <Input
            name="platform"
            placeholder="e.g. iOS"
            defaultValue={platform}
          />
        </label>
        <label>
          Interest
          <Input
            name="interest"
            placeholder="e.g. Productivity"
            defaultValue={interest}
          />
        </label>
      </FilterPanel>

      <div className="results-heading">
        <ResultCount
          query={JSON.stringify(filters.data)}
          count={result.items.length}
          page={result.page}
          hasNext={result.hasNextPage}
          singular="contributor"
          plural="contributors"
        />
        {filtered && (
          <ActionLink variant="inline" href="/contributors">
            Clear filters
          </ActionLink>
        )}
      </div>

      {result.items.length ? (
        <ul className="listing" data-filter-results="">
          {result.items.map((profile) => (
            <ContributorRow profile={profile} key={profile.id} />
          ))}
        </ul>
      ) : (
        <p className="empty-state" data-filter-results="">
          {filtered
            ? "No contributors match these filters."
            : "No contributors to show on this page."}
        </p>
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
