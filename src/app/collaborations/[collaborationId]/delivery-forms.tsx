"use client";

import {
  useActionState,
  useEffect,
  useState,
  startTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/action";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SubmissionImages } from "./submission-images";
import type { DeliveryErrorCode } from "@/features/delivery/workflow";
import {
  reviewSubmissionAction,
  submitWorkAction,
  type FormState,
} from "./actions";

const messages: Record<DeliveryErrorCode, string> = {
  INVALID_INPUT: "Check the highlighted field and try again.",
  UNAUTHENTICATED: "Your session ended. Sign in again to continue.",
  NOT_FOUND: "This collaboration is no longer available to you.",
  FORBIDDEN: "Your role in this collaboration cannot take this action.",
  INVALID_STATE:
    "This workspace changed since you opened it. The latest version is now shown.",
};

/**
 * Submit through a transition so the browser keeps typed text when the server rejects it.
 * On a stale-state error, reload the server data before offering the next action.
 */
function useDeliveryForm(
  action: (state: FormState, form: FormData) => Promise<FormState>,
) {
  const router = useRouter();
  const [state, dispatch, pending] = useActionState(action, null);
  useEffect(() => {
    if (state && !state.ok && state.code === "INVALID_STATE") router.refresh();
  }, [state, router]);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const form = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(form));
  }
  const fieldError = (name: string) =>
    state && !state.ok ? state.fieldErrors?.[name]?.[0] : undefined;
  return { state, pending, onSubmit, fieldError };
}

function Status({ state }: { state: FormState }) {
  if (!state) return null;
  if (state.ok)
    return (
      <p className="font-semibold text-[var(--brand)]" role="status">
        {state.data.message}
      </p>
    );
  return <p role="alert">{messages[state.code]}</p>;
}

/**
 * @param props - The collaboration, its agreed type, and the latest version the contributor is looking at.
 * @returns A form for a UGC content link or a beta report with optional images, with pending, field-error, and stale-version feedback.
 */
export function SubmitWorkForm({
  collaborationId,
  type,
  latestVersion,
}: {
  collaborationId: string;
  type: "ugc" | "beta";
  latestVersion: number;
}) {
  const { state, pending, onSubmit, fieldError } =
    useDeliveryForm(submitWorkAction);
  const field = type === "ugc" ? "contentUrl" : "report";
  const error = fieldError(field) ?? fieldError("assetIds");
  const [uploading, setUploading] = useState(false);
  return (
    <form className="mt-4 grid gap-4" onSubmit={onSubmit} aria-busy={pending}>
      <input type="hidden" name="collaborationId" value={collaborationId} />
      <input type="hidden" name="expectedVersion" value={latestVersion} />
      <label>
        {type === "ugc" ? "Link to your published content" : "Test report"}
        {type === "ugc" ? (
          <Input
            name="contentUrl"
            type="url"
            inputMode="url"
            placeholder="https://"
            required
            aria-invalid={!!error}
            aria-describedby={error ? "submit-error" : undefined}
          />
        ) : (
          <Textarea
            name="report"
            rows={7}
            required
            placeholder="What you tested, what happened, and steps to reproduce any issues."
            aria-invalid={!!error}
            aria-describedby={error ? "submit-error" : undefined}
          />
        )}
      </label>
      <SubmissionImages
        key={latestVersion}
        collaborationId={collaborationId}
        onBusyChange={setUploading}
      />
      {error && (
        <p id="submit-error" role="alert">
          {error}
        </p>
      )}
      <Status state={state} />
      <Button type="submit" disabled={pending || uploading}>
        {pending
          ? "Submitting…"
          : uploading
            ? "Waiting for uploads…"
            : `Submit version ${latestVersion + 1}`}
      </Button>
    </form>
  );
}

/**
 * @param props - The latest submission awaiting the builder's decision.
 * @returns Approve and request-changes controls. Feedback is required for a change request.
 */
export function ReviewForm({
  submissionId,
  version,
}: {
  submissionId: string;
  version: number;
}) {
  const { state, pending, onSubmit, fieldError } = useDeliveryForm(
    reviewSubmissionAction,
  );
  const error = fieldError("feedback");
  return (
    <form className="mt-4 grid gap-4" onSubmit={onSubmit} aria-busy={pending}>
      <input type="hidden" name="submissionId" value={submissionId} />
      <label>
        Feedback on version {version}
        <Textarea
          name="feedback"
          rows={4}
          placeholder="Required when you request changes."
          aria-invalid={!!error}
          aria-describedby={error ? "review-error" : undefined}
        />
      </label>
      {error && (
        <p id="review-error" role="alert">
          {error}
        </p>
      )}
      <Status state={state} />
      <div className="flex flex-wrap gap-2.5">
        <Button
          type="submit"
          name="decision"
          value="approve"
          disabled={pending}
        >
          {pending ? "Saving…" : "Approve"}
        </Button>
        <Button
          type="submit"
          name="decision"
          value="request_changes"
          variant="outline"
          disabled={pending}
        >
          Request changes
        </Button>
      </div>
    </form>
  );
}
