import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getActor, type Actor } from "@/platform/auth/server";
import { signInPath } from "./links";

/** Authorize a recruitment page before it reads private dashboard or editor data. */
export async function requireRecruitmentRole(
  role: Actor["role"],
  returnTo: string,
) {
  const actor = await getActor(await headers());
  if (!actor) redirect(signInPath(returnTo));
  if (actor.role !== role) notFound();
  return actor;
}
