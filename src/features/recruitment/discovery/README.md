# Campaign discovery

**Owner** Chengqi

Owns the product feed, campaign listing, filters, and public campaign details.

## Inputs

| Operation | Inputs |
| --- | --- |
| `listDiscoverableProducts` | Optional platform, category, and page parameters |
| `listCampaigns` | Optional campaign type, product ID, platform, category, and page parameters |
| `getCampaignDetail` | Campaign ID and optional verified viewer |

## Outputs

- Product summaries with platform and category tags and the currently recruiting campaign types. The same query returns filter options and pagination state.
- Paginated campaign summaries with type, platform, category, deadline, capacity availability, and campaign detail link.
- Campaign detail containing the product summary, brief, compensation terms, and application availability. For a signed-in contributor, include their own application status from [applications](../applications/README.md) when one exists.

## Acceptance criteria

- A product appears once on the homepage when it has at least one open campaign with capacity before its deadline. Each campaign link scopes the directory to that product and type.
- Each filter works alone and in combination. Filter and page changes are reflected in the URL, and changing filters returns to the first page.
- Public listings contain only open campaigns. A direct public link to a draft returns `NOT_FOUND`. A previously published campaign can show its closed status on its detail page.
- If a campaign is full or its deadline has passed, show why applications are unavailable. If the contributor has already applied, show their current status.
- Navigating to an application from the listing or a copied detail link goes through the same server-side eligibility checks.
