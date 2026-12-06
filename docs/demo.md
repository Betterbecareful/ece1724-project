# Live demo run sheet

The live demo for the December 4 presentation. It runs about two minutes and covers slide 16 ("Now let's see it running"), with one recruitment step added at the start.

The presentation may show only work finished by November 26, 2026. Run the demo from the `demo/nov26-presentation` branch. It combines campaign recruitment (`f541b8f`) with contributor portfolios and media (PR #3). Payments and the double-booking race lab were built later, so they are not on this branch and stay out of the demo.

## The story

Maya Chen (`builder-1`) runs a beta test for Receipt Relay. Alex Kim (`creator-1`) has applied. Maya accepts Alex. Alex reports that a faded receipt does not scan and attaches a photo. Maya asks for details, Alex revises, and Maya approves. Then an outsider pastes the workspace link and gets a 404.

The demo follows the product's promise, from a published campaign to approved work, and uses every core requirement on the way.

## Before the talk

Allow 20 minutes on the presenting laptop.

1. Check out `demo/nov26-presentation`, then run `npm ci`.
2. In `.env.local`, set `DATABASE_URL`, `BETTER_AUTH_URL=http://localhost:3000`, `BETTER_AUTH_SECRET`, `DEMO_PASSWORD`, and the `SPACES_*` values for the team bucket. Without `SPACES_BUCKET`, images go to `./.storage` and the download link is a signed local URL rather than a Spaces address.
3. Run `npm run db:reset`. It empties the local database and image store, applies migrations, and loads the demo data. It refuses to run against anything except a local database.
4. Run `npm run build`, then `npm start`. A production server has no first-visit compile pause and no Next.js dev button on screen.
5. Open the windows in the screen layout below and sign in with the `DEMO_PASSWORD`. Both main windows should show **Live updates on**.
6. Zoom both browsers to 125%, turn on Do Not Disturb, and open a Finder window on `docs/demo/faded-receipt.jpg`.
7. Put the three texts from [Text to paste](#text-to-paste) in a notes window.

A rehearsal uses up the demo state, because Alex gets accepted and the work gets approved. After the last rehearsal, run `npm run db:reset` again. The reset also signs everyone out, so sign in again afterward.

## Screen layout

| Window | Account | Open at |
| --- | --- | --- |
| Left, browser profile A | `builder-1@example.test` (Maya Chen) | `/builder`, then click **2 pending applications** on Receipt Relay |
| Right, browser profile B | `creator-1@example.test` (Alex Kim) | `/workspace` |
| Third, private window (hidden until step 4) | Signed out | `/sign-up` |

Two browser profiles are needed because each one holds one sign-in. A second tab in the same profile shares the session.

## Run sheet

Times are from the moment the demo starts. The prompts are reminders, not lines to read.

| Time | Who clicks | Do this | The room sees | Prompt |
| --- | --- | --- | --- | --- |
| 0:00 | Left | Click **Accept** on Alex Kim. | Alex's row moves below Priya's and shows **Open collaboration**. On the right, Receipt Relay appears at the top of Alex's workspace with "A new collaboration was added". | Recruitment hands off to delivery. Accepting locks the campaign row, takes a slot, and opens the private workspace in one transaction. The commit's notification reaches Alex's browser over Server-Sent Events. |
| 0:10 | Both | Left clicks **Open collaboration**. Right clicks the Receipt Relay row. | Both show the agreed brief and **Live updates on**. | Same workspace, two people. |
| 0:15 | Right | Paste the version 1 report. Drag `faded-receipt.jpg` from Finder onto **Add images**. Wait for the thumbnail, then click **Submit version 1**. | The thumbnail appears upright. The left window changes by itself to **In review**, with version 1 and its photo. | The phone saved this photo sideways. On the server, Sharp rotates it, strips EXIF data including location, and makes a 480 px WebP thumbnail. Both files reach Spaces before the row becomes ready. The submit is a Server Action: Zod check, then one transaction. |
| 0:45 | Left | Paste the feedback and click **Request changes**. | On the right, the feedback appears under version 1 and the button reads **Submit version 2**. | Real time works in both directions. |
| 0:55 | Right | Paste the version 2 report and click **Submit version 2**. | The left window shows **Review version 2**. | Versions are numbered in PostgreSQL. A second tab on an old version gets an error instead of a duplicate. |
| 1:05 | Left | Click **Approve**, then refresh once. | Both windows show **Approved**. After the refresh, version 1 with its photo and feedback is still in the history. | It's stored in PostgreSQL, not just on screen. |
| 1:15 | Left | Cmd-click the version 1 photo. | A new tab opens the full image. The address carries an expiry and a signature. | Every image link points at our route. It checks that you are a participant, then redirects to a signed link that expires in 5 minutes. |
| 1:30 | Left, then third | Copy the workspace address. In the private window, create an account: Riley, contributor, `riley@example.test`. Paste the address. | **Page not found**. | Signed in, but not a participant. We return 404, not 403, so an outsider can't tell the workspace exists. The same applies to its images. |
| 1:50 | Third | Drag the window narrow for three seconds. | The links collapse into a **Menu** button and the panels stack. | One Tailwind layout from 375 px to desktop. |
| 2:00 | | Hand back to the speaker. | | |

## Text to paste

Version 1 report:

> Scanned two receipts. The crisp one exported correctly. The faded bakery receipt did not scan (photo attached), so its $34.47 total is missing from the CSV.

Feedback on version 1:

> Thanks! Which iOS version, and did the faded receipt fail on every try?

Version 2 report:

> iPhone 15, iOS 18.1. The faded receipt failed on all three tries; the crisp one scanned the first time. The CSV is $34.47 short.

## If something goes wrong

| Problem | Do this |
| --- | --- |
| A window stays on **Connecting…** | Refresh that window. If it still does not connect, keep going and refresh after each step. Every change is saved, so the page shows it after a refresh. |
| The accept fails, or the talk is running late | Skip the first two rows. Open the seeded Notebook workspace in both windows (**Workspace**, then Notebook) and start at 0:15. |
| The upload shows an error | Click **Remove**, submit the text alone, and point to the upload clip in the backup video. |
| Still behind at 1:15 | Skip the download row and mention the signed link while signing up the outsider. |
| Nothing responds | Play the backup recording. |

## Quick answers for Q&A

| Question | Answer |
| --- | --- |
| What if two builders accept the last slot at once? | Accepting locks the campaign row, then counts slots. The second request waits, sees no slots left, and its applicant stays pending. `tests/recruitment.db.test.ts` runs that race against PostgreSQL. |
| What if Alex submits twice from an old tab? | Each submit carries the version Alex last saw. A stale submit gets `INVALID_STATE` and writes nothing. A unique key on (collaboration, version) backs this up. |
| Why Server-Sent Events, not WebSockets? | Updates only go from server to browser. PostgreSQL `LISTEN/NOTIFY` already delivers them, so there is no extra service. |
| How do you stop someone faking a user ID? | Forms never send one. The server reads the user and role from the session row. |
| Where do images live? | In a private Spaces bucket. PostgreSQL stores who owns each image and which submission or profile it belongs to. |
| What's left before December 6? | Link applicants to their portfolios, add per-part pay and budgets, deploy, and finish the report and video. |
