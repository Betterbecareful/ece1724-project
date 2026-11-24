# Products and campaigns

**Owner** Chengqi

Owns product details, campaign briefs, publication, closure, and capacity rules.

## Inputs

| Operation | Inputs |
| --- | --- |
| `listMyProducts` / `getManagedCampaign` | Builder session, plus campaign ID for the editor |
| `requireCampaignOwner` | Verified actor and campaign ID. Confirms access using the product’s stored builder ID. |
| `createProduct` / `updateProduct` | Builder session, product name, description, and product ID for updates |
| `createCampaign` / `updateCampaign` | Builder session, product ID, type (`ugc` or `beta`), platform, category, brief, application deadline, capacity, optional compensation terms, and campaign ID for updates |
| `publishCampaign` / `closeCampaign` | Builder session and campaign ID |

## Outputs

- Product and campaign details with stable IDs and the campaign status `draft`, `open`, or `closed`.
- The product editor receives the actor’s product IDs, names, and descriptions. The campaign editor receives editable fields, including the owner’s unpublished brief.
- A read model for [discovery](../discovery/README.md) with the product name, campaign type, platform, category, brief, deadline, compensation terms, and remaining slots. Remaining slots equal capacity minus accepted applications.
- A campaign record for [applications](../applications/README.md) to check under a row lock. It supplies owner, status, deadline, capacity, and terms for acceptance.

## Acceptance criteria

- A builder can create a draft under a product they own, publish it when required fields are valid, and close it. A different builder cannot mutate it.
- Opening the editor by direct link loads the owner’s saved draft. Another builder receives `NOT_FOUND`. The product selector lists only products owned by the current builder.
- Reject a UGC capacity other than one, a beta capacity below one, and a capacity edit below the number of accepted applications.
- Publish requires a future application deadline. After the deadline, new applications are disabled. Existing pending applications can still be decided until the builder closes the campaign.
- Closure ends new applications and decisions on pending applications. Existing collaborations can still submit and review work.
- Updating a campaign brief leaves the agreed requirements in existing collaborations intact. The campaign type is fixed at publication so pending applications and collaborations retain the same workflow.
