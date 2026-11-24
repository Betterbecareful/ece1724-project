# PostgreSQL

Owns the database connection, versioned migrations, constraints, and transaction support used by the feature modules.

The shared framework supplies the connection, transaction helper, migration runner, and identity/session tables. Hassan owns collaborations, submissions, and reviews. Chengqi owns products, campaigns, and applications. Siddharth owns contributor profiles, portfolio items, assets, and attachment constraints. Each owner supplies the migrations and database tests for their records. Dashboard queries read the owning features’ records. See the [parallel work plan](../../docs/architecture.md#parallel-work-plan) for integration order and test data.

## Inputs

- Server-side database configuration and ordered migrations.
- Validated record reads and writes from the feature modules, including transaction-scoped writes for related changes.

## Outputs

- Persisted records with stable IDs and timestamps, plus query results consumed by feature modules.
- Atomic commits or rollbacks for multi-record writes. Feature modules map expected constraint failures to their documented errors.

## Acceptance criteria

- Run the migrations on an empty database and create test accounts, campaigns, and submissions through normal application operations.
- Foreign keys enforce the links among accounts, profiles, products, campaigns, applications, collaborations, submissions, reviews, and assets. Invalid references fail at the database boundary.
- Enforce uniqueness on `(campaign_id, contributor_id)` for applications, `application_id` for collaborations, `(collaboration_id, version)` for submissions, and `submission_id` for reviews. Enforce positive campaign capacity, with capacity fixed at one for UGC.
- Use timezone-aware timestamps for deadlines. Index lookup paths used by campaign discovery, applicants by campaign, participant dashboards, and submission history. Paginate campaign listings.
- [Campaigns](../features/recruitment/campaigns/README.md) and [applications](../features/recruitment/applications/README.md) take the same campaign row lock before checking or changing capacity and application eligibility. Concurrent accepts for the final slot commit one accepted application and one collaboration.
- [Collaborations](../features/delivery/README.md) lock the collaboration before checking its state and writing a submission or review. Force a write to fail midway through acceptance or review and verify that all writes in that transaction roll back.
