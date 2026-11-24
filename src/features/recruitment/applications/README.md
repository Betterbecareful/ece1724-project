# Applications and acceptance

**Owner** Chengqi owns both sides of the application, including the application form, applicant list, decisions, and capacity tests.

## Inputs

| Operation | Inputs |
| --- | --- |
| `apply` | Contributor session, campaign ID, pitch, and optional quote with amount in minor currency units and currency code |
| `getMyApplication` / `listCampaignApplications` | Contributor or campaign-owner session, respectively, and campaign ID |
| `decideApplication` | Campaign-owner session, application ID, and decision (`accept` or `reject`) |

## Outputs

- Application ID and state (`pending`, `accepted`, or `rejected`). For campaigns they own, builders receive each applicant’s pitch, optional quote, and profile summary.
- Acceptance returns the collaboration ID and remaining slots. The application decision and collaboration creation commit together. The collaboration starts with a snapshot of the campaign type, brief, compensation terms, and any accepted quote.

## Acceptance criteria

- A contributor can apply to an open campaign with capacity before its application deadline. The resulting application starts as `pending`. Unavailable campaigns return an error and create no application.
- Concurrent duplicate applications from one contributor produce a single record. The losing request receives `DUPLICATE_APPLICATION`.
- Only the campaign owner can read its full applicant list and decide pending applications. Rejection creates no collaboration and uses no capacity.
- Two simultaneous accepts for the final slot yield one accepted application and one `CAMPAIGN_FULL` response. The unsuccessful application remains pending.
- Retrying a successful acceptance returns its existing collaboration. A conflicting decision on an already decided application returns `INVALID_STATE`.
