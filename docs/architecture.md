# LaunchBridge architecture

Build LaunchBridge as a modular Next.js application. The three-person team can ship one TypeScript application and share the types for campaigns, applications, and submissions. PostgreSQL owns workflow state. DigitalOcean Spaces holds image bytes. This design follows the [project proposal](../ProjectProposal.md) and the [module contracts](../README.md#module-directory).

Product launchers and indie developers use the builder account to find three groups. Early users try the product for their own needs, testers follow a brief and report findings, and UGC influencers create launch content. All three can use a contributor account. The proposal specifies submissions and review for testing and UGC campaigns. It identifies acquiring first users as a goal and leaves the path for someone who simply wants to try a product open.

```mermaid
flowchart LR
    browser[Browser]
    subgraph next[Next.js application]
        pages[Server Components]
        actions[Server Actions]
        routes[Auth and asset Route Handlers]
        features[Server-side feature modules]
        files[Asset processing with sharp]
    end
    browser -->|Page navigation and filters| pages
    browser -->|Forms and decisions| actions
    browser -->|Session and file requests| routes
    pages --> features
    actions --> features
    routes --> features
    features -->|Scoped queries and transactions| pg[(PostgreSQL)]
    features --> files
    files -->|Store original and thumbnail| spaces[(DigitalOcean Spaces)]
    browser -->|Read with a temporary URL| spaces
```

## Frontend to backend

Keep route entry points in `src/app`. Server Components call feature queries directly. Client Components submit forms through Server Actions, update filters through the URL, and upload images with multipart HTTP requests. Keep validation schemas and view types with the owning feature in `src/features`. Keep database connections and migrations in `src/db`. Session access, queries, signing keys, and database writes execute on the server.

### Page queries

| Screen | Query and input | Data returned to the screen |
| --- | --- | --- |
| Product discovery | `listDiscoverableProducts({ platform?, category?, page? })` | Products with an open campaign that still has time and capacity, each product’s recruiting campaign types, and the available filter options. |
| Campaign list and detail | `listCampaigns({ type?, product?, platform?, category?, page? })`, `getCampaignDetail(campaignId)` | A page of published open campaigns, optionally scoped to a product ID. Detail includes the brief, remaining slots, availability reason, and the signed-in contributor’s application state when present. |
| Contributor directory and portfolio | `listContributors({ platform?, interest?, page? })`, `getProfile(contributorId)` | Profile summaries and a public profile with portfolio links and thumbnail asset IDs. |
| Profile editor | `getMyProfile()` | Editable profile fields, links, and attached asset IDs, or `null` on the first visit. |
| Product and campaign editors | `listMyProducts()`, `getManagedCampaign(campaignId)` | The builder’s product IDs, names and descriptions, plus the selected campaign’s editable draft or published fields and current capacity. |
| Campaign applicant list | `listCampaignApplications(campaignId)` | Owner-only list with application ID, contributor profile, pitch, optional quote, decision, and collaboration ID for accepted applications. |
| Private workspace | `getCollaboration(collaborationId)` | Agreed brief, participants, status, submissions in version order, attachment IDs, and feedback associated with each version. |
| Builder and contributor dashboards | `getBuilderDashboard()`, `getContributorDashboard()` | The actor’s campaigns or applications, active collaborations, and the items awaiting their decision, submission, or revision. |

List queries for discovery return `{ items, page, hasNextPage }` in a stable order with an ID tie-breaker. The server derives the viewer from the session. Pages containing private or viewer-specific fields must be isolated per viewer, including during caching and revalidation.

Campaign detail uses `getMyApplication(campaignId)` to include a signed-in contributor’s own application. The builder’s editor and applicant list use `requireCampaignOwner`. The private workspace uses `requireCollaborationParticipant`.

### Server Actions

| Operation | Input supplied by the UI | Successful result |
| --- | --- | --- |
| `createProduct`, `updateProduct` | Name and description, plus product ID for edits | Saved product ID, name, and description |
| `createCampaign`, `updateCampaign` | Product ID, type, platform, category, brief, application deadline, capacity, optional compensation terms, plus campaign ID for edits | Saved campaign ID, status, and fields |
| `publishCampaign`, `closeCampaign` | Campaign ID | Campaign ID and new status |
| `saveProfile` | Display name, bio, interests, platforms, portfolio links, and asset IDs | Saved profile ID and fields |
| `apply` | Campaign ID, pitch, and optional quote with integer amount in minor currency units and currency code | Application ID and `pending` status |
| `decideApplication` | Application ID and `accept` or `reject` | Application ID and decision status. Acceptance also returns the collaboration ID and remaining slots. |
| `savePayPlan` | Campaign ID, currency, and up to five parts with integer amounts in minor units | The saved parts and per-contributor total, or `null` when fixed pay is removed |
| `markPayoutPaid` | Payout ID and optional payment reference | Payout ID and the time the payment was recorded |
| `submitWork` | Collaboration ID, expected latest version (zero initially), optional asset IDs, and either a UGC content URL or a beta report | Submission ID, new version number, and `in_review` |
| `reviewSubmission` | Submission ID, `request_changes` or `approve`, and feedback for a change request | Review ID and `changes_requested` or `approved` |

Each action resolves the actor, validates the input with Zod, checks resource access, and calls the owning feature. Validate the submission fields against the campaign type in the collaboration’s saved terms. The browser supplies the last version it saw. The server assigns the next version.

Actions return `{ ok: true, data }` or `{ ok: false, code, fieldErrors? }`. Forms display `INVALID_INPUT` beside the affected fields and preserve entered text. A missing session produces `UNAUTHENTICATED`. Private records that are missing or inaccessible produce `NOT_FOUND`. On `DUPLICATE_APPLICATION`, `CAMPAIGN_FULL`, or `INVALID_STATE`, reload the affected record before offering the next action. Refresh affected details and dashboard summaries after a successful write.

### HTTP interfaces

| Method and route | Request | Response |
| --- | --- | --- |
| `GET` / `POST /api/auth/[...all]` | Better Auth client requests for registration, sign-in, sign-out, and session lookup | Better Auth handles session cookies and its response format. Protected feature code receives the verified user ID and stored role. |
| `POST /api/assets` | Authenticated multipart form with `file`, `context` (`profile` or `collaboration`), and `collaborationId` for collaboration uploads | `201` with `{ assetId, mediaType, width, height }` after both objects and their metadata are ready. |
| `GET /api/assets/[assetId]?variant=thumbnail` | Asset ID and `original` or `thumbnail` variant | After checking access, return a temporary redirect to the signed object URL. The same route serves image elements and download links. |

Asset handlers use HTTP 400 for invalid input, 413 for images over 5 MB, 401 for a missing required session, 404 for an inaccessible private asset, and 503 for a temporary storage failure. Private redirects use `Cache-Control: private, no-store`. Portfolio reads expose assets attached to a visible profile. Private submission reads check collaboration membership for both variants.

The auth module exposes `register`, `signIn`, and `signOut` through the Better Auth integration. Server entry points use `getActor` to resolve the session. The two asset handlers call `uploadImage` and `getAssetUrl` respectively.

## Backend to database

Use parameterized, server-only queries. Pass one transaction handle to each feature participating in an atomic write. Feature code owns the business decision and the database enforces relationships, uniqueness, and concurrency rules.

| Records | Persistence interface and key guarantees |
| --- | --- |
| Users and sessions | Better Auth manages identity and session persistence. Associate one stored application role with each user. Ownership checks join the verified user to the requested resource. |
| Profiles and portfolio items | One profile per contributor. Read public fields by contributor ID and editable fields by actor ID. Save profile changes and asset associations in one transaction. Filter directory reads by platform and interest. |
| Products and campaigns | Each product references its builder and each campaign references its product. Owner-scoped queries include drafts. Public queries filter by visibility. Store deadlines as timezone-aware timestamps. Enforce positive capacity and one slot for UGC. |
| Applications | Each row references its campaign and contributor. Enforce uniqueness on `(campaign_id, contributor_id)`. Query by campaign for the builder and by contributor for their dashboard. Derive remaining slots from capacity and accepted applications. |
| Collaborations | Unique `application_id` identifies the accepted application. Store the participants, current status, and a snapshot of the type, brief, compensation terms, and accepted quote. Membership checks use these participants. |
| Pay plans and payouts | A campaign's pay items have a position, label, and positive amount, with one currency on the campaign. Each payout references one collaboration (unique), snapshots its parts, amount, and fee, and records when and how it was paid. Its status derives from the collaboration. |
| Submissions and reviews | Each submission references its collaboration. Enforce unique `(collaboration_id, version)`. Each review references one submission, with a unique `submission_id`. Read history in version order. |
| Assets | Record uploader, intended profile or collaboration context, processing state, object keys, media type, dimensions, and final profile or submission association. At most one final parent is allowed. Only a ready asset in the correct context can be attached. |

Index the filters and joins used for discovery, applicant lists, participant dashboards, and version history. Dashboard reads project these records into a role-specific view. Applying, accepting, submitting, and reviewing each have one write path shared by all screens.

### Internal write interfaces

These calls run inside the feature's database transaction. The names describe proposed TypeScript interfaces for the implementation.

| Called by | Internal call | Output or failure |
| --- | --- | --- |
| Campaign edits, applications, and decisions | `lockCampaign(tx, campaignId)` | Current campaign, owner ID, status, deadline, and capacity under the campaign row lock. Read the accepted count after acquiring the lock. |
| Applications | `openAcceptedCollaboration(tx, applicationId, participants, agreedTerms)` | Collaboration ID with initial status `awaiting_submission`. An insert failure aborts acceptance. |
| Submissions and reviews | `lockCollaboration(tx, collaborationId)` | Participants, agreed terms, and current status. Read the latest submission ID and version under that lock before writing. |
| Profiles and submissions | `attachAssets(tx, actorId, target, assetIds)` | All requested assets associated with the parent. Lock or conditionally update the asset rows and roll back the owning write if any ID fails the owner, readiness, context, or association check. |

### Transactions and failure handling

1. **Application and acceptance.** The applications module resolves the campaign and takes its row lock before checking eligibility. An apply operation checks the deadline, campaign status, capacity, and unique contributor pair. For a decision, verify the owner and reload the application under the lock. A retry of an already accepted decision returns its collaboration ID. For a new acceptance, check open status and capacity, update the pending application, call `openAcceptedCollaboration(tx, …)`, then reserve the contributor's pay with `reservePayout(tx, …)` within the same transaction. A failed insert rolls back the decision. Closing a campaign and changing its capacity use the same lock.
2. **Submission and review.** Lock the collaboration row. On submit, check the actor, workflow state, and expected latest version. Insert the next version, attach eligible assets in the same transaction, and set `in_review`. On review, verify the target is the latest submission and is awaiting review. Insert one review and update the collaboration state together. Both participants retain access to earlier versions and feedback.
3. **Image storage.** Authorize the upload, validate its size, and decode it with sharp. Reserve a pending metadata record and object keys, correct the image orientation, then write the original and WebP thumbnail to Spaces. Mark the record ready after both writes succeed. Partial failures leave enough metadata to retry cleanup. Return the asset ID only after the ready state commits. Recheck owner and context when the profile or submission later attaches it.

The proposed deadline governs new applications. Builders may decide pending applications after that deadline until they close the campaign. Closing it leaves accepted collaborations available for submission and review.

## Parallel work plan

The common framework supplies routing, sessions, the connection pool, migrations, and local seed data. Each teammate owns one user-facing feature. These equal relative estimates cover the remaining feature work, including its UI, server logic, schema extensions, and tests.

| Owner | Feature | Estimated work | Acceptance demo |
| --- | --- | --- | --- |
| Chengqi Li | Campaign recruitment | Campaign management and discovery (4), applications and acceptance (4), dashboard sections and race tests (2) | Publish, apply, then race two decisions for the final slot. |
| Siddharth Joshi | Contributor portfolios and media | Profile editing and directory (3), processing and attachment (4), private downloads and failure tests (3) | Save a portfolio and verify thumbnail generation, failed uploads, and private-file access. |
| Hassan Sohail | Delivery and review | Submission versions and attachment (4), reviews and revision history (3), participant controls, dashboard sections, and state tests (3) | Submit, request a revision, approve version 2, and verify version 1 and its feedback. |

### Starting independently

Use a fresh copy of the [workflow fixture](../tests/fixtures/workflows.json) in each test. It contains a UGC campaign with two pending applicants for one slot and an accepted beta collaboration with a ready image. The fixture clock is November 23, 2026 at 12:00 UTC. IDs are stable test handles. A database seed can map them to generated keys.

| Consumer | Provider and contract | What the consumer can use immediately |
| --- | --- | --- |
| Chengqi and Siddharth | The shared platform supplies `getActor(headers)` with a verified `{ userId, role }` or `null`. | Inject a fixture actor or a missing session in the test harness. Production requests resolve identity through Better Auth. |
| Chengqi | Hassan supplies `openAcceptedCollaboration(tx, applicationId, participants, agreedTerms)`, returning a collaboration ID in Chengqi’s transaction. | Use a transaction-aware test writer that returns an ID or fails on demand. Exercise the campaign lock against real PostgreSQL and verify rollback. |
| Chengqi | Siddharth supplies public contributor summaries for the applicant list. | Render the fixture profiles alongside the pending applications. Decisions need only the stored applicant ID. |
| Siddharth | Hassan supplies `requireCollaborationParticipant(actor, collaborationId)`, returning participant IDs and status or an access error. | Use the seeded collaboration to exercise owner, participant, outsider, and upload-state checks. A local test object store can simulate successful and failed writes. |
| Dashboard routes | Chengqi supplies recruitment summaries and Hassan supplies delivery summaries. | Each feature can build its own section with the same fixture campaign and workspace IDs. |
| Hassan | Chengqi supplies accepted applications. Siddharth supplies `attachAssets(tx, actorId, target, assetIds)` and the image routes. | Start at `work-1`. Use the ready asset ID for success and a failing attachment stand-in to verify that submission and state roll back together. |

The shared schema already covers identity, products, campaigns, applications, profiles, and collaborations. Extend it with ordered migrations for new records. Each feature can begin from its seeded records. Use the typed ports in the feature directories for writes that cross feature boundaries.

### First integration

Integrate one real UGC flow as soon as each boundary has a working implementation. Chengqi verifies acceptance and collaboration creation commit together. Hassan verifies that the accepted contributor can submit and only the builder can review. Siddharth verifies that a real preview appears in the workspace, the dashboard shows the review task, and an outsider cannot download the private file. Then run the beta revision flow and the final-slot race against the combined migrations.

## Integration acceptance

| Exercise | Expected result across layers |
| --- | --- |
| A builder browses contributors, filters by platform, opens a portfolio, then opens their own draft campaign. | The directory shows matching public profiles. The editor loads the owner’s draft, and the public campaign detail route hides it. |
| Two requests from the same campaign owner accept different applicants for the last slot. | One succeeds and one reports `CAMPAIGN_FULL`. PostgreSQL contains one new accepted application and one new collaboration. Both participant dashboards link to it. |
| A beta tester submits a report, receives a revision request, and resubmits. The builder then reviews from an old tab. | Version 2 retains version 1 and its feedback. A stale review of version 1 returns `INVALID_STATE`. Approval of version 2 closes the review queue. |
| A UGC creator submits a content URL and preview image. Simulate a failed thumbnail upload, then retry. | The failed upload leaves no completed submission. On retry, the workspace displays the thumbnail. An unrelated account cannot retrieve either image variant. |
| Complete both flows on phone and desktop. | Forms work at 375 px and 1440 px, report field errors, show progress, preserve input on failure, and reflect committed changes after success. |
