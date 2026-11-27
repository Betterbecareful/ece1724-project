# LaunchBridge

ECE1724 project by Chengqi Li, Siddharth Joshi, and Hassan Sohail.

LaunchBridge helps product launchers and indie developers find their first users, recruit beta testers, and connect with UGC influencers who create launch content. The proposal defines campaign workflows for structured beta testing and promotional content.

[Project proposal](ProjectProposal.md)

[System architecture and interface contracts](docs/architecture.md) maps each screen to its server operations, database records, and transaction rules. The [parallel work plan](docs/architecture.md#parallel-work-plan) lists each teammate’s deliverables, independent demo, and integration responsibilities.

## Run locally

Use Node.js 22.13 or newer, npm, and a local PostgreSQL database. From a fresh checkout, install dependencies and create the database.

```sh
npm ci
createdb launchbridge
cp .env.example .env.local
```

Set `DATABASE_URL` for your PostgreSQL user. Set `BETTER_AUTH_SECRET` to a random value of at least 32 characters (`openssl rand -hex 32`). Set `DEMO_PASSWORD` to a local password of at least 12 characters for the sample accounts. Apply migrations, load the sample data, and start the app.

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Open [LaunchBridge locally](http://localhost:3000). Sign in as `creator-1@example.test` or `builder-1@example.test` to open the seeded beta workspace. `tester-2@example.test` is outside that collaboration. Data comes from PostgreSQL. The seed creates sample records once and preserves existing edits on reruns.

## Module directory

| Feature | Owner | Working starting point | Next deliverable |
| --- | --- | --- | --- |
| [Campaign recruitment](src/features/recruitment/README.md) | Chengqi Li | Product and campaign management, public discovery, application decisions, and role dashboards linked to private collaborations | Connect applicant summaries to portfolio detail pages when those routes land |
| [Contributor portfolios and media](src/features/portfolios/README.md) | Siddharth Joshi | Filterable public contributor directory | Edit a portfolio, upload an image, and serve authorized previews |
| [Delivery and review](src/features/delivery/README.md) | Hassan Sohail | Submit → request changes → approve with version history, live updates over Server-Sent Events, delivery queues, and PostgreSQL workflow tests | Connect `attachAssets` and attachment previews once the asset store lands |

The scaffold supplies the shared [route layout](src/app/README.md), [Better Auth session helper](src/platform/auth/server.ts), and [PostgreSQL connection and migration runner](src/db/README.md). Each owner extends their feature’s screens, server operations, tables, and tests. The builder and contributor dashboards compose recruitment summaries and delivery queues.

## Interface comments

Write English TSDoc on exported feature operations and cross-feature function types. Use `@param` for each input, including identity source, units, and optional behavior when relevant. Use `@returns` for the consumer-visible result and expected empty or rejected cases. Use `@throws` for errors that propagate. Expected failures returned as data belong under `@returns`. For a write, state the side effect and who owns the transaction. Keep layout markup and local implementation details free of repetitive comments. See the [workspace query](src/features/delivery/queries.ts) and [attachment contract](src/features/portfolios/contract.ts).

Run `npm test`, `npm run typecheck`, and `npm run build` to check the application. Set `DATABASE_URL` to a migrated test database so `npm test` includes the PostgreSQL workflow tests. The [architecture guide](docs/architecture.md) describes the interfaces and integration acceptance cases.
