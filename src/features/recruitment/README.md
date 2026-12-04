# Campaign recruitment · Chengqi Li

Own the builder-to-applicant flow, from product discovery and publishing the brief to accepting a contributor. The public entry points are `/` and `/campaigns`. The feature owns its recruitment sections on both dashboards.

| Inputs | Outputs | Acceptance criteria |
| --- | --- | --- |
| Platform, category, and page | Products with recruiting opportunities, grouped by product | A product with more than one campaign appears once. Expired and full campaigns contribute no links to the feed. |
| Type, product ID, platform, category, and page | Open campaign summaries with deadline and remaining slots | Combined filters return matching rows. An invalid type is rejected. |
| Builder session, product and brief | Draft, published, or closed campaign | Only the owner can edit. UGC capacity is one. |
| Contributor session, campaign ID, pitch, optional quote | Pending application | A duplicate application creates one row. |
| Builder session, application ID, decision | Decision and, on acceptance, private workspace ID and remaining slots | Racing two accepts for one slot succeeds once. Workspace creation failure rolls back the decision. Acceptance reserves the contributor's [pay](../payments/README.md) in the same transaction. |

Start with [the working query](queries.ts) and [the decision contract](contract.ts). Use the delivery team's [OpenAcceptedCollaboration port](../delivery/contract.ts) inside the acceptance transaction. The seed has campaigns where more applicants are pending than slots remain. The [double-booking lab](demo/double-booking.ts) races simultaneous accepts through `decideApplication` and through a copy without the campaign lock. It backs `/demo/double-booking` and `npm run demo:race`. Detailed requirements cover [campaign management](campaigns/README.md), [discovery](discovery/README.md), and [applications](applications/README.md).
