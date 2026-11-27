import type { NextRequest } from "next/server";
import {
  getObjectStore,
  LocalDiskStore,
  verifyLocalSignature,
} from "@/features/portfolios/assets/storage";

/**
 * Serve a locally stored object through a signed URL. Only used when SPACES_BUCKET is unset.
 * @returns The object bytes, or 404 for a bad signature, expired URL, or missing object.
 */
export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/storage/[...key]">,
) {
  const store = getObjectStore();
  const key = (await ctx.params).key.join("/");
  const params = request.nextUrl.searchParams;
  if (
    !(store instanceof LocalDiskStore) ||
    !verifyLocalSignature(key, Number(params.get("expires")), params.get("sig") ?? "")
  )
    return new Response(null, { status: 404 });
  const object = await store.read(key);
  if (!object) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(object.body), {
    headers: {
      "Content-Type": object.contentType,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
