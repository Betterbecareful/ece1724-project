import type { NextRequest } from "next/server";
import { getActor } from "@/platform/auth/server";
import {
  MAX_IMAGE_BYTES,
  uploadContext,
  uploadImage,
} from "@/features/portfolios/assets/service";

const STATUS = {
  INVALID_INPUT: 400,
  UNAUTHENTICATED: 401,
  NOT_FOUND: 404,
  INVALID_STATE: 409,
  TOO_LARGE: 413,
  UPLOAD_FAILED: 503,
} as const;

function fail(code: keyof typeof STATUS) {
  return Response.json({ ok: false, code }, { status: STATUS[code] });
}

/**
 * Upload an image as multipart form data with `file`, `context`, and `collaborationId` for collaboration uploads.
 * @returns 201 with `{ assetId, mediaType, width, height }`, or an error code with 400, 401, 404, 409, 413, or 503.
 */
export async function POST(request: NextRequest) {
  const actor = await getActor(request.headers);
  if (!actor) return fail("UNAUTHENTICATED");
  const declared = Number(request.headers.get("content-length"));
  if (declared > MAX_IMAGE_BYTES + 64 * 1024) return fail("TOO_LARGE");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("INVALID_INPUT");
  }
  const file = form.get("file");
  const context = uploadContext.safeParse({
    context: form.get("context"),
    collaborationId: form.get("collaborationId") ?? undefined,
  });
  if (!(file instanceof File) || !context.success) return fail("INVALID_INPUT");
  if (file.size > MAX_IMAGE_BYTES) return fail("TOO_LARGE");

  const result = await uploadImage(
    actor,
    Buffer.from(await file.arrayBuffer()),
    context.data,
  );
  if (!result.ok) return fail(result.code);
  return Response.json(result.data, { status: 201 });
}
