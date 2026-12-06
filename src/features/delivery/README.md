# Collaborations, submissions, and reviews

**Owner** Hassan owns the workspace, submissions, history, and both the review controls and their server operations.

Own the private workspace and its submission and review sections on both dashboards. `/workspace` lists the viewer's collaborations and a delivery queue of items waiting on them. `/collaborations/[collaborationId]` shows the agreed brief, the viewer's next step (submit, revise, review, or wait), and the full version history with the feedback attached to each version.

## Implementation

| File | Contents |
| --- | --- |
| [`workflow.ts`](workflow.ts) | Zod input schemas, content validation by campaign type, status transitions, and the shared `DeliveryResult` type. No database access, so it is unit-tested directly. |
| [`collaborations.ts`](collaborations.ts) | `openAcceptedCollaboration`, `lockCollaboration`, and `requireCollaborationParticipant`. |
| [`submissions.ts`](submissions.ts) | `submitWork` and `reviewSubmission`, each one transaction that locks the collaboration row first. |
| [`events.ts`](events.ts) | `notifyDeliveryEvent` queues a PostgreSQL `NOTIFY` inside the write transaction, so only committed changes are announced. `subscribeToDeliveryEvents` shares one `LISTEN` connection per server process. |
| [`/api/delivery/events`](../../app/api/delivery/events/route.ts) | Server-Sent Events stream. Requires a session and forwards an event only to participants of that collaboration. The workspace and collaboration pages use [`LiveUpdates`](../../app/_components/live-updates.tsx) to re-render when the other participant acts. |
| [`queries.ts`](queries.ts) | `listWorkspaces`, `getCollaboration`, and `listDeliveryTasks` for the dashboard queues. |
| [`002_submissions_reviews.sql`](../../db/migrations/002_submissions_reviews.sql) | `submissions` with unique `(collaboration_id, version)` and `reviews` with unique `submission_id`. |

Operations return `{ ok: true, data }` or `{ ok: false, code, fieldErrors? }`. Besides the shared codes, delivery returns `FORBIDDEN` when a participant attempts the other side's action, for example a builder submitting work. Outsiders always receive `NOT_FOUND`.

Attachments go through the `AttachAssets` port from [portfolios](../portfolios/contract.ts). `submitWorkAction` passes the real `attachAssets` from `portfolios/assets/service.ts`; called without it, `submitWork` falls back to `attachAssetsUnavailable`, which rejects any asset ID. An implementation signals a failed owner, readiness, or context check by throwing `AttachmentRejected`, which `submitWork` reports as `INVALID_INPUT` on `assetIds` after rolling back. `getCollaboration` returns each version's ready `attachmentIds` in display order, and the history shows their thumbnails through `/api/assets/[assetId]`.

Run `npm test` with `DATABASE_URL` set to a migrated database to include [the PostgreSQL workflow tests](../../../tests/delivery.db.test.ts). Without it, only the rule tests run.

## Inputs

| Operation | Inputs |
| --- | --- |
| `openAcceptedCollaboration` | Internal acceptance transaction, application ID, participant IDs, and agreed terms from [applications](../recruitment/applications/README.md) |
| `listWorkspaces` | Verified actor, optional collaboration ID. Returns matching participant-visible summaries or an empty list. |
| `getCollaboration` | Participant session and collaboration ID |
| `requireCollaborationParticipant` | Verified actor and collaboration ID. Returns participant IDs and current status for authorized callers. |
| `submitWork` | Accepted contributor’s session, collaboration ID, latest version shown to the contributor (zero for the first submission), content link for UGC or report text for beta, and optional attachment IDs |
| `reviewSubmission` | Builder’s session, submission ID, decision (`request_changes` or `approve`), and feedback required for a change request |

## Outputs

- A private collaboration with the agreed terms, current status, versioned submissions, and reviews attached to the version they address.
- A submission ID and version after a successful submit. A review ID and updated collaboration status after a successful review.

| Current status | Operation | Next status |
| --- | --- | --- |
| `awaiting_submission` | Submit version 1 | `in_review` |
| `in_review` | Request changes on the current version | `changes_requested` |
| `changes_requested` | Submit the next version | `in_review` |
| `in_review` | Approve the current version | `approved` |

## Acceptance criteria

- An accepted contributor can submit a valid HTTP or HTTPS content link with optional preview images for UGC, or a written report with optional screenshots for beta testing. Each attachment comes from a ready asset in that collaboration.
- Only the contributor can submit, and only the builder can review. A third account receives `NOT_FOUND` on reads and writes.
- Request changes on version 1 and approve version 2. Both participants can still see version 1 and its feedback. Review attempts on an earlier version or writes after approval return `INVALID_STATE`.
- Two concurrent submissions based on the same version create at most one new version. Two concurrent reviews of the same version create at most one review. The new record and status change commit together.
