# LaunchBridge

**A collaboration platform for indie app builders, beta testers, and UGC creators.**

ECE1724 Advanced Web Development, Fall 2026 · Group 22

LaunchBridge helps product launchers and indie developers find their first users. Builders publish beta-testing or UGC (user-generated content) campaigns. Contributors apply, and accepted contributors deliver work in a private workspace. There the builder reviews each version and the agreed pay is tracked from acceptance to payment.

| | |
| --- | --- |
| **Video demo** | [Demo.mp4](Demo.mp4) (see [Video Demo](#video-demo)) |
| **Live deployment** | [launchbridge.chengqili.com](https://launchbridge.chengqili.com/) (see [Deployment Information](#deployment-information)) |
| **Architecture** | Option A: Next.js full-stack (App Router, Server Components, Server Actions, Route Handlers) |
| **AI interaction record** | [ai-session.md](ai-session.md) |

## Contents

1. [Team Information](#team-information)
2. [Motivation](#motivation)
3. [Objectives](#objectives)
4. [Technical Stack and Architecture](#technical-stack-and-architecture)
5. [Features](#features)
6. [User Guide](#user-guide)
7. [Development Guide](#development-guide)
8. [Deployment Information](#deployment-information)
9. [Video Demo](#video-demo)
10. [AI Assistance and Verification](#ai-assistance-and-verification)
11. [Individual Contributions](#individual-contributions)
12. [Lessons Learned and Concluding Remarks](#lessons-learned-and-concluding-remarks)

## Team Information

| Name | Student number | Email |
| --- | --- | --- |
| Chengqi Li | 1008633007 | chengqi.li@mail.utoronto.ca |
| Siddharth Joshi | 1012878986 | sid.joshi@mail.utoronto.ca |
| Hassan Sohail | 1008225733 | hassan.sohail@mail.utoronto.ca |

## Motivation

Independent developers and small product teams struggle to reach their first users. Before launch they need two things: **feedback** from people who actually try the product, and **content** that explains what the product does. Beta testers and UGC creators can provide both. In practice, though, the work is scattered across community posts, direct messages, shared drives and spreadsheets. Briefs change without a record. Screenshots and reports arrive through several channels. Nobody can easily see which version was approved or what is still owed.

Existing options cover only part of the problem. Launch directories help with visibility but not with organizing testers. Freelance marketplaces handle contracts but are built for long engagements, not short pre-launch campaigns. Ad-hoc tools (forms, chat, cloud folders) leave no shared state between the two parties.

LaunchBridge keeps the whole loop in one place: campaign → application → private collaboration → versioned submissions and reviews → payment record. It serves three groups:

- **Builders:** indie developers and small teams launching a product.
- **Beta testers:** contributors who follow a brief and report findings.
- **UGC creators:** contributors who produce launch content for a product.

## Objectives

1. **One workflow for two campaign types.** Beta-testing and UGC campaigns share the same application, acceptance and review process. Only the brief and submission fields differ.
2. **Correct shared state under concurrency.** The final campaign slot cannot be double-booked, a stale tab cannot create a duplicate version, and the reserved budget cannot be overspent.
3. **Private collaboration with real access control.** Only the two participants of a collaboration can see its brief, submissions or files. Outsiders cannot even tell that it exists.
4. **Live, two-sided review.** When one participant submits or reviews, the other participant's screen updates without a reload.
5. **Safe, useful file handling.** Uploaded images are validated, re-oriented, stripped of metadata and given thumbnails. They are stored privately in cloud storage and served only through short-lived signed links.
6. **Reproducible engineering.** A grader can migrate, seed, run and verify the system locally with documented commands and automated tests.

## Technical Stack and Architecture

### Stack

| Layer | Technology | Where |
| --- | --- | --- |
| Language | TypeScript (strict) for all frontend, server, scripts and tests | `src/`, `scripts/`, `tests/` |
| Framework | **Next.js 16 App Router** (Option A: full-stack) with React 19 | `src/app` |
| Styling | **Tailwind CSS 4** with theme tokens | `src/app/globals.css`, component utilities |
| Components | **shadcn/ui** (Radix primitives) and `lucide-react` icons | `components.json`, `src/components/ui/` |
| Database | **PostgreSQL** via `pg`, with ordered SQL migrations | `src/db/migrations/`, `src/db/pool.ts` |
| Cloud storage | **DigitalOcean Spaces** (S3-compatible, private bucket in `tor1`) via AWS SDK v3 | `src/features/portfolios/assets/storage.ts` |
| Authentication | **Better Auth** (email and password, database sessions) | `src/platform/auth/server.ts` |
| Validation | **Zod** for every Server Action and route input | `src/features/*/workflow.ts`, `contract.ts` |
| Image processing | **sharp** | `src/features/portfolios/assets/service.ts` |
| Real time | PostgreSQL `LISTEN/NOTIFY` with **Server-Sent Events** | `src/features/delivery/events.ts`, `src/app/api/delivery/events/route.ts` |
| Testing | Node test runner with `tsx`, plus PostgreSQL integration tests | `tests/` |
| Deployment | Docker and DigitalOcean App Platform with Managed PostgreSQL | `Dockerfile`, `.do/app.yaml` |

### Architecture

```mermaid
flowchart LR
    browser[Browser]
    subgraph next[Next.js application]
        pages[Server Components]
        actions[Server Actions]
        routes[Route Handlers<br/>auth · assets · SSE]
        features[Feature modules<br/>recruitment · delivery · portfolios · payments]
        files[sharp image pipeline]
    end
    browser -->|navigation, URL filters| pages
    browser -->|forms and decisions| actions
    browser -->|session, uploads, event stream| routes
    pages --> features
    actions --> features
    routes --> features
    features -->|parameterized queries, transactions, row locks| pg[(PostgreSQL)]
    pg -->|NOTIFY after commit| routes
    features --> files
    files -->|original + WebP thumbnail| spaces[(DigitalOcean Spaces)]
    browser -->|5-minute signed URL| spaces
```

- **Server Components** load data directly from feature query modules, for example the campaign list, the workspace and dashboards. They never ship SQL or secrets to the browser.
- **Server Actions** handle every mutation: create and publish campaigns, apply, accept or reject, submit work, review, save a profile, set pay, and record payment. Each one resolves the actor from the session, validates the input with Zod, checks ownership and calls one feature operation. Actions return `{ ok: true, data }` or `{ ok: false, code, fieldErrors }`, so forms keep the user's input and show field-level errors.
- **Route Handlers** cover what Server Actions cannot: Better Auth (`/api/auth/[...all]`), multipart uploads (`POST /api/assets`), access-checked signed redirects (`GET /api/assets/[assetId]`) and the live event stream (`GET /api/delivery/events`).
- **Feature modules** in `src/features/` own their business rules, tables and tests. They talk to each other through typed contracts (`contract.ts`). That let three people build in parallel and integrate inside a single database transaction.

The full screen-to-operation map and transaction rules are in [docs/architecture.md](docs/architecture.md).

### Database design

Eleven application tables in five ordered migrations ([`src/db/migrations`](src/db/migrations)), plus Better Auth's user and session tables:

| Table | Purpose and key constraints |
| --- | --- |
| `products` | A builder's product |
| `campaigns` | Product, type (`beta` / `ugc`), platform, category, brief, deadline, capacity, status. UGC campaigns are limited to one slot. |
| `applications` | Contributor's pitch and optional quote. `UNIQUE (campaign_id, contributor_id)` prevents duplicate applications. |
| `collaborations` | One per accepted application (`UNIQUE application_id`). Snapshot of the agreed terms, so later campaign edits do not change the deal. |
| `submissions` | Versioned work. `UNIQUE (collaboration_id, version)`. |
| `reviews` | One per submission (`UNIQUE submission_id`): approve, or request changes with feedback. |
| `profiles`, `portfolio_links` | Contributor directory and portfolio |
| `assets` | Uploader, context, processing state, object keys, dimensions, and at most one final parent (profile or submission) |
| `campaign_pay_items`, `payouts` | Per-part pay and one payout per collaboration, with a snapshot of parts, amount and 10% platform fee |

**Concurrency design.** Accepting an applicant runs `SELECT … FOR UPDATE` on the campaign row, then counts accepted applications, then opens the collaboration and reserves the payout, all in **one transaction**. Submit and review lock the collaboration row and check the version the browser last saw. Unique constraints back up every one of these rules.

### Cloud storage design

Image bytes live in a **private** DigitalOcean Spaces bucket. PostgreSQL stores who owns each image and which profile or submission it belongs to. Upload: authorize → validate size and decodability → reserve a `pending` asset row → process with sharp → write original and thumbnail to Spaces → mark `ready`. Download: `GET /api/assets/[assetId]` checks that the viewer may see the parent record, then redirects with a **5-minute signed URL**. Unsigned bucket URLs are refused. If `SPACES_BUCKET` is unset, the same interface writes to `./.storage` so the app runs locally without cloud credentials.

## Features

### Core technical requirements

| Requirement | How LaunchBridge meets it |
| --- | --- |
| TypeScript everywhere | All application, script and test code is `.ts`/`.tsx`. `npm run typecheck` passes with `tsc --noEmit`. |
| React / Next.js | Next.js 16 App Router, 22 routes (pages and API) |
| Tailwind CSS + component library | Tailwind 4 throughout, with shadcn/ui Button, Input, Field, Select, Card, Badge, Alert, Avatar, DropdownMenu, Pagination, Skeleton and more |
| Responsive design | Layouts work from 375 px to desktop. The navigation collapses into a menu and panels stack on small screens. |
| PostgreSQL | 11 related tables, migrations, a seed script, transactions and row locks |
| Cloud storage | DigitalOcean Spaces upload and signed download, linked to profile and submission records in PostgreSQL. Checked with `npm run storage:check`. |
| Architecture Option A | Server Components for reads, Server Actions for all mutations, Route Handlers for auth, files and SSE |

### Advanced features: three implemented (two required)

**1. User authentication and authorization (Better Auth)**

- Registration and sign-in with email and password. Database-backed sessions. The role (builder or contributor) is fixed at registration.
- The server reads the user and role from the session. Forms never send a user ID, so it cannot be spoofed.
- Access control by role and by ownership:
  - Only a campaign's owner can edit it, see its applicants or decide on them.
  - Only the accepted contributor can submit, and only the builder can review (`FORBIDDEN` otherwise).
  - Collaborations and their images are participant-only (`requireCollaborationParticipant`). Outsiders get **404, not 403**, so they cannot tell that a private workspace exists.
- Protected pages (`/builder`, `/contributor`, `/workspace`, `/profile/edit`) redirect signed-out users to sign-in and return them to an allow-listed page afterward. A signed-in user with the wrong role gets 404.

**2. Real-time functionality (PostgreSQL LISTEN/NOTIFY + Server-Sent Events)**

- Accepting an applicant, submitting a version, requesting changes and approving each send a `NOTIFY` **inside the write transaction**. PostgreSQL delivers it only if the transaction commits, so a rolled-back write is never announced.
- Each server process holds one shared `LISTEN` connection. `/api/delivery/events` streams events over SSE **only to participants** of the affected collaboration.
- The workspace and collaboration pages show **Live updates on** and re-render when the other participant acts. For example, the builder's screen switches to *In review* the moment the contributor submits.
- We chose SSE over WebSockets because updates flow only from server to browser and PostgreSQL already provides the message bus, so no extra service is needed.

**3. File handling and processing (sharp)**

- Rejects files over 5 MB and files that sharp cannot decode.
- Corrects EXIF orientation, so a sideways phone photo appears upright, and **strips metadata, including GPS location**.
- Generates a 480 px **WebP thumbnail**, used in portfolios and submission history.
- Writes both objects before the asset becomes `ready`. A failed write leaves a pending row for cleanup, not a half-finished submission.
- Assets attach to a profile or submission **inside the owning transaction** after owner, readiness and context checks. A failed attachment rolls back the whole submission.

### Additional engineering beyond the requirements

- **Double-booking protection with a live race lab.** `/demo/double-booking` fires 2–6 simultaneous accepts at a one-slot, CA$75 campaign. With the row lock, exactly one succeeds and the rest get `CAMPAIGN_FULL`. With the lock removed, every request succeeds and the budget is overspent. It runs only against a local database.
- **Versioned delivery workflow.** `awaiting_submission → in_review → changes_requested → in_review → approved`. Earlier versions and their feedback stay visible to both participants. A stale tab gets `INVALID_STATE` instead of creating a duplicate.
- **Payments ledger.** Per-part pay, a campaign budget with a 10% platform fee, pay reserved in the acceptance transaction, and `reserved → due → paid` tracking on both dashboards. Money itself moves outside the platform, as planned in the proposal.
- **Discovery.** A product feed, campaign list and contributor directory, with URL-based filters and stable pagination.

## User Guide

Sample accounts use the password you set as `DEMO_PASSWORD` (see [Development Guide](#development-guide)).

| Account | Role | Use it to see |
| --- | --- | --- |
| `builder-1@example.test` (Maya Chen) | Builder | Receipt Relay and Notebook campaigns, applicants, reviews, payments |
| `builder-2@example.test` | Builder | Palette Bench (quote-based UGC), Trail Cache (full beta) |
| `creator-1@example.test` (Alex Kim) | Contributor | Workspace and collaborations with builder-1 |
| `tester-4@example.test` | Contributor | Earnings on the contributor dashboard |
| `tester-2@example.test` | Contributor | An outsider to builder-1's workspace (gets 404) |

The home page lists products that are recruiting, with platform and category filters.

![Home page with the product feed and filters](docs/screenshots/01-home.png)

### As a builder

1. **Sign up** at `/sign-up` and choose *Builder*, or sign in as `builder-1@example.test`.
2. **Add a product** from the builder dashboard via **Manage products** (`/builder/products`).
3. **Create a campaign** with **New campaign** on the dashboard. Choose *Beta testing* or *UGC*, then set the platform, category, brief, deadline and slots. Save it as a draft, then **Publish** it.
4. **Set pay** (optional) on the campaign page. Add up to five parts. The budget shows pay × slots plus the 10% platform fee. Leave pay unset to accept quotes instead.
5. **Review applicants** from the dashboard (**N pending applications**). Click **Accept** or **Reject**. Accepting opens a private collaboration and reserves the contributor's pay.
6. **Review work** in **Workspace → collaboration**. Click **Request changes** (feedback required) or **Approve**.
7. **Record payment** for approved work with **Mark paid** on the builder dashboard. It moves from *owed* to *paid*.

The builder dashboard shows active collaborations, what each contributor is paid or owed, and each campaign's pending applications.

![Builder dashboard with collaborations, payments and campaigns](docs/screenshots/03-builder-dashboard.png)

A campaign page combines the editor, the pay plan and budget, payment records, and the applicants with **Accept** and **Reject**.

![Campaign page with pay and budget, payments, and applicants](docs/screenshots/04-campaign-applicants.png)

Reviewing a submission: the builder approves or requests changes. Earlier versions, their images and their feedback stay in the history.

![Reviewing version 2 with version 1 and its feedback in the history](docs/screenshots/06-review-version-2.png)

### As a contributor

1. **Sign up** and choose *Contributor*, or sign in as `creator-1@example.test`.
2. **Edit your profile** at `/profile/edit`. Add a bio, interests, platforms, portfolio links and images. Your profile appears in the public **Contributors** directory.
3. **Find campaigns** on the home page product feed or at `/campaigns`. Filter by type, platform and category.
4. **Apply** from a campaign page with a short pitch and, where the campaign takes quotes, a price.
5. **Deliver work** at **Workspace → collaboration**. Beta campaigns take a written report. UGC campaigns take an HTTP(S) content link. Drag images onto **Add images** and wait for the thumbnail, then click **Submit version N**.
6. **Revise** when the builder requests changes. Their feedback appears live under the version it addresses.
7. **Track earnings** on the contributor dashboard (reserved, owed, paid).

The workspace lists every collaboration the contributor is part of.

![Contributor workspace](docs/screenshots/05-contributor-workspace.png)

<img src="docs/screenshots/10-mobile-collaboration.png" alt="Collaboration page on a 390 px phone screen" width="300">

*The same collaboration on a 390 px phone screen: the navigation collapses into **Menu** and the panels stack.*

### Trying the key behaviours

- **Real time:** open the same collaboration in two browser profiles, as `builder-1` and `creator-1`. Both show **Live updates on**. Act in one and watch the other update.
- **Private files:** click a submission thumbnail. The new tab's address carries an expiry and a signature.
- **Authorization:** copy a workspace URL and open it as `tester-2@example.test`. You get **Page not found**.
- **Double booking:** open `/demo/double-booking` and run the race.


After approval, the payment becomes due, and the full history stays readable to both participants:

![Approved collaboration with payment due and full version history](docs/screenshots/07-approved-history.png)

An account that isn't a participant gets the same 404 as a page that doesn't exist:

![Outsider sees Page not found](docs/screenshots/08-outsider-404.png)

The double-booking lab, after a run: with the row lock one of three requests wins; without it all three win and the budget is overspent by CA$150.

![Double-booking lab comparing locked and unlocked accepts](docs/screenshots/09-double-booking-lab.png)

## Development Guide

### Prerequisites

- **Node.js 22.13+** and npm
- **PostgreSQL** running locally on any OS (the team develops on version 18)
- Optional: a DigitalOcean Spaces bucket. Without one, images are stored in `./.storage`.

### 1. Install and configure

```sh
git clone https://github.com/Betterbecareful/ece1724-project.git
cd ece1724-project
npm ci
createdb -h localhost -p 5432 -U YOUR_ROLE launchbridge
cp .env.example .env.local
```

Replace `YOUR_ROLE` with a local PostgreSQL role that can create databases, and adjust the host and port if needed. Use the same connection details in `DATABASE_URL`. On Windows, use `Copy-Item .env.example .env.local` in PowerShell. Fill in `.env.local` in the repository root.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Your local database URL, for example `postgresql://YOUR_ROLE@localhost:5432/launchbridge` if your server allows passwordless local connections |
| `BETTER_AUTH_URL` | `http://localhost:3000` |
| `BETTER_AUTH_SECRET` | 32+ random characters (`openssl rand -hex 32`) |
| `DEMO_PASSWORD` | Any password of at least 12 characters, used to sign in to all sample accounts |
| `SPACES_*` | Leave `SPACES_BUCKET` empty for local storage, or see step 3 |

Local testing uses your own PostgreSQL configuration and locally generated auth values. With `SPACES_BUCKET` empty, `./.storage` backs uploads, thumbnails, and signed downloads. To verify the DigitalOcean Spaces integration, use your own bucket and follow step 3. The video demo also shows the cloud workflow.

### 2. Initialize the database and run

```sh
npm run db:migrate   # applies src/db/migrations in order
npm run db:seed      # sample builders, contributors, campaigns, collaborations, images, payouts
npm run dev          # http://localhost:3000
```

To replay the walkthrough from the initial sample data, run `npm run db:reset` against a disposable local demo database, then sign in again. It deletes the database's public schema and `./.storage` before migrating and seeding again. Ordinary `npm run db:seed` reruns preserve existing records and edits.

**macOS shortcut.** On a fresh checkout with Homebrew PostgreSQL (`brew install postgresql@18`), `./start.sh` installs dependencies, runs a project-local PostgreSQL cluster in `.data/postgres`, writes `.env.local`, migrates, seeds and starts the app. Use the address and password printed in the terminal. On Windows and Linux, use the manual steps above.

### 3. Cloud storage (DigitalOcean Spaces)

1. Create a Spaces bucket in Toronto (`tor1`) with file listing **restricted**. It needs no CDN and no CORS rule: the server uploads every image, and browsers read only through signed URLs.
2. Under **Spaces Object Storage → Access Keys**, create a limited key with read, write and delete on that bucket only.
3. In `.env.local`, set `SPACES_BUCKET`, `SPACES_KEY` and `SPACES_SECRET`. `SPACES_ENDPOINT` and `SPACES_REGION` default to Toronto.
4. Run `npm run storage:check`. It uploads a test object, downloads it through a signed URL, confirms that an unsigned URL is **refused**, and deletes the object.
5. Restart `npm run dev`. A fresh `npm run db:seed` writes the sample images to the bucket. `npm run storage:push-local` copies images already in `./.storage` to the bucket.

### 4. Verify

**Automated checks**

Use a migrated local database in `.env.local` for both suites. The first test command below explicitly loads that file. Plain `npm test` only runs the rule and contract checks if `DATABASE_URL` is absent from the shell, even when it is present in `.env.local`.

```sh
npm run typecheck
npm exec -- tsx --env-file=.env.local --test "tests/*.test.ts"
npm run test:db
npm run build
```

| Test file | What it proves |
| --- | --- |
| `tests/delivery-rules.test.ts` | Status transitions, beta vs UGC submission validation, feedback rules |
| `tests/contracts.test.ts` | Seeded fixtures match cross-feature contracts. Sign-in redirects only to allowed pages. Currency and budget arithmetic. |
| `tests/storage-config.test.ts` | Local-vs-Spaces selection. Missing credentials are reported without leaking secrets. |
| `tests/recruitment.db.test.ts` | Applying, deadlines, duplicates, and a real race for the last slot |
| `tests/double-booking.db.test.ts` | Locked vs unlocked accept race and budget overspend |
| `tests/delivery.db.test.ts` | Submit, revise, approve. Stale-version and outsider rejections. Concurrent submits create one version. |
| `tests/payments.db.test.ts` | Pay reserved at acceptance, only approved work payable, double-click records one payment |
| `tests/db/portfolios.test.ts` | Oversized and undecodable uploads, orientation, thumbnails, rollback on failed attachment, private access |

**Manual verification of key workflows** (after `npm run db:reset`):

1. Sign in as `builder-1@example.test` in one browser profile and `creator-1@example.test` in another. Open `/workspace` in the contributor's profile and wait for **Live updates on**.
2. In the builder's profile, open the Receipt Relay beta campaign at `/builder/campaigns/beta-3` and accept Alex Kim. Alex's workspace shows the new collaboration without a reload. Open the collaboration in both profiles.
3. As Alex, write a short beta report and attach [`faded-receipt.jpg`](docs/demo/faded-receipt.jpg). Wait for the thumbnail and submit version 1. The builder's page changes to *In review*, and the photo appears upright.
4. Request changes, submit version 2, then approve. Refresh: version 1, its photo and its feedback are still in the history, read back from PostgreSQL.
5. Open the workspace URL as `tester-2`. You get 404.
6. Run `/demo/double-booking`, or `npm run demo:race -- 4 400` in a terminal.

The timed presentation run sheet is in [docs/demo.md](docs/demo.md).

## Deployment Information

- **Live URL:** [https://launchbridge.chengqili.com/](https://launchbridge.chengqili.com/). Create your own builder or contributor account at `/sign-up` to try it. The seeded sample accounts use a hosted password that is not published here.
- **Platform:** DigitalOcean App Platform, Toronto region, described by [`.do/app.yaml`](.do/app.yaml) and deployed from the `deploy/digitalocean` branch.
- **Build:** the [Dockerfile](Dockerfile) builds the app once. A `PRE_DEPLOY` job runs `npm run db:migrate && npm run db:seed` with `DEMO_SEED=hosted` to add any missing sample data. The web service then runs `next start`.
- **Database:** DigitalOcean Managed PostgreSQL. The app verifies the server certificate against `DATABASE_CA_CERT`.
- **Storage:** the private `launchbridge-g22` Spaces bucket.
- **Secrets:** `BETTER_AUTH_SECRET`, `DEMO_PASSWORD`, `SPACES_KEY` and `SPACES_SECRET` are encrypted settings in the DigitalOcean console and are never committed.
- **Note:** the double-booking lab runs only against a local database, so `/demo/double-booking` returns 404 on the hosted site. Run it locally instead.

## Video Demo

**[Watch the demo (2 min 58 sec)](Demo.mp4)**

The video walks through the main user flow (campaign → application → acceptance → versioned delivery → review), live updates between two users, image upload to Spaces with signed downloads, access control, the double-booking race, and payments.

## AI Assistance and Verification

AI tools were used as an assistant. The team made the design decisions and verified every result. Concrete interactions are in [ai-session.md](ai-session.md).

**Where AI contributed**

- **Scoping (proposal stage):** AI suggested adding beta-testing campaigns alongside UGC. We adopted it as one shared campaign workflow rather than two systems. AI also compared separate React/Express against full-stack Next.js. We chose Next.js to reduce integration overhead for a three-person team.
- **Implementation and documentation:** Claude Code assisted with the contributor portfolios and media feature (commit `2e48a2a`). AI also reviewed the repository against the final-deliverable checklist and helped draft this report. Every claim was checked against the code before it was kept.

**A representative limitation:** the AI's architecture comparison was generic. It weighed deployability against API overhead but ignored our team size, timeline, and the fact that our features must commit together in one database transaction. We made that evaluation ourselves and verified it with the PostgreSQL rollback and race tests. See [AI interaction record, Session 2](ai-session.md#session-2-choosing-the-architecture).

**How correctness was verified**

- PostgreSQL integration tests for every concurrency rule: the last-slot race, stale versions, concurrent submits, and double payment.
- The double-booking lab, which runs the same race with and without the lock, plus `npm run demo:race`.
- `npm run storage:check` against the real Spaces bucket, including confirming that unsigned access is refused.
- Manual two-browser runs of the full workflow (above), the 375 px layout, and outsider access.
- A clean checkout with Node.js 25.6.1, npm 11.9.0, and PostgreSQL 18.6 passed `npm run typecheck`, `npm run build`, and all 50 tests in the [verification steps](#4-verify).

## Individual Contributions

Each member owned one feature end to end (UI, server operations, tables, tests) behind a typed contract, following the [parallel work plan](docs/architecture.md#parallel-work-plan).

> **Note for git history:** Chengqi Li commits as *William Lee* / *William Li*. Hassan Sohail commits under two email addresses (personal and GitHub no-reply).

**Chengqi Li: platform, campaign recruitment, payments, deployment**

- Project scaffold: Next.js and Tailwind setup, route layout, Better Auth integration, PostgreSQL pool, migration runner, seed and reset scripts.
- Campaign recruitment: products, campaign creation and publishing, product feed and discovery filters, applications, and the locked acceptance transaction.
- Payments: pay plans, budgets, reserved payouts, payment records and dashboard earnings.
- The double-booking lab and race script, the shadcn/ui restyle, and DigitalOcean App Platform deployment (Dockerfile, app spec, `start.sh`).
- Primary author of the proposal and architecture documents.

**Siddharth Joshi: contributor portfolios and media**

- Portfolio and `assets` schema, contributor directory, public profiles, and the profile editor with `saveProfile` in one transaction.
- The upload route `POST /api/assets`: 5 MB and decodability checks, sharp orientation fix and metadata stripping, WebP thumbnails, and pending-row cleanup.
- Spaces and local storage adapters, and `GET /api/assets/[assetId]` with 5-minute signed redirects and participant-only access to private images.
- `attachAssets`, which attaches images inside the owning profile or submission transaction, plus image upload and previews in the delivery workspace.
- PostgreSQL portfolio and media tests. Initial team reasoning in the proposal, and presentation slides.

**Hassan Sohail: delivery, review, and real-time updates**

- Submissions and reviews schema, and workflow rules for status transitions and per-type validation.
- Submit and review transactions with collaboration row locks, version checks and full version history.
- Real-time updates: `NOTIFY` inside write transactions, a shared `LISTEN` connection, the participant-filtered SSE endpoint and the `LiveUpdates` client component.
- The workspace and collaboration pages, delivery queues, and the shadcn/ui Textarea, Card and Badge components.
- PostgreSQL delivery workflow tests. The AI-exploration section of the proposal, and presentation slides.

## Lessons Learned and Concluding Remarks

- **Let the database enforce invariants.** Checking capacity in application code was not enough: our race lab shows the overbooking clearly. A row lock plus unique constraints made correctness independent of timing, and the tests prove it.
- **Contracts before code made parallel work possible.** Defining typed ports (`openAcceptedCollaboration`, `attachAssets`, `requireCollaborationParticipant`) and a shared fixture early let each member build and test alone, and integration happened inside one transaction instead of through rework.
- **Announce only committed state.** Sending `NOTIFY` inside the transaction removed a whole class of "ghost update" bugs, and it let us add real-time updates without a separate message service.
- **Privacy is in the details.** Returning 404 instead of 403, stripping GPS metadata from photos, and serving files only through short-lived signed URLs each took little code but needed deliberate decisions.
- **Keep a local fallback for every cloud dependency.** The `./.storage` adapter and a local-only race lab kept development and grading possible without shared credentials.

**Known limitations and future work:** reserved pay is not yet released automatically when a campaign closes before delivery. Payments are recorded rather than processed. Live updates are not replayed: a page re-reads its data whenever its stream reconnects, but if the server's own `LISTEN` connection drops, changes in that one-second window reach open pages only on their next update or refresh. Persisted events with `Last-Event-ID` would close that gap.

LaunchBridge met its objectives: one coherent workflow from campaign to paid, approved work, correct under concurrent use, with private files and live collaboration. The project taught us that building a full-stack system is mostly about the boundaries: between features, between client and server, and between the application and the database.
