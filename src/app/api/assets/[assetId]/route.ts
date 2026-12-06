import type { NextRequest } from "next/server";
import { getActor } from "@/platform/auth/server";
import { getAssetUrl } from "@/features/portfolios/assets/service";

const noStore = { "Cache-Control": "private, no-store" };

/**
 * Redirect to a short-lived signed URL for `?variant=original|thumbnail` (default original).
 * @returns 307 to the object, 400 for an invalid variant, 404 for a missing or inaccessible asset, or 503 if storage is unavailable.
 */
export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/assets/[assetId]">,
) {
  const { assetId } = await ctx.params;
  const variant = request.nextUrl.searchParams.get("variant") ?? "original";
  if (variant !== "original" && variant !== "thumbnail")
    return Response.json({ ok: false, code: "INVALID_INPUT" }, { status: 400, headers: noStore });
  try {
    const url = await getAssetUrl(assetId, variant, await getActor(request.headers));
    if (!url)
      return Response.json({ ok: false, code: "NOT_FOUND" }, { status: 404, headers: noStore });
    // A local-store path stays relative so the browser resolves it against the address it used.
    // Behind a proxy or tunnel, request.url names the internal host instead.
    return new Response(null, {
      status: 307,
      headers: { ...noStore, Location: url },
    });
  } catch {
    return Response.json({ ok: false, code: "UPLOAD_FAILED" }, { status: 503, headers: noStore });
  }
}
