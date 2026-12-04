import { useId, type ReactNode } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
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

/**
 * @param props - Visible label, the server field name its errors are reported under, the latest form state, and a render function for the control.
 * @returns A shadcn/ui Field. The render function receives the `id` that ties the label to the control and `aria-invalid` when the server rejected the value.
 */
export function FormField({
  label,
  name,
  state,
  children,
}: {
  label: string;
  name: string;
  state: RecruitmentFormState;
  children: (attributes: { id: string; "aria-invalid"?: true }) => ReactNode;
}) {
  const id = useId();
  const errors = fieldErrors(state, name);
  const invalid = errors?.length ? true : undefined;
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children({ id, "aria-invalid": invalid })}
      <FieldError errors={errors?.map((message) => ({ message }))} />
    </Field>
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
      <Alert
        role="status"
        className="border-primary/25 bg-accent text-accent-foreground"
      >
        <CircleCheck aria-hidden="true" />
        <AlertDescription className="font-medium text-accent-foreground">
          {state.data.message}
        </AlertDescription>
      </Alert>
    );
  const errors = includeFieldErrors
    ? Object.values(state.fieldErrors ?? {}).flat()
    : [];
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden="true" />
      <AlertDescription className="font-medium">
        {errors.length ? errors.join(" ") : messages[state.code]}
      </AlertDescription>
    </Alert>
  );
}
