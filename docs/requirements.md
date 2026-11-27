# Course requirements checklist

How LaunchBridge meets the ECE1724 project requirements, with the code that demonstrates each one. Update a row's status when the owning feature lands.

## Core technical requirements

| Requirement | Status | Where |
| --- | --- | --- |
| TypeScript for frontend and backend | Done | All of `src/`, `scripts/`, and `tests/` |
| Next.js (App Router) | Done | `src/app` |
| Tailwind CSS | Done | `src/app/globals.css`, delivery screens in `src/app/collaborations/[collaborationId]`, `src/app/_components/live-updates.tsx` |
| shadcn/ui components | Done | `components.json`, `src/components/ui/` (Input, Textarea, Card, Badge) |
| Responsive design | Done, needs a phone-width check | Media queries in `src/app/globals.css`, wrapping Tailwind layouts |
| PostgreSQL | Done | `src/db/migrations`, `src/db/pool.ts` |
| Cloud storage upload and download | Done, needs a check against a real Spaces bucket | `src/features/portfolios/assets/storage.ts` (DigitalOcean Spaces when `SPACES_BUCKET` is set, `./.storage` locally), `POST /api/assets`, `GET /api/assets/[assetId]` redirecting to 5-minute signed URLs |

## Architecture: Option A, Next.js full-stack

| Piece | Where |
| --- | --- |
| Server Components fetch data | `src/app/workspace/page.tsx`, `src/app/collaborations/[collaborationId]/page.tsx`, `src/app/campaigns/page.tsx` |
| Server Actions for mutations | `src/app/collaborations/[collaborationId]/actions.ts` (`submitWorkAction`, `reviewSubmissionAction`), `src/app/profile/edit/actions.ts` (`saveProfileAction`) |
| Route Handlers | `src/app/api/auth/[...all]/route.ts`, `src/app/api/delivery/events/route.ts`, `src/app/api/assets/route.ts`, `src/app/api/assets/[assetId]/route.ts` |

## Advanced features (at least two required)

| Feature | Status | Where |
| --- | --- | --- |
| Authentication and authorization | Done | Better Auth in `src/platform/auth/server.ts`. Builder and contributor roles fixed at registration. Participant-only collaborations (`requireCollaborationParticipant`), contributor-only submit, builder-only review. |
| Real-time functionality | Done | PostgreSQL `LISTEN/NOTIFY` in `src/features/delivery/events.ts`, Server-Sent Events at `/api/delivery/events`, live page refresh in `src/app/_components/live-updates.tsx` |
| File handling and processing | Done | `src/features/portfolios/assets/service.ts`: 5 MB and decodability checks, sharp EXIF orientation fix and metadata stripping, 480 px WebP thumbnails, pending-row cleanup after failed writes. Images attach to profiles and submissions inside the owning transaction. Tests in `tests/db/portfolios.test.ts` (`npm run test:db`). |

## Demo checklist

1. Sign in as `builder-1@example.test` and `creator-1@example.test` in two browser windows.
2. Open the same collaboration in both. Both show "Live updates on".
3. The contributor submits version 1. The builder's page updates without a reload.
4. The builder requests changes. The contributor sees the feedback appear live and submits version 2.
5. The builder approves version 2. Version 1 and its feedback remain in the history.
6. Sign in as `tester-2@example.test` and open the same URL. It returns 404.
