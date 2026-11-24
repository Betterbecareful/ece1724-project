# Contributor profiles and portfolios

**Owner** Siddharth

Owns contributor profiles and the portfolio details shown to builders.

## Inputs

| Operation | Inputs |
| --- | --- |
| `saveProfile` | Contributor session, display name, bio, interests, supported platforms, and optional portfolio links and asset IDs |
| `listContributors` | Optional platform, interest, and page parameters |
| `getProfile` | Contributor ID |
| `getMyProfile` | Contributor session |

## Outputs

- Saved profile ID and updated profile data for the owner.
- A viewer-safe profile with display name, bio, interests, platforms, and published portfolio items. It is used by the profile page and the builder’s applicant list.
- The directory returns `{ items, page, hasNextPage }` with public profile summaries. The editor receives the contributor’s saved fields and attached asset IDs, or `null` on the first visit.

## Acceptance criteria

- A contributor can create and edit their own profile. Another account cannot edit it.
- A builder can filter contributor profiles by platform and interest together, navigate results, and open a matching portfolio. A first-time contributor can open an empty editor and reopen their saved values after saving.
- A builder can open an applicant’s profile and view published portfolio thumbnails. Profile responses omit account email, session data, private submissions, and raw storage keys.
- The profile can be saved without portfolio media. Portfolio links must use HTTP or HTTPS. Image attachments must be the contributor’s ready profile assets from [assets](../assets/README.md).
- A failed asset association leaves the previously saved profile and portfolio intact. The edit form retains the user’s input for retry.
