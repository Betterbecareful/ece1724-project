import type { ReactNode } from "react";
import type { RecruitmentFormState } from "./actions";
import type { RecruitmentErrorCode } from "@/features/recruitment/contract";

const messages: Record<RecruitmentErrorCode | "TEMPORARY_FAILURE", string> = {
  INVALID_INPUT: "Check the highlighted fields.",
  UNAUTHENTICATED: "Sign in to continue.",
  NOT_FOUND: "This item is unavailable to your account.",
  INVALID_STATE:
    "The campaign or application has changed. Check its current status.",
  CAMPAIGN_FULL: "This campaign has no remaining slots.",
  DUPLICATE_APPLICATION: "You already applied to this campaign.",
  TEMPORARY_FAILURE: "Could not save your changes. Try again.",
};

export function fieldErrors(state: RecruitmentFormState, name: string) {
  return state && !state.ok ? state.fieldErrors?.[name] : undefined;
}

export function FormField({
  label,
  name,
  state,
  children,
}: {
  label: string;
  name: string;
  state: RecruitmentFormState;
  children: (attributes: { "aria-invalid"?: true }) => ReactNode;
}) {
  const errors = fieldErrors(state, name);
  return (
    <label>
      <span>{label}</span>
      {children({ "aria-invalid": errors?.length ? true : undefined })}
      {errors?.map((error) => (
        <span role="alert" className="text-sm font-medium" key={error}>
          {error}
        </span>
      ))}
    </label>
  );
}

export function FormFeedback({
  state,
  includeFieldErrors = false,
}: {
  state: RecruitmentFormState;
  includeFieldErrors?: boolean;
}) {
  if (!state) return null;
  if (state.ok)
    return (
      <p className="font-semibold text-[var(--brand)]" role="status">
        {state.data.message}
      </p>
    );
  const errors = includeFieldErrors
    ? Object.values(state.fieldErrors ?? {}).flat()
    : [];
  return (
    <p className="font-semibold" role="alert">
      {errors.length ? errors.join(" ") : messages[state.code]}
    </p>
  );
}
