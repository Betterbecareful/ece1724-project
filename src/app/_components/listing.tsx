import type { ComponentProps } from "react";
import { cn } from "@/shared/classnames";

/** Padding and corner reset for a shadcn/ui Item used as a row of a `Listing`. */
export const listingRow = "rounded-none p-[clamp(1rem,3vw,1.4rem)]";

/** Fades results while the preceding `FilterPanel` (the Tailwind peer) is navigating. */
export const filterResults =
  "motion-safe:transition-opacity motion-safe:duration-[120ms] peer-data-[pending=true]:opacity-85";

/**
 * @param props - Native list attributes; children are `<li>` rows.
 * @returns The bordered white list container shared by every directory and dashboard.
 */
export function Listing({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      className={cn(
        "divide-y overflow-clip rounded-panel border bg-card shadow-panel",
        className,
      )}
      {...props}
    />
  );
}

/**
 * @param props - Native div attributes; children are the result count and an optional reset link.
 * @returns The row between a filter panel and its results.
 */
export function ResultsBar({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "mt-3.5 flex min-h-11 flex-wrap items-center justify-between gap-x-4 text-[0.9rem]",
        className,
      )}
      {...props}
    />
  );
}
