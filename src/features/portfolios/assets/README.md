# Assets and image processing

**Owner** Siddharth owns upload, processing, attachment, and protected download. For collaboration media, the handlers consume Hassan’s participant and workflow-state check.

Owns DigitalOcean Spaces objects and the PostgreSQL metadata linking each image to a portfolio or submission.

## Inputs

| Operation | Inputs |
| --- | --- |
| `uploadImage` | Image bytes, verified actor, and a profile context or collaboration ID |
| `attachAssets` | Owner’s profile or submission transaction, expected upload context, and asset IDs |
| `getAssetUrl` | Asset ID, original or thumbnail variant, and a verified viewer when the asset is private |

## Outputs

- Ready asset ID and display metadata once the original and its generated WebP thumbnail are stored and metadata is saved.
- A database association to one profile or submission after the owning record is saved. An unlinked upload stays visible only to its uploader.
- A short-lived URL for the requested variant if the asset is in a published portfolio or the viewer is authorized to access it.

## Acceptance criteria

- Enforce the 5 MB limit and reject bytes that cannot be decoded as an image. Use sharp to correct orientation and generate a WebP thumbnail. Verify a rotated input displays correctly on the profile or submission page.
- Upload authorization checks profile ownership or verifies that the actor is the collaboration’s accepted contributor and can submit in its current state.
- The owning record can attach only ready assets uploaded by that actor for the same context. Reject another user's asset, a cross-collaboration asset, or an asset already linked to a different record.
- Simulate a storage or metadata failure. Return `UPLOAD_FAILED`, leave no visible attachment or completed submission, and clean up partial objects. Keep pending metadata with the intended keys until cleanup succeeds so a retry can locate partial uploads.
- Both collaboration participants can request URLs for attached originals and thumbnails. A third account with the asset ID receives `NOT_FOUND` for either variant.
