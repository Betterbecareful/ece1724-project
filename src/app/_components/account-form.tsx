"use client";

import { useState, type FormEvent } from "react";
import { CircleAlert } from "lucide-react";
import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import { ActionLink } from "@/components/ui/action";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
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
    <Card
      className="mx-auto max-w-[440px] p-[clamp(1.15rem,5vw,2.5rem)]"
      aria-labelledby="auth-title"
    >
      <h1 id="auth-title" className="text-[clamp(1.8rem,5vw,2.35rem)]">
        {register ? "Create your account" : "Sign in"}
      </h1>
      {/* POST keeps the password out of the URL if the form is submitted before hydration. */}
      <form
        className="my-6"
        method="post"
        onSubmit={submit}
        aria-describedby={error ? "auth-error" : undefined}
        aria-busy={pending}
      >
        <FieldGroup className="gap-4">
          {register && (
            <>
              <Field>
                <FieldLabel htmlFor="auth-name">Name</FieldLabel>
                <Input id="auth-name" name="name" required autoComplete="name" />
              </Field>
              <Field>
                <FieldLabel htmlFor="auth-role">
                  How will you use LaunchBridge?
                </FieldLabel>
                <Select name="role" defaultValue="contributor">
                  <SelectTrigger id="auth-role" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="contributor">
                      Try products, test them, or create UGC
                    </SelectItem>
                    <SelectItem value="builder">
                      Find people for my product launch
                    </SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </>
          )}
          <Field>
            <FieldLabel htmlFor="auth-email">Email</FieldLabel>
            <Input
              id="auth-email"
              name="email"
              type="email"
              required
              autoComplete="email"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="auth-password">Password</FieldLabel>
            <Input
              id="auth-password"
              name="password"
              type="password"
              required
              minLength={register ? 8 : undefined}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </Field>
          {error && (
            <Alert id="auth-error" variant="destructive">
              <CircleAlert aria-hidden="true" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? "Please wait…" : register ? "Create account" : "Sign in"}
          </Button>
        </FieldGroup>
      </form>
      <Separator />
      <p className="pt-2.5 text-[0.9rem] text-muted-foreground">
        {register ? "Already have an account?" : "New to LaunchBridge?"}{" "}
        <ActionLink
          variant="inline"
          className="min-h-11 underline underline-offset-[0.2em]"
          href={alternateHref}
        >
          {register ? "Sign in" : "Create an account"}
        </ActionLink>
      </p>
    </Card>
  );
}

/**
 * @returns The sign-out request and whether the last attempt failed, for any control that triggers it.
 */
export function useSignOut() {
  const [failed, setFailed] = useState(false);
  async function signOut() {
    try {
      const res = await auth.signOut();
      if (res.error) setFailed(true);
      else window.location.assign("/");
    } catch {
      setFailed(true);
    }
  }
  return { signOut, failed };
}

/**
 * @returns A sign-out control with feedback if the session could not be closed.
 */
export function SignOut() {
  const { signOut, failed } = useSignOut();
  return (
    <>
      <Button variant="ghost" className="text-primary" onClick={signOut}>
        Sign out
      </Button>
      {failed && (
        <span role="alert" className="text-sm">
          Sign-out failed.
        </span>
      )}
    </>
  );
}
