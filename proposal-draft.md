# Indie Founder–UGC Creator Marketplace

**ECE1724 — Project Proposal | November 8, 2026**

**Team:** Chengqi Li, Siddharth Joshi, Hassan Sohail

> Draft for team review. Responsibilities below are proposed; factual team history in Section 4 still requires team input. Replace bracketed prompts and confirm the proposed scope and ownership before submission.

## 1. Motivation

Independent developers and product founders need people to discover and understand their products. User-generated content (UGC) creators can demonstrate a product through practical use cases, but arranging a collaboration involves more than finding a creator: both sides must agree on the brief, budget, deadline, files, and revisions.

This project is motivated by Chengqi (William) Li's experience developing an iOS app and looking for ways to acquire users. Our target users are independent developers and small product founders commissioning promotional content, and UGC creators seeking suitable collaborations. In this proposal, "developer" refers to the commissioning founder role, including founders who do not write code. When a workflow spans social messages, spreadsheets, and file links, participants can lose track of the agreed requirements and current submission. A shared record would make responsibilities and review status easier to understand.

We propose a focused marketplace that connects discovery with delivery. Its value is a traceable workflow from campaign brief to accepted content. Whether developers will pay for such a service remains a business hypothesis; the course project will evaluate workflow correctness and usability rather than claim increased installs or revenue.

## 2. Objectives, Architecture, and Key Features

### Objectives and scope

The MVP will support one complete journey:

**Publish campaign → apply → select creator → submit content → request revision or accept.**

Developers will create campaign briefs containing a product description and link, content requirements, budget, currency, and deadline. Creators will maintain profiles and image portfolios, browse published campaigns with search, filters, and pagination, and apply with a proposal and quotation. Developers will compare applications and select one creator per campaign. Both participants will then use a collaboration page to view agreed terms, submit files, and track feedback and delivery versions.

Success means that two separate accounts can complete this journey, records persist across sessions, unauthorized access is rejected, and image previews are generated from uploaded files. Payments, escrow, automated matching, live chat, video transcoding, AI content generation, and advertising attribution are outside the MVP. These exclusions keep the workflow achievable before the November 26 demonstration preparation deadline.

### Architecture and technology choices

We select a **Next.js full-stack architecture**, using TypeScript throughout, the App Router, React Server and Client Components, Server Actions, and Route Handlers. Tailwind CSS and shadcn/ui will provide responsive layouts and reusable accessible controls. PostgreSQL will store relational data, accessed through Prisma and versioned migrations. Zod will validate external inputs at server entry points.

```text
Browser: pages, forms, dashboards
    ↕
Next.js: Server Components / Server Actions / Route Handlers
    ↕
Shared validation, authorization, and workflow services
    ├── Better Auth: identity and sessions
    ├── Prisma → PostgreSQL: application records
    └── DigitalOcean Spaces: originals and derived files
                         ↑
                  sharp: image processing
```

A single application reduces deployment and interface coordination for a small team. A separate Express backend would offer independent deployment, but adds an API boundary without a current product need. Shared business services will keep rules consistent across actions and handlers. PostgreSQL fits the relationships and transactional selection process; file bytes belong in object storage rather than database rows.

Server Components will load authorized page data. Client Components will handle interactive forms, filters, and upload progress. Server Actions will validate and perform mutations, then refresh affected views. Route Handlers will serve authentication and upload/download endpoints. Every protected server entry point will check the session and resource permissions; hiding interface controls is insufficient, consistent with the [Next.js authentication guidance](https://nextjs.org/docs/app/guides/authentication).

### Data model and consistency

| Entity | Relationships and important data |
| --- | --- |
| User and profiles | Better Auth identity; developer or creator profile; creator portfolio assets |
| Campaign | Owned by one developer; brief, budget in integer minor units, currency, deadline, publication status |
| Application | Links one creator to one campaign; proposal, quotation, application status |
| Collaboration | Links the campaign and selected application; participants, agreed-terms snapshot, workflow status |
| Deliverable | Belongs to a collaboration; submission version, feedback, review status |
| Asset | Uploader, object key, media type, size, processing state; linked to a portfolio, campaign, or deliverable |

Foreign keys will preserve relationships. A unique campaign–creator pair prevents duplicate applications, and a unique campaign reference on Collaboration enforces the one-creator scope. Selecting an applicant will update the application, close the campaign, and create the collaboration in one transaction. A concurrent second selection must fail without partially changing records.

The agreed brief, quotation, deadline, and deliverable requirements will be copied into the collaboration so later campaign edits cannot change an existing agreement. Creators submit new delivery versions; only the developer can request revisions or accept a version. Server-side transition rules will reject invalid or repeated operations.

### File handling and advanced features

**Advanced feature 1 — authentication and authorization.** Better Auth will support registration, login, and sessions through its [Next.js integration](https://better-auth.com/docs/integrations/next). Application services will enforce ownership and participant permissions. Campaign editing and applicant selection belong to the owner; private deliverables and feedback belong to the collaboration participants. A creator cannot accept their own submission. Tests will exercise direct unauthorized requests as well as normal interface flows.

**Advanced feature 2 — image processing.** For portfolio images and campaign covers, sharp will decode and validate an upload and generate a thumbnail and larger preview, following its [resizing API](https://sharp.pixelplumbing.com/api-resize/). We will limit input size and decoded dimensions, reject unsupported or malformed images, and record generated variants as related assets. The interface will use these previews for consistent listings. This processing is separate from ordinary upload/download, which is a core requirement.

Files will reside in private DigitalOcean Spaces storage. After checking permissions, a handler will issue a short-lived upload URL for a server-generated object key. A finalize step will verify the uploaded object before linking it to an application record; failed or abandoned uploads will be cleaned up. Private downloads will require a fresh permission check before receiving a temporary link, using Spaces' documented [presigned URL support](https://docs.digitalocean.com/products/spaces/how-to/set-file-permissions/). Only explicitly published portfolio previews will be publicly readable. Processing failures will remain visible and retryable rather than appearing as successful uploads.

### User experience and verification

Role-specific dashboards will emphasize the next action and current status. Campaign and collaboration pages will show requirements, deadlines, and the latest delivery version together. Layouts will work on mobile and desktop, with keyboard-accessible controls, labeled fields, validation messages, and loading, empty, and failure states. Expired sessions and failed uploads will preserve useful form input where possible.

Verification will cover the complete journey, duplicate applications, simultaneous selections, forbidden reads and mutations, invalid transitions, unchanged agreed terms after campaign edits, and image outputs. Integration tests will exercise database constraints and transactions; browser checks will cover the two-account journey and responsive layouts. We will use seeded demo accounts and sample campaigns for repeatable demonstrations.

## 3. Project Plan and Team Responsibilities

All dates are in Toronto time. The following are planned targets, not claims of completed implementation.

| Period | Deliverable and dependency |
| --- | --- |
| November 9–11 | Agree schema and service contracts; establish authentication, migrations, profiles, and a working storage/image-processing spike |
| November 12–15 | Integrate campaign publishing/discovery, applications, and transactional creator selection into a collaboration |
| November 16–19 | Complete private delivery, version history, review/revision transitions, image previews, and permissions |
| November 20–22 | Verify concurrency, authorization, responsive layouts, deployment, and the complete journey with repeatable demo data |
| November 23–26 | Verify the integrated journey, repair defects, prepare the November 25 introduction and November 26 slides |
| November 27–December 6 | Present, address remaining defects, and finalize the repository report, AI interaction record, and demo video |

The following initial responsibilities are proposed for our three-person team:

| Workstream | Initial owner | Integration responsibility |
| --- | --- | --- |
| Developer workflow | Chengqi Li | Campaign publishing, application review, transactional creator selection, agreement snapshots, feedback and acceptance |
| Creator workflow | Siddharth Joshi | Profiles and portfolios, campaign discovery, applications, delivery submissions and version history |
| Identity and files | Hassan Sohail | Authentication, shared session helpers, upload components, private cloud storage, image processing, runtime configuration and deployment |
| Integration and deliverables | All three, with explicit coordination | Chengqi coordinates data contracts and migrations; Siddharth coordinates browser verification and the demo script; Hassan coordinates environment and storage checks; each authors their contribution and AI record |

Each owner will implement the pages, services, data rules, and verification for their modules, including resource-level permissions. Shared session and upload helpers will have agreed inputs and outputs. Submission and review operations will use the same transition rules and update delivery and collaboration states transactionally. Short branches and cross-reviewed pull requests will integrate into one repository. We will agree entity fields and service contracts first, target a campaign-to-collaboration vertical slice by November 15, and keep one shared migration history. Owners will provide seed data and communicate contract changes before merging.

The main dependencies are authentication before private operations, the schema before workflow integration, and working storage credentials/CORS before file delivery. We will test these early. A Node-compatible deployment must support sharp; hosting will be attempted after the local workflow works. If hosting delays arise, we will preserve a reproducible local demonstration with real cloud storage. If time is constrained, optional filters and presentation polish will be reduced while preserving required technologies, both advanced features, and the complete collaboration journey.

## 4. Initial Team Reasoning and AI-Assisted Exploration

### 4.1 Initial team reasoning

[TEAM INPUT REQUIRED: Describe what the team actually discussed before substantial AI-assisted design: its original problem framing, one or two initial technical hypotheses, and unresolved questions. William's recorded motivation concerns acquiring users for an iOS app, but this alone does not establish the team's pre-AI discussion or chronology. Replace this prompt with a truthful account in the team's own words.]

### 4.2 Exploration and evaluation

AI assistance was used to explore the technical stack and MVP scope in the October 25 planning draft and to organize this proposal. That draft proposed Next.js, PostgreSQL, cloud storage, authentication, and image processing. The present design makes permission checks, selection transactions, file finalization, and workflow verification explicit. Linked official documentation supports the proposed integration patterns; implementation and product assumptions still require verification.

[TEAM INPUT REQUIRED: Give one concrete example of how your team evaluated, modified, or rejected an AI suggestion. Explain the alternative considered and the evidence used. Do not claim that planned tests or prototypes have already run. Confirm which recommendations the team has actually adopted.]

The [course project guidelines](https://www.eecg.utoronto.ca/~cying/courses/ece1724-web/project/handout/) inform the proposal structure and technology coverage. The final project will preserve representative AI interactions and the team's evaluation in `ai-session.md`.
