# Frontend and routes

Owns the Next.js route layout and the shared behavior of forms, navigation, and feedback. Feature directories provide their own queries, mutations, and interface components.

The scaffold supplies the shared layout and session screens. Chengqi owns recruitment routes, Siddharth owns portfolio and media routes, and Hassan owns delivery routes. Each owner tests the frontend criteria on their feature. The table includes the planned portfolio detail, profile editor, and asset routes.

| Route | Module |
| --- | --- |
| `/sign-in`, `/sign-up`, `/api/auth/[...all]` | [Auth](../platform/auth/README.md) |
| `/campaigns`, `/campaigns/[campaignId]` | [Discovery](../features/recruitment/discovery/README.md), [applications](../features/recruitment/applications/README.md) |
| `/contributors`, `/contributors/[contributorId]`, `/profile/edit` | [Contributors](../features/portfolios/contributors/README.md) |
| `/builder`, `/contributor` | [Dashboards](dashboards/README.md) |
| `/builder/products`, `/builder/campaigns/new`, `/builder/campaigns/[campaignId]` | [Campaigns](../features/recruitment/campaigns/README.md), [applications](../features/recruitment/applications/README.md) |
| `/collaborations/[collaborationId]` | [Collaborations](../features/delivery/README.md) |
| `/api/assets`, `/api/assets/[assetId]` | [Assets](../features/portfolios/assets/README.md) |
| `/demo/double-booking` (local database only) | [Recruitment double-booking lab](../features/recruitment/README.md) |

## Inputs

- Route parameters, filter query parameters, and the current session.
- Typed module results, validation errors, and upload progress.

## Outputs

- Server-rendered campaign and dashboard data, with client components for forms, filters, and upload progress.
- Visible action results, updated workflow status, and redirects after sign-in where needed.

## Acceptance criteria

- At 375 px and 1440 px, complete the publish, apply, accept, submit, and review flow without horizontal page scrolling.
- Reach all interactive controls by keyboard. Inputs have visible labels and focus indicators. Errors identify the affected field. Status text communicates the state without relying on color.
- Lists show distinct loading, empty, and error states. Failed actions preserve entered text, and upload failures offer a retry.
- Submitting a form shows a pending state. After success, the detail page and relevant dashboard reflect the new status without a manual reload.
- Run the UGC flow through approval. Run the beta-testing flow with two accepted testers and revise one report before approval.
