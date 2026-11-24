# Dashboards

**Composition** Chengqi supplies the campaign and application sections. Hassan supplies the submission and review sections. The role pages compose those sections and link to each owning feature.

Owns role-specific workflow summaries and links to the corresponding feature actions.

## Inputs

| Operation | Inputs |
| --- | --- |
| `getBuilderDashboard` | Verified builder session |
| `getContributorDashboard` | Verified contributor session |

## Outputs

- Builder view with owned products and campaigns, remaining capacity, pending applications, and submissions awaiting review.
- Contributor view with their applications, decisions, active collaborations, and submissions that need revisions.
- Links and action availability based on the latest state. Decisions call [applications](../../features/recruitment/applications/README.md). Submit and review actions call [collaborations](../../features/delivery/README.md).

## Acceptance criteria

- With two builders and two contributors, verify each account sees only its own records. An account cannot load another role’s dashboard data.
- Acceptance adds the same collaboration to both participants’ views. Submission adds an item to the builder’s review queue. A change request adds an item to the contributor’s revision queue. Approval clears both queues for that collaboration.
- A new account sees an empty state with a route to create a campaign or browse opportunities, depending on its role.
- A stale action, such as accepting an applicant after the final slot was taken, shows the feature error and refreshes the affected status and capacity.
