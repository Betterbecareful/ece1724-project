# Contributor portfolios and media · Siddharth Joshi

Own how contributors present their work and how the platform processes their images. The starter route is `/contributors`. The same media service supports portfolio samples and delivery screenshots.

| Inputs | Outputs | Acceptance criteria |
| --- | --- | --- |
| Platform, interest, and page | Public profile summaries | Combined filters return matching profiles. The directory omits account and session data. The starter implements this read. |
| Contributor session, profile fields, links, and asset IDs | Saved profile and portfolio | A contributor can edit their own profile. A failed attachment rolls back a profile save. |
| Image, verified actor, and upload context | Ready asset ID plus original and thumbnail metadata | Reject invalid or oversized images. Produce an oriented WebP preview. |
| Asset ID, variant, and viewer | Time-limited read URL | Private previews and originals are visible only to authorized participants. |

Start with [the working query](queries.ts) and [the attachment contract](contract.ts). Use a local storage double and the fixture collaboration to develop failure and access cases before connecting DigitalOcean Spaces. Detailed requirements cover [profiles](contributors/README.md) and [assets](assets/README.md).
