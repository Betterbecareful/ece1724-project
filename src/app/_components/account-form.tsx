"use client";

import { Input } from "@/components/ui/input";
import { useState, type FormEvent } from "react";
import { ActionLink, Button } from "@/components/ui/action";
import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { getAuth } from "@/platform/auth/server";

const auth = createAuthClient({
  plugins: [inferAdditionalFields<ReturnType<typeof getAuth>>()],
});

/**
 * @param props - Set register for account creation and use a server-validated return path when available.
 * @returns The sign-in or registration form with status and validation feedback.
 */
export function AccountForm({
  register = false,
  returnTo,
}: { register?: boolean; returnTo?: string }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setError("");
    setPending(true);
    try {
      const result = register
        ? await auth.signUp.email({
            name: String(form.get("name")),
            email,
            password,
            role: form.get("role") === "builder" ? "builder" : "contributor",
          })
        : await auth.signIn.email({ email, password });
      if (result.error)
        setError(result.error.message ?? "Check your account details.");
      else window.location.assign(returnTo ?? "/workspace");
    } catch {
      setError("Could not reach the account service. Try again.");
    } finally {
      setPending(false);
    }
  }
  const alternatePath = register ? "/sign-in" : "/sign-up";
  const alternateHref = returnTo
    ? alternatePath + "?" + new URLSearchParams({ returnTo })
    : alternatePath;

  return (
    <section className="panel auth-panel" aria-labelledby="auth-title">
      <h1 id="auth-title">{register ? "Create your account" : "Sign in"}</h1>
      <form
        className="form-column"
        onSubmit={submit}
        aria-describedby={error ? "auth-error" : undefined}
        aria-busy={pending}
      >
        {register && (
          <>
            <label>
              Name
              <Input name="name" required autoComplete="name" />
            </label>
            <label>
              How will you use LaunchBridge?
              <select name="role">
                <option value="contributor">
                  Try products, test them, or create UGC
                </option>
                <option value="builder">
                  Find people for my product launch
                </option>
              </select>
            </label>
          </>
        )}
        <label>
          Email
          <Input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Password
          <Input
            name="password"
            type="password"
            required
            minLength={register ? 8 : undefined}
            autoComplete={register ? "new-password" : "current-password"}
          />
        </label>
        {error && (
          <p id="auth-error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Please wait…" : register ? "Create account" : "Sign in"}
        </Button>
      </form>
      <p className="auth-alternate">
        {register ? "Already have an account?" : "New to LaunchBridge?"}{" "}
        <ActionLink variant="inline" href={alternateHref}>
          {register ? "Sign in" : "Create an account"}
        </ActionLink>
      </p>
    </section>
  );
}
/**
 * @returns A sign-out control with feedback if the session could not be closed.
 */
export function SignOut() {
  const [failed, setFailed] = useState(false);
  async function submit() {
    try {
      const res = await auth.signOut();
      if (res.error) setFailed(true);
      else window.location.assign("/");
    } catch {
      setFailed(true);
    }
  }
  return (
    <>
      <Button variant="quiet" onClick={submit}>
        Sign out
      </Button>
      {failed && <span role="alert">Sign-out failed.</span>}
    </>
  );
}
