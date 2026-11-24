import { getAuth } from "@/platform/auth/server";

/**
 * @param request - A Better Auth session or account request, including its cookies.
 * @returns The auth response, including status and session cookie changes.
 */
async function handle(request: Request) {
  return getAuth().handler(request);
}
export { handle as GET, handle as POST };
