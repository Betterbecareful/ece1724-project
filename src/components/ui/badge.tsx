import * as React from "react";
import { cn } from "@/shared/classnames";

const variants = {
  neutral: "border border-[var(--line)] text-muted-foreground",
  success: "bg-[var(--success-tint)] text-[var(--success)]",
  warning: "bg-[var(--flare-tint)] text-[var(--flare-ink)]",
  /** Campaign types keep their own colors on every product's page. */
  beta: "bg-[var(--success-tint)] text-[var(--success)]",
  ugc: "bg-[var(--flare-tint)] text-[var(--flare-ink)]",
  info: "bg-[#e6eef7] text-[#2d4b6c]",
} as const;

function Badge({
  className,
  variant = "neutral",
  ...props
}: React.ComponentProps<"span"> & { variant?: keyof typeof variants }) {
  return (
    <span
      data-slot="badge"
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.8rem] leading-snug font-semibold",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

export { Badge };
