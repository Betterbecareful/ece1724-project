# AI Interaction Record

This file supports the [AI Assistance and Verification](README.md#ai-assistance-and-verification) section of the final report.

**A note on sources.** We did not keep full transcripts of our AI conversations. The two sessions below come from the proposal stage and are written from the notes we recorded at the time in [ProjectProposal.md §4.3](ProjectProposal.md#43-ai-assisted-exploration). The prompts and responses are **summaries, not verbatim copies**. The "What Your Team Did With It" sections point to the code that shows how each decision was carried out and checked.

---

## Session 1: Should LaunchBridge support more than UGC campaigns?

### Prompt

*(Summarized.)* Our initial idea was a marketplace connecting indie app builders with UGC creators who make launch content. We asked the AI to review the concept for missing features and risks, given that builders also need early users and product feedback before launch.

### AI Response

*(Summarized.)* The AI suggested adding **beta-testing campaigns** alongside UGC campaigns, so that developers could get structured product feedback as well as promotional content from the same platform.

### What Your Team Did With It

- **Useful:** the suggestion matched our motivation. Builders struggle to find testers as well as content creators, so we adopted beta testing as a second campaign type.
- **Adapted, not copied:** the suggestion framed beta testing as an additional feature. Building it as a separate system would have doubled the work for a three-person team. We instead designed **one shared workflow** (campaign → application → collaboration → versioned submission → review), where only the brief and submission fields differ by type. In the code, `campaigns.type` is `beta` or `ugc`. Applications, collaborations and reviews are shared. Per-type rules live in one place (`src/features/delivery/workflow.ts`): beta submissions require a written report, and UGC submissions require an HTTP(S) content link.
- **Verified:** `tests/delivery-rules.test.ts` checks the per-type rules ("UGC submissions require an HTTP or HTTPS content link", "beta submissions require a written report and reject links"). `tests/delivery.db.test.ts` runs the shared submit → request changes → approve flow against PostgreSQL. We also exercised both types by hand with the seeded Receipt Relay (beta) and Notebook (UGC) campaigns.

---

## Session 2: Separate React + Express backend, or full-stack Next.js?

### Prompt

*(Summarized.)* We asked the AI to compare the two architectures allowed by the course for LaunchBridge: a separate React frontend with an Express REST API, or a single Next.js App Router application using Server Components, Server Actions and Route Handlers.

### AI Response

*(Summarized.)* The AI compared the options. A separate backend keeps the frontend and API independently deployable, at the cost of maintaining a documented REST API between them. A unified Next.js application keeps one TypeScript codebase and avoids that extra API layer.

### What Your Team Did With It

- **Limitation:** the comparison was generic. It did not account for our team size, our timeline, or how our features would depend on each other. We made that evaluation ourselves against the course requirements and our capacity.
- **Decision and reasoning:** we chose **full-stack Next.js (Option A)**. Our three features meet inside single database transactions. For example, accepting an applicant must take a campaign slot, open the collaboration and reserve pay atomically. In one codebase, these features share TypeScript contracts (`openAcceptedCollaboration`, `attachAssets`, `requireCollaborationParticipant` in each feature's `contract.ts`) and pass one transaction handle, instead of coordinating across HTTP calls. We accepted the trade-off that frontend and backend cannot be deployed separately.
- **Verified:** `npm run typecheck` checks the cross-feature contracts at compile time. `tests/recruitment.db.test.ts` ("workspace failure rolls back and racing for the final slot opens exactly one collaboration") confirms that acceptance and collaboration creation commit or roll back together. `tests/double-booking.db.test.ts` and the `/demo/double-booking` race lab confirm that the campaign-row lock prevents overbooking.
