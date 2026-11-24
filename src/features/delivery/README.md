# Collaborations, submissions, and reviews

**Owner** Hassan owns the workspace, submissions, history, and both the review controls and their server operations.

Own the private workspace and its submission and review sections on both dashboards. The starter implements participant-scoped reads on `/workspace` and `/collaborations/[collaborationId]`. Start with [the working query](queries.ts) and [the collaboration creation contract](contract.ts). The local seed already includes an accepted beta application. Versioned submissions and review actions are the next deliverables.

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
