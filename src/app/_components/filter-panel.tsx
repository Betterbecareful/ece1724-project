"use client";

import { useRouter } from "next/navigation";
import { useTransition, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/action";
import { Icon } from "@/components/ui/icon";
import styles from "./filter-panel.module.css";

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
      className={styles.form}
      data-columns={columns}
      data-compact={compact}
      data-pending={pending}
      aria-label={label}
      aria-busy={pending}
      action={action}
      method="get"
      onSubmit={submit}
    >
      {children}
      <Button type="submit" aria-disabled={pending}>
        <Icon name="sliders" size={16} />
        {pending ? "Filtering…" : "Filter"}
      </Button>
    </form>
  );
}
