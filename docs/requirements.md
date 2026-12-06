# Course requirements checklist

How LaunchBridge meets the ECE1724 project requirements, with the code that demonstrates each one. Update a row's status when the owning feature lands.

## Core technical requirements

| Requirement | Status | Where |
| --- | --- | --- |
| TypeScript for frontend and backend | Done | All of `src/`, `scripts/`, and `tests/` |
| Next.js (App Router) | Done | `src/app` |
| Tailwind CSS | Done | Theme tokens, base styles, and a few `@apply` layout classes in `src/app/globals.css`. Pages and components under `src/app` style themselves with utilities; no CSS Modules remain. |
| shadcn/ui components | Done | `components.json`; components added with the shadcn CLI in `src/components/ui/` (Button, Input, Label, Field, Select, NativeSelect, Item, Empty, Avatar, Alert, Separator, Skeleton, DropdownMenu, Pagination), alongside Textarea, Card, and Badge. Icons come from `lucide-react`. |
| Responsive design | Done | Tailwind breakpoints in the components (`sm`, `md`, `lg`, and a 480 px cutoff for stacked rows). No horizontal overflow at 375 px on the public, builder, and workspace routes (checked November 26, 2026). |
| PostgreSQL | Done | `src/db/migrations`, `src/db/pool.ts` |
| Cloud storage upload and download | Done. Checked against a private DigitalOcean Spaces bucket in `tor1` on December 4, 2026 with `npm run storage:check` and a real upload | `src/features/portfolios/assets/storage.ts` (DigitalOcean Spaces when `SPACES_BUCKET` is set, `./.storage` locally), `POST /api/assets`, `GET /api/assets/[assetId]` redirecting to 5-minute signed URLs |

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

The [live demo run sheet](demo.md) has the timed version with setup, text to paste, and fallbacks.

1. Run `npm run db:reset`, then sign in as `builder-1@example.test` and `creator-1@example.test` in two browser profiles.
2. The builder accepts Alex Kim on the Receipt Relay beta. The contributor's workspace lists the new collaboration without a reload.
3. Open the collaboration in both windows. Both show "Live updates on".
4. The contributor attaches `docs/demo/faded-receipt.jpg` and submits version 1. The builder's page updates without a reload, and the photo appears upright.
5. The builder requests changes. The contributor sees the feedback appear live and submits version 2.
6. The builder approves version 2. Version 1, its photo, and its feedback remain in the history.
7. Sign in as any other account and open the same URL. It returns 404.
