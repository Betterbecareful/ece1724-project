# LaunchBridge

ECE1724 project by Chengqi Li, Siddharth Joshi, and Hassan Sohail.

LaunchBridge helps product launchers and indie developers find their first users, recruit beta testers, and connect with UGC influencers who create launch content. The proposal defines campaign workflows for structured beta testing and promotional content.

[Project proposal](ProjectProposal.md)

[System architecture and interface contracts](docs/architecture.md) maps each screen to its server operations, database records, and transaction rules. The [parallel work plan](docs/architecture.md#parallel-work-plan) lists each teammate’s deliverables, independent demo, and integration responsibilities.

## Run locally

On macOS with Node.js 22.13+ and Homebrew PostgreSQL (`brew install postgresql@18`), run `./start.sh` to install dependencies, migrate and seed PostgreSQL, and start Next.js. The script keeps its database in `.data/postgres`, writes `.env.local` on the first run, and prints the sample sign-in. Press Ctrl-C to stop the app and the database it started. Run `./start.sh --help` for startup options.

For manual setup, install dependencies and create the database from a fresh checkout.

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

Open [LaunchBridge locally](http://localhost:3000). Sign in as `creator-1@example.test` or `builder-1@example.test` to open the seeded beta workspace. `tester-2@example.test` is outside that collaboration. Data comes from PostgreSQL. The seed creates sample records once and preserves existing edits on reruns. `npm run db:reset` empties a local database and image store, then migrates and seeds again. The [live demo run sheet](docs/demo.md) walks through the presentation demo.

### Image storage on DigitalOcean Spaces

Uploaded images go to `./.storage` until `SPACES_BUCKET` is set. To store them in DigitalOcean Spaces:

1. In the DigitalOcean control panel, create a Spaces bucket in Toronto (`tor1`) with file listing restricted. It needs no CDN and no CORS rule: the server uploads every image, and browsers read objects only through 5-minute signed URLs.
2. Under **Spaces Object Storage → Access Keys**, create a key with limited access: read, write, and delete on that bucket only.
3. In `.env.local`, set `SPACES_BUCKET` to the bucket name and `SPACES_KEY` and `SPACES_SECRET` to the key. `SPACES_ENDPOINT` and `SPACES_REGION` default to Toronto in `.env.example`; change both for another region.
4. Run `npm run storage:check`. It uploads a test object, downloads it through a signed URL, confirms that an unsigned URL is refused, and deletes it.

Restart `npm run dev` after changing these values. A fresh `npm run db:seed` writes the sample images to the bucket. For a database that already holds images in `./.storage`, `npm run storage:push-local` copies them to the bucket under the same keys. `npm run db:reset` empties only the database: objects already in a bucket stay there, unreferenced.

### Double-booking demo

Accepting an applicant locks the campaign row (`SELECT … FOR UPDATE`) before counting the remaining slots, so two builders' simultaneous accepts cannot both take the last slot. Three ways to show it:

- **Race lab.** Open [/demo/double-booking](http://localhost:3000/demo/double-booking) and run the race. It fires 2–6 simultaneous accepts at a one-slot, CA$75 campaign twice: through `decideApplication`, and through the same check-then-write with the lock removed. With the lock, one request is accepted and the rest wait, then receive `CAMPAIGN_FULL`. Without it, every request is accepted and each reserves CA$75, so three requests overspend the budget by CA$150. Each run uses temporary records and deletes them. The lab runs only when `DATABASE_URL` points at localhost.
- **Terminal.** `npm run demo:race -- 4 400` prints the same comparison for 4 requests that each spend 400 ms writing.
- **Seeded campaigns.** As `builder-1@example.test`, Notebook (UGC) and Receipt Relay (beta, last of 3 slots) each have two pending applicants for one slot. As `builder-2@example.test`, Palette Bench (UGC) has three, and Trail Cache's offline-sync beta is already full. Open a campaign's applicants in two tabs and accept a different applicant in each. The second tab reports that no slots remain, and its applicant stays pending.

### Payments

Builders set what each tester or creator earns, part by part, on the campaign page. The budget multiplies each part by the slot count and adds a 10% platform fee. Accepting an applicant reserves their pay in the same transaction that takes the slot. Approved work becomes due, and the builder records the payment, which is made outside LaunchBridge. As `builder-1@example.test`, the dashboard shows Priya paid and Jordan owed for Receipt Relay. As `tester-4@example.test`, the dashboard shows Priya's earnings. See [Payments](src/features/payments/README.md).

## Hosted demo

The `deploy/digitalocean` branch runs on DigitalOcean App Platform in Toronto, described by [`.do/app.yaml`](.do/app.yaml). The [Dockerfile](Dockerfile) builds the app once. A pre-deploy job uses that image to apply migrations and add any missing sample data (`DEMO_SEED=hosted` lets the seed run against the hosted database). The web service then runs `next start`. The database is a DigitalOcean PostgreSQL instance. The app verifies its certificate against `DATABASE_CA_CERT`. Images go to the `launchbridge-g22` Spaces bucket. `BETTER_AUTH_SECRET`, `DEMO_PASSWORD`, `SPACES_KEY` and `SPACES_SECRET` are encrypted settings in the DigitalOcean console. The double-booking lab runs only against a local database, so the hosted site shows its notice instead.

## Module directory

| Feature | Owner | Working starting point | Next deliverable |
| --- | --- | --- | --- |
| [Campaign recruitment](src/features/recruitment/README.md) | Chengqi Li | Product and campaign management, public discovery, application decisions, and role dashboards linked to private collaborations | Connect applicant summaries to portfolio detail pages when those routes land |
| [Contributor portfolios and media](src/features/portfolios/README.md) | Siddharth Joshi | Filterable public contributor directory | Edit a portfolio, upload an image, and serve authorized previews |
| [Payments](src/features/payments/README.md) | Chengqi Li | Per-part pay and campaign budgets, pay reserved at acceptance, payment records, and earnings on both dashboards | Release reserved pay when a campaign closes before the work is delivered |
| [Delivery and review](src/features/delivery/README.md) | Hassan Sohail | Submit → request changes → approve with version history, live updates over Server-Sent Events, delivery queues, and PostgreSQL workflow tests | Connect `attachAssets` and attachment previews once the asset store lands |

The scaffold supplies the shared [route layout](src/app/README.md), [Better Auth session helper](src/platform/auth/server.ts), and [PostgreSQL connection and migration runner](src/db/README.md). Each owner extends their feature’s screens, server operations, tables, and tests. The builder and contributor dashboards compose recruitment summaries and delivery queues.

## Interface comments

Write English TSDoc on exported feature operations and cross-feature function types. Use `@param` for each input, including identity source, units, and optional behavior when relevant. Use `@returns` for the consumer-visible result and expected empty or rejected cases. Use `@throws` for errors that propagate. Expected failures returned as data belong under `@returns`. For a write, state the side effect and who owns the transaction. Keep layout markup and local implementation details free of repetitive comments. See the [workspace query](src/features/delivery/queries.ts) and [attachment contract](src/features/portfolios/contract.ts).

Run `npm test`, `npm run typecheck`, and `npm run build` to check the application. Set `DATABASE_URL` to a migrated test database so `npm test` includes the PostgreSQL workflow tests. The [architecture guide](docs/architecture.md) describes the interfaces and integration acceptance cases.
