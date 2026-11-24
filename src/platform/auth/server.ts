import { betterAuth, APIError } from "better-auth";
import { getPool } from "../../db/pool";

function configureAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new Error("Set a BETTER_AUTH_SECRET of at least 32 characters.");
  return betterAuth({
    secret,
    baseURL: process.env.BETTER_AUTH_URL,
    database: getPool(),
    emailAndPassword: { enabled: true },
    user: {
      additionalFields: {
        role: { type: ["builder", "contributor"] as const, required: true },
      },
    },
    databaseHooks: {
      user: {
        update: {
          before: async (fields) => {
            if ("role" in fields)
              throw new APIError("BAD_REQUEST", {
                message: "The account role is fixed at registration.",
              });
          },
        },
      },
    },
  });
}
let instance: ReturnType<typeof configureAuth> | undefined;

/**
 * Resolve the auth service at request time so builds need no runtime secrets.
 * @returns The Better Auth instance backed by the shared database.
 * @throws If the database or signing secret is unconfigured.
 */
export function getAuth() {
  return (instance ??= configureAuth());
}

export type Actor = { userId: string; role: "builder" | "contributor" };

/**
 * @param headers - Incoming request headers carrying the session cookie.
 * @returns The verified user ID and stored role, or null for an absent or expired session.
 * @throws If session storage is unavailable.
 */
export async function getActor(headers: Headers): Promise<Actor | null> {
  const session = await getAuth().api.getSession({ headers });
  if (!session) return null;
  return { userId: session.user.id, role: session.user.role };
}
