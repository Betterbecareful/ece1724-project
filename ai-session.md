# AI Interaction Record

Representative AI interactions that shaped LaunchBridge, and what our team did with each. The summary is in the README under [AI Assistance and Verification](README.md#ai-assistance-and-verification).

## Session 1: Scoping the campaign types

### Prompt

*(Paraphrased from our proposal notes.)*

> Our idea is a marketplace where indie app builders hire UGC creators to make launch content. Review the concept: what are we missing, and what are the risks? Builders also need early users and product feedback before launch.

### AI Response

*(Summarized.)*

The AI suggested adding **beta-testing campaigns** alongside UGC campaigns, so a builder could get structured product feedback as well as promotional content from the same platform.

### What Your Team Did With It

- **Useful:** it fit our motivation. Builders struggle to find testers as much as content creators, so we added beta testing as a second campaign type.
- **Adapted:** the suggestion treated beta testing as an extra feature area. Building it as a second system would have doubled the work for three people. We designed **one shared workflow** (campaign → application → collaboration → versioned submission → review) where only the brief and submission fields differ. In the code, `campaigns.type` is `beta` or `ugc`, and applications, collaborations and reviews are shared. The per-type rules live in one place, `src/features/delivery/workflow.ts`: beta requires a written report, and UGC requires an HTTP(S) content link.
- **Verified:** `tests/delivery-rules.test.ts` covers the per-type rules ("UGC submissions require an HTTP or HTTPS content link", "beta submissions require a written report and reject links"). `tests/delivery.db.test.ts` runs submit → request changes → approve against PostgreSQL. We also ran both types by hand on the seeded Receipt Relay (beta) and Notebook (UGC) campaigns.

## Session 2: Choosing the architecture

### Prompt

*(Paraphrased from our proposal notes.)*

> For this project, should we build a React frontend with a separate Express REST API, or one Next.js App Router application with Server Components, Server Actions and Route Handlers? Compare the trade-offs.

### AI Response

*(Summarized.)*

A separate backend keeps frontend and API independently deployable, but needs a documented REST API between them. A unified Next.js app keeps one TypeScript codebase and avoids that extra API layer.

### What Your Team Did With It

- **Limitation:** the comparison was generic. It didn't consider our team size, our timeline, or the fact that our features have to commit together in one database transaction. That was the deciding factor, and we had to work it out ourselves.
- **Decision:** we chose **full-stack Next.js (Option A)**. Accepting an applicant must take a campaign slot, open the collaboration and reserve pay atomically. That spans recruitment, delivery and payments. In one codebase the features share TypeScript contracts (`openAcceptedCollaboration`, `attachAssets`, `requireCollaborationParticipant`) and pass one transaction handle, instead of coordinating over HTTP. We accepted that frontend and backend can't be deployed separately.
- **Verified:** `npm run typecheck` checks the cross-feature contracts. `tests/recruitment.db.test.ts` ("workspace failure rolls back and racing for the final slot opens exactly one collaboration") confirms that acceptance and collaboration creation commit or roll back together. `tests/double-booking.db.test.ts` and the `/demo/double-booking` lab confirm that the campaign-row lock prevents overbooking.
