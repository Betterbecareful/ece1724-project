"use client";

import { useRouter } from "next/navigation";
import { useTransition, type FormEvent, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/shared/classnames";

/**
 * @param props - Directory URL, accessible label, column count, optional compact layout, and GET controls.
 * @returns A working GET form with pending feedback during client navigation and native submission before hydration.
 */
export function FilterPanel({
  action,
  label,
  columns,
  compact = false,
  children,
}: {
  action: "/" | "/campaigns" | "/contributors";
  label: string;
  columns: 2 | 3;
  compact?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const search = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) search.append(key, value);
    }

    startTransition(() =>
      router.push(search.size ? action + "?" + search : action),
    );
  }

  return (
    <form
      className={cn(
        "peer grid items-end gap-3.5 rounded-panel border bg-card p-4 shadow-panel min-[481px]:grid-cols-2",
        compact && "grid-cols-2",
        columns === 2
          ? "md:grid-cols-[repeat(2,minmax(0,1fr))_auto]"
          : "md:grid-cols-[repeat(3,minmax(0,1fr))_auto]",
      )}
      data-pending={pending}
      aria-label={label}
      aria-busy={pending}
      action={action}
      method="get"
      onSubmit={submit}
    >
      {children}
      <Button
        type="submit"
        aria-disabled={pending}
        className={cn(
          "aria-disabled:cursor-wait aria-disabled:opacity-65",
          columns === 2 && "max-md:col-span-full",
        )}
      >
        <SlidersHorizontal aria-hidden="true" />
        {pending ? "Filtering…" : "Filter"}
      </Button>
    </form>
  );
}
