"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getActor } from "@/platform/auth/server";
import { saveProfile, type SaveProfileResult } from "@/features/portfolios/mutations";

/**
 * @param input - Editor fields. The contributor identity comes from the session, never the payload.
 * @returns The saveProfile result, after refreshing the directory and public profile on success.
 */
export async function saveProfileAction(input: unknown): Promise<SaveProfileResult> {
  const actor = await getActor(await headers());
  const result = await saveProfile(actor, input);
  if (result.ok) {
    revalidatePath("/contributors");
    revalidatePath(`/contributors/${result.data.profileId}`);
  }
  return result;
}
